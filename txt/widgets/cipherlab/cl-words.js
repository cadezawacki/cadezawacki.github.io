/* Cipher Lab — wordplay and look-alike scripts: Pig Latin, leetspeak,
 * reversals, keyboard tricks (Dvorak, key shift), Zalgo, emoji letters, Kenny
 * code, Al Bhed, Futurama's Alienese AL2, a parseltongue hiss, block-letter
 * banners, and text written in real Unicode scripts: Standard Galactic
 * Alphabet look-alikes, Wingdings equivalents, Elder Futhark runes, Egyptian
 * uniliteral hieroglyphs and Linear B syllabograms. Every output is plain text. */
(function (CL) {
  'use strict';
  var U = CL.util;

  function str(t) { return t == null ? '' : String(t); }
  function isUp(c) { return c !== c.toLowerCase() && c === c.toUpperCase(); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function cps(t) { return Array.from(t); }
  function idx(c) { return c.toUpperCase().charCodeAt(0) - 65; }
  function letterAt(i, upper) { var c = String.fromCharCode(65 + i); return upper ? c : c.toLowerCase(); }
  var hasNorm = typeof ''.normalize === 'function';

  // Latin letters lose their accents (é → e, Ü → U); everything else stays.
  function fold(t) {
    return str(t).replace(/[À-ɏḀ-ỿ]/g, function (c) {
      var d = hasNorm ? c.normalize('NFD') : c;
      return /^[A-Za-z][̀-ͯ]+$/.test(d) ? d.charAt(0) : c;
    }).replace(/([A-Za-z])[̀-ͯ]+/g, '$1');
  }
  // Lower-case only A–Z (toLowerCase on other scripts can change length).
  function lowAZ(t) { return t.replace(/[A-Z]/g, function (c) { return c.toLowerCase(); }); }
  function isVS(cp) { return cp === 0xFE0E || cp === 0xFE0F; }

  // User-perceived characters, so emoji, flags and accents survive reversal.
  var SEG = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
  var MARK = /\p{M}/u;
  function graphemes(s) {
    if (SEG) return Array.from(SEG.segment(s), function (x) { return x.segment; });
    var a = cps(s), out = [], i = 0;
    function ri(c) { return c >= 0x1F1E6 && c <= 0x1F1FF; }
    while (i < a.length) {
      var g = a[i++], c0 = g.codePointAt(0);
      if (c0 === 13 && a[i] === '\n') { out.push(g + a[i++]); continue; }
      if (ri(c0) && i < a.length && ri(a[i].codePointAt(0))) g += a[i++];
      while (i < a.length) {
        var c = a[i].codePointAt(0);
        if (MARK.test(a[i]) || isVS(c) || (c >= 0xFE00 && c <= 0xFE0D) || (c >= 0x1F3FB && c <= 0x1F3FF) || (c >= 0xE0020 && c <= 0xE007F)) { g += a[i++]; continue; }
        if (c === 0x200D) { g += a[i++]; if (i < a.length) g += a[i++]; continue; }
        break;
      }
      out.push(g);
    }
    return out;
  }
  function reverseText(t) { return graphemes(t).reverse().join(''); }

  // ================================================================ wordplay

  // ---- Pig Latin (adapted from scripts/pack-fun/pack-fun.js) ---------------
  var PIG_WORD = /[A-Za-z]+(?:['’][A-Za-z]+)*/g;
  function pigWord(w) {
    var lo = w.toLowerCase(), i = 0;
    // Leading consonant cluster: "qu" sticks together, "y" counts as a vowel
    // once it isn't the first letter ("rhythm" → "ythmrhay").
    while (i < lo.length) {
      var c = lo.charAt(i);
      if ('aeiou'.indexOf(c) >= 0) { if (c === 'u' && i > 0 && lo.charAt(i - 1) === 'q') { i++; continue; } break; }
      if ((c === 'y' && i > 0) || c === "'" || c === '’') break;
      i++;
    }
    var out = i === 0 ? lo + 'way' : lo.slice(i) + lo.slice(0, i) + 'ay';
    return pigCase(w, out);
  }
  function pigCase(w, out) {
    if (w.length > 1 && w === w.toUpperCase() && /[A-Z].*[A-Z]/.test(w)) return out.toUpperCase();
    if (isUp(w.charAt(0))) return cap(out);
    return out;
  }
  // Onsets English words start with, so "ingstray" splits as ing|str.
  var ONSETS = {};
  ('bl br ch chr cl cr dr dw fl fr gh gl gn gr kl kn kr ph phr pl pr ps qu rh sc sch scr sh shr sk sl sm sn sp sph spl spr squ st str sw th thr tr tw wh wr').split(' ').forEach(function (o) { ONSETS[o] = 1; });
  // "orldway" could be "world" or a vowel word + "way"; these w-words win.
  var W_WORDS = {};
  ('was we were with will would world word words work works worked way ways well want wanted water wait walk war wash watch wave weak weather web wed week weeks weird welcome west wet wide wife wild wind window wine wing winter wise wish wolf woman women wonder wood woods wool worm worry worse worst worth wound wow').split(' ').forEach(function (o) { W_WORDS[o] = 1; });
  function isCons(c) { return /[b-df-hj-np-tv-z]/.test(c); }
  function unpigWord(w) {
    var lo = w.toLowerCase(), base = null;
    if (/[aeiou].*way$/.test(lo) && /^[aeiou]/.test(lo) && lo.length > 3) {
      var vow = lo.slice(0, -3);
      base = W_WORDS['w' + vow] ? 'w' + vow : vow;
    } else if (/ay$/.test(lo) && lo.length > 2) {
      var body = lo.slice(0, -2), j = body.length;
      while (j > 0 && (isCons(body.charAt(j - 1)) || (body.charAt(j - 1) === 'u' && body.charAt(j - 2) === 'q'))) j -= body.charAt(j - 1) === 'u' ? 2 : 1;
      var k = body.length - j;
      // Longest trailing consonant run that is a real onset (or one letter).
      var take = Math.min(k, 1);
      for (var n = Math.min(k, 3); n > 1; n--) if (ONSETS[body.slice(body.length - n)]) { take = n; break; }
      if (take === 0) return w;
      base = body.slice(body.length - take) + body.slice(0, body.length - take);
    }
    return base == null ? w : pigCase(w, base);
  }

  CL.add({
    id: 'pig-latin', name: 'Pig Latin', cat: 'wordplay',
    blurb: 'The playground language game: move the opening consonants to the end and add “ay”.',
    how: 'Each word’s leading consonants move to the end followed by “ay” (hello → ellohay, string → ingstray); words that start with a vowel just add “way” (apple → appleway). Case and punctuation stay put.',
    tags: 'pig latin,igpay atinlay,language game,kids,secret language,ay',
    encode: function (t) { return str(t).replace(PIG_WORD, pigWord); },
    decode: function (t) { return str(t).replace(PIG_WORD, unpigWord); },
    fuzzy: 'Where the moved letters began is a guess (“orldway” could be world or orld + way)'
  });

  // ---- Leetspeak (medium: digits only, so it stays readable) ---------------
  var LEET = { a: '4', b: '8', e: '3', g: '6', i: '1', o: '0', s: '5', t: '7', z: '2' };
  var UNLEET = { '4': 'a', '@': 'a', '8': 'b', '3': 'e', '6': 'g', '9': 'g', '1': 'i', '!': 'i', '|': 'l', '0': 'o', '5': 's', '$': 's', '7': 't', '+': 't', '2': 'z' };
  function unleetTok(tok) {
    if (!/[A-Za-z]/.test(tok)) {
      if (!/[0-9@$!|+]/.test(tok)) return tok;
      // Plain numbers (2000, 3.14, 10:30, 50%) stay numbers.
      if (/^[(["'“‘]*[0-9]+([.,:\/-][0-9]+)*[)\]"'”’.,;:!?%]*$/.test(tok)) return tok;
    }
    var m = /^([(["'“‘]*)(.*?)([.,;:!?"'”’)\]]*)$/.exec(tok), body = m[2];
    if (!body) return tok;
    var L = body.match(/[A-Za-z]/g) || [];
    var upper = L.length > 0 && L.every(isUp) && (L.length > 1 || !/^[A-Za-z]/.test(body));
    return m[1] + body.replace(/[0-9@$!|+]/g, function (c) {
      var v = UNLEET[c];
      return v ? (upper ? v.toUpperCase() : v) : c;
    }) + m[3];
  }
  CL.add({
    id: 'leetspeak', name: 'Leetspeak', cat: 'wordplay',
    blurb: 'Hacker-style 1337 5p34k: look-alike digits stand in for letters, still easy to read.',
    how: 'A medium level that only swaps in digits: a→4, b→8, e→3, g→6, i→1, o→0, s→5, t→7, z→2 (“leet speak” → “l337 5p34k”). Decode turns the digits back into letters but leaves plain numbers alone.',
    tags: 'leet,1337,l33t,elite,hacker,gamer,numbers',
    encode: function (t) { return str(t).replace(/[abegiostz]/gi, function (c) { return LEET[c.toLowerCase()]; }); },
    decode: function (t) { return str(t).replace(/\S+/g, unleetTok); },
    fuzzy: 'Digits that were real numbers inside words, and capital letters, are guessed back'
  });

  // ---- Reverse text / reverse each word ------------------------------------
  CL.add({
    id: 'reverse', name: 'Reverse text', cat: 'wordplay',
    blurb: 'The whole message written backward, last character first.',
    how: 'The text is read from the end to the start: “Hello World” → “dlroW olleH”. It works on whole characters, so emoji, flags and accented letters stay intact; reversing again restores it.',
    tags: 'reverse,backward,backwards,mirror,flip,esrever',
    encode: function (t) { return reverseText(str(t)); },
    decode: function (t) { return reverseText(str(t)); },
    // Identity except for a combining mark with no letter before it.
    norm: function (t) { return reverseText(reverseText(str(t))); }
  });

  var WORD_RE = /[\p{L}\p{N}\p{M}]+(?:['’][\p{L}\p{N}\p{M}]+)*/gu;
  function reverseWords(t) { return t.replace(WORD_RE, reverseText); }
  CL.add({
    id: 'reverse-words', name: 'Reverse each word', cat: 'wordplay',
    blurb: 'Every word spelled backward in place; word order and punctuation stay where they were.',
    how: 'Only the letters inside each word are reversed: “Hello, World!” → “olleH, dlroW!”. Spaces, punctuation and word order are untouched, so applying it again gives the original.',
    tags: 'reverse words,backward,word reversal,mirror,spelled backwards',
    encode: function (t) { return reverseWords(str(t)); },
    decode: function (t) { return reverseWords(str(t)); },
    norm: function (t) { return reverseWords(reverseWords(str(t))); }
  });

  // ---- Keyboard layouts ----------------------------------------------------
  // US layouts, row by row, unshifted then shifted (same lengths in both).
  var QWERTY = ['`1234567890-=', 'qwertyuiop[]\\', "asdfghjkl;'", 'zxcvbnm,./',
    '~!@#$%^&*()_+', 'QWERTYUIOP{}|', 'ASDFGHJKL:"', 'ZXCVBNM<>?'];
  var DVORAK = ['`1234567890[]', "',.pyfgcrl/=\\", 'aoeuidhtns-', ';qjkxbmwvz',
    '~!@#$%^&*(){}', '"<>PYFGCRL?+|', 'AOEUIDHTNS_', ':QJKXBMWVZ'];
  function keyMap(from, to) {
    var m = {};
    for (var r = 0; r < from.length; r++) for (var i = 0; i < from[r].length; i++) m[from[r][i]] = to[r][i];
    return m;
  }
  function mapChars(t, m) {
    var out = '';
    for (var i = 0; i < t.length; i++) { var c = t[i]; out += m[c] != null ? m[c] : c; }
    return out;
  }
  var Q2D = keyMap(QWERTY, DVORAK), D2Q = keyMap(DVORAK, QWERTY);
  CL.add({
    id: 'dvorak', name: 'Dvorak ⇄ QWERTY', cat: 'wordplay',
    blurb: 'What comes out if you type by the QWERTY key labels on a computer set to the Dvorak layout.',
    how: 'Each character is found on a US QWERTY keyboard and replaced by the character the US Dvorak layout puts on that same key, so typing “hello” gives “d.nnr”. Decode goes from Dvorak back to the QWERTY labels.',
    tags: 'dvorak,qwerty,keyboard layout,wrong layout,typing,keys',
    encode: function (t) { return mapChars(str(t), Q2D); },
    decode: function (t) { return mapChars(str(t), D2Q); }
  });

  function rowShift(d) {
    var m = {};
    QWERTY.forEach(function (row) {
      for (var i = 0; i < row.length; i++) m[row[i]] = row[(i + d + row.length) % row.length];
    });
    return m;
  }
  var KB_R = rowShift(1), KB_L = rowShift(-1);
  CL.add({
    id: 'keyboard-shift', name: 'Keyboard shift', cat: 'wordplay',
    blurb: 'Every key replaced by its right-hand neighbor on a US QWERTY keyboard, like typing with hands off by one.',
    how: 'Each character moves one key to the right in its keyboard row (q→w, a→s, m→,), wrapping from the end of a row back to its start (p→[, \\→q); Shift is kept, so H→J. Decode moves one key left.',
    tags: 'keyboard shift,qwerty,off by one,typing,keys,neighbor',
    encode: function (t) { return mapChars(str(t), KB_R); },
    decode: function (t) { return mapChars(str(t), KB_L); }
  });

  // ---- Zalgo ---------------------------------------------------------------
  function range(a, b) { var o = []; for (var c = a; c <= b; c++) o.push(String.fromCharCode(c)); return o; }
  // Combining marks from U+0300–U+036F, split by where they sit. Marks with a
  // canonical decomposition (U+0340, 0341, 0343, 0344) are left out so the
  // output is stable under normalization.
  var Z_UP = [].concat(range(0x300, 0x314), range(0x33D, 0x33F), ['͆'], range(0x34A, 0x34C), range(0x350, 0x352), ['͗', '͛'], range(0x363, 0x36F));
  var Z_DOWN = [].concat(range(0x316, 0x319), range(0x31C, 0x333), range(0x339, 0x33C), range(0x347, 0x349), range(0x34D, 0x34E), range(0x353, 0x356), range(0x359, 0x35A));
  var Z_MID = range(0x334, 0x338);
  var Z_STRIP = /[̀-ͯ҃-҉]/g;
  var Z_BASE = /[\p{L}\p{N}!-\/:-@\[-`{-~]/u;
  function zalgo(t) {
    var a = cps(t), out = '', prev = 0;
    for (var i = 0; i < a.length; i++) {
      var ch = a[i], cp = ch.codePointAt(0);
      out += ch;
      if (Z_BASE.test(ch)) {
        // Seeded from the character, its position and the one before it, so
        // the output is repeatable and typing more never reshuffles the start.
        var s = (Math.imul(i + 1, 0x9E3779B1) ^ Math.imul(cp, 0x85EBCA77) ^ Math.imul(prev + 7, 0xC2B2AE3D)) >>> 0 || 1;
        var next = function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s; };
        next();
        var up = 1 + next() % 3, down = 1 + next() % 3, mid = next() % 6 === 0 ? 1 : 0, k;
        for (k = 0; k < up; k++) out += Z_UP[next() % Z_UP.length];
        for (k = 0; k < mid; k++) out += Z_MID[next() % Z_MID.length];
        for (k = 0; k < down; k++) out += Z_DOWN[next() % Z_DOWN.length];
      }
      prev = cp;
    }
    return out;
  }
  function unzalgo(t) { return str(t).replace(Z_STRIP, ''); }
  CL.add({
    id: 'zalgo', name: 'Zalgo text', cat: 'wordplay',
    blurb: 'Glitchy “cursed” text: letters buried under stacks of combining accent marks.',
    how: 'Each letter, digit and symbol gets one to three combining marks above, one to three below and sometimes a strike-through, picked by a generator seeded from the text, so the same text always looks the same. Decode strips the marks.',
    tags: 'zalgo,cursed,glitch,creepy,combining marks,diacritics,he comes',
    encode: function (t) { return zalgo(str(t)); },
    decode: unzalgo,
    norm: unzalgo,
    lossy: 'Accent marks typed as separate combining characters are stripped too'
  });

  // ---- Emoji letters -------------------------------------------------------
  // One single-code-point emoji with default emoji presentation per letter and
  // digit (no variation selectors or ZWJ sequences); digits are clock faces.
  var EMOJI = {
    a: 0x1F34E, b: 0x1F34C, c: 0x1F431, d: 0x1F436, e: 0x1F95A, f: 0x1F438, g: 0x1F347,
    h: 0x1F3E0, i: 0x1F366, j: 0x1F0CF, k: 0x1F511, l: 0x1F34B, m: 0x1F319, n: 0x1F443,
    o: 0x1F419, p: 0x1F355, q: 0x1F451, r: 0x1F308, s: 0x1F40D, t: 0x1F333, u: 0x1F984,
    v: 0x1F3BB, w: 0x1F40B, x: 0x274C, y: 0x1F9F6, z: 0x1F993,
    '0': 0x1F55B, '1': 0x1F550, '2': 0x1F551, '3': 0x1F552, '4': 0x1F553,
    '5': 0x1F554, '6': 0x1F555, '7': 0x1F556, '8': 0x1F557, '9': 0x1F558
  };
  var EM = {}, UNEM = {};
  Object.keys(EMOJI).forEach(function (k) { var e = String.fromCodePoint(EMOJI[k]); EM[k] = e; UNEM[e] = k; });
  // Letters/digits and any of our emoji already in the text read back the same,
  // and a variation selector right after one is dropped (pasted emoji gain them).
  function emojiBack(t, fromLatin) {
    var a = cps(t), out = '';
    for (var i = 0; i < a.length; i++) {
      var c = a[i], v = UNEM[c];
      if (v == null && fromLatin && /[a-z0-9]/i.test(c)) v = c.toLowerCase();
      if (v == null) { out += c; continue; }
      out += v;
      while (i + 1 < a.length && isVS(a[i + 1].codePointAt(0))) i++;
    }
    return out;
  }
  CL.add({
    id: 'emoji', name: 'Emoji letters', cat: 'wordplay',
    blurb: 'Each letter becomes a picture: A is an apple, B a banana, C a cat … digits are clock faces.',
    how: 'Every letter maps to one emoji, mostly a thing that starts with it (A 🍎 apple, B 🍌, C 🐱 … Q 👑 queen, X ❌, Z 🦓) and digits are clock faces (🕐 = 1, 🕛 = 0). Spaces and punctuation stay; decode maps the pictures back.',
    tags: 'emoji,picture letters,pictograms,emoji alphabet,icons,fun',
    encode: function (t) {
      return fold(t).replace(/[A-Za-z0-9]/g, function (c) { return EM[c.toLowerCase()]; });
    },
    decode: function (t) { return emojiBack(str(t), false); },
    norm: function (t) { return emojiBack(fold(t), true); },
    lossy: 'Case and accents are lost'
  });

  // ---- Kenny code ----------------------------------------------------------
  var KENNY = 'mpf';
  function kennyEnc(t) {
    return str(t).replace(/[A-Za-z]/g, function (c) {
      var n = idx(c), s = KENNY[n / 9 | 0] + KENNY[(n / 3 | 0) % 3] + KENNY[n % 3];
      return isUp(c) ? cap(s) : s;
    });
  }
  function kennyDec(t) {
    return str(t).replace(/[mpf]+/gi, function (run) {
      var out = '', i = 0;
      for (; i + 3 <= run.length; i += 3) {
        var tri = run.substr(i, 3), lo = tri.toLowerCase();
        var n = KENNY.indexOf(lo[0]) * 9 + KENNY.indexOf(lo[1]) * 3 + KENNY.indexOf(lo[2]);
        out += n < 26 ? letterAt(n, isUp(tri[0])) : '?';
      }
      return out + run.slice(i);
    });
  }
  CL.add({
    id: 'kenny', name: 'Kenny code', cat: 'wordplay',
    blurb: 'Talk like Kenny from South Park: every letter is muffled into three of m, p and f.',
    how: 'Letters are numbered a=0 … z=25 and written in base 3 with m=0, p=1, f=2: a=mmm, b=mmp, c=mmf, d=mpm … z=ffp. A capital letter capitalizes the first letter of its triple (Hi → Mfpmff).',
    tags: 'kenny,south park,mmm,mpf,muffled,base 3,ternary',
    encode: kennyEnc,
    decode: kennyDec
  });

  // ---- Al Bhed -------------------------------------------------------------
  // The fixed substitution from Final Fantasy X (2001): English letter → Al Bhed.
  var AL_BHED = {}, AL_BHED_BACK;
  'YPLTAVKREZGMSHUBXNCDIJFQOW'.split('').forEach(function (v, i) { AL_BHED[U.ALPHA[i]] = v; });
  AL_BHED_BACK = U.invert(AL_BHED);
  CL.add({
    id: 'al-bhed', name: 'Al Bhed', cat: 'wordplay',
    blurb: 'The Al Bhed language of Final Fantasy X, a fixed letter swap: “Hello” becomes “Rammu”.',
    how: 'Each letter is swapped by one fixed table (A→Y, B→P, C→L, D→T, E→A, H→R, L→M, O→U …), keeping capitals, so “Hello” → “Rammu”. Decode uses the table in reverse.',
    tags: 'al bhed,final fantasy,ffx,ff10,substitution,video game language',
    encode: function (t) { return U.mapLetters(str(t), AL_BHED); },
    decode: function (t) { return U.mapLetters(str(t), AL_BHED_BACK); }
  });

  // ---- Alienese AL2 (Futurama) ---------------------------------------------
  // "The next letter is given by the summation of all previous letters plus the
  // current letter" (Futurama audio commentary, via Wikipedia / The Infosphere),
  // with A=0 … Z=25 mod 26. The running total spans the whole message.
  function al2(t, dec) {
    var prev = 0;
    return str(t).replace(/[A-Za-z]/g, function (c) {
      var v = idx(c), r;
      if (dec) { r = (v - prev + 26) % 26; prev = v; } else { prev = (prev + v) % 26; r = prev; }
      return letterAt(r, isUp(c));
    });
  }
  CL.add({
    id: 'alienese-al2', name: 'Alienese AL2', cat: 'wordplay',
    blurb: 'Futurama’s second alien language: each letter adds up every letter before it, mod 26.',
    how: 'With A=0 … Z=25, each output letter is the running total of all message letters so far, mod 26: HELLO → H, H+E=L, L+L=W, W+L=H, H+O=V → HLWHV. Decode subtracts the previous output letter.',
    tags: 'alienese,futurama,al2,alien language,running key,autokey,modular addition',
    encode: function (t) { return al2(t, false); },
    decode: function (t) { return al2(t, true); }
  });

  // ---- Parseltongue hiss (an original scheme) ------------------------------
  // Letter n (a=0): one to three s's, then one of six h/a sounds, then a "~"
  // on every odd letter. a=sh, b=sh~, c=sa, d=sa~, e=shh … y=sssh, z=sssh~.
  var HISS_V = ['h', 'a', 'hh', 'ha', 'ah', 'aa'];
  var HISS = [], UNHISS = {};
  for (var hn = 0; hn < 26; hn++) {
    var hj = hn >> 1, hs = new Array(2 + (hj / 6 | 0)).join('s') + HISS_V[hj % 6] + (hn & 1 ? '~' : '');
    HISS.push(hs); UNHISS[hs] = hn;
  }
  CL.add({
    id: 'parseltongue', name: 'Parseltongue hiss', cat: 'wordplay',
    blurb: 'Speak like a snake: every letter turns into a little hiss of s, h, a and ~.',
    how: 'Each letter becomes a hiss: one to three s’s, then h, a, hh, ha, ah or aa, with a ~ on every second letter (a=sh, b=sh~, c=sa, d=sa~, e=shh … z=sssh~). A capital S marks a capital letter; words keep their spaces.',
    tags: 'parseltongue,snake,hiss,harry potter,serpent,sss',
    encode: function (t) {
      return str(t).replace(/~/g, '').replace(/[A-Za-z]/g, function (c) {
        var h = HISS[idx(c)];
        return isUp(c) ? 'S' + h.slice(1) : h;
      });
    },
    decode: function (t) {
      return str(t).replace(/(s+)([ha]+)(~?)|~/gi, function (m, s, v, tl) {
        if (!s) return '';
        var n = UNHISS[(s + v + tl).toLowerCase()];
        return n == null ? '?' : letterAt(n, s[0] === 'S');
      });
    },
    norm: function (t) { return str(t).replace(/~/g, ''); },
    lossy: 'A ~ in the message is dropped (it is part of the hiss)'
  });

  // ---- Banner letters ------------------------------------------------------
  // An original 5-row block font. No glyph has an empty column, so letters are
  // split by one blank column and words by wider gaps.
  var FONT = {
    A: '.###.|#...#|#####|#...#|#...#', B: '####.|#...#|####.|#...#|####.', C: '.####|#....|#....|#....|.####',
    D: '####.|#...#|#...#|#...#|####.', E: '#####|#....|####.|#....|#####', F: '#####|#....|####.|#....|#....',
    G: '.####|#....|#..##|#...#|.####', H: '#...#|#...#|#####|#...#|#...#', I: '###|.#.|.#.|.#.|###',
    J: '..###|...#.|...#.|#..#.|.##..', K: '#...#|#..#.|###..|#..#.|#...#', L: '#....|#....|#....|#....|#####',
    M: '#...#|##.##|#.#.#|#...#|#...#', N: '#...#|##..#|#.#.#|#..##|#...#', O: '.###.|#...#|#...#|#...#|.###.',
    P: '####.|#...#|####.|#....|#....', Q: '.###.|#...#|#.#.#|#..#.|.##.#', R: '####.|#...#|####.|#..#.|#...#',
    S: '.####|#....|.###.|....#|####.', T: '#####|..#..|..#..|..#..|..#..', U: '#...#|#...#|#...#|#...#|.###.',
    V: '#...#|#...#|#...#|.#.#.|..#..', W: '#...#|#...#|#.#.#|##.##|#...#', X: '#...#|.#.#.|..#..|.#.#.|#...#',
    Y: '#...#|.#.#.|..#..|..#..|..#..', Z: '#####|...#.|..#..|.#...|#####',
    '0': '.###.|#..##|#.#.#|##..#|.###.', '1': '.#.|##.|.#.|.#.|###', '2': '.###.|#...#|..##.|.#...|#####',
    '3': '####.|....#|.###.|....#|####.', '4': '#..#.|#..#.|#####|...#.|...#.', '5': '#####|#....|####.|....#|####.',
    '6': '.###.|#....|####.|#...#|.###.', '7': '#####|....#|...#.|..#..|..#..', '8': '.###.|#...#|.###.|#...#|.###.',
    '9': '.###.|#...#|.####|....#|.###.',
    '.': '.|.|.|.|#', ',': '..|..|..|.#|#.', '!': '#|#|#|.|#', '?': '.###.|#...#|..##.|.....|..#..',
    "'": '#|#|.|.|.', '-': '...|...|###|...|...', ':': '.|#|.|#|.', ';': '..|.#|..|.#|#.',
    '(': '.#|#.|#.|#.|.#', ')': '#.|.#|.#|.#|#.', '[': '##|#.|#.|#.|##', ']': '##|.#|.#|.#|##',
    '/': '....#|...#.|..#..|.#...|#....', '\\': '#....|.#...|..#..|...#.|....#', '+': '...|.#.|###|.#.|...',
    '=': '...|###|...|###|...', '_': '...|...|...|...|###', '*': '#.#|.#.|#.#|...|...',
    '<': '..#|.#.|#..|.#.|..#', '>': '#..|.#.|..#|.#.|#..', '#': '.#.#.|#####|.#.#.|#####|.#.#.'
  };
  var BAN = {}, UNBAN = {};
  Object.keys(FONT).forEach(function (k) {
    BAN[k] = FONT[k].split('|').map(function (r) { return r.replace(/#/g, '█').replace(/\./g, ' '); });
    UNBAN[FONT[k]] = k;
  });
  var BAN_ALIAS = { '"': "''", '“': "''", '”': "''", '‘': "'", '’': "'", '–': '-', '—': '-' };
  // One line of text → the characters the banner shows.
  function bannerChars(line) {
    var a = cps(fold(line).toUpperCase()), s = '';
    for (var i = 0; i < a.length; i++) {
      var c = a[i];
      s += BAN[c] ? c : BAN_ALIAS[c] || (/\s/.test(c) ? ' ' : '?');
    }
    return s.replace(/ +/g, ' ').trim();
  }
  function bannerLine(line) {
    var rows = ['', '', '', '', ''], s = bannerChars(line);
    for (var i = 0; i < s.length; i++) {
      for (var r = 0; r < 5; r++) {
        if (i) rows[r] += ' ';
        rows[r] += s[i] === ' ' ? '   ' : BAN[s[i]][r];
      }
    }
    return rows.map(function (r) { return r.replace(/\s+$/, ''); }).join('\n');
  }
  function bannerRead(rows) {
    var w = 0, r, out = '', c;
    for (r = 0; r < 5; r++) { rows[r] = (rows[r] || '').replace(/\t/g, '    '); w = Math.max(w, rows[r].length); }
    var pad = new Array(w + 1).join(' ');
    for (r = 0; r < 5; r++) rows[r] = (rows[r] + pad).slice(0, w);
    function on(col) { for (var k = 0; k < 5; k++) { var ch = rows[k][col]; if (ch && /\S/.test(ch)) return true; } return false; }
    var gap = 0, started = false;
    for (c = 0; c <= w; c++) {
      if (c < w && !on(c)) { gap++; continue; }
      if (c === w) break;
      var e = c;
      while (e < w && on(e)) e++;
      if (started && gap > 1) out += ' ';
      var key = [];
      for (r = 0; r < 5; r++) key.push(rows[r].slice(c, e).replace(/\S/g, '#').replace(/ /g, '.'));
      out += UNBAN[key.join('|')] || '?';
      started = true; gap = 0; c = e - 1;
    }
    return out;
  }
  function bannerDecode(t) {
    var lines = str(t).replace(/\r\n?/g, '\n').split('\n').map(function (l) { return l.replace(/\s+$/, ''); });
    while (lines.length && !lines[lines.length - 1]) lines.pop();
    if (!lines.length) return '';
    var blocks = [], i, strict = true;
    // Output as written: 5 rows per line of text, one blank line between.
    for (i = 5; i < lines.length; i += 6) if (lines[i]) { strict = false; break; }
    if (strict) {
      for (i = 0; i < lines.length; i += 6) blocks.push(lines.slice(i, i + 5));
    } else {
      // Messy paste: take runs of non-blank rows, 5 at a time.
      var run = [];
      lines.concat(['']).forEach(function (l) {
        if (l) { run.push(l); return; }
        for (var k = 0; k < run.length; k += 5) blocks.push(run.slice(k, k + 5));
        run = [];
      });
    }
    return blocks.map(bannerRead).join('\n');
  }
  CL.add({
    id: 'banner', name: 'Banner letters', cat: 'wordplay', pre: true,
    blurb: 'Big block letters five rows tall, drawn with █, for signs and terminal-style headers.',
    how: 'Each letter, digit and common punctuation mark is drawn 5 rows tall with █ blocks, one blank column apart, with a wider gap between words; every line of text becomes its own banner. Decode reads the shapes back.',
    tags: 'banner,block letters,ascii art,big text,figlet,sign,header',
    mono: true,
    encode: function (t) { return str(t) === '' ? '' : str(t).split(/\r\n|\r|\n/).map(bannerLine).join('\n\n'); },
    decode: bannerDecode,
    // Blank lines at the very end leave no trace in the picture.
    norm: function (t) { return str(t).split(/\r\n|\r|\n/).map(bannerChars).join('\n').replace(/\n+$/, ''); },
    lossy: 'Upper case only; extra spaces merge, accents drop and unknown characters show as ?'
  });

  // ================================================================= scripts

  // ---- Standard Galactic Alphabet ------------------------------------------
  // The widely circulated Unicode look-alikes (as used for Minecraft's
  // enchanting table). T and X carry combining dots, so they ride on a space.
  var SGA = {
    a: 'ᔑ', b: 'ʖ', c: 'ᓵ', d: '↸', e: 'ᒷ', f: '⎓', g: '⊣', h: '⍑', i: '╎', j: '⋮', k: 'ꖌ', l: 'ꖎ', m: 'ᒲ',
    n: 'リ', o: '𝙹', p: '!¡', q: 'ᑑ', r: '∷', s: 'ᓭ', t: 'ℸ ̣', u: '⚍', v: '⍊', w: '∴', x: ' ̇/', y: '||', z: '⨅'
  };
  // Longest first, plus forms with the spacer lost, for decoding.
  var SGA_TOK = Object.keys(SGA).map(function (k) { return [SGA[k], k]; })
    .concat([['ℸ̣', 't'], ['ℸ', 't'], ['̇/', 'x']])
    .sort(function (a, b) { return b[0].length - a[0].length; });
  function sgaDecode(t) {
    t = str(t);
    var out = '', i = 0;
    outer: while (i < t.length) {
      for (var k = 0; k < SGA_TOK.length; k++) {
        var tok = SGA_TOK[k][0];
        if (t.substr(i, tok.length) === tok) { out += SGA_TOK[k][1]; i += tok.length; continue outer; }
      }
      var cp = t.codePointAt(i), ch = String.fromCodePoint(cp);
      out += ch; i += ch.length;
    }
    return out;
  }
  CL.add({
    id: 'sga', name: 'Standard Galactic Alphabet', cat: 'scripts',
    blurb: 'The alien alphabet from Commander Keen and Minecraft’s enchanting table, in look-alike characters.',
    how: 'Each letter becomes the Unicode character that looks like its Standard Galactic glyph: a ᔑ, b ʖ, c ᓵ, d ↸, e ᒷ … A few take two characters (p !¡, y ||) and t and x carry a combining dot on a space.',
    tags: 'standard galactic alphabet,sga,minecraft,enchanting table,commander keen,alien',
    encode: function (t) { return fold(t).replace(/[A-Za-z]/g, function (c) { return SGA[c.toLowerCase()]; }); },
    decode: sgaDecode,
    // A run of pipes reads back two at a time (y is ||), whoever wrote them.
    norm: function (t) {
      return sgaDecode(lowAZ(fold(t)).replace(/[|y]+/g, function (run) {
        var n = run.replace(/y/g, '||').length;
        return new Array((n >> 1) + 1).join('y') + (n & 1 ? '|' : '');
      }));
    },
    lossy: 'Case and accents are lost; look-alike symbols already in the text read back as letters'
  });

  // ---- Wingdings -----------------------------------------------------------
  // Unicode equivalents of Wingdings 0x21–0x7E, from the character table in
  // Wikipedia's "Wingdings" article (Unicode 7.0 Wingdings/Webdings mappings).
  var WD_CP = [0x1F589, 0x2702, 0x2701, 0x1F453, 0x1F56D, 0x1F56E, 0x1F56F, 0x1F57F, 0x2706, 0x1F582, 0x1F583, 0x1F4EA, 0x1F4EB, 0x1F4EC, 0x1F4ED,
    0x1F5C0, 0x1F5C1, 0x1F5CE, 0x1F5CF, 0x1F5D0, 0x1F5C4, 0x23F3, 0x1F5AE, 0x1F5B0, 0x1F5B2, 0x1F5B3, 0x1F5B4, 0x1F5AB, 0x1F5AC, 0x2707, 0x270D,
    0x1F58E, 0x270C, 0x1F58F, 0x1F44D, 0x1F44E, 0x261C, 0x261E, 0x261D, 0x1F597, 0x1F590, 0x263A, 0x1F610, 0x2639, 0x1F4A3, 0x1F571, 0x1F3F3,
    0x1F3F1, 0x2708, 0x263C, 0x1F322, 0x2744, 0x1F546, 0x271E, 0x1F548, 0x2720, 0x2721, 0x262A, 0x262F, 0x1F549, 0x2638, 0x2648, 0x2649,
    0x264A, 0x264B, 0x264C, 0x264D, 0x264E, 0x264F, 0x2650, 0x2651, 0x2652, 0x2653, 0x1F670, 0x1F675, 0x26AB, 0x1F53E, 0x25FC, 0x1F78F,
    0x1F790, 0x2751, 0x2752, 0x1F79F, 0x29EB, 0x25C6, 0x2756, 0x1F799, 0x2327, 0x2BB9, 0x2318, 0x1F3F5, 0x1F3F6, 0x1F676, 0x1F677];
  var WD = {}, UNWD = {};
  WD_CP.forEach(function (cp, i) { var a = String.fromCharCode(0x21 + i), s = String.fromCodePoint(cp); WD[a] = s; UNWD[s] = a; });
  // ASCII (when fromAscii) and Wingdings symbols read as ASCII; a variation
  // selector after one is dropped.
  function wdBack(t, fromAscii) {
    var a = cps(t), out = '';
    for (var i = 0; i < a.length; i++) {
      var c = a[i], v = UNWD[c];
      if (v == null && fromAscii && WD[c]) v = c;
      if (v == null) { out += c; continue; }
      out += v;
      while (i + 1 < a.length && isVS(a[i + 1].codePointAt(0))) i++;
    }
    return out;
  }
  CL.add({
    id: 'wingdings', name: 'Wingdings', cat: 'scripts',
    blurb: 'What your text looks like in the Wingdings font, as real Unicode symbols you can paste anywhere.',
    how: 'Each printable ASCII character becomes the symbol the Wingdings font draws in its place, using the Unicode equivalents: A ✌, B 🖏, C 👍, D 👎 … and ^ through i are the zodiac signs (a ♋). Decode maps the symbols back.',
    tags: 'wingdings,dingbats,font,symbols,microsoft,ms word',
    encode: function (t) { return str(t).replace(/[!-~]/g, function (c) { return WD[c]; }); },
    decode: function (t) { return wdBack(str(t), false); },
    norm: function (t) { return wdBack(str(t), true); }
  });

  // ---- Elder Futhark runes -------------------------------------------------
  // English spelling → runes: th ᚦ, ng ᛜ, ph ᚠ, ck/c/k ᚲ (soft c ᛊ), qu ᚲᚹ,
  // x ᚲᛊ, v/w ᚹ, y ᛃ before a vowel else ᛁ. Each unit: [runes, read-back].
  var FUTH = { a: 'ᚨ', b: 'ᛒ', d: 'ᛞ', e: 'ᛖ', f: 'ᚠ', g: 'ᚷ', h: 'ᚺ', i: 'ᛁ', j: 'ᛃ', k: 'ᚲ', l: 'ᛚ', m: 'ᛗ', n: 'ᚾ',
    o: 'ᛟ', p: 'ᛈ', r: 'ᚱ', s: 'ᛊ', t: 'ᛏ', u: 'ᚢ', w: 'ᚹ', z: 'ᛉ' };
  var RUNE_DEC = { 'ᚦ': 'th', 'ᛜ': 'ng', 'ᛇ': 'ei',
    // Younger Futhark / Anglo-Saxon forms, accepted when decoding.
    'ᛋ': 's', 'ᛝ': 'ng', 'ᚴ': 'k', 'ᛄ': 'j', 'ᚩ': 'o', 'ᚪ': 'a', 'ᚬ': 'o', 'ᛅ': 'a', 'ᛆ': 'a', 'ᚽ': 'h', 'ᚿ': 'n', 'ᛐ': 't', 'ᛓ': 'b', 'ᛘ': 'm', 'ᛦ': 'r',
    '᛫': ' ', '᛬': ' ' };
  Object.keys(FUTH).forEach(function (k) { RUNE_DEC[FUTH[k]] = k; });
  function runeUnit(lo, i) {
    var c = lo[i], n = lo[i + 1] || '', two = c + n;
    if (two === 'th') return ['ᚦ', 'th', 2];
    if (two === 'ng') return ['ᛜ', 'ng', 2];
    if (two === 'ph') return ['ᚠ', 'f', 2];
    if (two === 'ck') return ['ᚲ', 'k', 2];
    if (two === 'qu') return ['ᚲᚹ', 'kw', 2];
    if (c === 'q') return ['ᚲ', 'k', 1];
    if (c === 'x') return ['ᚲᛊ', 'ks', 1];
    if (c === 'c') return /[eiy]/.test(n) ? ['ᛊ', 's', 1] : ['ᚲ', 'k', 1];
    if (c === 'v') return ['ᚹ', 'w', 1];
    if (c === 'y') return /[aeiou]/.test(n) ? ['ᛃ', 'j', 1] : ['ᛁ', 'i', 1];
    return [FUTH[c], c, 1];
  }
  // which: 0 → runes, 1 → what decode reads back (runes in the text included).
  function runes(t, which) {
    var f = fold(t), lo = lowAZ(f), out = '';
    for (var i = 0; i < f.length;) {
      if (/[a-z]/.test(lo[i])) { var u = runeUnit(lo, i); out += u[which]; i += u[2]; continue; }
      var ch = String.fromCodePoint(f.codePointAt(i));
      out += which && RUNE_DEC[ch] != null ? RUNE_DEC[ch] : ch;
      i += ch.length;
    }
    return out;
  }
  CL.add({
    id: 'runes', name: 'Elder Futhark runes', cat: 'scripts',
    blurb: 'English written in the oldest Germanic runes, ᚠᚢᚦᚨᚱᚲ, with th, ng and other sounds as single runes.',
    how: 'Letters become their Elder Futhark runes (a ᚨ, b ᛒ, e ᛖ, r ᚱ …); th is ᚦ, ng ᛜ, c/k/q ᚲ (soft c ᛊ), x ᚲᛊ, v and w ᚹ, y ᛃ before a vowel and ᛁ otherwise. Decode reads each rune’s sound, so “quick” comes back “kwik”.',
    tags: 'runes,futhark,elder futhark,viking,norse,germanic,runic',
    encode: function (t) { return runes(str(t), 0); },
    decode: function (t) {
      return cps(str(t)).map(function (c) { return RUNE_DEC[c] != null ? RUNE_DEC[c] : c; }).join('');
    },
    norm: function (t) { return runes(str(t), 1); },
    lossy: 'Spelling becomes sound: c, k and q read as k, v as w, x as ks; case and accents are lost'
  });

  // ---- Egyptian hieroglyphs ------------------------------------------------
  // Uniliteral signs (Gardiner numbers) for English letters. Egyptian had no
  // C, L, O or V and one sign for several vowels, so to keep every letter
  // distinct: C uses ṯ (V13, "tch"), L the Ptolemaic lion (E23), O the lasso
  // (V4), V a snake (I14), I the double reed (M17a), Y the two strokes (Z4),
  // W the coil (Z7) and X ḫ (Aa1, written x in Egyptological shorthand).
  var HIERO = {
    a: 0x1313F, /* G1 vulture */ b: 0x130C0, /* D58 foot */ c: 0x1337F, /* V13 tether */ d: 0x130A7, /* D46 hand */
    e: 0x131CB, /* M17 reed */ f: 0x13191, /* I9 horned viper */ g: 0x133BC, /* W11 jar stand */ h: 0x13254, /* O4 shelter */
    i: 0x131CC, /* M17a reeds */ j: 0x13193, /* I10 cobra */ k: 0x133A1, /* V31 basket */ l: 0x130ED, /* E23 lion */
    m: 0x13153, /* G17 owl */ n: 0x13216, /* N35 water */ o: 0x1336F, /* V4 lasso */ p: 0x132AA, /* Q3 stool */
    q: 0x1320E, /* N29 hill */ r: 0x1308B, /* D21 mouth */ s: 0x132F4, /* S29 cloth */ t: 0x133CF, /* X1 bread */
    u: 0x13171, /* G43 quail chick */ v: 0x13199, /* I14 snake */ w: 0x133F2, /* Z7 coil */ x: 0x1340D, /* Aa1 placenta */
    y: 0x133ED, /* Z4 strokes */ z: 0x13283 /* O34 door bolt */
  };
  var HG = {}, UNHG = {};
  Object.keys(HIERO).forEach(function (k) { var s = String.fromCodePoint(HIERO[k]); HG[k] = s; UNHG[s] = k; });
  // Other common uniliterals read as the nearest letter: arm ꜥ, ḥ, š.
  UNHG[String.fromCodePoint(0x1309D)] = 'a'; UNHG[String.fromCodePoint(0x1339B)] = 'h'; UNHG[String.fromCodePoint(0x13219)] = 's';
  function hieroBack(t) { return cps(t).map(function (c) { return UNHG[c] || c; }).join(''); }
  CL.add({
    id: 'hieroglyphs', name: 'Egyptian hieroglyphs', cat: 'scripts',
    blurb: 'Spell English with the “hieroglyphic alphabet” of single-sound Egyptian signs: vulture, foot, hand, owl …',
    how: 'Each letter becomes one uniliteral sign: A 𓄿 vulture, B 𓃀 foot, D 𓂧 hand, F 𓆑 viper, M 𓅓 owl, N 𓈖 water, R 𓂋 mouth, T 𓏏 bread. Letters Egyptian lacked borrow near sounds (C 𓍿, L 𓃭 lion, O 𓍯) so each decodes.',
    tags: 'hieroglyphs,egyptian,egypt,pharaoh,gardiner,ancient,cartouche',
    encode: function (t) { return fold(t).replace(/[A-Za-z]/g, function (c) { return HG[c.toLowerCase()]; }); },
    decode: function (t) { return hieroBack(str(t)); },
    norm: function (t) { return hieroBack(lowAZ(fold(t))); },
    lossy: 'Case and accents are lost'
  });

  // ---- Linear B ------------------------------------------------------------
  // Unicode Linear B syllabary, U+10000 onward ('-' = unassigned). The last
  // row are the special signs a2 (ha), a3 (ai), au, dwe … in their sound values.
  var LB_NAMES = ('a e i o u da de di do du ja je - jo ju ka ke ki ko ku ma me mi mo mu na ne ni no nu pa pe pi po pu ' +
    'qa qe qi qo - ra re ri ro ru sa se si so su ta te ti to tu wa we wi wo - za ze - zo ' +
    'ha ai au dwe dwo nwa phu pte rya rai ryo tya twe two').split(' ');
  var LB = {}, UNLB = {};
  LB_NAMES.forEach(function (n, i) {
    if (n === '-') return;
    var g = String.fromCodePoint(0x10000 + i);
    LB[n] = g; UNLB[g] = n;
  });
  var LB_SEP = { '𐄀': ' ', '𐄁': ' ' }; // Aegean word separators
  var LB_CONS = { b: 'p', f: 'p', p: 'p', v: 'w', w: 'w', g: 'k', k: 'k', l: 'r', r: 'r', d: 'd', t: 't', m: 'm', n: 'n', s: 's', z: 'z', j: 'j' };
  function lbSyl(c, v) {
    if (!c) return v;
    if (c === 'h') return v === 'a' ? 'ha' : v;
    if (c === 'j' && v === 'i') return 'i';
    if (c === 'w' && v === 'u') return 'u';
    if (c === 'q' && v === 'u') return 'ku';
    if (c === 'z' && (v === 'i' || v === 'u')) return 's' + v;
    return c + v;
  }
  // One word of a–z → syllables, the Mycenaean way: each consonant of a
  // cluster takes the following vowel (as Linear B spells Knossos ko-no-so),
  // doubled letters are written once, l/r share one series, voicing and h are
  // dropped. Unlike Mycenaean, final consonants are kept (see below).
  function lbWord(w) {
    var ph = [], i, V = 'aeiou';
    function cons(c) { var l = ph[ph.length - 1]; if (!(l && l.c === c)) ph.push({ c: c }); }
    for (i = 0; i < w.length; i++) {
      var c = w[i], n = w[i + 1] || '';
      if (V.indexOf(c) >= 0) ph.push({ v: c });
      else if (c === 'y') { if (n && V.indexOf(n) >= 0) cons('j'); else ph.push({ v: 'i' }); }
      else if (c === 'h') { if (n === 'a' && (i === 0 || V.indexOf(w[i - 1]) >= 0)) cons('h'); }
      else if (c === 'q') { if (n === 'u' && V.indexOf(w[i + 2] || '') >= 0) { cons('q'); i++; } else cons('k'); }
      else if (c === 'x') { cons('k'); cons('s'); }
      else if (c === 'c') cons(/[eiy]/.test(n) ? 's' : 'k');
      else cons(LB_CONS[c]);
    }
    var out = [], pend = [], lastV = '';
    ph.forEach(function (p) {
      if (p.c) { pend.push(p.c); return; }
      if (!pend.length) out.push(p.v);
      pend.forEach(function (c) { out.push(lbSyl(c, p.v)); });
      pend = []; lastV = p.v;
    });
    // Word-final consonants echo the last vowel (Linear B never ends in one).
    pend.forEach(function (c) { out.push(lbSyl(c, lastV || 'a')); });
    return out;
  }
  // Text → items: syllable names, or raw characters passed through.
  function lbItems(t) {
    var f = fold(t), items = [], i = 0;
    while (i < f.length) {
      var m = /^[A-Za-z]+/.exec(f.slice(i, i + 200));
      if (m) { lbWord(lowAZ(m[0])).forEach(function (s) { items.push({ s: s }); }); i += m[0].length; continue; }
      var ch = String.fromCodePoint(f.codePointAt(i));
      items.push(UNLB[ch] ? { s: UNLB[ch] } : ch);
      i += ch.length;
    }
    return items;
  }
  // Syllables read back in Latin, hyphenated within a word.
  function lbLatin(items) {
    var out = '';
    items.forEach(function (it, k) {
      if (typeof it === 'string') { out += LB_SEP[it] || it; return; }
      if (k && typeof items[k - 1] !== 'string') out += '-';
      out += it.s;
    });
    return out;
  }
  CL.add({
    id: 'linear-b', name: 'Linear B', cat: 'scripts',
    blurb: 'Mycenaean Greek’s syllable script: English respelled in open syllables and written in Linear B signs.',
    how: 'Words are cut into consonant-vowel syllables the way Linear B spells Greek: each consonant of a cluster takes the next vowel (brown → po-ro-wo-no), doubles merge, l/r, b/p/f and g/k share signs and h is kept only in ha. A final consonant echoes the last vowel; decode gives the syllables.',
    tags: 'linear b,mycenaean,greek,bronze age,syllabary,crete,knossos,aegean',
    encode: function (t) {
      return lbItems(str(t)).map(function (it) { return typeof it === 'string' ? it : LB[it.s]; }).join('');
    },
    decode: function (t) {
      return lbLatin(cps(str(t)).map(function (c) { return UNLB[c] ? { s: UNLB[c] } : c; }));
    },
    norm: function (t) { return lbLatin(lbItems(str(t))); },
    lossy: 'Comes back as Latin syllables (Hello World → e-ro wo-ro-do); case and accents are lost'
  });
})(globalThis.CipherLab);
