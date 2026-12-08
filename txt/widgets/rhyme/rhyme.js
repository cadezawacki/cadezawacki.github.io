/* Rhyme & Meter for Cade.txt — a poet's and lyricist's companion that works offline.
 *
 * Meter: scans the stanza around the cursor (or the selection) line by line —
 * syllables, stress marks over the words, the meter that fits best (iambic,
 * trochaic, anapestic, dactylic; from monometer to octameter, with feminine
 * endings, headless and catalectic lines, inversions and substitutions), named
 * forms (ballad / common meter, blank verse, heroic couplets) and the rhyme
 * scheme in the margin (ABAB, AABB…, slant rhymes marked). Live as you type.
 *
 * Rhymes: perfect, near (slant), multi-syllable, assonance and consonance for
 * the word at the cursor or a typed word, grouped by syllable count, common
 * words first. Tap a word to replace, insert, copy, find its rhymes or look it
 * up in the Dictionary widget.
 *
 * Pronunciations come from rhyme-data.txt (lazy-loaded once, then kept in
 * memory): the CMU Pronouncing Dictionary,
 * Copyright (C) 1993-2015 Carnegie Mellon University, used under its BSD
 * 2-clause license (full text in the data file header); word list and
 * frequency tiers from SCOWL (Copyright
 * 2000-2016 Kevin Atkinson, permissive notice in the data header); frequency
 * classes of the most common words from the Google Books Ngram Corpus v3 via
 * github.com/orgtre/google-books-ngram-frequency (CC BY 3.0). The data is built
 * by rhyme-build.js (a node tool, not loaded by the app).
 *
 * Words the dictionary lacks are built from known parts (possessives,
 * contractions, poetic elisions like "heav'n" and "o'er", suffixes, prefixes,
 * compounds: "derived") or, failing that,
 * from letter-to-sound rules ("guess") — both are marked as such in the UI.
 *
 * The Model below is DOM-free and unit-tested by rhyme.test.js.
 */
