/* Last Edition — the night desk of a small city paper. Every story runs long: strike phrases until it fits the column,
 * pick a headline, send it to the press, and read the next morning which cuts misled the readers.
 * A story is text with marked pieces {id|…} (nested), each a fact (news), color (charm) or qualifier; rules say which
 * cut, with which claim left standing, misleads, and what the correction says. Overset type is cut from the bottom.
 * The season (45 stories, lastedition-stories.js) keeps an archive: what was printed decides the last edition.
 * Rules, solver and season need no page: node txt/widgets/lastedition/lastedition.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // Type: widths of a book face in ems, so that every device counts the same lines
  // =========================================================================
  const WIDTH = { ' ': 0.25, i: 0.28, l: 0.28, j: 0.27, f: 0.32, t: 0.34, r: 0.4, s: 0.42, z: 0.44, c: 0.45, e: 0.48, y: 0.49, v: 0.5, x: 0.5, a: 0.5, g: 0.5, k: 0.52, o: 0.53, q: 0.54, b: 0.55, d: 0.55, p: 0.55, u: 0.56, h: 0.57, n: 0.57, w: 0.74, m: 0.85,
    I: 0.38, J: 0.45, M: 0.86, W: 0.95, '.': 0.26, ',': 0.26, ';': 0.28, ':': 0.28, '!': 0.3, '?': 0.42, "'": 0.22, '’': 0.22, '‘': 0.22, '"': 0.4, '“': 0.4, '”': 0.4, '-': 0.34, '—': 0.9, '–': 0.55, '(': 0.34, ')': 0.34, '$': 0.6, '%': 0.8, '/': 0.4, '&': 0.72 };
  const cw = ch => (WIDTH[ch] != null ? WIDTH[ch] : ch >= 'A' && ch <= 'Z' ? 0.68 : ch >= '0' && ch <= '9' ? 0.58 : 0.5);
  const wordWidth = w => { let s = 0; for (let i = 0; i < w.length; i++) s += cw(w[i]); return s; };
  const MEASURE = 18.6, INDENT = 1.2, SPACE = 0.25, HEAD_MEASURE = 11.4, HEAD_LINES = 2, SECOND_HEAD = 3;
  // → line number of each word (the first line has an indent)
  function wrap(widths, measure, indent) {
    const at = []; let line = 0, x = indent || 0, fresh = true;
    for (let k = 0; k < widths.length; k++) {
      const w = widths[k];
      if (!fresh && x + SPACE + w > measure) { line++; x = w; } else x += (fresh ? 0 : SPACE) + w;
      fresh = false; at.push(line);
    }
    return at;
  }
  const headLines = t => { const w = t.split(/\s+/).filter(Boolean).map(wordWidth), at = wrap(w, HEAD_MEASURE, 0); return at.length ? at[at.length - 1] + 1 : 0; };
  const headFits = t => headLines(t) <= HEAD_LINES;

  // =========================================================================
  // A story, made ready for a night: pieces, paragraphs, choices, rules
  // =========================================================================
  // "{id|text {inner|more}}" → [string | { id, kids, alt }]; "{id|appeared to show~shows}": a cut leaves "shows"
  function parseText(src) {
    let i = 0;
    const list = inner => {
      const out = []; let s = '';
      while (i < src.length) {
        const ch = src[i];
        if (ch === '{') {
          const m = /^\{([a-z][a-z0-9]*)\|/.exec(src.slice(i, i + 24));
          if (m) { if (s) out.push(s); s = ''; i += m[0].length; const kids = list(true); out.push({ id: m[1], kids: kids.list, alt: kids.alt }); continue; }
        }
        if (inner && ch === '~') { if (s) out.push(s); const e = src.indexOf('}', i); const alt = src.slice(i + 1, e); i = e + 1; return { list: out, alt }; }
        if (ch === '}' && inner) { i++; if (s) out.push(s); return { list: out, alt: null }; }
        s += ch; i++;
      }
      if (s) out.push(s);
      return inner ? { list: out, alt: null } : out;
    };
    return list(false);
  }
  // "a f2, b q, c c1*chest" → { a: { kind: 'f', v: 2 }, … }
  function parseAttrs(s) {
    const o = {};
    String(s || '').split(',').map(x => x.trim()).filter(Boolean).forEach(t => {
      const m = /^([a-z][a-z0-9]*)\s+([fcq])(\d*)(?:\*([a-z0-9]+))?$/.exec(t);
      if (!m) throw new Error('bad piece attribute: ' + t);
      o[m[1]] = { kind: m[2], v: m[2] === 'q' ? 0 : +(m[3] || 1), clue: m[4] || '' };
    });
    return o;
  }
  const GROUPS = ['h', 'b', 'cap', 'o'];
  const groupName = { h: 'Headline', b: 'Second headline', cap: 'Caption', o: 'Order' };

  // ctx: { clues: { name: true } in the archive, called: the source has called }
  function build(story, ctx) {
    ctx = ctx || {};
    let text = String(story.text);
    const vary = story.vary || {};
    text = text.replace(/@([a-z0-9]+)@/g, (m, k) => (vary[k] ? vary[k][ctx.clues && ctx.clues[k] ? 0 : 1] : m));
    let paras = text.split('\n').map(x => x.trim()).filter(Boolean);
    let attrs = story.p || '', rules = (story.r || []).slice();
    const called = !!(story.call && ctx.called);
    if (called) {
      const c = story.call, add = String(c.add).split('\n').map(x => x.trim()).filter(Boolean);
      paras.splice(c.after + 1, 0, ...add.map(x => x));
      attrs += ', ' + (c.p || ''); rules = rules.concat(c.r || []);
    }
    const info = parseAttrs(attrs), pieces = {}, order = [], P = [];
    let second = -1;
    paras.forEach((src, pi) => {
      if (src === '##') { second = P.length; return; }
      const nodes = parseText(src), atoms = [], ids = [];
      const walk = (list, path, parent) => list.forEach(n => {
        if (typeof n === 'string') { atoms.push({ t: n, path }); return; }
        if (pieces[n.id]) throw new Error(story.id + ': piece twice: ' + n.id);
        const a = info[n.id];
        if (!a) throw new Error(story.id + ': no attributes for ' + n.id);
        const pc = { id: n.id, kind: a.kind, v: a.v, clue: a.clue, para: P.length, parent, kids: [], depth: path.length, added: called && pi > story.call.after && pi <= story.call.after + String(story.call.add).split('\n').filter(x => x.trim()).length };
        pieces[n.id] = pc; order.push(n.id); ids.push(n.id);
        if (parent) pieces[parent].kids.push(n.id);
        walk(n.kids, path.concat(n.id), n.id);
        if (n.alt != null) atoms.push({ t: n.alt, path, alt: n.id });
        pc.text = flat(n.kids); pc.alt = n.alt;
      });
      walk(nodes, [], null);
      P.push({ nodes, atoms, ids, second: false, src });
    });
    if (second >= 0) P.forEach((p, i) => { p.second = i >= second; });
    Object.keys(info).forEach(id => { if (!pieces[id]) throw new Error(story.id + ': attributes for a piece not in the text: ' + id); });
    // the value a cut costs: the piece and everything in it
    const sub = id => { const p = pieces[id]; let n = p.kind === 'f' ? p.v : 0, c = p.kind === 'c' ? p.v : 0; p.kids.forEach(k => { const s = sub(k); n += s.n; c += s.c; }); p.n = n; p.c = c; return { n, c }; };
    order.forEach(id => { if (!pieces[id].parent) sub(id); });
    const groups = {};
    GROUPS.forEach(g => { if (story[g] && story[g].length) groups[g] = story[g].map((o, i) => (g === 'o' ? { id: g + '.' + i, label: o[0], seq: o[1].split('').map(c => parseInt(c, 36)) } : { id: g + '.' + i, t: o, fits: g === 'cap' ? true : headFits(o) })); });
    const R = rules.map((r, i) => ({ i, cut: (r[0] || '').split(/\s+/).filter(Boolean), keep: (r[1] || '').split(/\s+/).filter(Boolean), fix: r[2], slip: r[3] || '' }));
    const total = { n: 0, c: 0 }; order.forEach(id => { const p = pieces[id]; if (p.kind === 'f') total.n += p.v; if (p.kind === 'c') total.c += p.v; });
    const M = { story, id: story.id, paras: P, pieces, order, groups, rules: R, total, second: second >= 0, called, memo: {} };
    M.room = fullLines(M) - (story.over || 0);
    return M;
  }
  const flat = nodes => nodes.map(n => (typeof n === 'string' ? n : flat(n.kids))).join('');

  // is a piece gone (it or what holds it is cut)?
  const goneIn = (M, cut) => id => { for (let p = M.pieces[id]; p; p = p.parent ? M.pieces[p.parent] : null) if (cut.has(p.id)) return true; return false; };
  // the words of a paragraph with these cuts: [{ w, width, ids: pieces it belongs to, bare: has text outside any piece }]
  function words(M, pi, gone) {
    const out = []; let cur = null;
    const end = () => { if (cur && cur.w) { cur.width = wordWidth(cur.w); out.push(cur); } cur = null; };
    M.paras[pi].atoms.forEach(a => {
      if (a.path.some(gone) || (a.alt && !gone(a.alt))) return;
      for (let i = 0; i < a.t.length; i++) {
        const ch = a.t[i];
        if (ch === ' ') { end(); continue; }
        if (!cur) cur = { w: '', ids: {}, bare: false };
        cur.w += ch; if (a.path.length) a.path.forEach(id => { cur.ids[id] = 1; }); else cur.bare = true;
      }
    });
    end();
    return out;
  }
  // lines of one paragraph, remembered by which of its pieces are gone
  function paraLines(M, pi, gone) {
    const p = M.paras[pi]; let key = pi + ':';
    for (const id of p.ids) key += gone(id) ? '1' : '0';
    if (M.memo[key] != null) return M.memo[key];
    const w = words(M, pi, gone), at = wrap(w.map(x => x.width), MEASURE, INDENT);
    return (M.memo[key] = w.length ? at[at.length - 1] + 1 : 0);
  }
  function lineCount(M, gone) { let n = M.second ? SECOND_HEAD : 0; for (let i = 0; i < M.paras.length; i++) n += paraLines(M, i, gone); return n; }
  const fullLines = M => lineCount(M, () => false);

  // the order paragraphs are set in
  const seqOf = (M, ch) => (M.groups.o && ch && ch.o != null && M.groups.o[ch.o] ? M.groups.o[ch.o].seq : M.paras.map((p, i) => i));

  // Everything about a state { cut: Set | list, ch: { h: 0, cap: 1 … } }: lines, what the press loses, rules that fire, score
  function judge(M, state) {
    const cut = state.cut instanceof Set ? state.cut : new Set(state.cut || []), ch = state.ch || {}, gone = goneIn(M, cut);
    const seq = seqOf(M, ch), lines = lineCount(M, gone), over = lines - M.room;
    // overset at the press: the composing room cuts from the bottom
    const lost = new Set(); let mid = false;
    if (over > 0) {
      let line = M.second ? SECOND_HEAD : 0;
      seq.forEach(pi => {
        const w = words(M, pi, gone), at = wrap(w.map(x => x.width), MEASURE, INDENT);
        w.forEach((x, k) => { if (line + at[k] >= M.room) { Object.keys(x.ids).forEach(id => lost.add(id)); if (x.bare) mid = true; } });
        if (w.length) line += at[at.length - 1] + 1;
      });
    }
    const all = new Set([...cut, ...lost]), out = goneIn(M, all);
    const has = id => (id.indexOf('.') > 0 ? ch[id.split('.')[0]] === +id.split('.')[1] : M.pieces[id] ? !out(id) : false);
    const fired = M.rules.filter(r => r.cut.every(id => (M.pieces[id] ? out(id) : !has(id))) && (!r.keep.length || r.keep.some(has))).map(r => r.i);
    let news = 0, charm = 0; const clues = [];
    M.order.forEach(id => { if (out(id)) return; const p = M.pieces[id]; if (p.kind === 'f') news += p.v; if (p.kind === 'c') charm += p.v; if (p.clue) clues.push(p.clue); });
    const missing = Object.keys(M.groups).filter(g => g !== 'o' && (ch[g] == null || !M.groups[g][ch[g]]));
    const long = Object.keys(M.groups).filter(g => g !== 'o' && ch[g] != null && M.groups[g][ch[g]] && !M.groups[g][ch[g]].fits);
    return { lines, room: M.room, over, fits: over <= 0, lost: [...lost], mid, fired, news, charm, clues, missing, long, honest: !fired.length && !mid, obj: news * 10 + charm };
  }

  // The best honest state that fits (most news, then most color) → { cut: [ids], ch, news, charm, obj } | null
  function solve(M, cap) {
    if (!cap && M.best !== undefined) return M.best;
    const r = solveNow(M, cap); if (!cap) M.best = r; return r;
  }
  function solveNow(M, cap) {
    const ids = M.order, n = ids.length, best = { obj: -1, cut: null, ch: null };
    let left = cap || 4e6;
    const totalObj = M.total.n * 10 + M.total.c;
    choiceSets(M).forEach(ch => {
      const cut = new Set(), decided = {};
      let lost = 0;
      const gone = goneIn(M, cut);
      const go = i => {
        if (left-- <= 0) return;
        if (totalObj - lost <= best.obj) return;
        // the fewest lines still possible: cut everything not decided
        const cutAll = id => { for (let p = M.pieces[id]; p; p = p.parent ? M.pieces[p.parent] : null) if (cut.has(p.id) || !decided[p.id]) return true; return false; };
        if (lineCount(M, cutAll) > M.room) return;
        if (i === n) {
          const j = judge(M, { cut, ch });
          if (j.fits && j.honest && j.obj > best.obj) { best.obj = j.obj; best.cut = [...cut]; best.ch = Object.assign({}, ch); best.news = j.news; best.charm = j.charm; }
          return;
        }
        const id = ids[i], p = M.pieces[id];
        if (p.parent && gone(p.parent)) { decided[id] = 'gone'; go(i + 1); delete decided[id]; return; }
        decided[id] = 'keep'; go(i + 1);
        decided[id] = 'cut'; cut.add(id); lost += p.n * 10 + p.c; go(i + 1); cut.delete(id); lost -= p.n * 10 + p.c;
        delete decided[id];
      };
      go(0);
    });
    return best.cut ? { cut: best.cut, ch: best.ch, news: best.news, charm: best.charm, obj: best.obj } : null;
  }
  // every honest combination of headline, caption and order (none that misleads by itself, no headline too long)
  function choiceSets(M) {
    let sets = [{}];
    Object.keys(M.groups).forEach(g => {
      const ok = M.groups[g].map((o, i) => i).filter(i => (g === 'o' || M.groups[g][i].fits) && !M.rules.some(r => !r.cut.length && r.keep.length === 1 && r.keep[0] === g + '.' + i));
      // a headline or caption that no rule ties to a cut cannot change the body's answer: one is enough
      const tied = g === 'o' || M.rules.some(r => r.cut.length && r.keep.concat(r.cut).some(k => k.indexOf(g + '.') === 0));
      const use = tied ? ok : ok.slice(0, 1);
      const next = []; sets.forEach(s => use.forEach(i => next.push(Object.assign({}, s, { [g]: i })))); sets = next;
    });
    return sets;
  }
  // What a hurried editor does: cut whatever costs least per letter until it fits
  function greedy(M) {
    const cut = new Set(), ch = {};
    Object.keys(M.groups).forEach(g => { const i = M.groups[g].findIndex(o => g === 'o' || o.fits); ch[g] = i < 0 ? 0 : i; });
    for (let guard = 0; guard < 200; guard++) {
      const gone = goneIn(M, cut);
      if (lineCount(M, gone) <= M.room) break;
      let pick = null, low = 1e9, len = 0;
      M.order.forEach(id => {
        if (gone(id)) return;
        const p = M.pieces[id], l = p.text.length, cost = (p.n * 10 + p.c) / Math.max(1, l);
        if (cost < low - 1e-9 || (Math.abs(cost - low) < 1e-9 && l > len)) { pick = id; low = cost; len = l; }
      });
      if (!pick) break;
      cut.add(pick);
    }
    return { cut: [...cut], ch, judged: judge(M, { cut, ch }) };
  }

  // The text as it stands, paragraph by paragraph (for the archive, the morning paper, the tests)
  function printed(M, state, withLost) {
    const cut = state.cut instanceof Set ? state.cut : new Set(state.cut || []);
    const j = withLost === false ? null : judge(M, state);
    const all = new Set([...cut, ...(j ? j.lost : [])]), gone = goneIn(M, all);
    const keep = j && j.over > 0 ? cutAtRoom(M, state, j) : null;
    return seqOf(M, state.ch).map(pi => {
      if (keep) return { second: M.paras[pi].second, t: keep[pi] || '' };
      return { second: M.paras[pi].second, t: M.paras[pi].atoms.filter(a => !a.path.some(gone) && (!a.alt || gone(a.alt))).map(a => a.t).join('').replace(/ {2,}/g, ' ').trim() };
    }).filter(p => p.t);
  }
  function cutAtRoom(M, state, j) {
    const cut = state.cut instanceof Set ? state.cut : new Set(state.cut || []), gone = goneIn(M, cut), out = {};
    let line = M.second ? SECOND_HEAD : 0;
    seqOf(M, state.ch).forEach(pi => {
      const w = words(M, pi, gone), at = wrap(w.map(x => x.width), MEASURE, INDENT);
      out[pi] = w.filter((x, k) => line + at[k] < M.room).map(x => x.w).join(' ');
      if (w.length) line += at[at.length - 1] + 1;
    });
    return out;
  }

  // =========================================================================
  // Score and season
  // =========================================================================
  // stars: one for no correction, one for news close to the best honest cut, one for matching it
  function stars(j, best) {
    if (!j.honest) return 0;
    // the press cut whole pieces from the bottom: honest, but the editor didn't choose them
    if (j.lost && j.lost.length) return 1;
    const b = best ? best.obj : j.obj;
    return 1 + (j.obj >= b * 0.85 ? 1 : 0) + (j.obj >= b - 1 ? 1 : 0);
  }
  const TRUST0 = 70, READERS0 = 21400;
  // trust, readers and the clues in the archive, in the order of the season
  function tally(arc, list) {
    let trust = TRUST0, readers = READERS0, printedN = 0, fixes = 0;
    const clues = {};
    list.forEach(s => {
      const r = arc[s.id]; if (!r) return;
      printedN++; fixes += r.fx.length + (r.mid ? 1 : 0);
      trust = K.clamp(trust + (r.fx.length || r.mid ? -5 * r.fx.length - (r.mid ? 3 : 0) : 2), 0, 100);
      readers = Math.max(9000, readers + Math.round((r.np - 85) * 4 + (r.cp - 50) - 60 * r.fx.length));
      r.k.forEach(c => { clues[c] = s.id; });
    });
    return { trust, readers, clues, printed: printedN, fixes };
  }
  const CLUE_GOAL = 10, TRUST_GOAL = 60;
  function ending(t) {
    const many = Object.keys(t.clues).length >= CLUE_GOAL, trusted = t.trust >= TRUST_GOAL;
    return many && trusted ? 'front' : many ? 'tribune' : trusted ? 'record' : 'newsprint';
  }

  // What is kept on all devices: { s: season, at: next story, arc: { id: record }, ends: { id: 1 }, daily: { day: stars } }
  const ID_RE = /^[a-z][a-z0-9]{1,8}$/;
  function cleanRecord(r) {
    if (!r || typeof r !== 'object') return null;
    const list = (x, re) => (Array.isArray(x) ? x : String(x || '').split(' ')).filter(v => typeof v === 'string' && re.test(v)).slice(0, 80);
    const o = { u: Math.max(0, +r.u || 0), cut: list(r.cut, ID_RE), ch: {}, fx: (Array.isArray(r.fx) ? r.fx : []).filter(x => Number.isInteger(x) && x >= 0 && x < 60).slice(0, 30), mid: r.mid ? 1 : 0,
      np: K.clamp(Math.round(+r.np) || 0, 0, 100), cp: K.clamp(Math.round(+r.cp) || 0, 0, 100), st: K.clamp(r.st | 0, 0, 3), k: list(r.k, /^[a-z0-9]{2,12}$/), lost: list(r.lost, ID_RE), called: r.called ? 1 : 0, late: r.late ? 1 : 0 };
    if (r.ch && typeof r.ch === 'object') GROUPS.forEach(g => { if (Number.isInteger(r.ch[g]) && r.ch[g] >= 0 && r.ch[g] < 6) o.ch[g] = r.ch[g]; });
    return o;
  }
  function clean(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const o = { s: Math.max(1, raw.s | 0 || 1), at: K.clamp(raw.at | 0, 0, 999), arc: {}, ends: {}, daily: {} };
    if (raw.arc && typeof raw.arc === 'object') Object.keys(raw.arc).forEach(id => { if (ID_RE.test(id)) { const r = cleanRecord(raw.arc[id]); if (r) o.arc[id] = r; } });
    if (raw.ends && typeof raw.ends === 'object') Object.keys(raw.ends).forEach(e => { if (/^[a-z]{3,12}$/.test(e)) o.ends[e] = 1; });
    if (raw.daily && typeof raw.daily === 'object') Object.keys(raw.daily).forEach(d => { if (/^\d{4}-\d\d-\d\d$/.test(d)) o.daily[d] = K.clamp(raw.daily[d] | 0, 0, 3); });
    return o;
  }
  function merge(a, b) {
    const ends = Object.assign({}, a.ends, b.ends), daily = Object.assign({}, a.daily);
    Object.keys(b.daily).forEach(d => { daily[d] = Math.max(daily[d] || 0, b.daily[d]); });
    if (a.s !== b.s) { const w = a.s > b.s ? a : b; return { s: w.s, at: w.at, arc: Object.assign({}, w.arc), ends, daily }; }
    const arc = Object.assign({}, a.arc);
    Object.keys(b.arc).forEach(id => { const x = arc[id], y = b.arc[id]; if (!x || y.u > x.u || (y.u === x.u && JSON.stringify(y) > JSON.stringify(x))) arc[id] = y; });
    return { s: a.s, at: Math.max(a.at, b.at), arc, ends, daily };
  }

  const Game = { WIDTH, MEASURE, wordWidth, wrap, headLines, headFits, parseText, parseAttrs, build, judge, solve, greedy, choiceSets, printed, stars, tally, ending, clean, merge, cleanRecord, goneIn, lineCount, words, CLUE_GOAL, TRUST_GOAL, TRUST0, READERS0, groupName };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__lasteditionGame = Game;

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('lastedition.css');
  const ID = 'lastedition', DATA_URL = './txt/widgets/lastedition/lastedition-stories.js';
  const PEN = '#2f5fd0', RED = '#c3261c';
  const fmtDate = (iso, o) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', Object.assign({ timeZone: 'UTC' }, o || { weekday: 'long', month: 'long', day: 'numeric' }));
  const shortDate = iso => fmtDate(iso, { month: 'short', day: 'numeric' });
  const nextDay = iso => new Date(Date.parse(iso + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);
  const roman = n => { let s = ''; [[100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].forEach(([v, r]) => { while (n >= v) { s += r; n -= v; } }); return s; };

  function open() {
    if (window.__lasteditionStories) return start(window.__lasteditionStories);
    K.load(DATA_URL).then(() => start(window.__lasteditionStories)).catch(() => K.toast('Last Edition could not load its stories', 'error'));
  }

  // straight quotes in the data become printer's quotes on the page
  function curl(t) { return t.replace(/(^|[\s(\[{|~—])"/g, '$1“').replace(/"/g, '”').replace(/(^|[\s(\[{|~—])'/g, '$1‘').replace(/'/g, '’'); }
  function curlAll(x) { if (typeof x === 'string') return curl(x); if (Array.isArray(x)) return x.map(curlAll); if (x && typeof x === 'object') { const o = {}; Object.keys(x).forEach(k => { o[k] = /^(p|id|pic|date|part|over|time|at|after)$/.test(k) ? x[k] : curlAll(x[k]); }); return o; } return x; }
  function start(S0) {
    const S = curlAll(S0);
    const LIST = S.stories, BY = {}; LIST.forEach((s, i) => { s.n = i; BY[s.id] = s; });
    let G = null, view = 'desk', note = null, cursor = -1;
    const F = K.panel({
      id: ID, title: '🗞️ Last Edition', game: true, sound: true, size: [1000, 760],
      html: `
        <div class="ck-stats le-stats">
          <div class="ck-stat"><span class="ck-k" data-k="a">Edition</span><b class="ck-v" data-v="a"></b></div>
          <div class="ck-stat le-lines"><span class="ck-k" data-k="b">Lines</span><b class="ck-v" data-v="b"></b></div>
          <div class="ck-stat"><span class="ck-k" data-k="c">Trust</span><b class="ck-v" data-v="c"></b></div>
        </div>
        <div class="ck-scroll le-scroll"><div class="le-page"></div></div>
        <div class="ck-bar le-bar"></div>`,
      head: [{ id: 'gear', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: 'Archive', icon: 'list', run: () => archive() },
        { label: 'Corrections book', icon: 'edit', run: () => book() },
        { label: 'Journal', icon: 'book', run: () => journal() },
        G && G.practice ? { label: 'Back to the season', icon: 'left', run: () => resume() } : { label: D.state.daily[today] != null ? 'Daily wire: done' : 'Daily wire', icon: 'calendar', off: !LIST.length, run: () => daily() }
      ],
      help: `<p>The story is too long for its column. <b>Tap a phrase</b> to strike it; tap again to put it back.</p>
        <p>The <b>red rule</b> is the bottom of the page. Whatever is under it at press time is cut from the bottom.</p>
        <p>Watch the small words: <i>allegedly</i>, <i>police said</i>, <i>in mice</i>, <i>of the 40 tested</i>. Cut the qualifier and leave the claim, and the paper says something untrue.</p>
        <p>Cutting a claim with its qualifier is honest. Color costs nothing but charm.</p>
        <p>Pick a <b>headline</b> that fits and tells the truth, then <b>Print</b>. Next morning the corrections column shows what misled.</p>
        <p>Trust rises with clean pages and falls with corrections. What you print stays in the archive.</p>`,
      layout, save, back: () => (note ? (endNote(), true) : false),
      keys(k) {
        if (view !== 'desk' || !G) { if (view === 'morning' && (k === 'Enter' || k === 'n')) { acts.next(); return true; } return false; }
        const vis = visible();
        if (k === 'ArrowDown' || k === 'ArrowRight' || k === 'j') { cursor = Math.min(vis.length - 1, cursor + 1); renderCol(); scrollTo(vis[cursor]); return true; }
        if (k === 'ArrowUp' || k === 'ArrowLeft' || k === 'k') { cursor = Math.max(0, cursor - 1); renderCol(); scrollTo(vis[cursor]); return true; }
        if ((k === 'Enter' || k === ' ') && vis[cursor]) { toggle(vis[cursor]); return true; }
        const act = { u: 'undo', undo: 'undo', h: 'head', p: 'print' }[k];
        if (act) { acts[act](); return true; }
        return false;
      }
    });
    if (!F) return;
    const today = K.dayKey();
    const D = F.follow(K.data(ID, { clean, merge }), () => { if (view !== 'desk') paint(); else hud(); });
    const P = K.prefs(ID, { desk: null, morning: null, clock: 0, hints: 1, type: 1, motion: 1 });
    const page = F.q('.le-page'), scroller = F.q('.le-scroll'), bar = F.q('.le-bar');
    F.on(page, 'click', onPage);
    F.on(page, 'keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-p]')) { e.preventDefault(); e.stopPropagation(); toggle(e.target.dataset.p); } });

    // ---- the season so far
    const ctxOf = s => ({ clues: tally(D.state.arc, LIST.slice(0, s.n)).clues, called: false });
    const season = () => tally(D.state.arc, LIST);
    const partOf = s => S.parts[s.part - 1];

    // ---- a night at the desk
    function setUp(s, o) {
      o = o || {};
      const ctx = ctxOf(s); ctx.called = !!o.called;
      G = { s, ctx, M: build(s, ctx), cut: new Set((o.cut || []).filter(x => typeof x === 'string')), ch: Object.assign({}, o.ch || {}), past: [], called: !!o.called, t: +o.t || 0, practice: !!o.practice, day: o.day || '', redo: !!o.redo, done: false };
      Object.keys(G.ch).forEach(g => { if (!G.M.groups[g] || !G.M.groups[g][G.ch[g]]) delete G.ch[g]; });
      [...G.cut].forEach(id => { if (!G.M.pieces[id]) G.cut.delete(id); });
      view = 'desk'; cursor = -1; P.set('morning', null);
      F.unsheet(); paint(); scroller.scrollTop = 0; save();
      if (!o.restored) {
        const lines = [];
        if (s.part !== (LIST[s.n - 1] || {}).part && !G.practice) lines.push(['', partOf(s).title + '\n' + partOf(s).sub]);
        (s.pre || []).forEach(x => lines.push(x));
        if (lines.length && !G.practice) showNote(lines, () => coachFirst());
        else coachFirst();
      }
      clockGo();
    }
    function coachFirst() { if (G && view === 'desk') { if (G.s.n === 0) F.coach('Tap a phrase to strike it', 'cut'); else if (G.s.n === 1) F.coach('Tap the headline to choose one', 'head'); } }
    function save() {
      if (G && view === 'desk' && !G.done) P.set('desk', { id: G.s.id, cut: [...G.cut], ch: G.ch, called: G.called, t: Math.round(G.t), practice: G.practice, day: G.day, redo: G.redo });
    }
    const judged = () => judge(G.M, { cut: G.cut, ch: G.ch });

    // ---- what the player does
    function onPage(e) {
      const h = e.target.closest('[data-g]');
      if (h && view === 'desk') { chooser(h.dataset.g); return; }
      const a = e.target.closest('[data-arch]');
      if (a) { printedSheet(a.dataset.arch); return; }
      if (view !== 'desk' || !G) return;
      const sp = e.target.closest('[data-p]');
      if (sp) toggle(sp.dataset.p);
    }
    function toggle(id) {
      if (!G || G.done) return;
      // inside something cut: the outermost cut piece comes back
      let p = G.M.pieces[id], top = null;
      for (let q = p; q; q = q.parent ? G.M.pieces[q.parent] : null) if (G.cut.has(q.id)) top = q.id;
      const target = top || id, was = G.cut.has(target);
      const before = judged().lines;
      if (was) G.cut.delete(target); else G.cut.add(target);
      G.past.push(target);
      const j = judged(), d = before - j.lines;
      F.play(was ? 'put' : 'card'); F.buzz(5);
      if (!was) { F.coach.done(); if (G.s.n === 0 && G.cut.size === 1) F.coach('Keep cutting until the red rule is gone', 'fit'); }
      F.say((was ? 'Restored. ' : 'Cut. ') + (j.over > 0 ? j.over + ' lines over' : 'Fits'));
      if (d && !K.still()) { const v = F.q('[data-v="b"]'); if (v) { v.classList.remove('le-pulse'); void v.offsetWidth; v.classList.add('le-pulse'); } }
      if (j.over <= 0 && before > G.M.room) { F.play('clear'); if (G.s.n === 0) F.coach('It fits. Now the headline', 'fit2'); }
      renderCol(target); hud(); save();
      maybeCall();
    }
    const acts = {
      undo() {
        if (!G || view !== 'desk' || !G.past.length) return;
        const id = G.past.pop();
        if (typeof id === 'object') G.ch = id.ch; else if (G.cut.has(id)) G.cut.delete(id); else G.cut.add(id);
        F.play('slide'); renderCol(); paintHeads(); hud(); save();
      },
      head() { if (view === 'desk') chooser(Object.keys(G.M.groups)[0]); },
      print() { if (view === 'desk') print(); },
      next() { if (view === 'morning') nextNight(); else if (view === 'end') journal(); },
      paper() { if (view === 'morning' && G) printedSheet(G.s.id); },
      archive: () => archive(),
      again() { newSeason(); }
    };
    F.acts(acts);

    function chooser(first) {
      const gs = Object.keys(G.M.groups); if (!gs.length) return;
      const one = gs.length === 1;
      const html = gs.map(g => `<div class="le-choose" data-group="${g}">${one ? '' : `<h4>${groupName[g]}</h4>`}` + G.M.groups[g].map((o, i) => {
        const on = G.ch[g] === i, cls = g === 'cap' ? 'cap' : g === 'o' ? 'ord' : 'hd';
        return `<button class="le-opt ${cls}${on ? ' on' : ''}${o.fits === false ? ' long' : ''}" data-i="${i}" aria-pressed="${on}"${o.fits === false ? ' aria-disabled="true"' : ''}><span>${K.esc(o.t || o.label)}</span>${o.fits === false ? '<em>Too long for the column</em>' : ''}</button>`;
      }).join('') + '</div>').join('');
      const sh = F.sheet({ title: one ? groupName[gs[0]] : 'Headline and page', html, cls: 'le-sheet', buttons: one ? null : [{ label: 'Done', go: true }] });
      sh.body.addEventListener('click', e => {
        const b = e.target.closest('.le-opt'); if (!b) return;
        const g = b.closest('[data-group]').dataset.group, i = +b.dataset.i, o = G.M.groups[g][i];
        if (o.fits === false) { F.play('bad'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }
        G.past.push({ ch: Object.assign({}, G.ch) });
        G.ch[g] = i; F.play('pick');
        sh.qa('[data-group="' + g + '"] .le-opt').forEach((x, k) => { x.classList.toggle('on', k === i); x.setAttribute('aria-pressed', k === i); });
        if (g === 'o') renderCol();
        paintHeads(); hud(); save(); F.coach.done();
        if (one) F.later(() => sh.close(), 160);
      });
      const at = sh.q('[data-group="' + first + '"]'); if (at && !one) at.scrollIntoView({ block: 'nearest' });
    }

    // ---- the phone
    function maybeCall() {
      const c = G.s.call;
      if (!c || G.called || G.practice || G.done) return;
      if (G.cut.size >= (c.at || 2)) ring();
    }
    function ring(then) {
      const c = G.s.call; G.called = true;
      F.play('ring');
      G.M = build(G.s, Object.assign({}, G.ctx, { called: true }));
      renderCol(); hud(); save();
      showNote([[c.who, c.say]], then, 'call');
    }

    // ---- the clock
    let tick = null, lastBeep = -1;
    const limit = () => { const base = G.s.time || 100 + 9 * (G.s.over || 0); return P.clock === 2 ? base : base * 1.8; };
    function clockGo() {
      if (tick) F.stop(tick);
      tick = F.every(() => {
        if (!G || view !== 'desk' || G.done || !P.clock || F.busy || F.min || note) return;
        G.t += 0.25;
        const left = limit() - G.t;
        if (left <= 10 && Math.ceil(left) !== lastBeep) { lastBeep = Math.ceil(left); F.play(left > 5 ? 'tick' : 'tock'); }
        if (left <= 0) { F.flash('Ray: “Going.”', 1200, 0.3); goPress(true); return; }
        if (Math.round(G.t * 4) % 8 === 0) save();
        hud();
      }, 250);
    }
    const clockText = () => { const left = Math.max(0, limit() - G.t), m = 12 * 60 - Math.ceil(left / limit() * 18); return (m >= 720 ? '12:00 A.M.' : '11:' + K.pad(m - 660) + ' P.M.'); };

    // ---- to the press
    function print() {
      if (!G || G.done) return;
      const j = judged();
      if (j.missing.length) { F.flash('First a ' + groupName[j.missing[0]].toLowerCase(), 1200, 0.3); chooser(j.missing[0]); return; }
      const go = () => goPress(false);
      const say = [];
      if (P.hints >= 1 && j.fired.length) say.push(['Lew', j.fired.length === 1 ? 'One of your cuts changes what the story says. I would look again.' : K.plural(j.fired.length, 'thing') + ' in there now say what the story doesn’t. I would look again.']);
      if (j.over > 0) say.push(['Ray', 'You’re ' + K.plural(j.over, 'line') + ' over. I cut from the bottom, same as always.']);
      if (!say.length) { go(); return; }
      F.sheet({ mid: true, title: 'Before it goes', html: say.map(x => `<p class="le-say"><b>${x[0]}:</b> ${K.esc(x[1])}</p>`).join(''), buttons: [{ label: 'Back to the copy' }, { label: 'Print anyway', go: true, run: () => { F.later(go, 60); } }] });
    }
    function goPress(late) {
      if (!G || G.done) return;
      if (G.s.call && !G.called && !G.practice) { ring(() => goPress(late)); return; }
      Object.keys(G.M.groups).forEach(g => { if (G.ch[g] == null) G.ch[g] = Math.max(0, G.M.groups[g].findIndex(o => o.fits !== false)); });
      G.done = true; F.unsheet(); endNote(true); F.coach.done();
      const j = judged(), best = solve(G.M), st = stars(j, best);
      const rec = cleanRecord({ u: Date.now(), cut: [...G.cut], ch: G.ch, fx: j.fired, mid: j.mid, np: best ? Math.min(100, Math.round(j.news / Math.max(1, best.news) * 100)) : 100,
        cp: Math.round(j.charm / Math.max(1, G.M.total.c) * 100), st, k: j.clues, lost: j.lost, called: G.called, late });
      G.rec = rec; G.j = j; G.best = best;
      if (G.practice) { D.state.daily[G.day] = Math.max(D.state.daily[G.day] || 0, st); D.save(); K.daily(ID, '★'.repeat(st) + '☆'.repeat(3 - st), { day: G.day, failed: !st }); }
      else {
        G.before = season();
        D.state.arc[G.s.id] = rec;
        if (G.s.n >= D.state.at) D.state.at = G.s.n + 1;
        D.save();
      }
      P.set('desk', null); P.set('morning', { id: G.s.id, practice: G.practice, day: G.day });
      press(() => morning(true));
    }

    // the press hall: a short run, a tap ends it
    function press(done) {
      if (!P.motion || K.still()) { done(); return; }
      view = 'press'; hud(); paintBar();
      const cv = K.el('canvas', { class: 'le-press', 'aria-hidden': 'true' }), C = F.canvas(cv);
      F.root.append(cv);
      const w = F.root.clientWidth, h = F.root.clientHeight; C.size(w, h);
      let t = 0, over = false;
      const end = () => { if (over) return; over = true; L.stop(); cv.classList.add('out'); F.later(() => cv.remove(), 260); done(); };
      cv.addEventListener('pointerdown', end);
      rumble(2.6);
      const head = G.M.groups.h ? G.M.groups.h[G.ch.h].t : G.s.slug || '';
      const L = F.loop(dt => { t += dt; drawPress(C, w, h, t, head); if (t > 2.7) end(); }, true);
    }

    // ---- next morning
    function morning(fresh) {
      view = 'morning'; endNote(true);
      paint(); scroller.scrollTop = 0;
      if (fresh) {
        const j = G.j;
        if (j.honest) F.play('win'); else F.play('lose');
        const lines = (G.s.post || []).slice();
        if (!G.practice && G.s.n === LIST.length - 1) lines.push(['', 'The last edition is on the porches.']);
        if (lines.length && !G.practice) F.later(() => { if (view === 'morning') showNote(lines); }, 700);
        if (j.honest && G.rec.st === 3) F.later(() => { if (view === 'morning') F.confetti(); }, 300);
      }
    }
    function nextNight() {
      if (G && G.practice) { resume(); return; }
      if (D.state.at >= LIST.length) { finale(); return; }
      setUp(LIST[D.state.at]);
    }
    function resume() {
      P.set('morning', null);
      if (D.state.at >= LIST.length) { finale(); return; }
      setUp(LIST[D.state.at]);
    }

    // ---- the ending
    function finale() {
      const t = season(), e = ending(t);
      if (!D.state.ends[e]) { D.state.ends[e] = 1; D.save(); }
      G = null; view = 'end'; P.set('morning', null); P.set('desk', null);
      paint(); scroller.scrollTop = 0;
      const E = S.endings[e];
      F.later(() => { if (view === 'end') showNote(E.lines); }, 500);
      F.play('win');
    }
    async function newSeason() {
      if (!(await F.confirm({ title: 'Start over?', text: 'The archive, trust and readers go back to the first night. Endings found stay.', ok: 'Start over', no: true }))) return;
      D.state = clean({ s: D.state.s + 1, at: 0, ends: D.state.ends, daily: D.state.daily }); D.save();
      P.set('desk', null); P.set('morning', null);
      setUp(LIST[0]);
    }

    // ---- notes: who says what, one at a time
    function showNote(lines, then, kind) {
      endNote(true);
      let i = 0;
      const el = K.el('div', { class: 'le-note' + (kind ? ' ' + kind : ''), role: 'dialog' });
      const show = () => {
        const x = lines[i], who = x[0], card = !who;
        el.classList.toggle('card', card);
        el.innerHTML = (card ? '' : `<b class="le-who">${kind === 'call' ? K.icon('bell') : ''}${K.esc(who)}</b>`) + `<p>${K.esc(x[1]).replace(/\n/g, '<br>')}</p>` +
          `<span class="le-note-go">${i < lines.length - 1 ? '<button class="ck-b sm soft" data-n="skip">Skip</button><button class="ck-b sm go" data-n="on">Next</button>' : '<button class="ck-b sm go" data-n="on">' + (kind === 'call' ? 'Got it' : 'OK') + '</button>'}</span>`;
      };
      note = { el, then, end(quiet) { el.remove(); note = null; if (!quiet && then) then(); } };
      el.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b && b.dataset.n === 'skip') { endNote(); return; } i++; if (i >= lines.length) endNote(); else { show(); F.play('tap'); } });
      show(); F.root.append(el); F.say(lines.map(x => x[1]).join(' '));
      if (kind !== 'call') F.play('flip');
    }
    function endNote(quiet) { if (note) note.end(quiet); }

    // =========================================================================
    // Pictures of the page
    // =========================================================================
    function weather(iso) {
      const m = +iso.slice(5, 7), r = K.rng('wx:' + iso), w = S.weather[m] || S.weather[3];
      return r.pick(w).replace('#', 40 + (m - 3) * 10 + r.int(12));
    }
    function masthead(iso, extra) {
      const no = 60 + Math.round((Date.parse(iso) - Date.parse('2027-03-01')) / 864e5);
      return `<header class="le-mast">
        <div class="le-ears"><span class="le-ear">${K.esc(weather(iso))}</span><span class="le-ear r">${extra || 'Late City Edition'}</span></div>
        <div class="le-name"><small>The</small> Oriel Ledger<span class="le-seal" aria-hidden="true">${SEAL}</span>Dispatch</div>
        <div class="le-dateline"><span>Vol. CXXXIX · No. ${no}</span><span>${fmtDate(iso)}</span><span>75 cents</span></div>
      </header>`;
    }
    const byline = s => (s.by ? `<div class="le-by">By ${K.esc(s.by)}<span>${s.by === 'Staff' ? '' : ' · Ledger-Dispatch Staff'}</span></div>` : '');
    function sideHTML(s) {
      const br = (s.brief || []).map(b => `<div class="le-brief"><b>${K.esc(b[0])}</b> ${K.esc(b[1])}</div>`).join('');
      return `<aside class="le-side">${br ? '<h5>In brief</h5>' + br : ''}
        <div class="le-index"><h5>Inside</h5><p>Obituaries A4 · Opinion A6 · Sports B1 · Comics B6 · Classifieds B8 · Weather A8</p></div></aside>`;
    }
    function figHTML(s, gs, ch, live) {
      if (!s.pic) return '';
      const cap = gs.cap ? (ch.cap != null ? gs.cap[ch.cap].t : '') : s.caption || '';
      const capEl = gs.cap && live ? `<button class="le-cap${ch.cap == null ? ' empty' : ''}" data-g="cap">${cap ? K.esc(cap) : 'Choose a caption'}</button>` : `<figcaption class="le-cap">${K.esc(cap)}</figcaption>`;
      return `<figure class="le-fig"><canvas class="le-pic" data-pic="${s.pic}" data-seed="${s.id}"></canvas>${capEl}</figure>`;
    }

    // the desk: the page being made
    function paintDesk() {
      const s = G.s, gs = G.M.groups;
      page.className = 'le-page desk' + (P.type === 0 ? ' small' : P.type === 2 ? ' large' : '');
      page.innerHTML = masthead(s.date, P.clock ? '<b data-clock></b>' : 'Late City Edition') +
        `<div class="le-grid">${figHTML(s, gs, G.ch, true)}<article class="le-main"><div class="le-heads"></div>${byline(s)}<div class="le-col"></div></article>${sideHTML(s)}</div>`;
      paintHeads(); renderCol(); pictures();
    }
    function paintHeads() {
      if (view !== 'desk' || !G) return;
      const gs = G.M.groups, h = page.querySelector('.le-heads'), j = judged(), bad = new Set();
      if (P.hints === 2) j.fired.forEach(i => G.M.rules[i].keep.forEach(k => { if (k.indexOf('.') > 0) bad.add(k); }));
      if (h) h.innerHTML = gs.h ? headBtn('h', bad) : '';
      const b2 = page.querySelector('.le-head2'); if (b2) b2.outerHTML = headBtn('b', bad, ' le-head2');
      const c = page.querySelector('button.le-cap');
      if (c && gs.cap) { const i = G.ch.cap; c.textContent = i != null ? gs.cap[i].t : 'Choose a caption'; c.classList.toggle('empty', i == null); c.classList.toggle('risk', bad.has('cap.' + i)); }
    }
    function headBtn(g, bad, cls) {
      const i = G.ch[g], o = i != null ? G.M.groups[g][i] : null;
      return `<button class="le-head${cls || ''}${o ? '' : ' empty'}${o && bad.has(g + '.' + i) ? ' risk' : ''}" data-g="${g}">${o ? K.esc(o.t) : 'Choose a headline'}</button>`;
    }
    // the column: every piece marked; cut ones struck in blue pencil and closed up; the red rule where the room ends
    function renderCol(fresh) {
      const col = page.querySelector('.le-col'); if (!col || !G) return;
      const M = G.M, gone = goneIn(M, G.cut), j = judged(), vis = visible();
      const warn = new Set(), risk = new Set();
      if (P.hints === 2) j.fired.forEach(i => { const r = M.rules[i]; r.cut.forEach(id => warn.add(id)); r.keep.forEach(id => { if (M.pieces[id]) risk.add(id); }); });
      // the word at which the room ends
      let mark = null, line = M.second ? 3 : 0;
      if (j.over > 0) for (const pi of seqOf(M, G.ch)) { const w = words(M, pi, gone), at = wrap(w.map(x => x.width), MEASURE, 1.2); const k = at.findIndex(l => line + l >= M.room); if (k >= 0) { mark = { pi, k }; break; } if (w.length) line += at[at.length - 1] + 1; }
      const markHTML = `<i class="le-ovr" aria-hidden="true"><b>Overset · ${K.plural(j.over, 'line')}</b></i>`;
      let html = '';
      seqOf(M, G.ch).forEach(pi => {
        const p = M.paras[pi];
        if (p.second && !html.includes('le-head2') && M.second) html += headBtn('b', new Set(), ' le-head2');
        let n = 0, space = true, out = '';
        const want = mark && mark.pi === pi ? mark.k : -1;
        const emit = (t, kept) => { for (let i = 0; i < t.length; i++) { const ch = t[i]; if (kept) { if (ch !== ' ' && space) { if (n === want) out += markHTML; n++; } space = ch === ' '; } out += K.esc(ch); } };
        const walk = (nodes, gAbove) => nodes.forEach(x => {
          if (typeof x === 'string') { emit(x, !gAbove); return; }
          const pc = M.pieces[x.id], isCut = G.cut.has(x.id), g = gAbove || isCut;
          out += `<span class="le-p d${Math.min(pc.depth, 2)}${isCut ? ' cut' : ''}${isCut && fresh === x.id && !K.still() ? ' fresh' : ''}${warn.has(x.id) && isCut ? ' warn' : ''}${risk.has(x.id) && !g ? ' risk' : ''}${pc.added ? ' added' : ''}${vis[cursor] === x.id ? ' at' : ''}" data-p="${x.id}" role="button" tabindex="-1" aria-pressed="${isCut}">`;
          walk(x.kids, g);
          if (x.alt != null) { out += '<ins class="le-alt">'; emit(x.alt, isCut && !gAbove); out += '</ins>'; }
          out += '</span>';
        });
        walk(p.nodes, false);
        html += `<p class="le-para${p.nodes.length === 1 && typeof p.nodes[0] === 'object' && G.cut.has(p.nodes[0].id) ? ' gone' : ''}">${out}</p>`;
      });
      col.innerHTML = html + '<div class="le-end">' + (j.over > 0 ? '' : '<span>— 30 —</span>') + '</div>';
      const ovr = col.querySelector('.le-ovr');
      if (ovr) { const sh = K.el('div', { class: 'le-shade' }); col.append(sh); sh.style.top = ovr.offsetTop + 'px'; }
    }
    // pieces that can be tapped now, in reading order (for the keyboard)
    function visible() {
      if (!G) return [];
      const gone = goneIn(G.M, G.cut);
      return G.M.order.filter(id => { const p = G.M.pieces[id]; return !p.parent || !gone(p.parent); });
    }
    function scrollTo(id) { const e = page.querySelector('[data-p="' + id + '"]'); if (e) e.scrollIntoView({ block: 'nearest' }); }

    // the morning: corrections, letters, calls, the score
    function paintMorning() {
      const s = G.s, r = G.rec, j = G.j, iso = nextDay(s.date);
      page.className = 'le-page morning' + (P.type === 0 ? ' small' : P.type === 2 ? ' large' : '');
      const fixes = r.fx.map(i => G.M.rules[i] && G.M.rules[i].fix).filter(Boolean);
      if (r.mid) fixes.push('Because of an error in the composing room, ' + (s.slugline || 'a front-page article') + ' ' + fmtDate(s.date, { weekday: 'long' }) + ' ended in the middle of a sentence. The rest of it was not printed.');
      const slips = r.fx.map(i => G.M.rules[i] && G.M.rules[i].slip).filter(Boolean).concat(s.calls || []);
      if (r.mid || r.lost.length) slips.push('Ray Moncada, pressroom|You sent me ' + K.plural(j.over, 'line') + ' more than the page holds. I cut from the bottom, like always.');
      if (r.late) slips.push('Ray Moncada, pressroom|Twelve sharp. I don’t wait. Nobody waits.');
      const mail = (s.mail || []).slice();
      if (!G.practice) { const l = letterFor(s, r); if (l) mail.push(l); }
      const t = G.practice ? null : season(), b = G.before;
      page.innerHTML = masthead(iso, 'Page A2') +
        `<div class="le-morn">
          <section class="le-box le-fixes"><h3>Corrections</h3>${fixes.length ? fixes.map(f => `<p>${K.esc(f)}</p>`).join('') : '<p class="none">There are no corrections today.</p>'}
            <p class="le-policy">The Ledger-Dispatch corrects errors of fact. Call the night desk at 555-0141.</p></section>
          <section class="le-score">
            <div class="le-stars">${K.stars(r.st)}</div>
            <div class="le-meters">${meter('Truth', fixes.length ? K.plural(fixes.length, 'correction') : 'Clean', fixes.length ? 0 : 1)}${meter('News', r.np + '%', r.np / 100)}${meter('Charm', r.cp + '%', r.cp / 100)}</div>
            ${t && b ? `<div class="le-season"><span>Trust <b>${t.trust}</b> <i class="${t.trust >= b.trust ? 'up' : 'down'}">${t.trust >= b.trust ? '+' : '−'}${Math.abs(t.trust - b.trust)}</i></span><span>Readers <b>${K.num(t.readers)}</b> <i class="${t.readers >= b.readers ? 'up' : 'down'}">${t.readers >= b.readers ? '+' : '−'}${K.num(Math.abs(t.readers - b.readers))}</i></span></div>` : ''}
          </section>
          ${mail.length ? `<section class="le-box le-letters"><h3>Letters to the Editor</h3>${mail.map(m => `<div class="le-letter"><p>${K.esc(m[1])}</p><cite>${K.esc(m[0])}</cite></div>`).join('')}</section>` : ''}
          ${slips.length ? `<section class="le-slips"><h3>While you were out</h3>${slips.map(x => { const [who, say] = x.split('|'); return `<div class="le-slip"><div class="le-slip-h">While You Were Out</div><div class="le-slip-who"><span>From</span> ${K.esc(who)}</div><p>${K.esc(say)}</p><div class="le-slip-f">☑ Telephoned · ☑ Please call</div></div>`; }).join('')}</section>` : ''}
          ${G.best && !r.st ? '' : ''}
        </div>`;
    }
    const meter = (k, v, x) => `<div class="le-meter"><span>${k}</span><b>${v}</b><i style="--x:${K.clamp(x, 0, 1)}"></i></div>`;
    function letterFor(s, r) {
      const pool = r.cp < 35 ? S.letters.dry : r.st === 3 && s.n % 3 === 1 ? S.letters.warm : r.fx.length >= 2 ? S.letters.cross : null;
      if (!pool) return null;
      return pool[(s.n * 7 + D.state.s) % pool.length];
    }

    // the end of the season
    function paintEnd() {
      const t = season(), e = ending(t), E = S.endings[e], iso = '2027-07-01';
      page.className = 'le-page morning end';
      const found = Object.keys(S.endings).map(k => `<li class="${D.state.ends[k] ? 'on' : ''}">${D.state.ends[k] ? K.esc(S.endings[k].title) : '— not yet —'}</li>`).join('');
      page.innerHTML = masthead(iso, 'Final') + `<div class="le-endpage">
        <h2 class="le-banner">${K.esc(E.head)}</h2><div class="le-deck">${K.esc(E.deck)}</div>
        <canvas class="le-pic" data-pic="${E.pic || 'map'}" data-seed="end-${e}"></canvas>
        <div class="le-col printed">${E.text.map(x => `<p class="le-para">${K.esc(x)}</p>`).join('')}<div class="le-end"><span>— 30 —</span></div></div>
        <section class="le-box"><h3>${K.esc(E.title)}</h3><p class="le-sum">Trust ${t.trust} · Readers ${K.num(t.readers)} · ${K.plural(Object.keys(t.clues).length, 'thread')} in the archive · ${K.plural(t.fixes, 'correction')} this season</p><h4>Endings found</h4><ul class="le-ends">${found}</ul></section>
      </div>`;
      pictures();
    }

    // one printed page, from the archive
    function printedHTML(id) {
      const s = BY[id], r = D.state.arc[id]; if (!s || !r) return '';
      const M = build(s, Object.assign(ctxOf(s), { called: !!r.called })), st = { cut: r.cut, ch: r.ch };
      const paras = printed(M, st), gs = M.groups;
      let h = '', h2 = false;
      paras.forEach(p => { if (p.second && !h2 && gs.b) { h2 = true; h += `<div class="le-head le-head2 static">${K.esc(gs.b[r.ch.b || 0].t)}</div>`; } h += `<p class="le-para">${K.esc(p.t)}</p>`; });
      return `<div class="le-page printed">${masthead(s.date)}<div class="le-grid">${figHTML(s, gs, r.ch, false)}<article class="le-main">${gs.h ? `<div class="le-head static">${K.esc(gs.h[r.ch.h || 0].t)}</div>` : ''}${byline(s)}<div class="le-col printed">${h}<div class="le-end"><span>— 30 —</span></div></div></article></div></div>`;
    }
    function printedSheet(id) {
      const s = BY[id], r = D.state.arc[id]; if (!s || !r) return;
      const redo = !G || !G.practice;
      const sh = F.sheet({ title: fmtDate(s.date, { weekday: 'short', month: 'long', day: 'numeric' }), html: printedHTML(id), full: true, cls: 'le-sheet le-arch',
        buttons: [{ label: 'Close' }].concat(redo && view !== 'desk' || (G && G.s.id !== id) ? [{ label: 'Set it again', icon: 'restart', run: () => { F.later(() => setUp(s, { redo: true }), 50); } }] : []) });
      pictures(sh.body);
    }

    function paint() {
      if (view === 'desk' && G) paintDesk();
      else if (view === 'morning' && G) paintMorning();
      else if (view === 'end') paintEnd();
      hud(); paintBar();
    }
    function paintBar() {
      const t = (act, icon, label, cls) => `<button class="ck-tool${cls ? ' ' + cls : ''}" data-act="${act}">${K.icon(icon)}<span>${label}</span></button>`;
      bar.innerHTML = view === 'desk' ? t('undo', 'undo', 'Undo') + t('head', 'edit', 'Headline') + t('print', 'next', 'Print', 'le-go')
        : view === 'morning' ? t('paper', 'eye', 'The paper') + t('archive', 'list', 'Archive') + t('next', 'next', G && G.practice ? 'Back' : D.state.at >= LIST.length ? 'The end' : 'Next night', 'le-go')
        : view === 'end' ? t('archive', 'list', 'Archive') + t('next', 'book', 'Journal') + t('again', 'restart', 'New season', 'le-go') : '';
      hud();
    }
    function hud() {
      const set = (k, label, v, cls) => { F.q('[data-k="' + k + '"]').textContent = label; const e = F.q('[data-v="' + k + '"]'); e.textContent = v; e.className = 'ck-v' + (cls ? ' ' + cls : ''); };
      const t = season();
      if (view === 'desk' && G) {
        const j = judged();
        set('a', G.practice ? 'Daily wire' : 'Night ' + (G.s.n + 1) + ' of ' + LIST.length, shortDate(G.s.date));
        set('b', j.over > 0 ? 'Over' : 'Lines', j.over > 0 ? '+' + j.over : j.over === 0 ? 'Fits' : 'Fits · ' + -j.over + ' spare', j.over > 0 ? 'le-bad' : 'le-ok');
        if (P.clock) set('c', 'Press', K.clock(Math.max(0, limit() - G.t) * 1000), limit() - G.t < 15 ? 'le-bad' : '');
        else set('c', 'Trust', t.trust);
        const u = F.q('[data-act="undo"]'); if (u) u.disabled = !G.past.length;
        const pr = F.q('[data-act="print"] span'); if (pr) pr.textContent = F.root.classList.contains('ck-low') && j.over > 0 ? 'Print · +' + j.over : 'Print';
        const ck = page.querySelector('[data-clock]'); if (ck) ck.textContent = clockText();
      } else if (view === 'morning' && G) {
        set('a', 'Morning', shortDate(nextDay(G.s.date)));
        set('b', 'Readers', K.num(t.readers));
        set('c', 'Trust', t.trust);
      } else {
        set('a', 'Season', D.state.s); set('b', 'Readers', K.num(t.readers)); set('c', 'Trust', t.trust);
      }
    }

    // =========================================================================
    // Sheets: settings, archive, corrections book, journal, daily
    // =========================================================================
    function settings() {
      const box = K.el('div', { class: 'le-set' });
      const row = (label, node) => { const r = K.el('div', { class: 'ck-field' }, [K.el('label', {}, label), node]); box.append(r); };
      box.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => F.setSound(v) }));
      row('Deadline clock', K.seg({ options: [[0, 'Off'], [1, 'Generous'], [2, 'Tight']], value: P.clock, onChange: v => { P.set('clock', v); if (G && view === 'desk') { paintDesk(); } hud(); } }));
      row('Copy desk', K.seg({ options: [[0, 'Quiet'], [1, 'Warns'], [2, 'Underlines']], value: P.hints, onChange: v => { P.set('hints', v); if (view === 'desk') { renderCol(); paintHeads(); } } }));
      row('Type size', K.seg({ options: [[0, 'Small'], [1, 'Normal'], [2, 'Large']], value: P.type, onChange: v => { P.set('type', v); paint(); } }));
      box.append(K.toggle({ label: 'Press hall animation', value: !!P.motion, onChange: v => P.set('motion', v ? 1 : 0) }));
      box.append(K.el('button', { class: 'ck-b no full le-over', type: 'button', onclick: () => { F.unsheet(); newSeason(); } }, 'Start the season over'));
      F.sheet({ title: 'Settings', node: box });
    }
    function archive() {
      const ids = LIST.filter(s => D.state.arc[s.id]);
      const html = ids.length ? '<div class="ck-list">' + ids.map(s => { const r = D.state.arc[s.id], M = s.h ? s.h[r.ch.h || 0] : s.slugline; return `<button class="ck-row le-arow" data-arch="${s.id}"><span class="main"><b>${K.esc(M)}</b></span><span class="sub">${shortDate(s.date)} · ${r.fx.length + r.mid ? K.plural(r.fx.length + r.mid, 'correction') : 'clean'}</span><span class="le-rst">${K.stars(r.st)}</span></button>`; }).join('') + '</div>'
        : '<p class="ck-empty">Nothing printed yet.</p>';
      const sh = F.sheet({ title: 'Archive', html, cls: 'le-sheet', full: true });
      sh.body.addEventListener('click', e => { const b = e.target.closest('[data-arch]'); if (b) printedSheet(b.dataset.arch); });
    }
    function book() {
      const rows = [];
      LIST.forEach(s => { const r = D.state.arc[s.id]; if (!r) return; const M = build(s, Object.assign(ctxOf(s), { called: !!r.called })); r.fx.forEach(i => { if (M.rules[i]) rows.push([nextDay(s.date), M.rules[i].fix]); }); if (r.mid) rows.push([nextDay(s.date), 'A front-page article ended in the middle of a sentence.']); });
      F.sheet({ title: 'Corrections book', cls: 'le-sheet', full: true, html: rows.length ? `<p class="le-tally">${K.plural(rows.length, 'correction')} this season.</p>` + rows.map(x => `<div class="le-fixrow"><span>${shortDate(x[0])}</span><p>${K.esc(x[1])}</p></div>`).join('') : '<p class="ck-empty">No corrections. Not one.</p>' });
    }
    function journal() {
      const t = season(), out = [];
      LIST.forEach(s => {
        const r = D.state.arc[s.id]; if (!r) return;
        if (s.part !== (LIST[s.n - 1] || {}).part) out.push(`<h4>${K.esc(partOf(s).title)}</h4>`);
        (s.pre || []).concat(s.post || []).forEach(x => out.push(`<p class="le-j"><b>${K.esc(x[0] || '')}</b> ${K.esc(x[1]).replace(/\n/g, ' ')}</p>`));
      });
      const threads = Object.keys(S.clues).filter(c => t.clues[c]).map(c => `<li>${K.esc(S.clues[c])}</li>`).join('');
      F.sheet({ title: 'Journal', cls: 'le-sheet', full: true, html: `<h4>From the archive</h4>${threads ? '<ul class="le-threads">' + threads + '</ul>' : '<p class="ck-empty">Nothing that adds up yet.</p>'}` + (out.join('') || '<p class="ck-empty">The season has not begun.</p>') });
    }
    function daily() {
      const pool = LIST.filter(s => s.n < Math.max(9, D.state.at) && !s.call && s.n < LIST.length - 1);
      const s = pool[K.rng('le-daily:' + today).int(pool.length)];
      setUp(s, { practice: true, day: today });
      F.flash('Daily wire: ' + fmtDate(s.date, { month: 'long', day: 'numeric' }), 1400, 0.3);
    }

    // =========================================================================
    // Drawing: halftone pictures, the seal, the press
    // =========================================================================
    function pictures(root) {
      (root || page).querySelectorAll('canvas.le-pic').forEach(cv => {
        const w = Math.round(cv.parentNode.clientWidth || 300), h = Math.round(w * (cv.dataset.pic === 'portrait' ? (F.w >= 760 ? 0.8 : 0.56) : F.w >= 760 ? 0.62 : 0.48));
        if (!w) return;
        const C = F.canvas(cv); C.size(w, h); halftone(C.g, w, h, cv.dataset.pic, cv.dataset.seed);
      });
    }

    function layout() {
      const big = F.w >= 760;
      F.root.classList.toggle('le-big', big);
      F.root.classList.toggle('le-mid', !big && F.w >= 560);
      if (view === 'desk' && G) { renderCol(); pictures(); } else if (view !== 'press') pictures();
      hud();
    }
    function rumble(sec) {
      if (!F.soundOn) return;
      const a = K.audio(); if (!a) return;
      try {
        const len = Math.floor(a.sampleRate * sec), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
        let last = 0; for (let i = 0; i < len; i++) { last = last * 0.96 + (Math.random() * 2 - 1) * 0.04; const beat = 0.55 + 0.45 * Math.max(0, Math.sin(i / a.sampleRate * Math.PI * 2 * 5.5)); d[i] = last * 6 * beat * Math.min(1, i / (a.sampleRate * 0.3), (len - i) / (a.sampleRate * 0.5)); }
        const src = a.createBufferSource(), g = a.createGain(); src.buffer = buf; g.gain.value = 0.5; src.connect(g); g.connect(a.destination); src.start();
        // the bell at the end of the run
        const o = a.createOscillator(), og = a.createGain(), t = a.currentTime + sec - 0.25; o.type = 'sine'; o.frequency.value = 2350; og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.08, t + 0.005); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.9); o.connect(og); og.connect(a.destination); o.start(t); o.stop(t + 1);
      } catch (e) {}
    }

    F.peek = () => ({ view, id: G && G.s.id, n: G && G.s.n, cut: G ? [...G.cut] : [], ch: G && G.ch, called: G && G.called, j: G && view === 'desk' ? judged() : G && G.j, rec: G && G.rec, at: D.state.at, arc: Object.keys(D.state.arc), note: !!note, best: G && view === 'desk' ? solve(G.M) : null, trust: season().trust });

    // ---- go on where it was left
    const desk = P.desk, morn = P.morning;
    if (desk && BY[desk.id] && (desk.practice || BY[desk.id].n <= D.state.at)) setUp(BY[desk.id], Object.assign({}, desk, { restored: true }));
    else if (morn && BY[morn.id] && D.state.arc[morn.id] && !morn.practice) {
      const s = BY[morn.id], r = D.state.arc[morn.id];
      G = { s, ctx: ctxOf(s), M: build(s, Object.assign(ctxOf(s), { called: !!r.called })), cut: new Set(r.cut), ch: r.ch, past: [], done: true, rec: r, practice: false };
      G.j = judge(G.M, { cut: G.cut, ch: G.ch });
      morning(false);
    } else if (D.state.at >= LIST.length) finale();
    else setUp(LIST[D.state.at]);
  }

  // the seal in the masthead: a river bend under a smokestack, in a ring
  const SEAL = '<svg viewBox="0 0 40 40" width="1em" height="1em"><circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="20" cy="20" r="14.5" fill="none" stroke="currentColor" stroke-width=".7"/><path d="M14 24V13h3v11M22 24v-7h6v7" fill="currentColor"/><path d="M15.5 12c1-3 4-3 5-5" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M8 27c4-2 8 2 12 0s8-2 12 0M10 31c3-1.5 7 1.5 10 0s7-1.5 10 0" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>';

  // ---- halftone: a gray scene drawn small, then screened into ink dots like a news photo
  function halftone(g, w, h, kind, seed) {
    const sw = Math.max(40, Math.round(w / 3)), sh = Math.max(30, Math.round(h / 3));
    const cv = document.createElement('canvas'); cv.width = sw; cv.height = sh;
    const s = cv.getContext('2d'), r = K.rng('pic:' + seed);
    (SCENES[kind] || SCENES.river)(s, sw, sh, r);
    const px = s.getImageData(0, 0, sw, sh).data;
    g.fillStyle = '#efe9dc'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b1a17';
    const cell = 3.1, ang = Math.PI / 4, ca = Math.cos(ang), sa = Math.sin(ang), R = Math.hypot(w, h);
    for (let v = -R; v < R; v += cell) for (let u = -R; u < R; u += cell) {
      const x = w / 2 + u * ca - v * sa, y = h / 2 + u * sa + v * ca;
      if (x < -2 || y < -2 || x > w + 2 || y > h + 2) continue;
      const ix = K.clamp(Math.floor(x / w * sw), 0, sw - 1), iy = K.clamp(Math.floor(y / h * sh), 0, sh - 1), L = px[(iy * sw + ix) * 4] / 255;
      const rad = cell * 0.66 * Math.sqrt(1 - L);
      if (rad > 0.25) { g.beginPath(); g.arc(x, y, rad, 0, 6.283); g.fill(); }
    }
    g.strokeStyle = '#1b1a17'; g.lineWidth = 1; g.strokeRect(0.5, 0.5, w - 1, h - 1);
  }
  const gray = v => { const c = Math.round(K.clamp(v, 0, 1) * 255); return 'rgb(' + c + ',' + c + ',' + c + ')'; };
  function sky(s, w, h, top, bottom, at) { const gr = s.createLinearGradient(0, 0, 0, h * (at || 1)); gr.addColorStop(0, gray(top)); gr.addColorStop(1, gray(bottom)); s.fillStyle = gr; s.fillRect(0, 0, w, h); }
  function blob(s, x, y, rx, ry, v, soft) { const gr = s.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry)); gr.addColorStop(0, gray(v)); gr.addColorStop(soft == null ? 0.6 : soft, gray(v)); gr.addColorStop(1, 'rgba(0,0,0,0)'); s.save(); s.translate(x, y); s.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry)); s.translate(-x, -y); s.fillStyle = gr; s.beginPath(); s.arc(x, y, Math.max(rx, ry), 0, 6.283); s.fill(); s.restore(); }
  function fillRGB(s, v) { s.fillStyle = gray(v); }
  function rect(s, x, y, w, h, v) { fillRGB(s, v); s.fillRect(x, y, w, h); }
  function poly(s, pts, v) { fillRGB(s, v); s.beginPath(); s.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) s.lineTo(pts[i], pts[i + 1]); s.closePath(); s.fill(); }
  function ell(s, x, y, rx, ry, v) { fillRGB(s, v); s.beginPath(); s.ellipse(x, y, rx, ry, 0, 0, 6.283); s.fill(); }
  function grain(s, w, h, r, k) { const d = s.getImageData(0, 0, w, h), p = d.data; for (let i = 0; i < p.length; i += 4) { const n = (r() - 0.5) * (k || 26); p[i] = p[i + 1] = p[i + 2] = K.clamp(p[i] + n, 0, 255); } s.putImageData(d, 0, 0); }
  // a person seen from the front, at x, feet at y, height hh
  function person(s, x, y, hh, v, r) {
    const hw = hh * 0.13;
    ell(s, x, y - hh * 0.9, hw * 0.75, hw * 0.9, v + 0.18);
    poly(s, [x - hw * 1.5, y, x - hw * 1.35, y - hh * 0.62, x - hw * 0.6, y - hh * 0.76, x + hw * 0.6, y - hh * 0.76, x + hw * 1.35, y - hh * 0.62, x + hw * 1.5, y], v);
    if (r && r() < 0.5) ell(s, x, y - hh * 0.98, hw * 0.8, hw * 0.45, v - 0.05);
  }
  const SCENES = {
    fire(s, w, h, r) {
      sky(s, w, h, 0.72, 0.9);
      // a column of smoke, dark at the roof and paler as it climbs and drifts left
      for (let i = 13; i >= 0; i--) { const t = i / 13; blob(s, w * (0.42 - t * 0.3) + Math.sin(t * 7) * w * 0.04 + r() * 5, h * (0.34 - t * 0.42), w * (0.07 + t * 0.16), h * (0.08 + t * 0.12), 0.2 + t * 0.45, 0.35); }
      // flame light at the roofline
      for (let i = 0; i < 4; i++) blob(s, w * (0.27 + i * 0.08) + r() * 4, h * 0.38, w * 0.05, h * 0.06, 0.97, 0.3);
      rect(s, w * 0.2, h * 0.38, w * 0.38, h * 0.62, 0.3);
      for (let fx = 0; fx < 4; fx++) for (let fy = 0; fy < 3; fy++) rect(s, w * (0.24 + fx * 0.085), h * (0.45 + fy * 0.15), w * 0.04, h * 0.08, fy === 0 && fx > 1 ? 0.95 : 0.1);
      rect(s, w * 0.58, h * 0.55, w * 0.3, h * 0.45, 0.55); rect(s, w * 0.58, h * 0.55, w * 0.3, h * 0.03, 0.2);
      s.strokeStyle = gray(0.12); s.lineWidth = Math.max(1, w / 70); s.beginPath(); s.moveTo(w * 0.95, h); s.lineTo(w * 0.62, h * 0.5); s.stroke();
      s.lineWidth = Math.max(1, w / 140); for (let k = 0; k < 8; k++) { const t = k / 8; s.beginPath(); s.moveTo(w * (0.95 - 0.33 * t) - 2, h * (1 - 0.5 * t)); s.lineTo(w * (0.95 - 0.33 * t) + 2, h * (1 - 0.5 * t) + 2); s.stroke(); }
      person(s, w * 0.64, h * 0.55, h * 0.12, 0.08, r);
      rect(s, 0, h * 0.92, w, h * 0.08, 0.35);
      grain(s, w, h, r);
    },
    council(s, w, h, r) {
      sky(s, w, h, 0.82, 0.6);
      rect(s, 0, 0, w, h * 0.12, 0.55);
      for (let i = 0; i < 6; i++) rect(s, w * (0.05 + i * 0.16), h * 0.12, w * 0.02, h * 0.42, 0.7);
      rect(s, w * 0.86, h * 0.1, w * 0.008, h * 0.4, 0.2); poly(s, [w * 0.868, h * 0.12, w * 0.95, h * 0.16, w * 0.868, h * 0.22], 0.45);
      for (let i = 0; i < 7; i++) { const x = w * (0.1 + i * 0.13); person(s, x, h * 0.72, h * 0.34, 0.15 + r() * 0.2, r); }
      rect(s, 0, h * 0.62, w, h * 0.08, 0.3); rect(s, 0, h * 0.7, w, h * 0.3, 0.22);
      for (let i = 0; i < 7; i++) ell(s, w * (0.1 + i * 0.13), h * 0.62, w * 0.012, h * 0.03, 0.05);
      grain(s, w, h, r);
    },
    soccer(s, w, h, r) {
      sky(s, w, h, 0.75, 0.85, 0.5); rect(s, 0, h * 0.5, w, h * 0.5, 0.55);
      for (let i = 0; i < 6; i++) rect(s, 0, h * (0.5 + i * 0.09), w, h * 0.045, 0.6);
      rect(s, 0, h * 0.4, w, h * 0.1, 0.35);
      s.strokeStyle = gray(0.97); s.lineWidth = Math.max(1.5, w / 60); s.strokeRect(w * 0.08, h * 0.2, w * 0.5, h * 0.42);
      s.lineWidth = 0.7; s.strokeStyle = gray(0.85); for (let i = 1; i < 12; i++) { s.beginPath(); s.moveTo(w * (0.08 + i * 0.042), h * 0.2); s.lineTo(w * (0.1 + i * 0.042), h * 0.62); s.stroke(); } for (let i = 1; i < 7; i++) { s.beginPath(); s.moveTo(w * 0.08, h * (0.2 + i * 0.06)); s.lineTo(w * 0.58, h * (0.2 + i * 0.06)); s.stroke(); }
      person(s, w * 0.3, h * 0.78, h * 0.42, 0.12, r); person(s, w * 0.72, h * 0.82, h * 0.48, 0.85, r); person(s, w * 0.86, h * 0.74, h * 0.36, 0.15, r);
      ell(s, w * 0.47, h * 0.5, w * 0.022, w * 0.022, 0.97);
      grain(s, w, h, r);
    },
    mill(s, w, h, r) {
      sky(s, w, h, 0.78, 0.92, 0.6);
      for (let i = 0; i < 7; i++) blob(s, w * (0.3 + i * 0.07), h * (0.15 - i * 0.02), w * (0.06 + i * 0.03), h * (0.06 + i * 0.02), 0.62 + i * 0.04);
      rect(s, w * 0.27, h * 0.1, w * 0.05, h * 0.45, 0.25); rect(s, w * 0.4, h * 0.2, w * 0.04, h * 0.35, 0.3);
      poly(s, [0, h * 0.6, 0, h * 0.42, w * 0.18, h * 0.42, w * 0.18, h * 0.36, w * 0.55, h * 0.36, w * 0.55, h * 0.45, w * 0.8, h * 0.45, w * 0.8, h * 0.4, w, h * 0.4, w, h * 0.6], 0.22);
      for (let i = 0; i < 12; i++) rect(s, w * (0.04 + i * 0.08), h * 0.47, w * 0.03, h * 0.04, 0.6);
      sky(s, w, h, 0, 0, 0); // no-op keeps the state simple
      const gr = s.createLinearGradient(0, h * 0.6, 0, h); gr.addColorStop(0, gray(0.5)); gr.addColorStop(1, gray(0.75)); s.fillStyle = gr; s.fillRect(0, h * 0.6, w, h * 0.4);
      for (let i = 0; i < 18; i++) rect(s, r() * w, h * (0.62 + r() * 0.36), w * (0.05 + r() * 0.15), 1, 0.88);
      rect(s, w * 0.6, h * 0.58, w * 0.04, h * 0.06, 0.15);
      grain(s, w, h, r);
    },
    river(s, w, h, r) {
      sky(s, w, h, 0.8, 0.9, 0.5);
      poly(s, [0, h * 0.5, w * 0.2, h * 0.38, w * 0.45, h * 0.44, w * 0.7, h * 0.34, w, h * 0.42, w, h * 0.55, 0, h * 0.55], 0.4);
      const gr = s.createLinearGradient(0, h * 0.55, 0, h); gr.addColorStop(0, gray(0.55)); gr.addColorStop(1, gray(0.7)); s.fillStyle = gr; s.fillRect(0, h * 0.55, w, h * 0.45);
      for (let i = 0; i < 22; i++) rect(s, r() * w, h * (0.58 + r() * 0.4), w * (0.04 + r() * 0.12), 1, 0.9);
      rect(s, w * 0.12, h * 0.3, w * 0.012, h * 0.45, 0.15); ell(s, w * 0.126, h * 0.3, w * 0.025, h * 0.02, 0.15);
      rect(s, w * 0.55, h * 0.45, w * 0.18, h * 0.06, 0.18); rect(s, w * 0.58, h * 0.4, w * 0.008, h * 0.06, 0.2);
      grain(s, w, h, r);
    },
    car(s, w, h, r) {
      sky(s, w, h, 0.85, 0.78, 0.4);
      poly(s, [0, h * 0.45, w, h * 0.38, w, h * 0.5, 0, h * 0.56], 0.35);
      for (let i = 0; i < 9; i++) blob(s, w * (0.05 + i * 0.11), h * 0.38, w * 0.06, h * 0.09, 0.2 + r() * 0.1);
      const gr = s.createLinearGradient(0, h * 0.5, 0, h); gr.addColorStop(0, gray(0.52)); gr.addColorStop(1, gray(0.68)); s.fillStyle = gr; s.fillRect(0, h * 0.5, w, h * 0.5);
      poly(s, [w * 0.3, h * 0.66, w * 0.36, h * 0.56, w * 0.58, h * 0.56, w * 0.66, h * 0.66], 0.12); rect(s, w * 0.38, h * 0.58, w * 0.08, h * 0.05, 0.55); rect(s, w * 0.48, h * 0.58, w * 0.08, h * 0.05, 0.55);
      for (let i = 0; i < 5; i++) rect(s, w * (0.28 + i * 0.09), h * 0.67, w * 0.07, 1, 0.92);
      person(s, w * 0.83, h * 0.5, h * 0.25, 0.1, r); person(s, w * 0.9, h * 0.49, h * 0.24, 0.18, r);
      s.strokeStyle = gray(0.15); s.lineWidth = 1; s.beginPath(); s.moveTo(w * 0.66, h * 0.6); s.lineTo(w * 0.8, h * 0.45); s.stroke();
      grain(s, w, h, r);
    },
    portrait(s, w, h, r) {
      const gr = s.createRadialGradient(w * 0.5, h * 0.4, 0, w * 0.5, h * 0.4, w * 0.7); gr.addColorStop(0, gray(0.85)); gr.addColorStop(1, gray(0.55)); s.fillStyle = gr; s.fillRect(0, 0, w, h);
      const cx = w * 0.5, hy = h * 0.4, hr = Math.min(w, h) * 0.2, coat = 0.12 + r() * 0.2, hair = r() < 0.4 ? 0.85 : 0.15 + r() * 0.25;
      poly(s, [w * 0.1, h, w * 0.18, h * 0.78, cx - hr * 0.9, h * 0.68, cx + hr * 0.9, h * 0.68, w * 0.82, h * 0.78, w * 0.9, h], coat);
      poly(s, [cx - hr * 0.35, h * 0.68, cx, h * 0.86, cx + hr * 0.35, h * 0.68], 0.92);
      rect(s, cx - hr * 0.32, hy + hr * 0.6, hr * 0.64, hr * 0.7, 0.62);
      ell(s, cx, hy, hr * 0.82, hr * 1.02, 0.72);
      blob(s, cx + hr * 0.3, hy - hr * 0.1, hr * 0.5, hr * 0.7, 0.82, 0.2);
      blob(s, cx - hr * 0.55, hy + hr * 0.1, hr * 0.35, hr * 0.7, 0.55, 0.2);
      fillRGB(s, hair); s.beginPath(); s.ellipse(cx, hy - hr * 0.45, hr * 0.88, hr * 0.62, 0, Math.PI, 0); s.fill();
      ell(s, cx - hr * 0.32, hy - hr * 0.05, hr * 0.12, hr * 0.06, 0.2); ell(s, cx + hr * 0.32, hy - hr * 0.05, hr * 0.12, hr * 0.06, 0.2);
      if (r() < 0.5) { s.strokeStyle = gray(0.1); s.lineWidth = Math.max(1, hr * 0.06); s.beginPath(); s.arc(cx - hr * 0.32, hy - hr * 0.05, hr * 0.2, 0, 6.283); s.moveTo(cx + hr * 0.52, hy - hr * 0.05); s.arc(cx + hr * 0.32, hy - hr * 0.05, hr * 0.2, 0, 6.283); s.stroke(); }
      rect(s, cx - hr * 0.25, hy + hr * 0.45, hr * 0.5, hr * 0.06, 0.35);
      ell(s, cx, hy + hr * 0.2, hr * 0.08, hr * 0.14, 0.6);
      grain(s, w, h, r, 18);
    },
    lab(s, w, h, r) {
      sky(s, w, h, 0.9, 0.75);
      for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) { const x = w * (0.08 + i * 0.2), y = h * (0.2 + k * 0.32); rect(s, x, y, w * 0.17, h * 0.26, 0.45); for (let b = 1; b < 6; b++) rect(s, x + b * w * 0.028, y, 1, h * 0.26, 0.85); ell(s, x + w * 0.07, y + h * 0.2, w * 0.03, h * 0.025, 0.95); }
      person(s, w * 0.82, h, h * 0.9, 0.93, r); ell(s, w * 0.82, h * 0.18, w * 0.05, h * 0.07, 0.6);
      rect(s, 0, h * 0.86, w, h * 0.14, 0.3);
      grain(s, w, h, r);
    },
    court(s, w, h, r) {
      sky(s, w, h, 0.88, 0.8);
      poly(s, [w * 0.1, h * 0.28, w * 0.5, h * 0.08, w * 0.9, h * 0.28], 0.55); rect(s, w * 0.1, h * 0.28, w * 0.8, h * 0.06, 0.4);
      for (let i = 0; i < 6; i++) { rect(s, w * (0.14 + i * 0.13), h * 0.34, w * 0.06, h * 0.42, 0.8); rect(s, w * (0.14 + i * 0.13) + w * 0.04, h * 0.34, w * 0.02, h * 0.42, 0.55); }
      rect(s, w * 0.1, h * 0.34, w * 0.8, h * 0.42, 0.25); for (let i = 0; i < 6; i++) { rect(s, w * (0.14 + i * 0.13), h * 0.34, w * 0.06, h * 0.42, 0.82); rect(s, w * (0.18 + i * 0.13), h * 0.34, w * 0.02, h * 0.42, 0.6); }
      for (let i = 0; i < 4; i++) rect(s, w * (0.06 - i * 0.02), h * (0.76 + i * 0.06), w * (0.88 + i * 0.04), h * 0.06, 0.7 - i * 0.08);
      person(s, w * 0.36, h * 0.98, h * 0.3, 0.1, r); person(s, w * 0.44, h * 0.97, h * 0.29, 0.2, r);
      grain(s, w, h, r);
    },
    podium(s, w, h, r) {
      sky(s, w, h, 0.5, 0.35);
      rect(s, w * 0.1, h * 0.08, w * 0.8, h * 0.3, 0.62);
      person(s, w * 0.5, h * 0.8, h * 0.7, 0.12, r);
      poly(s, [w * 0.32, h, w * 0.36, h * 0.6, w * 0.64, h * 0.6, w * 0.68, h], 0.4); rect(s, w * 0.34, h * 0.58, w * 0.32, h * 0.04, 0.55);
      for (let i = 0; i < 5; i++) { s.strokeStyle = gray(0.05); s.lineWidth = 1.2; s.beginPath(); s.moveTo(w * (0.44 + i * 0.03), h * 0.58); s.lineTo(w * (0.46 + i * 0.02), h * 0.46); s.stroke(); ell(s, w * (0.46 + i * 0.02), h * 0.45, w * 0.012, h * 0.02, 0.08); }
      for (let i = 0; i < 9; i++) ell(s, w * (0.05 + i * 0.11), h * 0.98, w * 0.05, h * 0.07, 0.05);
      grain(s, w, h, r);
    },
    records(s, w, h, r) {
      sky(s, w, h, 0.7, 0.85);
      for (let i = 0; i < 6; i++) blob(s, w * (0.5 + i * 0.04), h * (0.2 - i * 0.03), w * (0.1 + i * 0.03), h * 0.1, 0.45 + i * 0.07);
      rect(s, w * 0.15, h * 0.3, w * 0.7, h * 0.55, 0.42); poly(s, [w * 0.15, h * 0.3, w * 0.3, h * 0.22, w * 0.55, h * 0.3], 0.2);
      for (let i = 0; i < 5; i++) rect(s, w * (0.2 + i * 0.13), h * 0.4, w * 0.07, h * 0.14, i === 2 ? 0.05 : 0.15);
      for (let i = 0; i < 6; i++) rect(s, w * (0.05 + i * 0.07), h * (0.82 - (i % 2) * 0.06), w * 0.06, h * 0.06, 0.75);
      rect(s, 0, h * 0.88, w, h * 0.12, 0.3);
      grain(s, w, h, r);
    },
    flood(s, w, h, r) {
      sky(s, w, h, 0.65, 0.85, 0.5);
      for (let i = 0; i < 4; i++) rect(s, w * (0.05 + i * 0.24), h * (0.2 + (i % 2) * 0.06), w * 0.2, h * 0.4, 0.35 + i * 0.05);
      for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) rect(s, w * (0.08 + i * 0.24), h * (0.28 + k * 0.12), w * 0.05, h * 0.06, 0.8);
      const gr = s.createLinearGradient(0, h * 0.55, 0, h); gr.addColorStop(0, gray(0.6)); gr.addColorStop(1, gray(0.48)); s.fillStyle = gr; s.fillRect(0, h * 0.55, w, h * 0.45);
      for (let i = 0; i < 26; i++) rect(s, r() * w, h * (0.56 + r() * 0.42), w * (0.03 + r() * 0.1), 1, 0.85);
      rect(s, w * 0.7, h * 0.36, w * 0.01, h * 0.3, 0.1); rect(s, w * 0.66, h * 0.36, w * 0.09, h * 0.05, 0.92); rect(s, w * 0.67, h * 0.375, w * 0.07, h * 0.02, 0.2);
      grain(s, w, h, r);
    },
    map(s, w, h, r) {
      rect(s, 0, 0, w, h, 0.92);
      s.strokeStyle = gray(0.55); s.lineWidth = 0.6; for (let i = 0; i < 14; i++) { s.beginPath(); for (let x = 0; x <= w; x += 4) { const y = h * (0.1 + i * 0.07) + Math.sin(x / w * 5 + i) * h * 0.03; if (!x) s.moveTo(x, y); else s.lineTo(x, y); } s.stroke(); }
      s.fillStyle = gray(0.62); s.beginPath(); s.moveTo(0, h * 0.62); s.bezierCurveTo(w * 0.3, h * 0.5, w * 0.5, h * 0.85, w, h * 0.7); s.lineTo(w, h * 0.84); s.bezierCurveTo(w * 0.5, h * 0.98, w * 0.3, h * 0.64, 0, h * 0.76); s.fill();
      s.strokeStyle = gray(0.05); s.lineWidth = 1.6; s.setLineDash([4, 3]); s.beginPath(); s.arc(w * 0.72, h * 0.74, h * 0.24, 0, 6.283); s.stroke(); s.setLineDash([]);
      rect(s, w * 0.71, h * 0.72, w * 0.03, w * 0.03, 0.05);
      s.lineWidth = 2.2; s.beginPath(); s.moveTo(w * 0.25, h * 0.3); s.lineTo(w * 0.62, h * 0.7); s.stroke();
      ell(s, w * 0.25, h * 0.3, w * 0.025, w * 0.025, 0.1);
      s.lineWidth = 1; s.setLineDash([2, 2]); s.beginPath(); s.moveTo(w * 0.1, h * 0.2); s.lineTo(w * 0.52, h * 0.82); s.stroke(); s.setLineDash([]);
    },
    press(s, w, h, r) {
      sky(s, w, h, 0.3, 0.5);
      for (let i = 0; i < 3; i++) { ell(s, w * (0.2 + i * 0.3), h * 0.5, h * 0.22, h * 0.22, 0.25); ell(s, w * (0.2 + i * 0.3), h * 0.5, h * 0.08, h * 0.08, 0.6); }
      rect(s, 0, h * 0.46, w, h * 0.07, 0.88);
      person(s, w * 0.85, h, h * 0.6, 0.12, r);
      grain(s, w, h, r);
    }
  };

  // ---- the press hall: rollers turn, the web runs, papers fold out onto the stack
  function drawPress(C, w, h, t, head) {
    const g = C.g, k = Math.min(1, t / 0.4), out = Math.max(0, (t - 2.3) / 0.4), sp = Math.min(1, t / 0.8) * 9;
    g.globalAlpha = 1 - out;
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#24211d'); bg.addColorStop(1, '#3a342c'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const u = Math.min(w, h * 1.6) / 10, cx = w / 2, cy = h * 0.45;
    g.fillStyle = 'rgba(255,220,150,.07)'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(w * (0.15 + i * 0.25), 0); g.lineTo(w * (0.05 + i * 0.25), h); g.lineTo(w * (0.25 + i * 0.25), h); g.lineTo(w * (0.18 + i * 0.25), 0); g.fill(); }
    // the paper web
    const web = [[cx - u * 4.4, cy + u * 1.2], [cx - u * 2.2, cy - u * 0.9], [cx, cy + u * 0.9], [cx + u * 2.2, cy - u * 0.9], [cx + u * 3.6, cy + u * 1.6]];
    g.strokeStyle = '#ede6d6'; g.lineWidth = u * 0.42; g.lineJoin = 'round'; g.beginPath(); web.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
    g.strokeStyle = 'rgba(30,28,24,.35)'; g.lineWidth = 1; g.setLineDash([u * 0.3, u * 0.25]); g.lineDashOffset = -t * sp * u; g.beginPath(); web.forEach((p, i) => (i ? g.lineTo(p[0], p[1] - u * 0.08) : g.moveTo(p[0], p[1] - u * 0.08))); g.stroke(); g.beginPath(); web.forEach((p, i) => (i ? g.lineTo(p[0], p[1] + u * 0.08) : g.moveTo(p[0], p[1] + u * 0.08))); g.stroke(); g.setLineDash([]);
    // the roll and the cylinders
    const roller = (x, y, r, dir) => { g.fillStyle = '#5b544a'; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); g.strokeStyle = '#1b1915'; g.lineWidth = 2; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.18)'; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + t * sp * dir * 0.6; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.25, y + Math.sin(a) * r * 0.25); g.lineTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9); g.stroke(); } g.fillStyle = '#9c9284'; g.beginPath(); g.arc(x, y, r * 0.18, 0, 6.283); g.fill(); };
    g.fillStyle = '#e7dfcd'; g.beginPath(); g.arc(cx - u * 4.4, cy + u * 1.2 - u * 0.1, u * 1.15, 0, 6.283); g.fill(); g.strokeStyle = '#b5ab98'; for (let i = 1; i < 6; i++) { g.beginPath(); g.arc(cx - u * 4.4, cy + u * 1.1, u * 0.2 * i, 0, 6.283); g.stroke(); }
    roller(cx - u * 2.2, cy - u * 1.55, u * 0.62, 1); roller(cx - u * 2.2, cy - u * 0.25, u * 0.62, -1);
    roller(cx, cy + u * 0.25, u * 0.62, -1); roller(cx, cy + u * 1.55, u * 0.62, 1);
    roller(cx + u * 2.2, cy - u * 1.55, u * 0.62, 1); roller(cx + u * 2.2, cy - u * 0.25, u * 0.62, -1);
    // the stack of folded papers
    const n = Math.floor(Math.max(0, t - 0.6) * 6), sx = cx + u * 3.4, sy = h * 0.88;
    for (let i = 0; i < Math.min(n, 10); i++) { g.fillStyle = i % 2 ? '#e9e2d1' : '#f2ecdf'; g.fillRect(sx - u * 0.2 + (i % 3) * 2, sy - i * u * 0.09, u * 1.8, u * 0.09); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(sx - u * 0.2 + (i % 3) * 2, sy - i * u * 0.09 + u * 0.085, u * 1.8, 1); }
    const top = sy - Math.min(n, 10) * u * 0.09 - u * 1.2;
    g.fillStyle = '#f3eee2'; g.fillRect(sx - u * 0.1, top, u * 1.7, u * 1.2); g.fillStyle = '#1b1a17'; g.fillRect(sx, top + u * 0.1, u * 1.5, u * 0.05);
    g.font = '700 ' + Math.max(7, Math.round(u * 0.17)) + 'px Georgia, serif'; g.textBaseline = 'top'; g.fillText((head || '').slice(0, 24), sx, top + u * 0.22, u * 1.5);
    g.fillStyle = 'rgba(27,26,23,.4)'; for (let i = 0; i < 5; i++) g.fillRect(sx, top + u * (0.5 + i * 0.13), u * 1.5 * (i === 4 ? 0.6 : 1), 1.5);
    g.globalAlpha = k * (1 - out); g.fillStyle = '#f0e7d3'; g.font = 'italic ' + Math.round(Math.max(13, u * 0.3)) + 'px Georgia, serif'; g.textAlign = 'center'; g.fillText('The press is running', cx, h * 0.08); g.textAlign = 'left';
    g.globalAlpha = 1;
  }

  Cade.registerWidget({
    name: 'Last Edition',
    description: 'Night editor of a small city paper: cut each breaking story to fit the front page without bending a fact, then read the morning’s corrections — a season of 45 stories and four endings',
    icon: '🗞️',
    tags: 'game,words,news,editing,reading,story,newspaper,journalism,press,deadline,corrections,mystery',
    open
  });
})();
