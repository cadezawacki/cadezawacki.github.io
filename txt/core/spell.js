/* Spelling: an English dictionary in two megabytes of memory.
 *
 * typo-js makes a table of 150,000 words out of hunspell's en_US. That takes a phone a good half second
 * and 60 MB, and a phone closes the apps that need the most first: the next look at the app is a cold
 * start then. So the table is made once, in a worker that goes away again, and only the words are kept:
 * sorted, one after the other in a byte array (Latin-1). A word is looked up by halving, and suggestions
 * go through the list once, so all of it runs right here, without a worker.
 *
 * The list has a cache of its own (BOX), so it outlives an update of the app. In there each word is one
 * byte that says how many letters it shares with the word before it (0x80 + n), then its other letters;
 * NEVER after a word that is right but isn't suggested. When it is gone, it is made anew.
 *
 * Loaded by txt.html when spell check is on: __cadeSpell.open() → Promise<{ check(words) → Promise<[bool]>,
 * suggest(word, limit) → Promise<[word]> }>. */
(function (root) {
  'use strict';
  const CDN = 'https://cdn.jsdelivr.net/npm/typo-js@1.2.5';
  const BOX = 'cade-words', NAME = './__cade/words-1', NEVER = 1;

  // The words of a dictionary as they are kept. Self-contained: the worker runs it from its source text.
  function build(Typo, aff, dic) {
    const typo = new Typo('en_US', aff, dic, { platform: 'any' }), fl = typo.flags || {}, table = typo.dictionaryTable;
    const never = [fl.NOSUGGEST, fl.FORBIDDENWORD].filter(Boolean), out = [];
    // (What only counts as a part of other words is right by the rules for numbers, below.)
    const words = Object.keys(table).filter(w => /^[!-~\xc0-\xff]{1,63}$/.test(w) && typo.checkExact(w)).sort();
    let last = '';
    for (const w of words) {
      let n = 0;
      while (n < last.length && last[n] === w[n]) n++;
      out.push(0x80 + n);
      for (let i = n; i < w.length; i++) out.push(w.charCodeAt(i));
      if (table[w] && table[w].some(r => r && never.some(f => r.indexOf(f) !== -1))) out.push(1);
      last = w;
    }
    return Uint8Array.from(out);
  }

  // → { bytes, at, n, never }: word i is bytes[at[i]] … bytes[at[i + 1] - 1]
  function unpack(kept) {
    let n = 0, size = 0;
    for (let i = 0; i < kept.length; i++) {
      const b = kept[i];
      if (b >= 0x80 && b < 0xc0) { n++; size += b - 0x80; } else if (b !== NEVER) size++;
    }
    const bytes = new Uint8Array(size), at = new Uint32Array(n + 1), never = new Set();
    let w = -1, p = 0;
    for (let i = 0; i < kept.length; i++) {
      const b = kept[i];
      if (b >= 0x80 && b < 0xc0) {
        const from = w < 0 ? 0 : at[w];
        at[++w] = p;
        for (let j = 0; j < b - 0x80; j++) bytes[p++] = bytes[from + j];
      } else if (b === NEVER) never.add(w);
      else bytes[p++] = b;
    }
    at[n] = p;
    return { bytes, at, n, never };
  }

  function speller({ bytes, at, n, never }) {
    function listed(w) {
      let lo = 0, hi = n - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1, from = at[mid], len = at[mid + 1] - from;
        let i = 0, d = 0;
        while (!d && i < w.length && i < len) { d = w.charCodeAt(i) - bytes[from + i]; i++; }
        if (!d) d = w.length - len;
        if (!d) return true;
        if (d < 0) hi = mid - 1; else lo = mid + 1;
      }
      return false;
    }
    // 1st, 22nd, 111th: the dictionary's rules for compounds.
    const known = w => listed(w) || /^\d*(?:1\dth|[02-9](?:1st|2nd|3rd|[04-9]th))$/i.test(w);
    // As typo-js has it: WORD is also right as Word or word, and Word as word.
    function check(word) {
      const w = String(word || '').trim();
      if (!w) return false;
      if (known(w)) return true;
      if (w === w.toUpperCase() && (known(w[0] + w.slice(1).toLowerCase()) || known(w.toLowerCase()))) return true;
      const small = w[0].toLowerCase() + w.slice(1);
      return small !== w && known(small);
    }

    // Suggestions: words of a similar length at most two slips away (a letter missing, too many, wrong,
    // or two that changed places). Trying every such change of the word instead, as typo-js does, takes
    // seconds, and never ends for a long run of letters.
    const rows = [new Int32Array(64), new Int32Array(64), new Int32Array(64)], cand = new Uint8Array(64);
    const lower = b => (b >= 65 && b <= 90) || (b >= 0xc0 && b <= 0xde && b !== 0xd7) ? b + 32 : b;
    // The distance of a (len n) and cand (len m), or max + 1 as soon as it can't be <= max.
    function dist(a, n, m, max) {
      let p2 = rows[0], p = rows[1], c = rows[2];
      for (let j = 0; j <= m; j++) p[j] = j;
      for (let i = 1; i <= n; i++) {
        c[0] = i;
        let least = i;
        const ai = a[i - 1], ai1 = i > 1 ? a[i - 2] : -1;
        for (let j = 1; j <= m; j++) {
          const bj = cand[j - 1];
          let v = p[j - 1] + (ai === bj ? 0 : 1);
          if (p[j] + 1 < v) v = p[j] + 1;
          if (c[j - 1] + 1 < v) v = c[j - 1] + 1;
          if (i > 1 && j > 1 && ai === cand[j - 2] && ai1 === bj && p2[j - 2] + 1 < v) v = p2[j - 2] + 1;
          c[j] = v;
          if (v < least) least = v;
        }
        if (least > max) return max + 1;
        const t = p2; p2 = p; p = c; c = t;
      }
      return p[m];
    }
    function suggest(word, limit) {
      word = String(word || '');
      if (!word || word.length > 40) return [];
      const w = word.toLowerCase(), len = w.length, max = len <= 4 ? 1 : 2, out = [];
      const a = Array.from(w, ch => ch.charCodeAt(0)), sorted = w.split('').sort().join('');
      for (let i = 0; i < n; i++) {
        const from = at[i], m = at[i + 1] - from;
        if (m < 2 || m > 40 || m < len - max || m > len + max || bytes[from] < 65) continue;
        for (let j = 0; j < m; j++) cand[j] = lower(bytes[from + j]);
        const d = dist(a, len, m, max);
        if (!d || d > max || never.has(i)) continue;
        let same = 0;
        while (same < 3 && same < len && same < m && a[same] === cand[same]) same++;
        const text = String.fromCharCode.apply(null, bytes.subarray(from, from + m));
        // the same letters in another order (teh → the, Thier → Their) are the likeliest slip
        const swapped = m === len && text.toLowerCase().split('').sort().join('') === sorted;
        out.push({ text, s: d * 10 - same - (swapped ? 6 : 0) - (text[0] === text[0].toLowerCase() ? 0.5 : 0) + Math.abs(m - len) * 0.5 });
      }
      out.sort((x, y) => x.s - y.s || x.text.length - y.text.length || (x.text.toLowerCase() < y.text.toLowerCase() ? -1 : 1));
      const caps = /^[A-Z][a-z]/.test(word), seen = new Set(), res = [];
      for (const o of out) {
        const s = caps ? o.text[0].toUpperCase() + o.text.slice(1) : o.text;
        if (seen.has(s.toLowerCase())) continue;
        seen.add(s.toLowerCase());
        res.push(s);
        if (res.length >= limit) break;
      }
      return res;
    }
    return { check: async words => words.map(check), suggest: async (word, limit) => suggest(word, limit), size: n };
  }

  // ---- The list: kept, or made ----
  async function open() {
    let box = null;
    try {
      box = await caches.open(BOX);
      const r = await box.match(NAME);
      if (r) return speller(unpack(new Uint8Array(await r.arrayBuffer())));
    } catch {}
    const kept = await make();
    if (box) box.put(NAME, new Response(kept)).catch(() => {});
    return speller(unpack(kept));
  }

  async function make() {
    const get = async (file, kind) => {
      const r = await fetch(CDN + file);
      if (!r.ok) throw new Error(file + ' ' + r.status);
      return kind ? new TextDecoder(kind).decode(await r.arrayBuffer()) : r.text();
    };
    const [aff, dic, lib] = await Promise.all([
      get('/dictionaries/en_US/en_US.aff', 'iso-8859-1'),
      get('/dictionaries/en_US/en_US.dic', 'iso-8859-1'),
      get('/typo.js').catch(() => ''),   // then it loads as a script, on the page
    ]);
    if (!aff || !dic) throw new Error('empty dictionary (not cached?)');
    const kept = (lib && await inWorker(lib, aff, dic)) || await onPage(aff, dic);
    if (kept.length < 100000) throw new Error('dictionary cut short');
    return kept;
  }
  // → Promise<the list, null when workers don't work here>
  function inWorker(lib, aff, dic) {
    return new Promise(resolve => {
      let w = null, url = '';
      const done = kept => { try { if (w) w.terminate(); } catch {} if (url) URL.revokeObjectURL(url); url = ''; resolve(kept); };
      try {
        const run = 'self.onmessage = e => { const k = (' + build + ')(Typo, e.data.aff, e.data.dic); self.postMessage(k, [k.buffer]); };';
        url = URL.createObjectURL(new Blob([lib, '\n;', run], { type: 'application/javascript' }));
        w = new Worker(url);
        w.onerror = () => done(null);
        w.onmessage = e => done(e.data);
        w.postMessage({ aff, dic });
      } catch { done(null); }
    });
  }
  async function onPage(aff, dic) {
    if (typeof root.Typo === 'undefined') {
      await new Promise((ok, no) => {
        const s = document.createElement('script');
        s.src = CDN + '/typo.js';
        s.onload = ok;
        s.onerror = () => no(new Error('typo.js'));
        document.head.appendChild(s);
      });
    }
    await new Promise(done => setTimeout(done, 0));
    return build(root.Typo, aff, dic);
  }

  root.__cadeSpell = { open, _test: { build, unpack, speller } };
})(typeof window !== 'undefined' ? window : globalThis);
