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
  const WD = { ' ': 250, '\u00a0': 250, '.': 250, ',': 250, ';': 278, ':': 278, '!': 333, '?': 444, "'": 333, '’': 333, '‘': 333, '"': 408, '“': 444, '”': 444,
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
    String(src).replace(/\r/g, '').replace(/\{[^}]*\}/g, m => m.replace(/ /g, '\u00a0')).split(/(\n[ \t]*\n|[ \t\n]+)/).forEach(tok => {
      if (!tok) return;
      if (/^\n[ \t]*\n$/.test(tok)) { para = true; right = false; return; }
      if (/^[ \t\n]+$/.test(tok)) return;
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
    if (flow.join && !flow.cut) {                                          // columns of a newspaper: balanced, the first one longer
      const one = setFlow(Object.assign({}, flow, { cut: 1 }), L, V, order), used = one.rows.filter(r => r.items.length).length, half = Math.ceil(used / 2);
      if (!one.over && half < flow.frames[0].rows) {
        for (let n = half; n <= flow.frames[0].rows; n++) { const two = setFlow(Object.assign({}, flow, { cut: 1, frames: flow.frames.map(f => Object.assign({}, f, { rows: n })) }), L, V, order); if (!two.over) { two.rows = padRows(flow, two.rows, L); return two; } }
      }
      return one;
    }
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
      let slack = cap - used, extra = 0, rem = 0, lsp = 0;
      if (just && flow.tight) { const inner = line.reduce((a, it) => a + it.t.length - 1, 0); lsp = inner ? Math.floor(slack * 0.8 / inner) : 0; slack -= lsp * inner; }
      if (just) { extra = Math.floor(slack / (line.length - 1)); rem = slack - extra * (line.length - 1); }
      if (al) x += slack;
      line.forEach((it, j) => {
        if (j) x += space + extra + (j <= rem ? 1 : 0);
        const g = it.R.g.map((q, n) => [q[0] + x + n * lsp, q[1] + x + n * lsp, q[2], q[3], q[4]]), wd2 = it.R.w + lsp * (it.t.length - 1);
        const o = { w: it.w, f: it.f, t: it.t, st: it.st, x0: x, x1: x + wd2, y: row.y, s, g, row, fl: flow.fi, lsp };
        row.items.push(o); items.push(o);
        x += wd2;
      });
      if (broke) row.hy = row.items[row.items.length - 1];
    }
    if (k < order.length || rest) over = true;
    return { rows, items, over, s, P };
  }

  // the rows a short column leaves empty are paper all the same: they come back, empty
  function padRows(flow, rows, L) {
    const all = rowsOf(flow, L), out = [];
    all.forEach(r => { const got = rows.find(x => x.fr === r.fr && x.r === r.r); out.push(got || r); });
    return out;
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
      if (fl.note != null) { const nw = lv.flows[fl.note].words, j = nw.findIndex((w, k) => spots.get(fl.note + ':' + k + ':0')); if (j >= 0) fl.words.forEach((w, i) => { if (w.fn) pairs.push([fi + ':' + i, fl.note + ':' + j, 5]); }); }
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
    if (o.cols) { const g = 16, w = (PG.w - g) / 2; fl0.frames = [{ x: PG.x, y: top, w, rows: R }, { x: PG.x + w + g, y: top, w, rows: R }]; fl0.join = true; fl0.noIndent = true; fl0.tight = true; }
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
    const off = {};
    if ((spec.ch | 0) < 3) off[4] = 1;                                     // quotation doors from chapter 4 on
    if ((spec.ch | 0) < 4) off[1] = 1;                                     // semicolon gates from chapter 5 on
    return { id: spec.id, flows, obst: o.blots || [], spec, spread: !!spec.facing, off };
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
  function solve(lv, lev, o) { return solver(lv, lev, o).step(Infinity); }
  // the same search, a slice at a time: step(ms) → the answer, or null when the time is up
  function solver(lv, lev, o) {
    o = o || {};
    const G = Game(lv, lev), goals = lev.goal, n = lev.start.length, cap = o.cap || 120000;
    const start = { L: Object.assign({}, o.L || lev.L), V: copyV(o.V || {}), at: (o.at || lev.start).slice(), home: (o.home || lev.start.map(() => false)).slice(), er: o.er || lev.er || null };
    const keyOf = s => { const Wd = G.W(s.L, s.V); return Lk(s.L) + '|' + Vk(s.V) + '|' + s.at.map((k, c) => (s.home[c] ? 'H' : (Wd.spots.get(k) || { seg: 'x' }).seg)).join(',') + (s.er ? '|' + s.er.join(',') : ''); };
    const seen = new Map(), front = [], back = [{ s: start, cost: 0, up: null, act: null }];
    let bi = 0;
    seen.set(keyOf(start), 0);
    let count = 0;
    const finish = node => { const acts = []; for (let x = node; x.up; x = x.up) acts.push(...x.act.slice().reverse()); return { cost: node.cost, acts: acts.reverse(), states: count }; };
    const now = () => (typeof performance === 'object' ? performance.now() : Date.now());
    let out = null;
    function step(ms) {
      if (out) return out;
      const until = now() + ms;
      while (front.length || bi < back.length) {
        if ((count & 15) === 0 && now() > until) return null;
        const r = one();
        if (r) return (out = r);
      }
      return (out = { cost: -1, acts: null, states: count });
    }
    return { step };
    function one() {
      const node = front.length ? front.pop() : back[bi++], s = node.s;
      if (seen.get(keyOf(s)) < node.cost) return null;
      if (++count > cap) return { cost: -1, acts: null, states: count, capped: true };
      const Wd = G.W(s.L, s.V);
      // where each creature can walk, and whether that is home
      const near = s.at.map((k, c) => { if (s.home[c]) return []; const sp = Wd.spots.get(k); if (!sp) return []; const R = reach(Wd, sp.seg); return [...Wd.spots.entries()].filter(([kk, x]) => R.has(x.seg) && !(s.er && caught(s.er, Wd, kk))); });
      const add = (ns, cost, act) => { const k = keyOf(ns); if (seen.has(k) && seen.get(k) <= cost) return; seen.set(k, cost); const nd = { s: ns, cost, up: node, act }; if (cost === node.cost) front.push(nd); else back.push(nd); };
      let home = false;
      near.forEach((list, c) => {
        const g = list.find(([k]) => atGoal(Wd, k, goals[c]));
        if (g) { const ns = { L: s.L, V: s.V, at: s.at.slice(), home: s.home.slice(), er: s.er }; ns.at[c] = g[0]; ns.home[c] = true; if (ns.home.every(Boolean)) { home = { s: ns, cost: node.cost, up: node, act: [['go', c, g[0]]] }; } else add(ns, node.cost, [['go', c, g[0]]]); }
      });
      if (home) return finish(home);
      near.forEach((list, c) => {
        list.forEach(([k, sp]) => {
          const w = lv.flows[sp.fl].words[sp.w], cid = lv.flows[sp.fl].cid + sp.w;
          // a word that changes when stood on
          if (w.alt != null && !(s.V.ch && s.V.ch[cid])) {
            const V = copyV(s.V); V.ch[cid] = 1; const W2 = G.W(s.L, V), sp2 = W2.spots.get(k);
            if (sp2) { const ns = { L: s.L, V, at: s.at.slice(), home: s.home, er: s.er }; ns.at[c] = k; add(ns, node.cost, [['go', c, k]]); }
            return;
          }
          // pushing a loose word
          if (atGoal(Wd, k, goals[c])) return;
          pushes(lv, Wd, k).forEach(p => {
            const id = lv.flows[p.fl].cid + p.w, V = copyV(s.V), now = V.lo[id] | 0;
            if (Math.abs(now + p.d) > 4) return;
            V.lo[id] = now + p.d; const W2 = G.W(s.L, V);
            const er = s.er ? chase(s.er, W2, k) : null;
            if (!W2.flows[p.fl].over && W2.spots.get(k) && (!s.er || er)) { const ns = { L: s.L, V, at: s.at.slice(), home: s.home, er }; ns.at[c] = k; add(ns, node.cost + 1, [['go', c, k], ['push', c, p.fl, p.w, p.d]]); }
          });
        });
        // once-only doors at the edge of where it can walk
        if (!list.length) return;
        const R = reach(Wd, Wd.spots.get(s.at[c]).seg);
        Wd.doors.forEach(d => {
          const from = R.has(d.a) ? d.a : R.has(d.b) ? d.b : -1;
          if (from < 0) return;
          const to = from === d.a ? d.b : d.a, V = copyV(s.V); V.semi[d.id] = 1;
          const W2 = G.W(s.L, V), R2 = reach(W2, to), land = [...W2.spots.entries()].find(([kk, x]) => R2.has(x.seg) && standable(lv, V, x) && !atGoal(W2, kk, goals[c]));
          if (land) { const ns = { L: s.L, V, at: s.at.slice(), home: s.home, er: s.er }; ns.at[c] = land[0]; add(ns, node.cost, [['door', c, d.id, land[0]]]); }
        });
      });
      // the levers: every creature rides with its word; whoever would be crushed stops it
      leverSteps(lev, s.L).forEach(st => {
        const L = stepL(s.L, st), W2 = G.W(L, s.V);
        if (W2.flows.some(F => F.over)) return;
        const opts = s.at.map((k, c) => {
          if (s.home[c]) return [[k, 'H']];
          const m = new Map();
          near[c].forEach(([kk, sp]) => { if (!standable(lv, s.V, sp) || atGoal(Wd, kk, goals[c])) return; const x = W2.spots.get(kk); if (x && !m.has(x.seg)) m.set(x.seg, kk); });
          return [...m.entries()].map(([seg, kk]) => [kk, seg]);
        });
        if (opts.some(x => !x.length)) return;
        const combos = opts.reduce((acc, list) => acc.flatMap(a => list.map(b => a.concat([b]))), [[]]);
        combos.forEach(cb => {
          const er = s.er ? chase(s.er, W2, cb[0][0]) : null;
          if (s.er && !er) return;
          const ns = { L, V: s.V, at: cb.map(x => x[0]), home: s.home, er };
          const act = cb.map((x, c) => (s.home[c] ? null : ['go', c, x[0]])).filter(Boolean).concat([['L', st[0], st[1]]]);
          add(ns, node.cost + 1, act);
        });
      });
      return null;
    }
  }

  // Playing the actions through the rules, as the widget does → the state after, or an error
  function play(lv, lev, acts, from) {
    const G = Game(lv, lev);
    const s = from ? { L: Object.assign({}, from.L), V: copyV(from.V), at: from.at.slice(), home: from.home.slice(), moves: from.moves | 0, er: from.er || null, got: from.got | 0 } : { L: Object.assign({}, lev.L), V: {}, at: lev.start.slice(), home: lev.start.map(() => false), moves: 0, er: lev.er || null, got: 0 };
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
      if (s.er && caught(s.er, Wd, a[2])) return 'the eraser is there';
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
      const er = s.er ? chase(s.er, W2, s.at[c]) : null;
      if (s.er && !er) return 'eraser';
      s.V = V; s.moves++; if (er) s.er = er;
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
    const er = s.er ? chase(s.er, W2, s.at[0]) : null;
    if (s.er && !er) return 'eraser';
    s.L = L; if (er) s.er = er;
    return true;
  }
  // The eraser lies on the paper, not in the text: after every reflow it rubs its way a stride
  // toward the creature. → where it stops, or null if it would reach it
  const STRIDE = 46 * M, CATCH = 16 * M;
  const posOf = (W, key) => { const sp = W.spots.get(key); return sp ? [sp.x, W.segs[sp.seg].y] : null; };
  function chase(er, W, key) {
    const p = posOf(W, key);
    if (!p) return null;
    const dx = p[0] - er[0], dy = p[1] - er[1], d = Math.sqrt(dx * dx + dy * dy);
    if (d <= STRIDE + CATCH) return null;
    return [er[0] + Math.round(dx * STRIDE / d), er[1] + Math.round(dy * STRIDE / d)];
  }
  function caught(er, W, key) { const p = posOf(W, key); if (!p) return false; const dx = p[0] - er[0], dy = p[1] - er[1]; return dx * dx + dy * dy < CATCH * CATCH; }

  // =========================================================================
  // What is kept: pages reached, stars and fewest reflows, letters found, the ending(s) seen
  // =========================================================================
  function clean(raw) {
    const o = { at: 0, st: {}, mv: {}, lt: {}, end: {}, notes: {} };
    raw = raw && typeof raw === 'object' ? raw : {};
    o.at = Math.max(0, Math.min(999, Math.floor(raw.at) || 0));
    Object.keys(raw.st || {}).forEach(k => { if (/^p\d+$/.test(k)) o.st[k] = K.clamp(raw.st[k] | 0, 1, 3); });
    Object.keys(raw.mv || {}).forEach(k => { if (/^p\d+$/.test(k) && raw.mv[k] >= 0) o.mv[k] = Math.min(999, raw.mv[k] | 0); });
    Object.keys(raw.lt || {}).forEach(k => { if (/^p\d+$/.test(k) && raw.lt[k]) o.lt[k] = 1; });
    Object.keys(raw.end || {}).forEach(k => { if (/^[a-z]+$/.test(k) && raw.end[k]) o.end[k] = 1; });
    Object.keys(raw.notes || {}).forEach(k => { if (/^(p\d+|j\d+|e[a-z]+)$/.test(k) && raw.notes[k]) o.notes[k] = 1; });
    return o;
  }
  function merge(a, b) {
    const o = clean(a), B = clean(b);
    o.at = Math.max(o.at, B.at);
    Object.keys(B.st).forEach(k => { o.st[k] = Math.max(o.st[k] || 0, B.st[k]); });
    Object.keys(B.mv).forEach(k => { o.mv[k] = o.mv[k] == null ? B.mv[k] : Math.min(o.mv[k], B.mv[k]); });
    Object.keys(B.lt).forEach(k => { o.lt[k] = 1; });
    Object.keys(B.end).forEach(k => { o.end[k] = 1; });
    Object.keys(B.notes).forEach(k => { o.notes[k] = 1; });
    return o;
  }
  // stars for few reflows: the shortest way, a little more, any
  const stars = (moves, par, hard) => (moves <= par ? 3 : moves <= par + (hard ? 1 : Math.max(2, Math.ceil(par / 2))) ? 2 : 1);

  // the book as one list of pages: { ch, first, …the page }
  function flatPages(book) { return book.chapters.flatMap((ch, ci) => ch.pages.map((p, pi) => Object.assign({ ch: ci, first: pi === 0 }, p))); }
  // the goal of each creature: the full stop at the end (the last word) or the page number
  function goalOf(lv, spec) {
    const last = fi => lv.flows[fi].words.length - 1, g = [[0, spec.goal === 'foot' ? 'foot' : last(0)]];
    if (spec.facing) { const fi = lv.flows.length - 1; g.push([fi, spec.goal2 === 'foot' ? 'foot' : last(fi)]); }
    return g;
  }

  const Rules = { M, PITCH, CW, CH, SIZES, TRACKS, MARGINS, PAGE, PG, wd, top, bot, parse, hyphens, run, setFlow, world, reach, path, page, Game, solve, play, act, reflow, arrive, atGoal, leverSteps, stepL, pushes, standable, orderOf, Lk, Vk, copyV, clean, merge, stars, goalsOf, flatPages, goalOf, chase, caught, STRIDE, CATCH };
  if (NODE) { module.exports = Rules; return; }
  if (typeof window.Cade === 'undefined') return;
  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('betweenlines.css');
  const ID = 'betweenlines', DIR = './txt/widgets/betweenlines/';
  const SERIF = "'Iowan Old Style', 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, 'Liberation Serif', 'Times New Roman', serif";
  const PW = PAGE.w, PH = PAGE.h, u = v => v / M;                  // thousandths → page units
  let BOOK = null, LEVELS = null, PAGES = null;
  const loadAll = () => (BOOK ? Promise.resolve() : Promise.all([K.load(DIR + 'betweenlines-book.js'), K.load(DIR + 'betweenlines-levels.js')]).then(() => {
    BOOK = window.__betweenlinesBook; LEVELS = window.__betweenlinesLevels;
    PAGES = flatPages(BOOK);
  }));
  const lvCache = new Map();
  const lvOf = i => { let x = lvCache.get(i); if (!x) { x = page(PAGES[i]); lvCache.set(i, x); } return x; };

  // ---- sounds made here: paper, nib, tiny steps
  function noiseBuf(a) { if (!noiseBuf.b || noiseBuf.b.sampleRate !== a.sampleRate) { const b = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), d = b.getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = last * 0.6 + w * 0.4; d[i] = last * 1.6; } noiseBuf.b = b; } return noiseBuf.b; }
  function hiss(a, { at = 0, dur = 0.2, f = 1500, q = 0.8, loud = 0.05, type = 'bandpass', bumps = 1, f2 }) {
    try {
      const t = a.currentTime + 0.005 + at, src = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain();
      src.buffer = noiseBuf(a); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      for (let i = 0; i < bumps; i++) { const tt = t + (dur * i) / bumps, l = loud * (0.55 + Math.random() * 0.45); g.gain.exponentialRampToValueAtTime(l, tt + Math.min(0.012, dur / bumps / 3)); g.gain.exponentialRampToValueAtTime(0.0002, tt + dur / bumps); }
      src.connect(fl); fl.connect(g); g.connect(a.destination); src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
    } catch (e) {}
  }
  function tone(a, { at = 0, dur = 0.1, f = 800, f2, loud = 0.04, type = 'sine' }) {
    try {
      const t = a.currentTime + 0.005 + at, o = a.createOscillator(), g = a.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.03);
    } catch (e) {}
  }
  const SFX = {
    step: a => hiss(a, { dur: 0.018, f: 5200 + Math.random() * 1600, q: 2.5, loud: 0.022 }),
    nib: a => hiss(a, { dur: 0.16, f: 2600, f2: 3400, q: 3, loud: 0.03, bumps: 3 }),
    paper: a => { hiss(a, { dur: 0.26, f: 1300, f2: 2400, q: 0.7, loud: 0.05, bumps: 4 }); hiss(a, { at: 0.04, dur: 0.18, f: 600, q: 0.6, loud: 0.03, type: 'lowpass' }); },
    turn: a => { hiss(a, { dur: 0.5, f: 900, f2: 3000, q: 0.6, loud: 0.06, bumps: 6 }); hiss(a, { at: 0.35, dur: 0.2, f: 400, q: 0.5, loud: 0.05, type: 'lowpass' }); },
    squeeze: a => tone(a, { dur: 0.09, f: 900, f2: 1500, loud: 0.025 }),
    crush: a => { tone(a, { dur: 0.16, f: 520, f2: 180, loud: 0.05, type: 'triangle' }); hiss(a, { dur: 0.12, f: 800, q: 0.7, loud: 0.04 }); },
    door: a => { tone(a, { dur: 0.12, f: 330, f2: 440, loud: 0.04, type: 'triangle' }); tone(a, { at: 0.08, dur: 0.16, f: 660, loud: 0.03 }); },
    portal: a => { tone(a, { dur: 0.22, f: 500, f2: 1300, loud: 0.035 }); hiss(a, { dur: 0.2, f: 3000, q: 2, loud: 0.02 }); },
    slide: a => hiss(a, { dur: 0.2, f: 1800, f2: 700, q: 1.2, loud: 0.035 }),
    change: a => { hiss(a, { dur: 0.3, f: 2400, f2: 3200, q: 3, loud: 0.03, bumps: 5 }); tone(a, { at: 0.12, dur: 0.25, f: 740, loud: 0.025 }); },
    letter: a => { tone(a, { dur: 0.12, f: 880, loud: 0.04, type: 'triangle' }); tone(a, { at: 0.1, dur: 0.24, f: 1320, loud: 0.04, type: 'triangle' }); },
    no: a => tone(a, { dur: 0.1, f: 260, f2: 200, loud: 0.04, type: 'triangle' })
  };

  function open(startAt) {
    const F = K.panel({
      id: ID, title: '🐜 Between the Lines', game: true, sound: true, size: [980, 740],
      html: `
        <div class="ck-stats bl-stats">
          <div class="ck-stat"><span class="ck-k" data-v="chap">Chapter</span><b class="ck-v" data-v="page">—</b></div>
          <div class="ck-stat"><span class="ck-k">Reflows</span><b class="ck-v" data-v="moves">0</b></div>
          <div class="ck-stat"><span class="ck-k">Shortest</span><b class="ck-v" data-v="par">—</b></div>
        </div>
        <div class="ck-stage bl-stage"><canvas class="ck-hold" role="img" aria-label="A page of the book"></canvas></div>
        <div class="ck-bar bl-bar">
          <button class="ck-tool" data-act="undo" title="Undo (U)">${K.icon('undo')}Undo</button>
          <button class="ck-tool bl-lv" data-act="minus" title="Smaller (−)"><span class="bl-glyph" data-v="minusg">A<i>−</i></span><span data-v="minus">Smaller</span></button>
          <button class="ck-tool bl-mid" data-act="lever" title="Change lever (L)"><b class="bl-val" data-v="val">17</b><span data-v="lever">Size</span></button>
          <button class="ck-tool bl-lv" data-act="plus" title="Larger (+)"><span class="bl-glyph big" data-v="plusg">A<i>+</i></span><span data-v="plus">Larger</span></button>
          <button class="ck-tool" data-act="swap" title="The other one (S)" hidden>${K.icon('swap')}Other</button>
          <button class="ck-tool" data-act="again" title="Start the page again (R)">${K.icon('restart')}Restart</button>
        </div>`,
      head: [{ id: 'contents', icon: 'list', title: 'Contents', run: () => contents() }, { id: 'settings', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: 'Contents', icon: 'list', run: () => contents() },
        { label: 'Read the book so far', icon: 'file', run: () => readBook() },
        { label: 'Journal', icon: 'edit', run: () => journal() },
        { label: 'A hint', icon: 'hint', off: !S || won, run: () => hint() },
        '-',
        { label: 'Settings', icon: 'sliders', run: () => settings() }],
      help: `<p>Tap a word to walk onto it. The ink creature walks in the white <b>between the lines</b> and climbs through <b>gaps between words</b> that are wide enough.</p>
        <p><b>A− A+</b> set the type smaller or larger. The paragraph flows anew and the creature rides along on <b>the word under its feet</b> (or the word above it, if it hangs below one).</p>
        <p>Tall letters below and low letters above can <b>pinch a lane shut</b>. A reflow that would squeeze the creature is refused.</p>
        <p>Reach the goal: the <b>full stop</b> at the end, or the <b>page number</b>. Fewer reflows, more stars.</p>
        <p>Later: hyphens are doors, <b>bold</b> is a wall, <i>italics</i> slide one way, quotation marks lead to each other, parentheses close you in, a semicolon lets you through once.</p>
        <p>Keys: arrows walk, <b>−</b> and <b>+</b> resize, <b>L</b> picks the lever, <b>U</b> undo, <b>R</b> restart.</p>`,
      layout: () => layout(), save: () => saveGame(), pause: () => amb(false), resume: () => amb(true), close: () => amb(false, true),
      back: () => false,
      keys(k) {
        if (!S) return false;
        if (won) { if (k === 'Enter' || k === ' ') { nextPage(); return true; } return false; }
        const go = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
        if (go) { nudge(go[0], go[1]); return true; }
        if (k === '-' || k === '_') { lever(-1, 's'); return true; }
        if (k === '+' || k === '=') { lever(1, 's'); return true; }
        if (k === '[') { lever(-1, 't'); return true; }
        if (k === ']') { lever(1, 't'); return true; }
        if (k === ',') { lever(-1, 'm'); return true; }
        if (k === '.') { lever(1, 'm'); return true; }
        const act = { u: 'undo', undo: 'undo', r: 'again', l: 'lever', s: 'swap', h: 'hint' }[k];
        if (act === 'hint') { hint(); return true; }
        if (act && acts[act]) { acts[act](); return true; }
        return false;
      }
    });
    if (!F) return;

    const D = F.follow(K.data(ID, { clean, merge }), () => hud());
    const P = K.prefs(ID, { game: null, diff: 1, pass: 0, paper: 0, left: 0, motion: 1, amb: 1, lever: 's' });
    const C = F.canvas(F.q('canvas')), LOOP = F.loop(frame, false);
    let cur = -1, lv = null, lev = null, G = null, S = null, hist = [], sel = 0, won = false;
    let Wd = null, tw = null, walker = null, turn = null, crush = null, flashReach = 0, hintAct = null;
    const pose = [], trail = [], sparks = [];
    let view = { sc: 1, ox: 0, oy: 0, x0: 0, x1: PW, want: null }, bgCache = null, textCache = null, dirty = true;

    // ---------------- a page
    function levOf(i) {
      const p = PAGES[i], d = LEVELS[p.id], lvv = lvOf(i);
      return { L: { s: d.L[0], t: d.L[1], m: d.L[2] }, range: d.R, start: d.st, goal: goalOf(lvv, p), par: d.par, sol: d.sol, letter: d.lt, er: d.er || null };
    }
    function setUp(i, was) {
      cur = K.clamp(i, 0, PAGES.length - 1); lv = lvOf(cur); lev = levOf(cur); G = Game(lv, lev);
      S = { L: Object.assign({}, lev.L), V: { ch: {}, lo: {}, semi: {} }, at: lev.start.slice(), home: lev.start.map(() => false), moves: 0, got: 0, er: lev.er ? lev.er.slice() : null };
      hist = []; sel = 0; won = false; walker = null; tw = null; crush = null; hintAct = null; trail.length = 0; sparks.length = 0;
      if (was && was.S) try {
        const x = was.S, T = { L: { s: x.L.s | 0, t: x.L.t | 0, m: x.L.m | 0 }, V: copyV(x.V || {}), at: x.at.slice(0, S.at.length).map(String), home: S.home.map((h, c) => !!(x.home && x.home[c])), moves: x.moves | 0, got: x.got ? 1 : 0, er: lev.er ? (Array.isArray(x.er) && x.er.length === 2 ? x.er.map(v => v | 0) : lev.er.slice()) : null };
        const W2 = G.W(T.L, T.V);
        if (T.at.length === S.at.length && T.at.every(k => W2.spots.get(k)) && !W2.flows.some(f => f.over)) { S = T; hist = (was.hist || []).slice(-40); }
      } catch (e) { /* a page from an older book: start it fresh */ }
      if (!PAGES[cur].ord) PAGES[cur].ord = cur + 1;
      Wd = G.W(S.L, S.V);
      S.at.forEach((k, c) => { pose[c] = { x: 0, y: 0, dir: 1, ph: 0, sq: 1, look: 0, mood: 'idle', t: 0 }; place(c); });
      const levs = levers();
      if (!levs.includes(P.lever)) P.set('lever', levs[0] || 's');
      F.unsheet(); dirty = true; layout(); hud(); coachFor();
      LOOP.start();
    }
    const flagsOf = () => { const o = PAGES[cur].o || {}; return o; };
    function coachFor() {
      const p = PAGES[cur], o = p.o || {}, n = cur;
      if (n === 0) { F.coach(S.moves || hist.length ? 'A+ sets the type larger. The words carry you along' : 'Tap a word: the creature walks onto it', S.moves || hist.length ? 'size' : 'walk'); return; }
      const say = [[o.hyph, 'A hyphen at the end of a line is a door', 'hy'], [p.text.includes('**'), 'Bold words are walls', 'bold'], [/(^|\s)\*[^*]/.test(p.text), 'Italics slope: you slide down them, left to right', 'it'],
        [/“/.test(p.text) && p.ch >= 3, 'Quotation marks are doors to each other', 'q'], [/\(/.test(p.text), 'Parentheses close you in', 'par'], [!!p.note, 'The mark leads to its footnote and back', 'fn'],
        [levers().includes('t'), 'Tap the middle button to change the letter spacing', 'tr'], [levers().includes('m'), 'Margins can move too', 'mg'], [(o.blots || []).length, 'Blots stay where they fell', 'blot'],
        [/;/.test(p.text) && p.ch >= 4, 'A semicolon lets you through once', 'semi'], [!!o.eraser, 'The eraser comes a stride closer with every reflow', 'er'], [/\{/.test(p.text), 'Some words change when you stand on them', 'alt'], [/\[/.test(p.text), 'Stand beside a loose word and tap it to push it', 'push'],
        [!!p.facing, 'Two of you now. Tap Other to switch', 'two'], [!!o.flip, 'The page is upside down. So is everything on it', 'flip'], [p.text.includes('<'), 'A letter has fallen out. Stand on its word to keep it', 'lt']];
      const x = say.find(q => q[0]);
      if (x) F.coach(x[1], x[2]); else F.coach.done();
    }
    function levers() { const R = lev ? lev.range : []; return ['s', 't', 'm'].filter((k, j) => R[j] && R[j][0] !== R[j][1]); }

    // where a creature is drawn: its spot in the world now
    function spotPos(W, key) {
      const sp = W.spots.get(key);
      if (!sp) return null;
      const g = W.segs[sp.seg];
      return { x: u(sp.x), y: feet(W, g, sp.x), seg: sp.seg };
    }
    // the feet: on the tops of the letters below, at least at x-height, or on the floor of the lane
    function feet(W, g, x) {
      const F2 = W.flows[g.fl], rows = F2.rows.filter(r => r.fr === g.fr), below = rows[g.lane];
      if (!below) return u(g.yB) - 1.5;
      let t = 460 * F2.s;
      below.items.forEach(it => { if (it.x1 < x - CW / 2 || it.x0 > x + CW / 2) return; it.g.forEach(q => { if (q[1] > x - CW / 2 && q[0] < x + CW / 2) t = Math.max(t, q[2]); }); });
      return u(below.y - t) - 0.6;
    }
    function place(c) { const p = spotPos(Wd, S.at[c]); if (p) Object.assign(pose[c], { x: p.x, y: p.y }); }

    // ---------------- the view: one page, or two side by side when there is room
    function layout() {
      if (!S) return;
      const st = F.q('.ck-stage'), w = st.clientWidth, h = st.clientHeight;
      if (!w || !h) return;
      C.size(w, h);
      const wide = w >= 600 && Math.min((w - 12) / (2 * PW), (h - 10) / PH) >= 0.98, spread = lv.spread;
      let x0, x1;
      if (spread) { if (wide) { x0 = 0; x1 = 2 * PW; } else { x0 = sel ? PW : 0; x1 = x0 + PW; } } else if (wide) { x0 = -PW; x1 = PW; } else { x0 = 0; x1 = PW; }
      // on a narrow stage the page is as wide as the stage; only the part with words in it needs to fit in height
      const CH2 = tall(), fit = Math.min((w - 12) / (x1 - x0), (h - 10) / PH), across = Math.min(1.25, (w - 12) / (x1 - x0));
      const sc = wide ? fit : Math.max(fit, Math.min(across, (h - 10) / CH2), Math.min(across, 0.94));
      view = { sc, x0, x1, w, h, wide, ch: CH2, pan: sc > fit + 0.001 };
      aim(true);
      bgCache = null; dirty = true; draw();
    }
    // how much of the page the words can take on this page, at its largest type: the view keeps that much in sight
    let tallFor = null;
    function tall() {
      if (tallFor && tallFor.cur === cur) return tallFor.h;
      let h = PH;
      if (lv.flows.length === 1 && !flagsOf().flip && !(lev.goal || []).some(g => g[1] === 'foot')) {
        const r = lev.range || [[0, 5], [0, 0], [0, 0]], W2 = G.W({ s: r[0][1], t: r[1][1], m: r[2][1] }, { ch: {}, lo: {}, semi: {} });
        const ys = W2.flows[0].rows.filter(q => q.items.length).map(q => q.y);
        if (ys.length) h = Math.min(PH, u(Math.max.apply(null, ys)) + 46);
      }
      tallFor = { cur, h };
      return h;
    }
    // keep the creature in sight when the page is larger than the stage
    function aim(now) {
      const vw = view.w / view.sc, vh = view.h / view.sc, p = pose[sel] || { x: PW / 2, y: PH / 2 };
      let cx = (view.x0 + view.x1) / 2, cy = PH / 2;
      if (vw < view.x1 - view.x0) cx = K.clamp(p.x, view.x0 + vw / 2 - 4, view.x1 - vw / 2 + 4);
      const top = view.ch || PH;
      if (vh < top) cy = K.clamp(p.y, vh / 2 - 4, top - vh / 2 + 4);
      else if (vh < PH) cy = Math.max(vh / 2 - 4, Math.min(PH / 2, top - vh / 2 + 4));
      const ox = view.w / 2 - cx * view.sc, oy = view.h / 2 - cy * view.sc;
      if (now || view.ox == null || K.still()) { view.ox = ox; view.oy = oy; return false; }
      const dx = ox - view.ox, dy = oy - view.oy;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) { view.ox = ox; view.oy = oy; return false; }
      view.ox += dx * 0.12; view.oy += dy * 0.12; bgCache = null;
      return true;
    }
    const flipX = () => !!flagsOf().flip;
    // a point on the screen → on the page (an upside-down page turns it back)
    function toPage(sx, sy) {
      let x = (sx - view.ox) / view.sc, y = (sy - view.oy) / view.sc;
      if (flipX() && x >= 0 && x <= PW) { x = PW - x; y = PH - y; }
      return { x, y };
    }

    // ---------------- what the player does
    function snap() { return { L: Object.assign({}, S.L), V: copyV(S.V), at: S.at.slice(), home: S.home.slice(), moves: S.moves, got: S.got, er: S.er ? S.er.slice() : null }; }
    function tapAt(sx, sy) {
      if (!S || won) return;
      settle();
      const p = toPage(sx, sy);
      // tapping the other creature picks it
      if (S.at.length > 1) { const o = 1 - sel; if (!S.home[o] && Math.hypot(pose[o].x - p.x, pose[o].y - 5 - p.y) < 14) { pick(o); return; } }
      const key = nearest(p.x, p.y);
      if (!key) return;
      const sp = Wd.spots.get(key);
      // a loose word next to where it stands: push it
      const lw = looseAt(p.x, p.y);
      if (lw) { const pu = pushes(lv, Wd, S.at[sel]).find(q => q.w === lw.w && q.fl === lw.fl); if (pu) { push(pu); return; } }
      walkTo(key, sp);
    }
    function looseAt(x, y) {
      for (const it of Wd.flows.flatMap(f => f.items)) { const fl = lv.flows[it.fl]; if (fl.words[it.w].loose && x >= u(it.x0) - 2 && x <= u(it.x1) + 2 && y <= u(it.y) + 4 && y >= u(it.y) - it.s * 0.8) return it; }
      return null;
    }
    // the spot nearest to a point on the page; on a word means on top of it
    function nearest(x, y) {
      let best = null, d = 1e9;
      Wd.spots.forEach((sp, k) => {
        if (S.at.length > 1 && sp.fl !== (lv.spread ? lvFlowOf(sel) : sp.fl)) return;
        const g = Wd.segs[sp.seg], fy = feet(Wd, g, sp.x), on = sp.side === 0 ? u(sp.it.y) - sp.it.s * 0.35 : fy - 4;
        const e = Math.hypot(u(sp.x) - x, Math.min(Math.abs(fy - 4 - y), Math.abs(on - y)) * 1.6);
        if (e < d) { d = e; best = k; }
      });
      return d < 40 ? best : null;
    }
    const lvFlowOf = c => (lv.spread ? (c ? lv.flows.length - 1 : 0) : 0);
    function walkTo(key, sp) {
      const c = sel, here = Wd.spots.get(S.at[c]);
      if (key === S.at[c]) { hop(c); return; }
      if (!here) return;
      const way = path(Wd, here.seg, sp.seg);
      if (!way) { refuse(c); return; }
      if (S.er && caught(S.er, Wd, key)) { refuse(c); F.flash('The eraser is there', 1200, 0.12); return; }
      hist.push(snap());
      const doors = way.filter(e => e[1] === 1).map(e => e[2]);
      walker = { c, pts: route(here, way, sp), i: 0, t: 0, key, doors, done: () => arrived(c, key, doors) };
      hintAct = null;
      F.coach.done();
      if (cur === 0) F.later(() => { if (cur === 0 && !won) F.coach('A+ sets the type larger. The words carry you along', 'size'); }, 900);
      LOOP.start();
    }
    // the way as points: walk along a lane, climb through a gap, slide, step through a door
    function route(here, way, sp) {
      const pts = [], W = Wd;
      let seg = here.seg, x = here.x;
      pts.push({ seg, x: u(x), m: 'walk' });
      way.forEach(([to, kind, id], j) => {
        const e = W.adj[seg].find(q => q[0] === to && q[1] === kind && q[2] === id) || W.adj[seg].find(q => q[0] === to);
        if (kind === 0 || kind === 1) { pts.push({ seg, x: u(e[3]), m: 'walk' }); pts.push({ seg: to, x: u(e[3]), m: 'climb', door: kind === 1 ? id : null }); x = e[3]; }
        else if (kind === 2) { pts.push({ seg, x: u(e[3]), m: 'walk' }); pts.push({ seg: to, x: u(e[4]), m: 'slide' }); x = e[4]; }
        else if (kind === 3) { pts.push({ seg, x: u(e[3]), m: 'walk' }); pts.push({ seg: to, x: u(e[4]), m: 'walk' }); x = e[4]; }
        else { pts.push({ seg, x: u(e[3]), m: 'walk' }); pts.push({ seg: to, x: u(e[4]), m: 'jump' }); x = e[4]; }
        seg = to;
      });
      pts.push({ seg, x: u(sp.x), m: 'walk' });
      return pts.filter((p, i) => !i || p.m !== 'walk' || Math.abs(p.x - pts[i - 1].x) > 0.05 || p.seg !== pts[i - 1].seg);
    }
    function arrived(c, key, doors) {
      walker = null;
      const before = Wd;
      doors.forEach(id => { S.V.semi[id] = 1; });
      if (doors.length) play('door');
      S.at[c] = key;
      const had = S.got, was = Vk(S.V);
      S.changed = null;
      arrive(G, S, c);
      const W2 = G.W(S.L, S.V);
      if (Vk(S.V) !== was) { glide(before, W2, 'change'); play('change'); F.buzz(8); }
      else { Wd = W2; dirty = true; }
      if (S.got && !had) { play('letter'); F.flash('A letter: ' + letterOf().toUpperCase(), 1400, 0.2); sparkle(c, 16); }
      if (S.home[c]) { pose[c].mood = 'home'; sparkle(c, 10); }
      saveGame(); hud();
      if (S.home.every(Boolean)) win();
      else if (S.home[c] && S.at.length > 1) { pick(1 - c); }
    }
    const letterOf = () => { const lw = lv.flows[0].words.find(w => w.miss != null); return lw ? lw.letter : ''; };
    function push(pu) {
      const id = lv.flows[pu.fl].cid + pu.w, V = copyV(S.V), now = V.lo[id] | 0;
      if (Math.abs(now + pu.d) > 4) { refuse(sel); return; }
      V.lo[id] = now + pu.d;
      const W2 = G.W(S.L, V);
      if (W2.flows[pu.fl].over || !W2.spots.get(S.at[sel])) { squish(W2); return; }
      const er = S.er ? chase(S.er, W2, S.at[0]) : null;
      if (S.er && !er) { rubbed(); return; }
      hist.push(snap()); S.V = V; S.moves++; if (er) moveEraser(er);
      glide(Wd, W2, 'push'); play('slide'); hud(); saveGame(); budget();
    }
    function lever(d, k) {
      if (!S || won) return;
      settle();
      k = k || P.lever;
      const st = leverSteps(lev, S.L).find(q => q[0] === k && q[1] === d);
      if (!st) { if (levers().includes(k)) play('no'); return; }
      const L2 = stepL(S.L, st), W2 = G.W(L2, S.V);
      if (W2.flows.some(f => f.over)) { F.flash('The words would fall off the page', 1300, 0.12); play('no'); return; }
      const bad = S.at.findIndex((key, c) => !S.home[c] && !W2.spots.get(key));
      if (bad >= 0) { squish(W2, bad); return; }
      const er = S.er ? chase(S.er, W2, S.at[0]) : null;
      if (S.er && !er) { rubbed(); return; }
      hist.push(snap()); S.L = L2; S.moves++; hintAct = null; hintRun++; if (er) moveEraser(er);
      if (cur === 0) F.coach.done();
      glide(Wd, W2, 'reflow'); play('paper'); hud(); saveGame(); budget();
    }
    // hard: the ink runs dry a little after the shortest way
    function budget() {
      // relaxed: when the way is lost, the next step lights up by itself
      if (P.diff === 0 && S.moves >= lev.par + 2 && !hintAct) { F.later(() => { if (!won && !hintAct && !busyNow()) hint(); }, 700); return; }
      if (P.diff !== 2 || S.moves <= lev.par + 2) return;
      F.later(() => { if (won || S.moves <= lev.par + 2) return; F.sheet({ mid: true, title: 'The ink runs dry', html: '<p class="ck-p">Hard pages allow two reflows more than the shortest way.</p>', stay: true, buttons: [{ label: 'Undo', icon: 'undo', run: () => { acts.undo(); } }, { label: 'Start the page again', go: true, run: () => restart() }] }); }, 420);
    }
    const busyNow = () => !!(walker || tw || crush || turn);
    function squish(W2, c) {
      c = c == null ? sel : c;
      crush = { t: 0, W2, c };
      play('crush'); F.buzz(20);
      F.flash('Too tight: it would be squeezed', 1300, 0.12);
      LOOP.start();
    }
    // the eraser: it rubs its way toward the creature, one stride a reflow
    let erAnim = null;
    function moveEraser(to) { const from = S.er.slice(); S.er = to; if (!K.still()) { erAnim = { from, t: 0 }; play('slide'); LOOP.start(); } }
    function rubbed() { erAnim = { from: S.er.slice(), t: 0, lunge: 1 }; play('crush'); F.buzz(20); F.flash('The eraser would catch it', 1400, 0.12); LOOP.start(); }
    function refuse(c) { pose[c].mood = 'no'; pose[c].t = 0; flashReach = 1.4; play('no'); LOOP.start(); }
    function hop(c) { pose[c].mood = 'hop'; pose[c].t = 0; LOOP.start(); }
    function pick(c) {
      if (S.at.length < 2 || S.home[c]) return;
      sel = c; hintAct = null; play('pick');
      if (lv.spread && !view.wide) layout(); else { dirty = true; LOOP.start(); }
      hud();
    }
    const acts = {
      undo() {
        if (!hist.length || won) return;
        settle(); const was = Wd, h = hist.pop();
        S = Object.assign(S, { L: h.L, V: h.V, at: h.at, home: h.home, moves: h.moves, got: h.got, er: h.er || null });
        const W2 = G.W(S.L, S.V);
        S.at.forEach((k, c) => { if (!S.home[c]) pose[c].mood = 'idle'; });
        glide(was, W2, 'undo'); play('slide'); hud(); saveGame();
      },
      again() { if (!hist.length) return; const keep = { S: snap(), hist: hist.slice() }; restart(); F.snack('Started the page again', 'Undo', () => { setUp(cur, keep); saveGame(); }); },
      minus: () => lever(-1), plus: () => lever(1),
      lever() { const l = levers(); if (l.length < 2) return; P.set('lever', l[(l.indexOf(P.lever) + 1) % l.length]); play('tap'); hud(); },
      swap() { if (S.at.length > 1) { const o = 1 - sel; if (!S.home[o]) pick(o); } }
    };
    F.acts(acts);
    function restart() { setUp(cur); saveGame(); }
    function play(name) { if (!F.soundOn) return; const a = K.audio(); if (!a) return; if (SFX[name]) SFX[name](a); else K.sound(name); }

    // keyboard: to the next place left or right in the lane, or through the nearest gap up or down
    function nudge(dx, dy) {
      if (won) return;
      settle();
      const here = Wd.spots.get(S.at[sel]);
      if (!here) return;
      const R = reach(Wd, here.seg), g0 = Wd.segs[here.seg];
      let best = null, d = 1e9;
      Wd.spots.forEach((sp, k) => {
        if (!R.has(sp.seg) || k === S.at[sel] || !standable(lv, S.V, sp) && !sp) return;
        const g = Wd.segs[sp.seg];
        if (g.fl !== g0.fl && !lv.spread) return;
        const dl = g.lane - g0.lane + (g.fr - g0.fr) * 100;
        if (dy === 0 && (dl !== 0 || g.fr !== g0.fr || Math.sign(sp.x - here.x) !== dx)) return;
        if (dy !== 0 && Math.sign(dl) !== dy) return;
        const e = dy === 0 ? Math.abs(sp.x - here.x) + (sp.side === here.side ? 0 : 1) : Math.abs(dl) * 1e6 + Math.abs(sp.x - here.x);
        if (e < d) { d = e; best = k; }
      });
      if (best) walkTo(best, Wd.spots.get(best)); else refuse(sel);
    }

    // a hint: the next step of the shortest way from here (searched in a moment, not at once)
    function hint() {
      if (won || !S) return;
      settle();
      const sv = solver(lv, lev, { L: S.L, V: S.V, at: S.at, home: S.home, er: S.er, cap: 60000 }), mine = ++hintRun, page = cur;
      const tick = () => {
        if (mine !== hintRun || page !== cur || won) return;
        const r = sv.step(8);
        if (r) showHint(r); else F.later(tick, 16);
      };
      tick();
    }
    let hintRun = 0;
    function showHint(r) {
      if (!r.acts || !r.acts.length) { F.snack(r.capped ? 'Too tangled to see from here' : 'No way on from here', 'Undo', acts.undo); return; }
      const a = r.acts.find(x => !(x[0] === 'go' && x[2] === S.at[x[1]])) || r.acts[0];
      hintAct = a;
      if (a[0] === 'L') F.flash(({ s: a[2] > 0 ? 'Larger type' : 'Smaller type', t: a[2] > 0 ? 'Looser spacing' : 'Tighter spacing', m: a[2] > 0 ? 'Wider margins' : 'Narrower margins' })[a[1]], 1600, 0.12);
      else if (a[0] === 'push') F.flash('Push the loose word', 1500, 0.12);
      else F.flash(r.cost ? 'Walk to the glowing word first' : 'There is a way from here', 1500, 0.12);
      play('tap'); LOOP.start();
    }

    // ---------------- winning, pages, chapters
    function win() {
      won = true; settle();
      const p = PAGES[cur], id = p.id, s = stars(S.moves, lev.par, P.diff === 2), best = D.state.mv[id], better = best == null || S.moves < best;
      if (better) D.state.mv[id] = S.moves;
      D.state.st[id] = Math.max(D.state.st[id] || 0, s);
      if (S.got) D.state.lt[id] = 1;
      if (cur + 1 > D.state.at) D.state.at = Math.min(PAGES.length - 1, cur + 1);
      if (p.margin) D.state.notes[id] = 1;
      D.save(); P.set('game', null);
      S.at.forEach((k, c) => { pose[c].mood = 'cheer'; pose[c].t = 0; });
      play('nib'); F.later(() => play('star'), 260);
      sparkle(0, 24);
      const last = cur === PAGES.length - 1, chEnd = last || PAGES[cur + 1].ch !== p.ch;
      F.later(() => {
        if (!won) return;
        if (last) { ending(); return; }
        const note = p.margin ? `<p class="bl-margin">${K.esc(p.margin)}</p>` : '';
        F.result({ title: 'Page ' + (cur + 1), stars: s, html: note, rows: [['Reflows', S.moves, better && best != null], ['Shortest', lev.par]].concat(lev.letter ? [['Letter', S.got || D.state.lt[id] ? letterOf().toUpperCase() : '—']] : []),
          party: chEnd || s === 3, buttons: [{ label: 'Again', icon: 'restart', run: () => { setUp(cur); return false; } }, { label: chEnd ? 'Next chapter' : 'Turn the page', icon: 'next', go: true, run: () => { nextPage(); return false; } }] });
      }, K.still() ? 200 : 900);
    }
    function nextPage() {
      if (cur >= PAGES.length - 1) return;
      F.unsheet();
      const p = PAGES[cur], chEnd = PAGES[cur + 1].ch !== p.ch, from = cur;
      const go = () => turnTo(from + 1);
      if (from === 0 && !D.state.notes.j0) { D.state.notes.j0 = 1; D.save(); story(BOOK.chapters[0].open, 'From the creature’s notebook', go); return; }
      if (chEnd && BOOK.chapters[p.ch].close) story(BOOK.chapters[p.ch].close, 'From the creature’s notebook', go); else go();
    }
    function turnTo(i, back) {
      const old = snapshotPage();
      setUp(i); saveGame();
      if (!K.still() && old) { turn = { t: 0, img: old, back: !!back }; play('turn'); LOOP.start(); }
      const ch = BOOK.chapters[PAGES[i].ch];
      if (PAGES[i].first && ch.open && !D.state.notes['j' + PAGES[i].ch]) F.later(() => { D.state.notes['j' + PAGES[i].ch] = 1; D.save(); story(ch.open, 'Chapter ' + (PAGES[i].ch + 1) + ' · ' + ch.title); }, K.still() ? 50 : 560);
    }
    // a few lines of story, read and gone; all of them stay in the journal
    function story(lines, title, then) {
      const list = Array.isArray(lines) ? lines : [lines];
      let i = 0;
      const s = F.sheet({ mid: true, title, cls: 'bl-story', html: `<div class="bl-note"></div>`, stay: true, buttons: [{ label: 'Skip', run: () => { if (then) then(); } }, { label: 'Next', go: true, run: () => { i++; if (i >= list.length) { if (then) then(); return true; } fill(); return false; } }] });
      const fill = () => { s.q('.bl-note').innerHTML = '<p>' + K.esc(list[i]).replace(/\n/g, '</p><p>') + '</p>'; const b = s.qa('.ck-sheet-foot .ck-b'); if (b[1]) b[1].querySelector('span').textContent = i < list.length - 1 ? 'Next' : 'Close'; if (b[0]) b[0].hidden = i >= list.length - 1; };
      fill();
    }
    function ending() {
      const all = PAGES.filter(p => LEVELS[p.id].lt).every(p => D.state.lt[p.id]);
      const which = all ? 'home' : 'stop';
      D.state.end[which] = 1; D.save();
      const e = BOOK.endings[which];
      story(e.lines, e.title, () => {
        F.result({ title: 'The End', stars: null, html: `<p class="bl-margin">${K.esc(e.after)}</p>`, rows: [['Pages', PAGES.length], ['Stars', PAGES.reduce((a, p) => a + (D.state.st[p.id] || 0), 0) + ' of ' + PAGES.length * 3], ['Letters', PAGES.filter(p => D.state.lt[p.id]).length + ' of ' + PAGES.filter(p => LEVELS[p.id].lt).length]],
          party: true, buttons: [{ label: 'Contents', icon: 'list', go: true, run: () => { contents(); return false; } }] });
      });
    }

    // ---------------- sheets: contents, the book so far, the journal, settings
    function contents() {
      const at = D.state.at;
      const html = BOOK.chapters.map((ch, ci) => {
        const pages = PAGES.map((p, i) => [p, i]).filter(x => x[0].ch === ci);
        if (pages[0][1] > at) return `<div class="bl-ch locked"><b>${ci + 1}. ${K.esc(ch.title)}</b><span>${K.icon('lock')}</span></div>`;
        const lt = pages.filter(x => LEVELS[x[0].id].lt).map(x => (D.state.lt[x[0].id] ? K.esc(LEVELS[x[0].id].ltc || '') : '·')).join('');
        return `<div class="bl-ch"><b>${ci + 1}. ${K.esc(ch.title)}</b>${lt ? `<span class="bl-lt" title="Letters found">${lt.toUpperCase()}</span>` : ''}</div><div class="ck-cells bl-cells">` + pages.map(([p, i]) => {
          const st = D.state.st[p.id], locked = i > at;
          return `<button class="ck-cell${st ? ' done' : ''}" data-n="${i}"${i === cur ? ' aria-current="true"' : ''}${locked ? ' disabled' : ''} aria-label="Page ${i + 1}">${i + 1}${st ? K.stars(st) : locked ? K.icon('lock') : ''}</button>`;
        }).join('') + '</div>';
      }).join('');
      const s = F.sheet({ title: 'Contents', html: `<div class="bl-contents">${html}</div>`, full: true });
      s.body.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b && !b.disabled) { const i = +b.dataset.n; s.close(); if (i !== cur) turnTo(i, i < cur); } });
      const here = s.q('[aria-current]'); if (here) here.scrollIntoView({ block: 'center' });
    }
    function plain(p) {
      const words = parse(p.text), fin = !!D.state.st[p.id];
      return words.map(w => (w.nl && !w.para ? '<br>' : '') + K.esc(fin && w.alt != null ? w.alt : w.t)).join(' ').replace(/\s<br>\s/g, '<br>');
    }
    function readBook() {
      const at = D.state.at;
      let html = `<div class="bl-read"><h2>${K.esc(BOOK.title)}</h2><p class="bl-by">${K.esc(BOOK.author)}</p>`;
      BOOK.chapters.forEach((ch, ci) => {
        const pages = PAGES.map((p, i) => [p, i]).filter(x => x[0].ch === ci && (D.state.st[x[0].id] || x[1] < at || x[1] === cur));
        if (!pages.length) return;
        html += `<h3>${ci + 1}. ${K.esc(ch.title)}</h3>`;
        pages.forEach(([p]) => {
          html += plain(p).split(/\n\s*\n/).map(t => `<p>${t}</p>`).join('');
          if (p.note) html += `<p class="bl-fn">¹ ${K.esc(p.note)}</p>`;
          if (p.facing) html += `<p>${K.esc(parse(p.facing).map(w => w.t).join(' '))}</p>`;
          if (p.margin && D.state.notes[p.id]) html += `<p class="bl-margin">${K.esc(p.margin)}</p>`;
        });
      });
      F.sheet({ title: 'The book so far', html: html + '</div>', full: true });
    }
    function journal() {
      const at = D.state.at;
      let html = '<div class="bl-journal">';
      const word = BOOK.word || '', found = PAGES.filter(p => LEVELS[p.id].lt);
      html += `<div class="bl-letters" aria-label="Letters found">${found.map(p => `<span class="${D.state.lt[p.id] ? 'on' : ''}">${D.state.lt[p.id] ? K.esc((LEVELS[p.id].ltc || '').toUpperCase()) : ''}</span>`).join('')}</div>`;
      BOOK.chapters.forEach((ch, ci) => {
        const first = PAGES.findIndex(p => p.ch === ci);
        if (first > at && first !== cur) return;
        const items = [];
        if (ch.open) items.push(['note', [].concat(ch.open).join('\n')]);
        PAGES.forEach(p => { if (p.ch === ci && p.margin && D.state.notes[p.id]) items.push(['margin', p.margin]); });
        const lastP = PAGES.filter(p => p.ch === ci).pop();
        if (ch.close && D.state.st[lastP.id]) items.push(['note', [].concat(ch.close).join('\n')]);
        if (!items.length) return;
        html += `<h3>${ci + 1}. ${K.esc(ch.title)}</h3>` + items.map(x => `<p class="${x[0] === 'margin' ? 'bl-margin' : 'bl-ant'}">${K.esc(x[1]).replace(/\n/g, '<br>')}</p>`).join('');
      });
      Object.keys(D.state.end).forEach(k => { const e = BOOK.endings[k]; if (e) html += `<h3>${K.esc(e.title)}</h3>` + e.lines.map(t => `<p class="bl-ant">${K.esc(t)}</p>`).join(''); });
      F.sheet({ title: 'Journal', html: html + '</div>', full: true });
      void word;
    }
    function settings() {
      const box = K.el('div', { class: 'bl-set' });
      const row = (label, node) => { const f = K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, label), node]); box.append(f); };
      row('Help', K.seg({ options: [[0, 'Relaxed'], [1, 'Normal'], [2, 'Hard']], value: P.diff, onChange: v => { P.set('diff', +v); if (+v === 0 && !P.pass) { P.set('pass', 1); pass.set(true); } dirty = true; draw(); } }));
      const pass = K.toggle({ label: 'Show the passages', value: !!P.pass, onChange: v => { P.set('pass', v ? 1 : 0); dirty = true; draw(); } });
      box.append(pass);
      box.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => { F.setSound(v); amb(true); } }));
      box.append(K.toggle({ label: 'A quiet room (with sound)', value: !!P.amb, onChange: v => { P.set('amb', v ? 1 : 0); amb(true); } }));
      box.append(K.toggle({ label: 'White paper, black ink', value: !!P.paper, onChange: v => { P.set('paper', v ? 1 : 0); bgCache = null; dirty = true; draw(); } }));
      box.append(K.toggle({ label: 'Buttons for the left hand', value: !!P.left, onChange: v => { P.set('left', v ? 1 : 0); hud(); } }));
      row('Movement', K.seg({ options: [[0, 'Calm'], [1, 'Normal'], [2, 'Brisk']], value: P.motion, onChange: v => P.set('motion', +v) }));
      const s = F.sheet({ title: 'Settings', node: box, buttons: [{ label: 'Start over', icon: 'trash', no: true, run: () => { F.confirm({ title: 'Start the book over?', text: 'Pages, stars and letters found will be gone on all your devices.', ok: 'Start over', no: true }).then(y => { if (!y) return; D.state = clean({}); D.save(); P.set('game', null); setUp(0); }); } }, { label: 'Done', go: true }] });
      void s;
    }

    // ---------------- what is shown around the page
    function hud() {
      if (!S) return;
      const p = PAGES[cur], ch = BOOK.chapters[p.ch];
      F.q('[data-v="chap"]').textContent = 'Chapter ' + (p.ch + 1);
      F.q('[data-v="page"]').textContent = 'Page ' + (cur + 1);
      F.q('[data-v="moves"]').textContent = S.moves;
      F.q('[data-v="par"]').textContent = lev.par;
      const l = levers(), k = l.includes(P.lever) ? P.lever : l[0] || 's', j = 'stm'.indexOf(k), R = lev.range[j] || [0, 0];
      const names = { s: ['Size', 'Smaller', 'Larger', 'A', 'A'], t: ['Spacing', 'Tighter', 'Looser', '⟩⟨', '⟨⟩'], m: ['Margins', 'Narrower', 'Wider', '⇥⇤', '⇤⇥'] }[k];
      F.q('[data-v="lever"]').innerHTML = K.esc(names[0]) + (l.length > 1 ? '<i class="bl-dots" aria-hidden="true">' + l.map(x => '<u' + (x === k ? ' class="on"' : '') + '></u>').join('') + '</i>' : '');
      F.q('[data-act="lever"]').setAttribute('aria-label', names[0] + (l.length > 1 ? ', tap for ' + { s: 'Size', t: 'Spacing', m: 'Margins' }[l[(l.indexOf(k) + 1) % l.length]] : ''));
      F.q('[data-v="val"]').textContent = k === 's' ? SIZES[S.L.s] : k === 't' ? (S.L.t ? '+' + TRACKS[S.L.t] : '0') : ['Wide', 'Mid', 'Deep'][S.L.m];
      F.q('[data-v="minus"]').textContent = names[1]; F.q('[data-v="plus"]').textContent = names[2];
      F.q('[data-v="minusg"]').innerHTML = k === 's' ? 'A<i>−</i>' : K.esc(names[3]); F.q('[data-v="plusg"]').innerHTML = k === 's' ? 'A<i>+</i>' : K.esc(names[4]);
      F.q('[data-act="minus"]').disabled = won || S.L[k] <= R[0];
      F.q('[data-act="plus"]').disabled = won || S.L[k] >= R[1];
      F.q('[data-act="lever"]').disabled = l.length < 2;
      F.q('[data-act="undo"]').disabled = !hist.length || won;
      F.q('[data-act="again"]').disabled = !hist.length;
      F.q('[data-act="swap"]').hidden = S.at.length < 2;
      F.root.classList.toggle('bl-left', !!P.left);
      F.head.contents.setAttribute('aria-label', 'Contents');
      C.el.setAttribute('aria-label', 'Page ' + (cur + 1) + ' of ' + PAGES.length + ', ' + ch.title + '. Type size ' + SIZES[S.L.s] + '. ' + K.plural(S.moves, 'reflow') + '.');
    }
    function saveGame() { if (S && !won && cur >= 0) P.set('game', { id: PAGES[cur].id, S: snap(), hist: hist.slice(-30) }); }

    // ---------------- ambience: a quiet room, now and then the author's pen
    let room = null;
    function amb(on, gone) {
      const want = on && !gone && F.soundOn && P.amb && !F.min;
      if (!want) { if (room) { try { room.g.gain.setTargetAtTime(0.0001, room.a.currentTime, 0.2); const r = room; setTimeout(() => { try { r.src.stop(); } catch (e) {} }, 800); } catch (e) {} room = null; } return; }
      if (room) return;
      const a = K.audio(); if (!a) return;
      try {
        const src = a.createBufferSource(), lp = a.createBiquadFilter(), g = a.createGain();
        src.buffer = noiseBuf(a); src.loop = true; lp.type = 'lowpass'; lp.frequency.value = 320; g.gain.value = 0.0001;
        src.connect(lp); lp.connect(g); g.connect(a.destination); src.start();
        g.gain.setTargetAtTime(0.018, a.currentTime, 1.2);
        room = { a, src, g };
      } catch (e) { room = null; }
    }
    F.every(() => { if (room && F.soundOn && !F.busy && Math.random() < 0.18 + (S ? PAGES[cur].ch * 0.04 : 0)) { const a = K.audio(); if (a) hiss(a, { dur: 0.5 + Math.random() * 0.6, f: 2800, f2: 3600, q: 4, loud: 0.006 + Math.random() * 0.006, bumps: 5 + (Math.random() * 6 | 0) }); } }, 2600);
    // the creature looks around now and then
    F.every(() => { if (!S || walker || tw || F.busy) return; const c = Math.random() < 0.5 || S.at.length < 2 ? 0 : 1; if (pose[c] && pose[c].mood === 'idle') { pose[c].mood = Math.random() < 0.5 ? 'look' : 'blink'; pose[c].t = 0; LOOP.start(); } }, 2900);

    // ---------------- moving pictures
    const speed = () => [0.65, 1, 1.5][P.motion] || 1;
    // the type flows anew: every word glides from where it was to where it goes
    function glide(W1, W2, why) {
      if (tw) tw.k = 1, finishGlide();
      Wd = W2; dirty = true;
      if (K.still()) { S.at.forEach((k, c) => place(c)); draw(); return; }
      tw = { W1, W2, k: 0, ms: 380 / speed(), why };
      LOOP.start();
    }
    function finishGlide() { tw = null; S.at.forEach((k, c) => place(c)); dirty = true; }
    function settle() {
      if (walker) { const w = walker; w.i = w.pts.length; walker = null; S.at.forEach((k, c) => place(c)); w.done(); }
      if (tw) finishGlide();
      if (crush) crush = null;
    }
    function sparkle(c, n) {
      if (K.still()) return;
      const p = pose[c] || pose[0];
      for (let i = 0; i < n; i++) sparks.push({ x: p.x, y: p.y - 5, vx: (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 50, t: 0.7 + Math.random() * 0.4, r: 0.6 + Math.random() * 1.1 });
      LOOP.start();
    }
    const ease = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
    function frame(dt) {
      let busy = false;
      if (tw) { tw.k += dt * 1000 / tw.ms; if (tw.k >= 1) finishGlide(); else { busy = true; S.at.forEach((k, c) => { const a = spotPos(tw.W1, k), b = spotPos(tw.W2, k); if (a && b) { const e = ease(tw.k); pose[c].x = a.x + (b.x - a.x) * e; pose[c].y = a.y + (b.y - a.y) * e - Math.sin(Math.PI * e) * 4; pose[c].mood = 'ride'; } }); } }
      if (!tw) S.at.forEach((k, c) => { if (pose[c].mood === 'ride') pose[c].mood = S.home[c] ? 'home' : 'idle'; });
      if (crush) { crush.t += dt; if (crush.t > 0.5) { crush = null; } else busy = true; }
      if (erAnim) { erAnim.t += dt * speed() / 0.5; if (erAnim.t >= 1) erAnim = null; else busy = true; }
      if (walker) { busy = true; stepWalk(dt); }
      if (turn) { turn.t += dt * speed() / 0.55; if (turn.t >= 1) turn = null; else busy = true; }
      S.at.forEach((k, c) => { const p = pose[c]; p.t += dt; if (p.mood === 'look' || p.mood === 'blink' || p.mood === 'no' || p.mood === 'hop') { if (p.t > (p.mood === 'look' ? 1.6 : p.mood === 'no' ? 0.6 : 0.35)) p.mood = 'idle'; else busy = true; } if (p.mood === 'cheer' && p.t < 1.4) busy = true; });
      if (flashReach > 0) { flashReach -= dt; busy = true; }
      for (let i = trail.length - 1; i >= 0; i--) { trail[i].t -= dt * 0.25; if (trail[i].t <= 0) trail.splice(i, 1); }
      if (trail.length) busy = true;
      for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.t -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 90 * dt; if (s.t <= 0) sparks.splice(i, 1); }
      if (sparks.length) busy = true;
      if (hintAct) busy = true;
      if (view.pan && aim(false)) busy = true;
      draw();
      if (!busy) LOOP.stop();
    }
    function stepWalk(dt) {
      const w = walker, p = pose[w.c], v = 95 * speed();
      let left = dt;
      while (left > 0 && w.i < w.pts.length) {
        const q = w.pts[w.i], g = Wd.segs[q.seg], ty = feet(Wd, g, q.x * M);
        if (q.m === 'climb' || q.m === 'jump' || q.m === 'slide') {
          w.t += left / (q.m === 'climb' ? 0.32 : q.m === 'jump' ? 0.42 : 0.3) * speed(); left = 0;
          if (!w.from) { w.from = { x: p.x, y: p.y }; play(q.m === 'climb' ? 'squeeze' : q.m === 'jump' ? 'portal' : 'slide'); }
          const k = Math.min(1, w.t), e = ease(k);
          p.x = w.from.x + (q.x - w.from.x) * e; p.y = w.from.y + (ty - w.from.y) * e;
          p.mood = q.m; p.sq = q.m === 'climb' ? 1 - Math.sin(Math.PI * k) * 0.45 : 1; p.fade = q.m === 'jump' ? Math.abs(Math.cos(Math.PI * k)) : 1;
          if (k >= 1) { w.i++; w.t = 0; w.from = null; p.sq = 1; p.fade = 1; }
        } else {
          const dx = q.x - p.x, d = Math.abs(dx), stepd = v * left;
          p.mood = 'walk'; if (d > 0.01) p.dir = Math.sign(dx);
          if (d <= stepd) { p.x = q.x; left -= d / v; w.i++; } else { p.x += Math.sign(dx) * stepd; left = 0; }
          const was = p.ph; p.ph += Math.min(d, stepd) * 0.55;
          if (Math.floor(was / Math.PI) !== Math.floor(p.ph / Math.PI)) { play('step'); if (!K.still()) trail.push({ x: p.x - p.dir * 1.5, y: p.y + 0.3, t: 1, r: 0.5 + Math.random() * 0.5 }); }
          p.y += (ty - p.y) * Math.min(1, dt * 18);
        }
      }
      if (w.i >= w.pts.length) { p.mood = 'idle'; w.done(); }
    }
    function snapshotPage() {
      if (!C.w) return null;
      try { const c = document.createElement('canvas'); c.width = C.el.width; c.height = C.el.height; c.getContext('2d').drawImage(C.el, 0, 0); return c; } catch (e) { return null; }
    }

    // ---------------- drawing
    F.onTheme(() => { bgCache = null; dirty = true; draw(); });
    const ink = () => (P.paper ? '#15110c' : '#2b2017');
    const fonts = new Map();
    function natural(g, font, t) { const k = font + '|' + t; let v = fonts.get(k); if (v == null) { g.font = font; v = g.measureText(t).width; fonts.set(k, v); if (fonts.size > 6000) fonts.clear(); } return v; }
    const fontOf = (st, s) => (st === 1 ? 'italic ' : '') + (st === 2 ? '700 ' : '') + s + 'px ' + SERIF;
    function draw() {
      if (!S || !C.w) return;
      const g = C.clear(), dpr = C.k || 1;
      if (!bgCache || bgCache.w !== C.el.width || bgCache.h !== C.el.height || bgCache.ox !== view.ox || bgCache.oy !== view.oy) bgCache = paintBg();
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(bgCache.c, 0, 0); g.restore();
      g.save(); g.translate(view.ox, view.oy); g.scale(view.sc, view.sc);
      const flip = flipX();
      if (flip) { g.translate(PW, PH); g.rotate(Math.PI); }
      // the page as it flows
      if (tw) drawText(g, tw.W1, tw.W2, ease(tw.k), false);
      else if (crush) drawText(g, Wd, crush.W2, Math.sin(Math.min(1, crush.t / 0.5) * Math.PI) * 0.3, false);
      else {
        if (dirty || !textCache || textCache.w !== C.el.width || textCache.ox !== view.ox || textCache.oy !== view.oy) { textCache = paintText(); dirty = false; }
        g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(textCache.c, 0, 0); g.restore();
      }
      overlays(g);
      trail.forEach(t => { g.fillStyle = K.alpha(ink(), 0.28 * t.t); g.beginPath(); g.arc(t.x, t.y, t.r, 0, 7); g.fill(); });
      if (S.er) eraser(g);
      S.at.forEach((k, c) => creature(g, c));
      sparks.forEach(s => { g.fillStyle = K.alpha(ink(), Math.min(1, s.t * 1.6) * 0.8); g.beginPath(); g.arc(s.x, s.y, s.r, 0, 7); g.fill(); });
      g.restore();
      if (turn && turn.img) pageTurn(g, turn);
      void dpr;
    }
    // the page turning over: the old one folds away toward the spine
    function pageTurn(g, T) {
      const k = ease(T.t), x0 = view.ox + Math.max(view.x0, 0) * view.sc, x1 = view.ox + (lv.spread && view.wide ? 2 * PW : PW) * view.sc, w = x1 - x0, dpr = C.k || 1;
      const edge = T.back ? x0 + w * k : x1 - w * k;
      g.save();
      g.beginPath(); if (T.back) g.rect(edge, 0, x1 - edge, C.h); else g.rect(x0, 0, edge - x0, C.h); g.clip();
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(T.img, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.restore();
      const sh = g.createLinearGradient(edge - 26, 0, edge + 26, 0);
      sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(0.5, 'rgba(40,25,10,' + (0.28 * (1 - k)) + ')'); sh.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = sh; g.fillRect(edge - 26, view.oy, 52, PH * view.sc);
      // the back of the turning leaf
      const bw = Math.sin(Math.PI * k) * w * 0.18;
      if (bw > 1) { const bx = T.back ? edge - bw : edge; const lg = g.createLinearGradient(bx, 0, bx + bw, 0); lg.addColorStop(T.back ? 1 : 0, '#e9dcbf'); lg.addColorStop(T.back ? 0 : 1, '#cbb991'); g.fillStyle = lg; g.fillRect(bx, view.oy, bw, PH * view.sc); }
    }
    function offscreen() { const c = document.createElement('canvas'); c.width = C.el.width; c.height = C.el.height; const g = c.getContext('2d'); const k = C.k || 1; g.setTransform(k, 0, 0, k, 0, 0); return { c, g, w: c.width, h: c.height, ox: view.ox, oy: view.oy }; }
    let grain = null;
    function grainOf() {
      if (grain) return grain;
      const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d'), d = g.createImageData(160, 160);
      for (let i = 0; i < d.data.length; i += 4) { const v = Math.random(); d.data[i] = 90; d.data[i + 1] = 60; d.data[i + 2] = 30; d.data[i + 3] = v < 0.5 ? v * 14 : v < 0.985 ? 0 : 40; }
      g.putImageData(d, 0, 0);
      g.strokeStyle = 'rgba(120,85,40,.05)'; g.lineWidth = 0.6;
      for (let i = 0; i < 26; i++) { const x = Math.random() * 160, y = Math.random() * 160, a = Math.random() * 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9, x + Math.cos(a + 0.4) * 16, y + Math.sin(a + 0.4) * 16); g.stroke(); }
      return (grain = c);
    }
    function paper(g, x, side) {
      const col = P.paper ? ['#fbf9f3', '#f3efe4'] : ['#f6edd7', '#eadcbb'];
      g.save();
      g.shadowColor = 'rgba(30,20,10,.28)'; g.shadowBlur = 14; g.shadowOffsetY = 3;
      g.fillStyle = col[0]; g.fillRect(x, 0, PW, PH);
      g.restore();
      const rg = g.createRadialGradient(x + PW / 2, PH * 0.45, PW * 0.2, x + PW / 2, PH / 2, PH * 0.75);
      rg.addColorStop(0, K.alpha(col[0], 0)); rg.addColorStop(1, K.alpha(col[1], 0.95));
      g.fillStyle = rg; g.fillRect(x, 0, PW, PH);
      g.save(); g.beginPath(); g.rect(x, 0, PW, PH); g.clip(); g.globalAlpha = P.paper ? 0.4 : 1; g.fillStyle = g.createPattern(grainOf(), 'repeat'); g.fillRect(x, 0, PW, PH); g.restore();
      // the gutter: a little shade where the pages meet the spine
      const gx = side < 0 ? x + PW : x, sh = g.createLinearGradient(gx, 0, gx + (side < 0 ? -22 : 22), 0);
      sh.addColorStop(0, 'rgba(70,45,20,.22)'); sh.addColorStop(1, 'rgba(70,45,20,0)');
      g.fillStyle = sh; g.fillRect(side < 0 ? gx - 22 : gx, 0, 22, PH);
    }
    function smallCaps(g, text, x, y, size, color, align) {
      g.fillStyle = color; g.font = size + 'px ' + SERIF; g.textAlign = align || 'center'; g.textBaseline = 'alphabetic';
      if ('letterSpacing' in g) { g.letterSpacing = (size * 0.18).toFixed(1) + 'px'; g.fillText(text.toUpperCase(), x, y); g.letterSpacing = '0px'; }
      else g.fillText(text.toUpperCase().split('').join('\u200a'), x, y);
      g.textAlign = 'left';
    }
    function paintBg() {
      const O = offscreen(), g = O.g, col = K.colors();
      g.fillStyle = col.dark ? '#1d1a17' : '#d9d2c5'; g.fillRect(0, 0, C.w, C.h);
      const vg = g.createRadialGradient(C.w / 2, C.h / 2, 10, C.w / 2, C.h / 2, Math.max(C.w, C.h) * 0.7);
      vg.addColorStop(0, col.dark ? 'rgba(60,50,40,.5)' : 'rgba(255,255,255,.35)'); vg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = vg; g.fillRect(0, 0, C.w, C.h);
      g.save(); g.translate(view.ox, view.oy); g.scale(view.sc, view.sc);
      const p = PAGES[cur], ch = BOOK.chapters[p.ch], flip = flipX();
      const pages = lv.spread ? [[0, -1], [PW, 1]] : view.wide ? [[-PW, -1], [0, 1]] : [[0, 1]];
      pages.forEach(([x, side]) => {
        g.save();
        if (flip && x === 0) { g.translate(PW, PH); g.rotate(Math.PI); }
        paper(g, x, side);
        const folio = side < 0 && !lv.spread ? cur : cur + 1 + (lv.spread && x > 0 ? 0 : 0);
        smallCaps(g, side < 0 ? BOOK.title : ch.title, x + PW / 2, 42, 9.5, K.alpha(ink(), 0.62));
        if (!(side < 0 && !lv.spread && cur === 0)) { g.fillStyle = K.alpha(ink(), 0.7); g.font = '11px ' + SERIF; g.textAlign = 'center'; g.fillText(lv.spread ? String(2 * cur + (x > 0 ? 2 : 1)) : String(side < 0 ? 2 * cur : 2 * cur + 1), x + PW / 2, PH - 20); g.textAlign = 'left'; }
        g.restore();
        void folio;
      });
      // the page before, as it was left (or the title page)
      if (!lv.spread && view.wide) { if (cur === 0) titlePage(g); else versoPage(g); }
      g.restore();
      return O;
    }
    function titlePage(g) {
      const x = -PW / 2;
      g.fillStyle = ink(); g.textAlign = 'center';
      g.font = 'italic 13px ' + SERIF; g.fillText('a novel', x, 210);
      g.font = '26px ' + SERIF; g.fillText('The Ferry Keeper’s', x, 160); g.fillText('Year', x, 192);
      smallCaps(g, BOOK.author, x, 250, 10, K.alpha(ink(), 0.75));
      ferry(g, x - 70, 290, 140, 70, 0.8);
      smallCaps(g, 'Gorse & Lamb · Lusk', x, PH - 52, 8, K.alpha(ink(), 0.5));
      g.textAlign = 'left';
    }
    function versoPage(g) {
      const i = cur - 1, lvp = lvOf(i), d = LEVELS[PAGES[i].id], L = { s: d.L[0], t: d.L[1], m: d.L[2] };
      let W;
      try { W = world(lvp, L, { ch: {}, lo: {}, semi: {} }); } catch (e) { return; }
      g.save(); g.translate(-PW, 0); g.globalAlpha = 0.82;
      if (!lvp.spread) words(g, W, null, 0, lvp, PAGES[i]);
      if (PAGES[i].margin && D.state.notes[PAGES[i].id]) margin(g, PAGES[i].margin);
      g.restore();
    }
    function paintText() {
      const O = offscreen(), g = O.g;
      g.save(); g.translate(view.ox, view.oy); g.scale(view.sc, view.sc);
      if (flipX()) { g.translate(PW, PH); g.rotate(Math.PI); }
      decor(g, lv, PAGES[cur]);
      words(g, Wd, null, 0, lv, PAGES[cur], true);
      if (won && PAGES[cur].margin) margin(g, PAGES[cur].margin);
      g.restore();
      return O;
    }
    function drawText(g, W1, W2, k, bleed) { decor(g, lv, PAGES[cur]); words(g, W1, W2, k, lv, PAGES[cur], bleed); }
    // the words, one by one; between two worlds each glides from where it was to where it goes
    function words(g, W1, W2, k, L0, spec, bleed) {
      const col = ink(), keyOf = it => it.fl + ':' + it.w + ':' + (it.f >= 2 ? 'b' : 'a'), to = new Map();
      if (W2) W2.flows.forEach(F2 => F2.items.forEach(it => to.set(keyOf(it), it)));
      const seen = new Set();
      if (bleed) { g.shadowColor = P.paper ? 'rgba(0,0,0,.25)' : 'rgba(70,40,15,.42)'; g.shadowBlur = Math.max(0.6, view.sc * (C.k || 1) * 0.9); }
      const one = (it, b, alpha) => {
        const fl = L0.flows[it.fl], w = fl.words[it.w];
        let x = u(it.x0), y = u(it.y), s = it.s, wdt = u(it.x1 - it.x0), t = it.t;
        if (b) { const e = k; x += (u(b.x0) - x) * e; y += (u(b.y) - y) * e; s += (b.s - s) * e; wdt += (u(b.x1 - b.x0) - wdt) * e; if (e > 0.5) t = b.t; }
        const font = fontOf(it.st, Math.round(s * 10) / 10), nat = natural(g, font, t) || 1;
        g.font = font; g.globalAlpha = alpha;
        g.fillStyle = w.miss != null && !(S && S.got && L0 === lv) ? col : col;
        const changed = w.alt != null && S && S.V.ch && S.V.ch[fl.cid + it.w] && L0 === lv;
        if (w.alt != null && L0 === lv && !changed) g.fillStyle = P.paper ? '#3c3a6e' : '#3b3561';
        if (w.loose && L0 === lv) { g.save(); g.translate(x + wdt / 2, y - s * 0.3); g.rotate(((it.w * 37) % 7 - 3) * 0.012); g.translate(-(x + wdt / 2), -(y - s * 0.3)); }
        g.save(); g.translate(x, y); g.scale(wdt / nat, 1);
        if (w.miss != null && L0 === lv && !(S && S.got)) {
          const pre = t.slice(0, w.miss), post = t.slice(w.miss + 1), pw = natural(g, font, pre), lw = natural(g, font, w.letter);
          g.fillText(pre, 0, 0); g.fillText(post, pw + lw, 0);
          g.save(); g.shadowBlur = 0; g.setLineDash([1.2, 1.4]); g.strokeStyle = K.alpha(col, 0.55); g.lineWidth = 0.6; g.strokeRect(pw + 0.6, -s * 0.66, lw - 1.2, s * 0.66); g.restore();
        } else if (it.lsp && t === it.t) {                                   // letter-spaced (a justified column): glyph by glyph
          const k2 = nat / wdt, span = u(it.x1 - it.x0) || 1;
          it.g.forEach(q => { const cw = natural(g, font, q[4]); g.save(); g.translate(u(q[0] - it.x0) * wdt / span * k2, 0); g.scale(u(q[1] - q[0]) / (cw || 1) * k2, 1); g.fillText(q[4], 0, 0); g.restore(); });
        } else g.fillText(t, 0, 0);
        g.restore();
        if (w.fn && L0 === lv) { g.font = (s * 0.55) + 'px ' + SERIF; g.fillText('1', x + wdt + 0.4, y - s * 0.42); }
        if (w.loose && L0 === lv) { g.restore(); g.save(); g.shadowBlur = 0; g.strokeStyle = K.alpha(col, 0.35); g.lineWidth = 0.5; g.setLineDash([1, 1.2]); g.strokeRect(x - 1.5, y - s * 0.78, wdt + 3, s * 0.98); g.restore(); }
      };
      W1.flows.forEach(F1 => F1.items.forEach(it => { const kk = keyOf(it), b = to.get(kk); seen.add(kk); one(it, b, b || !W2 ? 1 : 1 - k); }));
      if (W2) W2.flows.forEach(F2 => F2.items.forEach(it => { if (!seen.has(keyOf(it))) one(it, null, k); }));
      g.globalAlpha = 1; g.shadowBlur = 0; g.shadowColor = 'transparent';
      // the drop capital
      const f0 = L0.flows[0];
      if (f0.drop && f0.dropChar) {
        const fr = f0.frames[0];
        g.fillStyle = P.paper ? '#8c1d12' : '#962b1c'; g.font = '58px ' + SERIF;
        if (bleed) { g.shadowColor = 'rgba(120,30,10,.35)'; g.shadowBlur = view.sc * (C.k || 1); }
        g.fillText(f0.dropChar, fr.x - 1, fr.y + 24 - 0.5);
        g.shadowBlur = 0;
      }
      void spec;
    }
    // what lies on the page: blots, pictures, the rule above a footnote
    function decor(g, L0, spec) {
      const o = spec.o || {}, col = ink();
      (o.blots || []).forEach((b, i) => blot(g, b[0], b[1], b[2], spec.id + i));
      if (o.fig) { const e = L0.flows[0].excl[L0.flows[0].excl.length - 1]; figure(g, o.fig[4] || 'ferry', e[0] + 3, e[1] + 3, e[2] - e[0] - 6, e[3] - e[1] - 6); }
      if (spec.note) { const fr = L0.flows[1].frames[0]; g.strokeStyle = K.alpha(col, 0.7); g.lineWidth = 0.6; g.beginPath(); g.moveTo(fr.x, fr.y - 17); g.lineTo(fr.x + 70, fr.y - 17); g.stroke(); }
    }
    function blot(g, x, y, r, seed) {
      const R = K.rng('blot:' + seed), n = 14, pts = [];
      for (let i = 0; i < n; i++) pts.push(r * (0.78 + R() * 0.38));
      g.fillStyle = P.paper ? '#0e0b08' : '#1b130c';
      g.beginPath();
      for (let i = 0; i <= n; i++) { const a = (i % n) / n * Math.PI * 2, q = pts[i % n], b = ((i + 0.5) % n) / n * Math.PI * 2, q2 = (q + pts[(i + 1) % n]) / 2 * 1.04; if (!i) g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); else g.quadraticCurveTo(x + Math.cos(b - Math.PI / n) * q2 * 1.06, y + Math.sin(b - Math.PI / n) * q2 * 1.06, x + Math.cos(a) * q, y + Math.sin(a) * q); }
      g.fill();
      for (let i = 0; i < 6; i++) { const a = R() * 7, d = r * (1.15 + R() * 0.6); g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.06 + R() * 0.12), 0, 7); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.ellipse(x - r * 0.3, y - r * 0.35, r * 0.28, r * 0.14, -0.6, 0, 7); g.fill();
    }
    // engravings, drawn with lines: the ferry, the bridge, a heron, a lamp
    function figure(g, kind, x, y, w, h) {
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      g.strokeStyle = K.alpha(ink(), 0.85); g.lineWidth = 0.55; g.lineCap = 'round';
      g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      if (kind === 'ferry') ferry(g, x, y + h * 0.15, w, h * 0.8, 1);
      else if (kind === 'bridge') bridge(g, x, y, w, h);
      else if (kind === 'heron') heron(g, x, y, w, h);
      else if (kind === 'grid') grid(g, x, y, w, h);
      else lamp(g, x, y, w, h);
      g.restore();
    }
    function water(g, x, y, w, h, n) { for (let i = 0; i < n; i++) { const yy = y + (i + 0.5) * h / n; g.beginPath(); for (let xx = x + 2; xx < x + w - 2; xx += 3) { const j = (Math.sin(xx * 0.31 + i * 1.7) + Math.sin(xx * 0.13 + i)) * 0.6; if (xx === x + 2) g.moveTo(xx, yy + j); else g.lineTo(xx, yy + j); } g.globalAlpha = 0.35 + 0.5 * (i / n); g.stroke(); } g.globalAlpha = 1; }
    function ferry(g, x, y, w, h, k) {
      const c = K.alpha(ink(), 0.85); g.strokeStyle = c; g.lineWidth = 0.55 * k;
      g.beginPath(); g.moveTo(x, y + h * 0.12); g.lineTo(x + w, y + h * 0.08); g.stroke();         // the cable
      const bx = x + w * 0.25, by = y + h * 0.55, bw = w * 0.5;
      g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + bw, by); g.lineTo(bx + bw - 5, by + h * 0.12); g.lineTo(bx + 5, by + h * 0.12); g.closePath(); g.stroke();
      for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(bx + 6 + i * (bw - 12) / 8, by + 1); g.lineTo(bx + 4 + i * (bw - 12) / 8, by + h * 0.11); g.stroke(); }
      g.strokeRect(bx + bw * 0.62, by - h * 0.2, bw * 0.22, h * 0.2);                                // the wheelhouse
      g.beginPath(); g.moveTo(bx + bw * 0.73, by - h * 0.2); g.lineTo(bx + bw * 0.73, y + h * 0.105); g.moveTo(bx + bw * 0.2, by); g.lineTo(bx + bw * 0.2, y + h * 0.115); g.stroke();
      g.beginPath(); g.arc(bx + bw * 0.3, by - h * 0.06, h * 0.06, 0, 7); g.stroke();                 // a passenger
      water(g, x, by + h * 0.13, w, h * 0.3, 5);
      g.beginPath(); g.moveTo(x + w * 0.04, y + h * 0.4); g.lineTo(x + w * 0.04, y + h * 0.75); g.moveTo(x + w * 0.96, y + h * 0.36); g.lineTo(x + w * 0.96, y + h * 0.75); g.stroke();
    }
    function bridge(g, x, y, w, h) {
      const base = y + h * 0.62;
      g.beginPath(); g.moveTo(x, base); g.lineTo(x + w, base); g.stroke();
      for (let i = 0; i < 3; i++) { const cx = x + w * (0.2 + i * 0.3); g.beginPath(); g.moveTo(cx - w * 0.13, base); g.quadraticCurveTo(cx, base - h * 0.42, cx + w * 0.13, base); g.stroke(); g.beginPath(); g.moveTo(cx - 2, base); g.lineTo(cx - 2, y + h * 0.95); g.moveTo(cx + 2, base); g.lineTo(cx + 2, y + h * 0.95); g.stroke(); }
      for (let i = 0; i < 24; i++) { const xx = x + 4 + i * (w - 8) / 23; g.beginPath(); g.moveTo(xx, base); g.lineTo(xx, base - h * 0.08); g.stroke(); }
      water(g, x, base + 6, w, h * 0.3, 5);
    }
    function heron(g, x, y, w, h) {
      const cx = x + w * 0.5, by = y + h * 0.5;
      g.beginPath(); g.ellipse(cx, by, w * 0.16, h * 0.1, -0.3, 0, 7); g.stroke();
      g.beginPath(); g.moveTo(cx + w * 0.12, by - h * 0.05); g.quadraticCurveTo(cx + w * 0.22, by - h * 0.3, cx + w * 0.12, by - h * 0.36); g.lineTo(cx + w * 0.3, by - h * 0.34); g.stroke();
      g.beginPath(); g.moveTo(cx, by + h * 0.09); g.lineTo(cx - 2, by + h * 0.38); g.moveTo(cx + 4, by + h * 0.08); g.lineTo(cx + 6, by + h * 0.38); g.stroke();
      for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(x + w * (0.05 + i * 0.03), y + h * 0.98); g.quadraticCurveTo(x + w * (0.08 + i * 0.03), y + h * (0.6 - i * 0.03), x + w * (0.1 + i * 0.035), y + h * (0.45 - i * 0.02)); g.stroke(); }
      water(g, x, y + h * 0.82, w, h * 0.16, 3);
    }
    // the Courier's crossword, half filled in
    function grid(g, x, y, w, h) {
      const n = 7, c = Math.min((w - 8) / n, (h - 8) / n), x0 = x + (w - c * n) / 2, y0 = y + (h - c * n) / 2;
      const black = ['..#....', '.#.#.#.', '...#...', '#.#.#.#', '...#...', '.#.#.#.', '....#..'], fill = { 0: 'CROSSES', 2: 'ANY', 4: 'HOM' };
      for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) {
        const bx = x0 + q * c, by = y0 + r * c;
        if (black[r][q] === '#') { g.fillStyle = K.alpha(ink(), 0.85); g.fillRect(bx, by, c, c); continue; }
        g.strokeRect(bx, by, c, c);
        const word = fill[r];
        if (word && word[q] && black[r][q] !== '#') { g.fillStyle = K.alpha(ink(), 0.75); g.font = (c * 0.62) + 'px ' + SERIF; g.textAlign = 'center'; g.fillText(word[q], bx + c / 2, by + c * 0.78); g.textAlign = 'left'; }
      }
      [[0, 0, '1'], [0, 3, '3'], [2, 4, '5'], [4, 0, '7']].forEach(([r, q, t]) => { g.fillStyle = K.alpha(ink(), 0.8); g.font = (c * 0.3) + 'px ' + SERIF; g.fillText(t, x0 + q * c + 1, y0 + r * c + c * 0.32); });
    }
    function lamp(g, x, y, w, h) {
      const cx = x + w / 2;
      g.beginPath(); g.moveTo(cx, y + 4); g.lineTo(cx, y + h * 0.2); g.stroke();
      g.beginPath(); g.moveTo(cx - w * 0.16, y + h * 0.3); g.lineTo(cx + w * 0.16, y + h * 0.3); g.lineTo(cx + w * 0.12, y + h * 0.75); g.lineTo(cx - w * 0.12, y + h * 0.75); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(cx - w * 0.2, y + h * 0.3); g.lineTo(cx, y + h * 0.18); g.lineTo(cx + w * 0.2, y + h * 0.3); g.stroke();
      g.beginPath(); g.ellipse(cx, y + h * 0.55, w * 0.03, h * 0.1, 0, 0, 7); g.stroke();
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * w * 0.25, y + h * 0.52 + Math.sin(a) * h * 0.25); g.lineTo(cx + Math.cos(a) * w * 0.36, y + h * 0.52 + Math.sin(a) * h * 0.33); g.stroke(); }
    }
    function margin(g, text) {
      g.save(); g.fillStyle = P.paper ? '#1f3a8a' : '#2c3f7a'; g.font = 'italic 11.5px ' + SERIF;
      g.translate(PG.x + 4, PH - 46); g.rotate(-0.018);
      const out = [], words2 = text.split(' ');
      let line = '';
      words2.forEach(w => { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > PG.w - 20) { out.push(line); line = w; } else line = t; });
      out.push(line);
      out.slice(-3).forEach((l, i, a) => g.fillText(l, 0, (i - a.length + 1) * 13));
      g.restore();
    }
    // the passages, the goal, the hint
    function overlays(g) {
      const here = Wd.spots.get(S.at[sel]), show = P.pass || flashReach > 0;
      if (here && show && !tw && !walker) {
        const R = reach(Wd, here.seg), a = P.pass ? 1 : Math.min(1, flashReach);
        g.fillStyle = 'rgba(46,120,140,' + (0.16 * a) + ')';
        R.forEach(id => { const s = Wd.segs[id], F2 = Wd.flows[s.fl], rows = F2.rows.filter(r => r.fr === s.fr), below = rows[s.lane], y = below ? u(below.y) - F2.s * 0.46 : u(s.yB) - 2; K.rr(g, u(s.x0) - 3, y - 7.5, u(s.x1 - s.x0) + 6, 7, 3.5); g.fill(); });
        g.strokeStyle = 'rgba(30,100,120,' + (0.6 * a) + ')'; g.lineWidth = 0.7;
        R.forEach(id => Wd.adj[id].forEach(e => {
          if (e[1] > 1) return;
          const A = Wd.segs[id], B = Wd.segs[e[0]];
          if (B.lane !== A.lane + 1 || B.fr !== A.fr) return;
          const x = u(e[3]), y = u(e[4]);
          g.beginPath(); g.moveTo(x - 1.2, y - 7); g.lineTo(x, y - 5); g.lineTo(x + 1.2, y - 7); g.moveTo(x - 1.2, y + 1); g.lineTo(x, y + 3); g.lineTo(x + 1.2, y + 1); g.stroke();
          if (e[1] === 1) { g.beginPath(); g.arc(x, y - 2, 2.2, 0, 7); g.stroke(); }
        }));
      }
      // the goal: the full stop, or the page number
      const pulse = K.still() ? 0.6 : 0.55 + 0.25 * Math.sin(performance.now() / 380);
      lev.goal.forEach((gl, c) => {
        if (S.home[c]) return;
        let x, y;
        if (gl[1] === 'foot') { x = lv.spread && gl[0] ? PW + PW / 2 : PW / 2; y = PH - 24; }
        else { const it = Wd.flows[gl[0]].items.filter(q => q.w === gl[1]).pop(); if (!it) return; const last = it.g[it.g.length - 1]; x = u((last[0] + last[1]) / 2); y = u(it.y) - 1.5; }
        g.strokeStyle = 'rgba(150,43,28,' + pulse + ')'; g.lineWidth = 0.8;
        g.beginPath(); g.arc(x, y, gl[1] === 'foot' ? 9 : 4.2, 0, 7); g.stroke();
        if (S.at.length > 1) { g.fillStyle = 'rgba(150,43,28,.8)'; g.font = '7px ' + SERIF; g.fillText(c ? '2' : '1', x + 5, y - 4); }
      });
      if (hintAct && hintAct[0] === 'go') { const p = spotPos(Wd, hintAct[2]); if (p) { g.strokeStyle = 'rgba(46,120,140,' + (0.5 + 0.3 * Math.sin(performance.now() / 200)) + ')'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(p.x, p.y - 4, 7, 6, 0, 0, 7); g.stroke(); } }
    }
    function eraser(g) {
      let x = u(S.er[0]), y = u(S.er[1]), wig = 0;
      if (erAnim) { const k = ease(Math.min(1, erAnim.t)); if (erAnim.lunge) { const p = pose[0], d = Math.sin(Math.PI * k) * 0.35; x += (p.x - x) * d; y += (p.y - 6 - y) * d; } else { x = u(erAnim.from[0]) + (x - u(erAnim.from[0])) * k; y = u(erAnim.from[1]) + (y - u(erAnim.from[1])) * k; } wig = Math.sin(erAnim.t * 40) * 0.12; }
      g.save(); g.translate(x, y); g.rotate(-0.22 + wig);
      g.fillStyle = 'rgba(60,30,20,.18)'; K.rr(g, -15, -5, 32, 14, 3); g.fill();
      const lg = g.createLinearGradient(0, -8, 0, 7); lg.addColorStop(0, '#f2a5a0'); lg.addColorStop(1, '#d9837f');
      g.fillStyle = lg; K.rr(g, -16, -8, 32, 14, 3.5); g.fill();
      g.fillStyle = '#c9706c'; g.beginPath(); g.moveTo(-16, 2); g.lineTo(16, 2); g.lineTo(16, 6 - 1); g.quadraticCurveTo(16, 6, 13, 6); g.lineTo(-13, 6); g.quadraticCurveTo(-16, 6, -16, 3); g.fill();
      g.fillStyle = 'rgba(255,255,255,.35)'; K.rr(g, -13, -6.5, 22, 2, 1); g.fill();
      g.fillStyle = 'rgba(120,50,45,.55)'; g.font = 'italic 4.5px ' + SERIF; g.fillText('PINK', -6, 0.5);
      g.fillStyle = 'rgba(200,120,115,.8)'; [[-19, 7], [18, 5], [-10, 9], [8, 9.5]].forEach(q => { g.beginPath(); g.arc(q[0], q[1], 0.9, 0, 7); g.fill(); });
      g.restore();
    }
    // the creature: a drop of ink with a nib-flick on top, two eyes and quick little legs
    function creature(g, c) {
      const p = pose[c];
      if (!p) return;
      const two = S.at.length > 1, mine = c === sel, t = performance.now() / 1000, walk = p.mood === 'walk', H = 9.5, Wb = 7.4, Z = 1.32;
      let sq = p.sq || 1, lift = 0, tilt = 0;
      if (walk) { lift = Math.abs(Math.sin(p.ph)) * 0.9; tilt = Math.sin(p.ph) * 0.06; }
      if (p.mood === 'hop') lift = Math.sin(Math.min(1, p.t / 0.35) * Math.PI) * 5;
      if (p.mood === 'cheer') lift = Math.abs(Math.sin(p.t * 9)) * 4 * Math.max(0, 1 - p.t / 1.4);
      if (p.mood === 'ride') tilt = 0.15 * p.dir;
      if (p.mood === 'no') tilt = Math.sin(p.t * 30) * 0.18 * (1 - p.t / 0.6);
      if (crush && crush.c === c) sq = 1 + Math.sin(Math.min(1, crush.t / 0.5) * Math.PI) * 0.7;
      const sx = sq, sy = 1 / Math.sqrt(sq) * (crush && crush.c === c ? 1 / sq : 1);
      g.save(); g.translate(p.x, p.y - lift); g.scale(Z, Z); g.globalAlpha = p.fade == null ? 1 : p.fade;
      if (two && !mine) g.globalAlpha *= 0.85;
      // the legs
      g.strokeStyle = ink(); g.lineWidth = 0.75; g.lineCap = 'round';
      const lp = walk ? Math.sin(p.ph) * 1.8 : 0;
      g.beginPath(); g.moveTo(-1.4, -1.6); g.lineTo(-1.6 + lp, 0); g.moveTo(1.4, -1.6); g.lineTo(1.6 - lp, 0); g.stroke();
      g.scale(sx, sy); g.rotate(tilt);
      // the body
      g.fillStyle = ink();
      g.beginPath();
      if (two && c === 1) { g.ellipse(0, -H * 0.42, Wb * 0.5, H * 0.38, 0, 0, 7); }
      else { g.moveTo(0, -H - 0.4); g.bezierCurveTo(Wb * 0.18, -H * 0.82, Wb * 0.56, -H * 0.55, Wb * 0.52, -H * 0.3); g.bezierCurveTo(Wb * 0.48, -H * 0.04, Wb * 0.2, -H * 0.02 + 0.2, 0, -1.2); g.bezierCurveTo(-Wb * 0.2, -H * 0.02 + 0.2, -Wb * 0.48, -H * 0.04, -Wb * 0.52, -H * 0.3); g.bezierCurveTo(-Wb * 0.56, -H * 0.55, -Wb * 0.18, -H * 0.82, 0, -H - 0.4); }
      g.fill();
      if (!(two && c === 1)) { g.strokeStyle = ink(); g.lineWidth = 0.6; g.beginPath(); g.moveTo(0, -H - 0.2); g.quadraticCurveTo(1.6 * p.dir, -H - 2.2, 2.6 * p.dir, -H - 1.6 + Math.sin(t * 3 + c) * 0.3); g.stroke(); }
      else { g.strokeStyle = ink(); g.lineWidth = 0.6; g.beginPath(); for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI * 2.4; g.lineTo(Math.cos(a) * (2 + i * 0.12) + 1.5, -H * 0.86 - Math.sin(a) * 1.4 - i * 0.12); } g.stroke(); }
      // a shine
      g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.ellipse(-Wb * 0.2, -H * 0.52, 0.8, 1.5, 0.3, 0, 7); g.fill();
      // eyes: they look where it goes, look around, blink
      let look = p.mood === 'walk' || p.mood === 'climb' ? p.dir * 0.6 : p.mood === 'look' ? Math.sin(p.t * 4) * 0.8 : p.mood === 'ride' ? p.dir * 0.3 : 0;
      const blink = p.mood === 'blink' || (p.mood === 'idle' && (t + c) % 4.3 < 0.12), up = p.mood === 'cheer' || p.mood === 'home' ? -0.5 : 0;
      [-1, 1].forEach(e => {
        const ex = e * 1.5 + look * 0.5, ey = -H * 0.44 + up;
        g.fillStyle = '#fbf4e3';
        if (blink || p.mood === 'climb' && sq < 0.7) { g.fillRect(ex - 1, ey, 2, 0.4); return; }
        g.beginPath(); g.ellipse(ex, ey, 1.15, 1.35, 0, 0, 7); g.fill();
        g.fillStyle = ink(); g.beginPath(); g.arc(ex + look * 0.45, ey + 0.15 + up * 0.4, 0.6, 0, 7); g.fill();
      });
      if (p.mood === 'cheer' || p.mood === 'home') { g.strokeStyle = '#fbf4e3'; g.lineWidth = 0.4; g.beginPath(); g.arc(0, -H * 0.27, 1, 0.2, Math.PI - 0.2); g.stroke(); }
      g.restore();
      if (two && mine && !S.home[c]) { const hy = p.y - H * Z - 6; g.fillStyle = 'rgba(150,43,28,.8)'; g.beginPath(); g.moveTo(p.x - 2.2, hy - 2.4); g.lineTo(p.x + 2.2, hy - 2.4); g.lineTo(p.x, hy); g.closePath(); g.fill(); }
    }

    // ---------------- the finger
    F.off(K.drag(C.el, {
      down(p) { return true; },
      up(p) { if (!p.moved || Math.hypot(p.dx, p.dy) < 10) tapAt(p.x, p.y); }
    }));

    F.peek = () => ({ cur, id: PAGES && cur >= 0 ? PAGES[cur].id : null, S, won, sel, lev, busy: !!(walker || tw || crush || turn),
      spot: k => { const p = spotPos(Wd, k); if (!p) return null; const r = C.el.getBoundingClientRect(); let x = p.x, y = p.y - 4; if (flipX()) { x = PW - x; y = PH - y; } return [r.left + view.ox + x * view.sc, r.top + view.oy + y * view.sc]; },
      word: (fl, w) => { const it = Wd.flows[fl].items.find(q => q.w === w); if (!it) return null; const r = C.el.getBoundingClientRect(); let x = u((it.x0 + it.x1) / 2), y = u(it.y) - it.s * 0.3; if (flipX()) { x = PW - x; y = PH - y; } return [r.left + view.ox + x * view.sc, r.top + view.oy + y * view.sc]; },
      lever: () => (levers().includes(P.lever) ? P.lever : levers()[0]),
      sol: () => solve(lv, lev, { L: S.L, V: S.V, at: S.at, home: S.home, er: S.er }).acts, D: D.state });

    // ---------------- the book, then the page where it was left
    const st = F.q('.ck-stage');
    st.insertAdjacentHTML('beforeend', '<div class="bl-wait">…</div>');
    loadAll().then(() => {
      if (!F.open) return;
      const w = F.q('.bl-wait'); if (w) w.remove();
      const was = P.game, i = was ? PAGES.findIndex(p => p.id === was.id) : -1;
      if (startAt != null) setUp(startAt);
      else if (i >= 0 && i <= D.state.at) setUp(i, was);
      else setUp(Math.min(D.state.at, PAGES.length - 1));
      const ch = BOOK.chapters[PAGES[cur].ch];
      if (cur > 0 && PAGES[cur].first && ch.open && !D.state.notes['j' + PAGES[cur].ch]) { D.state.notes['j' + PAGES[cur].ch] = 1; D.save(); story(ch.open, 'Chapter ' + (PAGES[cur].ch + 1) + ' · ' + ch.title); }
      amb(true);
    }, () => { const w = F.q('.bl-wait'); if (w) w.textContent = 'The book could not be opened.'; });
  }

  Cade.registerWidget({
    name: 'Between the Lines',
    description: 'Walk a little ink creature through the gaps of a paragraph; resize the type to reflow the words and open the way — 84 pages, a whole novel',
    icon: '🐜',
    tags: 'game,puzzle,words,typography,book,story,reflow,font size,ink,levels,novel,relax',
    open
  });
})();
