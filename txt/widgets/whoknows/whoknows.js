/* Who Knows What? — when each character learns each secret, and the lines that give it away too soon.
 * A project has characters (and the Reader), facts with their key words, the scenes of a story in reading order
 * (each with its own story time, for flashbacks) and events: who learns, suspects, gets wrong, forgets or pretends
 * not to know what, where and how. The checker reads the story, finds who says what and flags the slips.
 * The story itself is never kept: only short anchors (a quote and what is around it).
 * Rules need no page: node txt/widgets/whoknows/whoknows.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // Words
  // =========================================================================
  const STATES = ['knows', 'suspects', 'wrong', 'forgets', 'pretends'];
  const HOWS = ['told', 'overheard', 'saw', 'read', 'guessed', 'always'];
  const PRONOUNS = ['he', 'she', 'they', 'it', ''];
  const SAY = 'said say says saying asked asks ask asking replied replies answered answers whispered whispers shouted shouts yelled yells called calls cried cries muttered mutters murmured murmurs snapped snaps added adds told tells explained explains began continued insisted insists admitted admits agreed agrees warned warns offered offers demanded demands protested sighed sighs laughed laughs breathed hissed growled groaned grumbled mumbled repeated repeats suggested wondered announced declared observed remarked conceded countered pressed prompted interrupted objected lied teased joked barked roared sang exclaimed stammered stuttered blurted ventured mused noted pleaded begged promised read reads recited corrected confessed shrugged smiled grinned whimpered sobbed screamed spat chuckled scoffed retorted responded responds went';
  const SAYS = new Set(SAY.split(' '));
  const SAYALT = SAY.split(' ').join('|');
  const DASH_TAG = new RegExp('[,?!.…](?=\\s+(?:(?:' + SAYALT + ')\\b|(?:[A-Z][a-z]+(?:\\s+[A-Z][a-z]+)?|he|she|they|I)\\s+(?:' + SAYALT + ')\\b))');
  const AUX = new Set('was were is had has kept finally just then also only still quickly quietly softly slowly suddenly'.split(' '));
  const NEG = new Set('not no never nobody nothing without none nor neither cannot'.split(' '));
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const letter = i => (i < 26 ? LETTERS[i] : LETTERS[Math.floor(i / 26) - 1] + LETTERS[i % 26]);
  const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const norm = s => String(s || '').replace(/[’‘`]/g, "'").replace(/[“”]/g, '"');

  // the stem of a word: "heirs" "heir's" → heir, "inherited" → inherit, "running" → run
  function stem(w) {
    w = w.toLowerCase().replace(/'s$|'$/, '');
    if (w.length > 4 && /ies$/.test(w)) return w.slice(0, -3) + 'y';
    if (w.length > 4 && /(ss|x|ch|sh)es$/.test(w)) return w.slice(0, -2);
    if (w.length > 5 && /ing$/.test(w)) { w = w.slice(0, -3); return /([b-df-hj-np-tv-z])\1$/.test(w) ? w.slice(0, -1) : w; }
    if (w.length > 4 && /ed$/.test(w)) { w = w.slice(0, -2); return /([b-df-hj-np-tv-z])\1$/.test(w) ? w.slice(0, -1) : w; }
    if (w.length > 3 && /[^su]s$/.test(w)) return w.slice(0, -1);
    return w;
  }
  const WORD = /[A-Za-z0-9\u00C0-\u024F]+(?:['’][A-Za-z]+)*/g;
  function words(s, base) {                                       // → [{ w, s (stem), at, end }]
    const out = []; let m; WORD.lastIndex = 0;
    while ((m = WORD.exec(s))) { const w = norm(m[0]).toLowerCase(); out.push({ w, s: stem(w), at: base + m.index, end: base + m.index + m[0].length }); }
    return out;
  }
  function near(a, b) {                                           // one letter apart
    if (a === b) return true;
    const la = a.length, lb = b.length; if (Math.abs(la - lb) > 1) return false;
    let i = 0, j = 0, d = 0;
    while (i < la && j < lb) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (la > lb) i++; else if (lb > la) j++; else { i++; j++; } }
    return d + (la - i) + (lb - j) <= 1;
  }

  // =========================================================================
  // Anchors: a place in a text that is found again after edits (a quote and its surroundings)
  // =========================================================================
  function anchor(text, from, to) {
    from = K.clamp(from | 0, 0, text.length); to = K.clamp(to == null ? from + 40 : to | 0, from, text.length);
    const end = Math.min(to, from + 48);
    return { q: text.slice(from, end), b: text.slice(Math.max(0, from - 20), from), f: text.slice(end, end + 20), at: from, n: to - from };
  }
  function resolve(text, a) {                                     // → { from, to } or null
    if (!a || typeof a.q !== 'string') return null;
    const q = a.q, b = a.b || '', f = a.f || '', n = a.n || q.length;
    const score = i => { let s = 0; for (let k = 1; k <= b.length && text[i - k] === b[b.length - k]; k++) s++; for (let k = 0; k < f.length && text[i + q.length + k] === f[k]; k++) s++; return s * 4 - Math.min(40, Math.abs(i - (a.at || 0)) / 500); };
    if (q.length >= 3) {
      let best = -1, bs = -1e9, i = text.indexOf(q), seen = 0;
      while (i >= 0 && seen++ < 400) { const s = score(i); if (s > bs) { bs = s; best = i; } i = text.indexOf(q, i + 1); }
      if (best >= 0) return { from: best, to: Math.min(text.length, best + Math.max(n, q.length)) };
    }
    // the quote was edited: between what stood before and after it
    if (b.length >= 8 && f.length >= 8) {
      let i = text.indexOf(b), tries = 0;
      while (i >= 0 && tries++ < 50) { const j = text.indexOf(f, i + b.length); if (j >= 0 && j - (i + b.length) <= q.length + 160) return { from: i + b.length, to: j }; i = text.indexOf(b, i + 1); }
    }
    // the start of the quote is still there
    if (q.length >= 16) { const h = q.slice(0, 16), i = text.indexOf(h); if (i >= 0) return { from: i, to: Math.min(text.length, i + n) }; }
    return null;
  }

  // =========================================================================
  // Scenes: headings, "Chapter …", *** / --- / # lines, and the cuts made by hand
  // =========================================================================
  const HEAD = /^\s{0,3}#{1,6}\s+(\S.*?)\s*#*\s*$/, CHAPTER = /^\s*(?:chapter|part|book|prologue|epilogue|interlude|act)\b[^\n]{0,50}$/i;
  const RULE = /^\s*(?:(?:\*\s*){3,}|(?:-\s*){3,}|(?:_\s*){3,}|(?:=\s*){3,}|(?:~\s*){3,}|(?:•\s*){3,}|#|§|\[scene\])\s*$/i;
  const WCH = new Uint8Array(592); for (let c = 0; c < 592; c++) WCH[c] = (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c >= 192 ? 1 : 0;
  // words between a and b, without making arrays (a long book counts fast)
  function countWords(t, a, b) {
    let n = 0, inW = 0;
    for (let i = a; i < b; i++) { const c = t.charCodeAt(i), w = c < 592 ? WCH[c] : 0; if (w > inW) n++; inW = w; }
    return n;
  }
  function lineList(text) { const out = []; let at = 0; for (const l of text.split('\n')) { out.push({ from: at, to: at + l.length, t: l }); at += l.length + 1; } return out; }
  function scenesOf(text, mode, cuts) {
    mode = mode || 'auto';
    const lines = lineList(text), marks = [];
    const add = cut => lines.find(l => cut >= l.from && cut < l.to) || lines.find(l => cut >= l.from && cut <= l.to + 1);
    const forced = new Set(), joined = new Set();
    (cuts || []).forEach(c => { const l = add(c.pos); if (l) (c.j ? joined : forced).add(l.from); });
    lines.forEach((l, i) => {
      let kind = '', title = '';
      const h = HEAD.exec(l.t);
      if (h && mode !== 'rules' && mode !== 'hand') { kind = 'head'; title = h[1].replace(/[*_`]/g, ''); }
      else if (CHAPTER.test(l.t) && l.t.trim().length <= 60 && (!lines[i - 1] || !lines[i - 1].t.trim()) && mode !== 'rules' && mode !== 'hand') { kind = 'head'; title = l.t.trim(); }
      else if (RULE.test(l.t) && mode !== 'headings' && mode !== 'hand') kind = 'rule';
      if (forced.has(l.from) && !kind) kind = 'cut';
      if (kind && joined.has(l.from)) kind = '';
      if (kind) marks.push({ at: l.from, body: kind === 'cut' ? l.from : l.to + 1, title, kind });
    });
    const out = [], wordsIn = (a, b) => countWords(text, a, b);
    let pending = null;
    const first = marks.length ? marks[0].at : text.length;
    if (wordsIn(0, first) > 0) out.push({ from: 0, body: 0, to: first, title: '', kind: 'open' });
    marks.forEach((m, i) => {
      const end = i + 1 < marks.length ? marks[i + 1].at : text.length;
      const w = wordsIn(m.body, end);
      if (!w) { if (!pending || m.title) pending = Object.assign({}, m, pending && !m.title ? { title: pending.title } : null); if (pending && !pending.at0) pending.at0 = (pending.at0 != null ? pending.at0 : m.at); return; }
      const s = { from: pending ? Math.min(pending.at0 != null ? pending.at0 : pending.at, m.at) : m.at, body: m.body, to: end, title: m.title || (pending && pending.title) || '', kind: m.kind, words: w };
      pending = null; out.push(s);
    });
    if (!out.length) out.push({ from: 0, body: 0, to: text.length, title: '', kind: 'open' });
    out.forEach((s, i) => {
      s.i = i; if (s.words == null) s.words = wordsIn(s.body, s.to);
      if (!s.title) { const l = text.slice(s.body, s.to).split('\n').find(x => x.trim()) || ''; s.snip = l.trim().replace(/^[>#*\s]+/, '').replace(/[*_`]+/g, '').slice(0, 48); }
    });
    return out;
  }

  // =========================================================================
  // Speech in a paragraph: [[from, to], …] of what is said (without the quote marks)
  // =========================================================================
  const OPENP = /[\s([{\u2014\u2013\-"“'‘/]/, CLOSEP = /[\s)\]}.,;:!?\u2014\u2013\-"”'’…]/;
  const isL = ch => !!ch && /[A-Za-z0-9\u00C0-\u024F]/.test(ch);
  function quoteStyle(text) {
    const s = text.length > 300000 ? text.slice(0, 300000) : text;
    const dbl = (s.match(/[“”"]/g) || []).length;
    const sgl = (s.match(/(^|[\s(\u2014])['‘](?=[A-Za-z])/gm) || []).length - (s.match(/(^|\s)['‘](?:em|tis|twas|cause|til|n|round)\b/gim) || []).length;
    const dash = (s.match(/^\s*(?:\u2014|\u2013|--)\s*\S/gm) || []).length;
    if (dash && (dash >= 3 || !dbl) && dash * 2 > Math.max(dbl / 2, sgl)) return 'dash';
    if (sgl > dbl * 0.75 + 2 || (sgl && !dbl)) return 'single';
    return 'double';
  }
  function speechIn(p, style) {                                      // p: the paragraph's text → { spans, open, starts }
    const spans = []; let open = false, at = -1;
    const starts = /^\s*["“'‘\u2014\u2013]/.test(p) || /^\s*--/.test(p);
    if (style === 'dash') {
      const m = /^\s*(?:\u2014|\u2013|--)\s*/.exec(p);
      if (!m) return { spans, open: false, starts: false };
      let i = m[0].length, speech = true; const re = /\s*(?:\u2014|\u2013|--)\s*/g; re.lastIndex = i; let x;
      while ((x = re.exec(p))) { if (speech) spans.push([i, x.index]); i = x.index + x[0].length; speech = !speech; }
      if (speech && i < p.length) {
        // "— Come in, said Anna." : the tag after the line has no dash of its own
        const t = DASH_TAG.exec(p.slice(i));
        spans.push([i, t ? i + t.index + 1 : p.length]);
      }
      return { spans: spans.filter(s => s[1] > s[0]), open: false, starts: true };
    }
    const single = style === 'single';
    for (let i = 0; i < p.length; i++) {
      const c = p[i], prev = p[i - 1], next = p[i + 1];
      if (!single) {
        if (c === '“' && !open) { open = true; at = i + 1; }
        else if (c === '”' && open) { spans.push([at, i]); open = false; }
        else if (c === '"') { if (open) { spans.push([at, i]); open = false; } else { open = true; at = i + 1; } }
      } else if (c === '‘' || c === "'" || c === '’') {
        const between = isL(prev) && isL(next);
        if (between) continue;                                       // don't, Arno's
        if (!open && c !== '’' && (i === 0 || OPENP.test(prev)) && next && !/\s/.test(next)) { open = true; at = i + 1; }
        else if (open && c !== '‘' && prev && !/\s/.test(prev) && (!next || CLOSEP.test(next))) { spans.push([at, i]); open = false; }
      }
    }
    if (open) spans.push([at, p.length]);
    return { spans: spans.filter(s => s[1] > s[0]), open, starts };
  }

  // =========================================================================
  // A project, made ready for reading: names, pronouns, keys
  // =========================================================================
  function prepare(P) {
    const chars = P.chars || [], facts = P.facts || [];
    const names = [];                                                 // [alias, char id, capitalized]
    chars.forEach(c => { if (c.reader) return; [c.name].concat(c.al || []).forEach(a => { a = String(a || '').trim(); if (a && a.toLowerCase() !== 'i') names.push([a, c.id, /^[A-Z\u00C0-\u00DE]/.test(a)]); }); });
    names.sort((a, b) => b[0].length - a[0].length);
    const who = {};
    names.forEach(n => { who[n[0]] = n[1]; who[n[0].toLowerCase()] = who[n[0].toLowerCase()] || n[1]; });
    const narr = (chars.find(c => c.narr && !c.reader) || {}).id || null;
    const pron = {}; chars.forEach(c => { pron[c.id] = c.pr || ''; });
    const keys = [], first = new Map(), pre = [];
    facts.forEach(f => (f.keys || []).forEach(k => {
      const toks = (norm(k).toLowerCase().match(/[a-z0-9\u00C0-\u024F]+(?:'[a-z]+)*\*?/g) || []).map(t => (/\*$/.test(t) ? { p: t.slice(0, -1) } : { s: stem(t), w: t }));
      if (!toks.length || (toks[0].p != null && toks[0].p.length < 2)) return;
      const key = { f: f.id, toks, raw: k };
      keys.push(key);
      if (toks[0].p != null) pre.push(key); else { const l = first.get(toks[0].s) || []; l.push(key); first.set(toks[0].s, l); }
    }));
    const long = keys.filter(k => k.toks.length === 1 && k.toks[0].s && k.toks[0].w.length >= 5);
    return { chars, facts, names, who, narr, pron, keys, first, pre, long, ids: new Set(chars.map(c => c.id)) };
  }

  // characters named in a piece of text: [{ at, end, c }]
  function mentions(Q, s, base) {
    const out = []; if (!Q.reNames) return out;
    Q.reNames.forEach(([re, ci]) => { re.lastIndex = 0; let m; while ((m = re.exec(s))) { const a = m.index + m[0].length - m[1].length; out.push({ at: base + a, end: base + a + m[1].length, c: Q.who[ci ? m[1].toLowerCase().replace(/\s+/g, ' ') : m[1].replace(/\s+/g, ' ')] || Q.who[m[1].replace(/\s+/g, ' ').replace(/\.?$/, '')] || Q.who[m[1].toLowerCase()] }); if (re.lastIndex === m.index) re.lastIndex++; } });
    out.sort((a, b) => a.at - b.at || b.end - a.end);
    return out.filter((m, i) => m.c && !(i && out[i - 1].end > m.at && out[i - 1].at <= m.at && out[i - 1] !== m && (out[i - 1].end - out[i - 1].at) >= (m.end - m.at)));
  }
  function compileNames(Q) {
    const caps = Q.names.filter(n => n[2]), lows = Q.names.filter(n => !n[2]);
    const alt = list => list.map(n => escRe(n[0]).replace(/\\\./g, '\\.?').replace(/ /g, '\\s+')).join('|');
    Q.reNames = [];
    if (caps.length) Q.reNames.push([new RegExp('(?:^|[^A-Za-z\u00C0-\u024F])(' + alt(caps) + ')(?![A-Za-z\u00C0-\u024F])', 'g'), 0]);
    if (lows.length) Q.reNames.push([new RegExp('(?:^|[^A-Za-z\u00C0-\u024F])(' + alt(lows) + ')(?![A-Za-z\u00C0-\u024F])', 'gi'), 1]);
    const nm = '(' + [caps.length ? alt(caps) : null, lows.length ? alt(lows) : null].filter(Boolean).concat(['(?!(?:' + [...NOT_NAME].join('|') + ')\\b)[A-Z][a-z]+(?:\\s+(?!(?:' + [...NOT_NAME].join('|') + ')\\b)[A-Z][a-z]+)?', 'he', 'she', 'they', 'I', 'we', 'He', 'She', 'They', 'We']).join('|') + ')';
    const v = '(' + SAY.split(' ').join('|') + ')';
    const aux = '(?:(?:was|were|is|had|has|kept|finally|just|then|also|only|still|\\w+ly)\\s+){0,2}';
    // after the quote: "…," Tom said / said Tom / he asked / Tom was saying
    Q.tagAfter = new RegExp('^[\\s,.;:!?\u2014\u2013-]*(?:(?:then|and|but|so)\\s+)?' + nm + "(?:'s\\s+voice)?\\s+" + aux + v + '\\b');
    Q.tagAfter2 = new RegExp('^[\\s,.;:!?\u2014\u2013-]*' + v + '\\s+(?:\\w+ly\\s+)?' + nm + '(?![A-Za-z])');
    // before the quote: Tom said, "…" / Then Mara asked: "…"
    Q.tagBefore = new RegExp(nm + '\\s+' + aux + v + '(?:\\s+[\\w\']+){0,3}\\s*[,:]?\\s*$');
    Q.tagBefore2 = new RegExp(v + '\\s+(?:\\w+ly\\s+)?' + nm + '(?:\\s+[\\w\']+){0,3}\\s*[,:]?\\s*$');
  }
  const PRON_OF = { he: 'he', him: 'he', she: 'she', her: 'she', they: 'they', i: 'i', we: 'we' };
  const NOT_NAME = new Set('He She They It I We You The Then And But So When While After Before Somebody Nobody Everyone Someone This That There Here What Who Why How Yes No Oh Well'.split(' '));

  // =========================================================================
  // Reading a story: who says what, and what of the facts it touches
  // =========================================================================
  // opts: { quotes: 'auto' | 'double' | 'single' | 'dash', breaks, cuts: [{ pos, j }], thoughts, strict }
  // yields now and then (slices for the page); the result is the generator's return value
  function* read(text, P, opts) {
    opts = opts || {};
    text = String(text || '').replace(/\r\n?/g, '\n');
    const Q = prepare(P); compileNames(Q);
    const style = !opts.quotes || opts.quotes === 'auto' ? quoteStyle(text) : opts.quotes;
    let clock = Date.now(), slices = 0;
    const scenes = scenesOf(text, opts.breaks, opts.cuts);
    yield ++slices; clock = Date.now();
    const lines = [], narr = [], unknown = {}, said = {};
    for (const sc of scenes) {
      const body = text.slice(sc.body, sc.to), pars = lineList(body).filter(l => l.t.trim());
      let lastMentions = [], conv = [], quiet = 0, prevQuoteOpen = false, prevSp = null, prevLead = null;
      const seen = [];                                              // char mentions in this scene so far: [{ at, c }]
      for (let pi = 0; pi < pars.length; pi++) {
        const pl = pars[pi], base = sc.body + pl.from, raw = pl.t;
        if (/^\s*>/.test(raw) || /^\s*#/.test(raw)) { narr.push({ sc: sc.i, from: base, to: base + raw.length, kind: 'narration' }); quiet += 20; seen.push(...mentions(Q, raw, base)); prevQuoteOpen = false; continue; }
        const sp = speechIn(raw, style);
        // narration pieces between the speech
        const pieces = []; let at = 0;
        sp.spans.forEach(s => { const a = style === 'dash' ? s[0] : s[0] - 1, z = style === 'dash' ? s[1] : s[1] + 1; if (a > at) pieces.push([at, a]); at = Math.min(raw.length, z); });
        if (at < raw.length) pieces.push([at, raw.length]);
        const ms = mentions(Q, raw, base).filter(m => !sp.spans.some(s => m.at - base >= s[0] && m.at - base < s[1]));
        if (!sp.spans.length) {
          narr.push({ sc: sc.i, from: base, to: base + raw.length, kind: 'narration' });
          seen.push(...ms);
          const wc = (raw.match(/\S+/g) || []).length; quiet += wc;
          if (quiet > 60) { conv = []; }
          // a lead-in: the last sentence's subject may be the one who speaks next
          const sents = sentences(raw);
          prevLead = subjectOf(Q, sents[sents.length - 1], base + raw.length - sents[sents.length - 1].length, seen, prevSp);
          prevQuoteOpen = false; prevSp = null;
          continue;
        }
        // who says it
        let who = null, conf = 0, via = '', name = '';
        const take = (c, k, how, nm) => { if (k > conf) { if (c && c[0] === '?') { nm = c.slice(1); c = null; } who = c; conf = k; via = how; name = nm || ''; } };
        sp.spans.forEach((s, si) => {
          const after = raw.slice(s[1] + (style === 'dash' ? 0 : 1), si + 1 < sp.spans.length ? sp.spans[si + 1][0] : raw.length);
          const before = raw.slice(si ? sp.spans[si - 1][1] + (style === 'dash' ? 0 : 1) : 0, style === 'dash' ? s[0] : s[0] - 1);
          const afterAt = base + s[1] + 1, beforeAt = base + (si ? sp.spans[si - 1][1] + 1 : 0);
          const sa = sentences(after), sentA = sa[0] || '', sentB = sentences(before).pop() || '';
          let m = Q.tagAfter.exec(sentA) || Q.tagBefore.exec(sentB);
          let nm = m && m[1], how = 'tag';
          if (!m) { m = Q.tagAfter2.exec(sentA) || Q.tagBefore2.exec(sentB); nm = m && m[2]; }
          if (nm) {
            const pr = PRON_OF[nm.toLowerCase()];
            if (pr) { const c = byPronoun(Q, pr, seen.concat(ms.filter(x => x.at < base + s[0])), conv, prevSp, beforeAt); if (c) take(c, pr === 'i' ? 0.92 : 0.82, 'pronoun'); }
            else { const c = lookup(Q, nm); if (c) take(c, 0.96, 'tag'); else if (!NOT_NAME.has(nm.split(/\s+/)[0])) take(null, 0.9, 'unknown', nm.replace(/\s+/g, ' ')); }
          }
          // a beat: "Tom set down his cup." beside the quote
          if (conf < 0.7) {
            let sub = subjectOf(Q, sentA.replace(/^[\s,.;:!?\u2014\u2013-]+/, ''), afterAt, seen.concat(ms), prevSp) || (si === 0 ? subjectOf(Q, sentB, beforeAt + before.length - sentB.length, seen, prevSp) : null);
            if (!sub && si === 0) { const all = sentences(before); for (let q = all.length - 1; q >= 0 && !sub; q--) sub = subjectOf(Q, all[q], beforeAt, seen.concat(ms.filter(x => x.at < beforeAt + before.length)), prevSp); }
            if (sub) take(sub.c, sub.pr ? 0.66 : 0.74, 'beat');
          }
        });
        if (!conf && sp.starts && prevQuoteOpen && prevSp) take(prevSp, 0.9, 'continued');
        if (!conf && !name) {
          // turns: A, B, A, B …
          const known = conv.filter(Boolean);
          const last = known[known.length - 1], other = known.slice().reverse().find(x => x !== last);
          if (last && other) take(other, 0.62, 'turn');
          else if (last) { const o = seen.slice().reverse().find(m => m.c !== last && !(P.chars.find(c => c.id === m.c) || {}).reader); if (o) take(o.c, 0.55, 'turn'); }
          else if (prevLead) take(prevLead.c, 0.5, 'lead');
        }
        if (who && Q.narr === who && via === 'unknown') who = null;
        const line = { sc: sc.i, par: base, from: base + sp.spans[0][0], to: base + sp.spans[sp.spans.length - 1][1], spans: sp.spans.map(s => [base + s[0], base + s[1]]), c: who, conf, via, name };
        lines.push(line);
        if (who) said[who] = (said[who] || 0) + 1; else if (name) unknown[name] = (unknown[name] || 0) + 1;
        seen.push(...ms); if (who) seen.push({ at: base + raw.length, c: who, spoke: true });
        conv.push(who || (name ? '?' + name : null)); quiet = 0; prevSp = who; prevLead = null;
        prevQuoteOpen = sp.open;
        // narration around the speech (for thoughts and the point of view)
        pieces.forEach(x => { if (x[1] - x[0] > 3) narr.push({ sc: sc.i, from: base + x[0], to: base + x[1], kind: 'narration' }); });
        if (Date.now() - clock > 8) { yield ++slices; clock = Date.now(); }
      }
      if (Date.now() - clock > 8) { yield ++slices; clock = Date.now(); }
    }
    // what each line touches
    const touches = [];
    for (const l of lines) {
      l.spans.forEach(s => touch(Q, text, s[0], s[1], opts.strict === 'thorough').forEach(t => { t.line = l; touches.push(t); }));
      if (Date.now() - clock > 8) { yield ++slices; clock = Date.now(); }
    }
    const thoughts = [];
    if (opts.thoughts) {
      for (const n of narr) {
        if (Date.now() - clock > 8) { yield ++slices; clock = Date.now(); }
        const s = text.slice(n.from, n.to), re = /(^|[^*_\w])([*_])(?!\s)([^*_\n]{2,300}?)\2(?![*_\w])/g; let m;
        const it = [];
        while ((m = re.exec(s))) it.push([n.from + m.index + m[1].length + 1, n.from + m.index + m[1].length + 1 + m[3].length]);
        it.forEach(x => touch(Q, text, x[0], x[1], opts.strict === 'thorough').forEach(t => { t.thought = 1; t.sc = n.sc; thoughts.push(t); }));
        touch(Q, text, n.from, n.to, opts.strict === 'thorough').forEach(t => { if (!it.some(x => t.from >= x[0] && t.from < x[1])) { t.sc = n.sc; thoughts.push(t); } });
      }
    }
    return { text, style, scenes, lines, touches, thoughts, unknown, said, Q, ms: 0 };
  }
  // sentences, kept whole (no lookbehind: older iPhones)
  const ABBR = /(?:^|[^A-Za-z])(?:Mr|Mrs|Ms|Dr|St|Prof|Mt|Sr|Jr|Capt|Col|Gen|Lt|Sgt|Rev)\.$/;
  function sentences(s) { const out = []; let a = 0; const re = /[.!?]+["”'’)]*\s+/g; let m; while ((m = re.exec(s))) { if (m[0].trim() === '.' && ABBR.test(s.slice(Math.max(0, m.index - 6), m.index + 1))) continue; out.push(s.slice(a, m.index + m[0].length - (m[0].length - m[0].trimEnd().length))); a = m.index + m[0].length; } out.push(s.slice(a)); return out.filter((x, i) => x.trim() || (i === 0 && out.length === 1)); }
  function lookup(Q, nm) { nm = nm.replace(/\s+/g, ' '); return Q.who[nm] || Q.who[nm.toLowerCase()] || Q.who[nm.replace(/\.$/, '')] || null; }
  // "Tom set down his cup" → Tom; "He went back up" → the last he
  function subjectOf(Q, s, at, seen, prevSp) {
    s = (s || '').replace(/^[\s"“”'‘’]+/, '').replace(/^(?:Then|And|But|So|Now|Still|Finally|Suddenly|Later|Slowly|Quietly),?\s+(?=[A-Za-z])/, '');
    const m = /^(?:At|In|On|By|From|Near|Under|Inside|Outside|Behind|After|Before|Across|Through|Along|Beside)\s+(?:the\s+|a\s+|his\s+|her\s+|their\s+)?[a-z]+,?\s+(he|she|they|[A-Z][a-z]+)\s+([a-z]+)/.exec(s) || /^((?:[A-Z][\w.'’-]*)(?:\s+[A-Z][\w'’-]*)?|he|she|they|He|She|They|I)\s+([a-z]+)/.exec(s);
    if (!m) return null;
    const verb = m[2]; if (/^(and|or|of|the|a|an)$/.test(verb)) return null;
    const pr = PRON_OF[m[1].toLowerCase()];
    if (pr) { const c = byPronoun(Q, pr, seen, [], prevSp, at); return c ? { c, pr: 1 } : null; }
    let c = lookup(Q, m[1]); if (!c && m[1].indexOf(' ') > 0) c = lookup(Q, m[1].split(' ')[0]);
    return c ? { c, pr: 0 } : null;
  }
  function byPronoun(Q, pr, seen, conv, prevSp, at) {
    if (pr === 'i') return Q.narr;
    if (pr === 'we') return null;
    const fits = c => { const p = Q.pron[c]; return p === pr || (!p && pr === 'they'); };
    for (let i = seen.length - 1; i >= 0; i--) { const m = seen[i]; if (m.at > at) continue; if (fits(m.c) && !(m.spoke && m.c === prevSp && seen.slice(0, i).some(x => fits(x.c) && x.c !== m.c && !x.spoke))) return m.c; }
    return null;
  }
  // the facts a piece of text touches: [{ f, from, to, conf, neg, ask, near }]
  function touch(Q, text, from, to, thorough) {
    const out = [], ws = words(text.slice(from, to), from);
    if (!ws.length || !Q.keys.length) return out;
    const fit = (key, i) => {
      let j = i, ok = 1;
      for (let t = 0; t < key.toks.length; t++) {
        const k = key.toks[t], w = ws[j]; if (!w) return 0;
        if (k.p != null) { if (!w.w.startsWith(k.p)) return 0; ok = Math.min(ok, 0.92); }
        else if (w.w === k.w) { /* exact */ } else if (w.s === k.s) ok = Math.min(ok, 0.96); else return 0;
        j++;
      }
      return ok ? { conf: ok, end: ws[j - 1].end, n: j - i } : 0;
    };
    for (let i = 0; i < ws.length; i++) {
      const got = [];
      (Q.first.get(ws[i].s) || []).concat(Q.pre).forEach(key => { const r = fit(key, i); if (r) got.push([key, r]); });
      if (!got.length && thorough && ws[i].w.length >= 5) Q.long.forEach(key => { if (key.toks[0].w[0] === ws[i].w[0] && near(ws[i].s, key.toks[0].s)) got.push([key, { conf: 0.6, end: ws[i].end, n: 1, near: 1 }]); });
      got.forEach(([key, r]) => {
        if (out.some(o => o.f === key.f && o.from === ws[i].at)) return;
        const back = ws.slice(Math.max(0, i - 3), i), neg = back.some(w => NEG.has(w.w) || /n't$/.test(w.w));
        const rest = text.slice(r.end, to), stop = /[.!?]/.exec(rest), ask = stop ? stop[0] === '?' : /\?\s*$/.test(text.slice(from, to));
        out.push({ f: key.f, from: ws[i].at, to: r.end, key: key.raw, conf: r.conf, neg: neg ? 1 : 0, ask: ask ? 1 : 0, near: r.near ? 1 : 0 });
      });
    }
    return out;
  }

  // =========================================================================
  // Knowing: events in story time (the Reader in reading order)
  // =========================================================================
  // scenes: [{ id, t }] in reading order (t: story time or null) → T with T.at(c, f, i, pos) and T.after(c, f, i)
  function timeline(P, scenes, posOf) {
    const idx = {}, st = {};
    scenes.forEach((s, i) => { idx[s.id] = i; st[s.id] = s.t != null && isFinite(s.t) ? +s.t : i + 1; });
    const reader = new Set((P.chars || []).filter(c => c.reader).map(c => c.id));
    const by = new Map();
    (P.events || []).forEach(e => {
      if (!e.s ? false : !(e.s in idx)) return;                   // the scene is gone
      const k = e.c + '|' + e.f; if (!by.has(k)) by.set(k, []);
      by.get(k).push(e);
    });
    const key = (e, rd) => { const i = e.s ? idx[e.s] : -1; const pos = e.s && posOf ? posOf(e) : null; return { t: e.s ? (rd ? i + 1 : st[e.s]) : -1e9, i, pos }; };
    const sorted = new Map();
    by.forEach((list, k) => { const rd = reader.has(k.split('|')[0]); sorted.set(k, list.map(e => ({ e, k: key(e, rd) })).sort((a, b) => a.k.t - b.k.t || a.k.i - b.k.i || (a.k.pos == null ? 1e12 : a.k.pos) - (b.k.pos == null ? 1e12 : b.k.pos) || (a.e.o || 0) - (b.e.o || 0))); });
    const timeOf = (c, i) => (reader.has(c) ? i + 1 : (scenes[i] ? st[scenes[i].id] : i + 1));
    const T = {
      idx, st, scenes, reader,
      events: (c, f) => (sorted.get(c + '|' + f) || []).map(x => x.e),
      // the state after scene i (all of it)
      after(c, f, i) {
        const list = sorted.get(c + '|' + f) || [], t = i < 0 ? -1e8 : timeOf(c, i);
        let last = null;
        list.forEach(x => { if (x.k.t < t || (x.k.t === t && (x.k.i <= i || reader.has(c)))) last = x; });
        return last ? { st: last.e.st, e: last.e, late: last.k.i > i } : { st: 'unknown', e: null };
      },
      // the state at a place in scene i: what happened in the same scene without a place is "amb"
      at(c, f, i, pos) {
        const list = sorted.get(c + '|' + f) || [], t = timeOf(c, i);
        let last = null, amb = null;
        list.forEach(x => {
          if (x.k.t < t || (x.k.t === t && x.k.i !== i && x.k.i < i)) last = x;
          else if (x.k.i === i) { if (x.k.pos != null && pos != null) { if (x.k.pos <= pos) last = x; } else amb = x; }
          else if (x.k.t === t) amb = amb || x;
        });
        return { st: last ? last.e.st : 'unknown', e: last ? last.e : null, amb: amb ? amb.e : null };
      },
      // when c learns f for good after scene i (in reading order) → scene index or -1
      learns(c, f, i) { const list = sorted.get(c + '|' + f) || []; const x = list.find(x => x.k.i > i && (x.e.st === 'knows' || x.e.st === 'pretends')); return x ? x.k.i : -1; },
      first(c, f) { const list = sorted.get(c + '|' + f) || []; return list.find(x => x.e.st === 'knows' || x.e.st === 'pretends') || null; }
    };
    return T;
  }
  const knowing = st => st === 'knows' || st === 'pretends';

  // =========================================================================
  // The flags
  // =========================================================================
  const MIN = { relaxed: 0.8, normal: 0.45, thorough: 0.2 };
  const grade = k => (k >= 0.8 ? 'sure' : k >= 0.55 ? 'likely' : 'look');
  // R: what read() returned; rows: the scene rows matched to R.scenes ([{ id, t, pov }] in reading order)
  // → [{ kind, grade, conf, sc, c, f, from, to, hit: [from, to], k (a hash of the line), say: { … } }]
  function check(R, P, rows, opts) {
    opts = opts || {};
    const strict = opts.strict || 'normal', min = MIN[strict] || 0.45, thorough = strict === 'thorough';
    const posOf = e => { if (!e.a) return null; const r = resolve(R.text, e.a); return r ? r.from : null; };
    const T = timeline(P, rows, posOf), flags = [], chars = {}, facts = {};
    (P.chars || []).forEach(c => { chars[c.id] = c; }); (P.facts || []).forEach(f => { facts[f.id] = f; });
    const marks = new Map((P.marks || []).map(m => [m.k, m]));
    const lineKey = (c, f, l) => 'k' + K.hash(c + '|' + f + '|' + norm(R.text.slice(l.from, l.to)).replace(/\s+/g, ' ').trim().toLowerCase());
    const hist = {};                                                 // per scene: the lines said so far (for echoes)
    const echo = (l, f) => { const h = hist[l.sc] || []; const i = h.indexOf(l); return h.slice(Math.max(0, i - 4), i).some(x => x.c !== l.c && x.f.has(f)); };
    R.lines.forEach(l => { (hist[l.sc] = hist[l.sc] || []).push(l); l.f = new Set(); });
    R.touches.forEach(t => t.line.f.add(t.f));
    const push = x => { x.grade = grade(x.conf); if (x.conf < min) return; if (x.k) { const m = marks.get(x.k); if (m && m.v === 'no') return; if (m) x.later = 1; } flags.push(x); };
    const seenLine = new Set();
    R.touches.forEach(t => {
      const l = t.line; if (!l.c || !chars[l.c] || !facts[t.f]) return;
      const dup = l.from + '|' + t.f; if (seenLine.has(dup)) return;
      if (t.near && !thorough) return;
      const s = T.at(l.c, t.f, l.sc, t.from);
      if (knowing(s.st)) return;
      let k = l.conf * t.conf;
      if (s.amb) { if (!thorough) return; k *= 0.5; }
      if (echo(l, t.f)) { if (!thorough) return; k *= 0.4; }
      if (t.neg) k *= 0.8;
      if (t.ask) { if (s.st === 'unknown' && !thorough) k *= 0.6; else k *= 0.7; }
      if (s.st === 'suspects') k *= 0.6; else if (s.st === 'wrong') k *= 0.7; else if (s.st === 'forgets') k *= 0.95;
      seenLine.add(dup);
      const sp = l.spans.find(x => t.from >= x[0] && t.from < x[1]) || [l.from, l.to];
      push({ kind: 'slip', conf: k, sc: l.sc, c: l.c, f: t.f, from: sp[0], to: sp[1], hit: [t.from, t.to], k: lineKey(l.c, t.f, l), st: s.st, learns: T.learns(l.c, t.f, l.sc), via: l.via, near: t.near, ask: t.ask, neg: t.neg });
    });
    // thoughts and narration, in the view of the scene's point of view character
    if (opts.thoughts) {
      R.thoughts.forEach(t => {
        const row = rows[t.sc] || {}, c = row.pov || P.pov || (P.chars || []).find(x => x.narr) && (P.chars.find(x => x.narr) || {}).id;
        if (!c || !chars[c] || !facts[t.f] || t.near && !thorough) return;
        const s = T.at(c, t.f, t.sc, t.from); if (knowing(s.st) || (s.amb && !thorough)) return;
        let k = (t.thought ? 0.78 : 0.56) * t.conf * (s.amb ? 0.5 : 1) * (t.neg ? 0.8 : 1) * (s.st === 'suspects' ? 0.6 : 1);
        push({ kind: 'pov', conf: k, sc: t.sc, c, f: t.f, from: t.from, to: t.to, hit: [t.from, t.to], k: 'p' + K.hash(c + '|' + t.f + '|' + norm(R.text.slice(Math.max(0, t.from - 30), t.to + 30)).toLowerCase()), st: s.st, learns: T.learns(c, t.f, t.sc), thought: t.thought || 0 });
      });
    }
    // told by somebody who couldn't know it then
    (P.events || []).forEach(e => {
      if (!e.by || !chars[e.by] || !facts[e.f] || !(e.s in T.idx) || !/told|overheard|read/.test(e.how) || !knowing(e.st)) return;
      const i = T.idx[e.s], s = T.at(e.by, e.f, i, posOf(e));
      if (knowing(s.st) || s.amb) return;
      push({ kind: 'source', conf: 0.86, sc: i, c: e.c, by: e.by, f: e.f, ev: e.id, k: 's' + K.hash(e.id + '|' + e.by), learns: T.learns(e.by, e.f, i) });
    });
    if (thorough) (P.events || []).forEach(e => { if (e.how === 'told' && !e.by && chars[e.c] && facts[e.f] && e.s in T.idx) push({ kind: 'source', conf: 0.3, sc: T.idx[e.s], c: e.c, f: e.f, ev: e.id, k: 's' + K.hash(e.id), nobody: 1 }); });
    // facts nobody ever learns
    (P.facts || []).forEach(f => {
      if ((P.events || []).some(e => e.f === f.id && knowing(e.st))) return;
      push({ kind: 'nobody', conf: 0.5, sc: -1, f: f.id, k: 'n' + K.hash(f.id) });
    });
    // somebody who knows and never says a word of it
    if (thorough) {
      (P.chars || []).forEach(c => {
        if (c.reader || !(R.said[c.id] >= 3)) return;
        (P.facts || []).forEach(f => {
          const first = T.first(c.id, f.id); if (!first) return;
          const from = first.k.i, used = R.touches.some(t => t.f === f.id && t.line.c === c.id && t.line.sc >= Math.max(0, from)), later = R.lines.filter(l => l.c === c.id && l.sc > from).length;
          if (!used && later >= 3) push({ kind: 'unused', conf: 0.3, sc: Math.max(0, from), c: c.id, f: f.id, k: 'u' + K.hash(c.id + '|' + f.id) });
        });
      });
    }
    flags.sort((a, b) => (a.sc - b.sc) || ((a.from == null ? 1e12 : a.from) - (b.from == null ? 1e12 : b.from)) || (a.kind < b.kind ? -1 : 1));
    return { flags, T };
  }

  // the matching of stored scene rows to the scenes read now: → { rows (one per scene, an existing id or null), lost (ids) }
  function matchScenes(text, scenes, stored) {
    const out = scenes.map(() => null), used = new Set();
    const at = stored.map(r => { const x = resolve(text, r.a); return x ? x.from : -1; });
    // first the titles that are the same, then the anchors
    stored.forEach((r, j) => {
      if (!r.h) return;
      const hits = scenes.filter(s => s.title && s.title === r.h);
      if (hits.length === 1 && out[hits[0].i] == null) { out[hits[0].i] = r.id; used.add(r.id); }
      else if (hits.length > 1 && at[j] >= 0) { const s = hits.find(s => at[j] >= s.from && at[j] < s.to); if (s && out[s.i] == null) { out[s.i] = r.id; used.add(r.id); } }
    });
    stored.forEach((r, j) => {
      if (used.has(r.id) || at[j] < 0) return;
      const s = scenes.find(s => at[j] >= s.from && at[j] < Math.min(s.to, s.body + 400));
      if (s && out[s.i] == null) { out[s.i] = r.id; used.add(r.id); }
    });
    return { rows: out, lost: stored.filter(r => !used.has(r.id)).map(r => r.id) };
  }

  // names that speak and aren't in the cast: [[name, times]]
  function suggest(R, P) {
    const have = new Set();
    (P.chars || []).forEach(c => [c.name].concat(c.al || []).forEach(a => have.add(String(a).toLowerCase())));
    return Object.keys(R.unknown).filter(n => !have.has(n.toLowerCase()) && !NOT_NAME.has(n)).map(n => [n, R.unknown[n]]).sort((a, b) => b[1] - a[1]).slice(0, 12);
  }

  // =========================================================================
  // What is kept
  // =========================================================================
  const str = (s, n) => String(s == null ? '' : s).slice(0, n);
  const anc = a => (a && typeof a.q === 'string' ? { q: str(a.q, 48), b: str(a.b, 20), f: str(a.f, 20), at: Math.max(0, +a.at || 0), n: K.clamp(+a.n || 0, 0, 4000) } : undefined);
  const base = r => ({ id: str(r.id, 40), u: +r.u || 0, o: +r.o || 0 });
  function clean(raw) {
    raw = raw || {};
    const list = k => (Array.isArray(raw[k]) ? raw[k] : []).filter(r => r && typeof r === 'object' && r.id);
    const projects = list('projects').map(r => Object.assign(base(r), { name: str(r.name || 'Story', 80), room: r.room == null ? null : str(r.room, 200), sample: r.sample ? 1 : 0, breaks: /^(auto|headings|rules|hand)$/.test(r.breaks) ? r.breaks : 'auto', quotes: /^(auto|double|single|dash)$/.test(r.quotes) ? r.quotes : 'auto', notes: str(r.notes, 4000), pov: str(r.pov, 40), cuts: (Array.isArray(r.cuts) ? r.cuts : []).slice(0, 300).map(c => ({ a: anc(c && c.a), j: c && c.j ? 1 : 0 })).filter(c => c.a) }));
    const P = new Set(projects.map(p => p.id));
    const chars = list('chars').filter(r => P.has(r.p)).map(r => Object.assign(base(r), { p: r.p, name: str(r.name || '?', 60), al: (Array.isArray(r.al) ? r.al : []).map(a => str(a, 60).trim()).filter(Boolean).slice(0, 12), pr: PRONOUNS.includes(r.pr) ? r.pr : '', narr: r.narr ? 1 : 0, reader: r.reader ? 1 : 0, hue: K.clamp(r.hue | 0, 0, 11) }));
    // every project has its Reader, with an id that two devices make the same
    projects.forEach(p => { if (!chars.some(c => c.p === p.id && c.reader)) chars.unshift({ id: p.id + '-reader', u: 0, o: -1, p: p.id, name: 'Reader', al: [], pr: '', narr: 0, reader: 1, hue: 11 }); });
    const C = new Set(chars.map(c => c.id));
    const facts = list('facts').filter(r => P.has(r.p)).map(r => { const x = Object.assign(base(r), { p: r.p, text: str(r.text || '?', 140), keys: (Array.isArray(r.keys) ? r.keys : []).map(k => str(k, 60).trim()).filter(Boolean).slice(0, 16), kind: str(r.kind || 'secret', 20) }); if (anc(r.a)) x.a = anc(r.a); return x; });
    const Fs = new Set(facts.map(f => f.id));
    const scenes = list('scenes').filter(r => P.has(r.p)).map(r => { const x = Object.assign(base(r), { p: r.p, h: str(r.h, 80), name: str(r.name, 80), t: r.t == null || r.t === '' || !isFinite(+r.t) ? null : +r.t, pov: C.has(r.pov) ? r.pov : '' }); if (anc(r.a)) x.a = anc(r.a); return x; });
    const events = list('events').filter(r => P.has(r.p) && C.has(r.c) && Fs.has(r.f)).map(r => { const x = Object.assign(base(r), { p: r.p, c: r.c, f: r.f, s: str(r.s, 40), st: STATES.includes(r.st) ? r.st : 'knows', how: HOWS.includes(r.how) ? r.how : '', by: C.has(r.by) ? r.by : '', note: str(r.note, 300) }); if (anc(r.a)) x.a = anc(r.a); return x; });
    const marks = list('marks').filter(r => P.has(r.p)).map(r => { const x = Object.assign(base(r), { p: r.p, k: str(r.k, 40), v: r.v === 'no' ? 'no' : 'later', c: str(r.c, 40), f: str(r.f, 40), q: str(r.q, 80) }); if (anc(r.a)) x.a = anc(r.a); return x; });
    const gone = {}; Object.keys(raw.gone && typeof raw.gone === 'object' ? raw.gone : {}).forEach(k => { const v = +raw.gone[k]; if (v > 0) gone[str(k, 40)] = v; });
    return { projects, chars, facts, scenes, events, marks, gone };
  }
  const TABLES = ['projects', 'chars', 'facts', 'scenes', 'events', 'marks'];
  function merge(a, b) {
    const out = { gone: {} };
    TABLES.forEach(t => { const m = K.mergeRows(a[t], b[t], a.gone, b.gone, 3000); out[t] = m.rows; Object.assign(out.gone, m.gone); });
    // what is still gone: in a list of either side and not alive anywhere
    const alive = new Set(); TABLES.forEach(t => out[t].forEach(r => alive.add(r.id)));
    Object.keys(out.gone).forEach(id => { if (alive.has(id)) delete out.gone[id]; });
    return out;
  }
  // the rows of one project (for the engine)
  function project(state, pid) {
    const p = state.projects.find(x => x.id === pid); if (!p) return null;
    const of = t => state[t].filter(r => r.p === pid);
    return Object.assign({}, p, { chars: of('chars').sort((a, b) => (b.reader - a.reader) || a.o - b.o), facts: of('facts').sort((a, b) => a.o - b.o), events: of('events'), scenes: of('scenes').sort((a, b) => a.o - b.o), marks: of('marks') });
  }

  // a new project from the sample: ids made from the sample's own names, so two devices agree
  function fromSample(S, pid, t) {
    pid = pid || 'sample'; t = t || 1;
    const state = { projects: [{ id: pid, u: t, o: 0, name: S.title, room: null, sample: 1, breaks: 'auto', quotes: 'auto', notes: S.notes || '', pov: pid + '-mara', cuts: [] }], chars: [], facts: [], scenes: [], events: [], marks: [], gone: {} };
    const cid = k => (k === 'reader' ? pid + '-reader' : pid + '-' + k);
    state.chars.push({ id: pid + '-reader', u: t, o: -1, p: pid, name: 'Reader', al: [], pr: '', narr: 0, reader: 1, hue: 11 });
    S.cast.forEach((c, i) => state.chars.push({ id: cid(c.k), u: t, o: i, p: pid, name: c.name, al: c.al, pr: c.pr, narr: 0, reader: 0, hue: c.hue }));
    S.facts.forEach((f, i) => state.facts.push({ id: pid + '-f' + f.k, u: t, o: i, p: pid, text: f.text, keys: f.keys, kind: f.kind }));
    const sc = scenesOf(S.text, 'auto');
    sc.forEach((s, i) => { const m = S.scenes[i + 1] || {}; state.scenes.push({ id: pid + '-s' + (i + 1), u: t, o: i, p: pid, h: s.title, name: '', t: m.t == null ? null : m.t, pov: m.pov ? cid(m.pov) : '', a: anchor(S.text, s.from, s.from + 40) }); });
    S.events.forEach((e, i) => state.events.push({ id: pid + '-e' + i, u: t, o: i, p: pid, c: cid(e[0]), f: pid + '-f' + e[1], s: e[2] ? pid + '-s' + e[2] : '', st: e[3], how: e[4] || '', by: e[5] ? cid(e[5]) : '', note: '' }));
    return state;
  }

  // =========================================================================
  // Reports (Markdown, for the note)
  // =========================================================================
  const GLYPH = { knows: '●', pretends: '◐', suspects: '?', wrong: '✗', forgets: '◌', unknown: '·' };
  const WORDS = { knows: 'knows', pretends: 'pretends not to know', suspects: 'suspects', wrong: 'believes otherwise', forgets: 'has forgotten', unknown: 'doesn’t know' };
  const VERB = { knows: 'learns', pretends: 'learns (and hides it)', suspects: 'suspects', wrong: 'gets it wrong', forgets: 'forgets' };
  const HOWW = { told: 'told', overheard: 'overheard', saw: 'saw it', read: 'read it', guessed: 'guessed', always: 'always knew' };
  const cellMd = s => GLYPH[s] || '·';
  function sceneName(rows, sc, i) { const r = rows[i] || {}, s = sc[i] || {}; return (r.name || s.title || r.h || s.snip || 'Scene ' + (i + 1)).replace(/\|/g, '/'); }
  function reportMatrix(P, T, sc, i) {
    const facts = P.facts, chars = P.chars;
    let md = '| ' + 'Scene ' + (i + 1) + ' | ' + facts.map((f, j) => letter(j)).join(' | ') + ' |\n|---|' + facts.map(() => ':-:').join('|') + '|\n';
    chars.forEach(c => { md += '| ' + c.name + ' | ' + facts.map(f => cellMd(T.after(c.id, f.id, i).st)).join(' | ') + ' |\n'; });
    md += '\n' + facts.map((f, j) => letter(j) + ': ' + f.text).join(' · ') + '\n\n● knows · ◐ pretends not to know · ? suspects · ✗ believes otherwise · ◌ forgot · · doesn’t know\n';
    return md;
  }
  function reportChar(P, T, sc, rows, c, i) {
    const ch = P.chars.find(x => x.id === c); if (!ch) return '';
    let md = '### What ' + ch.name + ' knows by scene ' + (i + 1) + '\n\n| Fact | State | Since | How |\n|---|---|---|---|\n';
    P.facts.forEach((f, j) => { const s = T.after(c, f.id, i), e = s.e, where = e ? (e.s ? 'Scene ' + (T.idx[e.s] + 1) : 'Before the story') : '–', by = e && e.by ? ' (' + (P.chars.find(x => x.id === e.by) || {}).name + ')' : ''; md += '| ' + letter(j) + '. ' + f.text.replace(/\|/g, '/') + ' | ' + GLYPH[s.st] + ' ' + WORDS[s.st] + ' | ' + where + ' | ' + (e && e.how ? HOWW[e.how] + by : '–') + ' |\n'; });
    return md;
  }
  function reportScenes(P, T, sc, rows) {
    let md = '| Scene | Who learns what |\n|---|---|\n';
    const before = (P.events || []).filter(e => !e.s);
    if (before.length) md += '| Before the story | ' + group(P, before) + ' |\n';
    rows.forEach((r, i) => { const ev = (P.events || []).filter(e => r && e.s === r.id); md += '| ' + (i + 1) + '. ' + sceneName(rows, sc, i) + (r && r.t != null && r.t < i + 1 - 0.01 ? ' (earlier)' : '') + ' | ' + (ev.length ? group(P, ev) : '–') + ' |\n'; });
    return md;
  }
  function group(P, ev) {
    const name = id => (P.chars.find(c => c.id === id) || {}).name || '?', fl = id => letter(P.facts.findIndex(f => f.id === id));
    return ev.map(e => name(e.c) + ' ' + VERB[e.st] + ' ' + fl(e.f) + (e.how && e.how !== 'always' ? ' (' + HOWW[e.how] + (e.by ? ', ' + name(e.by) : '') + ')' : '')).join('; ');
  }
  // the whole project as a file, and back
  function exportJSON(state, pid) {
    const p = project(state, pid); if (!p) return null;
    const strip = r => { const x = Object.assign({}, r); delete x.p; return x; };
    return { app: 'whoknows', v: 1, project: strip(Object.assign({}, p, { chars: undefined, facts: undefined, events: undefined, scenes: undefined, marks: undefined })), chars: p.chars.map(strip), facts: p.facts.map(strip), events: p.events.map(strip), scenes: p.scenes.map(strip), marks: p.marks.map(strip) };
  }
  function importJSON(state, J, newId, t) {
    if (!J || J.app !== 'whoknows' || !J.project) throw new Error('This is not a Who Knows What? file.');
    const map = {}, id = old => (map[old] = map[old] || newId()), pid = id(J.project.id || 'p');
    const p = Object.assign({}, J.project, { id: pid, u: t, o: Math.max(0, ...state.projects.map(x => x.o)) + 1, sample: 0 });
    delete p.chars; delete p.facts; delete p.events; delete p.scenes; delete p.marks;
    const raw = { projects: [p], chars: [], facts: [], events: [], scenes: [], marks: [], gone: {} };
    (J.chars || []).forEach(c => raw.chars.push(Object.assign({}, c, { id: c.reader ? pid + '-reader' : id(c.id), p: pid, u: t })));
    (J.chars || []).forEach(c => { if (c.reader) map[c.id] = pid + '-reader'; });
    (J.facts || []).forEach(f => raw.facts.push(Object.assign({}, f, { id: id(f.id), p: pid, u: t })));
    (J.scenes || []).forEach(s => raw.scenes.push(Object.assign({}, s, { id: id(s.id), p: pid, u: t, pov: s.pov ? id(s.pov) : '' })));
    (J.events || []).forEach(e => raw.events.push(Object.assign({}, e, { id: id(e.id), p: pid, u: t, c: id(e.c), f: id(e.f), s: e.s ? id(e.s) : '', by: e.by ? id(e.by) : '' })));
    (J.marks || []).forEach(m => raw.marks.push(Object.assign({}, m, { id: id(m.id), p: pid, u: t, c: m.c ? id(m.c) : '', f: m.f ? id(m.f) : '' })));
    if (p.pov) p.pov = id(p.pov);
    const add = clean(raw);
    TABLES.forEach(k => { state[k] = state[k].concat(add[k]); });
    return pid;
  }
  // the words of a flag
  function sayFlag(x, P, sc, rows, text) {
    const name = id => (P.chars.find(c => c.id === id) || {}).name || 'Somebody', fact = id => (P.facts.find(f => f.id === id) || {}).text || '?';
    const scn = i => 'scene ' + (i + 1), cut = s => { s = s.replace(/\s+/g, ' ').trim(); return s.length > 70 ? s.slice(0, 68).replace(/\s\S*$/, '') + '…' : s; };
    if (x.kind === 'slip' || x.kind === 'pov') {
      const line = cut(text.slice(x.from, x.to)), who = name(x.c);
      const head = x.kind === 'pov' ? (x.thought ? who + ' thinks' : 'In ' + who + '’s view') : who + ' says';
      const then = x.st === 'suspects' ? who + ' only suspects it here.' : x.st === 'wrong' ? who + ' believes otherwise here.' : x.st === 'forgets' ? who + ' has forgotten it by now.' : x.learns >= 0 ? who + ' learns it in ' + scn(x.learns) + '.' : who + ' never learns it.';
      return { head, line, then, fact: fact(x.f) };
    }
    if (x.kind === 'source') return x.nobody ? { head: name(x.c) + ' is told', line: '', then: 'Told by whom?', fact: fact(x.f) } : { head: name(x.by) + ' tells ' + name(x.c), line: '', then: name(x.by) + (x.learns >= 0 ? ' only learns it in ' + scn(x.learns) + '.' : ' never knows it.'), fact: fact(x.f) };
    if (x.kind === 'nobody') return { head: 'Nobody ever learns it', line: '', then: '', fact: fact(x.f) };
    if (x.kind === 'unused') return { head: name(x.c) + ' knows it', line: '', then: 'And never says a word of it.', fact: fact(x.f) };
    return { head: '', line: '', then: '', fact: fact(x.f) };
  }

  const Model = { STATES, HOWS, letter, stem, words, near, anchor, resolve, scenesOf, quoteStyle, speechIn, prepare, read, run, check, timeline, matchScenes, suggest, clean, merge, project, fromSample, reportMatrix, reportChar, reportScenes, exportJSON, importJSON, sayFlag, knowing, grade, GLYPH, WORDS, HOWW, VERB, sceneName };
  // all of it at once (node, tests)
  function run(text, P, opts) { const g = read(text, P, opts); let x; do { x = g.next(); } while (!x.done); return x.value; }
  if (NODE) { module.exports = Model; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__whoknows = Model;
  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('whoknows.css');
  const ID = 'whoknows', SAMPLE_URL = Cade.asset('whoknows-sample.js');
  const M = Model;
  const STATE_LABEL = { knows: 'Knows', suspects: 'Suspects', wrong: 'Wrong', forgets: 'Forgets', pretends: 'Pretends' };
  const HOW_LABEL = { told: 'Told', overheard: 'Overheard', saw: 'Saw', read: 'Read', guessed: 'Guessed', always: 'Always knew' };
  const KINDS = [['secret', 'Secret'], ['identity', 'Identity'], ['culprit', 'Who did it'], ['object', 'Object'], ['event', 'Event']];
  const TEMPLATES = [
    ['Secret', 'secret', '[Someone] is secretly [something]', '[something], secret*'],
    ['False identity', 'identity', '[Name] is really [Other name]', '[Other name], real name, really is'],
    ['Who did it', 'culprit', '[Name] did it', 'did it, the killer, guilty, killed'],
    ['Hidden object', 'object', '[The thing] is hidden in [the place]', '[the thing], [the place], hidden'],
    ['Relationship', 'identity', '[A] is [B]’s [mother]', '[mother], related, blood'],
    ['A death', 'event', '[Name] is dead', 'dead, died, the body, funeral'],
    ['A plan', 'event', '[Name] plans to [leave town]', '[leave town], the plan, plan*']
  ];
  // the glyphs of the states: told apart by shape, not only by color
  const G = {
    knows: '<circle cx="10" cy="10" r="6.2" fill="currentColor"/>',
    pretends: '<circle cx="10" cy="10" r="5.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10 3.8a6.2 6.2 0 0 0 0 12.4z" fill="currentColor"/>',
    suspects: '<circle cx="10" cy="10" r="6.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2.2 1.6"/><path d="M8 8.3a2.1 2.1 0 1 1 3 1.9c-.7.3-1 .7-1 1.4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="10" cy="13.4" r=".95" fill="currentColor"/>',
    wrong: '<circle cx="10" cy="10" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m7.4 7.4 5.2 5.2m0-5.2-5.2 5.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    forgets: '<circle cx="10" cy="10" r="6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="1 2.4" stroke-linecap="round"/>',
    unknown: '<circle cx="10" cy="10" r="1.7" fill="currentColor"/>',
    slip: '<path d="M10 3.6 17 15.8H3z" fill="currentColor"/><path d="M10 8v3.6" style="stroke:var(--wk-paper)" stroke-width="1.6" stroke-linecap="round"/><circle cx="10" cy="13.7" r=".95" style="fill:var(--wk-paper)"/>'
  };
  const glyph = (st, cls) => '<svg class="wk-g' + (cls ? ' ' + cls : '') + '" viewBox="0 0 20 20" aria-hidden="true">' + (G[st] || G.unknown) + '</svg>';
  const IC = {
    gear: '<svg class="ck-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    matrix: '<svg class="ck-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M3.5 9h17M9 4v16"/><circle cx="13" cy="13.5" r="1.3" fill="currentColor"/><circle cx="17" cy="16.5" r="1.3" fill="currentColor"/></svg>',
    lanes: '<svg class="ck-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 7h18M3 12h18M3 17h18"/><circle cx="8" cy="7" r="1.8" fill="currentColor"/><circle cx="15" cy="12" r="1.8" fill="currentColor"/><circle cx="11" cy="17" r="1.8" fill="currentColor"/></svg>',
    check: '<svg class="ck-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5M8 10.5l1.8 1.8 3.2-3.4"/></svg>',
    cast: '<svg class="ck-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3.5" width="16" height="17" rx="2"/><path d="M4 8h16M8 12h8M8 15.5h5"/><path d="M9 3.5v2M15 3.5v2"/></svg>',
    jump: '<svg class="ck-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-8.5 8.5M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    eye: '<svg class="ck-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>'
  };
  const ERR_ROOM = 'The note isn’t here';

  function open() {
    const F = K.panel({
      id: ID, title: '🤫 Who Knows What?', size: [760, 700], cls: 'wk', sound: true,
      head: [{ id: 'gear', icon: 'sliders', title: 'Settings', run: settings }],
      more: () => [
        { label: 'Projects', icon: 'layers', run: projects },
        { label: 'New project from this note', icon: 'plus', run: () => newProject() },
        { label: 'Check the selection', icon: 'search', off: !isOpen(cur()), run: checkSelection },
        '-',
        { label: 'Report into the note', icon: 'file', off: !cur(), run: report },
        { label: 'Save as a file', icon: 'upload', off: !cur(), run: saveFile },
        { label: 'Open a file', icon: 'download', run: openFile }
      ],
      help: `<p>Each <b>row</b> is a character, each <b>column</b> a fact. Drag the scene bar to watch who learns what as the story goes on. The <b>Reader</b> is a row too.</p>
        <p>Tap a square to say when and how someone learns it, suspects it, gets it wrong, forgets it or pretends not to know.</p>
        <p><b>Check</b> reads the story, finds who speaks each line and flags what they say before they could know it.</p>
        <p>Give each fact a few key words. A star matches word stems: <b>inherit*</b>.</p>
        <p>Scenes start at headings, <b>***</b> or <b>---</b>. A flashback gets its own story time in its scene.</p>
        <p><kbd>←</kbd> <kbd>→</kbd> scenes &nbsp; <kbd>1</kbd>–<kbd>4</kbd> pages &nbsp; <kbd>C</kbd> check</p>`,
      helpTitle: 'How it works',
      keys, back: () => { if (sel) { sel = null; draw(); return true; } return false; },
      layout: (w, h) => { if (tab === 'lanes') draw(); },
      close: () => { token++; }
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean, merge }), () => { A.dirty = true; draw(); soon(300); });
    const P = K.prefs(ID, { pid: '', tab: 'matrix', at: {}, strict: 'normal', thoughts: false, colors: 'pastel', big: false, filter: 'all', noSample: false });
    let tab = /^(matrix|lanes|check|cast)$/.test(P.tab) ? P.tab : 'matrix', sel = null, token = 0, busy = false, sample = null, warned = false;
    const A = { pid: '', text: null, R: null, rows: [], flags: [], T: null, ms: 0, err: '', dirty: true, words: 0 };
    const now = () => Date.now();
    const activeRoom = () => { try { return Cade.roomsApi.activeRoom(); } catch (e) { return null; } };
    const cur = () => D.state.projects.find(p => p.id === P.pid) || null;
    // the story is in the note that is open now ('*': whatever note is open)
    const isOpen = p => !!(p && p.room && (p.room === '*' || p.room === activeRoom()) && Cade.editor);
    const srcName = p => (p.room === '*' ? 'The open note' : p.room ? p.room : p.sample ? 'The sample story' : 'None');
    const proj = () => (cur() ? M.project(D.state, P.pid) : null);
    const touch = r => { r.u = Math.max(now(), (r.u || 0) + 1); };
    const nextO = t => D.state[t].reduce((m, r) => Math.max(m, r.o || 0), 0) + 1;
    function save() {
      D.save();
      if (!warned && JSON.stringify(D.state).length > 175000) { warned = true; K.toast('Who Knows What? is close to its room for syncing. Old projects can be saved as files and removed.', 'error'); }
    }
    function remove(table, ids, said, after) {
      const set = new Set(ids), kept = D.state[table].filter(r => set.has(r.id)), t = now();
      D.state[table] = D.state[table].filter(r => !set.has(r.id)); ids.forEach(id => { D.state.gone[id] = t; }); save(); if (after) after(); draw();
      if (said) F.snack(said, 'Undo', () => { kept.forEach(r => { delete D.state.gone[r.id]; r.u = now(); D.state[table].push(r); }); D.state[table].sort((a, b) => a.o - b.o); save(); if (after) after(); draw(); });
    }

    // ---- the frame of the page
    F.root.innerHTML = `
      <div class="wk-top"><button class="wk-proj" data-act="proj"><span class="ck-cut"></span>${K.icon('down')}</button><span class="wk-status" aria-live="polite"></span><i class="wk-busy"></i></div>
      <div class="wk-page ck-scroll"></div>
      <div class="wk-scrub"></div>
      <div class="ck-bar wk-tabs">
        <button class="ck-tool" data-tab="matrix">${IC.matrix}Matrix</button>
        <button class="ck-tool" data-tab="lanes">${IC.lanes}Lanes</button>
        <button class="ck-tool" data-tab="check">${IC.check}Check<sup hidden></sup></button>
        <button class="ck-tool" data-tab="cast">${IC.cast}Cast</button>
      </div>`;
    const page = F.q('.wk-page'), scrub = F.q('.wk-scrub'), scrolls = {};
    F.on(F.q('.wk-tabs'), 'click', e => { const b = e.target.closest('[data-tab]'); if (b) go(b.dataset.tab); });
    F.acts({ proj: projects });
    function go(t) { if (t === tab) { page.scrollTop = 0; return; } if (tab === 'check' || tab === 'cast') F.coach.done(); scrolls[tab] = page.scrollTop; tab = t; P.set('tab', t); sel = null; F.play('tap'); draw(); page.scrollTop = scrolls[t] || 0; if (t === 'check') F.coach('Jump selects the line in your note', 'jump'); }
    function look() { F.root.classList.toggle('wk-big', !!P.big); F.root.dataset.colors = P.colors; }

    // ---- the story's text
    function textOf(p) {
      if (!p) return Promise.resolve(null);
      if (p.sample && !p.room) return loadSample().then(S => S.text);
      if (!p.room) return Promise.resolve(null);
      if (isOpen(p)) return Promise.resolve(Cade.editor.state.doc.toString());
      try { return Cade.roomsApi.read(p.room).then(t => t, () => null); } catch (e) { return Promise.resolve(null); }
    }
    function loadSample() { if (sample) return Promise.resolve(sample); return K.load(SAMPLE_URL).then(() => (sample = window.__whoknowsSample)); }

    // ---- reading and checking, in slices
    let soonT = 0;
    function soon(ms) { F.stop(soonT); soonT = F.later(() => analyze(), ms || 0); }
    function analyze() {
      const p = proj(); if (!p) { A.R = null; A.flags = []; draw(); return; }
      const my = ++token; busy = true; status();
      textOf(p).then(text => {
        if (my !== token || !F.open) return;
        if (text == null) { busy = false; A.err = ERR_ROOM; A.R = null; A.flags = []; A.pid = p.id; draw(); return; }
        A.err = '';
        const t0 = performance.now(), cuts = (p.cuts || []).map(c => { const r = M.resolve(text, c.a); return r ? { pos: r.from, j: c.j } : null; }).filter(Boolean);
        const g = M.read(text, p, { quotes: p.quotes, breaks: p.breaks, cuts, thoughts: P.thoughts, strict: P.strict });
        let spent = 0;
        const step = () => {
          if (my !== token || !F.open) return;
          const a = performance.now(); let x;
          do { x = g.next(); } while (!x.done && performance.now() - a < 9);
          spent += performance.now() - a;
          if (!x.done) { F.later(step, 0); return; }
          const R = x.value; finish(p, R, text, spent, performance.now() - t0, my);
        };
        step();
      });
    }
    function finish(p0, R, text, spent, wall, my) {
      // scene rows: kept ones matched, new ones made, lost ones without events let go
      const p = proj(); if (!p || p.id !== p0.id) return;
      const m = M.matchScenes(text, R.scenes, p.scenes);
      let changed = false; const t = now();
      R.scenes.forEach((s, i) => {
        const id = m.rows[i], a = M.anchor(text, s.from, s.from + 40);
        if (!id) { const r = { id: K.uid(), u: t, o: i, p: p.id, h: s.title, name: '', t: null, pov: '', a }; if (/\b(earlier|before|years ago|ago|flashback|long ago|once upon)\b/i.test(s.title)) r.t = 0.5; D.state.scenes.push(r); m.rows[i] = r.id; changed = true; return; }
        const r = D.state.scenes.find(x => x.id === id);
        if (r && (r.o !== i || r.h !== s.title || !M.resolve(text, r.a) || r.a.q !== a.q)) { r.o = i; r.h = s.title; r.a = a; touch(r); changed = true; }
      });
      m.lost.forEach(id => { const r = D.state.scenes.find(x => x.id === id); if (!r) return; if (D.state.events.some(e => e.s === id)) { if (r.o < 1000) { r.o = 1000 + r.o; touch(r); changed = true; } } else { D.state.scenes = D.state.scenes.filter(x => x.id !== id); D.state.gone[id] = t; changed = true; } });
      if (changed) save();
      const P2 = proj(), rows = m.rows.map(id => P2.scenes.find(r => r.id === id) || { id, t: null });
      const C = M.check(R, P2, rows, { strict: P.strict, thoughts: P.thoughts });
      const t1 = performance.now(); spent += performance.now() - t1;
      Object.assign(A, { pid: p.id, text, R, rows, flags: C.flags, T: C.T, ms: Math.round(wall), dirty: false, words: R.scenes.reduce((n, s) => n + s.words, 0) });
      busy = false; draw();
    }
    // the scenes as they are now: read from the text, or as last kept
    function sceneRows() {
      const p = proj(); if (!p) return [];
      if (A.R && A.pid === p.id) return A.rows.map(r => p.scenes.find(x => x.id === r.id) || r);
      return p.scenes.filter(s => s.o < 1000);
    }
    function timelineNow() {
      const p = proj(), rows = sceneRows();
      const posOf = e => { if (!e.a || !A.text) return null; const r = M.resolve(A.text, e.a); return r ? r.from : null; };
      return { p, rows, T: M.timeline(p, rows, posOf) };
    }
    const sceneAt = n => { const k = P.at[P.pid]; return K.clamp(k == null ? 0 : k, -1, n - 1); };
    function setScene(i, quiet) {
      const n = sceneRows().length; i = K.clamp(i, -1, n - 1);
      if (i === sceneAt(n)) return;
      const at = Object.assign({}, P.at); at[P.pid] = i; P.set('at', at);
      if (!quiet) F.play('tick');
      F.coach.done(); draw(true);
    }
    const title = (rows, i) => (i < 0 ? 'Before the story' : M.sceneName(rows, A.R && A.pid === P.pid ? A.R.scenes : [], i));
    const flagsFor = () => (A.pid === P.pid ? A.flags : []);
    const live = () => flagsFor().filter(f => !f.later && (!selRange || (f.from != null && f.from >= selRange[0] && f.from <= selRange[1])));

    // ---- drawing
    function status() {
      const p = cur(); F.q('.wk-proj span').textContent = p ? p.name : 'No project';
      F.q('.wk-busy').classList.toggle('on', busy);
      const s = F.q('.wk-status');
      s.textContent = !p ? '' : A.err && A.pid === p.id ? A.err : A.R && A.pid === p.id ? K.plural(A.R.scenes.length, 'scene') + ' · ' + K.num(A.words) + ' words' : '';
      const n = live().filter(f => f.kind === 'slip' || f.kind === 'pov' || f.kind === 'source').length, sup = F.q('[data-tab="check"] sup');
      sup.hidden = !n; sup.textContent = n > 99 ? '99+' : n;
      F.qa('.wk-tabs .ck-tool').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === tab));
    }
    function draw(scrubbing) {
      look(); status();
      if (!cur()) { page.innerHTML = `<div class="ck-empty">${IC.cast}<b>No story yet</b><div class="wk-start"><button class="ck-b go" data-x="new">${K.icon('plus')}New project from this note</button><button class="ck-b bare" data-x="sample">Open the sample story</button></div></div>`; scrub.innerHTML = ''; scrub.hidden = true; page.onclick = e => { const b = e.target.closest('[data-x]'); if (!b) return; if (b.dataset.x === 'new') newProject(); else addSample(); }; return; }
      page.onclick = null;
      scrub.hidden = !(tab === 'matrix' || tab === 'lanes');
      if (!scrub.hidden) drawScrub();
      ({ matrix: drawMatrix, lanes: drawLanes, check: drawCheck, cast: drawCast })[tab](scrubbing);
    }

    // the scene bar
    function drawScrub() {
      const rows = sceneRows(), n = rows.length, i = sceneAt(n), fl = flagsFor().filter(f => !f.later && f.sc >= 0);
      const back = i >= 0 && rows[i] && rows[i].t != null && rows[i].t < i + 1 - 0.01;
      const pips = {}; fl.forEach(f => { if (f.kind === 'slip' || f.kind === 'pov') pips[f.sc] = (pips[f.sc] || 0) + 1; });
      const pct = k => (n ? ((k + 1) / n) * 100 : 0), sig = n + '|' + rows.map((r, k) => (r.t != null && r.t < k + 1 - 0.01 ? 'b' : '') + (pips[k] || '')).join(',');
      if (scrub.dataset.sig !== sig || !scrub.querySelector('.wk-track')) {
        scrub.dataset.sig = sig;
        scrub.innerHTML = `<div class="wk-sl"><b></b><span class="ck-dim">/ ${n}</span><span class="ck-cut wk-st"></span><i class="wk-fb">earlier</i></div>
          <div class="wk-sr"><button class="ck-b bare sq" data-s="-1" aria-label="Scene before">${K.icon('prev')}</button>
          <div class="wk-track ck-hold" role="slider" tabindex="0" aria-label="Scene" aria-valuemin="0" aria-valuemax="${n}"><s></s>${rows.map((r, k) => `<i class="${r.t != null && r.t < k + 1 - 0.01 ? 'fb' : ''}" style="left:${pct(k)}%">${pips[k] ? '<u></u>' : ''}</i>`).join('')}<b></b></div>
          <button class="ck-b bare sq" data-s="1" aria-label="Scene after">${K.icon('next')}</button></div>`;
        scrub.querySelectorAll('[data-s]').forEach(b => { b.onclick = () => setScene(sceneAt(sceneRows().length) + +b.dataset.s); });
        const tr = scrub.querySelector('.wk-track');
        const at = p => { const m = sceneRows().length; return Math.round(K.clamp(p.x / (tr.offsetWidth || 1), 0, 1) * m) - 1; };
        F.off(K.drag(tr, { down: p => { setScene(at(p)); }, move: p => setScene(at(p)), up: p => setScene(at(p)) }));
      }
      scrub.querySelector('.wk-sl > b').textContent = i < 0 ? '0' : i + 1;
      scrub.querySelector('.wk-st').textContent = title(rows, i);
      scrub.querySelector('.wk-fb').hidden = !back;
      scrub.querySelector('[data-s="-1"]').disabled = i < 0;
      scrub.querySelector('[data-s="1"]').disabled = i >= n - 1;
      const tr = scrub.querySelector('.wk-track');
      tr.setAttribute('aria-valuenow', i + 1); tr.setAttribute('aria-valuetext', (i < 0 ? 'Before the story' : 'Scene ' + (i + 1) + ', ' + title(rows, i)));
      tr.querySelectorAll('i').forEach((x, k) => x.classList.toggle('on', k <= i));
      tr.querySelector('b').style.left = pct(i) + '%';
    }

    // ---- the matrix
    function drawMatrix(scrubbing) {
      const { p, rows, T } = timelineNow(), n = rows.length, i = sceneAt(n);
      if (!p.facts.length || p.chars.length < 2) { page.innerHTML = emptyCase(p); wireEmpty(); return; }
      const reader = p.chars.find(c => c.reader), fl = flagsFor().filter(f => !f.later && (f.kind === 'slip' || f.kind === 'pov') && f.sc <= i);
      const slips = {}; fl.forEach(f => { const k = f.c + '|' + f.f; slips[k] = (slips[k] || 0) + 1; });
      const was = i >= 0 ? (k, f) => T.after(k, f, i - 1).st : () => 'unknown';
      const rk = reader ? new Set(p.facts.filter(f => M.knowing(T.after(reader.id, f.id, i).st)).map(f => f.id)) : new Set();
      const cw = Math.round(K.clamp((F.w - 150) / p.facts.length, 46, F.touch ? 60 : 72)), short = page.clientHeight < 420;
      const chh = Math.round(K.clamp((page.clientHeight - 170) / p.chars.length, F.root.classList.contains('ck-low') ? 38 : 44, 58));
      let html = '<div class="wk-card' + (short ? ' wk-short' : '') + '" style="--cw:' + cw + 'px;--ch:' + chh + 'px"><table class="wk-mx"><thead><tr><th class="wk-corner"><span class="ck-k">' + (i < 0 ? 'Before' : 'Scene ' + (i + 1)) + '</span></th>';
      p.facts.forEach((f, j) => { html += `<th class="wk-fh"><button data-fact="${K.esc(f.id)}" aria-label="Fact ${M.letter(j)}: ${K.esc(f.text)}" title="${K.esc(f.text)}"><span class="wk-ft">${K.esc(f.text)}</span><span class="wk-let">${M.letter(j)}</span></button></th>`; });
      html += '</tr></thead><tbody>';
      p.chars.forEach(c => {
        let ahead = 0;
        const cells = p.facts.map((f, j) => {
          const s = T.after(c.id, f.id, i), w = was(c.id, f.id), ch = s.st !== w, irony = !c.reader && rk.has(f.id) && !M.knowing(s.st), sl = slips[c.id + '|' + f.id] || 0;
          if (irony) ahead++;
          return `<td><button class="wk-cell st-${s.st}${ch ? ' new' : ''}${irony ? ' irony' : ''}${s.late ? ' late' : ''}" data-c="${K.esc(c.id)}" data-f="${K.esc(f.id)}" aria-label="${K.esc(c.name)}, ${M.letter(j)}: ${M.WORDS[s.st]}${sl ? ', ' + K.plural(sl, 'slip') : ''}">${glyph(s.st)}${sl ? '<em class="wk-notch" aria-hidden="true"></em>' : ''}${s.late ? '<span class="wk-late" aria-hidden="true">↶</span>' : ''}</button></td>`;
        }).join('');
        html += `<tr class="${c.reader ? 'wk-reader' : ''}"><th><button class="wk-name" data-char="${K.esc(c.id)}" style="--h:${K.hues[c.hue]}">${c.reader ? IC.eye : '<i></i>'}<span class="ck-cut">${K.esc(c.name)}</span>${ahead && !c.reader ? `<small title="The reader knows ${ahead} that ${K.esc(c.name)} doesn’t">−${ahead}</small>` : ''}</button></th>${cells}</tr>`;
      });
      html += `</tbody></table></div>
        <div class="wk-legend">${['knows', 'suspects', 'wrong', 'pretends', 'forgets', 'unknown'].map(s => `<span class="st-${s}">${glyph(s)}${{ knows: 'knows', suspects: 'suspects', wrong: 'wrong', pretends: 'pretends', forgets: 'forgot', unknown: 'not yet' }[s]}</span>`).join('')}<span class="lg-irony"><i></i>reader ahead</span><span class="lg-slip">${glyph('slip')}slip</span></div>`;
      const sx = page.querySelector('.wk-card') ? page.querySelector('.wk-card').scrollLeft : 0;
      page.innerHTML = html;
      const card = page.querySelector('.wk-card'); card.scrollLeft = sx;
      if (!scrubbing) page.querySelectorAll('.wk-cell.new').forEach(b => b.classList.remove('new'));
      page.onclick = e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.c) cell(b.dataset.c, b.dataset.f);
        else if (b.dataset.fact) editFact(b.dataset.fact);
        else if (b.dataset.char) editChar(b.dataset.char);
      };
      if (p.sample && i <= 0) F.coach('Drag the scene bar to watch who learns what', 'scrub');
    }
    function emptyCase(p) {
      const sug = A.R && A.pid === p.id ? M.suggest(A.R, p) : [];
      const noChars = p.chars.length < 2;
      return `<div class="ck-empty">${IC.matrix}<b>${noChars ? 'Who is in the story?' : 'What are the secrets?'}</b>
        ${noChars && sug.length ? '<div class="ck-chips wk-sug">' + sug.slice(0, 6).map(s => `<button class="ck-chip" data-sug="${K.esc(s[0])}">${K.icon('plus')}${K.esc(s[0])}</button>`).join('') + '</div>' : ''}
        <div class="wk-start">${noChars ? `<button class="ck-b go" data-x="char">${K.icon('plus')}Character</button>` : `<button class="ck-b go" data-x="fact">${K.icon('plus')}Fact</button><button class="ck-b" data-x="tpl">From a template</button>`}</div></div>`;
    }
    function wireEmpty() {
      page.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.sug) addChar(b.dataset.sug); else if (b.dataset.x === 'char') editChar(null); else if (b.dataset.x === 'fact') editFact(null); else if (b.dataset.x === 'tpl') templates(); };
    }

    // ---- lanes: one line per character, the facts as marks on it
    function drawLanes() {
      const { p, rows, T } = timelineNow(), n = rows.length, i = sceneAt(n);
      if (!p.facts.length || p.chars.length < 2) { page.innerHTML = emptyCase(p); wireEmpty(); return; }
      const W = Math.max(44, Math.min(72, Math.floor((F.w - 130) / (n + 1)))), cols = n + 1, letterOf = {}, clusters = {};
      p.facts.forEach((f, j) => { letterOf[f.id] = M.letter(j); });
      const slips = flagsFor().filter(f => !f.later && (f.kind === 'slip' || f.kind === 'pov'));
      let head = `<div class="wk-lrow wk-lhead"><div class="wk-lname"></div><div class="wk-lane" style="width:${cols * W}px">`;
      for (let k = -1; k < n; k++) { const fb = k >= 0 && rows[k].t != null && rows[k].t < k + 1 - 0.01; head += `<span class="wk-lcol${k === i ? ' on' : ''}${fb ? ' fb' : ''}" style="left:${(k + 1) * W}px;width:${W}px" data-k="${k}">${k < 0 ? '0' : k + 1}${fb ? '<i>↶</i>' : ''}</span>`; }
      head += '</div></div>';
      let body = '';
      p.chars.forEach(c => {
        const marks = {};
        p.facts.forEach(f => T.events(c.id, f.id).forEach(e => { const k = e.s ? T.idx[e.s] : -1; if (k == null) return; (marks[k] = marks[k] || []).push({ e, st: e.st, f: f.id }); }));
        slips.filter(s => s.c === c.id).forEach(s => { (marks[s.sc] = marks[s.sc] || []).push({ slip: s, st: 'slip', f: s.f }); });
        const depth = Math.max(1, ...Object.values(marks).map(l => l.length)), H = Math.max(44, 18 + depth * 20);
        let lane = `<div class="wk-lrow${c.reader ? ' wk-reader' : ''}"><button class="wk-lname" data-char="${K.esc(c.id)}" style="--h:${K.hues[c.hue]}">${c.reader ? IC.eye : '<i></i>'}<span class="ck-cut">${K.esc(c.name)}</span></button><div class="wk-lane" style="width:${cols * W}px;height:${H}px"><span class="wk-band" style="left:${(i + 1) * W}px;width:${W}px"></span><s style="left:${W / 2}px;right:${W / 2}px"></s>`;
        Object.keys(marks).forEach(k => {
          const l = marks[k], x = (+k + 1) * W + W / 2;
          clusters[c.id + '|' + k] = l;
          lane += `<button class="wk-mark${+k > i ? ' ahead' : ''}" style="left:${x}px;height:${Math.max(36, l.length * 20 + 10)}px" data-cl="${K.esc(c.id)}|${k}" aria-label="${K.esc(c.name)}, ${+k >= 0 ? 'scene ' + (+k + 1) : 'before the story'}: ${l.map(m => (m.slip ? 'slip ' : M.VERB[m.st] + ' ') + letterOf[m.f]).join(', ')}">${l.map(m => `<span class="st-${m.slip ? 'slip' : m.st}">${glyph(m.slip ? 'slip' : m.st)}<b>${letterOf[m.f]}</b></span>`).join('')}</button>`;
        });
        body += lane + '</div></div>';
      });
      const keyRow = `<div class="wk-lkey">${p.facts.map((f, j) => `<button class="wk-lfact" data-fact="${K.esc(f.id)}"><b>${M.letter(j)}</b><span class="ck-cut">${K.esc(f.text)}</span></button>`).join('')}</div>`;
      const sx = page.querySelector('.wk-lanes') ? page.querySelector('.wk-lanes').scrollLeft : null;
      page.innerHTML = `<div class="wk-card wk-lanes">${head}${body}</div>${keyRow}`;
      const box = page.querySelector('.wk-lanes');
      box.scrollLeft = sx != null ? sx : Math.max(0, (i + 1) * W - box.clientWidth / 2);
      page.onclick = e => {
        const b = e.target.closest('button, .wk-lcol'); if (!b) return;
        if (b.dataset.k != null) setScene(+b.dataset.k);
        else if (b.dataset.cl) {
          const l = clusters[b.dataset.cl], c = b.dataset.cl.split('|')[0], openOne = m => (m.slip ? openFlag(m.slip) : cell(c, m.f, m.e.id));
          if (l.length === 1) openOne(l[0]);
          else F.menu(b, l.map(m => ({ label: letterOf[m.f] + ' · ' + (m.slip ? 'slip' : M.VERB[m.st] + (m.e.how ? ' (' + M.HOWW[m.e.how] + ')' : '')), icon: m.slip ? 'flag' : 'edit', run: () => openOne(m) })));
        }
        else if (b.dataset.fact) editFact(b.dataset.fact);
        else if (b.dataset.char) editChar(b.dataset.char);
      };
    }

    // ---- the flags
    let selRange = null;
    const GRADE = { sure: 'Sure', likely: 'Likely', look: 'Look' };
    function drawCheck() {
      const p = proj(), all = flagsFor().filter(f => !selRange || f.from == null || (f.from >= selRange[0] && f.from <= selRange[1]));
      if (A.err && A.pid === p.id) { page.innerHTML = `<div class="ck-empty">${IC.check}<b>${A.err}</b><p class="ck-p">${p.room ? '“' + K.esc(p.room) + '”' : ''}</p><div class="wk-start"><button class="ck-b go" data-x="src">Choose the story</button></div></div>`; page.onclick = e => { if (e.target.closest('[data-x]')) source(); }; return; }
      if (!A.R || A.pid !== p.id) { page.innerHTML = `<div class="ck-empty">${IC.check}<b>Reading…</b></div>`; return; }
      const f = P.filter, groups = { all: x => !x.later, sure: x => !x.later && x.grade === 'sure', likely: x => !x.later && x.grade === 'likely', look: x => !x.later && x.grade === 'look', later: x => x.later };
      const shown = all.filter(groups[f] || groups.all), cnt = k => all.filter(groups[k]).length;
      const chips = [['all', 'All'], ['sure', 'Sure'], ['likely', 'Likely'], ['look', 'Look'], ['later', 'Later']].map(([k, l]) => `<button class="ck-chip g-${k}" aria-pressed="${f === k}" data-filter="${k}">${l}<b>${cnt(k)}</b></button>`).join('');
      const R = A.R, stats = `<div class="ck-stats wk-cstats"><div class="ck-stat"><span class="ck-k">Lines</span><b class="ck-v">${K.num(R.lines.length)}</b></div><div class="ck-stat"><span class="ck-k">Speakers found</span><b class="ck-v">${R.lines.length ? Math.round(R.lines.filter(l => l.c).length / R.lines.length * 100) : 0}%</b></div><div class="ck-stat"><span class="ck-k">Read in</span><b class="ck-v">${A.ms < 1000 ? A.ms + ' ms' : (A.ms / 1000).toFixed(1) + ' s'}</b></div></div>`;
      const list = shown.slice(0, 300).map(x => card(x, p)).join('');
      page.innerHTML = `${stats}${selRange ? `<div class="wk-selbar"><span>In the selection</span><button class="ck-b bare sm" data-x="unsel">${K.icon('x')}All of it</button></div>` : ''}<div class="ck-chips line wk-filters">${chips}</div>
        <div class="wk-flags">${list || `<div class="ck-empty wk-clear">${K.icon('check')}<b>${f === 'later' ? 'Nothing set aside' : 'No slips'}</b></div>`}</div>`;
      page.onclick = e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.filter) { P.set('filter', b.dataset.filter); drawCheck(); return; }
        if (b.dataset.x === 'unsel') { selRange = null; draw(); return; }
        const x = flagsFor()[+b.closest('[data-i]').dataset.i]; if (!x) return;
        answer(x, b.dataset.a);
      };
    }
    function card(x, p) {
      const w = M.sayFlag(x, p, A.R.scenes, A.rows, A.text), j = p.facts.findIndex(f => f.id === x.f), i = flagsFor().indexOf(x);
      const scene = x.sc >= 0 ? `Scene ${x.sc + 1} · ${K.esc(M.sceneName(A.rows, A.R.scenes, x.sc))}` : 'The whole story';
      let quote = '';
      if (x.from != null && (x.kind === 'slip' || x.kind === 'pov')) {
        const t = A.text, a = x.from, z = x.to, h0 = x.hit[0], h1 = x.hit[1], pre = Math.max(a, h0 - 70), post = Math.min(z, h1 + 70);
        quote = `<blockquote class="wk-q">${pre > a ? '…' : ''}${K.esc(t.slice(pre, h0))}<mark>${K.esc(t.slice(h0, h1))}</mark>${K.esc(t.slice(h1, post))}${post < z ? '…' : ''}</blockquote>`;
      }
      const who = (p.chars.find(c => c.id === x.c) || {}).name || '';
      const btns = x.kind === 'slip' || x.kind === 'pov'
        ? `<button class="ck-b sm" data-a="jump">${IC.jump}Jump</button><button class="ck-b sm" data-a="later">${x.later ? 'Back' : 'Later'}</button><button class="ck-b sm soft" data-a="knows"><span class="ck-cut">${K.esc(who)} knows</span></button><button class="ck-b sm bare" data-a="no">Not meant</button>`
        : `<button class="ck-b sm" data-a="open">${K.icon('edit')}Open</button><button class="ck-b sm" data-a="later">${x.later ? 'Back' : 'Later'}</button><button class="ck-b sm bare" data-a="no">Not meant</button>`;
      return `<div class="wk-flag g-${x.grade}${x.later ? ' later' : ''}" data-i="${i}"><div class="wk-fl-top"><span class="wk-grade">${x.kind === 'slip' || x.kind === 'pov' ? glyph('slip') : K.icon('info')}${GRADE[x.grade]}</span><span class="ck-k ck-cut">${scene}</span></div>
        <div class="wk-fl-head"><b>${K.esc(w.head)}</b></div>${quote}
        <div class="wk-fl-then"><span class="wk-ftag"><b>${j >= 0 ? M.letter(j) : '?'}</b>${K.esc(w.fact)}</span>${w.then ? ' <span>' + K.esc(w.then) + '</span>' : ''}</div>
        <div class="wk-fl-btns">${btns}</div></div>`;
    }
    function answer(x, a) {
      const p = cur(); if (!p) return;
      F.coach.done();
      if (a === 'jump') return jump(x.hit ? x.hit[0] : x.from, x.hit ? x.hit[1] : x.to);
      if (a === 'open') { if (x.kind === 'nobody') return editFact(x.f); return cell(x.c, x.f, x.ev); }
      const name = (D.state.chars.find(c => c.id === x.c) || {}).name || 'They';
      if (a === 'later') {
        const m = D.state.marks.find(m => m.p === p.id && m.k === x.k);
        if (m) remove('marks', [m.id], '', () => soon(0));
        else { D.state.marks.push({ id: K.uid(), u: now(), o: nextO('marks'), p: p.id, k: x.k, v: 'later', c: x.c || '', f: x.f, q: x.from != null ? A.text.slice(x.from, x.to).slice(0, 80) : '' }); save(); F.play('card'); F.flash('Set aside for later', 900, 0.3); soon(0); }
        return;
      }
      if (a === 'no') {
        const old = D.state.marks.find(m => m.p === p.id && m.k === x.k);
        if (old) { old.v = 'no'; touch(old); } else D.state.marks.push({ id: K.uid(), u: now(), o: nextO('marks'), p: p.id, k: x.k, v: 'no', c: x.c || '', f: x.f, q: x.from != null ? A.text.slice(x.from, x.to).slice(0, 80) : '' });
        save(); F.play('card'); soon(0);
        const id = (D.state.marks.find(m => m.p === p.id && m.k === x.k) || {}).id;
        F.snack('Not flagged again', 'Undo', () => remove('marks', [id], '', () => soon(0)));
        return;
      }
      if (a === 'knows') {
        const row = A.rows[x.sc]; if (!row) return;
        const e = { id: K.uid(), u: now(), o: nextO('events'), p: p.id, c: x.c, f: x.f, s: row.id, st: 'knows', how: '', by: '', note: '', a: M.anchor(A.text, x.from, x.from + 40) };
        D.state.events.push(e); save(); F.play('pop'); soon(0);
        F.snack(name + ' knows it from here on', 'Undo', () => remove('events', [e.id], '', () => soon(0)));
      }
    }
    function openFlag(x) { if (!x) return; go('check'); F.later(() => { const n = F.q('.wk-flag[data-i="' + flagsFor().indexOf(x) + '"]'); if (n) { n.scrollIntoView({ block: 'center' }); n.classList.add('ping'); } }, 60); }

    // to the place in the note: it is selected
    function jump(from, to) {
      const p = cur(); if (!p) return;
      if (!p.room) {
        F.sheet({ title: 'Put the story into a note?', html: '<p class="ck-p">Then a jump can select the line, and you can try the fixes.</p>', buttons: [{ label: 'Cancel' }, { label: 'Into a new note', go: true, run: () => { putSample(from, to); } }] });
        return;
      }
      const a = A.text != null ? M.anchor(A.text, from, to) : null;
      const place = () => {
        const e = Cade.editor, t = e.state.doc.toString();
        let r = t === A.text ? { from, to } : a && M.resolve(t, a);
        if (!r) { K.toast('That line has changed', 'info'); return; }
        r = { from: K.clamp(r.from, 0, t.length), to: K.clamp(r.to, 0, t.length) };
        try { e.dispatch({ selection: { anchor: r.from, head: r.to }, effects: Cade.CM.EditorView.scrollIntoView(r.from, { y: 'center' }) }); } catch (er) { e.dispatch({ selection: { anchor: r.from, head: r.to }, scrollIntoView: true }); }
        if (F.touch) { try { Cade.minimizePanel(F.panel); } catch (er) {} } else e.focus();
      };
      if (isOpen(p)) place();
      else Promise.resolve(Cade.roomsApi.switchRoom(p.room)).then(() => F.later(place, 250), () => K.toast(ERR_ROOM, 'error'));
    }
    function putSample(from, to) {
      const p = cur(); if (!p || !sample) return;
      const R = Cade.roomsApi, have = new Set(R.list().map(x => x.toLowerCase()));
      let name = 'the regulator', k = 2;
      while (have.has(name)) name = 'the regulator ' + k++;
      Promise.resolve(R.write(name, sample.text, { create: true, reason: 'whoknows' })).then(() => {
        const real = R.list().find(x => x.toLowerCase() === name) || name;
        return Promise.resolve(R.switchRoom(real)).then(() => real);
      }).then(real => {
        const q = D.state.projects.find(x => x.id === p.id); if (!q) return;
        q.room = real; touch(q); save();
        F.later(() => { A.text = sample.text; jump(from, to); soon(400); }, 200);
      }).catch(e => K.toast('Could not make the note: ' + (e && e.message || e), 'error'));
    }

    // ---- the cast page: story, characters, facts, scenes, notes
    function drawCast() {
      const p = proj(), rows = sceneRows(), R = A.R && A.pid === p.id ? A.R : null, sug = R ? M.suggest(R, p) : [];
      const said = R ? R.said : {}, hits = {}; if (R) R.touches.forEach(t => { hits[t.f] = (hits[t.f] || 0) + 1; });
      const src = K.esc(srcName(p));
      const chars = p.chars.map(c => `<button class="ck-row" data-char="${K.esc(c.id)}"><i class="wk-dot" style="--h:${K.hues[c.hue]}">${c.reader ? IC.eye : ''}</i><span class="main"><span class="ck-cut wk-rn">${K.esc(c.name)}${c.narr ? ' <small class="wk-tag">I</small>' : ''}</span><span class="sub ck-cut">${c.reader ? 'Learns in reading order' : [c.pr, (c.al || []).join(', ')].filter(Boolean).map(K.esc).join(' · ') || '–'}</span></span>${R && !c.reader ? `<span class="wk-n">${K.num(said[c.id] || 0)}<small>lines</small></span>` : ''}</button>`).join('');
      const facts = p.facts.map((f, j) => `<button class="ck-row" data-fact="${K.esc(f.id)}"><b class="wk-let">${M.letter(j)}</b><span class="main"><span class="ck-cut">${K.esc(f.text)}</span><span class="sub ck-cut">${f.keys.length ? f.keys.map(K.esc).join(', ') : 'No key words yet'}</span></span>${R ? `<span class="wk-n">${K.num(hits[f.id] || 0)}<small>hits</small></span>` : ''}</button>`).join('');
      const scenes = rows.map((r, i) => { const fb = r.t != null && r.t < i + 1 - 0.01, pov = r.pov && p.chars.find(c => c.id === r.pov); return `<button class="ck-row" data-scene="${i}"><b class="wk-sn">${i + 1}</b><span class="main"><span class="ck-cut">${K.esc(title(rows, i))}</span><span class="sub ck-cut">${[fb ? '↶ ' + storyWhen(r.t, rows) : '', pov ? 'View: ' + K.esc(pov.name) : '', R && R.scenes[i] ? K.plural(R.scenes[i].words, 'word') : ''].filter(Boolean).join(' · ')}</span></span></button>`; }).join('');
      page.innerHTML = `
        <section class="wk-sec"><div class="wk-sh"><span class="ck-k">Story</span></div><div class="ck-list"><button class="ck-row" data-x="src">${K.icon('file')}<span class="main"><span class="ck-cut">${src}</span><span class="sub">${A.err && A.pid === p.id ? A.err : R ? K.plural(R.scenes.length, 'scene') + ' · ' + K.num(A.words) + ' words' : ''}</span></span>${K.icon('next')}</button></div>${p.sample ? `<button class="ck-b bare sm wk-rm" data-x="rmsample">${K.icon('trash')}Remove the sample</button>` : ''}</section>
        <section class="wk-sec"><div class="wk-sh"><span class="ck-k">Characters</span><button class="ck-b sm" data-x="char">${K.icon('plus')}Add</button></div>
          ${sug.length ? '<div class="ck-chips wk-sug">' + sug.map(s => `<button class="ck-chip" data-sug="${K.esc(s[0])}">${K.icon('plus')}${K.esc(s[0])}<small>${s[1]}</small></button>`).join('') + '</div>' : ''}
          <div class="ck-list">${chars}</div></section>
        <section class="wk-sec"><div class="wk-sh"><span class="ck-k">Facts</span><button class="ck-b sm" data-x="tpl">Template</button><button class="ck-b sm" data-x="selfact"${isOpen(p) ? '' : ' hidden'}>From selection</button><button class="ck-b sm" data-x="fact">${K.icon('plus')}Add</button></div><div class="ck-list">${facts || '<p class="ck-p wk-none">–</p>'}</div></section>
        <section class="wk-sec"><div class="wk-sh"><span class="ck-k">Scenes</span>${isOpen(p) ? `<button class="ck-b sm" data-x="cut">Split at the cursor</button>` : ''}</div><div class="ck-list">${scenes || '<p class="ck-p wk-none">–</p>'}</div></section>
        <section class="wk-sec"><div class="wk-sh"><span class="ck-k">Notes</span></div><textarea class="ck-in wk-notes" rows="4" aria-label="Notes">${K.esc(p.notes)}</textarea></section>`;
      const notes = page.querySelector('.wk-notes');
      notes.addEventListener('input', () => { const q = D.state.projects.find(x => x.id === p.id); if (!q) return; q.notes = notes.value.slice(0, 4000); touch(q); D.saveSoon(800); });
      page.onclick = e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.char) editChar(b.dataset.char);
        else if (b.dataset.fact) editFact(b.dataset.fact);
        else if (b.dataset.scene) editScene(+b.dataset.scene);
        else if (b.dataset.sug) addChar(b.dataset.sug);
        else ({ src: source, char: () => editChar(null), fact: () => editFact(null), tpl: templates, selfact: factFromSelection, cut: cutHere, rmsample: removeProject })[b.dataset.x]();
      };
    }
    const storyWhen = (t, rows) => { if (t == null) return ''; const k = Math.floor(t + 1e-6); return k <= 0 ? 'before scene 1' : 'after scene ' + k; };

    // ---- sheets
    function cell(c, f, eid) {
      const p = proj(), ch = p.chars.find(x => x.id === c), fa = p.facts.find(x => x.id === f); if (!ch || !fa) return;
      const { rows, T } = timelineNow(), n = rows.length, i = sceneAt(n), j = p.facts.indexOf(fa);
      let editing = eid ? p.events.find(e => e.id === eid) : null;
      const list = () => T.events(c, f).map(e => { const k = e.s ? T.idx[e.s] : -1, by = e.by && p.chars.find(x => x.id === e.by); return `<button class="ck-row wk-ev${editing && editing.id === e.id ? ' on' : ''}" data-ev="${K.esc(e.id)}"><span class="st-${e.st}">${glyph(e.st)}</span><span class="main"><span>${STATE_LABEL[e.st]}${e.how ? ' · ' + HOW_LABEL[e.how].toLowerCase() : ''}${by ? ' from ' + K.esc(by.name) : ''}</span><span class="sub ck-cut">${k < 0 ? 'Before the story' : 'Scene ' + (k + 1) + ' · ' + K.esc(title(rows, k))}${e.a ? ' · at a line' : ''}</span></span></button>`; }).join('');
      const node = K.el('div', { class: 'wk-form' });
      const fill = () => {
        const e = editing || { st: 'knows', s: i >= 0 && rows[i] ? rows[i].id : '', how: ch.reader ? 'read' : 'told', by: '', note: '' };
        const mine = flagsFor().filter(x => x.c === c && x.f === f && !x.later);
        node.innerHTML = `<div class="wk-cellhead"><span class="wk-ftag"><b>${M.letter(j)}</b>${K.esc(fa.text)}</span></div>
          ${T.events(c, f).length ? '<div class="ck-list wk-evs">' + list() + '</div>' : ''}
          ${mine.length ? `<div class="wk-mini">${mine.slice(0, 3).map(x => `<button class="ck-b sm no" data-slip="${flagsFor().indexOf(x)}">${glyph('slip')}Slip in scene ${x.sc + 1}</button>`).join('')}</div>` : ''}
          <div class="ck-k">${editing ? 'Change' : 'New'}</div>
          <div class="wk-states"></div>
          <label class="ck-field"><span class="ck-k">When</span><select class="ck-in" data-k="s"><option value="">Before the story</option>${rows.map((r, k) => `<option value="${K.esc(r.id)}"${r.id === e.s ? ' selected' : ''}>${k + 1}. ${K.esc(title(rows, k))}</option>`).join('')}</select></label>
          <div class="ck-field"><span class="ck-k">How</span><div class="ck-chips wk-hows">${M.HOWS.map(h => `<button class="ck-chip" data-how="${h}" aria-pressed="${e.how === h}">${HOW_LABEL[h]}</button>`).join('')}</div></div>
          <label class="ck-field wk-by"><span class="ck-k">From</span><select class="ck-in" data-k="by"><option value="">–</option>${p.chars.filter(x => x.id !== c && !x.reader).map(x => `<option value="${K.esc(x.id)}"${x.id === e.by ? ' selected' : ''}>${K.esc(x.name)}</option>`).join('')}</select></label>
          <label class="ck-field"><span class="ck-k">Note</span><input class="ck-in" data-k="note" maxlength="300" value="${K.esc(e.note || '')}"></label>`;
        const seg = K.seg({ options: M.STATES.map(s => [s, STATE_LABEL[s]]), value: e.st, label: 'State' }); seg.classList.add('wk-seg');
        [...seg.children].forEach((b, k) => { b.insertAdjacentHTML('afterbegin', '<span class="st-' + M.STATES[k] + '">' + glyph(M.STATES[k]) + '</span>'); });
        node.querySelector('.wk-states').append(seg);
        node.dataset.how = e.how || '';
        const byRow = node.querySelector('.wk-by'), showBy = () => { byRow.hidden = !/told|overheard|read/.test(node.dataset.how); };
        showBy();
        node.querySelectorAll('[data-how]').forEach(b => { b.onclick = () => { const on = node.dataset.how !== b.dataset.how; node.dataset.how = on ? b.dataset.how : ''; node.querySelectorAll('[data-how]').forEach(x => x.setAttribute('aria-pressed', x.dataset.how === node.dataset.how)); if (b.dataset.how === 'always' && on) node.querySelector('[data-k="s"]').value = ''; showBy(); }; });
        node.querySelectorAll('[data-ev]').forEach(b => { b.onclick = () => { editing = p.events.find(x => x.id === b.dataset.ev) || null; fill(); sh.qa('.ck-sheet-foot .no').forEach(x => { x.hidden = !editing; }); }; });
        node.querySelectorAll('[data-slip]').forEach(b => { b.onclick = () => { sh.close(); openFlag(flagsFor()[+b.dataset.slip]); }; });
        node.seg = seg;
      };
      const sh = F.sheet({ title: ch.name, node, buttons: [{ label: 'Delete', no: true, run: () => { if (!editing) return false; remove('events', [editing.id], 'Removed', () => soon(0)); } }, { label: 'Save', go: true, run: () => {
        const v = k => node.querySelector('[data-k="' + k + '"]').value, how = node.dataset.how;
        const x = editing ? D.state.events.find(e => e.id === editing.id) : null;
        const row = { st: node.seg.value, s: v('s'), how, by: /told|overheard|read/.test(how) ? v('by') : '', note: v('note').trim().slice(0, 300) };
        if (x) { Object.assign(x, row); touch(x); } else D.state.events.push(Object.assign({ id: K.uid(), u: now(), o: nextO('events'), p: p.id, c, f }, row));
        save(); F.play('pop'); draw(); soon(0);
      } }] });
      fill();
      sh.qa('.ck-sheet-foot .no').forEach(x => { x.hidden = !editing; });
    }
    function editChar(id) {
      const p = proj(), c = id ? p.chars.find(x => x.id === id) : null; if (id && !c) return;
      let hue = c ? c.hue : (p.chars.length * 5) % 11;
      const node = K.el('div', { class: 'wk-form', html: `<label class="ck-field"><span class="ck-k">Name</span><input class="ck-in" data-k="name" maxlength="60" value="${K.esc(c ? c.name : '')}"></label>
        ${c && c.reader ? '' : `<label class="ck-field"><span class="ck-k">Also called</span><input class="ck-in" data-k="al" maxlength="300" placeholder="Mrs. Pike, the widow" value="${K.esc(c ? c.al.join(', ') : '')}"></label><div class="ck-field"><span class="ck-k">Pronoun</span><div class="wk-pr"></div></div><div class="wk-narr"></div>`}
        <div class="ck-field"><span class="ck-k">Color</span><div class="wk-hues">${K.hues.map((h, k) => `<button class="wk-hue" data-hue="${k}" style="--h:${h}" aria-label="Color ${k + 1}" aria-pressed="${k === hue}"></button>`).join('')}</div></div>` });
      let pr = c ? c.pr : '', narr = c ? c.narr : 0;
      if (!(c && c.reader)) {
        node.querySelector('.wk-pr').append(K.seg({ options: [['he', 'he'], ['she', 'she'], ['they', 'they'], ['it', 'it'], ['', '–']], value: pr, label: 'Pronoun', onChange: v => { pr = v; } }));
        node.querySelector('.wk-narr').append(K.toggle({ label: 'Tells the story as “I”', value: !!narr, onChange: v => { narr = v ? 1 : 0; } }));
      }
      node.querySelectorAll('[data-hue]').forEach(b => { b.onclick = () => { hue = +b.dataset.hue; node.querySelectorAll('[data-hue]').forEach(x => x.setAttribute('aria-pressed', x === b)); }; });
      const sh = F.sheet({ title: c ? (c.reader ? 'The Reader' : c.name) : 'New character', node, buttons: (c && !c.reader ? [{ label: 'Delete', no: true, run: () => { const ev = D.state.events.filter(e => e.c === c.id || e.by === c.id).map(e => e.id); remove('events', ev); remove('chars', [c.id], c.name + ' removed', () => soon(0)); } }] : []).concat([{ label: c ? 'Save' : 'Add', go: true, run: () => {
        const name = node.querySelector('[data-k="name"]').value.trim(); if (!name) { node.querySelector('[data-k="name"]').focus(); return false; }
        const al = node.querySelector('[data-k="al"]') ? node.querySelector('[data-k="al"]').value.split(/[,;]/).map(s => s.trim()).filter(Boolean).slice(0, 12) : [];
        if (narr) D.state.chars.forEach(x => { if (x.p === p.id && x.narr && (!c || x.id !== c.id)) { x.narr = 0; touch(x); } });
        if (c) { const x = D.state.chars.find(r => r.id === c.id); if (!x) return; Object.assign(x, { name, al: c.reader ? [] : al, pr, narr, hue }); touch(x); }
        else D.state.chars.push({ id: K.uid(), u: now(), o: nextO('chars'), p: p.id, name, al, pr, narr, reader: 0, hue });
        save(); draw(); soon(0);
      } }]) });
      if (!c && !F.touch) sh.q('input').focus();
    }
    function addChar(name) {
      const p = proj(); if (!p) return;
      F.coach.done();
      const R = A.R, guess = R ? pronounGuess(R, name) : '';
      D.state.chars.push({ id: K.uid(), u: now(), o: nextO('chars'), p: p.id, name, al: [], pr: guess, narr: 0, reader: 0, hue: (p.chars.length * 5) % 11 });
      save(); F.play('pop'); F.flash(name + ' added', 900, 0.3); soon(0); draw();
    }
    // he or she: what the text says of them most often after their name
    function pronounGuess(R, name) {
      const t = R.text, re = new RegExp(escRe(name) + '\\b[^"“”\\n]{0,70}?\\b([Hh]e|[Ss]he|[Hh]is|[Hh]er|[Hh]im)\\b', 'g'); let m, he = 0, she = 0, k = 0;
      while ((m = re.exec(t)) && k++ < 200) { if (/^(he|his|him)$/i.test(m[1])) he++; else she++; }
      // "Jonah answered. He set down his bag": the next sentence's subject counts most
      const re2 = new RegExp(escRe(name) + '\\b[^"“”\\n.!?]{0,60}[.!?]\\s+(He|She)\\b', 'g'); k = 0;
      while ((m = re2.exec(t)) && k++ < 200) { if (m[1] === 'He') he += 2; else she += 2; }
      return he > she * 1.5 && he > 0 ? 'he' : she > he * 1.5 && she > 0 ? 'she' : '';
    }
    function editFact(id, pre) {
      const p = proj(), f = id ? p.facts.find(x => x.id === id) : null; if (id && !f) return;
      const v = f || pre || { text: '', keys: [], kind: 'secret' };
      let kind = v.kind || 'secret';
      const hits = A.R && A.pid === p.id && f ? A.R.touches.filter(t => t.f === f.id).length : null;
      const node = K.el('div', { class: 'wk-form', html: `<label class="ck-field"><span class="ck-k">Fact</span><textarea class="ck-in" data-k="text" rows="2" maxlength="140" placeholder="Ines is the heir">${K.esc(v.text)}</textarea></label>
        <label class="ck-field"><span class="ck-k">Key words</span><input class="ck-in" data-k="keys" maxlength="600" placeholder="heir, the will, inherit*" value="${K.esc(v.keys.join(', '))}"></label>
        <div class="ck-field"><span class="ck-k">Kind</span><div class="wk-kind"></div></div>${hits != null ? `<p class="ck-p">${hits ? 'Said ' + K.plural(hits, 'time') + ' in the story' : 'Not said in the story'}</p>` : ''}` });
      node.querySelector('.wk-kind').append(K.seg({ options: KINDS, value: kind, label: 'Kind', onChange: x => { kind = x; } }));
      const sh = F.sheet({ title: f ? 'Fact ' + M.letter(p.facts.indexOf(f)) : 'New fact', node, buttons: (f ? [{ label: 'Delete', no: true, run: () => { remove('events', D.state.events.filter(e => e.f === f.id).map(e => e.id)); remove('facts', [f.id], 'Fact removed', () => soon(0)); } }] : []).concat([{ label: f ? 'Save' : 'Add', go: true, run: () => {
        const text = node.querySelector('[data-k="text"]').value.trim().replace(/\s+/g, ' '); if (!text) { node.querySelector('[data-k="text"]').focus(); return false; }
        const keys = node.querySelector('[data-k="keys"]').value.split(/[,;\n]/).map(s => s.trim()).filter(Boolean).slice(0, 16);
        if (f) { const x = D.state.facts.find(r => r.id === f.id); if (!x) return; Object.assign(x, { text, keys, kind }); touch(x); }
        else { const x = { id: K.uid(), u: now(), o: nextO('facts'), p: p.id, text, keys, kind }; if (pre && pre.a) x.a = pre.a; D.state.facts.push(x); }
        save(); draw(); soon(0);
      } }]) });
      if (!f && !F.touch) sh.q('textarea').focus();
      if (pre && /\[/.test(v.text)) { const ta = sh.q('textarea'), k = v.text.indexOf('['); F.later(() => { try { ta.focus(); ta.setSelectionRange(k, v.text.indexOf(']') + 1); } catch (e) {} }, 60); }
    }
    function templates() {
      const sh = F.sheet({ title: 'A fact from a template', html: '<div class="ck-list">' + TEMPLATES.map((t, k) => `<button class="ck-row" data-t="${k}"><span class="main"><span>${K.esc(t[0])}</span><span class="sub ck-cut">${K.esc(t[2])}</span></span>${K.icon('next')}</button>`).join('') + '</div>' });
      sh.qa('[data-t]').forEach(b => { b.onclick = () => { const t = TEMPLATES[+b.dataset.t]; sh.close(); editFact(null, { text: t[2], keys: t[3].split(', '), kind: t[1] }); }; });
    }
    function factFromSelection() {
      const e = Cade.editor, s = e.state.selection.main, t = e.state.sliceDoc(s.from, s.to).trim().replace(/\s+/g, ' ');
      if (!t) { K.toast('Select a phrase in the note first', 'info'); return; }
      const stop = new Set('the a an and or of to in on at is was were be been it its his her their this that with for as by from but not'.split(' '));
      const ws = t.toLowerCase().replace(/[^a-z0-9’' ]/g, ' ').split(/\s+/).filter(w => w && !stop.has(w));
      const keys = [t.length <= 40 ? t.toLowerCase() : null].concat(ws.filter(w => w.length > 3).slice(0, 3)).filter(Boolean);
      editFact(null, { text: t.slice(0, 140), keys: [...new Set(keys)], kind: 'secret', a: M.anchor(e.state.doc.toString(), s.from, s.to) });
    }
    function editScene(i) {
      const p = proj(), rows = sceneRows(), r = rows[i]; if (!r || !p.scenes.find(x => x.id === r.id)) return;
      let t = r.t, pov = r.pov || '';
      const opts = [['', 'In reading order']].concat(rows.map((x, k) => [String(k + 0.5), k === 0 ? 'Before scene 1' : 'Between ' + k + ' and ' + (k + 1)])).concat([[String(rows.length + 0.5), 'After the last scene']]);
      const node = K.el('div', { class: 'wk-form', html: `<label class="ck-field"><span class="ck-k">Title</span><input class="ck-in" data-k="name" maxlength="80" placeholder="${K.esc(title(rows, i))}" value="${K.esc(r.name || '')}"></label>
        <label class="ck-field"><span class="ck-k">Happens</span><select class="ck-in" data-k="t">${opts.map(o => `<option value="${o[0]}"${(t == null ? '' : String(t)) === o[0] ? ' selected' : ''}>${o[1]}</option>`).join('')}</select></label>
        <label class="ck-field"><span class="ck-k">Point of view</span><select class="ck-in" data-k="pov"><option value="">–</option>${p.chars.filter(c => !c.reader).map(c => `<option value="${K.esc(c.id)}"${c.id === pov ? ' selected' : ''}>${K.esc(c.name)}</option>`).join('')}</select></label>` });
      const canJoin = isOpen(p) && i > 0 && A.R && A.pid === p.id;
      F.sheet({ title: 'Scene ' + (i + 1), node, buttons: (canJoin ? [{ label: 'Join with the one before', run: () => joinScene(i) }] : []).concat([{ label: 'Save', go: true, run: () => {
        const x = D.state.scenes.find(y => y.id === r.id); if (!x) return;
        const tv = node.querySelector('[data-k="t"]').value;
        Object.assign(x, { name: node.querySelector('[data-k="name"]').value.trim().slice(0, 80), t: tv === '' ? null : +tv, pov: node.querySelector('[data-k="pov"]').value });
        touch(x); save(); draw(); soon(0);
      } }]) });
    }
    function cutHere() {
      const p = D.state.projects.find(x => x.id === P.pid); if (!p) return;
      const e = Cade.editor, pos = e.state.selection.main.head, t = e.state.doc.toString(), line = e.state.doc.lineAt(pos);
      p.cuts = (p.cuts || []).concat([{ a: M.anchor(t, line.from, line.from + 40), j: 0 }]).slice(-300); touch(p); save(); F.flash('Split', 800, 0.3); soon(0);
    }
    function joinScene(i) {
      const p = D.state.projects.find(x => x.id === P.pid); if (!p || !A.R) return;
      const s = A.R.scenes[i]; p.cuts = (p.cuts || []).filter(c => { const r = M.resolve(A.text, c.a); return !(r && r.from >= s.from && r.from < s.body); });
      if (s.kind !== 'cut') p.cuts.push({ a: M.anchor(A.text, s.from, s.from + 40), j: 1 });
      touch(p); save(); soon(0);
    }
    function source() {
      const p = cur(); if (!p) return;
      let rooms = []; try { rooms = Cade.roomsApi.orderRooms(Cade.roomsApi.list()); } catch (e) {}
      const act = activeRoom();
      const sh = F.sheet({ title: 'The story', full: rooms.length > 8, html: `<div class="ck-list"><button class="ck-row" data-r="*"><span class="main"><span>The open note</span><span class="sub">Whichever it is</span></span>${p.room === '*' ? K.icon('check') : ''}</button>${p.sample ? `<button class="ck-row" data-r="__sample"><span class="main"><span>The sample story</span></span>${!p.room ? K.icon('check') : ''}</button>` : ''}${rooms.map(r => `<button class="ck-row" data-r="${K.esc(r)}"><span class="main"><span class="ck-cut">${K.esc(r)}</span>${r === act ? '<span class="sub">Open now</span>' : ''}</span>${r === p.room ? K.icon('check') : ''}</button>`).join('')}</div>` });
      sh.qa('[data-r]').forEach(b => { b.onclick = () => { const q = D.state.projects.find(x => x.id === p.id); if (!q) return; q.room = b.dataset.r === '__sample' ? null : b.dataset.r; touch(q); save(); sh.close(); A.R = null; draw(); soon(0); }; });
    }
    function checkSelection() {
      const e = Cade.editor, s = e.state.selection.main;
      if (s.empty) { K.toast('Select a part of the note first', 'info'); return; }
      selRange = [s.from, s.to]; go('check'); soon(0);
    }

    // ---- projects
    function projects() {
      const list = D.state.projects.slice().sort((a, b) => a.o - b.o);
      const html = `<div class="ck-list">${list.map(p => { const n = D.state.facts.filter(f => f.p === p.id).length, c = D.state.chars.filter(x => x.p === p.id && !x.reader).length; return `<div class="wk-prow"><button class="ck-row" data-p="${K.esc(p.id)}"><span class="main"><span class="ck-cut">${K.esc(p.name)}</span><span class="sub ck-cut">${K.plural(c, 'character')} · ${K.plural(n, 'fact')}${p.room ? ' · ' + K.esc(srcName(p)) : p.sample ? ' · sample' : ''}</span></span>${p.id === P.pid ? K.icon('check') : ''}</button><button class="ck-b bare sq" data-ren="${K.esc(p.id)}" aria-label="Rename">${K.icon('edit')}</button></div>`; }).join('')}</div>
        <div class="ck-btns"><button class="ck-b" data-x="new">${K.icon('plus')}From this note</button>${D.state.projects.some(p => p.sample) ? '' : '<button class="ck-b bare" data-x="sample">The sample</button>'}</div>`;
      const sh = F.sheet({ title: 'Projects', html });
      sh.qa('[data-p]').forEach(b => { b.onclick = () => { pick(b.dataset.p); sh.close(); }; });
      sh.qa('[data-ren]').forEach(b => { b.onclick = () => { sh.close(); rename(b.dataset.ren); }; });
      sh.qa('[data-x]').forEach(b => { b.onclick = () => { sh.close(); if (b.dataset.x === 'new') newProject(); else addSample(); }; });
    }
    function pick(id) { if (P.pid === id) return; P.set('pid', id); selRange = null; A.R = null; A.flags = []; A.err = ''; sel = null; draw(); soon(0); }
    function rename(id) {
      const p = D.state.projects.find(x => x.id === id); if (!p) return;
      const sh = F.sheet({ title: 'Project', html: `<label class="ck-field"><span class="ck-k">Name</span><input class="ck-in" maxlength="80" value="${K.esc(p.name)}"></label>`, buttons: [{ label: 'Delete', no: true, run: () => { P.set('pid', id); removeProject(); } }, { label: 'Save', go: true, run: () => { const v = sh.q('input').value.trim(); if (!v) return false; const q = D.state.projects.find(x => x.id === id); if (q) { q.name = v; touch(q); save(); draw(); } } }] });
    }
    function newProject() {
      const room = activeRoom(), text = Cade.editor ? Cade.editor.state.doc.toString() : '';
      const name = ((/^\s*#\s+(.+)$/m.exec(text) || [])[1] || room || 'Story').trim().slice(0, 80);
      const id = K.uid(), t = now();
      D.state.projects.push({ id, u: t, o: nextO('projects'), name, room: room || '*', sample: 0, breaks: 'auto', quotes: 'auto', notes: '', pov: '', cuts: [] });
      D.state.chars.push({ id: id + '-reader', u: t, o: -1, p: id, name: 'Reader', al: [], pr: '', narr: 0, reader: 1, hue: 11 });
      save(); P.set('pid', id); tab = 'cast'; P.set('tab', 'cast'); A.R = null; draw(); soon(0);
      F.coach('Tap the names found in the text to add them', 'sug');
    }
    function removeProject() {
      const p = cur(); if (!p) return;
      const drop = () => {
        const t = now(), ids = new Set([p.id]), kept = {};
        ['chars', 'facts', 'scenes', 'events', 'marks'].forEach(k => { kept[k] = D.state[k].filter(r => r.p === p.id); kept[k].forEach(r => ids.add(r.id)); D.state[k] = D.state[k].filter(r => r.p !== p.id); });
        kept.projects = D.state.projects.filter(x => x.id === p.id);
        D.state.projects = D.state.projects.filter(x => x.id !== p.id);
        ids.forEach(id => { D.state.gone[id] = t; });
        if (p.sample) P.set('noSample', true);
        save(); const next = D.state.projects[0]; P.set('pid', next ? next.id : ''); A.R = null; draw(); soon(0);
        F.snack((p.sample ? 'The sample' : '“' + p.name + '”') + ' removed', 'Undo', () => {
          Object.keys(kept).forEach(k => kept[k].forEach(r => { delete D.state.gone[r.id]; r.u = now(); D.state[k].push(r); }));
          if (p.sample) P.set('noSample', false);
          save(); pick(p.id);
        });
      };
      // the sample goes with one tap (Undo brings it back); a story of one's own asks first
      if (p.sample) { drop(); return; }
      F.confirm({ title: 'Remove “' + p.name + '”?', text: 'Its characters, facts and marks go with it. The story itself stays where it is.', ok: 'Remove', no: true }).then(y => { if (y) drop(); });
    }
    function addSample() {
      loadSample().then(S => {
        const ex = D.state.projects.find(p => p.sample); if (ex) { pick(ex.id); return; }
        const pid = 'sample-' + K.uid().slice(0, 5), st = M.fromSample(S, pid, now());
        ['projects', 'chars', 'facts', 'scenes', 'events', 'marks'].forEach(k => { D.state[k] = D.state[k].concat(st[k]); });
        D.state.projects.forEach((p, k) => { if (p.id === pid) p.o = nextO('projects'); });
        P.set('noSample', false); save(); P.set('pid', pid); tab = 'matrix'; P.set('tab', 'matrix'); const at = Object.assign({}, P.at); at[pid] = 0; P.set('at', at); A.R = null; draw(); soon(0);
      }, () => K.toast('The sample could not be loaded', 'error'));
    }

    // ---- settings
    function settings() {
      const p = cur(), node = K.el('div', { class: 'wk-form wk-set' });
      const row = (label, el) => { const r = K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, label), el]); node.append(r); };
      const setP = (k, v) => { const q = D.state.projects.find(x => x.id === P.pid); if (!q) return; q[k] = v; touch(q); save(); A.R = null; soon(0); };
      if (p) {
        row('Scene breaks', K.seg({ options: [['auto', 'Auto'], ['headings', 'Headings'], ['rules', '*** ---'], ['hand', 'By hand']], value: p.breaks, onChange: v => setP('breaks', v) }));
        row('Quotes', K.seg({ options: [['auto', 'Auto'], ['double', '“ ”'], ['single', '‘ ’'], ['dash', '— Dash']], value: p.quotes, onChange: v => setP('quotes', v) }));
      }
      row('Strictness', K.seg({ options: [['relaxed', 'Relaxed'], ['normal', 'Normal'], ['thorough', 'Thorough']], value: P.strict, onChange: v => { P.set('strict', v); soon(0); } }));
      node.append(K.toggle({ label: 'Read thoughts and narration too', value: P.thoughts, onChange: v => { P.set('thoughts', v); soon(0); } }));
      row('Colors', K.seg({ options: [['pastel', 'Soft'], ['strong', 'Strong'], ['none', 'Shapes only']], value: P.colors, onChange: v => { P.set('colors', v); look(); } }));
      node.append(K.toggle({ label: 'Larger text', value: P.big, onChange: v => { P.set('big', v); draw(); } }));
      node.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => F.setSound(v) }));
      node.append(K.el('button', { type: 'button', class: 'ck-b no wk-over', html: K.icon('restart') + 'Start over', onclick: startOver }));
      F.sheet({ title: 'Settings', node, buttons: [{ label: 'Done', go: true }] });
    }
    function startOver() {
      F.confirm({ title: 'Start over?', text: 'All projects, characters, facts and marks are removed on all your devices. Your notes stay as they are.', ok: 'Start over', no: true }).then(y => {
        if (!y) return;
        const t = now();
        ['projects', 'chars', 'facts', 'scenes', 'events', 'marks'].forEach(k => { D.state[k].forEach(r => { D.state.gone[r.id] = t; }); D.state[k] = []; });
        save(); F.unsheet(); P.set('pid', ''); P.set('at', {}); P.set('noSample', false); addSample();
      });
    }

    // ---- out and in
    function report() {
      const p = proj(); if (!p) return;
      const { rows, T } = timelineNow(), i = Math.max(0, sceneAt(rows.length)), sc = A.R && A.pid === p.id ? A.R.scenes : [];
      let kind = 'char', who = (p.chars.find(c => !c.reader) || p.chars[0]).id;
      const node = K.el('div', { class: 'wk-form' });
      const make = () => kind === 'matrix' ? M.reportMatrix(p, T, sc, i) : kind === 'scenes' ? M.reportScenes(p, T, sc, rows) : M.reportChar(p, T, sc, rows, who, i);
      const show = () => { node.querySelector('pre').textContent = make(); node.querySelector('.wk-who').hidden = kind !== 'char'; };
      node.append(K.seg({ options: [['char', 'One character'], ['matrix', 'Matrix'], ['scenes', 'Scene by scene']], value: kind, onChange: v => { kind = v; show(); } }));
      const whoSel = K.el('label', { class: 'ck-field wk-who', html: `<span class="ck-k">Who · by scene ${i + 1}</span><select class="ck-in">${p.chars.map(c => `<option value="${K.esc(c.id)}"${c.id === who ? ' selected' : ''}>${K.esc(c.name)}</option>`).join('')}</select>` });
      node.append(whoSel, K.el('pre', { class: 'wk-pre' }));
      whoSel.querySelector('select').onchange = e => { who = e.target.value; show(); };
      show();
      F.sheet({ title: 'Report', node, full: true, buttons: [{ label: 'Copy', run: () => { K.copy(make()); return false; } }, { label: 'Into the note', go: true, run: () => {
        const e = Cade.editor, at = e.state.selection.main.to, t = '\n' + make() + '\n';
        e.dispatch({ changes: { from: at, insert: t }, selection: { anchor: at + t.length } }); K.toast('Report in the note', 'success');
      } }] });
    }
    function saveFile() { const J = M.exportJSON(D.state, P.pid); if (!J) return; K.give(new Blob([JSON.stringify(J, null, 1)], { type: 'application/json' }), (cur().name.replace(/[^\w -]+/g, '').trim() || 'story') + '.whoknows.json'); }
    function openFile() {
      K.pick({ accept: '.json,application/json' }).then(f => f[0] && f[0].text()).then(t => {
        if (t == null) return;
        let J; try { J = JSON.parse(t); } catch (e) { K.toast('That file can’t be read', 'error'); return; }
        try { const pid = M.importJSON(D.state, J, K.uid, now()); save(); pick(pid); K.toast('“' + cur().name + '” opened', 'success'); } catch (e) { K.toast(e.message, 'error'); }
      });
    }

    // ---- keys
    function keys(k) {
      const n = sceneRows().length;
      if (k === 'ArrowLeft' || k === '[') { setScene(sceneAt(n) - 1); return true; }
      if (k === 'ArrowRight' || k === ']') { setScene(sceneAt(n) + 1); return true; }
      if (k === 'Home') { setScene(-1); return true; }
      if (k === 'End') { setScene(n - 1); return true; }
      if (/^[1-4]$/.test(k)) { go(['matrix', 'lanes', 'check', 'cast'][+k - 1]); return true; }
      if (k === 'c') { go('check'); soon(0); return true; }
      return false;
    }

    // the open note changes: read again, a little later
    const onEdit = u => { if (!u.docChanged) return; const p = cur(); if (isOpen(p)) soon(1400); };
    try { Cade.onEditorUpdate(onEdit); F.off(() => Cade.offEditorUpdate(onEdit)); } catch (e) {}
    F.on(document, 'cade-room-switched', () => { const p = cur(); if (p && p.room) soon(200); draw(); });
    F.onTheme(() => draw());

    F.peek = () => ({ tab, pid: P.pid, scene: sceneAt(sceneRows().length), flags: flagsFor().map(f => ({ kind: f.kind, grade: f.grade, sc: f.sc, c: f.c, f: f.f, later: f.later || 0 })), lines: A.R ? A.R.lines.length : 0, ms: A.ms, busy, state: D.state, err: A.err });

    // ---- it opens into the story at hand, or the sample
    if (!D.state.projects.some(p => p.id === P.pid)) P.set('pid', (D.state.projects[0] || {}).id || '');
    draw();
    if (!D.state.projects.length && !P.noSample) addSample(); else soon(0);
  }

  Cade.registerWidget({
    name: 'Who Knows What?',
    description: 'Track when your characters learn each secret and catch dialogue that gives it away too soon',
    icon: '🤫',
    tags: 'writing,fiction,characters,secrets,continuity,plot,timeline,novel,manuscript,dialogue,dramatic irony,mystery,reveal,story',
    open
  });
})();