(function () {
  'use strict';

  // =========================================================================
  // Pure model — no DOM, no Cade.
  // =========================================================================
  var Model = (function () {
    var hasOwn = Object.prototype.hasOwnProperty;
    function own(o, k) { return hasOwn.call(o, k); }

    // ---- phoneme alphabet (must match rhyme-build.js) --------------------------------
    var CONS = { B: 'b', CH: 'c', D: 'd', DH: 'D', F: 'f', G: 'g', HH: 'h', JH: 'j', K: 'k', L: 'l', M: 'm', N: 'n', NG: 'N',
      P: 'p', R: 'r', S: 's', SH: 'S', T: 't', TH: 'T', V: 'v', W: 'w', Y: 'y', Z: 'z', ZH: 'Z' };
    var VOWELS = ['AA', 'AE', 'AH', 'AO', 'AW', 'AY', 'EH', 'ER', 'EY', 'IH', 'IY', 'OW', 'OY', 'UH', 'UW'];
    var V1 = 'AQUOWYERJIXGBHF', V0 = 'aquo12e34ix5678', V2 = '!$%&*+-./:;<=>^';
    var ENC = Object.create(null);   // 'AA1' / 'B' → char
    var DEC = Object.create(null);   // char → 'AA1' / 'B'
    var BASE = Object.create(null);  // char → 'AA' / 'B'
    var STRESS = Object.create(null); // char → -1 consonant, else 0/1/2
    var KEYCH = Object.create(null); // char → stress-free symbol for rhyme keys ('@' = reduced vowel)
    Object.keys(CONS).forEach(function (k) {
      var c = CONS[k];
      ENC[k] = c; DEC[c] = k; BASE[c] = k; STRESS[c] = -1; KEYCH[c] = c;
    });
    VOWELS.forEach(function (v, i) {
      [V0[i], V1[i], V2[i]].forEach(function (c, s) {
        ENC[v + s] = c; DEC[c] = v + s; BASE[c] = v; STRESS[c] = s;
        KEYCH[c] = (s === 0 && /^(AH|IH|EH|UH)$/.test(v)) ? '@' : V1[i];
      });
    });
    function isV(c) { return STRESS[c] >= 0; }
    function encode(arr) {
      var s = '';
      for (var i = 0; i < arr.length; i++) { var c = ENC[arr[i]]; if (!c) throw new Error('bad phoneme ' + arr[i]); s += c; }
      return s;
    }
    function decode(e) { var a = []; for (var i = 0; i < e.length; i++) a.push(DEC[e[i]]); return a; }
    function arpa(e) { return decode(e).join(' '); }
    function syllables(e) { var n = 0; for (var i = 0; i < e.length; i++) if (STRESS[e[i]] >= 0) n++; return n; }
    function stressOf(e) { var s = ''; for (var i = 0; i < e.length; i++) if (STRESS[e[i]] >= 0) s += STRESS[e[i]]; return s; }
    function vowelChar(base, s) { return ENC[base + s]; }
    function setStress(c, s) { return isV(c) ? ENC[BASE[c] + s] : c; }

    // ---- rhyme keys ----------------------------------------------------------------
    // Index of the last stressed (1 or 2) vowel; the last vowel when none is stressed.
    function lastStress(e) {
      var i = e.length - 1;
      while (i >= 0 && !(STRESS[e[i]] >= 1)) i--;
      if (i < 0) { i = e.length - 1; while (i >= 0 && !isV(e[i])) i--; }
      return i < 0 ? 0 : i;
    }
    function keyOf(s) { var k = ''; for (var i = 0; i < s.length; i++) k += KEYCH[s[i]]; return k; }
    // The rhyme: from the last stressed vowel to the end, stress dropped, lax unstressed vowels as '@'.
    function rhymeKey(e) { return keyOf(e.slice(lastStress(e))); }
    function isKeyV(c) { return c === '@' || V1.indexOf(c) >= 0; }
    function keyVowels(k) { var s = ''; for (var i = 0; i < k.length; i++) if (isKeyV(k[i])) s += k[i]; return s; }
    function keySkeleton(k) { var s = ''; for (var i = 0; i < k.length; i++) s += isKeyV(k[i]) ? '*' : k[i]; return s; }
    // Split a key into [cluster0, V1, cluster1, V2, cluster2 …] (cluster0 is the onset, '' for rhyme keys).
    function keyParts(k) {
      var parts = [''], i;
      for (i = 0; i < k.length; i++) {
        if (isKeyV(k[i])) { parts.push(k[i]); parts.push(''); } else parts[parts.length - 1] += k[i];
      }
      return parts;
    }

    // ---- consonant similarity (for near rhymes) ---------------------------------------
    var CFEAT = {   // [manner, place, voiced]
      p: ['stop', 'lab', 0], b: ['stop', 'lab', 1], t: ['stop', 'alv', 0], d: ['stop', 'alv', 1], k: ['stop', 'vel', 0], g: ['stop', 'vel', 1],
      f: ['fric', 'lab', 0], v: ['fric', 'lab', 1], T: ['fric', 'den', 0], D: ['fric', 'den', 1], s: ['fric', 'alv', 0], z: ['fric', 'alv', 1],
      S: ['fric', 'pal', 0], Z: ['fric', 'pal', 1], h: ['fric', 'glo', 0], c: ['affr', 'pal', 0], j: ['affr', 'pal', 1],
      m: ['nas', 'lab', 1], n: ['nas', 'alv', 1], N: ['nas', 'vel', 1], l: ['liq', 'alv', 1], r: ['liq', 'pal', 1], w: ['glide', 'lab', 1], y: ['glide', 'pal', 1],
    };
    function consDist(a, b) {
      if (a === b) return 0;
      var A = CFEAT[a], B = CFEAT[b];
      if (!A || !B) return 1;
      if (A[0] === B[0] && A[1] === B[1]) return 0.3;                  // voicing only (t/d, s/z)
      if (A[0] === 'nas' && B[0] === 'nas') return 0.3;                 // m/n/ng
      if ((A[0] === 'fric' || A[0] === 'affr') && (B[0] === 'fric' || B[0] === 'affr') && A[2] === B[2]) return 0.45;
      if (A[0] === B[0] && A[2] === B[2]) return 0.5;                   // same manner and voicing (p/t/k)
      if (A[0] === B[0]) return 0.65;
      if (A[1] === B[1] && A[2] === B[2]) return 0.75;
      return 1;
    }
    // Edit distance between consonant clusters; dropping a stop or s/z at the edge is cheap.
    function clusterDist(a, b) {
      if (a === b) return 0;
      if (!a || !b) return 0.2 + 0.3 * (a.length + b.length);   // open vs closed syllable (day / date)
      var n = a.length, m = b.length, i, j, d = [];
      function del(c) { return /[tdsz]/.test(c) ? 0.35 : 0.55; }
      for (i = 0; i <= n; i++) { d[i] = []; for (j = 0; j <= m; j++) d[i][j] = 0; }
      for (i = 1; i <= n; i++) d[i][0] = d[i - 1][0] + del(a[i - 1]);
      for (j = 1; j <= m; j++) d[0][j] = d[0][j - 1] + del(b[j - 1]);
      for (i = 1; i <= n; i++) {
        for (j = 1; j <= m; j++) {
          d[i][j] = Math.min(d[i - 1][j] + del(a[i - 1]), d[i][j - 1] + del(b[j - 1]), d[i - 1][j - 1] + consDist(a[i - 1], b[j - 1]));
        }
      }
      return d[n][m];
    }
    // Vowels that sound close enough for a slant rhyme.
    var CLOSE_V = {};
    [['I', 'X'], ['E', 'Q'], ['E', 'J'], ['U', 'A'], ['A', 'O'], ['H', 'F'], ['U', 'H'], ['U', 'R'], ['O', 'G'], ['U', '@'], ['I', '@'], ['E', '@']].forEach(function (p) {
      CLOSE_V[p[0] + p[1]] = CLOSE_V[p[1] + p[0]] = 1;
    });
    // Distance between two rhyme keys with the same number of vowels (Infinity otherwise).
    // Same stressed vowel: consonant clusters compared; a close stressed vowel adds 0.6.
    function nearDist(ka, kb) {
      if (ka === kb) return 0;
      var A = keyParts(ka), B = keyParts(kb);
      if (A.length !== B.length) return Infinity;
      var d = 0;
      for (var i = 1; i < A.length; i++) {
        if (i % 2 === 1) {                     // vowel slot
          if (A[i] === B[i]) continue;
          if (i === 1) { if (CLOSE_V[A[i] + B[i]]) d += 0.6; else return Infinity; }
          else if (CLOSE_V[A[i] + B[i]] || A[i] === '@' || B[i] === '@') d += 0.25;
          else d += 0.6;
        } else {
          d += clusterDist(A[i], B[i]);
        }
      }
      return d;
    }

    // ---- data file ----------------------------------------------------------------------
    // Parses rhyme-data.txt into a dictionary { map, words, keys, cls, prons }.
    function parseData(text) {
      var D = { map: Object.create(null), words: [], keys: [], cls: [], prons: [], count: 0, header: [] };
      var tr = null;   // file char → canonical char (from the #P line)
      var sec = 18, prev = '', pos = 0, len = text.length;
      while (pos < len) {
        var nl = text.indexOf('\n', pos);
        if (nl < 0) nl = len;
        var line = text.slice(pos, nl);
        pos = nl + 1;
        if (line.charCodeAt(line.length - 1) === 13) line = line.slice(0, -1);
        if (!line) continue;
        var c0 = line[0];
        if (c0 === '#') {
          if (line.slice(0, 3) === '#P ') {
            tr = Object.create(null);
            line.slice(3).split(' ').forEach(function (pair) {
              var eq = pair.lastIndexOf('=');
              if (eq > 0 && ENC[pair.slice(0, eq)]) tr[pair.slice(eq + 1)] = ENC[pair.slice(0, eq)];
            });
          } else if (D.header.length < 40) D.header.push(line);
          continue;
        }
        if (c0 === '@') { sec = parseInt(line.slice(1), 10) || 0; prev = ''; continue; }
        var sp = line.indexOf(' ');
        if (sp < 1) continue;
        var n = line.charCodeAt(0) - 48;
        var word = prev.slice(0, n) + line.slice(1, sp);
        prev = word;
        var ps = line.slice(sp + 1).split(','), out = [];
        for (var i = 0; i < ps.length; i++) {
          var p = ps[i];
          if (tr) { var q = ''; for (var j = 0; j < p.length; j++) q += tr[p[j]] || ''; p = q; }
          if (p) out.push(p);
        }
        if (!out.length) continue;
        var key = word.toLowerCase();
        if (own(D.map, key)) {     // the same word twice: keep the more common class, add new prons
          var ix = D.map[key];
          out.forEach(function (p) { if (D.prons[ix].indexOf(p) < 0) D.prons[ix].push(p); });
          continue;
        }
        D.map[key] = D.words.length;
        D.words.push(word);
        D.keys.push(key);
        D.cls.push(sec);
        D.prons.push(out);
      }
      D.count = D.words.length;
      return D;
    }
    function emptyDict() { return parseData(''); }

    // ---- function words (weak monosyllables in meter) ---------------------------------
    var FUNC = {};
    ('a an the and but or nor for so yet as at by in of off on onto to up upon with from into than that if ' +
      'is am are was were be been has have had do does did can could shall should will would may might must ' +
      'i me my mine you your he him his she her it its we us our they them their this these those ' +
      'who whom whose which what when where while there thee thou thy thine ye o oh ah till though through ' +
      "like 'tis 'twas i'm i'll i'd i've you're you'll you'd you've we're we'll we'd we've they're they'll they'd they've " +
      "he's he'll he'd she's she'll she'd it's it'll that's there's what's who's let's 'em 'n en").split(' ').forEach(function (w) { FUNC[w] = 1; });

    // ---- normalizing words --------------------------------------------------------------
    function normWord(w) {
      var s = String(w == null ? '' : w);
      try { s = s.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (e) {}
      return s.replace(/[’‘`´]/g, "'").toLowerCase().replace(/[^a-z']/g, '').replace(/^'+(?![a-z]*$)/, '').replace(/^'+$/, '');
    }

    // ---- numbers as words (for counting syllables of "1999", "20") ----------------------
    var ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen',
      'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
    var TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
    function under100(n) { return n < 20 ? [ONES[n]] : [TENS[Math.floor(n / 10)]].concat(n % 10 ? [ONES[n % 10]] : []); }
    function numberWords(str) {
      var n = parseInt(str, 10);
      if (!(n >= 0) || str.length > 4) return str.split('').map(function (d) { return ONES[+d]; });
      if (n < 100) return under100(n);
      if (str.length === 4 && n >= 1100 && n % 100 !== 0 && Math.floor(n / 100) % 10 !== 0) return under100(Math.floor(n / 100)).concat(n % 100 < 10 ? ['oh', ONES[n % 100]] : under100(n % 100));   // years: nineteen ninety-nine
      var out = [];
      if (n >= 1000) { out = out.concat(under100(Math.floor(n / 1000)), ['thousand']); n %= 1000; }
      if (n >= 100) { out = out.concat([ONES[Math.floor(n / 100)], 'hundred']); n %= 100; }
      if (n) out = out.concat(under100(n));
      return out;
    }

    // ---- letter-to-sound fallback (a guess) ----------------------------------------------
    var VL = 'aeiouy';
    function isVL(ch) { return !!ch && VL.indexOf(ch) >= 0; }
    var DH_WORDS = { the: 1, this: 1, that: 1, these: 1, those: 1, than: 1, then: 1, there: 1, their: 1, they: 1, them: 1, though: 1, thus: 1, thee: 1, thou: 1, thy: 1, thine: 1, with: 1 };
    var SUFFIX_RULES = [   // spelled ending → phonemes ('?' marks a vowel whose stress is decided later)
      ['tion', ['SH', 'AH?', 'N']], ['sion', ['ZH', 'AH?', 'N']], ['ssion', ['SH', 'AH?', 'N']], ['cian', ['SH', 'AH?', 'N']], ['tian', ['SH', 'AH?', 'N']],
      ['cial', ['SH', 'AH?', 'L']], ['tial', ['SH', 'AH?', 'L']], ['cious', ['SH', 'AH?', 'S']], ['tious', ['SH', 'AH?', 'S']],
      ['geous', ['JH', 'AH?', 'S']], ['gious', ['JH', 'AH?', 'S']], ['ture', ['CH', 'ER?']], ['sure', ['ZH', 'ER?']], ['ous', ['AH?', 'S']],
      ['ism', ['IH?', 'Z', 'AH?', 'M']], ['ble', ['B', 'AH?', 'L']], ['ple', ['P', 'AH?', 'L']], ['tle', ['T', 'AH?', 'L']], ['dle', ['D', 'AH?', 'L']],
      ['gle', ['G', 'AH?', 'L']], ['kle', ['K', 'AH?', 'L']], ['cle', ['K', 'AH?', 'L']], ['fle', ['F', 'AH?', 'L']], ['zle', ['Z', 'AH?', 'L']],
      ['que', ['K']], ['gue', ['G']],
    ];
    // Grapheme → phonemes; a vowel's quality may change later (long/short), '?' = stress pending.
    // Split an inflectional ending off ("makes" → make + S, "angles" → angle + Z, "making" → make + ING).
    function inflection(w) {
      var m, groups = function (x) { return (x.match(/[aeiouy]+/g) || []).length; };
      if (w.length < 4) return null;
      if ((m = /^(.*[^aeiouy]le)([sd])$/.exec(w))) return { core: m[1], end: m[2] === 's' ? 'Z' : 'D' };
      if ((m = /^(.*[^aeiou])ies$/.exec(w)) && groups(m[1]) >= 1) return { core: m[1] + 'y', end: 'Z' };
      if ((m = /^(.*[^aeiou])ied$/.exec(w)) && groups(m[1]) >= 1) return { core: m[1] + 'y', end: 'D' };
      if ((m = /^(.*(ss|sh|ch|x|zz))es$/.exec(w))) return { core: m[1], end: 'IZ' };
      if ((m = /^(.*[aeiouy].*[cgsz]e)s$/.exec(w))) return { core: m[1], end: 'IZ' };
      if ((m = /^(.*[aeiouy].*[^aeiou]e)s$/.exec(w))) return { core: m[1], end: 'S?' };
      if ((m = /^(.*[aeiouy].*[^sui'])s$/.exec(w)) && !/[^s]ss$/.test(w)) return { core: m[1], end: 'S?' };
      if ((m = /^(.*[aeiouy].*[^aeie])ed$/.exec(w))) {
        var core = /[^aeiou][aeiouy][^aeiouwxy]$/.test(m[1]) && groups(m[1]) === 1 ? m[1] + 'e' : m[1];
        return { core: core, end: 'ED' };
      }
      if ((m = /^(.*[aeiouy].*)ing$/.exec(w))) {
        var c2 = /[^aeiou][aeiouy][^aeiouwxy]$/.test(m[1]) && groups(m[1]) === 1 && !/(.)\1$/.test(m[1]) ? m[1] + 'e' : m[1];
        return { core: c2, end: 'ING' };
      }
      return null;
    }
    function g2pWord(w) {
      var inf = inflection(w);
      if (!inf) return g2pCore(w);
      var out = g2pCore(inf.core), last = out[out.length - 1] || '';
      if (inf.end === 'Z' || inf.end === 'D') out.push(inf.end);
      else if (inf.end === 'IZ') out.push('IH?', 'Z');
      else if (inf.end === 'S?') out.push(/^(P|T|K|F|TH)$/.test(last) ? 'S' : /^(S|Z|SH|ZH|CH|JH)$/.test(last) ? 'IH?' : 'Z'), (/^(S|Z|SH|ZH|CH|JH)$/.test(last) && out.push('Z'));
      else if (inf.end === 'ED') { if (last === 'T' || last === 'D') out.push('IH?', 'D'); else out.push(/^(P|K|F|S|SH|CH|TH)$/.test(last) ? 'T' : 'D'); }
      else if (inf.end === 'ING') out.push('IH?', 'NG');
      return out;
    }
    function g2pCore(w) {
      var out = [], i = 0, n = w.length, m;
      var tail = null, tailLen = 0, leTail = false;
      for (var r = 0; r < SUFFIX_RULES.length; r++) {
        var suf = SUFFIX_RULES[r][0];
        if (w.length > suf.length + 1 && w.slice(-suf.length) === suf && (tail === null || suf.length > tailLen)) {
          tail = SUFFIX_RULES[r][1]; tailLen = suf.length; leTail = /le$/.test(suf);
        }
      }
      var stop = n - (tail ? tailLen : 0);
      function at(k) { return k < n ? w[k] : ''; }
      function nextVowelAfter(k) { for (var q = k; q < stop; q++) if (isVL(w[q])) return q; return -1; }
      // Is the vowel at i long (magic e / open final syllable)?
      function magic(k) {
        // V C e at the (stem) end, or V C e + suffix-like letters
        var c1 = w[k + 1], c2 = w[k + 2];
        if (leTail && k + 1 === stop) return true;
        if (!c1 || isVL(c1) || c1 === 'x' || c1 === 'w') return false;
        if (c2 === 'e' && (k + 3 === stop || (k + 3 < n && /^(s|d|ly|ment|ness|ful|less)$/.test(w.slice(k + 3, n))))) return true;
        return false;
      }
      var lastVowelLetter = -1;
      for (var q = 0; q < stop; q++) if (isVL(w[q]) && !(w[q] === 'e' && q === stop - 1 && q > 0)) lastVowelLetter = q;
      while (i < stop) {
        var ch = w[i], nx = at(i + 1), rest = w.slice(i, stop);
        // ---- vowels ----
        if (isVL(ch) && !(ch === 'y' && (i === 0 && isVL(nx)))) {
          if (ch === 'e' && i === stop - 1 && i > 0 && (!tail || leTail) && out.some(function (p) { return /\?$/.test(p); })) { i++; continue; }   // silent final e
          if (ch === 'e' && i > 1 && !isVL(w[i - 1]) && /^(ly|ment|ments|ness|ful|less)$/.test(w.slice(i + 1, n)) && out.some(function (p) { return /\?$/.test(p); })) { i++; continue; }
          if (/^ier$/.test(rest) && out.some(function (p) { return /\?$/.test(p); })) { out.push('IY?', 'ER?'); i += 3; continue; }
          if (/^oing/.test(rest)) { out.push('OW?'); i++; continue; }
          if ((m = /^(eau|eigh|igh|ough|augh|ai|ay|au|aw|ea|ee|ei|ey|eu|ew|ie|oa|oe|oi|oy|oo|ou|ow|ue|ui|uy)/.exec(rest))) {
            var g = m[1], ph;
            switch (g) {
              case 'eau': ph = ['OW?']; break;
              case 'eigh': ph = ['EY?']; break;
              case 'igh': ph = ['AY?']; break;
              case 'ough': ph = at(i + 4) === 't' ? ['AO?'] : ['OW?']; break;
              case 'augh': ph = ['AO?']; break;
              case 'ai': case 'ay': ph = ['EY?']; break;
              case 'au': case 'aw': ph = ['AO?']; break;
              case 'ea': ph = at(i + 2) === 'r' && !isVL(at(i + 3)) && at(i + 3) ? ['ER?'] : ['IY?']; if (ph[0] === 'ER?') g = 'ear'; break;
              case 'ee': ph = ['IY?']; break;
              case 'ei': ph = i > 0 && w[i - 1] === 'c' ? ['IY?'] : ['EY?']; break;
              case 'ey': ph = i + 2 >= stop && lastVowelLetter > i - 1 && out.some(function (p) { return /\?$/.test(p); }) ? ['IY?'] : ['EY?']; break;
              case 'eu': case 'ew': ph = ['UW?']; break;
              case 'ie': ph = i + 2 >= stop ? (out.some(function (p) { return /\?$/.test(p); }) ? ['IY?'] : ['AY?']) : ['IY?']; break;
              case 'oa': ph = ['OW?']; break;
              case 'oe': ph = ['OW?']; break;
              case 'oi': case 'oy': ph = ['OY?']; break;
              case 'oo': ph = at(i + 2) === 'k' ? ['UH?'] : ['UW?']; break;
              case 'ou':
                if (at(i + 2) === 'r') {
                  g = 'our';
                  if (/^our(ce|se|t|th)/.test(rest)) { ph = ['AO?', 'R']; }
                  else if (at(i + 3) && !isVL(at(i + 3))) { ph = ['ER?']; }
                  else { ph = ['AW?', 'ER?']; }
                } else ph = ['AW?'];
                break;
              case 'ow': ph = (i + 2 >= stop || at(i + 2) === 'n' && i + 3 >= stop && /^(own|lown|rown|hown|nown)$/.test(w.slice(Math.max(0, i - 1), i + 3))) ? ['OW?'] : ['AW?']; break;
              case 'ue': case 'ui': ph = ['UW?']; break;
              case 'uy': ph = ['AY?']; break;
            }
            for (var t = 0; t < ph.length; t++) out.push(ph[t]);
            i += g.length;
            if (/r$/.test(g)) continue;
            if (at(i) === 'r' && !isVL(at(i + 1)) && /^(EY|IY|AY|OW|UW|AO)\?$/.test(ph[ph.length - 1])) {
              var lastP = ph[ph.length - 1];
              if (lastP === 'IY?') out[out.length - 1] = 'IH?';
              else if (lastP === 'EY?') out[out.length - 1] = 'EH?';
              else if (lastP === 'AY?' || lastP === 'UW?') out.push('ER?'), i++;
              else if (lastP === 'OW?') out[out.length - 1] = 'AO?';
              if (at(i) === 'r') { out.push('R'); i++; }
            }
            continue;
          }
          // hiatus: ia / io / iu / eo / ua / uo make two syllables
          if ((ch === 'i' || ch === 'e' || ch === 'u') && /[aou]/.test(nx) && !(ch === 'u' && i > 0 && /[qg]/.test(w[i - 1]))) {
            out.push(ch === 'u' ? 'UW?' : 'IY?'); i++; continue;
          }
          // r-controlled
          if (nx === 'r' && !isVL(at(i + 2))) {
            if (ch === 'a') out.push('AA?', 'R');
            else if (ch === 'o') out.push('AO?', 'R');
            else out.push('ER?');
            i += 2; while (at(i) === 'r') i++;
            continue;
          }
          if (nx === 'r' && at(i + 2) === 'e' && i + 3 >= stop) {   // care, fire, more, pure, here
            out.push({ a: 'EH?', e: 'IH?', i: 'AY?', o: 'AO?', u: 'UH?', y: 'AY?' }[ch]);
            if (ch === 'i' || ch === 'y') out.push('ER?'); else out.push('R');
            i += 3; continue;
          }
          var long = magic(i), only = out.every(function (p) { return !/\?$/.test(p); }) && nextVowelAfter(i + 1) < 0;
          var final = i === stop - 1;
          if (ch === 'a') {
            if (/^a(ll|lk|lt)/.test(rest)) out.push('AO?');
            else if (i > 0 && w[i - 1] === 'w' && !long) out.push('AA?');
            else out.push(long ? 'EY?' : final && !only ? 'AH?' : final ? 'AA?' : 'AE?');
          } else if (ch === 'e') {
            out.push(long ? 'IY?' : (final && only) ? 'IY?' : 'EH?');
          } else if (ch === 'i') {
            if (/^i(nd|ld)/.test(rest) && i + 3 >= stop) out.push('AY?');
            else out.push(long ? 'AY?' : final ? (only ? 'AY?' : 'IY?') : 'IH?');
          } else if (ch === 'o') {
            if (/^o(ld|ll|st)/.test(rest) && i + 3 >= stop) out.push('OW?');
            else out.push(long ? 'OW?' : final ? (/^(do|to|who|two)$/.test(w) ? 'UW?' : 'OW?') : 'AA?');
          } else if (ch === 'u') {
            if (i > 0 && w[i - 1] === 'q') { i++; continue; }
            out.push(long ? 'UW?' : final ? 'UW?' : 'AH?');
          } else if (ch === 'y') {
            out.push(long ? 'AY?' : final ? (only ? 'AY?' : 'IY?') : 'IH?');
          }
          i++;
          continue;
        }
        // ---- consonants ----
        if ((m = /^(tch|sch|dge|ch|sh|th|ph|gh|ng|nk|ck|qu|wh|wr|kn|gn|mb|ps|xc|cc|ci|ti|si|ce|ci|cy|ge|gi|gy|x)/.exec(rest))) {
          var gg = m[1];
          switch (gg) {
            case 'tch': out.push('CH'); i += 3; continue;
            case 'sch': out.push('S', 'K'); i += 3; continue;
            case 'dge': out.push('JH'); i += 2; continue;   // the e stays (silent unless final rule)
            case 'ch': out.push(/^chr/.test(rest) ? 'K' : 'CH'); i += 2; continue;
            case 'sh': out.push('SH'); i += 2; continue;
            case 'th': out.push(DH_WORDS[w] || (/^ther/.test(rest) && i > 0 && isVL(w[i - 1])) || (rest === 'the' && i > 0) ? 'DH' : 'TH'); i += 2; continue;
            case 'ph': out.push('F'); i += 2; continue;
            case 'gh': if (i === 0) out.push('G'); else if (/(rough|tough|nough|cough|laugh)$/.test(w.slice(0, i + 2))) out.push('F'); i += 2; continue;
            case 'ng': out.push('NG'); i += 2; if (at(i) === 'e' && i < stop - 1) { out[out.length - 1] = 'N'; out.push('JH'); } continue;
            case 'nk': out.push('NG', 'K'); i += 2; continue;
            case 'ck': out.push('K'); i += 2; continue;
            case 'qu': out.push('K', 'W'); i += 2; continue;
            case 'wh': out.push(/^who/.test(rest) ? 'HH' : 'W'); i += 2; continue;
            case 'wr': if (i === 0) { out.push('R'); i += 2; continue; } break;
            case 'kn': if (i === 0) { out.push('N'); i += 2; continue; } break;
            case 'gn': if (i === 0 || i + 2 >= stop) { out.push('N'); i += 2; continue; } break;
            case 'mb': if (i + 2 >= stop) { out.push('M'); i += 2; continue; } break;
            case 'ps': if (i === 0) { out.push('S'); i += 2; continue; } break;
            case 'xc': out.push('K', 'S'); i += 2; if (!/[eiy]/.test(at(i))) out.push('K'); continue;
            case 'cc': if (/[eiy]/.test(at(i + 2))) { out.push('K', 'S'); i += 2; continue; } out.push('K'); i += 2; continue;
            case 'ci': case 'ti': case 'si':
              if (i > 0 && /[aou]/.test(at(i + 2)) && i + 2 < stop) { out.push(gg === 'si' && isVL(w[i - 1]) ? 'ZH' : 'SH'); i += 2; continue; }
              break;
            case 'x': out.push(i === 0 ? 'Z' : 'K'); if (i > 0) out.push('S'); i++; continue;
          }
        }
        if (ch === 'c') { out.push(/[eiy]/.test(nx) ? 'S' : 'K'); i++; if (nx === 'c') i++; continue; }
        if (ch === 'g') { out.push(/[eiy]/.test(nx) && !/^(get|give|gift|girl|gear|geese|begin|giv)/.test(w.slice(Math.max(0, i - 2))) ? 'JH' : 'G'); i++; if (nx === 'g') i++; continue; }
        if (ch === 's') {
          var z = i > 0 && isVL(w[i - 1]) && isVL(nx) && nx !== 'y';
          out.push(z ? 'Z' : 'S'); i++; while (at(i) === 's') i++; continue;
        }
        if (ch === 'h') { if (isVL(nx)) out.push('HH'); i++; continue; }
        if (ch === 'w') { if (isVL(nx)) out.push('W'); i++; continue; }
        if (ch === 'y') { out.push('Y'); i++; continue; }
        if (ch === "'") { i++; continue; }
        var map1 = { b: 'B', d: 'D', f: 'F', j: 'JH', k: 'K', l: 'L', m: 'M', n: 'N', p: 'P', q: 'K', r: 'R', t: 'T', v: 'V', z: 'Z' };
        if (map1[ch]) out.push(map1[ch]);
        i++;
        while (at(i) === ch) i++;   // doubled consonants
      }
      if (tail) out = out.concat(tail);
      // a word with no vowel at all ("hmm", "nth"): give it one
      if (!out.some(function (p) { return /\?$/.test(p); })) out.unshift('AH?');
      return out;
    }
    var UNSTRESSED_PREFIX = /^(a|be|de|re|un|dis|mis|ex|im|in|en|em|con|com|pre|pro|for|ob|sub|sus|per|ad|ac|af|al|ap|as|at|e)(?=[^aeiou])/;
    var PRE_SUFFIX = [   // [ending, syllables in it, how stress falls]
      ['ation', 2, 'first'], ['ition', 2, 'first'], ['ology', 3, 'first'], ['ography', 3, 'first'], ['itis', 2, 'first'],
      ['tion', 1, 'pre'], ['sion', 1, 'pre'], ['cian', 1, 'pre'], ['tian', 1, 'pre'], ['cial', 1, 'pre'], ['tial', 1, 'pre'],
      ['cious', 1, 'pre'], ['tious', 1, 'pre'], ['ical', 2, 'pre'], ['ically', 3, 'pre'], ['ics', 1, 'pre'], ['ic', 1, 'pre'], ['ity', 2, 'pre'], ['ety', 2, 'pre'],
      ['ify', 2, 'pre'], ['ian', 2, 'pre'], ['ial', 2, 'pre'], ['ual', 2, 'pre'], ['ious', 2, 'pre'], ['eous', 2, 'pre'], ['ient', 2, 'pre'], ['ience', 2, 'pre'],
      ['ee', 1, 'last'], ['eer', 1, 'last'], ['ese', 1, 'last'], ['ette', 1, 'last'], ['esque', 1, 'last'], ['oon', 1, 'last'], ['ique', 1, 'last'], ['aire', 1, 'last'], ['eur', 1, 'last'],
    ];
    var NEUTRAL_SUFFIX = /(nesses|ness|lessly|less|fully|ful|ments|ment|ings|ing|ers|er|est|ed|es|s|ly|able|ably|ism|ist|ish)$/;
    function guessStressIndex(w, nSyl) {
      if (nSyl <= 1) return 0;
      var stem = w, cut = 0, m;
      for (var guard = 0; guard < 3 && (m = NEUTRAL_SUFFIX.exec(stem)) && stem.length - m[1].length >= 3; guard++) {
        var sfx = m[1];
        var sy = /^(es|ed)$/.test(sfx) ? (/(t|d)ed$|(s|z|x|sh|ch|ce|ge)es$/.test(stem) ? 1 : 0) : sfx === 's' ? 0 : (sfx.match(/[aeiouy]+/g) || []).length;
        stem = stem.slice(0, -sfx.length);
        cut += sy;
      }
      var stemSyl = Math.max(1, nSyl - cut);
      for (var r = 0; r < PRE_SUFFIX.length; r++) {
        var e = PRE_SUFFIX[r];
        if (stem.length > e[0].length && stem.slice(-e[0].length) === e[0]) {
          var s;
          if (e[2] === 'last') s = stemSyl - 1;
          else if (e[2] === 'first') s = stemSyl - e[1];
          else s = stemSyl - e[1] - 1;
          if (s >= 0 && s < stemSyl) return s;
        }
      }
      if (stemSyl === 1) return 0;
      if (UNSTRESSED_PREFIX.test(stem) && stemSyl <= 3) return 1;
      if (stemSyl === 2) return 0;
      return stemSyl - 3 >= 0 ? stemSyl - 3 : 0;
    }
    // Letter-to-sound guess: ARPAbet array with stress digits.
    function g2p(word) {
      var w = normWord(word).replace(/'/g, '');
      if (!w) return [];
      var ph = g2pWord(w);
      var vi = [];
      ph.forEach(function (p, i) { if (/\?$/.test(p)) vi.push(i); });
      var s = guessStressIndex(w, vi.length);
      return ph.map(function (p, i) {
        if (!/\?$/.test(p)) return p;
        var k = vi.indexOf(i), base = p.slice(0, -1);
        if (k === s) return base + '1';
        if (vi.length >= 4 && k === s - 2) return base + '2';
        if (ph[i + 1] === 'R') return base + '0';
        if (/^(AE|AA|AO|AH|UH|EH)$/.test(base) && k > s) return 'AH0';
        if (/^(AE|AA|AO|EH)$/.test(base) && k < s) return (base === 'EH' ? 'IH' : 'AH') + '0';
        return base + '0';
      });
    }

    // ---- lookup: dictionary, then built from parts, then guessed ----------------------
    function inDict(D, k) { return D && own(D.map, k) ? D.prons[D.map[k]] : null; }
    function lastPh(e) { return DEC[e[e.length - 1]] || ''; }
    function sEnding(e) {   // plural / possessive / 3rd person ending after this pron
      var l = lastPh(e);
      if (/^(S|Z|SH|ZH|CH|JH)$/.test(l)) return encode(['IH0', 'Z']);
      if (/^(P|T|K|F|TH)$/.test(l)) return ENC.S;
      return ENC.Z;
    }
    function edEnding(e) {
      var l = lastPh(e);
      if (l === 'T' || l === 'D') return encode(['IH0', 'D']);
      if (/^(P|K|F|S|SH|CH|TH)$/.test(l)) return ENC.T;
      return ENC.D;
    }
    var SUFFIXES = [
      // [suffix, phonemes or function, stem fixes ('e' add e, 'dbl' undouble, 'y' restore y)]
      ['nesses', 'N AH0 S IH0 Z'], ['iness', 'N AH0 S', 'y'], ['ness', 'N AH0 S'], ['lessly', 'L AH0 S L IY0'], ['less', 'L AH0 S'],
      ['fully', 'F AH0 L IY0'], ['ful', 'F AH0 L'], ['ments', 'M AH0 N T S'], ['ment', 'M AH0 N T'],
      ['ings', 'IH0 NG Z', 'e'], ['ing', 'IH0 NG', 'e'], ['iers', 'ER0 Z', 'y'], ['ier', 'ER0', 'y'], ['iest', 'AH0 S T', 'y'], ['ied', 'D', 'y'], ['ies', 'Z', 'y'],
      ['ily', 'ily', 'y'], ['ers', 'ER0 Z', 'e'], ['er', 'ER0', 'e'], ['est', 'AH0 S T', 'e'], ['ed', 'ed', 'e'], ['es', 's', ''], ['s', 's', ''],
      ['ly', 'L IY0'], ['ably', 'AH0 B L IY0', 'e'], ['able', 'AH0 B AH0 L', 'e'], ['isms', 'IH0 Z AH0 M Z', 'e'], ['ism', 'IH0 Z AH0 M', 'e'],
      ['ists', 'IH0 S T S', 'e'], ['ist', 'IH0 S T', 'e'], ['ish', 'IH0 SH', 'e'], ['y', 'IY0', 'e'], ['hood', 'HH UH2 D'], ['ship', 'SH IH2 P'],
      ['like', 'L AY2 K'], ['wise', 'W AY2 Z'], ['dom', 'D AH0 M'], ['wards', 'W ER0 D Z'], ['ward', 'W ER0 D'], ['en', 'AH0 N', 'e'],
    ];
    var PREFIXES = [
      ['under', 'AH2 N D ER0'], ['over', 'OW2 V ER0'], ['counter', 'K AW2 N T ER0'], ['inter', 'IH2 N T ER0'], ['super', 'S UW2 P ER0'],
      ['anti', 'AE2 N T IY0'], ['semi', 'S EH2 M IY0'], ['fore', 'F AO2 R'], ['out', 'AW2 T'], ['non', 'N AA2 N'], ['mid', 'M IH2 D'],
      ['dis', 'D IH0 S'], ['mis', 'M IH0 S'], ['pre', 'P R IY0'], ['un', 'AH0 N'], ['re', 'R IY0'], ['be', 'B IH0'], ['en', 'IH0 N'],
    ];
    function enc(s) { return encode(s.split(' ')); }
    function stemsFor(stem, fix) {
      var c = [stem];
      if (fix === 'e') { c.push(stem + 'e'); if (/([bdgklmnprt])\1$/.test(stem)) c.push(stem.slice(0, -1)); }
      if (fix === 'y') c = [stem + 'y'];
      return c;
    }
    function demote(e) { var s = ''; for (var i = 0; i < e.length; i++) s += STRESS[e[i]] === 1 ? setStress(e[i], 2) : e[i]; return s; }
    function deriveSuffix(D, k, depth) {
      for (var i = 0; i < SUFFIXES.length; i++) {
        var sf = SUFFIXES[i], suf = sf[0];
        if (k.length - suf.length < 2 || k.slice(-suf.length) !== suf) continue;
        var stems = stemsFor(k.slice(0, -suf.length), sf[2]);
        for (var j = 0; j < stems.length; j++) {
          var st = stems[j];
          if (st.length < 2) continue;
          var base = inDict(D, st);
          if (!base && depth < 1) { var r = derive(D, st, depth + 1); base = r && r.prons; }
          if (!base) continue;
          return base.slice(0, 2).map(function (b) {
            if (sf[1] === 's') return b + sEnding(b);
            if (sf[1] === 'ed') return b + edEnding(b);
            if (sf[1] === 'ily') return (b[b.length - 1] === ENC.IY0 ? b.slice(0, -1) : b) + enc('AH0 L IY0');
            if (sf[2] === 'e' && st !== stems[0] && /^[AIEOU]/.test(sf[1]) && STRESS[b[b.length - 1]] === 0 && BASE[b[b.length - 1]] === 'ER') return b;
            return b + enc(sf[1]);
          });
        }
      }
      return null;
    }
    function derive(D, k, depth) {
      depth = depth || 0;
      var p = deriveSuffix(D, k, depth);
      if (p) return { prons: p, how: 'suffix' };
      for (var i = 0; i < PREFIXES.length; i++) {
        var pf = PREFIXES[i][0];
        if (k.length - pf.length < 3 || k.slice(0, pf.length) !== pf) continue;
        var st = inDict(D, k.slice(pf.length));
        if (st) return { prons: st.slice(0, 2).map(function (b) { return enc(PREFIXES[i][1]) + b; }), how: 'prefix' };
      }
      // compound: two dictionary words, the first keeps the main stress
      var best = null, bestScore = -1;
      for (var cut = 3; cut <= k.length - 3; cut++) {
        var a = k.slice(0, cut), b = k.slice(cut);
        if (!own(D.map, a) || !own(D.map, b)) continue;
        var ca = D.cls[D.map[a]], cb = D.cls[D.map[b]];
        if (ca > 18 || cb > 18) continue;
        var score = Math.min(a.length, b.length) * 2 - (ca + cb) / 10;
        if (score > bestScore) { bestScore = score; best = [a, b]; }
      }
      if (best) {
        var pa = inDict(D, best[0])[0], pb = inDict(D, best[1])[0];
        if (syllables(pa) === 1 && STRESS[pa[lastStress(pa)]] === 0) pa = pa.replace(/[aquo12e34ix5678]/, function (c) { return setStress(c, 1); });
        return { prons: [pa + demote(pb)], how: 'compound', parts: best };
      }
      return null;
    }
    var ELIDE = {
      "o'er": 'AO1 R', "e'er": 'EH1 R', "e'en": 'IY1 N', "ta'en": 'T EY1 N', "whate'er": 'W AH2 T EH1 R', "howe'er": 'HH AW2 EH1 R',
      "where'er": 'W EH2 R EH1 R', "whene'er": 'W EH2 N EH1 R', "whoe'er": 'HH UW2 EH1 R', "'gainst": 'AH0 G EH1 N S T',
      "'neath": 'N IY1 TH', "'twixt": 'T W IH1 K S T', "'mid": 'M IH1 D', "'midst": 'M IH1 D S T', "'til": 'T IH1 L', "'tween": 'T W IY1 N',
      "'twill": 'T W IH1 L', "'twere": 'T W ER1', "'twould": 'T W UH1 D',
    };
    // "heav'n" from "heaven": drop one unstressed vowel (an unstressed ER becomes R)
    function elide(e) {
      var s = syncope(e);
      if (s) return s;
      for (var i = e.length - 1; i > 0; i--) {
        if (STRESS[e[i]] !== 0) continue;
        if (BASE[e[i]] === 'ER') return e.slice(0, i) + ENC.R + e.slice(i + 1);
        if (/^(AH|IH|EH)$/.test(BASE[e[i]]) && /^(R|L|N|M|V)$/.test(DEC[e[i + 1]] || '')) return e.slice(0, i) + e.slice(i + 1);
      }
      return null;
    }
    // → { word, key, prons: [enc], src: 'dict' | 'derived' | 'guess', cls, how }
    // prons for a word the dictionary knows, as spelled or as a poetic elision of one ("heav'n")
    function known(D, k) {
      var p = inDict(D, k);
      if (p) return p;
      if (own(ELIDE, k)) return [enc(ELIDE[k])];
      if (/[a-z]'[a-z]/.test(k) && (p = inDict(D, k.replace(/'/g, 'e')))) {
        var el = p.map(elide).filter(Boolean);
        if (el.length) return el;
      }
      return null;
    }
    function lookup(D, word) {
      var k = normWord(word);
      var res = { word: String(word), key: k, prons: [], src: 'guess', cls: 99, how: '' };
      if (!k) return res;
      var p = inDict(D, k);
      if (!p && own(ELIDE, k)) { res.prons = [enc(ELIDE[k])]; res.src = 'dict'; res.how = 'elision'; return res; }
      if (!p && k[0] === "'") { k = k.replace(/^'+/, ''); p = inDict(D, k); }
      if (p) { res.prons = p.slice(); res.src = 'dict'; res.cls = D.cls[D.map[k]]; res.key = k; return res; }
      var m;
      // possessives and contractions are regular: no "guess" mark
      if ((m = /^(.+?)('s|s')$/.exec(k)) && (p = known(D, m[2] === "s'" ? m[1] + 's' : m[1]))) {
        res.prons = m[2] === "s'" ? p.slice() : p.map(function (b) { return b + sEnding(b); }); res.src = 'dict'; res.how = 'possessive'; res.cls = 19; return res;
      }
      if ((m = /^(.+?)'(ll|d|ve|re|m)$/.exec(k)) && (p = known(D, m[1]))) {
        var add = { ll: 'L', d: 'D', ve: 'V', re: 'ER0', m: 'M' }[m[2]];
        res.prons = p.map(function (b) { return b + enc(add); }); res.src = 'dict'; res.how = 'contraction'; return res;
      }
      if ((m = /^(.+?)n't$/.exec(k)) && (p = known(D, m[1]))) {
        res.prons = p.map(function (b) { return b + enc('AH0 N T'); }); res.src = 'dict'; res.how = 'contraction'; return res;
      }
      // poetic elisions: o'er, e'en, heav'n, flow'rs, wand'ring
      if ((p = known(D, k))) { res.prons = p; res.src = 'dict'; res.how = 'elision'; return res; }
      var kk = k.replace(/'/g, '');
      var d = kk.length >= 4 ? derive(D, kk, 0) : null;
      if (d) { res.prons = d.prons; res.src = 'derived'; res.how = d.how; res.parts = d.parts; return res; }
      var g = g2p(kk);
      res.prons = g.length ? [encode(g)] : [];
      res.src = 'guess';
      return res;
    }

    // ---- display: split the spelling into n syllable chunks ------------------------------
    function syllabify(word, n) {
      var w = String(word);
      if (n <= 1 || w.length <= 1) return [w];
      var lw = w.toLowerCase(), groups = [], i = 0;
      function vow(k) {
        var c = lw[k];
        if (c === 'u' && lw[k - 1] === 'q') return false;
        return c === 'y' ? k > 0 && !/[aeiou]/.test(lw[k - 1]) : /[aeiouàâäéèêëïîôöùûü]/.test(c || '');
      }
      while (i < lw.length) {
        if (vow(i)) { var s = i; while (i < lw.length && vow(i)) i++; groups.push([s, i]); } else i++;
      }
      // silent final e (not after consonant + l: "table")
      if (groups.length > n) {
        var last = groups[groups.length - 1];
        if (last[1] === lw.length && last[1] - last[0] === 1 && lw[last[0]] === 'e' && !/[^aeiou]le$/.test(lw)) groups.pop();
        else if (/e[sd]$/.test(lw) && last[0] === lw.length - 2 && groups.length > n) groups.pop();
      }
      // still too many: merge the group pair with the smallest gap
      while (groups.length > n) {
        var bi = 0, bg = 1e9;
        for (var j = 0; j < groups.length - 1; j++) { var gap = groups[j + 1][0] - groups[j][1]; if (gap < bg) { bg = gap; bi = j; } }
        groups.splice(bi, 2, [groups[bi][0], groups[bi + 1][1]]);
      }
      // too few: split two-vowel groups (hiatus: "li-on", "cre-ate"), then give up
      while (groups.length < n) {
        var split = false;
        for (var q = groups.length - 1; q >= 0 && !split; q--) {
          if (groups[q][1] - groups[q][0] >= 2) { groups.splice(q, 1, [groups[q][0], groups[q][0] + 1], [groups[q][0] + 1, groups[q][1]]); split = true; }
        }
        if (!split) break;
      }
      if (groups.length !== n) {   // even split as a last resort
        var out = [], size = w.length / n;
        for (var e = 0; e < n; e++) out.push(w.slice(Math.round(e * size), Math.round((e + 1) * size)));
        return out.filter(function (x) { return x; }).length === n ? out : [w];
      }
      var cuts = [0];
      for (var g = 0; g < groups.length - 1; g++) {
        var a = groups[g][1], b = groups[g + 1][0], cl = b - a, cut;
        var cluster = lw.slice(a, b), ing = g === groups.length - 2 && /^ings?$/.test(lw.slice(b));
        if (cl === 0) cut = a;
        else if (/qu$/.test(cluster)) cut = b - 2;                                   // e-qual, li-quid
        else if (/tch$/.test(cluster)) cut = b;                                       // watch-ing, kitch-en
        else if (ing && cl <= 2) cut = cl === 2 && lw[b - 1] === lw[b - 2] ? b - 1 : b;   // fold-ing, mak-ing, run-ning
        else if (cl === 1) cut = a;
        else {
          if (/^(ch|sh|th|ph|wh|ck|gh|ng)$/.test(cluster.slice(0, 2)) && cl === 2) cut = /^(ck|ng)$/.test(cluster) ? b : a;
          else if (/(?:[bcfgkp][lr]|[dt]r)$/.test(cluster) && !(lw[b] === 'e' && b === lw.length - 1)) cut = b - 2;   // hun-dred, ta-ble
          else if (b + 1 === lw.length - 0 && lw.slice(b - 1) === 'le') cut = b - 1;
          else cut = cl >= 3 ? (/s[tpk]$/.test(cluster) ? b - 2 : b - 1) : a + 1;      // soft-ly, mon-ster, win-dow
        }
        if (g === groups.length - 2 && /[^aeiou]le$/.test(lw) && groups[g + 1][0] === lw.length - 1) cut = lw.length - 3 + (lw.length - 3 > groups[g][1] - 1 ? 0 : 1);
        if (cut <= cuts[cuts.length - 1]) cut = cuts[cuts.length - 1] + 1;
        cuts.push(cut);
      }
      cuts.push(w.length);
      var parts = [];
      for (var c = 0; c < cuts.length - 1; c++) parts.push(w.slice(cuts[c], cuts[c + 1]));
      return parts.every(function (x) { return x; }) ? parts : [w];
    }

    // ---- tokenizing a line --------------------------------------------------------------
    var WORD_RE = /[0-9]+|['’]?[A-Za-zÀ-ɏ]+(?:['’][A-Za-zÀ-ɏ]+)*['’]?/g;
    function tokenize(line, D) {
      var toks = [], last = 0, m, s = String(line), lead = /^(\s*(?:[-*+]|\d+[.)]|>+|#{1,6})\s+)/.exec(s);
      WORD_RE.lastIndex = lead ? lead[1].length : 0;
      if (lead) { toks.push({ gap: true, text: lead[1], start: 0 }); last = lead[1].length; }
      while ((m = WORD_RE.exec(s))) {
        var t = m[0], st = m.index;
        // a leading apostrophe is a quote mark unless the word needs it ('tis, 'twas)
        if (/^['’]/.test(t) && !inDict(D, normWord(t)) && !own(ELIDE, normWord(t))) { t = t.slice(1); st++; }
        if (/['’]$/.test(t) && !/s['’]$/i.test(t)) t = t.slice(0, -1);
        if (!t) continue;
        if (st > last) toks.push({ gap: true, text: s.slice(last, st), start: last });
        toks.push({ gap: false, text: t, start: st });
        last = st + t.length;
      }
      if (last < s.length) toks.push({ gap: true, text: s.slice(last), start: last });
      return toks;
    }

    // ---- meter ----------------------------------------------------------------------------
    // Syllable weights: S primary stress of a longer word, M secondary, W unstressed,
    // s content monosyllable (stressed, can be demoted), w function monosyllable (weak, can be promoted).
    // P: an unstressed syllable two or more away from the word's stress ("symmetry", "liberty"), easily promoted.
    var COST = { S: [1.0, 0], M: [0.25, 0], W: [0, 0.6], P: [0, 0.25], s: [0.35, 0], w: [0, 0.15] };
    function weightsOf(e, key) {
      var st = stressOf(e);
      if (st.length === 1) return [FUNC[key] ? 'w' : 's'];
      var out = [];
      for (var i = 0; i < st.length; i++) out.push(st[i] === '1' ? 'S' : st[i] === '2' ? 'M' : 'W');
      if (out.indexOf('S') < 0) { var mi = out.indexOf('M'); if (mi >= 0) out[mi] = 'S'; }
      for (var j = 0; j < out.length; j++) {
        if (out[j] !== 'W') continue;
        var near = false;
        for (var q = Math.max(0, j - 1); q <= Math.min(out.length - 1, j + 1); q++) if (out[q] === 'S' || out[q] === 'M') near = true;
        if (!near) out[j] = 'P';
      }
      return out;
    }
    // A poetic contraction: drop one unstressed vowel before r / l / n ("heav'n", "flow'r", "gen'ral").
    function syncope(e) {
      if (syllables(e) < 2) return null;
      for (var i = e.length - 2; i > 0; i--) {
        var c = e[i];
        if (STRESS[c] !== 0) continue;
        var b = BASE[c], nx = DEC[e[i + 1]], pv = e[i - 1];
        if (b === 'ER' && (isV(pv) || i === e.length - 1)) return e.slice(0, i) + ENC.R + e.slice(i + 1);
        if (b === 'IY' && isV(e[i + 1]) && STRESS[e[i + 1]] === 0) return e.slice(0, i) + ENC.Y + e.slice(i + 1);   // Assyr-ian
        if (/^(AH|IH|EH)$/.test(b) && /^(R|L|N)$/.test(nx) && !isV(pv) && (i + 2 >= e.length || isV(e[i + 2]))) return e.slice(0, i) + e.slice(i + 1);
      }
      for (var j = e.length - 1; j > 0; j--) if (BASE[e[j]] === 'ER' && STRESS[e[j]] === 0 && isV(e[j - 1])) return e.slice(0, j) + ENC.R + e.slice(j + 1);
      return null;
    }
    var FAMS = {
      iambic: { prior: 0, opts: [
        { p: '01', c: 0, t: 'iamb' }, { p: '10', c: 0.7, cs: 0.3, t: 'trochee' }, { p: '11', c: 0.45, t: 'spondee' }, { p: '00', c: 0.45, t: 'pyrrhic' },
        { p: '001', c: 0.5, t: 'anapest' }, { p: '1', c: 0.6, start: true, t: 'headless' },
        { p: '0', c: 0.2, end: true, extra: true, t: 'feminine' }, { p: '00', c: 0.6, end: true, extra: true, t: 'feminine' }] },
      trochaic: { prior: 0.15, opts: [
        { p: '10', c: 0, t: 'trochee' }, { p: '100', c: 0.5, t: 'dactyl' }, { p: '11', c: 0.45, t: 'spondee' }, { p: '00', c: 0.6, t: 'pyrrhic' },
        { p: '01', c: 0.7, t: 'iamb' }, { p: '1', c: 0.1, end: true, t: 'catalectic' }, { p: '0', c: 0.5, start: true, extra: true, t: 'anacrusis' }] },
      anapestic: { prior: 0.2, opts: [
        { p: '001', c: 0, t: 'anapest' }, { p: '01', c: 0.15, t: 'iamb' }, { p: '011', c: 0.5, t: 'spondee' }, { p: '101', c: 0.6, t: 'inversion' },
        { p: '0', c: 0.2, end: true, extra: true, t: 'feminine' }, { p: '00', c: 0.4, end: true, extra: true, t: 'feminine' }] },
      dactylic: { prior: 0.3, opts: [
        { p: '100', c: 0, t: 'dactyl' }, { p: '10', c: 0.25, t: 'trochee' }, { p: '110', c: 0.5, t: 'spondee' },
        { p: '1', c: 0.15, end: true, t: 'catalectic' }, { p: '0', c: 0.5, start: true, extra: true, t: 'anacrusis' }] },
    };
    var FAM_ORDER = ['iambic', 'trochaic', 'anapestic', 'dactylic'];
    // feet that don't count as substitutions
    FAMS.iambic.ok = { iamb: 1, headless: 1, feminine: 1 };
    FAMS.trochaic.ok = { trochee: 1, catalectic: 1, anacrusis: 1 };
    FAMS.anapestic.ok = { anapest: 1, iamb: 1, feminine: 1 };
    FAMS.dactylic.ok = { dactyl: 1, trochee: 1, catalectic: 1, anacrusis: 1 };
    var FREE_FIT = 0.5, LOOSE_FIT = 0.75;
    var MAXK = 8;
    // Best ways to fit a weight sequence to a family: per number of feet, { cost, beats, feet }.
    function fitFamily(W, famName) {
      var fam = FAMS[famName], n = W.length, INF = 1e9, i, k;
      var dp = [], bk = [];
      for (i = 0; i <= n; i++) { dp.push([]); bk.push([]); for (k = 0; k <= MAXK; k++) { dp[i].push(INF); bk[i].push(null); } }
      dp[0][0] = 0;
      for (i = 0; i < n; i++) {
        for (k = 0; k <= MAXK; k++) {
          if (dp[i][k] >= INF) continue;
          for (var o = 0; o < fam.opts.length; o++) {
            var opt = fam.opts[o], L = opt.p.length;
            if (opt.start && !(i === 0 && k === 0)) continue;
            if (i + L > n || (opt.end && i + L !== n)) continue;
            var nk = k + (opt.extra ? 0 : 1);
            if (nk > MAXK) continue;
            var c = dp[i][k] + (i === 0 && opt.cs != null ? opt.cs : opt.c);
            for (var j = 0; j < L; j++) c += COST[W[i + j]][+opt.p[j]];
            if (c < dp[i + L][nk] - 1e-9) { dp[i + L][nk] = c; bk[i + L][nk] = { i: i, k: k, o: opt }; }
          }
        }
      }
      var res = [];
      for (k = 1; k <= MAXK; k++) {
        if (dp[n][k] >= INF) continue;
        var beats = [], feet = [], ii = n, kk = k;
        while (ii > 0) {
          var b = bk[ii][kk];
          beats = b.o.p.split('').map(Number).concat(beats);
          feet.unshift({ t: b.o.t, len: b.o.p.length, extra: !!b.o.extra });
          ii = b.i; kk = b.k;
        }
        res.push({ k: k, cost: dp[n][k], beats: beats, feet: feet });
      }
      return res;
    }
    // Every reading of a line's words (pronunciation variants, poetic contractions), cheapest first.
    function lineReadings(words) {
      var lists = words.map(function (wd) {
        var vs = [], seen = {};
        wd.prons.forEach(function (e, i) {
          var W = weightsOf(e, wd.key), sig = W.join('');
          if (seen[sig]) return; seen[sig] = 1;
          vs.push({ e: e, W: W, c: i === 0 ? 0 : 0.1 });
        });
        if (vs.length) {
          var sy = syncope(vs[0].e);
          if (sy) { var W2 = weightsOf(sy, wd.key); if (!seen[W2.join('')]) vs.push({ e: sy, W: W2, c: 0.3, sync: true }); }
        }
        if (!vs.length) vs.push({ e: '', W: [], c: 0 });
        return vs.slice(0, 3);
      });
      var combos = [{ pick: [], c: 0 }];
      lists.forEach(function (vs) {
        var next = [];
        combos.forEach(function (cb) { vs.forEach(function (v, i) { next.push({ pick: cb.pick.concat([i]), c: cb.c + v.c }); }); });
        next.sort(function (a, b) { return a.c - b.c; });
        combos = next.slice(0, 24);
      });
      return combos.map(function (cb) {
        var W = [], picks = cb.pick.map(function (ix, wi) { var v = lists[wi][ix]; W = W.concat(v.W); return v; });
        return { W: W, picks: picks, c: cb.c };
      });
    }
    // Per family: the best fit for each number of feet over all readings.
    function scanWords(words) {
      var readings = lineReadings(words), out = {};
      FAM_ORDER.forEach(function (f) {
        var byK = {};
        readings.forEach(function (rd, ri) {
          if (!rd.W.length) return;
          fitFamily(rd.W, f).forEach(function (r) {
            var c = r.cost + rd.c;
            if (!byK[r.k] || c < byK[r.k].cost - 1e-9) byK[r.k] = { k: r.k, cost: c, beats: r.beats, feet: r.feet, reading: ri };
          });
        });
        var best = null;
        Object.keys(byK).forEach(function (k) { if (!best || byK[k].cost < best.cost - 1e-9) best = byK[k]; });
        out[f] = { byK: byK, best: best };
      });
      return { readings: readings, fams: out };
    }

    var FEET_NAMES = ['', 'monometer', 'dimeter', 'trimeter', 'tetrameter', 'pentameter', 'hexameter', 'heptameter', 'octameter'];
    var FAM_ADJ = { iambic: 'Iambic', trochaic: 'Trochaic', anapestic: 'Anapestic', dactylic: 'Dactylic' };
    function meterName(fam, k) { return FAM_ADJ[fam] + ' ' + (FEET_NAMES[k] || k + '-foot'); }

    // ---- rhyme between two line endings -------------------------------------------------
    // → 'identical' | 'perfect' | 'slant' | ''
    function rhymeBetween(a, b) {
      if (!a || !b || !a.prons.length || !b.prons.length) return '';
      if (a.key && a.key === b.key) return 'identical';
      var best = Infinity;
      for (var i = 0; i < a.prons.length; i++) {
        for (var j = 0; j < b.prons.length; j++) {
          var ka = rhymeKey(a.prons[i]), kb = rhymeKey(b.prons[j]);
          if (ka === kb) return 'perfect';
          best = Math.min(best, nearDist(ka, kb));
        }
      }
      return best <= SCHEME_SLANT ? 'slant' : '';
    }
    var SCHEME_SLANT = 0.45;    // stricter than the finder's near rhymes: voicing, m/n, a dropped stop
    var LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    function letterAt(n) { return n < 26 ? LETTERS[n] : LETTERS[Math.floor(n / 26) - 1] + LETTERS[n % 26]; }
    // ends: per line the last word's lookup (null for a blank line) → [{ letter, with, kind }]
    function rhymeScheme(ends) {
      var out = [], next = 0;
      for (var i = 0; i < ends.length; i++) {
        if (!ends[i]) { out.push(null); continue; }
        var hit = null, kind = '';
        for (var pass = 0; pass < 2 && !hit; pass++) {
          for (var j = 0; j < i; j++) {
            if (!out[j]) continue;
            var r = rhymeBetween(ends[i], ends[j]);
            if (r && (pass === 1 || r !== 'slant')) { hit = j; kind = r; break; }
          }
        }
        if (hit != null) out.push({ letter: out[hit].letter, with: hit, kind: kind });
        else out.push({ letter: letterAt(next++), with: -1, kind: '' });
      }
      // a letter nobody shares means "no rhyme"; it keeps its letter (ABCB) but is flagged
      var counts = {};
      out.forEach(function (o) { if (o) counts[o.letter] = (counts[o.letter] || 0) + 1; });
      out.forEach(function (o) { if (o) o.alone = counts[o.letter] === 1; });
      return out;
    }
    function schemeString(sch) {
      var s = '', gap = false;
      sch.forEach(function (o) { if (!o) { gap = !!s; return; } if (gap) { s += ' '; gap = false; } s += o.letter; });
      return s;
    }
    function schemeForm(letters, meter) {
      var s = letters.replace(/ /g, ''), n = s.length, i;
      if (!n) return '';
      var distinct = {}; for (i = 0; i < n; i++) distinct[s[i]] = 1;
      var nd = Object.keys(distinct).length;
      if (n >= 3 && nd === n) return meter && /pentameter/.test(meter) && /Iambic/.test(meter) ? 'Blank verse' : 'Unrhymed';
      if (n >= 2 && nd === 1) return n === 2 ? 'Couplet' : 'Monorhyme';
      if (n === 14) {
        if (s === 'ABABCDCDEFEFGG') return 'Shakespearean sonnet';
        if (s === 'ABABBCBCCDCDEE') return 'Spenserian sonnet';
        if (s.slice(0, 8) === 'ABBAABBA') return 'Petrarchan sonnet';
      }
      if (s === 'AABBA') return 'Limerick';
      if (s === 'ABABBCC') return 'Rhyme royal';
      if (s === 'ABABABCC') return 'Ottava rima';
      if (s === 'AABA') return 'Rubaiyat quatrain';
      if (s === 'ABBA') return 'Enclosed rhyme';
      if (s === 'ABCB') return 'Ballad stanza';
      if (n >= 6 && n % 3 === 0 || n >= 7 && n % 3 === 1) {
        var tz = true;
        for (i = 0; i + 2 < n - (n % 3); i += 3) {
          if (s[i] !== s[i + 2]) tz = false;
          if (i + 3 < n && s[i + 1] !== s[i + 3]) tz = false;
        }
        if (tz && s[0] !== s[1]) return 'Terza rima';
      }
      if (n >= 4 && n % 2 === 0) {
        var cp = true; for (i = 0; i < n; i += 2) if (s[i] !== s[i + 1] || (i && s[i] === s[i - 1])) cp = false;
        if (cp) return meter && /Iambic pentameter/.test(meter) ? 'Heroic couplets' : 'Couplets';
      }
      if (n >= 4 && n % 4 === 0) {
        var alt = true; for (i = 0; i < n; i += 4) if (!(s[i] === s[i + 2] && s[i + 1] === s[i + 3] && s[i] !== s[i + 1])) alt = false;
        if (alt) return 'Alternate rhyme';
      }
      return '';
    }

    // ---- scanning a stanza ----------------------------------------------------------------
    // lines: array of strings → full analysis (see scanStanza in the UI for use).
    function scanLines(D, lines) {
      var rows = lines.map(function (text) {
        var toks = tokenize(text, D), words = [];
        toks.forEach(function (t) {
          if (t.gap) return;
          if (/^[0-9]+$/.test(t.text)) {
            var nw = numberWords(t.text), prons = [''], src = 'dict';
            nw.forEach(function (x) {
              var r = lookup(D, x);
              if (r.src !== 'dict') src = r.src;
              prons[0] += r.prons[0] || '';
            });
            t.info = { word: t.text, key: t.text, prons: prons[0] ? prons : [], src: src, cls: 99, number: true };
          } else t.info = lookup(D, t.text);
          words.push(t.info);
          t.wi = words.length - 1;
        });
        return { text: text, toks: toks, words: words, blank: !words.length };
      });
      var real = rows.filter(function (r) { return !r.blank; });
      real.forEach(function (r) { r.scan = scanWords(r.words); });
      // stanza meter: the family and line length (or 4/3 alternation) with the cheapest total;
      // a line may stray from that length at a cost (DEV)
      var DEV = 0.5, bestFam = 'iambic', bestK = 0, bestTotal = Infinity, totals = {};
      function lineCost(r, f, k) {
        var fam = r.scan.fams[f], b = fam.best;
        if (!b) return 50;
        var at = fam.byK[k];
        return at && at.cost < b.cost + DEV ? at.cost : b.cost + DEV;
      }
      FAM_ORDER.forEach(function (f) {
        totals[f] = Infinity;
        for (var k = real.length >= 4 ? 0 : 1; k <= MAXK; k++) {   // k = 0: alternating 4 / 3 (ballad stanzas)
          var t = 0;
          real.forEach(function (r, i) { t += lineCost(r, f, k || (i % 2 ? 3 : 4)) + FAMS[f].prior; });
          if (t < totals[f]) totals[f] = t;
          if (t < bestTotal - 1e-9) { bestTotal = t; bestFam = f; bestK = k; }
        }
      });
      real.forEach(function (r, i) {
        var fam = r.scan.fams[bestFam], b = fam.best, want = bestK || (i % 2 ? 3 : 4);
        r.pick = b && fam.byK[want] && fam.byK[want].cost < b.cost + DEV ? fam.byK[want] : b;
      });
      var kCount = {};
      real.forEach(function (r) { if (r.pick) kCount[r.pick.k] = (kCount[r.pick.k] || 0) + 1; });
      var modeK = 0, modeN = 0;
      Object.keys(kCount).forEach(function (k) { if (kCount[k] > modeN || (kCount[k] === modeN && +k > modeK)) { modeN = kCount[k]; modeK = +k; } });
      var totalCost = 0, totalSyl = 0, fem = 0, headless = 0, cat = 0, subs = 0, totalFeet = 0, ok = FAMS[bestFam].ok;
      real.forEach(function (r) {
        var pick = r.pick;
        r.fit = pick;
        r.fam = bestFam;
        if (!pick) return;
        var rd = r.scan.readings[pick.reading];
        r.reading = rd;
        totalCost += pick.cost;
        totalSyl += pick.beats.length;
        r.syllables = pick.beats.length;
        r.feet = pick.k;
        pick.feet.forEach(function (ft, fi) {
          if (ft.t === 'feminine') fem++; if (ft.t === 'headless') headless++; if (ft.t === 'catalectic') cat++;
          if (ft.extra) return;
          totalFeet++;
          if (!ok[ft.t]) subs += fi === 0 && ft.t === 'trochee' ? 0.5 : 1;   // an opening inversion is half a substitution
        });
        // per word: its syllables' beats, natural weights and conflicts
        var si = 0, footEnds = {}, acc = 0;
        pick.feet.forEach(function (ft) { acc += ft.len; if (!ft.extra) footEnds[acc - 1] = 1; });
        r.words.forEach(function (wd, wi) {
          var v = rd.picks[wi], n = v.W.length;
          wd.used = v.e; wd.sync = !!v.sync; wd.syl = [];
          for (var q = 0; q < n; q++, si++) {
            var wgt = v.W[q], beat = pick.beats[si];
            wd.syl.push({ w: wgt, beat: beat, conflict: (wgt === 'S' && beat === 0) || (wgt === 'W' && beat === 1), footEnd: !!footEnds[si] && si < pick.beats.length - 1 });
          }
        });
      });
      var avg = totalSyl ? totalCost / totalSyl : 0;
      var subRate = totalFeet ? subs / totalFeet : 0;
      var ks = real.map(function (r) { return r.feet || 0; });
      var syl = real.map(function (r) { return r.syllables; });
      var alt43 = ks.length >= 2 && ks.every(function (k, i) { return k === (i % 2 ? 3 : 4); });
      var ragged = real.length >= 3 && !alt43 && modeN / real.length < 0.5;
      var fit = Math.max(0, Math.min(1, 1 - avg / 0.55 - subRate * 0.8 - (ragged ? 0.3 : 0)));
      var meter = { fam: bestFam, k: modeK, fit: fit, name: '', note: '', loose: fit < FREE_FIT, subs: subRate };
      if (!real.length) meter.name = '';
      else if (meter.loose) { meter.name = 'Free verse'; meter.note = 'no steady meter; closest: ' + meterName(bestFam, modeK).toLowerCase(); }
      else {
        var same = ks.every(function (k) { return k === ks[0]; });
        if (alt43 && (bestFam === 'iambic' || bestFam === 'anapestic')) {
          var cm = bestFam === 'iambic' && syl.every(function (n, i) { return n === (i % 2 ? 6 : 8); });
          meter.name = cm ? 'Common meter' : 'Ballad meter';
          meter.note = cm ? 'iambic tetrameter and trimeter, 8.6.8.6' : 'alternating ' + FAM_ADJ[bestFam].toLowerCase() + ' tetrameter and trimeter';
        } else if (same) meter.name = meterName(bestFam, ks[0]);
        else {
          var lens = ks.length <= 8 ? ks.join('-') + ' feet' : 'lines of ' + uniq(ks).join(', ') + ' feet';
          if (modeN / ks.length >= 0.6) { meter.name = meterName(bestFam, modeK); meter.note = 'mostly; ' + lens; }
          else { meter.name = FAM_ADJ[bestFam] + ', mixed lengths'; meter.note = lens; }
        }
        if (fit < LOOSE_FIT) meter.name = 'Loose ' + meter.name.charAt(0).toLowerCase() + meter.name.slice(1);
        var extras = [];
        if (fem && fem >= real.length / 2) extras.push('feminine endings');
        else if (fem) extras.push(fem === 1 ? '1 feminine ending' : fem + ' feminine endings');
        if (headless) extras.push(headless === 1 ? '1 headless line' : headless + ' headless lines');
        if (cat && cat >= real.length / 2) extras.push('catalectic');
        if (extras.length) meter.note = (meter.note ? meter.note + '; ' : '') + extras.join(', ');
      }
      // rhyme scheme from the last word of each line
      var sch = rhymeScheme(rows.map(function (r) { return r.blank ? null : r.words[r.words.length - 1]; }));
      rows.forEach(function (r, i) { r.rhyme = sch[i]; });
      var letters = schemeString(sch);
      var form = real.length >= 2 ? schemeForm(letters, meter.loose ? '' : meter.name) : '';
      var nat = real.map(function (r) { return r.scan.readings[0].W.length; });
      if (real.length === 3 && (syl.join('-') === '5-7-5' || nat.join('-') === '5-7-5')) {
        meter.name = 'Haiku'; meter.note = '5-7-5 syllables'; meter.syllabic = true;
        if (form === 'Unrhymed') form = '';
        if (syl.join('-') !== '5-7-5') real.forEach(applyNatural);
      } else if (meter.loose) real.forEach(applyNatural);
      if (form === 'Blank verse' && meter.name === 'Iambic pentameter') {
        meter.name = 'Blank verse'; meter.note = 'unrhymed iambic pentameter' + (meter.note ? '; ' + meter.note : ''); form = 'Unrhymed';
      }
      return { rows: rows, meter: meter, scheme: letters, form: form, totals: totals, lines: real.length };
    }
    // A line read with each word's own (first) pronunciation and no meter: marks follow word stress.
    function applyNatural(r) {
      var rd = r.scan.readings[0], n = 0;
      r.reading = rd;
      r.words.forEach(function (wd, wi) {
        var v = rd.picks[wi];
        wd.used = v.e; wd.sync = false;
        wd.syl = v.W.map(function (w) { n++; return { w: w, beat: w === 'S' || w === 's' || w === 'M' ? 1 : 0, conflict: false, footEnd: false }; });
      });
      r.syllables = n;
      r.feet = 0;
    }
    function uniq(a) { var o = [], s = {}; a.forEach(function (x) { if (!s[x]) { s[x] = 1; o.push(x); } }); return o.sort(function (x, y) { return x - y; }); }

    // ---- rhyme finder -------------------------------------------------------------------
    var MAX_RHYME_CLASS = 18;
    var NEAR_MAX = 0.7;         // the most a near rhyme may differ (see nearDist)   // class 19 (names and rare words) only when asked
    function buildIndex(D) {
      if (D.idx) return D.idx;
      var idx = { perfect: Object.create(null), vowels: Object.create(null), skel: Object.create(null), tail: Object.create(null) };
      function add(map, k, v) { var a = map[k]; if (a) a.push(v); else map[k] = [v]; }
      for (var i = 0; i < D.count; i++) {
        var ps = D.prons[i];
        for (var j = 0; j < ps.length; j++) {
          var e = ps[j], rk = rhymeKey(e), ref = i * 4 + j;
          add(idx.perfect, rk, ref);
          add(idx.vowels, keyVowels(rk), ref);
          add(idx.skel, keySkeleton(rk), ref);
          var tv = tailVowels(e, 2);
          if (tv) add(idx.tail, tv, ref);
        }
      }
      D.idx = idx;
      return idx;
    }
    // The last n vowels of a pron (stress dropped, reduced vowels as '@'), '' if fewer.
    function tailVowels(e, n) {
      var s = '';
      for (var i = e.length - 1; i >= 0 && s.length < n; i--) if (isV(e[i])) s = reducedKey(e[i]) + s;
      return s.length === n ? s : '';
    }
    function reducedKey(c) { return STRESS[c] === 0 && /^(AH|IH|EH|UH|ER)$/.test(BASE[c]) ? (BASE[c] === 'ER' ? 'R' : '@') : V1[VOWELS.indexOf(BASE[c])]; }
    function codaOf(e) { var i = e.length; while (i > 0 && !isV(e[i - 1])) i--; return keyOf(e.slice(i)); }
    function vowelCount(e) { return syllables(e); }

    // → { query, info, perfect, near, multi, assonance, consonance } — each a list of
    //   { w, key, syl, cls, score } (common words first), at most `limit` per kind.
    function findRhymes(D, word, opts) {
      opts = opts || {};
      var limit = opts.limit || 400, maxCls = opts.rare ? 99 : MAX_RHYME_CLASS;
      var info = lookup(D, word);
      var res = { query: word, info: info, perfect: [], near: [], multi: [], assonance: [], consonance: [] };
      if (!info.prons.length) return res;
      var idx = buildIndex(D);
      var self = info.key, best = { perfect: {}, near: {}, multi: {}, assonance: {}, consonance: {} };
      function put(kind, wi, j, score) {
        if (D.cls[wi] > maxCls) return;
        var key = D.keys[wi];
        if (key === self || key === self + "'s") return;
        var cur = best[kind][key];
        if (cur && cur.score <= score) return;
        best[kind][key] = { w: D.words[wi], key: key, syl: syllables(D.prons[wi][j]), cls: D.cls[wi], score: score };
      }
      info.prons.forEach(function (e) {
        var rk = rhymeKey(e), vk = keyVowels(rk), sk = keySkeleton(rk), nv = vk.length;
        (idx.perfect[rk] || []).forEach(function (ref) { put('perfect', ref >> 2, ref & 3, 0); });
        // near: same vowels with similar consonants, or the same consonants with a close vowel
        var cand = (idx.vowels[vk] || []).concat(idx.skel[sk] || []);
        for (var c = 0; c < cand.length; c++) {
          var ref = cand[c], wi = ref >> 2, j = ref & 3, ck = rhymeKey(D.prons[wi][j]);
          if (ck === rk) continue;
          var d = nearDist(rk, ck);
          if (d <= NEAR_MAX) put('near', wi, j, d);
          else if (keyVowels(ck) === vk) put('assonance', wi, j, 0);
          else if (keySkeleton(ck) === sk && ck[0] !== rk[0]) put('consonance', wi, j, 0);
        }
        // multi-syllable: the vowel sounds match further back than the rhyme itself (at least two), endings agree
        var total = vowelCount(e), coda = codaOf(e), need = Math.max(2, nv + 1);
        if (total >= need) {
          (idx.tail[tailVowels(e, 2)] || []).forEach(function (ref) {
            var wi = ref >> 2, j = ref & 3, ce = D.prons[wi][j], ct = vowelCount(ce);
            if (ct < need) return;
            var k = 2;
            while (k < total && k < ct && tailVowels(e, k + 1) === tailVowels(ce, k + 1)) k++;
            if (k < need) return;
            var cd = clusterDist(coda, codaOf(ce));
            if (cd > 0.6) return;
            put('multi', wi, j, (total - k) * 0.5 + cd);
          });
        }
      });
      // a word that is a perfect rhyme isn't repeated as near / assonance / consonance
      ['near', 'assonance', 'consonance'].forEach(function (kind) {
        Object.keys(best[kind]).forEach(function (k) { if (best.perfect[k]) delete best[kind][k]; });
      });
      Object.keys(best.assonance).forEach(function (k) { if (best.near[k]) delete best.assonance[k]; });
      Object.keys(best.consonance).forEach(function (k) { if (best.near[k] || best.assonance[k]) delete best.consonance[k]; });
      Object.keys(best).forEach(function (kind) {
        var list = Object.keys(best[kind]).map(function (k) { return best[kind][k]; });
        list.sort(function (a, b) {
          var sa = kind === 'near' || kind === 'multi' ? Math.round(a.score * 10) : 0, sb = kind === 'near' || kind === 'multi' ? Math.round(b.score * 10) : 0;
          return sa - sb || a.cls - b.cls || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
        });
        res[kind] = list.slice(0, limit);
        res[kind].total = list.length;
      });
      return res;
    }
    // Group a result list by syllable count: [{ syl, items }] ('4+' collects longer words).
    function groupBySyllables(list) {
      var g = {};
      list.forEach(function (it) { var k = Math.min(it.syl, 4); (g[k] = g[k] || []).push(it); });
      return Object.keys(g).map(Number).sort(function (a, b) { return a - b; }).map(function (k) { return { syl: k, plus: k === 4, items: g[k] }; });
    }

    // ---- stanza around a position -------------------------------------------------------
    // lines: array of strings; at: index of the cursor line → { start, end } (inclusive) of
    // the paragraph around it (blank lines end it), at most `max` lines.
    function stanzaRange(lines, at, max) {
      max = max || 40;
      if (at < 0 || at >= lines.length) return null;
      var blank = function (i) { return !/\S/.test(lines[i]) || /^\s*```/.test(lines[i]); };
      if (blank(at)) {
        if (at > 0 && !blank(at - 1)) at = at - 1;
        else if (at + 1 < lines.length && !blank(at + 1)) at = at + 1;
        else return null;
      }
      var s = at, e = at;
      while (s > 0 && !blank(s - 1) && e - s + 1 < max) s--;
      while (e + 1 < lines.length && !blank(e + 1) && e - s + 1 < max) e++;
      return { start: s, end: e };
    }

    return {
      ENC: ENC, DEC: DEC, encode: encode, decode: decode, arpa: arpa, syllables: syllables, stressOf: stressOf,
      rhymeKey: rhymeKey, keyVowels: keyVowels, keySkeleton: keySkeleton, nearDist: nearDist, clusterDist: clusterDist,
      parseData: parseData, emptyDict: emptyDict, normWord: normWord, numberWords: numberWords,
      g2p: g2p, lookup: lookup, derive: derive, syllabify: syllabify, tokenize: tokenize,
      weightsOf: weightsOf, syncope: syncope, fitFamily: fitFamily, scanWords: scanWords, scanLines: scanLines,
      meterName: meterName, rhymeBetween: rhymeBetween, rhymeScheme: rhymeScheme, schemeString: schemeString, schemeForm: schemeForm,
      findRhymes: findRhymes, groupBySyllables: groupBySyllables, buildIndex: buildIndex, tailVowels: tailVowels,
      stanzaRange: stanzaRange, FUNC: FUNC,
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;
  // =========================================================================
  // Panel UI
  // =========================================================================
  var Cade = window.Cade;
  Cade.loadCSS('rhyme.css');
  var DATA_URL = Cade.asset('rhyme-data.txt');   // resolve now, while the module folder is known
  var PANEL_ID = 'rhyme-panel';
  var TITLE = '🪶 Rhyme & Meter';
  var PREFS_KEY = 'cade-rhyme-prefs';
  var MAX_LINES = 40, MAX_LINE_CHARS = 400, CHIP_PAGE = 60;
  var MARKS = {   // [offbeat, beat, secondary]
    slash: ['˘', '/', '\\'], acute: ['˘', '´', '`'], curve: ['◡', '—', '–'], x: ['x', '/', '\\'],
  };
  var KINDS = [
    { id: 'perfect', label: 'Perfect', help: 'The same sound from the stressed vowel on.' },
    { id: 'near', label: 'Near', help: 'Slant rhymes: a voiced or nasal swap, a consonant added or dropped, a close vowel.' },
    { id: 'multi', label: 'Multi', help: 'Vowel sounds that match further back, across two or more syllables.' },
    { id: 'assonance', label: 'Assonance', help: 'The same vowel sounds with different consonants.' },
    { id: 'consonance', label: 'Consonance', help: 'The same consonants around a different vowel.' },
  ];
  var LET_COLORS = 8;

  var dict = null, dictPromise = null, dictErr = null, idxTimer = 0;
  var P = null;
  var prefs = { tab: 'meter', marks: 'slash', show: 'meter', feet: true, rare: false, kind: 'perfect' };

  // ---- small utils ----------------------------------------------------------------------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 1800); } catch (e) {} }
  function ed() { return Cade.editor || window.editor || null; }
  // the panel can be popped out into its own window
  function pdoc() { return (P && P.el.ownerDocument) || document; }
  function pwin() { return pdoc().defaultView || window; }
  function coarse() { var w = pwin(); return !!(w.matchMedia && w.matchMedia('(pointer: coarse)').matches); }
  function isMin() { return !!(P && Cade.isMinimized && Cade.isMinimized(P.el)); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function loadPrefs() {
    try {
      var p = JSON.parse(Cade.store.get(PREFS_KEY) || 'null');
      if (p && typeof p === 'object') {
        if (p.tab === 'meter' || p.tab === 'rhymes') prefs.tab = p.tab;
        if (MARKS[p.marks]) prefs.marks = p.marks;
        if (p.show === 'meter' || p.show === 'natural') prefs.show = p.show;
        if (typeof p.feet === 'boolean') prefs.feet = p.feet;
        if (typeof p.rare === 'boolean') prefs.rare = p.rare;
        if (KINDS.some(function (k) { return k.id === p.kind; })) prefs.kind = p.kind;
      }
    } catch (e) {}
  }
  function savePrefs() { try { Cade.store.set(PREFS_KEY, JSON.stringify(prefs)); } catch (e) {} }
  function curly(s) { return String(s).replace(/'/g, '’'); }

  // ---- data ---------------------------------------------------------------------------------
  function readText(res, onProgress) {
    var total = +(res.headers.get('content-length') || 0);
    if (!res.body || !res.body.getReader || !window.TextDecoder) return res.text();
    var reader = res.body.getReader(), dec = new TextDecoder('utf-8'), parts = [], got = 0;
    function pump() {
      return reader.read().then(function (r) {
        if (r.done) { parts.push(dec.decode()); return parts.join(''); }
        got += r.value.length;
        parts.push(dec.decode(r.value, { stream: true }));
        if (onProgress) onProgress(got, total);
        return pump();
      });
    }
    return pump();
  }
  function loadDict() {
    if (dict) return Promise.resolve(dict);
    if (dictPromise) return dictPromise;
    dictErr = null;
    dictPromise = fetch(DATA_URL).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return readText(res, function (got, total) { if (P) setLoading(total ? got / total : -1, got); });
    }).then(function (text) {
      return new Promise(function (resolve) { setTimeout(function () { resolve(text); }, 16); });   // let “Reading…” paint
    }).then(function (text) {
      var d = Model.parseData(text);
      if (d.count < 1000) throw new Error('The pronunciation file looks empty.');
      dict = d;
      dictPromise = null;
      // build the rhyme index when the page is idle, so the first lookup is quick
      idxTimer = setTimeout(function () { try { Model.buildIndex(dict); } catch (e) {} }, 1200);
      return dict;
    }).catch(function (e) {
      dictPromise = null;
      dictErr = e || new Error('failed');
      throw dictErr;
    });
    return dictPromise;
  }
  function activeDict() { return dict || (P && P.fallback ? (P.fallbackDict || (P.fallbackDict = Model.emptyDict())) : null); }

  // ---- the editor ------------------------------------------------------------------------------
  // The stanza to scan: the selection's lines, else the paragraph around the cursor.
  function getStanza() {
    var v = ed();
    if (!v) return null;
    var st = v.state, doc = st.doc, sel = st.selection.main, first, last, mode;
    if (!sel.empty) {
      first = doc.lineAt(sel.from).number;
      last = doc.lineAt(sel.to).number;
      if (last > first && doc.line(last).from === sel.to) last--;
      mode = 'selection';
      if (last - first + 1 > MAX_LINES) last = first + MAX_LINES - 1;
    } else {
      var at = doc.lineAt(sel.head).number;
      var lo = Math.max(1, at - MAX_LINES), hi = Math.min(doc.lines, at + MAX_LINES), texts = [];
      for (var i = lo; i <= hi; i++) texts.push(doc.line(i).text);
      var r = Model.stanzaRange(texts, at - lo, MAX_LINES);
      if (!r) return { empty: true };
      first = lo + r.start; last = lo + r.end; mode = 'cursor';
    }
    var lines = [];
    for (var n = first; n <= last; n++) {
      var ln = doc.line(n);
      lines.push({ n: n, from: ln.from, text: ln.text.length > MAX_LINE_CHARS ? ln.text.slice(0, MAX_LINE_CHARS) : ln.text, cut: ln.text.length > MAX_LINE_CHARS });
    }
    return { mode: mode, first: first, last: last, lines: lines, key: mode + '|' + lines.map(function (l) { return l.from + ':' + l.text; }).join('\n') };
  }
  var WCH = /[A-Za-zÀ-ɏ0-9'’]/;
  // The word at a position (or the selection when it is one word): { from, to, text }.
  function wordAt(state, pos) {
    var line = state.doc.lineAt(pos), t = line.text, i = pos - line.from, a = i, b = i;
    while (a > 0 && WCH.test(t[a - 1])) a--;
    while (b < t.length && WCH.test(t[b])) b++;
    while (a < b && /['’]/.test(t[a])) a++;
    while (b > a && /['’]/.test(t[b - 1]) && !/s['’]$/i.test(t.slice(a, b))) b--;
    if (a >= b || !/[A-Za-zÀ-ɏ]/.test(t.slice(a, b))) return null;
    return { from: line.from + a, to: line.from + b, text: t.slice(a, b) };
  }
  function cursorWord() {
    var v = ed();
    if (!v) return null;
    var st = v.state, sel = st.selection.main;
    if (!sel.empty) {
      var s = st.sliceDoc(sel.from, sel.to);
      var lead = (/^[^A-Za-zÀ-ɏ]*/.exec(s) || [''])[0].length, core = s.slice(lead).replace(/[^A-Za-zÀ-ɏ]+$/, '');
      if (/^\S/.test(s.slice(lead)) && /^[A-Za-zÀ-ɏ'’-]+$/.test(core) && core.length < 40) return { from: sel.from + lead, to: sel.from + lead + core.length, text: core };
      return null;
    }
    return wordAt(st, sel.head);
  }
  function matchCase(src, w) {
    if (!src) return w;
    if (src.length > 1 && src === src.toUpperCase() && /[A-Z]/.test(src)) return w.toUpperCase();
    if (/^[A-Z]/.test(src)) return w.charAt(0).toUpperCase() + w.slice(1);
    if (w === 'I') return w;
    return /^[A-Z][a-z]/.test(w) && src === src.toLowerCase() && w !== 'I' && !/^[A-Z][a-z]+$/.test(w) ? w.toLowerCase() : w;
  }
  function editable() {
    var v = ed();
    if (!v) { toast('No editor to write to', 'error'); return null; }
    if (v.state.readOnly) { toast('Read-only mode — editing is locked', 'error', 2000); return null; }
    return v;
  }
  // Replace the word the rhymes are for (where it was, if it is still there; else the word at the cursor).
  function replaceWith(w) {
    var v = editable();
    if (!v) return;
    var tg = P && P.target, doc = v.state.doc, range = null;
    if (tg && tg.to <= doc.length && doc.sliceString(tg.from, tg.to) === tg.text) range = tg;
    else if (tg) {
      var lo = Math.max(0, tg.from - 300), hay = doc.sliceString(lo, Math.min(doc.length, tg.to + 300)), ix = hay.indexOf(tg.text);
      if (ix >= 0) range = { from: lo + ix, to: lo + ix + tg.text.length, text: tg.text };
    }
    if (!range) range = cursorWord();
    if (!range) { insertWord(w); return; }
    var out = matchCase(range.text, w);
    P.skipFollow = true;
    v.dispatch({ changes: { from: range.from, to: range.to, insert: out }, selection: { anchor: range.from + out.length }, userEvent: 'input', scrollIntoView: true });
    P.target = { from: range.from, to: range.from + out.length, text: out };
    toast('Replaced “' + range.text + '” with “' + out + '”', 'success', 1400);
  }
  function insertWord(w) {
    var v = editable();
    if (!v) return;
    var st = v.state, sel = st.selection.main, pos = sel.head, doc = st.doc;
    var before = pos > 0 ? doc.sliceString(pos - 1, pos) : '', after = pos < doc.length ? doc.sliceString(pos, pos + 1) : '';
    var text = (WCH.test(before) || /[.,;:!?]/.test(before) ? ' ' : '') + w + (WCH.test(after) ? ' ' : '');
    P.skipFollow = true;
    v.dispatch({ changes: { from: sel.from, to: sel.to, insert: text }, selection: { anchor: sel.from + text.length }, userEvent: 'input', scrollIntoView: true });
    toast('Inserted “' + w + '”', 'success', 1200);
  }
  function copyText(text) {
    function done() { toast('Copied “' + text + '”', 'success', 1200); }
    function fail() { toast('Couldn’t copy', 'error'); }
    var nav = pwin().navigator || navigator, d = pdoc();
    if (nav.clipboard && nav.clipboard.writeText) { nav.clipboard.writeText(text).then(done, fail); return; }
    var ta = d.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    d.body.appendChild(ta); ta.select();
    try { d.execCommand('copy'); done(); } catch (e) { fail(); }
    ta.remove();
  }
  // Look a word up in the Dictionary widget (loads it if needed).
  function define(w) {
    function go() {
      if (typeof window.__dictLookup === 'function' && document.getElementById('dict-panel')) { window.__dictLookup(w); return true; }
      return false;
    }
    if (go()) return;
    var ok = false;
    try { ok = Cade.runCommand && Cade.runCommand('Dictionary') !== false; } catch (e) {}
    if (!ok) { toast('The Dictionary widget isn’t available', 'error'); return; }
    var tries = 0;
    clearInterval(P && P.defT);
    var t = setInterval(function () { if (go() || ++tries > 50) clearInterval(t); }, 100);
    if (P) P.defT = t;
  }

  // ---- scanning --------------------------------------------------------------------------------
  function scanNow() {
    if (!P) return;
    var D = activeDict();
    var stz = getStanza();
    if (!stz || stz.empty || !D) {
      P.stanza = stz; P.scan = null; P.scanKey = stz && stz.key || '';
      return;
    }
    if (P.scanKey === stz.key && P.scanDict === D && P.scan) return;
    P.stanza = stz;
    P.scanKey = stz.key;
    P.scanDict = D;
    P.scan = Model.scanLines(D, stz.lines.map(function (l) { return l.text; }));
  }

  // ---- rendering: shared -----------------------------------------------------------------------
  // The breve is drawn in CSS: the glyph is tiny in most fonts.
  function markHtml(ch) { return ch === '˘' ? '<span class="rym-breve" aria-label="˘"></span>' : esc(ch); }
  function markFor(w, beat, natural) {   // natural: the word's own stress, not the meter's beat
    var m = MARKS[prefs.marks] || MARKS.slash;
    if (natural || prefs.show === 'natural') return w === 'S' || w === 's' ? m[1] : w === 'M' ? m[2] : m[0];
    return beat ? m[1] : m[0];
  }
  function srcNote(info) {
    if (!info) return '';
    if (info.number) return 'a number, read as words';
    if (info.src === 'guess') return 'not in the dictionary: guessed from the spelling';
    if (info.src === 'derived') return info.how === 'compound' && info.parts ? 'built from “' + info.parts[0] + '” + “' + info.parts[1] + '”' : 'built from a word the dictionary knows';
    return '';
  }
  function loadingHtml() {
    if (dictErr && !P.fallback) {
      return '<div class="rym-empty"><div class="rym-empty-t">Couldn’t load the pronunciations</div>' +
        '<div class="rym-empty-s">' + esc(navigator.onLine === false ? 'You’re offline and the dictionary isn’t saved on this device yet.' : String(dictErr.message || dictErr)) + '</div>' +
        '<div class="rym-empty-b"><button type="button" class="rym-btn primary" data-act="retry">Try again</button>' +
        '<button type="button" class="rym-btn" data-act="fallback">Use spelling rules</button></div></div>';
    }
    return '<div class="rym-empty rym-loading"><div class="rym-empty-t">Loading pronunciations…</div>' +
      '<div class="rym-bar"><span class="rym-bar-in"></span></div>' +
      '<div class="rym-empty-s">About 1.4 MB, once. After that Rhyme &amp; Meter works offline.</div></div>';
  }
  function setLoading(frac, got) {
    var bar = P && P.el.querySelector('.rym-bar-in');
    if (!bar) return;
    if (frac < 0) { bar.parentNode.classList.add('ind'); return; }
    bar.style.width = Math.round(Math.min(1, frac) * 100) + '%';
  }

  // ---- rendering: meter -----------------------------------------------------------------------
  function fitWord(f) { return f >= 0.85 ? 'strong' : f >= 0.7 ? 'fair' : 'loose'; }
  function renderMeter() {
    var host = P.meterEl, D = activeDict();
    if (!D) { host.innerHTML = loadingHtml(); return; }
    scanNow();
    var stz = P.stanza, sc = P.scan;
    if (!stz || stz.empty || !sc || !sc.lines) {
      host.innerHTML = '<div class="rym-empty"><div class="rym-empty-t">' + (ed() ? 'Put the cursor in a stanza' : 'No note open') + '</div>' +
        '<div class="rym-empty-s">Rhyme &amp; Meter scans the lines around the cursor (or the lines you select): syllables, stresses, the meter and the rhyme scheme. It follows you as you write.</div></div>';
      return;
    }
    var m = sc.meter, html = '';
    var ctx = stz.mode === 'selection' ? 'Selection · ' + plural(sc.lines, 'line') : (stz.first === stz.last ? 'Line ' + stz.first : 'Lines ' + stz.first + '–' + stz.last);
    html += '<div class="rym-ctx"><span>' + esc(ctx) + '</span>' + (stz.lines.length >= MAX_LINES ? '<span class="rym-ctx-n">first ' + MAX_LINES + ' lines</span>' : '') +
      (P.fallback && !dict ? '<span class="rym-badge g" title="The dictionary isn’t loaded: every word is guessed from its spelling">spelling rules</span>' : '') + '</div>';
    // readouts
    var letters = '', gapNext = false;
    sc.rows.forEach(function (row) {
      var rh = row.rhyme;
      if (!rh) { gapNext = !!letters; return; }
      if (gapNext) { letters += '<span class="rym-sl-gap"> </span>'; gapNext = false; }
      letters += '<span class="rym-sl ' + (rh.alone ? 'alone' : 'rym-c' + letterColor(rh.letter)) + '">' + esc(rh.letter) + '</span>';
    });
    if (!letters) letters = '–';
    html += '<div class="rym-sum">' +
      '<div class="rym-ro rym-ro-wide"><span class="rym-lbl">Meter</span><span class="rym-val">' + esc(m.name || '–') + '</span>' +
        (m.note ? '<span class="rym-sub">' + esc(m.note) + '</span>' : '') + '</div>' +
      '<div class="rym-ro"><span class="rym-lbl">Scheme</span><span class="rym-val rym-scheme">' + letters + '</span>' +
        (sc.form ? '<span class="rym-sub">' + esc(sc.form) + '</span>' : '') + '</div>' +
      (m.syllabic ? '<div class="rym-ro rym-ro-fit"><span class="rym-lbl">Syllables</span><span class="rym-val">' +
        esc(sc.rows.filter(function (r) { return !r.blank; }).map(function (r) { return r.syllables; }).join('·')) + '</span></div>'
      : '<div class="rym-ro rym-ro-fit" title="How closely the lines keep the meter (substitutions, stresses off the beat)"><span class="rym-lbl">Fit</span>' +
        '<span class="rym-val"><span class="rym-dot ' + fitWord(m.fit) + '"></span>' + Math.round(m.fit * 100) + '%</span><span class="rym-sub">' + fitWord(m.fit) + '</span></div>') +
      '</div>';
    // lines
    html += '<div class="rym-lines" role="list">';
    var showMeter = prefs.show === 'meter' && !m.loose && !m.syllabic;
    sc.rows.forEach(function (row, ri) {
      var ln = stz.lines[ri];
      if (row.blank) { html += '<div class="rym-row rym-blank" role="listitem"></div>'; return; }
      var rh = row.rhyme, letTitle = '';
      if (rh) {
        if (rh.with >= 0) letTitle = (rh.kind === 'slant' ? 'Slant rhyme' : rh.kind === 'identical' ? 'Same word' : 'Rhymes') + ' with line ' + (stz.lines[rh.with].n);
        else letTitle = rh.alone ? 'No rhyme in this stanza' : 'Rhyme ' + rh.letter;
      }
      html += '<div class="rym-row" role="listitem">' +
        '<span class="rym-let rym-c' + (rh ? letterColor(rh.letter) : 0) + (rh && rh.kind === 'slant' ? ' slant' : '') + (rh && rh.alone ? ' alone' : '') + '" title="' + esc(letTitle) + '">' + esc(rh ? rh.letter : '') + '</span>' +
        '<div class="rym-txt">';
      // words with the punctuation touching them stay together (no line break inside "rain,")
      var grp = null, prevK = '';
      var flush = function () { if (grp !== null) { html += '<span class="rym-wg">' + grp + '</span>'; grp = null; } };
      var punct = function (txt) { var h = '<span class="rym-gap">' + esc(txt) + '</span>'; if (grp !== null) grp += h; else grp = h; prevK = 'p'; };
      var space = function (txt) { flush(); html += '<span class="rym-gap">' + esc(txt) + '</span>'; prevK = 's'; };
      row.toks.forEach(function (t, ti) {
        if (t.gap) {
          var parts0 = t.text.match(/\s+|\S+/g) || [];
          parts0.forEach(function (x) { if (/\s/.test(x[0])) space(x); else punct(x); });
          return;
        }
        var info = t.info, syl = info.syl || [], parts = Model.syllabify(t.text, syl.length || 1);
        var cls = info.number ? ' d' : info.src === 'guess' ? ' g' : info.src === 'derived' ? ' d' : '';
        var tip = (syl.length ? parts.join('·') : t.text) + (info.used ? ' — ' + Model.arpa(info.used) : '') + (info.sync ? ' (contracted)' : '') +
          (srcNote(info) ? ' — ' + srcNote(info) : '') + ' · tap for rhymes';
        var h = '<span class="rym-w' + cls + (info.sync ? ' sync' : '') + '" role="button" tabindex="0" data-r="' + ri + '" data-t="' + ti + '" title="' + esc(tip) + '">';
        if (!syl.length) h += '<span class="rym-s"><i> </i><b>' + esc(t.text) + '</b></span>';
        else if (parts.length !== syl.length) {   // can't split the spelling ("1999"): all the marks over the whole word
          var anyX = showMeter && syl.some(function (s) { return s.conflict; });
          h += '<span class="rym-s rym-s-all' + (anyX ? ' x' : '') + '"><i>' + syl.map(function (s) { return markHtml(markFor(s.w, s.beat, !showMeter)); }).join(' ') + '</i><b>' + esc(t.text) + '</b></span>';
          syl = [];
        }
        syl.forEach(function (s, si) {
          var text = parts[si] != null ? parts[si] : '';
          var conflict = showMeter && s.conflict, strong = showMeter ? s.beat : s.w === 'S' || s.w === 's';
          h += '<span class="rym-s' + (conflict ? ' x' : strong ? ' on' : '') + (showMeter && prefs.feet && s.footEnd ? ' fe' : '') + '"><i>' + markHtml(markFor(s.w, s.beat, !showMeter)) + '</i><b>' + esc(text) + '</b></span>';
        });
        h += '</span>';
        if (prevK === 'p' && grp !== null) grp += h; else { flush(); grp = h; }
        prevK = 'w';
      });
      flush();
      if (ln && ln.cut) html += '<span class="rym-gap rym-cut">…</span>';
      var feetTxt = row.feet ? row.feet + 'ft' : '';
      html += '</div><span class="rym-cnt" title="' + esc(plural(row.syllables || 0, 'syllable') + (row.feet ? ' · ' + plural(row.feet, 'foot').replace('foots', 'feet') : '')) + '">' +
        '<b>' + (row.syllables || 0) + '</b>' + (showMeter && feetTxt ? '<i>' + feetTxt + '</i>' : '') + '</span></div>';
    });
    html += '</div>';
    var mk = MARKS[prefs.marks] || MARKS.slash;
    html += '<div class="rym-legend">' +
      (showMeter ? '<span><b>' + markHtml(mk[1]) + '</b> beat</span><span><b>' + markHtml(mk[0]) + '</b> offbeat</span><span><b class="x">' + markHtml(mk[1]) + '</b> stress against the meter</span>'
        : '<span><b>' + markHtml(mk[1]) + '</b> stressed</span><span><b>' + markHtml(mk[2]) + '</b> secondary</span><span><b>' + markHtml(mk[0]) + '</b> unstressed</span>') +
      '<span><u class="g">word</u> guessed sound</span><span>Tap a word for rhymes</span></div>';
    var keep = P.main.scrollTop;
    host.innerHTML = html;
    P.main.scrollTop = keep;
  }
  function letterColor(letter) { return (letter.charCodeAt(letter.length - 1) - 65 + (letter.length > 1 ? 3 : 0)) % LET_COLORS; }

  // ---- rendering: rhymes ------------------------------------------------------------------------
  function runRhymes() {
    var D = activeDict();
    if (!D || !P.query) { P.rhymes = null; return; }
    if (P.rhymes && P.rhymes.q === P.query && P.rhymes.rare === prefs.rare && P.rhymes.D === D) return;
    var r = Model.findRhymes(D, P.query, { rare: prefs.rare });
    r.q = P.query; r.rare = prefs.rare; r.D = D;
    P.rhymes = r;
    P.more = {};
  }
  function renderRhymes() {
    var host = P.rhymesBody, D = activeDict();
    if (P.input && pdoc().activeElement !== P.input && P.input.value !== (P.query || '')) P.input.value = P.query || '';
    if (!D) { host.innerHTML = loadingHtml(); return; }
    if (!P.query) {
      host.innerHTML = '<div class="rym-empty"><div class="rym-empty-t">Find a rhyme</div>' +
        '<div class="rym-empty-s">Type a word above, put the cursor on a word in your note, or tap a word in the Meter view.</div></div>';
      return;
    }
    runRhymes();
    var r = P.rhymes, info = r.info, html = '';
    // the word
    var e = info.prons[0], n = e ? Model.syllables(e) : 0;
    var marks = e ? Model.weightsOf(e, info.key).map(function (w) { return markHtml(markFor(w, w === 'S' || w === 's')); }).join(' ') : '';
    html += '<div class="rym-card"><div class="rym-card-w"><span class="rym-word">' + esc(r.query) + '</span>' +
      (info.src === 'guess' ? '<span class="rym-badge g" title="Not in the dictionary: the sound is guessed from the spelling">guess</span>' : '') +
      (info.src === 'derived' ? '<span class="rym-badge d" title="' + esc(srcNote(info)) + '">built</span>' : '') +
      '<span class="rym-sp"></span><button type="button" class="rym-ibtn" data-act="define" title="Look it up in the Dictionary" aria-label="Define">📖</button></div>' +
      '<div class="rym-card-p">' + (e ? '<span class="rym-marks" aria-hidden="true">' + marks + '</span><span class="rym-mono" title="ARPAbet; 1 = main stress, 2 = secondary">' + esc(Model.arpa(e)) + '</span>' +
        '<span class="rym-num">' + plural(n, 'syllable') + '</span>' : '<span>No sound for this word</span>') +
      (info.prons.length > 1 ? '<span class="rym-faint" title="' + esc(info.prons.slice(1).map(Model.arpa).join(' · ')) + '">+' + (info.prons.length - 1) + ' more</span>' : '') + '</div></div>';
    // kinds
    var kind = prefs.kind;
    if (!r[kind].length) { var firstNon = KINDS.filter(function (k) { return r[k.id].length; })[0]; if (firstNon) kind = firstNon.id; }
    P.kindShown = kind;
    html += '<div class="rym-kinds" role="tablist" aria-label="Kind of rhyme">' + KINDS.map(function (k) {
      var c = r[k.id].total || 0;
      return '<button type="button" role="tab" class="rym-kind' + (k.id === kind ? ' on' : '') + (c ? '' : ' none') + '" data-kind="' + k.id + '" aria-selected="' + (k.id === kind) + '" title="' + esc(k.help) + '">' +
        esc(k.label) + '<span>' + (c > 999 ? Math.floor(c / 1000) + 'k' : c) + '</span></button>';
    }).join('') + '</div>';
    var kd = KINDS.filter(function (k) { return k.id === kind; })[0];
    html += '<div class="rym-help">' + esc(kd.help) + (prefs.rare ? ' Names and rare words included.' : '') + '</div>';
    var list = r[kind];
    if (!list.length) {
      html += '<div class="rym-none">No ' + esc(kd.label.toLowerCase()) + ' rhymes found' + (info.src === 'guess' ? ' for this guessed sound' : '') + '.</div>';
    } else {
      Model.groupBySyllables(list).forEach(function (g) {
        var key = kind + g.syl, all = P.more[key], items = all ? g.items : g.items.slice(0, CHIP_PAGE);
        html += '<div class="rym-g"><div class="rym-gh"><span>' + g.syl + (g.plus ? '+' : '') + ' syllable' + (g.syl === 1 && !g.plus ? '' : 's') + '</span><span class="rym-gn">' + g.items.length + '</span></div><div class="rym-chips">' +
          items.map(function (it) {
            var tier = it.cls <= 9 ? 'c0' : it.cls <= 13 ? 'c1' : it.cls <= 18 ? 'c2' : 'c3';
            return '<button type="button" class="rym-chip ' + tier + '" data-w="' + esc(it.w) + '">' + esc(curly(it.w)) + '</button>';
          }).join('') + '</div>' +
          (!all && g.items.length > CHIP_PAGE ? '<button type="button" class="rym-more" data-more="' + esc(key) + '">Show all ' + g.items.length + '</button>' : '') + '</div>';
      });
      if (list.total > list.length) html += '<div class="rym-none">Showing the ' + list.length + ' most common of ' + list.total + '.</div>';
    }
    host.innerHTML = html;
  }

  // ---- views ----------------------------------------------------------------------------------
  function render() {
    if (!P) return;
    closeMenu();
    P.el.querySelectorAll('.rym-tab').forEach(function (b) {
      var on = b.getAttribute('data-tab') === prefs.tab;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    P.meterEl.hidden = prefs.tab !== 'meter';
    P.rhymesEl.hidden = prefs.tab !== 'rhymes';
    if (prefs.tab === 'meter') renderMeter(); else renderRhymes();
    P.dirty = false;
  }
  function setTab(t) {
    if (!P || (t !== 'meter' && t !== 'rhymes')) return;
    if (prefs.tab !== t) { prefs.tab = t; savePrefs(); P.main.scrollTop = 0; }
    if (t === 'rhymes' && !P.query) followCursor(true);
    render();
  }
  function setQuery(word, target) {
    var w = String(word || '').trim().replace(/^['’]+|['’]+$/g, '');
    if (!w) return;
    P.query = w;
    P.target = target || null;
    P.rhymes = null;
    P.main.scrollTop = 0;
  }
  // Rhymes follow the word at the cursor (not while typing in the search box).
  function followCursor(force) {
    if (!P) return false;
    if (P.skipFollow) { P.skipFollow = false; if (!force) return false; }
    if (!force && P.input && pdoc().activeElement === P.input) return false;
    var cw = cursorWord();
    if (!cw) return false;
    if (!force && P.query && cw.text.toLowerCase() === P.query.toLowerCase()) { P.target = cw; return false; }
    setQuery(cw.text, cw);
    return true;
  }

  // ---- menu for a rhyme chip ------------------------------------------------------------------
  function openMenu(btn) {
    closeMenu();
    var w = btn.getAttribute('data-w');
    var tg = P.target, canReplace = !!(tg || cursorWord());
    var srcWord = tg ? tg.text : (cursorWord() || {}).text;
    var m = pdoc().createElement('div');
    m.className = 'rym-menu';
    m.setAttribute('role', 'menu');
    m.innerHTML = '<div class="rym-menu-h">' + esc(curly(w)) + '</div>' +
      (canReplace ? '<button type="button" role="menuitem" class="rym-mi primary" data-mi="replace">Replace “' + esc(curly(srcWord || '')) + '”</button>' : '') +
      '<button type="button" role="menuitem" class="rym-mi" data-mi="insert">Insert at cursor</button>' +
      '<button type="button" role="menuitem" class="rym-mi" data-mi="copy">Copy</button>' +
      '<button type="button" role="menuitem" class="rym-mi" data-mi="rhymes">Rhymes for “' + esc(curly(w)) + '”</button>' +
      '<button type="button" role="menuitem" class="rym-mi" data-mi="define">Look up in Dictionary</button>';
    m.__word = w;
    P.wrap.appendChild(m);
    // place it under the chip, inside the panel
    var wr = P.wrap.getBoundingClientRect(), br = btn.getBoundingClientRect();
    var mw = m.offsetWidth, mh = m.offsetHeight;
    var left = Math.max(6, Math.min(wr.width - mw - 6, br.left - wr.left));
    var top = br.bottom - wr.top + 4;
    if (top + mh > wr.height - 6) top = Math.max(6, br.top - wr.top - mh - 4);
    m.style.left = left + 'px';
    m.style.top = top + 'px';
    P.menu = m;
    P.lastChip = btn;
    btn.classList.add('open');
    P.menuBtn = btn;
    var first = m.querySelector('.rym-mi');
    if (first && !coarse()) first.focus();
  }
  function closeMenu() {
    if (!P || !P.menu) return false;
    P.menu.remove();
    P.menu = null;
    if (P.menuBtn) { P.menuBtn.classList.remove('open'); P.menuBtn = null; }
    return true;
  }
  function menuAction(act, w) {
    var btn = P.menuBtn;
    closeMenu();
    if (act === 'replace') replaceWith(w);
    else if (act === 'insert') insertWord(w);
    else if (act === 'copy') copyText(w);
    else if (act === 'define') define(w);
    else if (act === 'rhymes') { setQuery(w, null); render(); }
    if (btn && btn.isConnected && act !== 'rhymes') try { btn.focus(); } catch (e) {}
  }

  // ---- options sheet ---------------------------------------------------------------------------
  function seg(name, opts, val) {   // opts: [value, label, label html?]
    return '<div class="rym-segs" role="radiogroup" data-pref="' + name + '">' + opts.map(function (o) {
      return '<button type="button" role="radio" aria-checked="' + (o[0] === val) + '" class="' + (o[0] === val ? 'on' : '') + '" data-v="' + o[0] + '" aria-label="' + esc(o[1]) + '">' + (o[2] || esc(o[1])) + '</button>';
    }).join('') + '</div>';
  }
  function openSheet() {
    closeMenu();
    if (P.sheet) { closeSheet(); return; }
    var sh = pdoc().createElement('div');
    sh.className = 'rym-sheet';
    sh.innerHTML = '<div class="rym-sheet-h"><span>Display</span><button type="button" class="rym-ibtn" data-act="sheet-x" aria-label="Close">✕</button></div>' +
      '<div class="rym-sheet-b">' +
      '<div class="rym-field"><div class="rym-lbl">Stress marks</div>' + seg('marks', Object.keys(MARKS).map(function (k) { return [k, MARKS[k][0] + ' ' + MARKS[k][1], markHtml(MARKS[k][0]) + ' ' + markHtml(MARKS[k][1])]; }), prefs.marks) + '</div>' +
      '<div class="rym-field"><div class="rym-lbl">Marks show</div>' + seg('show', [['meter', 'The meter'], ['natural', 'Word stress']], prefs.show) +
        '<div class="rym-hint">The meter: beats and offbeats of the best-fitting meter, with stresses that go against it in amber. Word stress: each word’s own stresses from the dictionary.</div></div>' +
      '<label class="rym-check"><input type="checkbox" data-pref="feet"' + (prefs.feet ? ' checked' : '') + '><span>Show foot divisions</span></label>' +
      '<label class="rym-check"><input type="checkbox" data-pref="rare"' + (prefs.rare ? ' checked' : '') + '><span>Include names and rare words in rhymes</span></label>' +
      '<div class="rym-about">Pronunciations from the CMU Pronouncing Dictionary (Carnegie Mellon University, BSD license). Word list and frequencies from SCOWL (Kevin Atkinson) and the Google Books Ngram Corpus (CC BY 3.0). Words the dictionary lacks are built from known parts or guessed from their spelling, and marked.</div>' +
      '</div>';
    P.wrap.appendChild(sh);
    P.sheet = sh;
    setTimeout(function () { sh.classList.add('in'); }, 16);
    var f = sh.querySelector('.rym-segs button.on');
    if (f && !coarse()) f.focus();
  }
  function closeSheet() {
    if (!P || !P.sheet) return false;
    P.sheet.remove();
    P.sheet = null;
    var b = P.el.querySelector('[data-act="opts"]');
    if (b) try { b.focus(); } catch (e) {}
    return true;
  }

  // ---- events -------------------------------------------------------------------------------------
  function onClick(e) {
    if (!P) return;
    var t = e.target;
    if (!t.closest) return;
    var mi = t.closest('.rym-mi');
    if (mi && P.menu) { menuAction(mi.getAttribute('data-mi'), P.menu.__word); return; }
    if (P.menu && !t.closest('.rym-menu')) { var wasBtn = t.closest('.rym-chip') === P.menuBtn; closeMenu(); if (wasBtn) return; }
    var tab = t.closest('.rym-tab');
    if (tab) { setTab(tab.getAttribute('data-tab')); return; }
    var segb = t.closest('.rym-segs button');
    if (segb) {
      var name = segb.parentNode.getAttribute('data-pref'), v = segb.getAttribute('data-v');
      prefs[name] = v; savePrefs();
      segb.parentNode.querySelectorAll('button').forEach(function (b) { var on = b === segb; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
      if (prefs.tab === 'meter') renderMeter(); else renderRhymes();
      return;
    }
    var act = t.closest('[data-act]');
    if (act) {
      var a = act.getAttribute('data-act');
      if (a === 'opts') openSheet();
      else if (a === 'sheet-x') closeSheet();
      else if (a === 'retry') { dictErr = null; render(); start(); }
      else if (a === 'fallback') { P.fallback = true; dictErr = null; render(); }
      else if (a === 'cursor') { if (followCursor(true)) render(); else if (!cursorWord()) toast('Put the cursor on a word in your note'); else render(); }
      else if (a === 'define') { if (P.query) define(P.query); }
      return;
    }
    var w = t.closest('.rym-w');
    if (w) { wordClicked(w); return; }
    var kd = t.closest('.rym-kind');
    if (kd) { prefs.kind = kd.getAttribute('data-kind'); savePrefs(); renderRhymes(); return; }
    var chip = t.closest('.rym-chip');
    if (chip) { openMenu(chip); return; }
    var more = t.closest('.rym-more');
    if (more) { P.more[more.getAttribute('data-more')] = true; renderRhymes(); return; }
  }
  function wordClicked(el) {
    var ri = +el.getAttribute('data-r'), ti = +el.getAttribute('data-t');
    var row = P.scan && P.scan.rows[ri], tok = row && row.toks[ti], ln = P.stanza && P.stanza.lines[ri];
    if (!tok || !ln) return;
    if (/^[0-9]+$/.test(tok.text)) { toast('Numbers have no rhymes here — spell it out'); return; }
    setQuery(tok.text, { from: ln.from + tok.start, to: ln.from + tok.start + tok.text.length, text: tok.text });
    P.skipFollow = false;
    setTab('rhymes');
  }
  function onChange(e) {
    var t = e.target;
    if (t && t.getAttribute && t.getAttribute('data-pref') && t.type === 'checkbox') {
      prefs[t.getAttribute('data-pref')] = !!t.checked;
      savePrefs();
      if (prefs.tab === 'meter') renderMeter(); else { P.rhymes = null; renderRhymes(); }
    }
  }
  function onKey(e) {
    if (!P || isMin()) return;
    var t = e.target, k = e.key;
    if (k === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (closeMenu()) { if (P.lastChip && P.lastChip.isConnected) try { P.lastChip.focus(); } catch (x) {} return; }
      if (closeSheet()) return;
      if (t === P.input && P.input.value) { P.input.blur(); return; }
      close();
      return;
    }
    if (t === P.input) {
      e.stopPropagation();
      if (k === 'Enter' && !e.isComposing) {
        e.preventDefault();
        var v = P.input.value.trim();
        if (v) { setQuery(v.split(/\s+/).pop(), null); renderRhymes(); }
      }
      return;
    }
    if (t.classList && t.classList.contains('rym-w') && (k === 'Enter' || k === ' ')) { e.preventDefault(); wordClicked(t); return; }
    if (P.menu && (k === 'ArrowDown' || k === 'ArrowUp')) {
      var items = [].slice.call(P.menu.querySelectorAll('.rym-mi')), i = items.indexOf(pdoc().activeElement);
      e.preventDefault();
      var n = items.length; if (!n) return;
      items[(i + (k === 'ArrowDown' ? 1 : -1) + n) % n].focus();
      return;
    }
    if (t.classList && t.classList.contains('rym-chip')) P.lastChip = t;
    if (!e.ctrlKey && !e.metaKey) e.stopPropagation();
  }
  function onInput(e) {
    if (e.target !== P.input) return;
    clearTimeout(P.typeT);
    var v = P.input.value.trim();
    if (!v) return;
    P.typeT = setTimeout(function () {
      if (!P || P.input.value.trim() !== v) return;
      setQuery(v.split(/\s+/).pop(), null);
      renderRhymes();
    }, 350);
  }

  // ---- live updates -------------------------------------------------------------------------------
  function onEditor(u) {
    if (!P) return;
    if (!u || u.docChanged || u.selectionSet) schedule(u && u.docChanged ? 260 : 160);
  }
  function schedule(ms) {
    if (!P) return;
    clearTimeout(P.updT);
    P.updT = setTimeout(update, ms);
  }
  function update() {
    if (!P) return;
    P.updT = 0;
    if (isMin() || document.hidden) { P.dirty = true; return; }
    if (prefs.tab === 'meter') {
      if (P.menu || P.sheet) { P.dirty = true; return; }
      var key = P.scanKey;
      var stz = getStanza();
      if (!stz || stz.key !== key || !P.scan) renderMeter();
    } else {
      if (P.menu) { P.skipFollow = false; return; }
      if (followCursor(false)) renderRhymes();
    }
  }
  function onRoom() { if (P) { P.scanKey = ''; P.target = null; schedule(50); } }
  function onVis() { if (P && !document.hidden && P.dirty) schedule(50); }
  function onRestore() { if (P) { P.scanKey = ''; schedule(30); } }

  // ---- open / close ----------------------------------------------------------------------------------
  function start() {
    loadDict().then(function () { if (P) { P.scanKey = ''; render(); } }, function () { if (P) render(); });
  }
  function cleanup() {
    if (!P) return;
    clearTimeout(P.updT); clearTimeout(P.typeT); clearInterval(P.defT); clearInterval(P.pollT);
    if (Cade.offEditorUpdate) try { Cade.offEditorUpdate(onEditor); } catch (e) {}
    document.removeEventListener('cade-room-switched', onRoom);
    document.removeEventListener('visibilitychange', onVis);
    P = null;
  }
  function close() {
    var el = document.getElementById(PANEL_ID);
    if (el) el.remove();
    cleanup();
  }
  function open() {
    Cade.closeAllMenus();
    if (document.getElementById(PANEL_ID)) { close(); return; }
    loadPrefs();
    var el = Cade.mkPanel(PANEL_ID, TITLE,
      '<div class="rym-wrap">' +
        '<div class="rym-top">' +
          '<div class="rym-tabs" role="tablist" aria-label="View">' +
            '<button type="button" role="tab" class="rym-tab" data-tab="meter">Meter</button>' +
            '<button type="button" role="tab" class="rym-tab" data-tab="rhymes">Rhymes</button>' +
          '</div>' +
          '<span class="rym-sp"></span>' +
          '<button type="button" class="rym-ibtn" data-act="opts" title="Display options" aria-label="Display options">⚙</button>' +
        '</div>' +
        '<div class="rym-main">' +
          '<div class="rym-view rym-meter"></div>' +
          '<div class="rym-view rym-rhymes" hidden>' +
            '<div class="rym-search"><input class="rym-q" type="search" placeholder="Type a word" spellcheck="false" autocomplete="off" autocapitalize="off" enterkeyhint="search" aria-label="Word to rhyme">' +
              '<button type="button" class="rym-ibtn" data-act="cursor" title="Use the word at the cursor" aria-label="Use the word at the cursor">' +
              '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">' +
              '<path d="M9 4h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H9M17 4h-2a2 2 0 0 0-2 2M17 20h-2a2 2 0 0 1-2-2M10 12h6"/></svg></button></div>' +
            '<div class="rym-rbody"></div>' +
          '</div>' +
        '</div>' +
      '</div>');
    P = {
      el: el, wrap: el.querySelector('.rym-wrap'), main: el.querySelector('.rym-main'), meterEl: el.querySelector('.rym-meter'),
      rhymesEl: el.querySelector('.rym-rhymes'), rhymesBody: el.querySelector('.rym-rbody'), input: el.querySelector('.rym-q'),
      query: '', target: null, rhymes: null, more: {}, scan: null, scanKey: '', stanza: null, menu: null, sheet: null,
      updT: 0, typeT: 0, defT: 0, pollT: 0, dirty: false, skipFollow: false, fallback: false,
    };
    // a selected single word opens on its rhymes
    var cw = cursorWord(), v = ed();
    if (cw && v && !v.state.selection.main.empty) { prefs.tab = 'rhymes'; setQuery(cw.text, cw); }
    else if (cw) { P.query = cw.text; P.target = cw; }
    el._onClose = cleanup;
    el.addEventListener('click', onClick);
    el.addEventListener('change', onChange);
    el.addEventListener('keydown', onKey);
    el.addEventListener('input', onInput);
    el.addEventListener('cade-panel-restore', onRestore);
    P.main.addEventListener('scroll', function () { if (P && P.menu) closeMenu(); }, { passive: true });
    if (Cade.onEditorUpdate) Cade.onEditorUpdate(onEditor);
    else P.pollT = setInterval(function () { onEditor(null); }, 1500);
    document.addEventListener('cade-room-switched', onRoom);
    document.addEventListener('visibilitychange', onVis);
    render();
    start();
  }

  Cade.registerWidget({
    name: 'Rhyme & Meter',
    description: 'Scan a stanza’s meter and rhyme scheme as you write; find perfect, near and multi-syllable rhymes offline',
    icon: '🪶',
    tags: 'rhyme,rhymes,rhyming,meter,metre,scansion,syllables,stress,poem,poetry,poet,lyrics,lyricist,songwriting,iambic,pentameter,sonnet,haiku,verse,slant rhyme,assonance',
    open: open,
    close: close,
  });
})();
