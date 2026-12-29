/* Between the Lines — a little ink creature walks in the white between the lines of a book.
 * Change the size of the type (or its spacing, or the margins) and the paragraph flows anew:
 * gaps between words open and close, ascenders and descenders pinch the lanes shut, and the
 * creature rides along on the word under its feet. 80+ pages in 8 chapters; the paragraphs are the story.
 * The type is set here, with a fixed table of widths, so a page has the same gaps on every device.
 * Rules, layout and the solver need no page: node txt/widgets/betweenlines/betweenlines.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // Type. Everything below is in thousandths of a page unit, integers only, so that every
  // device breaks the lines in the same places.
  // =========================================================================
  const M = 1000;
  const PITCH = 24 * M;                               // baseline to baseline, the same at every size
  const CW = 6 * M, CH = 8 * M;                       // the creature: what it needs to pass
  const SIZES = [13, 15, 17, 19, 21, 23];
  const TRACKS = [0, 45, 90];                         // letter spacing, em/1000
  const MARGINS = [0, 16, 32];                        // the text block shrinks by this on each side
  const PAGE = { w: 324, h: 520 };
  const WD = { ' ': 250, '.': 250, ',': 250, ';': 278, ':': 278, '!': 333, '?': 444, "'": 333, '’': 333, '‘': 333, '"': 408, '“': 444, '”': 444,
    '(': 333, ')': 333, '-': 333, '–': 500, '—': 1000, '*': 500, '†': 500, '‡': 500, '&': 778, '/': 278, '¶': 540, '§': 500, '#': 500, '…': 1000, '¹': 300, '²': 300, '³': 300 };
  'a444b500c444d500e444f333g500h500i278j278k500l278m778n500o500p500q500r333s389t278u500v500w722x500y500z444A722B667C667D722E611F556G722H722I333J389K722L611M889N722O722P556Q722R667S556T611U722V722W944X722Y722Z611'
    .replace(/([A-Za-z])(\d+)/g, (m, c, n) => { WD[c] = +n; });
  '0123456789'.split('').forEach(c => { WD[c] = 500; });
  const wd = c => WD[c] || 500;
  // how far a glyph reaches up into the lane above and down into the lane below (em/1000)
  const top = c => (/[bdfhkl]/.test(c) ? 690 : c === 't' ? 580 : /[ij]/.test(c) ? 660 : /[A-Z0-9]/.test(c) ? 662 : /['’‘"“”()!?&*†‡¹²³§¶#]/.test(c) ? 690 : /[.,]/.test(c) ? 110 : /[-–—]/.test(c) ? 280 : 460);
  const bot = c => (/[gjpqy]/.test(c) ? 220 : c === 'Q' ? 150 : /[,;]/.test(c) ? 150 : /[()]/.test(c) ? 200 : 0);
  const PAREN = c => c === '(' || c === ')';

  // =========================================================================
  // The text of a page, with a little markup:
  //   *a few words*  italic (a slope)        **word**  bold (a wall)          {lost|found}  changes when stood on
  //   [only]  a loose word that can be pushed  word^  a footnote mark         wo<r>ld  a missing letter (the goal)
  //   " / "  a line break   "\n\n" a new paragraph   ">" at the start of a line: set to the right
  // =========================================================================
  function parse(src) {
    const words = [];
    let it = false, bf = false, para = true, nl = false, right = false;
    String(src).replace(/\r/g, '').split(/(\n\s*\n|\s+)/).forEach(tok => {
      if (!tok) return;
      if (/^\n\s*\n$/.test(tok)) { para = true; right = false; return; }
      if (/^\s+$/.test(tok)) return;
      if (tok === '/') { nl = true; right = false; return; }
      if (tok === '>') { nl = true; right = true; return; }
      let t = tok, w = { t: '', st: 0, para, nl: nl || para, right };
      para = false; nl = false;
      if (t.startsWith('**')) { bf = true; t = t.slice(2); }
      if (t.startsWith('*')) { it = true; t = t.slice(1); }
      w.st = bf ? 2 : it ? 1 : 0;
      if (t.endsWith('**')) { bf = false; t = t.slice(0, -2); } else if (t.endsWith('*')) { it = false; t = t.slice(0, -1); }
      if (t.endsWith('^')) { w.fn = 1; t = t.slice(0, -1); }
      let m = /^\{([^|}]*)\|([^}]*)\}(.*)$/.exec(t);
      if (m) { w.alt = m[2] + m[3]; t = m[1] + m[3]; }
      m = /^\[([^\]]+)\](.*)$/.exec(t);
      if (m) { w.loose = 1; t = m[1] + m[2]; }
      m = /^(.*)<(.)>(.*)$/.exec(t);
      if (m) { w.miss = m[1].length; w.letter = m[2]; t = m[1] + m[2] + m[3]; }
      w.t = t;
      if (/^[“"]/.test(t) || /^\(?“/.test(t)) w.qo = 1;
      if (/”[.,;:!?)—]*$/.test(t)) w.qc = 1;
      if (/;$/.test(t)) w.semi = 1;
      words.push(w);
    });
    return words;
  }
  // Where a long word may break: between two consonants with vowels around, never near its ends
  function hyphens(t) {
    const out = [], v = c => /[aeiouyAEIOUY]/.test(c), L = c => /[a-zA-Z]/.test(c);
    const core = t.replace(/[^a-zA-Z].*$/, '');
    if (core.length < 7) return out;
    for (let k = 3; k <= core.length - 3; k++) {
      const a = core[k - 1], b = core[k];
      if (L(a) && L(b) && !v(a) && !v(b) && v(core[k - 2]) && v(core[k + 1]) && !/^(th|ch|sh|ph|wh|ck|ng)$/i.test(a + b)) out.push(k);
    }
    return out;
  }

  // the glyphs of a run of text: [x0, x1, top, bottom, char], left at 0 → { w, g }
  function run(text, s, tr, bold) {
    const g = [];
    let x = 0;
    for (let i = 0; i < text.length; i++) {
      const c = text[i], a = Math.round(wd(c) * (bold ? 1.07 : 1)) * s;
      g.push([x, x + a, top(c) * s, bot(c) * s, c]);
      x += a + (i < text.length - 1 ? tr * s : 0);
    }
    return { w: x, g };
  }

  // =========================================================================
  // Setting a flow of text into its frames → rows of placed pieces of words
  //   flow: { words, frames: [{ x, y, w, rows }], pitch, size(L) , just, hyph, drop, excl: [[x0,y0,x1,y1]] }
  // =========================================================================
  function rowsOf(flow, L) {
    const d = (flow.fixed ? 0 : MARGINS[L.m]) * M, P = flow.pitch || PITCH, out = [];
    flow.frames.forEach((f, fi) => {
      for (let r = 0; r < f.rows; r++) {
        const y = f.y * M + r * P, x0 = f.x * M + d, x1 = (f.x + f.w) * M - d;
        let parts = [[x0, x1]];
        (flow.excl || []).forEach(e => {
          if (e[1] * M >= y + P * 0.3 || e[3] * M <= y - P * 0.75) return;
          const a = e[0] * M - 4 * M, b = e[2] * M + 4 * M;
          parts = parts.flatMap(p => (b <= p[0] || a >= p[1] ? [p] : [[p[0], a], [b, p[1]]].filter(q => q[1] - q[0] > 0)));
        });
        out.push({ fr: fi, r, y, x0, x1, parts, items: [] });
      }
    });
    return out;
  }
  function setFlow(flow, L, V, order) {
    const s = flow.size ? flow.size(L) : SIZES[L.s], tr = flow.fixed ? 0 : TRACKS[L.t], rows = rowsOf(flow, L), items = [];
    const words = flow.words, space = (250 + 2 * tr) * s, ind = flow.noIndent ? 0 : 1000 * s, P = flow.pitch || PITCH;
    const textOf = i => (words[i].alt != null && V.ch && V.ch[flow.cid + i] ? words[i].alt : words[i].t);
    let k = 0, rest = null, slot = 0, over = false;
    const slots = [];
    rows.forEach(row => row.parts.forEach((p, pi) => slots.push({ row, p, pi })));
    while (k < order.length && slot < slots.length) {
      const S = slots[slot++], row = S.row, line = [];
      let x = S.p[0], cap = S.p[1] - S.p[0];
      if (cap < 3 * s * 1000 && !line.length) continue;               // too narrow beside a picture
      const first = rest ? null : words[order[k]];
      if (first && first.para && k > 0 && S.pi === 0 && !(flow.drop && k === 0)) { x += ind; cap -= ind; }
      if (first && first.para && k === 0 && !flow.drop && !flow.noIndent) { x += ind; cap -= ind; }
      let used = 0, broke = false, endPara = false;
      while (k < order.length) {
        const i = order[k], w = words[i];
        if (line.length && w.nl) { endPara = true; break; }
        const t = rest ? rest.t : textOf(i), R = run(t, s, tr, w.st === 2), need = (line.length ? space : 0) + R.w;
        if (used + need <= cap || (!line.length && R.w > cap && !(flow.hyph && hyphens(t).length))) {
          line.push({ w: i, f: rest ? 2 : 0, t, R, st: w.st });
          used += need; rest = null; k++;
          continue;
        }
        if (flow.hyph) {                                                // break the word with a hyphen if a part fits
          const hs = hyphens(t).filter(h => h >= 3).reverse();
          let done = false;
          for (const h of hs) {
            const a = t.slice(0, h) + '-', Ra = run(a, s, tr, w.st === 2);
            if (used + (line.length ? space : 0) + Ra.w <= cap) { line.push({ w: i, f: rest ? 3 : 1, t: a, R: Ra, st: w.st }); used += (line.length > 1 ? space : 0) + Ra.w; rest = { t: t.slice(h) }; done = true; break; }
          }
          if (done) { broke = true; break; }
        }
        if (!line.length) { line.push({ w: i, f: rest ? 2 : 0, t, R, st: w.st }); used += R.w; rest = null; k++; }   // nothing else fits
        break;
      }
      const last = k >= order.length, al = line.length && words[line[0].w].right && line[0].f === 0;
      const just = flow.just && !last && !endPara && !(k < order.length && words[order[k]].nl && !rest) && line.length > 1;
      let slack = cap - used, extra = 0, rem = 0;
      if (just) { extra = Math.floor(slack / (line.length - 1)); rem = slack - extra * (line.length - 1); }
      if (al) x += slack;
      line.forEach((it, j) => {
        if (j) x += space + extra + (j <= rem ? 1 : 0);
        const g = it.R.g.map(q => [q[0] + x, q[1] + x, q[2], q[3], q[4]]);
        const o = { w: it.w, f: it.f, t: it.t, st: it.st, x0: x, x1: x + it.R.w, y: row.y, s, g, row, fl: flow.fi };
        row.items.push(o); items.push(o);
        x += it.R.w;
      });
      if (broke) row.hy = row.items[row.items.length - 1];
    }
    if (k < order.length || rest) over = true;
    return { rows, items, over, s, P };
  }

  // =========================================================================
  // The world of a page at one setting of the levers: lanes cut into segments, the gaps that
  // join them, the places to stand. A spot is [flow, word, side]: side 0 on top of the word,
  // side 1 under it. The creature rides along with that word when the text flows anew.
  // =========================================================================
  function sub(list, a, b) { return list.flatMap(p => (b <= p[0] || a >= p[1] ? [p] : [[p[0], a], [b, p[1]]].filter(q => q[1] > q[0]))); }
  function world(lv, L, V) {
    const flows = lv.flows.map(fl => setFlow(fl, L, V, orderOf(lv, fl, V)));
    const segs = [], adj = [], spots = new Map(), doors = [];
    const obst = (lv.obst || []).map(o => (o.length === 3 ? [(o[0] - o[2]) * M, (o[1] - o[2]) * M, (o[0] + o[2]) * M, (o[1] + o[2]) * M] : o.map(v => v * M)));
    const laneSeg = [];                                                    // [flow][frame][lane] → segment ids, left to right
    const edge = (a, b, kind, id, x, y) => { adj[a].push([b, kind || 0, id, x, y]); };       // x, y: where it goes through
    const both = (a, b, kind, id, x, y, x2, y2) => { edge(a, b, kind, id, x, y); edge(b, a, kind, id, x2 == null ? x : x2, y2 == null ? y : y2); };
    flows.forEach((F, fi) => {
      const fl = lv.flows[fi], P = F.P, half = CW / 2;
      laneSeg[fi] = [];
      fl.frames.forEach((fr, ri) => {
        const rows = F.rows.filter(r => r.fr === ri), d = (fl.fixed ? 0 : MARGINS[L.m]) * M, X0 = fr.x * M + d, X1 = (fr.x + fr.w) * M - d;
        laneSeg[fi][ri] = [];
        for (let i = 0; i <= rows.length; i++) {
          const below = rows[i], above = rows[i - 1], yT = above ? above.y : below.y - P, yB = below ? below.y : above.y + P;
          let block = [];
          const tall = below ? below.items : [], low = above ? above.items : [];
          tall.forEach(it => {
            if (it.st === 2) block.push([it.x0, it.x1]);
            it.g.forEach(g => { if (PAREN(g[4])) block.push([g[0], g[1]]); if (P - g[2] < CH) block.push([g[0], g[1]]); });
          });
          low.forEach(it => it.g.forEach(g => {
            if (PAREN(g[4])) block.push([g[0], g[1]]);
            if (!g[3]) return;
            if (P - g[3] < CH) block.push([g[0], g[1]]);
            tall.forEach(t => { if (t.x1 <= g[0] || t.x0 >= g[1]) return; t.g.forEach(h => { if (h[1] > g[0] && h[0] < g[1] && P - h[2] - g[3] < CH) block.push([Math.max(g[0], h[0]), Math.min(g[1], h[1])]); }); });
          }));
          obst.concat((fl.excl || []).map(e => e.map(v => v * M))).forEach(o => { if (o[1] < yB - M && o[3] > yT + M) block.push([o[0], o[2]]); });
          let free = [[X0 + half, X1 - half]];
          block.forEach(b => { free = sub(free, b[0] - half, b[1] + half); });
          // italics: a slope you slide down, left to right only, and cannot stand on
          const slopes = [];
          tall.forEach(it => { if (it.st !== 1) return; const a = it.x0 - half, b = it.x1 + half, inside = free.some(p => p[0] <= a && p[1] >= b); free = sub(free, a, b); if (inside) slopes.push([a, b]); });
          const ids = free.map(p => { const id = segs.length; segs.push({ id, fl: fi, fr: ri, lane: i, x0: p[0], x1: p[1], y: Math.round((yT + yB) / 2), yT, yB }); adj.push([]); return id; });
          laneSeg[fi][ri][i] = ids;
          slopes.forEach(sl => { const a = ids.find(j => segs[j].x1 === sl[0]), b = ids.find(j => segs[j].x0 === sl[1]); if (a != null && b != null) edge(a, b, 2, null, sl[0], sl[1]); });
        }
        // the gaps in each row join the lane above with the lane below
        rows.forEach((row, i) => {
          const up = laneSeg[fi][ri][i], dn = laneSeg[fi][ri][i + 1];
          let open = row.parts.map(p => p.slice());
          row.items.forEach(it => { open = sub(open, it.x0, it.x1); });
          obst.forEach(o => { if (o[1] < row.y + P * 0.15 && o[3] > row.y - P * 0.6) open = sub(open, o[0], o[2]); });
          const ways = [];
          open.forEach(g => {
            const semi = !(lv.off && lv.off[1]) && row.items.find(it => it.x1 === g[0] && fl.words[it.w].semi && it.f !== 1);
            if (semi) { const id = fi + ':' + semi.w; if (!(V.semi && V.semi[id])) ways.push([g[0] + Math.min(half, (g[1] - g[0]) >> 1), Math.max(g[0] + Math.min(half, (g[1] - g[0]) >> 1), g[1] - half), 1, id]); return; }
            if (g[1] - g[0] >= CW) ways.push([g[0] + half, g[1] - half, 0]);
          });
          if (row.hy && !(lv.off && lv.off.hy)) { const h = row.hy.g[row.hy.g.length - 1], x = (h[0] + h[1]) >> 1; ways.push([x, x, 0]); }       // a broken word leaves a door
          ways.forEach(w => up.forEach(a => dn.forEach(b => {
            const A = segs[a], B = segs[b], lo = Math.max(A.x0, B.x0, w[0]), hi = Math.min(A.x1, B.x1, w[1]);
            if (lo <= hi) { const gx = K.clamp(w[2] === 1 ? w[0] : (lo + hi) >> 1, lo, hi); both(a, b, w[2], w[3], gx, row.y); if (w[2] === 1) doors.push({ id: w[3], a, b, x: gx, y: row.y }); }
          })));
        });
      });
      // columns side by side: the lanes meet across the gutter
      if (fl.join) for (let ri = 1; ri < fl.frames.length; ri++) {
        const A = laneSeg[fi][ri - 1], B = laneSeg[fi][ri];
        for (let i = 0; i < Math.min(A.length, B.length); i++) {
          const a = A[i][A[i].length - 1], b = B[i][0];
          if (a == null || b == null) continue;
          const fa = fl.frames[ri - 1], fb = fl.frames[ri], d = (fl.fixed ? 0 : MARGINS[L.m]) * M;
          if (segs[a].x1 === (fa.x + fa.w) * M - d - CW / 2 && segs[b].x0 === fb.x * M + d + CW / 2) both(a, b, 3, null, segs[a].x1, segs[b].x0, segs[b].x0, segs[a].x1);
        }
      }
      // places to stand
      F.items.forEach(it => {
        if (it.f >= 2) return;                                           // the second half of a broken word belongs to the first
        const ri = it.row.fr, i = F.rows.filter(r => r.fr === ri).indexOf(it.row), x = (it.x0 + it.x1) >> 1;
        [[0, i], [1, i + 1]].forEach(([side, lane]) => {
          if (side === 0 && it.st) return;                                // no standing on bold or italic
          const id = (laneSeg[fi][ri][lane] || []).find(j => segs[j].x0 <= x && segs[j].x1 >= x);
          if (id != null) spots.set(fi + ':' + it.w + ':' + side, { seg: id, x, y: segs[id].y, fl: fi, w: it.w, side, it });
        });
      });
    });
    // doors in pairs: an opening quote leads to its closing one; a footnote mark to its note
    const pairs = [];
    lv.flows.forEach((fl, fi) => {
      let open = [];
      orderOf(lv, fl, V).forEach(i => { const w = fl.words[i]; if (w.qo) open.push(i); if (w.qc && open.length) { const a = open.shift(); if (a !== i) pairs.push([fi + ':' + a, fi + ':' + i, 4]); } });
      if (fl.note != null) fl.words.forEach((w, i) => { if (w.fn) pairs.push([fi + ':' + i, fl.note + ':0', 5]); });
    });
    pairs.forEach(p => { const a = spots.get(p[0] + ':0'), b = spots.get(p[1] + ':0'); if (a && b && !(lv.off && lv.off[p[2]])) both(a.seg, b.seg, p[2], p[0] + ':0', a.x, b.x, b.x, a.x); });
    return { L, V, flows, segs, adj, spots, doors, pairs };
  }
  // the order of the words: loose ones may have been pushed along
  function orderOf(lv, fl, V) {
    const o = fl.words.map((w, i) => i);
    if (!V.lo) return o;
    fl.words.forEach((w, i) => {
      const d = V.lo[fl.cid + i] | 0;
      if (!d) return;
      const at = o.indexOf(i), to = K.clamp(at + d, 0, o.length - 1);
      o.splice(at, 1); o.splice(to, 0, i);
    });
    return o;
  }

  // where one can walk from a segment without using a once-only door: → Set of segments
  function reach(W, from) {
    const seen = new Set([from]), q = [from];
    while (q.length) { const a = q.pop(); W.adj[a].forEach(e => { if (e[1] !== 1 && !seen.has(e[0])) { seen.add(e[0]); q.push(e[0]); } }); }
    return seen;
  }
  // the way from a segment to another, fewest once-only doors first → [[seg, kind, id] …] or null
  function path(W, from, to) {
    const best = new Map([[from, 0]]), prev = new Map(), dq = [[from, 0]];
    while (dq.length) {
      const [a, c] = dq.shift();
      if (c > best.get(a)) continue;
      if (a === to) break;
      W.adj[a].forEach(e => { const n = c + (e[1] === 1 ? 1 : 0); if (!best.has(e[0]) || n < best.get(e[0])) { best.set(e[0], n); prev.set(e[0], [a, e]); if (e[1] === 1) dq.push([e[0], n]); else dq.unshift([e[0], n]); } });
    }
    if (!best.has(to)) return null;
    const out = [];
    for (let s = to; s !== from;) { const p = prev.get(s); out.push([s, p[1][1], p[1][2]]); s = p[0]; }
    return out.reverse();
  }

  // =========================================================================
  // A page: its flows built from the book's description of it
  // =========================================================================
  const PG = { x: 26, y: 84, w: 272, rows: 17 };
  function page(spec) {
    const flows = [], o = spec.o || {}, fl0 = { fi: 0, cid: 'a', words: parse(spec.text), pitch: PITCH, just: o.rag ? false : true, hyph: !!o.hyph, drop: !!o.drop, excl: [], join: false };
    const R = o.rows || PG.rows, top = PG.y;
    if (o.cols) { const g = 16, w = (PG.w - g) / 2; fl0.frames = [{ x: PG.x, y: top, w, rows: R }, { x: PG.x + w + g, y: top, w, rows: R }]; fl0.join = true; fl0.noIndent = true; }
    else fl0.frames = [{ x: PG.x, y: top, w: PG.w, rows: R }];
    if (o.verse || o.letter) { fl0.just = false; fl0.noIndent = !!o.verse; }
    if (fl0.drop && fl0.words.length) { fl0.dropChar = fl0.words[0].t[0]; fl0.words[0].t = fl0.words[0].t.slice(1); }
    if (fl0.drop) fl0.excl.push([PG.x - 1, top - 21, PG.x + 39, top + PITCH / M + 6]);
    if (o.fig) { const f = o.fig, w = f[2], x = f[0] === 'r' ? PG.x + PG.w - w : PG.x; fl0.excl.push([x, top + f[1] * 24 - 20, x + w, top + (f[1] + f[3]) * 24 - 14]); }
    flows.push(fl0);
    if (spec.note) {                                                     // a footnote under a rule at the foot of the page
      const fw = parse('¹ ' + spec.note), rows = o.noteRows || 3;
      fl0.frames[0].rows = Math.min(fl0.frames[0].rows, R - rows - 1); fl0.note = 1;
      flows.push({ fi: 1, cid: 'n', words: fw, pitch: 18 * M, size: () => 11, fixed: true, just: false, noIndent: true, frames: [{ x: PG.x, y: top + (R - rows) * 24 + 8, w: PG.w, rows }], excl: [] });
    }
    if (spec.facing) {                                                   // the facing page, with its own creature
      flows.push({ fi: flows.length, cid: 'f', words: parse(spec.facing), pitch: PITCH, just: true, hyph: !!o.hyph, frames: [{ x: PAGE.w + PG.x, y: top, w: PG.w, rows: R }], excl: [] });
    }
    return { id: spec.id, flows, obst: o.blots || [], spec, spread: !!spec.facing };
  }

  // the levers as one key; a variant (what was changed on the page) as one key
  const Lk = L => L.s + '.' + L.t + '.' + L.m;
  const Vk = V => Object.keys(V.ch || {}).sort().join(',') + '/' + Object.keys(V.lo || {}).filter(k => V.lo[k]).sort().map(k => k + V.lo[k]).join(',') + '/' + Object.keys(V.semi || {}).sort().join(',');
  const copyV = V => ({ ch: Object.assign({}, V.ch), lo: Object.assign({}, V.lo), semi: Object.assign({}, V.semi) });

  // =========================================================================
  // Playing a page: the state, and what may be done to it
  //   G = { lv, L, V, at: [spot key per creature], home: [true when a creature is at its goal], moves }
  // =========================================================================
  function Game(lv, level) {
    const cache = new Map();
    const W = (L, V) => { const k = Lk(L) + '|' + Vk(V); let w = cache.get(k); if (!w) { if (cache.size > 400) cache.clear(); w = world(lv, L, V); cache.set(k, w); } return w; };
    return { lv, level, W };
  }
  const goalsOf = (lv, lev) => lev.goal.map(g => g);                     // [[flow, word]] or [[flow, 'foot']]
  function atGoal(Wd, key, goal) {
    const sp = Wd.spots.get(key);
    if (!sp) return false;
    if (goal[1] === 'foot') { const F = Wd.flows[goal[0]], last = F.items.reduce((a, it) => Math.max(a, it.row.r), 0); return sp.fl === goal[0] && sp.side === 1 && sp.it.row.r === last && sp.it.row.fr === F.rows[F.rows.length - 1].fr; }
    return sp.fl === goal[0] && sp.w === goal[1];
  }
  // the levers one may move on this page, and the steps
  function leverSteps(lev, L) {
    const out = [], R = lev.range;
    [['s', 0], ['t', 1], ['m', 2]].forEach(([k, j]) => { const r = R[j]; if (!r || r[0] === r[1]) return; if (L[k] > r[0]) out.push([k, -1]); if (L[k] < r[1]) out.push([k, 1]); });
    return out;
  }
  const stepL = (L, st) => { const n = Object.assign({}, L); n[st[0]] += st[1]; return n; };
  // a spot that may be stood on (not a word that would change at once)
  const standable = (lv, V, sp) => { const w = lv.flows[sp.fl].words[sp.w]; return !(w.alt != null && !(V.ch && V.ch[lv.flows[sp.fl].cid + sp.w])); };
  // the words beside a loose word in its row: who stands there may push it
  function pushes(lv, Wd, key) {
    const sp = Wd.spots.get(key), out = [];
    if (!sp || sp.side !== 0) return out;
    const row = sp.it.row.items, j = row.indexOf(sp.it), fl = lv.flows[sp.fl];
    [[1, 1], [-1, -1]].forEach(([dj, d]) => { const n = row[j + dj]; if (n && fl.words[n.w].loose && n.f === 0) out.push({ fl: sp.fl, w: n.w, d }); });
    return out;
  }

  // =========================================================================
  // The solver: fewest reflows (and pushes), walking is free. A state is the levers, the variant
  // and the segment of each creature; it gives the way as a list of actions to play through the rules:
  //   ['go', creature, spotKey]  walk there   ['door', creature, doorId, spotKey]   ['L', 's'|'t'|'m', ±1]
  //   ['push', creature, flow, word, ±1]
  // =========================================================================
  function solve(lv, lev, o) {
    o = o || {};
    const G = Game(lv, lev), goals = lev.goal, n = lev.start.length, cap = o.cap || 120000;
    const start = { L: Object.assign({}, o.L || lev.L), V: copyV(o.V || {}), at: (o.at || lev.start).slice(), home: (o.home || lev.start.map(() => false)).slice() };
    const keyOf = s => { const Wd = G.W(s.L, s.V); return Lk(s.L) + '|' + Vk(s.V) + '|' + s.at.map((k, c) => (s.home[c] ? 'H' : (Wd.spots.get(k) || { seg: 'x' }).seg)).join(','); };
    const seen = new Map(), dq = [{ s: start, cost: 0, up: null, act: null }];
    seen.set(keyOf(start), 0);
    let count = 0;
    const finish = node => { const acts = []; for (let x = node; x.up; x = x.up) acts.push(...x.act.slice().reverse()); return { cost: node.cost, acts: acts.reverse(), states: count }; };
    while (dq.length) {
      const node = dq.shift(), s = node.s;
      if (seen.get(keyOf(s)) < node.cost) continue;
      if (++count > cap) return { cost: -1, acts: null, states: count, capped: true };
      const Wd = G.W(s.L, s.V);
      // where each creature can walk, and whether that is home
      const near = s.at.map((k, c) => { if (s.home[c]) return []; const sp = Wd.spots.get(k); if (!sp) return []; const R = reach(Wd, sp.seg); return [...Wd.spots.entries()].filter(([kk, x]) => R.has(x.seg)); });
      const add = (ns, cost, act) => { const k = keyOf(ns); if (seen.has(k) && seen.get(k) <= cost) return; seen.set(k, cost); const nd = { s: ns, cost, up: node, act }; if (cost === node.cost) dq.unshift(nd); else dq.push(nd); };
      let home = false;
      near.forEach((list, c) => {
        const g = list.find(([k]) => atGoal(Wd, k, goals[c]));
        if (g) { const ns = { L: s.L, V: s.V, at: s.at.slice(), home: s.home.slice() }; ns.at[c] = g[0]; ns.home[c] = true; if (ns.home.every(Boolean)) { home = { s: ns, cost: node.cost, up: node, act: [['go', c, g[0]]] }; } else add(ns, node.cost, [['go', c, g[0]]]); }
      });
      if (home) return finish(home);
      near.forEach((list, c) => {
        list.forEach(([k, sp]) => {
          const w = lv.flows[sp.fl].words[sp.w], cid = lv.flows[sp.fl].cid + sp.w;
          // a word that changes when stood on
          if (w.alt != null && !(s.V.ch && s.V.ch[cid])) {
            const V = copyV(s.V); V.ch[cid] = 1; const W2 = G.W(s.L, V), sp2 = W2.spots.get(k);
            if (sp2) { const ns = { L: s.L, V, at: s.at.slice(), home: s.home }; ns.at[c] = k; add(ns, node.cost, [['go', c, k]]); }
            return;
          }
          // pushing a loose word
          pushes(lv, Wd, k).forEach(p => {
            const id = lv.flows[p.fl].cid + p.w, V = copyV(s.V), now = V.lo[id] | 0;
            if (Math.abs(now + p.d) > 4) return;
            V.lo[id] = now + p.d; const W2 = G.W(s.L, V);
            if (!W2.flows[p.fl].over && W2.spots.get(k)) { const ns = { L: s.L, V, at: s.at.slice(), home: s.home }; ns.at[c] = k; add(ns, node.cost + 1, [['go', c, k], ['push', c, p.fl, p.w, p.d]]); }
          });
        });
        // once-only doors at the edge of where it can walk
        if (!list.length) return;
        const R = reach(Wd, Wd.spots.get(s.at[c]).seg);
        Wd.doors.forEach(d => {
          const from = R.has(d.a) ? d.a : R.has(d.b) ? d.b : -1;
          if (from < 0) return;
          const to = from === d.a ? d.b : d.a, V = copyV(s.V); V.semi[d.id] = 1;
          const W2 = G.W(s.L, V), R2 = reach(W2, to), land = [...W2.spots.entries()].find(([kk, x]) => R2.has(x.seg) && standable(lv, V, x));
          if (land) { const ns = { L: s.L, V, at: s.at.slice(), home: s.home }; ns.at[c] = land[0]; add(ns, node.cost, [['door', c, d.id, land[0]]]); }
        });
      });
      // the levers: every creature rides with its word; whoever would be crushed stops it
      leverSteps(lev, s.L).forEach(st => {
        const L = stepL(s.L, st), W2 = G.W(L, s.V);
        if (W2.flows.some(F => F.over)) return;
        const opts = s.at.map((k, c) => {
          if (s.home[c]) return [[k, 'H']];
          const m = new Map();
          near[c].forEach(([kk, sp]) => { if (!standable(lv, s.V, sp)) return; const x = W2.spots.get(kk); if (x && !m.has(x.seg)) m.set(x.seg, kk); });
          return [...m.entries()].map(([seg, kk]) => [kk, seg]);
        });
        if (opts.some(x => !x.length)) return;
        const combos = opts.reduce((acc, list) => acc.flatMap(a => list.map(b => a.concat([b]))), [[]]);
        combos.forEach(cb => {
          const ns = { L, V: s.V, at: cb.map(x => x[0]), home: s.home };
          const act = cb.map((x, c) => (s.home[c] ? null : ['go', c, x[0]])).filter(Boolean).concat([['L', st[0], st[1]]]);
          add(ns, node.cost + 1, act);
        });
      });
    }
    return { cost: -1, acts: null, states: count };
  }

  // Playing the actions through the rules, as the widget does → the state after, or an error
  function play(lv, lev, acts, from) {
    const G = Game(lv, lev);
    const s = from ? { L: Object.assign({}, from.L), V: copyV(from.V), at: from.at.slice(), home: from.home.slice(), moves: from.moves | 0 } : { L: Object.assign({}, lev.L), V: {}, at: lev.start.slice(), home: lev.start.map(() => false), moves: 0 };
    s.V = copyV(s.V);
    for (const a of acts) {
      const r = act(G, s, a);
      if (r !== true) return { err: r, at: a, s };
    }
    return { s, won: s.home.every(Boolean) };
  }
  // one action on a state (changed in place) → true or what was wrong
  function act(G, s, a) {
    const lv = G.lv, lev = G.level, Wd = G.W(s.L, s.V);
    if (a[0] === 'go') {
      const c = a[1], here = Wd.spots.get(s.at[c]), there = Wd.spots.get(a[2]);
      if (s.home[c]) return 'home already';
      if (!here || !there) return 'no such place';
      if (!reach(Wd, here.seg).has(there.seg)) return 'no way there';
      s.at[c] = a[2];
      arrive(G, s, c);
      return true;
    }
    if (a[0] === 'door') {
      const c = a[1], here = Wd.spots.get(s.at[c]), d = Wd.doors.find(x => x.id === a[2]);
      if (!here || !d) return 'no door';
      const R = reach(Wd, here.seg), from = R.has(d.a) ? d.a : R.has(d.b) ? d.b : -1;
      if (from < 0) return 'door out of reach';
      s.V.semi[d.id] = 1;
      const W2 = G.W(s.L, s.V), to = from === d.a ? d.b : d.a, sp = W2.spots.get(a[3]);
      if (!sp || !reach(W2, to).has(sp.seg)) return 'not beyond the door';
      s.at[c] = a[3]; arrive(G, s, c);
      return true;
    }
    if (a[0] === 'L') {
      const st = [a[1], a[2]];
      if (!leverSteps(lev, s.L).some(x => x[0] === st[0] && x[1] === st[1])) return 'lever at its end';
      const r = reflow(G, s, stepL(s.L, st));
      if (r !== true) return r;
      s.moves++;
      return true;
    }
    if (a[0] === 'push') {
      const c = a[1], p = pushes(lv, Wd, s.at[c]).find(x => x.fl === a[2] && x.w === a[3] && x.d === a[4]);
      if (!p) return 'nothing to push';
      const id = lv.flows[p.fl].cid + p.w, V = copyV(s.V), now = V.lo[id] | 0;
      if (Math.abs(now + p.d) > 4) return 'it will not go further';
      V.lo[id] = now + p.d;
      const W2 = G.W(s.L, V);
      if (W2.flows[p.fl].over || !W2.spots.get(s.at[c])) return 'too tight';
      s.V = V; s.moves++;
      return true;
    }
    return 'unknown';
  }
  // the creature has arrived somewhere: a word may change, a goal may be reached
  function arrive(G, s, c) {
    const lv = G.lv, Wd = G.W(s.L, s.V), sp = Wd.spots.get(s.at[c]), w = lv.flows[sp.fl].words[sp.w], cid = lv.flows[sp.fl].cid + sp.w;
    if (w.alt != null && !s.V.ch[cid]) { const V = copyV(s.V); V.ch[cid] = 1; if (G.W(s.L, V).spots.get(s.at[c])) { s.V = V; s.changed = cid; } }
    if (w.miss != null) s.got = 1;
    if (atGoal(G.W(s.L, s.V), s.at[c], G.level.goal[c])) s.home[c] = true;
  }
  // the type changes: → true, or 'crushed' / 'overset' (and nothing happens)
  function reflow(G, s, L) {
    const W2 = G.W(L, s.V);
    if (W2.flows.some(F => F.over)) return 'overset';
    for (let c = 0; c < s.at.length; c++) if (!s.home[c] && !W2.spots.get(s.at[c])) return 'crushed';
    s.L = L;
    return true;
  }

  // =========================================================================
  // What is kept: pages reached, stars and fewest reflows, letters found, the ending(s) seen
  // =========================================================================
  function clean(raw) {
    const o = { at: 0, st: {}, mv: {}, lt: {}, end: {}, notes: {} };
    o.at = Math.max(0, Math.min(999, Math.floor(raw.at) || 0));
    Object.keys(raw.st || {}).forEach(k => { if (/^p\d+$/.test(k)) o.st[k] = K.clamp(raw.st[k] | 0, 1, 3); });
    Object.keys(raw.mv || {}).forEach(k => { if (/^p\d+$/.test(k) && raw.mv[k] >= 0) o.mv[k] = Math.min(999, raw.mv[k] | 0); });
    Object.keys(raw.lt || {}).forEach(k => { if (/^p\d+$/.test(k) && raw.lt[k]) o.lt[k] = 1; });
    Object.keys(raw.end || {}).forEach(k => { if (/^[a-z]+$/.test(k) && raw.end[k]) o.end[k] = 1; });
    return o;
  }
  function merge(a, b) {
    const o = clean(a), B = clean(b);
    o.at = Math.max(o.at, B.at);
    Object.keys(B.st).forEach(k => { o.st[k] = Math.max(o.st[k] || 0, B.st[k]); });
    Object.keys(B.mv).forEach(k => { o.mv[k] = o.mv[k] == null ? B.mv[k] : Math.min(o.mv[k], B.mv[k]); });
    Object.keys(B.lt).forEach(k => { o.lt[k] = 1; });
    Object.keys(B.end).forEach(k => { o.end[k] = 1; });
    return o;
  }
  // stars for few reflows: the shortest way, a little more, any
  const stars = (moves, par, hard) => (moves <= par ? 3 : moves <= par + (hard ? 1 : Math.max(2, Math.ceil(par / 2))) ? 2 : 1);

  const Rules = { M, PITCH, CW, CH, SIZES, TRACKS, MARGINS, PAGE, PG, wd, top, bot, parse, hyphens, run, setFlow, world, reach, path, page, Game, solve, play, act, reflow, arrive, atGoal, leverSteps, stepL, pushes, standable, orderOf, Lk, Vk, copyV, clean, merge, stars, goalsOf };
  if (NODE) { module.exports = Rules; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__betweenlinesRules = Rules;
})();
