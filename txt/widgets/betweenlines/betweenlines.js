/* Between the Lines — a little ink creature crosses a paragraph through the white between the words.
 * Slide the type size: the column reflows, the gaps between the justified words open and close, and the
 * white the creature can reach fills with blue. It rides along with the words beside it; a gap that closes
 * pops it back up. Reach the final full stop; three ink drops are the stars. Endless: the Eraser.
 * Rules, layout and the solver need no page: node txt/widgets/betweenlines/betweenlines.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // Type. A justified column set with a fixed table of widths, so a page breaks the same on every device.
  // Page units: one CSS pixel at scale 1.
  // =========================================================================
  const WD = { ' ': 250, '.': 250, ',': 250, ';': 278, ':': 278, '!': 333, '?': 444, "'": 333, '’': 333, '"': 408, '(': 333, ')': 333, '-': 333, '&': 778, '/': 278 };
  'a444b500c444d500e444f333g500h500i278j278k500l278m778n500o500p500q500r333s389t278u500v500w722x500y500z444A722B667C667D722E611F556G722H722I333J389K722L611M889N722O722P556Q722R667S556T611U722V722W944X722Y722Z611'
    .replace(/([A-Za-z])(\d+)/g, (m, c, n) => { WD[c] = +n; });
  '0123456789'.split('').forEach(c => { WD[c] = 500; });
  const wd = c => WD[c] || 500;
  const LH = 1.3, TOPH = 18, LANDH = 16, IND = 1.3, SPACE = 0.25, OV = 0.5, LO = 12, HI = 24;
  const lineH = s => Math.round(s * LH);

  // A page: { id, t: text ("\n" = a new paragraph), w: column width, c: creature width, s: size at the start,
  //   land: blank lines between paragraphs, blots: [[x, y, r, grow]], fig: [side 'l'|'r', y, w, h], worm: word index, drops: [keys] }
  function prep(pg) {
    const words = [], paras = [];
    String(pg.t).split('\n').forEach(para => {
      const ks = [];
      para.split(/\s+/).filter(Boolean).forEach(t => { ks.push(words.length); words.push({ t, p: paras.length, u: t.split('').reduce((a, c) => a + wd(c), 0) / 1000 }); });
      if (ks.length) paras.push(ks);
    });
    return { pg, words, paras, W: pg.w, c: pg.c, lo: pg.lo || LO, hi: pg.hi || HI, land: !!pg.land, blots: pg.blots || [], fig: pg.fig || null,
      worm: pg.worm == null ? -1 : pg.worm, drops: pg.drops || [], exit: 'a' + (words.length - 1), cache: new Map() };
  }

  // Set the column at size s (eaten: the bookworm's word is gone) → { rows, nodes, h }
  //   a row: { lane: key, y, h } or { line, p, y, h, x0, x1, ws: [[k, x, w]], rs: [[key, a, b]] }
  //   nodes: key → { row, a, b, y, h, lane }. Keys: T the top, L<p> a blank line after paragraph p,
  //   a<k> the white after word k (to the next word, or to the end of an unjustified line), b<k> the indent before word k
  function layout(lv, s, eaten) {
    const id = s + (eaten ? 'e' : ''), hit = lv.cache.get(id);
    if (hit) return hit;
    const W = lv.W, lh = lineH(s), sp = SPACE * s, rows = [], nodes = {};
    let y = 0;
    const lane = (key, h) => { nodes[key] = { row: rows.length, a: 0, b: W, y, h, lane: 1 }; rows.push({ lane: key, y, h }); y += h; };
    const edges = (y0, h) => {
      const f = lv.fig; if (!f || y0 + h <= f[1] || y0 >= f[1] + f[3]) return [0, W];
      return f[0] === 'l' ? [f[2] + 6, W] : [0, W - f[2] - 6];
    };
    lane('T', TOPH);
    lv.paras.forEach((ks0, p) => {
      const ks = eaten ? ks0.filter(k => k !== lv.worm) : ks0;
      let i = 0, first = true;
      while (i < ks.length) {
        const [x0, x1] = edges(y, lh), ind = first ? IND * s : 0, avail = x1 - x0 - ind;
        let n = 1, ink = lv.words[ks[i]].u * s;
        while (i + n < ks.length && ink + n * sp + lv.words[ks[i + n]].u * s <= avail) { ink += lv.words[ks[i + n]].u * s; n++; }
        const last = i + n >= ks.length, gap = !last && n > 1 ? (avail - ink) / (n - 1) : sp;
        const row = { line: rows.length, p, y, h: lh, x0, x1, ws: [], rs: [], last }, add = (key, a, b) => { row.rs.push([key, a, b]); nodes[key] = { row: rows.length, a, b, y, h: lh }; };
        let x = x0 + ind;
        if (first) add('b' + ks[i], x0, x);
        for (let j = 0; j < n; j++) {
          const k = ks[i + j], w = lv.words[k].u * s;
          row.ws.push([k, x, w]); x += w;
          if (j < n - 1) { add('a' + k, x, x + gap); x += gap; } else if (last || n === 1) add('a' + k, x, x1);
        }
        rows.push(row); y += lh; i += n; first = false;
      }
      if (lv.land && p < lv.paras.length - 1) lane('L' + p, LANDH);
    });
    const out = { s, rows, nodes, h: y };
    lv.cache.set(id, out);
    return out;
  }
  // the blots after n size changes: [x, y, r] (a growing blot spreads a little with every change, eight times at most)
  const blotsAt = (lv, n) => lv.blots.map(b => [b[0], b[1], b[2] + (b[3] || 0) * Math.min(n, 8)]);
  function blocked(nd, bl) {
    for (const b of bl) { const cx = K.clamp(b[0], nd.a, nd.b), cy = K.clamp(b[1], nd.y, nd.y + nd.h), dx = cx - b[0], dy = cy - b[1]; if (dx * dx + dy * dy < b[2] * b[2]) return true; }
    return false;
  }
  const isOpen = (lv, nd, bl) => !!nd && (!!nd.lane || (nd.b - nd.a >= lv.c - 1e-9 && !blocked(nd, bl)));
  // Where the creature can go from `at`: key → the key it comes from (a tree to walk along)
  function reach(lv, L, bl, at) {
    const from = {}, q = [at];
    if (!isOpen(lv, L.nodes[at], bl)) return from;
    from[at] = null;
    for (let h = 0; h < q.length; h++) {
      const nd = L.nodes[q[h]];
      for (const r of [nd.row - 1, nd.row + 1]) {
        const row = L.rows[r]; if (!row) continue;
        const list = row.lane ? [row.lane] : row.rs.map(x => x[0]);
        for (const k of list) {
          if (k in from) continue;
          const m = L.nodes[k]; if (!isOpen(lv, m, bl)) continue;
          if (nd.lane || m.lane || Math.min(nd.b, m.b) - Math.max(nd.a, m.a) >= lv.c * OV - 1e-9) { from[k] = q[h]; q.push(k); }
        }
      }
    }
    return from;
  }
  // the blank line above a key, where a creature squeezed out pops to
  function laneOf(lv, key) {
    if (key[0] === 'T' || key[0] === 'L') return key;
    const p = lv.words[+key.slice(1)].p;
    return lv.land && p > 0 ? 'L' + (p - 1) : 'T';
  }
  const pathTo = (from, key) => { const out = []; for (let k = key; k != null; k = from[k]) out.unshift(k); return out; };

  // A game: { s: size, at: key, got: bits of the drops, e: the worm has eaten, n: size changes }
  const startOf = lv => ({ s: lv.pg.s, at: 'T', got: 0, e: 0, n: 0 });
  const blotsOf = (lv, G) => blotsAt(lv, G.n);
  // a new size: the creature rides along with its words, or pops up → { G, popped }
  function resize(lv, G, s) {
    s = K.clamp(Math.round(s), lv.lo, lv.hi);
    if (s === G.s) return { G, popped: false };
    const H = { s, at: G.at, got: G.got, e: G.e, n: G.n + 1 }, L = layout(lv, s, H.e);
    const popped = !isOpen(lv, L.nodes[H.at], blotsOf(lv, H));
    if (popped) H.at = laneOf(lv, H.at);
    return { G: H, popped };
  }
  const dropBit = (lv, key) => { const i = lv.drops.indexOf(key); return i < 0 ? 0 : 1 << i; };
  // walk to a key in reach: drops on the way are taken, the worm eats when the creature stops beside its word → { G, ate, popped }
  function walk(lv, G, key, path) {
    const H = Object.assign({}, G, { at: key });
    (path || [key]).forEach(k => { H.got |= dropBit(lv, k); });
    let ate = false, popped = false;
    if (!H.e && lv.worm > 0 && key === 'a' + (lv.worm - 1)) {
      H.e = 1; ate = true;
      if (!isOpen(lv, layout(lv, H.s, 1).nodes[key], blotsOf(lv, H))) { H.at = laneOf(lv, key); popped = true; }
    }
    return { G: H, ate, popped };
  }
  const won = (lv, G) => G.at === lv.exit;
  const bits = n => (n & 1) + ((n >> 1) & 1) + ((n >> 2) & 1);

  // Fewest size changes to the full stop (all: with every drop) → { n, moves: [['s', size] | ['w', key]] } or null.
  // Walking costs nothing; the creature may walk only to where it stops (drops it passes on the way count).
  function solve(lv, all, cap) {
    const need = all ? (1 << lv.drops.length) - 1 : 0, grows = lv.blots.some(b => b[3]);
    const S0 = startOf(lv), keyOf = G => G.s + '|' + G.at + '|' + G.got + '|' + G.e + '|' + (grows ? Math.min(G.n, 8) : 0);
    const seen = new Set([keyOf(S0)]);
    let front = [[S0, null, null]], cost = 0, count = 0;
    cap = cap || 300000;
    while (front.length && cost < 14) {
      const here = [], stack = front.slice();
      while (stack.length) {
        const it = stack.pop(), G = it[0]; here.push(it);
        if (won(lv, G) && (G.got & need) === need) { const moves = []; for (let x = it; x && x[2]; x = x[1]) moves.unshift(x[2]); return { n: cost, moves }; }
        if (++count > cap) return null;
        const from = reach(lv, layout(lv, G.s, G.e), blotsOf(lv, G), G.at);
        for (const k in from) {
          if (k === G.at) continue;
          const r = walk(lv, G, k, pathTo(from, k)), id = keyOf(r.G);
          if (!seen.has(id)) { seen.add(id); stack.push([r.G, it, ['w', k]]); }
        }
      }
      const next = [];
      for (const it of here) for (let s = lv.lo; s <= lv.hi; s++) {
        if (s === it[0].s) continue;
        const r = resize(lv, it[0], s), id = keyOf(r.G);
        if (!seen.has(id)) { seen.add(id); next.push([r.G, it, ['s', s]]); }
      }
      front = next; cost++;
    }
    return null;
  }
  // moves through the rules → the game at the end (null: a move that cannot be made)
  function play(lv, moves, G) {
    G = G || startOf(lv);
    for (const m of moves) {
      if (m[0] === 's') G = resize(lv, G, m[1]).G;
      else { const from = reach(lv, layout(lv, G.s, G.e), blotsOf(lv, G), G.at); if (!(m[1] in from)) return null; G = walk(lv, G, m[1], pathTo(from, m[1])).G; }
    }
    return G;
  }

  // =========================================================================
  // The pages. [text, column, creature, start size, extras]; written by a search over many candidates, then ordered by hand.
  // =========================================================================
  // PAGES:BEGIN
  const RAW = [
    ['Pancakes. Mix flour, milk, two eggs and a pinch of salt.', 160, 8, 13, {drops: ['b0', 'a7', 'a3']}],
    ['Return to the sofa and the reason will come back at once.', 170, 7, 14, {drops: ['a3', 'a7', 'b0']}],
    ['Reward: our gratitude and a slightly used scratching post.', 160, 9, 12, {drops: ['a5', 'a0', 'a2']}],
    ['Found in the library: one glove, left hand, brown.', 150, 9, 12, {drops: ['a0', 'a5', 'a1']}],
    ['It will be to the kitchen. You will forget why.', 150, 8, 12, {drops: ['a6', 'a5', 'b0']}],
    ['Cast on forty stitches. Knit one, purl one, until the cat wants the yarn. Then knit faster.', 190, 7, 13, {drops: ['a4', 'a12', 'a7']}],
    ['It was a good umbrella. It kept me dry for six years and asked for nothing.', 170, 7, 12, {drops: ['a6', 'a2', 'a11']}],
    ['Lemonade, fifty cents a cup. Ice is extra. Straws are free, but we only have one.', 150, 7, 13, {drops: ['a13', 'b0', 'a8']}],
    ['It will be to the kitchen. You will forget why. Return to the sofa and the reason will come back at once.', 180, 7, 12, {drops: ['a11', 'a6', 'a19']}],
    ['Lost: a left sock. Dark green, slightly sad.\nPlease check your dryer. Please check your heart.', 170, 8, 12, {land: true, drops: ['a8', 'a7', 'a2']}],
    ['Straws are free, but we only have one. The management is nine years old and has the final word on everything.', 180, 8, 12, {drops: ['a1', 'a6', 'a18']}],
    ['She is lying. If she sits on your book, the book now belongs to her.', 190, 8, 12, {blots: [[139, 104, 8]], drops: ['a2', 'a12', 'a3']}],
    ['Lost umbrella, blue with white dots. It was a good umbrella. It kept me dry for six years and asked for nothing.', 180, 8, 12, {drops: ['b0', 'a10', 'a0']}],
    ['Last seen judging a pigeon. If found, do not make eye contact.\nReward: our gratitude and a slightly used scratching post.', 190, 10, 12, {land: true, drops: ['a6', 'a14', 'a5']}],
    ['Knitting pattern. Cast on forty stitches. Knit one, purl one, until the cat wants the yarn. Then knit faster.', 200, 9, 14, {worm: 4, drops: ['a2', 'a6', 'a0']}],
    ['Bus timetable. The number nine runs every twelve minutes, except when it runs every forty, which is whenever you are watching.', 190, 8, 13, {drops: ['a17', 'a11', 'a2']}],
    ['Throw one strand at the wall. If it sticks, it is done. If it falls, try another.', 150, 9, 12, {blots: [[25, 54, 14], [14, 99, 14]], drops: ['a8', 'a1', 'a4']}],
    ['The first pancake is always for the dog. The rest are for whoever is standing closest.', 190, 8, 12, {fig: ['l', 87, 52, 79], drops: ['a5', 'a9', 'a6']}],
    ['Item two: the coffee machine makes a noise like a sad goose. Action: somebody ask Dave about the goose.', 170, 8, 12, {drops: ['a2', 'a9', 'a12']}],
    ['Assembly. Attach panel A to panel B using screw C.\nDo not be alarmed. Panel D has always been with you.', 160, 8, 12, {land: true, drops: ['a16', 'a5', 'a0']}],
    ['Ducks would also prefer that you stop writing about them in the guest book. The ducks have read it.', 160, 8, 12, {worm: 2, drops: ['a7', 'b0', 'a4']}],
    ['The knight moves in an L, even if you feel strongly that it should not. Snacks after the last round.', 180, 8, 12, {blots: [[72, 69, 13], [97, 139, 10]], drops: ['a14', 'a4', 'a10']}],
    ['Library fines are ten cents a day. The book you borrowed last spring now owes us more than it cost.', 200, 7, 12, {fig: ['r', 43, 52, 51], drops: ['a7', 'a8', 'a15']}],
    ['It is not that kind of alarmed, it is simply nervous. It has been through a great deal this year.', 150, 9, 14, {drops: ['a0', 'a6', 'a11']}],
    ['Turn right at the dog that barks. If the dog is asleep, wait until a different dog barks.', 170, 7, 12, {blots: [[152, 148, 15, 2], [32, 170, 10, 3]], drops: ['a3', 'a7', 'a6']}],
    ['Car wash today. Five dollars. Ten if the car is very dirty.\nFifteen if we find something living in it.', 170, 10, 12, {land: true, drops: ['b12', 'a2', 'a5']}],
    ['Hot chocolate. Warm the milk slowly. Stir in the cocoa and a little sugar. Add one marshmallow per year of age.', 190, 9, 13, {worm: 6, drops: ['a13', 'a1', 'a10']}],
    ['Lost: a left sock. Dark green, slightly sad. Its partner waits in the drawer and will not be paired with anyone else.', 190, 7, 14, {fig: ['r', 33, 63, 62], drops: ['a11', 'a3', 'a2']}],
    ['Must like plants, books and long silences. Must not like drums, the trumpet, or the trumpet again at night.', 150, 8, 12, {blots: [[111, 75, 9]], drops: ['a4', 'a8', 'b0']}],
    ['Assembly. Attach panel A to panel B using screw C. You will now have panel D, which was not in the box. Do not be alarmed.', 150, 8, 12, {drops: ['a12', 'a21', 'a3']}],
    ['For the cat sitter. Feed her at seven. She will tell you it is six forty.', 180, 9, 12, {blots: [[28, 107, 9, 2], [141, 147, 12, 2]], drops: ['a6', 'b0', 'a0']}],
    ['One toaster. Push down. Stare at it. Do not leave, because the moment you leave is the moment it burns.', 200, 9, 12, {blots: [[52, 53, 9, 3], [76, 95, 10, 3]], drops: ['a1', 'a8', 'a14']}],
    ['Lost: one gray cat, answers to Biscuit, does not answer to Biscuit.\nReward: our gratitude and a slightly used scratching post.', 180, 8, 12, {land: true, drops: ['a12', 'a16', 'a11']}],
    ['Item one: where is Dave. Item two: the coffee machine makes a noise like a sad goose. Action: somebody ask Dave about the goose.', 160, 8, 13, {worm: 15, drops: ['a4', 'a6', 'a0']}],
    ['This week: tomatoes that refuse to ripen, and the slug question. Bring a chair. Leave the slugs at home.', 200, 8, 12, {fig: ['l', 47, 69, 79], drops: ['a9', 'a11', 'a2']}],
    ['The elevator is working again. It now stops on every floor whether or not anybody asked, and it plays a short song about patience.', 180, 9, 12, {drops: ['a17', 'a20', 'a1']}],
    ['Warm the milk slowly. Stir in the cocoa and a little sugar. Add one marshmallow per year of age.', 150, 8, 12, {blots: [[131, 135, 10]], drops: ['a4', 'a2', 'a9']}],
    ['Water your fern once a week and talk to it kindly. Do not tell it about the other fern.', 170, 7, 12, {blots: [[85, 157, 16, 4]], drops: ['a5', 'a15', 'a4']}],
    ['Thank you for buying the Model 4 toaster. Insert bread. Push lever down. Wait. Do not insert forks, letters or regrets.', 160, 11, 12, {drops: ['a4', 'a3', 'a10']}],
    ['Stare at it. Do not leave, because the moment you leave is the moment it burns.', 200, 8, 12, {blots: [[169, 60, 13]], drops: ['a7', 'a8', 'a4']}],
    ['Dear neighbor, your rooster begins at four in the morning. We admire his commitment.', 170, 8, 13, {worm: 3, drops: ['b0', 'a1', 'a0']}],
    ['Ducks prefer peas, oats and corn. Ducks would also prefer that you stop writing about them in the guest book.', 180, 9, 12, {fig: ['l', 50, 69, 67], drops: ['a6', 'a11', 'a2']}],
    ['Meeting notes. Present: everyone except Dave. Item one: where is Dave.\nAction: somebody ask Dave about the goose.', 180, 10, 12, {land: true, drops: ['a0', 'a13', 'a5']}],
    ['Very late checkout is called staying, and is charged at the usual rate, plus a look from the front desk.', 170, 8, 13, {blots: [[25, 66, 9, 4], [32, 95, 7, 2]], drops: ['a10', 'a14', 'a2']}],
    ['Turn left at the yellow house. Turn right at the dog that barks. If the dog is asleep, wait until a different dog barks. We are the blue door.', 180, 8, 12, {drops: ['a19', 'b0', 'a10']}],
    ['It now stops on every floor whether or not anybody asked, and it plays a short song about patience.', 180, 7, 14, {blots: [[62, 84, 8, 3]], drops: ['a10', 'a8', 'b0']}],
    ['Please do not open it. It is not that kind of alarmed, it is simply nervous. It has been through a great deal this year.', 180, 9, 12, {blots: [[87, 95, 12]], drops: ['a5', 'a15', 'a9']}],
    ['Visitors may park on the second Tuesday of each month between noon and twelve past noon, in the space shaped like a small boat.', 180, 10, 12, {drops: ['a8', 'a20', 'a4']}],
    ['The garden club meets every Monday at the old hall. This week: tomatoes that refuse to ripen, and the slug question.', 190, 8, 14, {blots: [[118, 159, 11, 3], [99, 105, 16, 2]], drops: ['a5', 'a14', 'a0']}],
    ['To whoever keeps taking my yogurt from the office fridge: it is not yogurt. It is a sourdough starter named Gerald. He is nine years old and he remembers faces.', 190, 9, 12, {drops: ['a3', 'a24', 'a5']}],
    ['Insert bread. Push lever down. Wait. Do not insert forks, letters or regrets. If smoke appears, the toast is done.', 200, 8, 12, {fig: ['l', 38, 52, 53], drops: ['a16', 'a7', 'a12']}],
    ['Take three bananas so brown you were about to throw them out. Mash them with feeling. Add butter, sugar, flour and an egg.', 200, 7, 13, {fig: ['l', 61, 54, 60], drops: ['b0', 'a8', 'a5']}],
    ['Parking for residents only. Visitors may park on the second Tuesday of each month between noon and twelve past noon, in the space shaped like a small boat.', 180, 9, 14, {drops: ['a12', 'a1', 'a5']}],
    ['Knit one, purl one, until the cat wants the yarn. Then knit faster. The scarf is done when the cat has won.', 170, 7, 12, {worm: 3, drops: ['a12', 'a5', 'a10']}],
    ['Feed her at seven. She will tell you it is six forty. She is lying. If she sits on your book, the book now belongs to her.', 180, 7, 12, {blots: [[114, 160, 9]], drops: ['a10', 'a22', 'b0']}],
    ['No splashing the lifeguard, who is reading a very long book and would like to finish it this summer.', 150, 7, 12, {blots: [[44, 74, 13, 2]], drops: ['a0', 'a10', 'a4']}],
    ['Toast. One slice of bread. One toaster. Push down. Stare at it. Do not leave, because the moment you leave is the moment it burns. That is the whole secret.', 180, 7, 12, {drops: ['a14', 'b0', 'a20']}],
    ['Spaghetti. Boil a large pot of salted water. Add the pasta. Throw one strand at the wall. If it sticks, it is done. If it falls, try another.', 190, 10, 12, {blots: [[46, 121, 15, 4], [91, 167, 7, 3]], drops: ['a8', 'a15', 'a0']}],
    ['Library fines are ten cents a day. The book you borrowed last spring now owes us more than it cost. We are not angry. We are only reading quietly.', 170, 7, 13, {drops: ['a16', 'a14', 'b0']}]
  ];
  const DAILY = [
    ['Add the pasta. Throw one strand at the wall. If it sticks, it is done.', 180, 8, 12, {drops: ['a7', 'b0', 'a2']}],
    ['The library is not a dating service, but these two seem to get along.', 150, 9, 12, {drops: ['b0', 'a1', 'a6']}],
    ['Spaghetti. Boil a large pot of salted water. Add the pasta. Throw one strand at the wall.', 200, 10, 12, {drops: ['a13', 'a2', 'a11']}],
    ['You will now have panel D, which was not in the box. Do not be alarmed.', 150, 10, 12, {drops: ['a4', 'a8', 'a2']}],
    ['Lost: one gray cat, answers to Biscuit, does not answer to Biscuit. Last seen judging a pigeon.', 180, 10, 12, {drops: ['a11', 'a7', 'a2']}],
    ['Our band practices on Thursdays. We play rock, jazz and one polka nobody asked for.', 200, 8, 12, {drops: ['a10', 'a3', 'a5']}],
    ['If the dog is asleep, wait until a different dog barks. We are the blue door.', 150, 8, 12, {drops: ['a12', 'a3', 'a6']}],
    ['Car wash today. Five dollars. Ten if the car is very dirty. Fifteen if we find something living in it.', 180, 7, 12, {drops: ['a10', 'a1', 'a5']}],
    ['Late checkout is at noon. Very late checkout is called staying, and is charged at the usual rate, plus a look from the front desk.', 200, 8, 12, {drops: ['a2', 'a12', 'a13']}],
    ['Must not like drums, the trumpet, or the trumpet again at night. The room has a nice window.', 160, 7, 14, {drops: ['a6', 'a10', 'a4']}],
    ['Banana bread. Take three bananas so brown you were about to throw them out. Mash them with feeling. Add butter, sugar, flour and an egg.', 190, 7, 16, {drops: ['a17', 'a3', 'a7']}],
    ['You will now have panel D, which was not in the box. Do not be alarmed. Panel D has always been with you.', 150, 7, 12, {drops: ['a17', 'a18', 'a2']}],
    ['No eating the pieces. The knight moves in an L, even if you feel strongly that it should not. Snacks after the last round.', 180, 9, 12, {drops: ['a2', 'a19', 'a14']}],
    ['Push lever down. Wait. Do not insert forks, letters or regrets. If smoke appears, the toast is done. If flames appear, it is very done.', 200, 7, 12, {drops: ['a17', 'a9', 'a13']}],
    ['Banana bread. Take three bananas so brown you were about to throw them out. Mash them with feeling.', 170, 8, 14, {drops: ['a3', 'a2', 'a7']}],
    ['We admire his commitment. We would admire it more at nine. Perhaps a small alarm clock could help him.', 160, 7, 12, {drops: ['a2', 'a12', 'a4']}],
    ['Our band practices on Thursdays. We play rock, jazz and one polka nobody asked for. New drummer wanted. Must own drums, or at least two very loud pans.', 200, 8, 12, {drops: ['a22', 'a3', 'a9']}],
    ['Ice is extra. Straws are free, but we only have one. The management is nine years old and has the final word on everything.', 170, 10, 12, {drops: ['a6', 'a7', 'b0']}],
    ['Our band practices on Thursdays. We play rock, jazz and one polka nobody asked for. New drummer wanted.', 160, 10, 14, {drops: ['a1', 'a4', 'a12']}],
    ['No running. No diving in the shallow end. No splashing the lifeguard, who is reading a very long book and would like to finish it this summer.', 190, 7, 14, {drops: ['a5', 'a23', 'a3']}],
    ['No talking during games. No eating the pieces. The knight moves in an L, even if you feel strongly that it should not.', 160, 7, 12, {drops: ['a10', 'a9', 'a1']}],
    ['Insert bread. Push lever down. Wait. Do not insert forks, letters or regrets. If smoke appears, the toast is done. If flames appear, it is very done.', 190, 7, 13, {drops: ['a11', 'a3', 'a6']}],
    ['Do not tell it about the other fern. Ferns can tell, and they will drop their leaves out of spite.', 190, 7, 12, {drops: ['a7', 'a4', 'a9']}],
    ['Fortune: you will soon go on a short journey. It will be to the kitchen. You will forget why.', 190, 8, 12, {drops: ['b0', 'a10', 'a2']}],
    ['Mix flour, milk, two eggs and a pinch of salt. Let the batter rest while you do not. The first pancake is always for the dog.', 180, 9, 12, {drops: ['a11', 'a2', 'a14']}],
    ['Push down. Stare at it. Do not leave, because the moment you leave is the moment it burns. That is the whole secret.', 170, 8, 12, {drops: ['a15', 'a9', 'a4']}],
    ['Meeting notes. Present: everyone except Dave. Item one: where is Dave. Item two: the coffee machine makes a noise like a sad goose.', 160, 8, 22, {drops: ['a1', 'b0', 'a4']}],
    ['Dark green, slightly sad. Its partner waits in the drawer and will not be paired with anyone else. Please check your dryer. Please check your heart.', 170, 10, 12, {drops: ['a21', 'a18', 'b0']}],
    ['Lamps, chairs, a bread machine used once, and a box of cables that fit nothing anyone has owned since the year the bread machine was used.', 200, 10, 12, {drops: ['a17', 'a1', 'a14']}],
    ['We play rock, jazz and one polka nobody asked for. New drummer wanted. Must own drums, or at least two very loud pans.', 200, 10, 12, {drops: ['a9', 'a2', 'b0']}]
  ];
  // PAGES:END
  const mk = (r, id) => Object.assign({ id, t: r[0], w: r[1], c: r[2], s: r[3] }, r[4] || {});
  const PAGES = RAW.map((r, i) => mk(r, 'q' + (i + 1)));
  const dailyPage = day => { const n = K.dayNo(day), r = DAILY[((n % DAILY.length) + DAILY.length) % DAILY.length]; return mk(r, 'd' + day); };

  // =========================================================================
  // The Eraser: an endless column of short paragraphs with a blank line under each. The eraser comes down from the top;
  // the creature runs as deep as the white lets it. Depth = paragraphs crossed.
  // =========================================================================
  const EW = 200, EC = 8;
  const SCRAPS = [
    'Lost: one gray cat. Answers to Biscuit. Does not answer to Biscuit.', 'Last seen judging a pigeon. If found, do not make eye contact.',
    'Mix flour, milk, two eggs and a pinch of salt. Let the batter rest while you do not.', 'The first pancake is always for the dog.',
    'Insert bread. Push the lever down. Do not insert forks, letters or regrets.', 'If smoke appears, the toast is done. If flames appear, it is very done.',
    'Item two: the coffee machine makes a noise like a sad goose.', 'Water your fern once a week and talk to it kindly.',
    'In the afternoon, a single cloud that looks a lot like a duck. Do not feed the cloud.', 'It is not yogurt. It is a sourdough starter named Gerald.',
    'Attach panel A to panel B using screw C. You will now have panel D.', 'Soup of the day: tomato. Soup of yesterday: also tomato.',
    'The number nine runs every twelve minutes, except when you are watching.', 'Step three: give up and roll it into a ball. Step four: nobody will ever know.',
    'A bread machine used once, and a box of cables that fit nothing.', 'Your rooster begins at four in the morning. We admire his commitment.',
    'Take three bananas so brown you were about to throw them out.', 'Not against being dropped, sat on, or worn as a hat.',
    'It kept me dry for six years and asked for nothing.', 'No eating the pieces. The knight moves in an L, even if you disagree.',
    'Ducks prefer peas, oats and corn. The ducks have read the guest book.', 'Feed her at seven. She will tell you it is six forty. She is lying.',
    'Straws are free, but we only have one.', 'Very late checkout is called staying.', 'New drummer wanted. Must own drums, or two very loud pans.',
    'Throw one strand at the wall. If the wall is full, it is dinner.', 'We are not angry. We are only reading quietly.',
    'Visitors may park in the space shaped like a small boat.', 'Lost: a left sock. Dark green, slightly sad. Please check your heart.',
    'Do not leave, because the moment you leave is the moment it burns.', 'This door is alarmed. It is simply nervous.',
    'This week: tomatoes that refuse to ripen, and the slug question.', 'It stops on every floor and plays a short song about patience.',
    'No splashing the lifeguard, who is reading a very long book.', 'Add one marshmallow per year of age.',
    'We will listen to your call later, with a cup of tea and our feet up.', 'The scarf is done when the cat has won.',
    'Fifteen dollars if we find something living in it.', 'Must not like the trumpet, or the trumpet again at night.',
    'You will soon go on a short journey. It will be to the kitchen.', 'Turn right at the dog that barks. We are the blue door.'
  ];
  // one paragraph of the Eraser, its own little page; crossable at a few sizes, never at all
  // (recent: texts not to repeat; n: how deep, the deeper the fewer sizes that cross)
  function eraserPara(rng, recent, n) {
    const most = n < 4 ? 7 : n < 12 ? 5 : n < 25 ? 4 : 3;
    let lv = null;
    for (let tries = 0; tries < 60; tries++) {
      const t = rng.pick(SCRAPS);
      if (recent && recent.includes(t) && tries < 50) continue;
      lv = prep({ t, w: EW, c: EC, s: 16 });
      let ok = 0;
      for (let s = LO; s <= HI; s++) if (crosses(lv, s)) ok++;
      if (ok >= 2 && ok <= most) break;
    }
    return lv;
  }
  // a paragraph between two blank lines: does the white lead from the top to its last line at size s?
  function crosses(lv, s) {
    const L = layout(lv, s, 0), from = reach(lv, L, [], 'T');
    return Object.keys(from).some(k => L.nodes[k].row === L.rows.length - 1);
  }

  // =========================================================================
  // What is kept: pages reached, stars, the dailies, the deepest Eraser run
  // =========================================================================
  function clean(raw) {
    const o = { at: 0, st: {}, d: {}, deep: 0 };
    raw = raw && typeof raw === 'object' ? raw : {};
    // the old book kept the page reached as `at` (0-based, 84 pages): as many pages stay open here
    o.at = K.clamp(Math.floor(+raw.at) || 0, 0, Math.max(0, PAGES.length - 1));
    const ids = new Set(PAGES.map(p => p.id));
    Object.keys(raw.st || {}).forEach(k => { if (ids.has(k)) o.st[k] = K.clamp(Math.floor(+raw.st[k]) || 0, 0, 3); });
    Object.keys(raw.d || {}).forEach(k => { if (/^\d{4}-\d\d-\d\d$/.test(k)) o.d[k] = K.clamp(Math.floor(+raw.d[k]) || 0, 0, 3); });
    o.deep = K.clamp(Math.floor(+raw.deep) || 0, 0, 99999);
    return o;
  }
  function merge(a, b) {
    const o = clean(a), B = clean(b);
    o.at = Math.max(o.at, B.at); o.deep = Math.max(o.deep, B.deep);
    Object.keys(B.st).forEach(k => { o.st[k] = Math.max(o.st[k] || 0, B.st[k]); });
    Object.keys(B.d).forEach(k => { o.d[k] = Math.max(o.d[k] || 0, B.d[k]); });
    return o;
  }

  const Rules = { WD, wd, LH, TOPH, LANDH, LO, HI, OV, lineH, prep, layout, reach, laneOf, pathTo, startOf, resize, walk, won, solve, play, blotsAt, isOpen, bits, PAGES, DAILY, dailyPage, SCRAPS, eraserPara, crosses, EW, EC, clean, merge };
  if (NODE) { module.exports = Rules; return; }
  if (typeof window.Cade === 'undefined') return;
  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('betweenlines.css');
  const ID = 'betweenlines';
  const SERIF = "'Times New Roman', Times, 'Liberation Serif', 'Nimbus Roman', Georgia, serif";
  const INK = '#2a2520', PAPER = '#f5efe0', PAPER_D = '#e4dcc8', WATER = '#3d97d6', RED = '#a23a26';

  // ---- sounds made here: paper, nib, tiny steps, water
  function noiseBuf(a) { if (!noiseBuf.b || noiseBuf.b.sampleRate !== a.sampleRate) { const b = a.createBuffer(1, a.sampleRate, a.sampleRate), d = b.getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) { last = last * 0.6 + (Math.random() * 2 - 1) * 0.4; d[i] = last * 1.6; } noiseBuf.b = b; } return noiseBuf.b; }
  function hiss(a, { at = 0, dur = 0.2, f = 1500, q = 0.8, loud = 0.05, type = 'bandpass', f2 }) {
    try {
      const t = a.currentTime + 0.005 + at, src = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain();
      src.buffer = noiseBuf(a); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + Math.min(0.01, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0002, t + dur);
      src.connect(fl); fl.connect(g); g.connect(a.destination); src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
    } catch (e) {}
  }
  function tone(a, { at = 0, dur = 0.1, f = 800, f2, loud = 0.04, type = 'sine' }) {
    try {
      const t = a.currentTime + 0.005 + at, o = a.createOscillator(), g = a.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.03);
    } catch (e) {}
  }
  const SFX = {
    tick: (a, v) => hiss(a, { dur: 0.025, f: 2200 + v * 160, q: 4, loud: 0.05 }),
    step: a => hiss(a, { dur: 0.02, f: 5200 + Math.random() * 1600, q: 2.5, loud: 0.02 }),
    flow: (a, v) => { tone(a, { dur: 0.13, f: 330 * Math.pow(2, Math.min(v, 14) / 12), f2: 520 * Math.pow(2, Math.min(v, 14) / 12), loud: 0.035 }); hiss(a, { dur: 0.16, f: 900, f2: 1600, q: 1, loud: 0.02 }); },
    drop: (a, v) => { tone(a, { dur: 0.09, f: 880 * Math.pow(2, v * 4 / 12), loud: 0.05, type: 'triangle' }); tone(a, { at: 0.06, dur: 0.16, f: 1320 * Math.pow(2, v * 4 / 12), loud: 0.035 }); },
    squeeze: a => tone(a, { dur: 0.08, f: 1100, f2: 1700, loud: 0.025 }),
    pop: a => { tone(a, { dur: 0.09, f: 500, f2: 1400, loud: 0.06, type: 'triangle' }); hiss(a, { dur: 0.08, f: 2500, q: 1, loud: 0.04 }); },
    chomp: a => { for (let i = 0; i < 3; i++) hiss(a, { at: i * 0.09, dur: 0.05, f: 700, q: 1.5, loud: 0.06 }); },
    no: a => tone(a, { dur: 0.1, f: 240, f2: 190, loud: 0.05, type: 'triangle' }),
    plop: a => { tone(a, { dur: 0.18, f: 240, f2: 90, loud: 0.07 }); hiss(a, { at: 0.02, dur: 0.12, f: 600, q: 0.7, loud: 0.03 }); },
    rub: a => hiss(a, { dur: 0.22, f: 500, f2: 900, q: 0.8, loud: 0.035 })
  };

  function open() {
    const today = K.dayKey();
    const F = K.panel({
      id: ID, title: '🐜 Between the Lines', game: true, sound: true, size: [470, 780],
      html: `
        <div class="ck-stats bl-stats">
          <div class="ck-stat"><span class="ck-k" data-k="what">Page</span><b class="ck-v" data-v="what">1</b></div>
          <div class="ck-stat"><span class="ck-k" data-k="two">Drops</span><b class="ck-v" data-v="two"></b></div>
        </div>
        <div class="ck-stage bl-stage"><canvas class="ck-hold" role="img"></canvas></div>
        <div class="bl-bar">
          <button class="ck-b bare sq bl-side" data-act="undo" aria-label="Undo" title="Undo">${K.icon('undo')}</button>
          <div class="bl-size ck-hold" role="slider" tabindex="0" aria-label="Type size">
            <span class="bl-a" aria-hidden="true">A</span>
            <div class="bl-track"><div class="bl-ticks"></div><div class="bl-thumb"><b></b></div></div>
            <span class="bl-a bl-big" aria-hidden="true">A</span>
          </div>
          <button class="ck-b bare sq bl-side" data-act="again" aria-label="Start the page again" title="Start again">${K.icon('restart')}</button>
        </div>`,
      head: [{ id: 'levels', icon: 'grid', title: 'Pages', run: () => pages() }, { id: 'settings', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        mode === 'lv' ? null : { label: 'Back to page ' + (idx + 1), icon: 'left', run: () => startPage(idx) },
        mode === 'day' ? null : { label: D.state.d[today] != null ? 'Daily page: ' + D.state.d[today] + ' of 3' : 'Daily page', icon: 'calendar', run: () => startDaily() },
        mode === 'er' ? null : { label: 'The Eraser' + (D.state.deep ? ' · best ' + D.state.deep : ''), icon: 'flame', run: () => startEraser() }],
      help: `<p>Slide the size (or pinch the page). The words reflow.</p>
        <p>The blue is where the creature can go: tap there.</p>
        <p>It rides along with the words beside it. If they close in, it pops up.</p>
        <p>Reach the big full stop. The three ink drops are the stars.</p>
        <p>Blots are walls. The bookworm eats its word when you visit it.</p>`,
      layout: stage, save,
      keys(k) {
        if (k === 'ArrowLeft' || k === '-' || k === 'ArrowDown') { nudge(-1); return true; }
        if (k === 'ArrowRight' || k === '=' || k === '+' || k === 'ArrowUp') { nudge(1); return true; }
        if (k === 'Enter' || k === ' ') { if (mode !== 'er') deepest(); return true; }
        if (k === 'undo' || k === 'u' || k === 'z') { acts.undo(); return true; }
        if (k === 'r') { acts.again(); return true; }
        return false;
      }
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean, merge }), () => hud());
    const P = K.prefs(ID, { game: null, diff: 1 });
    if (![0, 1, 2].includes(P.diff)) P.set('diff', 1);                // the old book kept other choices here
    const C = F.canvas(F.q('canvas')), Loop = F.loop(step, false), bar = F.q('.bl-size'), thumb = F.q('.bl-thumb'), track = F.q('.bl-track');
    const SND = (name, v) => { if (!F.soundOn) return; const a = K.audio(); if (a && SFX[name]) SFX[name](a, v || 0); };

    // ---- the game at hand
    let mode = 'lv', idx = 0, lv = null, G = null, past = [], moves = [], over = false;
    let live = 16, sliding = false;                           // the slider's value while a finger holds it
    let er = null;                                            // the Eraser: { paras, at: [pi, key], e, v, depth, … }

    // ---- what is shown
    let k = 1, ox = 0, oy = 0, maxH = 100;                     // page → stage
    const wpos = new Map(), sx = new Map();                   // a word's place on the screen (eased), its horizontal fit
    let fs = 16, ph = 100;                                    // shown type size and paper height (eased)
    let tint = new Map(), tintKey = '';                       // key → time it was reached
    const cr = { x: 0, y: 0, path: [], sq: 1, ph: 0, look: 1, fly: null, gone: 0 };
    let parts = [], flyDrops = [], wormBite = 0, bump = 0, exitPulse = 0, pend = 0, flying = 0;
    let now = 0;

    const view = () => (mode === 'er' ? null : sliding && Math.round(live) !== G.s ? resize(lv, G, Math.round(live)) : { G, popped: false });

    // ================= pages
    function setUp(pg, m, keep) {
      mode = m; lv = prep(pg); G = startOf(lv); past = []; moves = []; over = false; er = null;
      if (keep && Array.isArray(keep)) keep.forEach(mv => apply(mv, true));
      live = G.s; sliding = false; wpos.clear(); tint.clear(); tintKey = ''; parts = []; flyDrops = []; cr.path = []; cr.fly = null; cr.gone = 0; wormBite = 0; pend = 0;
      F.unsheet(); stage(); place(true); hud(); ticks();
      if (m === 'lv' && idx === 0 && !moves.length) F.coach('Slide the size to open a way', 'slide', { at: 'top' });
      else if (m === 'lv' && idx === 0) F.coach('Tap the blue to walk there', 'tap', { at: 'top' });
      else F.coach.done();
      Loop.start();
    }
    function startPage(i) { idx = K.clamp(i, 0, PAGES.length - 1); setUp(PAGES[idx], 'lv'); save(); }
    function startDaily() { setUp(dailyPage(today), 'day'); save(); }
    function save() {
      if (mode === 'er' || over) { P.set('game', mode === 'er' ? null : P.game); return; }
      P.set('game', { m: mode, i: idx, day: mode === 'day' ? today : '', mv: moves.slice(-200) });
    }
    // one move through the rules: ['s', size] | ['w', key] | ['r'] (start again)
    function apply(mv, quiet) {
      if (mv[0] === 's') { const r = resize(lv, G, mv[1]); if (r.G === G) return null; past.push(G); moves.push(mv); G = r.G; return r; }
      if (mv[0] === 'r') { past.push(G); moves.push(mv); G = startOf(lv); return { G }; }
      const from = reach(lv, layout(lv, G.s, G.e), blotsOf(lv, G), G.at);
      if (!(mv[1] in from) || mv[1] === G.at) return null;
      const path = pathTo(from, mv[1]), r = walk(lv, G, mv[1], path);
      past.push(G); moves.push(mv); G = r.G; r.path = path;
      return r;
    }
    function setSize(s) {
      if (mode === 'er') { erSize(s); return; }
      if (over) return;
      const was = G, r = apply(['s', K.clamp(Math.round(s), lv.lo, lv.hi)]);
      live = G.s;
      if (!r) { place(); return; }
      F.coach.done(); if (mode === 'lv' && idx === 0) F.coach('Tap the blue to walk there', 'tap', { at: 'top' });
      cr.path = []; cr.fly = null; pend = 0;
      if (r.popped) popUp(was);
      grown(); hud(); save(); Loop.start();
    }
    function nudge(d) { if (mode === 'er') { erSize(er.s + d); return; } setSize(G.s + d); }
    function goTo(key) {
      if (over || mode === 'er') return false;
      const r = apply(['w', key]);
      if (!r) return false;
      F.coach.done();
      pend = (G.got & ~past[past.length - 1].got) & (K.still() ? 0 : 7);
      walkAnim(r.path, r);
      hud(); save(); Loop.start();
      return true;
    }
    // Enter: as deep as the white goes (the full stop, if it can be reached)
    function deepest() {
      const L = layout(lv, G.s, G.e), from = reach(lv, L, blotsOf(lv, G), G.at);
      if (lv.exit in from) { goTo(lv.exit); return; }
      let best = null; for (const key in from) { const n = L.nodes[key]; if (!best || n.row > L.nodes[best].row) best = key; }
      if (best && best !== G.at) goTo(best); else no();
    }
    const acts = {
      undo() {
        if (mode === 'er' || over || !past.length) return;
        G = past.pop(); moves.pop(); live = G.s; cr.path = []; cr.fly = null; pend = 0;
        SND('tick', 2); hud(); save(); Loop.start();
      },
      again() {
        if (mode === 'er') { startEraser(); return; }
        if (over || !moves.length || moves[moves.length - 1][0] === 'r') return;
        apply(['r']); live = G.s; cr.path = []; cr.fly = null; pend = 0; tint.clear();
        SND('rub'); hud(); save(); Loop.start();
      }
    };
    F.acts(acts);

    function finish() {
      over = true; pend = 0; hud(); P.set('game', null);
      const got = bits(G.got);
      if (mode === 'day') {
        const was = D.state.d[today];
        D.state.d[today] = Math.max(was || 0, got); D.save();
        K.daily(ID, D.state.d[today] + ' of 3 drops', { day: today });
        F.result({ title: 'Daily page', stars: got, rows: [['Streak', K.plural(K.streak(D.state.d, today).cur, 'day')]], party: got === 3,
          buttons: [{ label: 'Again', icon: 'restart', run: () => { startDaily(); return false; } }, { label: 'Pages', go: true, run: () => { startPage(D.state.at); return false; } }] });
      } else {
        const id = PAGES[idx].id, best = D.state.st[id];
        D.state.st[id] = Math.max(best || 0, got);
        if (idx + 1 > D.state.at && idx + 1 < PAGES.length) D.state.at = idx + 1;
        D.save();
        const last = idx + 1 >= PAGES.length;
        F.result({ title: 'Page ' + (idx + 1), stars: got, rows: best != null && best > got ? [['Best', K.plural(best, 'drop')]] : [], party: got === 3,
          buttons: [{ label: 'Again', icon: 'restart', run: () => { startPage(idx); return false; } }].concat(last ? [{ label: 'The Eraser', go: true, run: () => { startEraser(); return false; } }] : [{ label: 'Next', icon: 'next', go: true, run: () => { startPage(idx + 1); return false; } }]) });
      }
      SND('plop'); F.play('win');
    }

    // ================= the Eraser
    function startEraser() {
      mode = 'er'; over = false; lv = null; G = null; past = []; moves = [];
      er = { rng: K.rng(Date.now()), paras: [], recent: [], s: 16, pi: 0, at: 'T', e: -0.7, depth: 0, t: 0, speed: [0.75, 1, 1.3][P.diff], stacks: new Map(), plans: new Map(), cam: null };
      while (er.paras.length < 7) addPara();
      live = er.s; sliding = false; wpos.clear(); tint.clear(); tintKey = ''; parts = []; flyDrops = []; cr.path = []; cr.fly = null; cr.gone = 0; cr.x = EW * 0.12; cr.y = TOPH / 2;
      F.unsheet(); F.coach('Slide, let go: drop through the lines', 'eraser', { at: 'top' }); stage(); hud(); ticks();
      erSize(er.s, true); Loop.start();
    }
    function addPara() {
      const lvp = eraserPara(er.rng, er.recent, er.paras.length);
      er.paras.push(lvp); er.recent.push(lvp.pg.t); if (er.recent.length > 12) er.recent.shift();
      er.stacks.clear(); er.plans.clear();
    }
    const eL = (i, s) => layout(er.paras[i], s, 0);
    // the column at size s: where each paragraph starts (a blank line under each)
    function stackAt(s) {
      let st = er.stacks.get(s);
      if (st) return st;
      let y = 0; const ys = [], hs = [];
      for (let i = 0; i < er.paras.length; i++) { ys.push(y); const h = eL(i, s).h; hs.push(h); y += h + LANDH; }
      st = { ys, hs, total: y }; er.stacks.set(s, st);
      return st;
    }
    const erShown = () => (sliding ? K.clamp(Math.round(live), LO, HI) : er.s);
    // where letting go at size s takes the creature: as deep as the white goes, through paragraph after paragraph
    function plan(s) {
      const id = s + '|' + er.pi + '|' + er.at;
      let p = er.plans.get(id);
      if (p) return p;
      let pi = er.pi, at = er.at, fell = 0, popped = false;
      if (s !== er.s && !isOpen(er.paras[pi], eL(pi, s).nodes[at], [])) { at = 'T'; popped = true; }
      const water = [], path = [[pi, at]];
      for (let guard = 0; guard < 30; guard++) {
        const plv = er.paras[pi], L = eL(pi, s), from = reach(plv, L, [], at);
        let best = at;
        for (const key in from) { water.push([pi, key]); if (L.nodes[key].row > L.nodes[best].row) best = key; }
        pathTo(from, best).slice(1).forEach(key => path.push([pi, key]));
        at = best;
        if (L.nodes[best].row === L.rows.length - 1 && pi + 1 < er.paras.length) { pi++; at = 'T'; fell++; path.push([pi, 'T']); } else break;
      }
      p = { pi, at, fell, popped, water, path };
      er.plans.set(id, p);
      return p;
    }
    // let go at a size
    function erSize(s, first) {
      if (!er || over) return;
      s = K.clamp(Math.round(s), LO, HI); live = s;
      if (s === er.s && !first) { place(); return; }
      const p = plan(s);
      if (!first) F.coach.done();
      er.s = s;
      if (p.popped) { SND('pop'); F.buzz(12); dust(cr.x, cr.y, 9); }
      er.pi = p.pi; er.at = p.at;
      if (p.fell) {
        er.depth += p.fell;
        for (let i = 0; i < p.fell; i++) F.later(() => SND('flow', er ? Math.min(er.depth, 12) + i : i), i * 90);
        if (p.fell > 1) { F.flash(p.fell + ' at once!', 700, 0.22); bump = 0.18; }
      }
      while (er.paras.length < er.pi + 7) addPara();
      erWalk(p.path, p.popped); hud(); Loop.start();
    }
    function erOver() {
      if (over) return;
      over = true; cr.gone = 0.001; SND('rub'); F.play('lose');
      const better = er.depth > D.state.deep;
      if (better) { D.state.deep = er.depth; D.save(); }
      F.later(() => {
        if (mode !== 'er') return;
        F.result({ title: 'Erased', rows: [['Depth', er.depth, better && er.depth > 0], ['Best', D.state.deep]], party: better && er.depth > 4,
          buttons: [{ label: 'Pages', run: () => { startPage(D.state.at); return false; } }, { label: 'Again', icon: 'restart', go: true, run: () => { startEraser(); return false; } }] });
      }, K.still() ? 0 : 520);
    }

    // ================= the stage
    function stage() {
      const st = F.q('.ck-stage'), w = st.clientWidth, h = st.clientHeight;
      if (!w || !h) return;
      C.size(w, h);
      if (mode === 'er') {
        k = Math.min((w - 20) / (EW + 28), 2.2); ox = (w - EW * k) / 2; oy = 0;
      } else {
        maxH = 0; for (let s = lv.lo; s <= lv.hi; s++) maxH = Math.max(maxH, layout0(s).h);
        const top = 46, padB = 16;
        k = Math.min((w - 24) / (lv.W + 28), (h - top - padB) / (maxH + 22), 2.6);
        ox = (w - lv.W * k) / 2; oy = Math.max(top, (h - (maxH + 22) * k) / 2 + 10);
      }
      draw();
    }
    const layout0 = s => layout(lv, s, G ? G.e : 0);
    // the slider's marks: one per size
    function ticks() {
      const lo = mode === 'er' ? LO : lv.lo, hi = mode === 'er' ? HI : lv.hi;
      F.q('.bl-ticks').innerHTML = Array.from({ length: hi - lo + 1 }, (x, i) => '<i style="left:' + (i / (hi - lo) * 100) + '%"></i>').join('');
      bar.setAttribute('aria-valuemin', lo); bar.setAttribute('aria-valuemax', hi);
      knob();
    }
    function knob() {
      const lo = mode === 'er' ? LO : lv.lo, hi = mode === 'er' ? HI : lv.hi, v = K.clamp(live, lo, hi);
      thumb.style.left = ((v - lo) / (hi - lo) * 100) + '%';
      thumb.firstChild.textContent = Math.round(v);
      bar.setAttribute('aria-valuenow', Math.round(v));
    }

    // ---- where things stand on the page (targets); `snap`: at once
    function place(snap) {
      knob();
      if (mode === 'er') return;
      const V = view(), L = layout0(V.G.s);
      // the reach and its flowing in
      const bl = blotsOf(lv, V.G), from = reach(lv, L, bl, V.G.at), key = V.G.s + '|' + V.G.at + '|' + V.G.e + '|' + V.G.n;
      if (key !== tintKey) {
        const depth = {}, rowsBefore = new Set([...tint.keys()].map(x => L.nodes[x] && L.nodes[x].row));
        for (const x in from) depth[x] = from[x] == null ? 0 : depth[from[x]] + 1;
        const next = new Map();
        let fresh = 0;
        for (const x in from) { next.set(x, tint.has(x) && !snap ? tint.get(x) : now + (snap ? -1 : depth[x] * 0.028)); if (!tint.has(x) && !rowsBefore.has(L.nodes[x].row)) fresh++; }
        if (tintKey && fresh && !snap) SND('flow', Math.max(...Object.keys(from).map(x => L.nodes[x].row)));
        tint = next; tintKey = key;
      }
      if (snap) { fs = V.G.s; ph = L.h; L.rows.forEach(r => (r.ws || []).forEach(w => wpos.set(w[0], { x: w[1], y: r.y, a: 1 }))); const p = spot(V.G.at, L); cr.x = p[0]; cr.y = p[1]; }
    }
    // where the creature stands in a node
    function spot(key, L, x) {
      const nd = L.nodes[key];
      if (!nd) return [cr.x, cr.y];
      const c = lv ? lv.c : EC, W = lv ? lv.W : EW;
      if (nd.lane) return [K.clamp(x == null ? (key === 'T' && !past.length ? W * 0.12 : cr.x) : x, 10, W - 10), nd.y + nd.h / 2];
      const wide = nd.b - nd.a;
      let px = (nd.a + nd.b) / 2;
      if (lv && key === lv.exit) px = nd.a + Math.min(c * 1.4 + 3, wide / 2);
      else if (key[0] === 'a' && wide > c * 5 && L.rows[nd.row].last) px = nd.a + c * 2;
      return [px, nd.y + nd.h / 2];
    }

    // ---- moving pictures
    function walkAnim(path, r) {
      const L = layout(lv, G.s, r.ate ? 0 : G.e), pts = [];
      let x = cr.x;
      for (let i = 1; i < path.length; i++) {
        const A = L.nodes[path[i - 1]], B = L.nodes[path[i]];
        if (!A || !B) continue;
        const lo = Math.max(A.a, B.a) + lv.c * 0.4, hi = Math.min(A.b, B.b) - lv.c * 0.4;
        x = lo <= hi ? K.clamp(x, lo, hi) : (Math.max(A.a, B.a) + Math.min(A.b, B.b)) / 2;
        pts.push({ x, y: A.y + A.h / 2 }, { x, y: B.y + B.h / 2, key: path[i] });
      }
      const end = spot(path[path.length - 1], L, x);
      pts.push({ x: end[0], y: end[1], key: path[path.length - 1], end: true, r });
      cr.path = pts; cr.fly = null;
      if (K.still()) { while (cr.path.length) arrive(cr.path.shift()); }
    }
    function erWalk(path, popped) {
      const st = stackAt(er.s), pts = [];
      let x = cr.x;
      for (let i = 0; i < path.length; i++) {
        const [pb, kb] = path[i], B = eL(pb, er.s).nodes[kb];
        if (!B) continue;
        const yb = st.ys[pb] + B.y + B.h / 2;
        if (i === 0) { if (popped) { cr.fly = { x0: cr.x, y0: cr.y, x1: K.clamp(x, 10, EW - 10), y1: yb, t: 0 }; } continue; }
        const [pa, ka] = path[i - 1], A = eL(pa, er.s).nodes[ka];
        if (pa === pb && A) {
          const lo = Math.max(A.a, B.a) + EC * 0.4, hi = Math.min(A.b, B.b) - EC * 0.4;
          x = lo <= hi ? K.clamp(x, lo, hi) : (Math.max(A.a, B.a) + Math.min(A.b, B.b)) / 2;
          pts.push({ x, y: st.ys[pa] + A.y + A.h / 2 });
        }
        pts.push({ x, y: yb, fall: pa !== pb });
      }
      cr.path = pts;
      if (!popped) cr.fly = null;
      if (K.still()) { cr.fly = null; const q = pts[pts.length - 1]; if (q) { cr.x = q.x; cr.y = q.y; } cr.path = []; }
    }
    function arrive(p) {
      const i = p.key && lv ? lv.drops.indexOf(p.key) : -1;
      if (i >= 0 && (pend >> i) & 1) { pend &= ~(1 << i); flyDrop(i, p); }
      if (p.end) {
        const r = p.r;
        if (r && r.ate) { wormBite = 0.5; SND('chomp'); bump = 0.2; tintKey = ''; place(); }
        if (r && r.popped) popUp(null);
        if (won(lv, G) && !over) { exitPulse = 1; bump = 0.25; F.buzz(20); dust(cr.x, cr.y, 12); F.later(() => { if (!over && won(lv, G)) finish(); }, K.still() ? 0 : 380); }
      }
    }
    function flyDrop(i, p) {
      SND('drop', bits(G.got & ~pend) - 1); F.buzz(8);
      const r = C.el.getBoundingClientRect(), R = F.root.getBoundingClientRect(), dot = F.qa('.bl-drop')[i];
      if (!dot || K.still()) { hud(); return; }
      flying |= 1 << i; hud();
      const d = K.el('span', { class: 'bl-fly' }), x0 = r.left - R.left + ox + p.x * k, y0 = r.top - R.top + oy + p.y * k, t = dot.getBoundingClientRect();
      d.style.transform = 'translate(' + x0 + 'px,' + y0 + 'px)';
      F.root.append(d); void d.offsetWidth;
      d.style.transform = 'translate(' + (t.left - R.left + t.width / 2) + 'px,' + (t.top - R.top + t.height / 2) + 'px) scale(.8)';
      F.later(() => { d.remove(); flying &= ~(1 << i); hud(); const e = F.qa('.bl-drop')[i]; if (e) e.classList.add('got'); }, 330);
    }
    function popUp(was, y0) {
      SND('pop'); F.buzz(12);
      const L = layout0(G.s), to = spot(G.at, L);
      dust(cr.x, cr.y, 9);
      cr.path = []; cr.fly = { x0: cr.x, y0: cr.y, x1: to[0], y1: to[1], t: 0 };
      if (K.still()) { cr.x = to[0]; cr.y = to[1]; cr.fly = null; }
    }
    function dust(x, y, n) { if (K.still()) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = 20 + Math.random() * 70; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, t: 0.45 + Math.random() * 0.3, r: 0.8 + Math.random() * 1.6 }); } }
    function grown() { if (lv && lv.blots.some(b => b[3])) bump = Math.max(bump, 0.12); }
    function no() { SND('no'); F.buzz(6); cr.shake = 0.25; Loop.start(); }

    // ---- the frame by frame
    function step(dt, t) {
      now = t / 1000;
      let busy = sliding || cr.path.length || cr.fly || parts.length || flyDrops.length || wormBite > 0 || bump > 0 || exitPulse > 0 || (cr.shake > 0);
      const still = K.still(), ease = still ? 1 : Math.min(1, dt * 20);
      if (mode === 'er' && er && !over) { busy = true; erTick(dt); }
      // the type and the words glide to their places
      const pos = targets();
      fs += (pos.s - fs) * ease; ph += (pos.h - ph) * ease;
      if (Math.abs(pos.s - fs) > 0.01 || Math.abs(pos.h - ph) > 0.3) busy = true;
      pos.ws.forEach((q, key) => {
        let w = wpos.get(key);
        if (!w) { wpos.set(key, { x: q.x, y: q.y, a: 0 }); w = wpos.get(key); }
        w.x += (q.x - w.x) * ease; w.y += (q.y - w.y) * ease; w.a += ((q.gone ? 0 : 1) - w.a) * ease;
        if (Math.abs(q.x - w.x) > 0.2 || Math.abs(q.y - w.y) > 0.2) busy = true;
      });
      // the creature: walking, flying up, or riding along with its words
      if (cr.fly) {
        cr.fly.t += dt / 0.34; const f = Math.min(1, cr.fly.t);
        cr.x = cr.fly.x0 + (cr.fly.x1 - cr.fly.x0) * f; cr.y = cr.fly.y0 + (cr.fly.y1 - cr.fly.y0) * f - Math.sin(f * Math.PI) * 26;
        if (f >= 1) { cr.fly = null; dust(cr.x, cr.y, 5); }
      } else if (cr.path.length) {
        let left = dt * Math.max(260, cr.path.length * 70);
        while (left > 0 && cr.path.length) {
          const p = cr.path[0], dx = p.x - cr.x, dy = p.y - cr.y, d = Math.hypot(dx, dy);
          if (d <= left) { cr.x = p.x; cr.y = p.y; left -= d; cr.path.shift(); if (Math.random() < 0.5) SND('step'); if (Math.random() < 0.4) dust(cr.x, cr.y + 3, 1); if (p.fall) dust(cr.x, cr.y, 4); arrive(p); }
          else { cr.x += dx / d * left; cr.y += dy / d * left; cr.look = dx < -0.1 ? -1 : dx > 0.1 ? 1 : cr.look; left = 0; }
        }
        cr.ph += dt * 22;
      } else if (pos.cr) {
        cr.x += (pos.cr[0] - cr.x) * ease; cr.y += (pos.cr[1] - cr.y) * ease;
        if (Math.abs(pos.cr[0] - cr.x) > 0.2 || Math.abs(pos.cr[1] - cr.y) > 0.2) busy = true;
      }
      cr.sq += ((pos.sq || 1) - cr.sq) * Math.min(1, dt * 14);
      if (cr.shake > 0) cr.shake -= dt;
      if (cr.gone) cr.gone = Math.min(1, cr.gone + dt * 2.2);
      parts = parts.filter(p => { p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; return p.t > 0; });
      wormBite = Math.max(0, wormBite - dt); bump = Math.max(0, bump - dt); exitPulse = Math.max(0, exitPulse - dt * 1.6);
      if (lv && !over && !sliding && G && (lv.exit in reachNow())) busy = true;     // the full stop breathes while it can be reached
      draw();
      if (!busy) Loop.stop();
    }
    const reachNow = () => { const V = view(); return reach(lv, layout0(V.G.s), blotsOf(lv, V.G), V.G.at); };
    // where everything wants to be now → { s, h, ws: Map(key → { x, y, gone }), cr, sq }
    function targets() {
      const ws = new Map();
      if (mode === 'er') {
        if (!er) return { s: 16, h: 100, ws };
        const s = erShown(), st = stackAt(s), first = Math.max(0, Math.floor(er.e) - 1);
        if (first > 0) wpos.forEach((v, key) => { if (+key.split(':')[0] < first) wpos.delete(key); });
        for (let i = first; i < er.paras.length; i++) {
          const L = eL(i, s);
          L.rows.forEach(r => (r.ws || []).forEach(w => ws.set(i + ':' + w[0], { x: w[1], y: st.ys[i] + r.y })));
        }
        const nd = eL(er.pi, s).nodes[er.at], sq = nd && !nd.lane ? K.clamp((nd.b - nd.a) / (EC * 1.6), 0.4, 1) : 1;
        return { s, h: st.total, ws, cr: nd ? [nd.lane ? K.clamp(cr.x, 10, EW - 10) : (nd.a + nd.b) / 2, st.ys[er.pi] + nd.y + nd.h / 2] : null, sq };
      }
      const V = view(), L = layout0(V.G.s), Le = V.G.e ? L : null;
      L.rows.forEach(r => (r.ws || []).forEach(w => ws.set(w[0], { x: w[1], y: r.y })));
      if (lv.worm >= 0 && V.G.e && !ws.has(lv.worm)) { const q = wpos.get(lv.worm); if (q) ws.set(lv.worm, { x: q.x, y: q.y, gone: 1 }); }
      const nd = L.nodes[V.G.at];
      let sq = 1;
      if (V.popped) { const o = L.nodes[G.at]; sq = 0.4; return { s: V.G.s, h: L.h, ws, cr: o ? spot(G.at, L) : spot(V.G.at, L), sq }; }
      if (nd && !nd.lane) sq = K.clamp((nd.b - nd.a) / (lv.c * 1.6), 0.5, 1);
      return { s: V.G.s, h: L.h, ws, cr: spot(V.G.at, L), sq, Le };
    }
    function erTick(dt) {
      er.t += dt;
      // the eraser comes down, faster the deeper one is, and faster still when it is far behind
      const behind = er.pi - er.e, v = (0.13 + Math.min(er.depth, 50) * 0.005) * er.speed * (behind > 1.5 ? 1 + (behind - 1.5) * 1.2 : 1);
      er.e += v * dt;
      // the creature's place as a fraction of paragraphs
      const L = eL(er.pi, er.s), nd = L.nodes[er.at], f = nd ? (nd.y + nd.h * 0.5) / (L.h + LANDH) : 0;
      if (er.e >= er.pi + f - 0.02) erOver();
    }

    // ================= drawing
    F.onTheme(() => draw());
    const ctxFont = s => s.toFixed(2) + 'px ' + SERIF;
    function fit(g, t, u) {                                   // the horizontal stretch that makes a word as wide as the table says
      let f = sx.get(t);
      if (f == null) { g.font = '100px ' + SERIF; const m = g.measureText(t).width; f = m > 0 ? K.clamp(u * 100 / m, 0.7, 1.4) : 1; sx.set(t, f); }
      return f;
    }
    function draw() {
      if (!C.w) return;
      const g = C.clear(), col = K.colors(), dark = col.dark;
      if (mode === 'er') { drawEraser(g, col); return; }
      if (!lv) return;
      const V = view(), L = layout0(V.G.s), bl = blotsOf(lv, V.G), W = lv.W, c = lv.c;
      const shake = bump > 0 && !K.still() ? Math.sin(bump * 90) * bump * 6 : 0;
      g.save(); g.translate(ox + shake, oy); g.scale(k, k);
      // the paper
      g.fillStyle = 'rgba(0,0,0,' + (dark ? 0.35 : 0.12) + ')'; K.rr(g, -12, -6, W + 24, ph + 24, 5); g.fill();
      g.fillStyle = dark ? PAPER_D : PAPER; K.rr(g, -14, -8, W + 28, ph + 24, 5); g.fill();
      // the column's edges: walls
      g.strokeStyle = 'rgba(60,40,20,.28)'; g.lineWidth = 1.2 / k;
      g.beginPath(); g.moveTo(-1.5, TOPH); g.lineTo(-1.5, ph + 4); g.moveTo(W + 1.5, TOPH); g.lineTo(W + 1.5, ph + 4); g.moveTo(-1.5, ph + 4); g.lineTo(W + 1.5, ph + 4); g.stroke();
      // the water: where the creature can go
      const easy = P.diff === 0;
      if (easy) {
        g.strokeStyle = K.alpha(WATER, 0.45); g.lineWidth = 1 / k; g.setLineDash([2 / k, 2 / k]);
        for (const key in L.nodes) { const n = L.nodes[key]; if (!n.lane && !tint.has(key) && isOpen(lv, n, bl)) g.strokeRect(n.a + 0.5, n.y + 0.5, n.b - n.a - 1, n.h - 1); }
        g.setLineDash([]);
      }
      tint.forEach((t0, key) => {
        const n = L.nodes[key]; if (!n) return;
        const a = K.clamp((now - t0) / 0.14, 0, 1); if (a <= 0) { Loop.start(); return; }
        if (a < 1) Loop.start();
        g.fillStyle = K.alpha(WATER, 0.3 * a);
        if (n.lane) g.fillRect(0, n.y + 2, W, n.h - 4);
        else g.fillRect(n.a - 0.4, n.y, n.b - n.a + 0.8, n.h);
      });
      // blots
      bl.forEach((b, i) => blot(g, b[0], b[1], b[2], i));
      // a picture the text goes around
      if (lv.fig) picture(g, lv.fig);
      // the words
      g.fillStyle = INK; g.textBaseline = 'alphabetic';
      const lh = lineH(fs);
      g.font = ctxFont(fs);
      wpos.forEach((p, key) => {
        if (key >= lv.words.length || p.a < 0.02) return;
        const w = lv.words[key], f = fit(g, w.t, w.u), by = p.y + lh * 0.5 + fs * 0.34;
        g.font = ctxFont(fs);
        g.globalAlpha = p.a;
        const isLast = key === lv.words.length - 1;
        g.save(); g.translate(p.x, by); g.scale(f, 1);
        if (isLast && w.t.endsWith('.')) { const body = w.t.slice(0, -1); g.fillText(body, 0, 0); }
        else g.fillText(w.t, 0, 0);
        g.restore();
        if (key === lv.worm && !V.G.e) worm(g, p.x, by, w.u * fs, fs);
        if (isLast) fullStop(g, p.x + w.u * fs, by, fs, lv.exit in reachTint());
      });
      g.globalAlpha = 1;
      if (lv.worm >= 0 && wormBite > 0) { const p = wpos.get(lv.worm); if (p) { g.fillStyle = INK; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(p.x + Math.random() * 20, p.y + lh * 0.5 + (Math.random() - 0.5) * 8, 1, 0, 7); g.fill(); } } }
      // drops
      lv.drops.forEach((key, i) => {
        if ((G.got >> i) & 1 && !((pend >> i) & 1)) return;
        const n = L.nodes[key]; if (!n) return;
        const open = isOpen(lv, n, bl), x = (n.a + n.b) / 2, lh = lineH(V.G.s), y = open ? n.y + n.h / 2 + (K.still() ? 0 : Math.sin(now * 3 + i) * 0.8) : n.y + lh * 0.16;
        drop(g, x, y, (open ? 0.3 : 0.16) * lh, open ? 1 : 0.55);
      });
      // the creature
      creature(g, c, lv.W);
      parts.forEach(p => { g.globalAlpha = Math.min(1, p.t * 3); g.fillStyle = INK; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); });
      g.globalAlpha = 1;
      g.restore();
    }
    const reachTint = () => { const o = {}; tint.forEach((v, key) => { o[key] = 1; }); return o; };
    function fullStop(g, x, by, s, open) {
      const r = s * 0.13 * (1 + exitPulse * 0.8), pulse = open && !K.still() ? 0.5 + 0.5 * Math.sin(now * 5) : 0;
      if (open) { g.strokeStyle = K.alpha(RED, 0.35 + pulse * 0.4); g.lineWidth = 1.2; g.beginPath(); g.arc(x + r + 0.5, by - r, r * (2.2 + pulse * 0.6), 0, 7); g.stroke(); }
      g.fillStyle = RED; g.beginPath(); g.arc(x + r + 0.5, by - r, r, 0, 7); g.fill();
    }
    function drop(g, x, y, r, a) {
      g.globalAlpha = a; g.fillStyle = '#1f3f8f';
      g.beginPath(); g.moveTo(x, y - r * 1.5); g.bezierCurveTo(x + r * 0.3, y - r * 0.8, x + r, y - r * 0.2, x + r, y + r * 0.25); g.arc(x, y + r * 0.25, r, 0, Math.PI); g.bezierCurveTo(x - r, y - r * 0.2, x - r * 0.3, y - r * 0.8, x, y - r * 1.5); g.fill();
      g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(x - r * 0.35, y + r * 0.1, r * 0.22, 0, 7); g.fill();
      g.globalAlpha = 1;
    }
    function blot(g, x, y, r, i) {
      const rng = K.rng('blot' + i);
      g.fillStyle = '#1d1a17'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      for (let j = 0; j < 7; j++) { const a = rng() * 6.3, d = r * (0.75 + rng() * 0.35), rr = r * (0.18 + rng() * 0.22); g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, rr, 0, 7); g.fill(); }
      for (let j = 0; j < 4; j++) { const a = rng() * 6.3, d = r * (1.25 + rng() * 0.4); g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.07 + 0.6, 0, 7); g.fill(); }
    }
    function picture(g, f) {
      const x = f[0] === 'l' ? 0 : lv.W - f[2], y = f[1], w = f[2], h = f[3];
      g.strokeStyle = 'rgba(60,40,20,.55)'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      g.strokeStyle = INK; g.lineWidth = 1.3; g.lineCap = 'round';
      // a teapot
      const cx = x + w / 2, cy = y + h * 0.58, r = Math.min(w, h) * 0.26;
      g.beginPath(); g.ellipse(cx, cy, r * 1.15, r * 0.9, 0, 0, 7); g.stroke();
      g.beginPath(); g.moveTo(cx + r * 1.05, cy - r * 0.2); g.quadraticCurveTo(cx + r * 1.7, cy - r * 0.3, cx + r * 1.9, cy - r * 0.9); g.stroke();
      g.beginPath(); g.arc(cx - r * 1.25, cy, r * 0.45, Math.PI * 0.5, Math.PI * 1.5); g.stroke();
      g.beginPath(); g.moveTo(cx - r * 0.5, cy - r * 0.85); g.lineTo(cx + r * 0.5, cy - r * 0.85); g.stroke();
      g.beginPath(); g.arc(cx, cy - r * 1.05, r * 0.18, 0, 7); g.stroke();
      for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(cx + r * 2 + i * 3, cy - r * 1.1); g.quadraticCurveTo(cx + r * 1.6 + i * 3, cy - r * 1.5, cx + r * 2 + i * 3, cy - r * 1.9); g.stroke(); }
      g.restore();
    }
    function worm(g, x, by, w, s) {
      const t = K.still() ? 0 : now, n = 5, seg = s * 0.17, y = by - s * 0.72 - seg;
      for (let i = 0; i < n; i++) {
        const px = x + w * 0.2 + i * seg * 1.5, py = y + Math.sin(t * 6 + i * 0.9) * seg * 0.5;
        g.fillStyle = i === n - 1 ? '#7d9b3e' : '#9cba55'; g.beginPath(); g.arc(px, py, seg * (i === n - 1 ? 1.15 : 0.95), 0, 7); g.fill();
      }
      const hx = x + w * 0.2 + (n - 1) * seg * 1.5, hy = y + Math.sin(t * 6 + (n - 1) * 0.9) * seg * 0.5;
      g.fillStyle = '#fff'; g.beginPath(); g.arc(hx + seg * 0.35, hy - seg * 0.3, seg * 0.4, 0, 7); g.fill();
      g.fillStyle = INK; g.beginPath(); g.arc(hx + seg * 0.45, hy - seg * 0.3, seg * 0.2, 0, 7); g.fill();
    }
    function creature(g, c, W) {
      if (cr.gone >= 1) return;
      const walking = cr.path.length > 0, flying = !!cr.fly, sh = cr.shake > 0 ? Math.sin(cr.shake * 60) * 2 : 0;
      const bw = Math.max(c * 1.35, 7.5), bh = bw * 1.05, sq = cr.sq, hop = walking ? Math.abs(Math.sin(cr.ph)) * bh * 0.18 : 0;
      const x = cr.x + sh, y = cr.y - hop, wx = bw * sq, wy = bh / Math.sqrt(sq) * (flying ? 1.1 : 1);
      g.save(); g.translate(x, y);
      if (cr.gone) { g.globalAlpha = 1 - cr.gone; g.scale(1 + cr.gone, 1 - cr.gone * 0.8); }
      // legs
      g.strokeStyle = INK; g.lineWidth = Math.max(0.8, bw * 0.09); g.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const lx = (i - 1) * wx * 0.32, sw = walking ? Math.sin(cr.ph + i * 2.1) * wx * 0.12 : 0;
        g.beginPath(); g.moveTo(lx, wy * 0.25); g.lineTo(lx + sw - wx * 0.08, wy * 0.58); g.stroke();
      }
      g.fillStyle = INK; g.beginPath(); g.ellipse(0, 0, wx / 2, wy / 2, 0, 0, 7); g.fill();
      // a little tuft
      g.beginPath(); g.moveTo(-wx * 0.05, -wy * 0.45); g.quadraticCurveTo(wx * 0.1, -wy * 0.85, wx * 0.28 * cr.look, -wy * 0.7); g.lineWidth = Math.max(0.8, bw * 0.08); g.stroke();
      // eyes
      const ex = cr.look * wx * 0.12, er2 = bw * 0.16;
      [-1, 1].forEach(sd => {
        g.fillStyle = '#fff'; g.beginPath(); g.arc(ex + sd * wx * 0.2, -wy * 0.12, er2, 0, 7); g.fill();
        g.fillStyle = INK; g.beginPath(); g.arc(ex + sd * wx * 0.2 + cr.look * er2 * 0.35, -wy * 0.1 + (sq < 0.7 ? er2 * 0.3 : 0), er2 * 0.55, 0, 7); g.fill();
      });
      g.restore();
    }
    function drawEraser(g, col) {
      if (!er) return;
      const dark = col.dark, W = EW, h = C.h / k;
      // the camera: the creature a third of the way down
      const s = erShown(), st = stackAt(s), want = Math.min(cr.y - h * 0.4, Math.max(eraserY(st) - 70, cr.y - h * 0.62));
      if (er.cam == null) er.cam = want;
      er.cam += (want - er.cam) * (K.still() ? 1 : 0.14);
      const cam = er.cam, ey = eraserY(st);
      g.save(); g.translate(ox, -cam * k); g.scale(k, k);
      const top = Math.max(cam - 10, ey), bottom = cam + h + 10;
      g.fillStyle = dark ? PAPER_D : PAPER; g.fillRect(-14, top, W + 28, bottom - top);
      g.strokeStyle = 'rgba(60,40,20,.28)'; g.lineWidth = 1.2 / k; g.beginPath(); g.moveTo(-1.5, top); g.lineTo(-1.5, bottom); g.moveTo(W + 1.5, top); g.lineTo(W + 1.5, bottom); g.stroke();
      // the water: as far as letting go here would take the creature
      const pl = plan(s);
      g.fillStyle = K.alpha(WATER, sliding ? 0.38 : 0.3);
      pl.water.forEach(([i, key]) => { const n = eL(i, s).nodes[key]; if (!n) return; if (n.lane) g.fillRect(0, st.ys[i] + n.y + 2, W, n.h - 4); else g.fillRect(n.a - 0.4, st.ys[i] + n.y, n.b - n.a + 0.8, n.h); });
      for (let i = er.pi; i < pl.pi; i++) { g.fillRect(0, st.ys[i] + st.hs[i] + 2, W, LANDH - 4); }
      // the words
      g.fillStyle = INK; g.font = ctxFont(fs);
      const lh = lineH(fs);
      wpos.forEach((p, key) => {
        const [i, kk] = key.split(':').map(Number), pl = er.paras[i];
        if (!pl || p.y + lh < top || p.y > bottom) return;
        const w = pl.words[kk], f = fit(g, w.t, w.u);
        g.font = ctxFont(fs);
        g.save(); g.translate(p.x, p.y + lh * 0.5 + fs * 0.34); g.scale(f, 1); g.fillText(w.t, 0, 0); g.restore();
      });
      // blank lines between paragraphs: a faint rule
      g.strokeStyle = 'rgba(60,40,20,.18)'; g.lineWidth = 1 / k;
      for (let i = 0; i < er.paras.length; i++) { const y = st.ys[i] + st.hs[i] + LANDH / 2; if (y > top && y < bottom) { g.beginPath(); g.moveTo(W * 0.42, y); g.lineTo(W * 0.58, y); g.stroke(); } }
      creature(g, EC, W);
      parts.forEach(p => { g.globalAlpha = Math.min(1, p.t * 3); g.fillStyle = INK; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); });
      g.globalAlpha = 1;
      // the eraser: a pink block that rubs from side to side
      const bx = W / 2 + (K.still() ? 0 : Math.sin(now * 9) * W * 0.28);
      g.fillStyle = 'rgba(240,160,170,.18)'; g.fillRect(-14, ey - 60, W + 28, 60);
      g.save(); g.translate(bx, ey - 8); g.rotate(-0.12);
      g.fillStyle = '#e98a97'; K.rr(g, -26, -16, 52, 22, 4); g.fill();
      g.fillStyle = '#3d5fa8'; g.fillRect(-26, -16, 18, 22);
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-6, -14, 30, 4);
      g.restore();
      g.fillStyle = 'rgba(200,120,130,.55)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(bx - 30 + i * 13, ey + 1 + (i % 2) * 2, 1.2, 0, 7); g.fill(); }
      g.restore();
      // out of sight above: a pink edge that grows stronger as it comes
      if (ey < cam - 4) {
        const near = K.clamp(1 - (cam - ey) / (h * 1.4), 0.12, 0.85), gr = g.createLinearGradient(0, 0, 0, 34);
        gr.addColorStop(0, 'rgba(233,138,151,' + near + ')'); gr.addColorStop(1, 'rgba(233,138,151,0)');
        g.fillStyle = gr; g.fillRect(0, 0, C.w, 34);
        g.save(); g.translate(C.w / 2 + (K.still() ? 0 : Math.sin(now * 9) * 30), 2); g.fillStyle = '#e98a97'; K.rr(g, -14, -6, 28, 12, 3); g.fill(); g.fillStyle = '#3d5fa8'; g.fillRect(-14, -6, 10, 12); g.restore();
      }
    }
    // the eraser's line on the column
    function eraserY(st) {
      const i = Math.floor(er.e), f = er.e - i;
      if (i < 0) return er.e * 80;
      if (i >= er.paras.length) return st.total;
      return st.ys[i] + f * (st.hs[i] + LANDH);
    }

    // ================= the hand
    // the slider: the thumb follows the finger; a tap beside it is one step
    let slideFrom = 0;
    F.off(K.drag(bar, {
      down(p) { bar.classList.add('on'); slideFrom = live; sliding = true; const r = track.getBoundingClientRect(); p.w = r.width; p.left = r.left - bar.getBoundingClientRect().left; Loop.start(); },
      move(p) {
        if (!p.moved) return;
        const lo = mode === 'er' ? LO : lv.lo, hi = mode === 'er' ? HI : lv.hi, was = Math.round(live);
        live = K.clamp(slideFrom + p.dx / (p.w / (hi - lo)), lo, hi);
        if (Math.round(live) !== was) {
          SND('tick', Math.round(live) - lo); F.coach.done();
          if (mode !== 'er') { const V = view(); if (V.popped) SND('squeeze'); }
          else if (plan(Math.round(live)).popped) SND('squeeze');
        }
        knob(); place(); Loop.start();
      },
      up(p) {
        sliding = false; bar.classList.remove('on');
        const lo = mode === 'er' ? LO : lv.lo, hi = mode === 'er' ? HI : lv.hi;
        if (!p.moved) {                                         // a tap on the track: one step that way
          const at = (p.x - p.left) / p.w * (hi - lo) + lo, cur = mode === 'er' ? er.s : G.s;
          if (Math.abs(at - cur) > 0.5) nudge(at > cur ? 1 : -1); else place();
          return;
        }
        setSize(live); place(); Loop.start();
      },
      cancel() { sliding = false; bar.classList.remove('on'); live = mode === 'er' ? er.s : G.s; place(); Loop.start(); }
    }));
    bar.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { nudge(-1); e.preventDefault(); e.stopPropagation(); } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { nudge(1); e.preventDefault(); e.stopPropagation(); } });
    // the page: tap or drag where the creature should go; two fingers pinch the size
    const fingers = new Map();
    let pinch = null;
    F.off(K.drag(C.el, {
      many: true,
      down(p) {
        fingers.set(p.id, p);
        if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, s: mode === 'er' ? er.s : G.s }; sliding = true; slideFrom = pinch.s; }
        else if (mode !== 'er') aim(p, false);
      },
      move(p) {
        if (pinch && fingers.size >= 2) {
          const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y), lo = mode === 'er' ? LO : lv.lo, hi = mode === 'er' ? HI : lv.hi, was = Math.round(live);
          live = K.clamp(pinch.s * d / pinch.d, lo, hi);
          if (Math.round(live) !== was) SND('tick', Math.round(live) - lo);
          knob(); place(); Loop.start(); return;
        }
        if (!pinch && p.moved && mode !== 'er') aim(p, true);
      },
      up(p) {
        fingers.delete(p.id);
        if (pinch) { if (!fingers.size) { pinch = null; sliding = false; setSize(live); place(); Loop.start(); } return; }
        if (mode !== 'er' && !p.moved) aim(p, false, true);
      },
      cancel(p) { fingers.delete(p.id); if (!fingers.size && pinch) { pinch = null; sliding = false; live = mode === 'er' ? er.s : G.s; place(); Loop.start(); } }
    }));
    // the node under a point (page units), or the nearest that can be reached
    let aimed = null;
    function aim(p, dragging, tap) {
      if (over || !lv) return;
      const x = (p.x - ox) / k, y = (p.y - oy) / k, L = layout0(G.s), from = reach(lv, L, blotsOf(lv, G), G.at);
      let best = null, bd = 1e9;
      for (const key in from) {
        const n = L.nodes[key], cx = K.clamp(x, n.a, n.b), cy = K.clamp(y, n.y, n.y + n.h), d = Math.hypot(cx - x, (cy - y) * 1.3);
        if (d < bd) { bd = d; best = key; }
      }
      const reachable = best && bd <= Math.max(14, 30 / k);
      if (!reachable) { if (tap) no(); return; }
      if (best === G.at) { if (tap) { cr.shake = 0; } return; }
      if (dragging && best === aimed) return;
      if (!tap && !dragging) { aimed = best; return; }
      aimed = best; goTo(best);
    }

    // ================= sheets and the bar on top
    function hud(fly) {
      const what = F.q('[data-v="what"]'), two = F.q('[data-v="two"]');
      if (mode === 'er') {
        F.q('[data-k="what"]').textContent = 'Depth'; what.textContent = er ? er.depth : 0;
        F.q('[data-k="two"]').textContent = 'Best'; two.textContent = Math.max(D.state.deep, er ? er.depth : 0);
        F.q('[data-act="undo"]').disabled = true; F.q('[data-act="again"]').disabled = false;
      } else {
        F.q('[data-k="what"]').textContent = mode === 'day' ? 'Daily' : 'Page';
        what.textContent = mode === 'day' ? new Date(today + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : idx + 1;
        F.q('[data-k="two"]').textContent = 'Drops';
        const shown = G.got & ~pend & ~flying;
        two.innerHTML = lv.drops.map((x, i) => '<i class="bl-drop' + ((shown >> i) & 1 ? ' on' : '') + '"></i>').join('');
        two.setAttribute('aria-label', bits(G.got) + ' of ' + lv.drops.length + ' drops');
        F.q('[data-act="undo"]').disabled = !past.length || over;
        F.q('[data-act="again"]').disabled = !moves.length || moves[moves.length - 1][0] === 'r' || over;
      }
      C.el.setAttribute('aria-label', mode === 'er' ? 'The Eraser, depth ' + (er ? er.depth : 0) : 'Page with ' + lv.words.length + ' words, type size ' + G.s);
    }
    function pages() {
      const at = D.state.at;
      const s = F.sheet({ title: 'Pages', html: '<div class="ck-cells">' + PAGES.map((pg, i) => {
        const st = D.state.st[pg.id], locked = i > at;
        return `<button class="ck-cell${st != null ? ' done' : ''}" data-n="${i}"${mode === 'lv' && i === idx ? ' aria-current="true"' : ''}${locked ? ' disabled' : ''} aria-label="Page ${i + 1}">${i + 1}${st != null ? K.stars(st) : locked ? K.icon('lock') : ''}</button>`;
      }).join('') + '</div>', buttons: [
        { label: D.state.d[today] != null ? 'Daily · ' + D.state.d[today] + ' of 3' : 'Daily page', icon: 'calendar', run: () => { startDaily(); return false; } },
        { label: 'The Eraser', icon: 'flame', go: true, run: () => { startEraser(); return false; } }] });
      s.body.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b && !b.disabled) startPage(+b.dataset.n); });
      const here = s.q('[aria-current]') || s.q('[data-n="' + at + '"]');
      if (here) here.scrollIntoView({ block: 'center' });
    }
    function settings() {
      const box = K.el('div', { class: 'bl-set' });
      box.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => F.setSound(v) }));
      box.append(K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, 'Difficulty'), K.seg({ options: [[0, 'Easy'], [1, 'Normal'], [2, 'Hard']], value: P.diff, onChange: v => { P.set('diff', +v); if (er) er.speed = [0.75, 1, 1.3][+v]; draw(); } })]));
      F.sheet({ title: 'Settings', node: box, buttons: [{ label: 'Start over', icon: 'trash', no: true, run: () => { F.confirm({ title: 'Start over?', text: 'Pages, stars and the Eraser best will be gone on all your devices.', ok: 'Start over', no: true }).then(y => { if (!y) return; D.state = clean({}); D.save(); P.set('game', null); startPage(0); }); } }, { label: 'Done', go: true }] });
    }

    F.peek = () => ({ mode, idx, G, er: er && { s: er.s, pi: er.pi, at: er.at, e: er.e, depth: er.depth }, over, lv: lv && { exit: lv.exit, drops: lv.drops, c: lv.c, lo: lv.lo, hi: lv.hi }, busy: cr.path.length > 0 || !!cr.fly, moves: moves.slice(),
      // a key's place on the screen, for real touches
      at: key => { const L = layout0(G.s), n = L.nodes[key], r = C.el.getBoundingClientRect(); if (!n) return null; return [r.left + ox + ((n.a + n.b) / 2) * k, r.top + oy + (n.y + n.h / 2) * k]; },
      size: s => { const r = track.getBoundingClientRect(), lo = mode === 'er' ? LO : lv.lo, hi = mode === 'er' ? HI : lv.hi; return [r.left + (s - lo) / (hi - lo) * r.width, r.top + r.height / 2]; },
      thumb: () => { const r = thumb.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; } });

    // ---- go on where it was left
    const was = P.game;
    try {
      if (was && was.m === 'day' && was.day === today) { setUp(dailyPage(today), 'day', was.mv); }
      else if (was && was.m === 'lv' && was.i >= 0 && was.i <= D.state.at && PAGES[was.i]) { idx = was.i; setUp(PAGES[idx], 'lv', was.mv); }
      else startPage(D.state.at);
    } catch (e) { P.set('game', null); startPage(D.state.at); }
  }

  Cade.registerWidget({
    name: 'Between the Lines',
    description: 'Slide the type size to reflow a paragraph and lead a little ink creature through the gaps to the full stop',
    icon: '🐜',
    tags: 'game,puzzle,words,typography,reflow,font size,ink,levels,daily,endless',
    open
  });
})();
