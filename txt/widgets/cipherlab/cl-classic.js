/* Cipher Lab: classic ciphers and codes.
 * Classical: Atbash, ROT13, ROT47, Caesar, Trithemius, Baconian, Polybius
 * square, tap code and Poe's Gold-Bug key. Codes & signals: Morse (as text
 * and as light timing), NATO / ICAO spelling, Navajo code talkers, Baudot
 * (ITA1), ITA2, Wabun, Braille, A1Z26, ASCII codes, T9 and multi-tap.
 * Loaded after cl-core.js; ES5 style, no DOM. */
(function (CL) {
  'use strict';
  var U = CL.util, ALPHA = U.ALPHA;

  function str(s) { return s == null ? '' : String(s); }
  function mod(a, n) { return ((a % n) + n) % n; }
  function chars(s) { return Array.from(str(s)); }
  function has(map) { return function (c) { return Object.prototype.hasOwnProperty.call(map, c); }; }
  function repeat(ch, n) { return new Array(n + 1).join(ch); }
  function lines(s) { return str(s).split(/\r?\n/); }
  var MARKS = /[̀-ͯ]/g;
  function isLetter(c) { return c.length === 1 && c >= 'A' && c <= 'Z'; }

  // One input character → the characters of it a code can carry: upper-cased,
  // and stripped of accents when the code has no sign for the accented form.
  function carry(ch, ok) {
    var u = ch.toUpperCase();
    if (ok(u)) return u;
    var f = u.normalize ? u.normalize('NFD').replace(MARKS, '') : u, out = '';
    for (var i = 0; i < f.length; i++) if (ok(f[i])) out += f[i];
    return out;
  }
  // Lines stay lines; each whitespace-separated word goes through fn and the
  // ones that come out empty are dropped. Used by encoders and by norm().
  function byWords(text, fn, sep) {
    var ls = str(text).split('\n');
    for (var i = 0; i < ls.length; i++) {
      var ws = ls[i].split(/\s+/), out = [];
      for (var j = 0; j < ws.length; j++) { var w = ws[j] && fn(ws[j]); if (w) out.push(w); }
      ls[i] = out.join(sep);
    }
    return ls.join('\n');
  }
  // norm() for word-based codes: the carried characters of each word.
  function carriedWords(ok, fix) {
    return function (text) {
      return byWords(text, function (w) {
        var cs = chars(w), o = '';
        for (var i = 0; i < cs.length; i++) o += carry(cs[i], ok);
        return fix ? fix(o) : o;
      }, ' ');
    };
  }
  // Words of a code are separated by "/" (or "|") on decode.
  function slashWords(line) { return line.split(/[\/|\\]/); }

  // ------------------------------------------------------------ classical
  // Move ASCII letters only, keeping case; fn(index 0–25, letters so far).
  function shiftLetters(text, fn) {
    var s = str(text), out = '', n = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c >= 65 && c <= 90) out += String.fromCharCode(65 + mod(fn(c - 65, n++), 26));
      else if (c >= 97 && c <= 122) out += String.fromCharCode(97 + mod(fn(c - 97, n++), 26));
      else out += s[i];
    }
    return out;
  }
  function atbash(t) { return shiftLetters(t, function (i) { return 25 - i; }); }
  function rot13(t) { return shiftLetters(t, function (i) { return i + 13; }); }
  function rot47(t) {
    return str(t).replace(/[!-~]/g, function (c) { return String.fromCharCode(33 + (c.charCodeAt(0) - 33 + 47) % 94); });
  }

  CL.add({
    id: 'atbash', name: 'Atbash', cat: 'classical',
    blurb: 'The alphabet reversed: A↔Z, B↔Y, C↔X. First used on the Hebrew alphabet.',
    how: 'Each letter swaps with the one the same distance from the other end of the alphabet, so WIZARD becomes DRAZIW. Encoding and decoding are the same step.',
    tags: 'atbash,reverse alphabet,mirror,hebrew,substitution,bible',
    encode: atbash, decode: atbash
  });
  CL.add({
    id: 'rot13', name: 'ROT13', cat: 'classical',
    blurb: 'Every letter moved 13 places, so the same step both hides and reveals.',
    how: 'A↔N, B↔O and so on; 13 is half of 26, so doing it twice gives the original back. Hello becomes Uryyb. Long used to hide spoilers and punch lines online.',
    tags: 'rot13,rot-13,rotate,caesar 13,spoiler,usenet,self-inverse',
    encode: rot13, decode: rot13
  });
  CL.add({
    id: 'rot47', name: 'ROT47', cat: 'classical',
    blurb: 'ROT13 for all 94 printable ASCII characters: letters, digits and punctuation all rotate.',
    how: 'Every character from ! (33) to ~ (126) moves 47 places around that ring of 94, so Hello, World! becomes w6==@[ (@C=5P. Doing it twice gives the original back.',
    tags: 'rot47,rot-47,ascii,rotate,printable,self-inverse',
    encode: rot47, decode: rot47
  });
  CL.add({
    id: 'caesar', name: 'Caesar (shift 3)', cat: 'classical',
    blurb: "Julius Caesar's cipher: every letter shifted three places down the alphabet.",
    how: 'A becomes D, B becomes E, and X, Y, Z wrap around to A, B, C. Suetonius says Caesar used this shift of three in his letters; VENI VIDI VICI becomes YHQL YLGL YLFL.',
    tags: 'caesar,shift,rot3,julius caesar,roman,substitution',
    encode: function (t) { return shiftLetters(t, function (i) { return i + 3; }); },
    decode: function (t) { return shiftLetters(t, function (i) { return i - 3; }); }
  });
  CL.add({
    id: 'trithemius', name: 'Trithemius', cat: 'classical',
    blurb: 'Progressive Caesar from 1508: the shift grows by one with every letter.',
    how: 'Johannes Trithemius stepped down his tabula recta one row per letter: the first letter shifts by 0, the second by 1, the third by 2, counting letters only. HELLO becomes HFNOS.',
    tags: 'trithemius,tabula recta,progressive,polyalphabetic,steganographia,1508',
    encode: function (t) { return shiftLetters(t, function (i, n) { return i + n; }); },
    decode: function (t) { return shiftLetters(t, function (i, n) { return i - n; }); }
  });

  // Baconian, 26-letter variant: A = AAAAA (0) … Z = BBAAB (25).
  function bacon(c) { var n = c.charCodeAt(0) - 65; return ('0000' + n.toString(2)).slice(-5).replace(/0/g, 'A').replace(/1/g, 'B'); }
  CL.add({
    id: 'baconian', name: 'Baconian', cat: 'classical',
    blurb: "Francis Bacon's two-letter code (1605): every letter becomes a group of five A's and B's.",
    how: "In this 26-letter variant each letter's place in the alphabet (A = 0 … Z = 25) is written in binary with A for 0 and B for 1: H is AABBB. Bacon hid the A/B groups in innocent text set in two typefaces.",
    tags: 'baconian,bacon,francis bacon,biliteral,steganography,binary,a b',
    lossy: 'Letters only, in capitals', mono: true,
    encode: function (t) {
      return byWords(t, function (w) {
        var cs = chars(w), out = [];
        for (var i = 0; i < cs.length; i++) { var l = carry(cs[i], isLetter); for (var j = 0; j < l.length; j++) out.push(bacon(l[j])); }
        return out.join(' ');
      }, ' / ');
    },
    decode: function (s) {
      s = str(s);
      var ab = /[ABab]/.test(s);
      return lines(s).map(function (line) {
        return slashWords(line).map(function (w) {
          var bits = ab ? w.replace(/[^ABab]/g, '').replace(/[Aa]/g, '0').replace(/[Bb]/g, '1') : w.replace(/[^01]/g, ''), o = '';
          for (var i = 0; i + 5 <= bits.length; i += 5) { var n = parseInt(bits.substr(i, 5), 2); o += n < 26 ? ALPHA[n] : '?'; }
          return o;
        }).filter(Boolean).join(' ');
      }).join('\n');
    },
    norm: carriedWords(isLetter)
  });

  // Polybius square and tap code: 5×5 grids, read row then column.
  var POLY = 'ABCDEFGHIKLMNOPQRSTUVWXYZ';  // I and J share a cell
  var TAPSQ = 'ABCDEFGHIJLMNOPQRSTUVWXYZ'; // K is sent as C
  function gridLetters(w, from, to) {
    var cs = chars(w), o = '';
    for (var i = 0; i < cs.length; i++) o += carry(cs[i], isLetter);
    return o.split(from).join(to);
  }
  CL.add({
    id: 'polybius', name: 'Polybius square', cat: 'classical',
    blurb: 'Ancient Greek 5×5 grid: each letter becomes its row and column number.',
    how: 'The alphabet fills a 5×5 square row by row, with I and J sharing a cell. Each letter is two digits, row then column: H is 23, so HELLO is 23 15 31 31 34.',
    tags: 'polybius,square,checkerboard,grid,coordinates,greek,5x5',
    lossy: 'Letters only, in capitals; J comes back as I', mono: true,
    encode: function (t) {
      return byWords(t, function (w) {
        var l = gridLetters(w, 'J', 'I'), out = [];
        for (var i = 0; i < l.length; i++) { var p = POLY.indexOf(l[i]); out.push(String(1 + (p / 5 | 0)) + (1 + p % 5)); }
        return out.join(' ');
      }, ' / ');
    },
    decode: function (s) {
      return lines(s).map(function (line) {
        return slashWords(line).map(function (w) {
          var d = w.replace(/[^1-5]/g, ''), o = '';
          for (var i = 0; i + 2 <= d.length; i += 2) o += POLY[(+d[i] - 1) * 5 + (+d[i + 1] - 1)];
          return o;
        }).filter(Boolean).join(' ');
      }).join('\n');
    },
    norm: carriedWords(isLetter, function (o) { return o.split('J').join('I'); })
  });
  CL.add({
    id: 'tap', name: 'Tap code', cat: 'classical',
    blurb: "Prisoners' knock code: taps for the row, a pause, then taps for the column of a 5×5 grid.",
    how: 'Letters sit in a 5×5 grid whose rows start A F L Q V, with K sent as C. Each letter is two groups of taps, row then column: B is . .. (one tap, pause, two taps).',
    tags: 'tap code,knock code,prisoner,pow,hanoi hilton,vietnam,polybius,taps',
    lossy: 'Letters only, in capitals; K comes back as C', mono: true,
    encode: function (t) {
      return byWords(t, function (w) {
        var l = gridLetters(w, 'K', 'C'), out = [];
        for (var i = 0; i < l.length; i++) { var p = TAPSQ.indexOf(l[i]); out.push(repeat('.', 1 + (p / 5 | 0)) + ' ' + repeat('.', 1 + p % 5)); }
        return out.join('  ');
      }, ' / ');
    },
    decode: function (s) {
      return lines(s).map(function (line) {
        return slashWords(line).map(function (w) {
          var runs = w.match(/[.•·∙⋅*]+/g), ns = [], o = '';
          if (runs) for (var i = 0; i < runs.length; i++) ns.push(runs[i].length);
          else ns = (w.match(/[1-5]/g) || []).map(Number);
          for (var j = 0; j + 2 <= ns.length; j += 2) o += ns[j] <= 5 && ns[j + 1] <= 5 ? TAPSQ[(ns[j] - 1) * 5 + ns[j + 1] - 1] : '?';
          return o;
        }).filter(Boolean).join(' ');
      }).join('\n');
    },
    norm: carriedWords(isLetter, function (o) { return o.split('K').join('C'); })
  });

  // Poe, "The Gold-Bug" (1843), Project Gutenberg ebook #2147: Legrand's table
  // gives a d e g h i n o r t u; the rest come from matching Kidd's cryptogram
  // against the solution printed in the story. j k q w x z never occur.
  var GOLD = { a: '5', b: '2', c: '—', d: '†', e: '8', f: '1', g: '3', h: '4', i: '6', l: '0', m: '9', n: '*', o: '‡', p: '.', r: '(', s: ')', t: ';', u: '?', v: '¶', y: ':' };
  var GOLD_BACK = U.invert(GOLD);
  GOLD_BACK['-'] = GOLD_BACK['–'] = 'c'; // printings differ on the dash
  function goldDropped(c) { return /[0-9]/.test(c) || GOLD_BACK[c] != null; }
  function goldNorm(t) {
    var s = str(t), out = '';
    for (var i = 0; i < s.length; i++) { var c = s[i], l = c.toLowerCase(); if (!goldDropped(c)) out += /[A-Z]/.test(c) && GOLD[l] ? l : c; }
    return out;
  }
  CL.add({
    id: 'goldbug', name: 'Gold-Bug cipher', cat: 'classical',
    blurb: "Captain Kidd's cipher from Poe's “The Gold-Bug” (1843): letters become digits and printer's marks.",
    how: 'Legrand cracks the treasure map by letter frequency: 8 is the most common sign, so it must be e, and ;48 is “the”. Each letter takes its sign from the key he recovers (a = 5, d = †, o = ‡, t = ;).',
    tags: 'gold-bug,gold bug,poe,edgar allan poe,captain kidd,treasure,substitution,cryptogram,1843',
    lossy: "Letters come back in lowercase; digits and the key's own signs are dropped; j, k, q, w, x, z have no sign in Poe's key and stay as typed",
    encode: function (t) {
      var s = goldNorm(t), out = '';
      for (var i = 0; i < s.length; i++) out += GOLD[s[i]] || s[i];
      return out;
    },
    decode: function (s) {
      s = str(s);
      var out = '';
      for (var i = 0; i < s.length; i++) out += GOLD_BACK[s[i]] || s[i];
      return out;
    },
    norm: goldNorm
  });

  // ------------------------------------------------------------ Morse
  // ITU-R M.1677-1 letters, digits, punctuation and É, plus the common
  // non-ITU signs ! & ; _ $.
  var MORSE = {
    A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--',
    N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
    '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.',
    '.': '.-.-.-', ',': '--..--', ':': '---...', '?': '..--..', "'": '.----.', '-': '-....-', '/': '-..-.', '(': '-.--.', ')': '-.--.-',
    '"': '.-..-.', '=': '-...-', '+': '.-.-.', '@': '.--.-.', 'É': '..-..',
    '!': '-.-.--', '&': '.-...', ';': '-.-.-.', '_': '..--.-', '$': '...-..-'
  };
  var MORSE_BACK = U.invert(MORSE);
  var MORSE_ALIAS = { '×': 'X', '‘': "'", '’': "'", '“': '"', '”': '"' };
  var hasMorse = has(MORSE);
  function morseCarry(c) { return carry(MORSE_ALIAS[c] || c, hasMorse); }
  // Text → lines of words of letters (each letter a string of carried chars).
  function morseWords(text, fn, sep) {
    return byWords(text, function (w) {
      var cs = chars(w), out = [];
      for (var i = 0; i < cs.length; i++) { var l = morseCarry(cs[i]); for (var j = 0; j < l.length; j++) out.push(fn(MORSE[l[j]])); }
      return out.join(sep);
    }, sep === ' ' ? ' / ' : '       ');
  }
  function morseNorm(t) {
    return byWords(t, function (w) { var cs = chars(w), o = ''; for (var i = 0; i < cs.length; i++) o += morseCarry(cs[i]); return o; }, ' ');
  }
  // One line of dot-dash text → words, each a list of codes. Words are split
  // by "/" or "|" (or 3+ spaces when there is neither); anything that is not
  // a dot or dash separates letters.
  function dotWords(line) {
    line = line.replace(/[·•∙⋅*]/g, '.').replace(/[−–—‒_]/g, '-');
    var ws = /[\/|\\]/.test(line) ? line.split(/[\/|\\]/) : line.split(/\s{3,}|\t/), out = [];
    for (var i = 0; i < ws.length; i++) {
      var codes = ws[i].split(/[^.\-]+/).filter(Boolean);
      if (codes.length) out.push(codes);
    }
    return out;
  }
  function codesText(words, back) {
    return words.map(function (codes) {
      var o = '';
      for (var i = 0; i < codes.length; i++) o += back[codes[i]] || '?';
      return o;
    }).join(' ');
  }
  CL.add({
    id: 'morse', name: 'Morse code', cat: 'codes',
    blurb: 'International Morse code (ITU): dots and dashes for letters, digits and punctuation.',
    how: 'Each character is a short run of dots and dashes (E is a single dot, T a single dash, SOS is ... --- ...). Letters are separated by spaces and words by a slash.',
    tags: 'morse,morse code,telegraph,cw,dots,dashes,sos,radio,ham,itu',
    lossy: 'Capitals; characters with no Morse sign are dropped', mono: true,
    encode: function (t) { return morseWords(t, function (c) { return c; }, ' '); },
    decode: function (s) { return lines(s).map(function (l) { return codesText(dotWords(l), MORSE_BACK); }).join('\n'); },
    norm: morseNorm
  });

  // Light timing: dot 1 unit, dash 3, gaps 1 (inside a letter), 3, 7.
  var ON = '▄', ONS = /[▄█■▀▬━=#]/;
  CL.add({
    id: 'signal-flash', name: 'Signal flashes', cat: 'codes',
    blurb: 'Morse code as light: the on/off timing of a signal lamp or mirror, one block per time unit.',
    how: 'A dot is one unit of light and a dash three; the dark gap is one unit inside a letter, three between letters and seven between words. Each ▄ is one unit, so A is ▄ ▄▄▄.',
    tags: 'signal lamp,aldis,heliograph,mirror,flashlight,blinker,morse,timing,light',
    lossy: 'Capitals; characters with no Morse sign are dropped', mono: true,
    encode: function (t) {
      return morseWords(t, function (code) {
        var e = [];
        for (var i = 0; i < code.length; i++) e.push(code[i] === '.' ? ON : ON + ON + ON);
        return e.join(' ');
      }, '   ');
    },
    decode: function (s) {
      return lines(s).map(function (line) {
        var words = [], word = '', code = '', i = 0;
        function letter() { if (code) { word += MORSE_BACK[code] || '?'; code = ''; } }
        function gap() { letter(); if (word) { words.push(word); word = ''; } }
        while (i < line.length) {
          var j = i, on = ONS.test(line[i]), n = 0;
          while (j < line.length && ONS.test(line[j]) === on) { n += !on && line[j] === '/' ? 7 : 1; j++; }
          if (on) code += n >= 2 ? '-' : '.';
          else if (n >= 5) gap();
          else if (n >= 2) letter();
          i = j;
        }
        gap();
        return words.join(' ');
      }).join('\n');
    },
    norm: morseNorm
  });

  // ------------------------------------------------------------ spelling alphabets
  // A table of [char, 'WORD-WORD', …]: the first word encodes; every word
  // (hyphenated words split into syllables) decodes, longest match first.
  function speller(entries) {
    var enc = {}, first = {};
    entries.forEach(function (e) {
      for (var i = 1; i < e.length; i++) {
        var syl = sylOf(e[i]);
        if (i === 1 && enc[e[0]] == null) enc[e[0]] = e[i];
        (first[syl[0]] = first[syl[0]] || []).push({ s: syl, c: e[0] });
      }
    });
    Object.keys(first).forEach(function (k) { first[k].sort(function (a, b) { return b.s.length - a.s.length; }); });
    function read(syl) {
      var out = '', bad = 0;
      for (var i = 0; i < syl.length;) {
        var cands = first[syl[i]] || [], hit = null;
        for (var k = 0; k < cands.length && !hit; k++) {
          var s = cands[k].s, ok = i + s.length <= syl.length;
          for (var m = 1; ok && m < s.length; m++) ok = syl[i + m] === s[m];
          if (ok) hit = cands[k];
        }
        if (hit) { out += hit.c; i += hit.s.length; } else { out += '?'; bad++; i++; }
      }
      return { t: out, bad: bad };
    }
    function decodeLine(line) {
      if (/[\/|\\]/.test(line)) return slashWords(line).map(function (w) { return read(sylOf(w)).t; }).filter(Boolean).join(' ');
      // No slashes: words may be hyphen-chained and spaced apart, as in
      // "Ne-Zhoni-Lin-Tkin-Ah-Jad-Tkin-Ne-Zhoni Ah-Ya-Tsinne-…".
      var toks = line.split(/\s+/).filter(Boolean), parts = toks.map(function (t) { return read(sylOf(t)); });
      if (parts.length > 1 && parts.every(function (p) { return !p.bad && p.t; }) && parts.some(function (p) { return p.t.length > 1; }))
        return parts.map(function (p) { return p.t; }).join(' ');
      return read(sylOf(line)).t;
    }
    return {
      enc: enc,
      encode: function (t) {
        var ok = has(enc);
        return byWords(t, function (w) {
          var cs = chars(w), out = [];
          for (var i = 0; i < cs.length; i++) { var l = carry(cs[i], ok); for (var j = 0; j < l.length; j++) out.push(enc[l[j]]); }
          return out.join(' ');
        }, ' / ');
      },
      decode: function (s) { return lines(s).map(decodeLine).join('\n'); },
      norm: carriedWords(has(enc))
    };
  }
  function sylOf(w) { return str(w).toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean); }

  var NATO = 'ALFA BRAVO CHARLIE DELTA ECHO FOXTROT GOLF HOTEL INDIA JULIETT KILO LIMA MIKE NOVEMBER OSCAR PAPA QUEBEC ROMEO SIERRA TANGO UNIFORM VICTOR WHISKEY X-RAY YANKEE ZULU'.split(' ');
  var NATO_D = 'ZERO ONE TWO THREE FOUR FIVE SIX SEVEN EIGHT NINE'.split(' ');
  // FAA Aeronautical Information Manual, TBL 4-2-7 (ICAO pronunciations).
  var ICAO = 'AL-FAH BRAH-VOH CHAR-LEE DELL-TAH ECK-OH FOKS-TROT GOLF HOH-TEL IN-DEE-AH JEW-LEE-ETT KEY-LOH LEE-MAH MIKE NO-VEM-BER OSS-CAH PAH-PAH KEH-BECK ROW-ME-OH SEE-AIR-RAH TANG-GO YOU-NEE-FORM VIK-TAH WISS-KEY ECKS-RAY YANG-KEY ZOO-LOO'.split(' ');
  var ICAO_D = 'ZEE-RO WUN TOO TREE FOW-ER FIFE SIX SEV-EN AIT NIN-ER'.split(' ');
  // Spellings both decoders accept besides the two tables: common variants,
  // AIM / ICAO Annex 10 alternates, and the old ITU figure code words.
  var SPELL_ALT = [['A', 'ALPHA'], ['C', 'SHAR-LEE'], ['H', 'HOH-TELL'], ['J', 'JULIET'], ['U', 'OO-NEE-FORM'], ['W', 'WHISKY'], ['X', 'XRAY'],
    ['0', 'ZE-RO', 'NOUGHT', 'NADAZERO'], ['1', 'UNAONE'], ['2', 'BISSOTWO'], ['3', 'TERRATHREE'], ['4', 'FOWER', 'KARTEFOUR'], ['5', 'PANTAFIVE'],
    ['6', 'SOXISIX'], ['7', 'SETTESEVEN'], ['8', 'OKTOEIGHT'], ['9', 'NINER', 'NOVENINE']];
  function spellTable(letters, digits, others) {
    var t = [], i;
    for (i = 0; i < 26; i++) t.push([ALPHA[i], letters[i], others[i]]);
    for (i = 0; i < 10; i++) t.push([String(i), digits[i], others[26 + i]]);
    return t.concat(SPELL_ALT);
  }
  var NATO_SP = speller(spellTable(NATO, NATO_D, ICAO.concat(ICAO_D)));
  var ICAO_SP = speller(spellTable(ICAO, ICAO_D, NATO.concat(NATO_D)));
  CL.add({
    id: 'nato', name: 'NATO alphabet', cat: 'codes',
    blurb: 'The NATO / ICAO spelling alphabet: ALFA BRAVO CHARLIE … with digits as words.',
    how: 'Each letter becomes a code word chosen to survive noisy radio in many languages: CADE is CHARLIE ALFA DELTA ECHO. Words are separated by a slash; decoding also takes Alpha, Juliet, Niner and other common spellings, in any case.',
    tags: 'nato,phonetic alphabet,spelling alphabet,alfa bravo,radio,military,police,call sign,icao',
    lossy: 'Letters and digits only, in capitals',
    encode: NATO_SP.encode, decode: NATO_SP.decode, norm: NATO_SP.norm
  });
  CL.add({
    id: 'icao', name: 'Aviation radio (ICAO)', cat: 'codes',
    blurb: 'How pilots and controllers say the spelling alphabet: AL-FAH, BRAH-VOH … TREE, FIFE, NIN-ER.',
    how: "The ICAO pronunciations as printed in the FAA's Aeronautical Information Manual, spelled the way they are spoken. Digits have their own radio forms: 3 is TREE, 5 is FIFE and 9 is NIN-ER.",
    tags: 'icao,faa,aviation,pilot,atc,air traffic control,radio,pronunciation,niner,tree,fife',
    lossy: 'Letters and digits only, in capitals',
    encode: ICAO_SP.encode, decode: ICAO_SP.decode, norm: ICAO_SP.norm
  });

  // Navajo Code Talkers' Dictionary, alphabet section (U.S. Navy, revised
  // 15 June 1945; NHHC reading room, as reproduced by cia.gov).
  var NAVAJO = speller([
    ['A', 'WOL-LA-CHEE', 'BE-LA-SANA', 'TSE-NILL'], ['B', 'NA-HASH-CHID', 'SHUSH', 'TOISH-JEH'], ['C', 'MOASI', 'TLA-GIN', 'BA-GOSHI'],
    ['D', 'BE', 'CHINDI', 'LHA-CHA-EH'], ['E', 'AH-JAH', 'DZEH', 'AH-NAH'], ['F', 'CHUO', 'TSA-E-DONIN-EE', 'MA-E'],
    ['G', 'AH-TAD', 'KLIZZIE', 'JEHA'], ['H', 'TSE-GAH', 'CHA', 'LIN'], ['I', 'TKIN', 'YEH-HES', 'A-CHI'],
    ['J', 'TKELE-CHO-G', 'AH-YA-TSINNE', 'YIL-DOI'], ['K', 'JAD-HO-LONI', 'BA-AH-NE-DI-TININ', 'KLIZZIE-YAZZIE'],
    ['L', 'DIBEH-YAZZIE', 'AH-JAD', 'NASH-DOIE-TSO'], ['M', 'TSIN-TLITI', 'BE-TAS-TNI', 'NA-AS-TSO-SI'], ['N', 'TSAH', 'A-CHIN'],
    ['O', 'A-KHA', 'TLO-CHIN', 'NE-AHS-JAH'], ['P', 'CLA-GI-AIH', 'BI-SO-DIH', 'NE-ZHONI'], ['Q', 'CA-YEILTH'],
    ['R', 'GAH', 'DAH-NES-TSA', 'AH-LOSZ'], ['S', 'DIBEH', 'KLESH'], ['T', 'D-AH', 'A-WOH', 'THAN-ZIE'], ['U', 'SHI-DA', 'NO-DA-IH'],
    ['V', 'A-KEH-DI-GLINI'], ['W', 'GLOE-IH', 'GLOE-LH'], ['X', 'AL-NA-AS-DZOH'], ['Y', 'TSAH-AS-ZIH'], ['Z', 'BESH-DO-TLIZ']
  ]); // GLOE-LH: the cia.gov reprint's spelling in its "Iwo Jima" puzzle
  CL.add({
    id: 'navajo', name: 'Navajo code talkers', cat: 'codes',
    blurb: "The WWII Navajo Code Talkers' alphabet: each letter becomes a Navajo word (A is WOL-LA-CHEE, ant).",
    how: 'Marines spelled words with Navajo words whose English meaning starts with the letter: WOL-LA-CHEE (ant) for A, SHUSH (bear) for B. Encoding uses the first word the 1945 dictionary lists; decoding reads all of them.',
    tags: 'navajo,code talkers,diné,wwii,world war ii,marines,pacific,native american,windtalkers',
    lossy: 'Letters only, in capitals (the alphabet has no digits)',
    encode: NAVAJO.encode, decode: NAVAJO.decode, norm: NAVAJO.norm
  });

  // ------------------------------------------------------------ teleprinter codes
  // Baudot, continental version (later ITA1), bits I–V in the order of
  // Baudot's five keys (Wikipedia, "Baudot code", Europe column).
  var BD_L = { A: '10000', 'É': '11000', E: '01000', I: '01100', O: '11100', U: '10100', Y: '00100', B: '00110', C: '10110', D: '11110',
    F: '01110', G: '01010', H: '11010', J: '10010', K: '10011', L: '11011', M: '01011', N: '01111', P: '11111', Q: '10111', R: '00111',
    S: '00101', T: '10101', V: '11101', W: '01101', X: '01001', Z: '11001' };
  var BD_F = { '1': '10000', '&': '11000', '2': '01000', 'º': '01100', '5': '11100', '4': '10100', '3': '00100', '8': '00110', '9': '10110',
    '0': '11110', '7': '01010', '6': '10010', '(': '10011', '=': '11011', ')': '01011', '№': '01111', '%': '11111', '/': '10111', '-': '00111',
    ';': '00101', '!': '10101', "'": '11101', '?': '01101', ',': '01001', ':': '11001', '.': '10001' };
  var BD_LB = U.invert(BD_L), BD_FB = U.invert(BD_F);
  var LET_BLANK = '00001', FIG_BLANK = '00010';
  function hasBaudot(c) { return BD_L[c] != null || BD_F[c] != null; }
  // Text a teleprinter code carries: carried characters, other whitespace
  // becomes a space, CR is dropped, line breaks stay.
  function teleNorm(ok) {
    return function (t) {
      var cs = chars(t), o = '';
      for (var i = 0; i < cs.length; i++) {
        var c = cs[i];
        if (c === '\n') o += c;
        else if (c === '\r') continue;
        else if (/\s/.test(c)) o += ' ';
        else o += carry(c, ok);
      }
      return o;
    };
  }
  var baudotNorm = teleNorm(hasBaudot);
  CL.add({
    id: 'baudot', name: 'Baudot code', cat: 'codes',
    blurb: "Émile Baudot's 5-unit telegraph code (1870s, later ITA1), continental version, as 5-bit groups.",
    how: "Each character is five on/off units, keyed with five piano-like keys: A is 10000. The letter blank (00001) and figure blank (00010) switch between letters and figures, and give a space when already in that case.",
    tags: 'baudot,ita1,telegraph,5-bit,five unit,teleprinter,emile baudot,continental,binary',
    lossy: 'Capitals; characters missing from the code are dropped', mono: true,
    encode: function (t) {
      var mode = 'L';
      return baudotNorm(t).split('\n').map(function (line) {
        var g = [];
        for (var i = 0; i < line.length; i++) {
          var c = line[i];
          if (c === ' ') g.push(mode === 'L' ? LET_BLANK : FIG_BLANK);
          else if (BD_L[c]) { if (mode !== 'L') { g.push(LET_BLANK); mode = 'L'; } g.push(BD_L[c]); }
          else if (BD_F[c]) { if (mode !== 'F') { g.push(FIG_BLANK); mode = 'F'; } g.push(BD_F[c]); }
        }
        return g.join(' ');
      }).join('\n');
    },
    decode: function (s) {
      var mode = 'L';
      return lines(s).map(function (line) {
        var bits = line.replace(/[^01]/g, ''), o = '';
        for (var i = 0; i + 5 <= bits.length; i += 5) {
          var g = bits.substr(i, 5);
          if (g === '00000' || g === '00011') continue; // idle, erasure
          if (g === LET_BLANK) { if (mode === 'L') o += ' '; mode = 'L'; continue; }
          if (g === FIG_BLANK) { if (mode === 'F') o += ' '; mode = 'F'; continue; }
          o += (mode === 'L' ? BD_LB[g] : BD_FB[g]) || '?';
        }
        return o;
      }).join('\n');
    },
    norm: baudotNorm
  });

  // ITA2 (CCITT 1932), bits 1–5 in the order sent (Wikipedia, "Baudot code",
  // ITA2 table, "LSB on left" column).
  var IT_L = { A: '11000', B: '10011', C: '01110', D: '10010', E: '10000', F: '10110', G: '01011', H: '00101', I: '01100', J: '11010',
    K: '11110', L: '01001', M: '00111', N: '00110', O: '00011', P: '01101', Q: '11101', R: '01010', S: '10100', T: '00001', U: '11100',
    V: '01111', W: '11001', X: '10111', Y: '10101', Z: '10001' };
  var IT_F = { '-': '11000', '?': '10011', ':': '01110', '3': '10000', '8': '01100', '(': '11110', ')': '01001', '.': '00111', ',': '00110',
    '9': '00011', '0': '01101', '1': '11101', '4': '01010', "'": '10100', '5': '00001', '7': '11100', '=': '01111', '2': '11001', '/': '10111',
    '6': '10101', '+': '10001' };
  var IT_LB = U.invert(IT_L), IT_FB = U.invert(IT_F);
  var IT_CR = '00010', IT_LF = '01000', IT_SP = '00100', IT_FIGS = '11011', IT_LTRS = '11111';
  // Figures-case D (who are you?) and J (bell) are controls; F, G, H are left
  // to each country.
  IT_FB['10010'] = IT_FB['11010'] = '';
  var ita2Norm = teleNorm(function (c) { return IT_L[c] != null || IT_F[c] != null; });
  CL.add({
    id: 'ita2', name: 'ITA2 (Murray)', cat: 'codes',
    blurb: 'The 5-bit teleprinter code of telex and radioteletype (ITA2, 1932), after Donald Murray.',
    how: 'Each character is five bits, shown in the order sent. LTRS (11111) and FIGS (11011) switch between letters and figures, so Q (11101) prints 1 after FIGS; a new line is CR LF (00010 01000).',
    tags: 'ita2,murray,baudot,teletype,teleprinter,telex,rtty,5-bit,ccitt,binary',
    lossy: 'Capitals; characters missing from the code are dropped', mono: true,
    encode: function (t) {
      var mode = 'L', out = '';
      ita2Norm(t).split('\n').forEach(function (line, n) {
        if (n) out += (out && out[out.length - 1] !== '\n' ? ' ' : '') + IT_CR + ' ' + IT_LF + '\n';
        var g = [];
        for (var i = 0; i < line.length; i++) {
          var c = line[i];
          if (c === ' ') g.push(IT_SP);
          else if (IT_L[c]) { if (mode !== 'L') { g.push(IT_LTRS); mode = 'L'; } g.push(IT_L[c]); }
          else if (IT_F[c]) { if (mode !== 'F') { g.push(IT_FIGS); mode = 'F'; } g.push(IT_F[c]); }
        }
        out += g.join(' ');
      });
      return out;
    },
    decode: function (s) {
      var bits = str(s).replace(/[^01]/g, ''), o = '', mode = 'L', cr = false;
      for (var i = 0; i + 5 <= bits.length; i += 5) {
        var g = bits.substr(i, 5), was = cr;
        cr = false;
        if (g === '00000') continue;
        if (g === IT_LTRS) mode = 'L';
        else if (g === IT_FIGS) mode = 'F';
        else if (g === IT_SP) o += ' ';
        else if (g === IT_CR) { o += '\n'; cr = true; }
        else if (g === IT_LF) { if (!was) o += '\n'; }
        else { var v = mode === 'L' ? IT_LB[g] : IT_FB[g]; o += v != null ? v : '?'; }
      }
      return o;
    },
    norm: ita2Norm
  });

  // ------------------------------------------------------------ Wabun
  // Wikipedia, "Wabun code" (chart in iroha order, Japanese Radio Station
  // Operation Regulations). Digits use the international Morse codes.
  var WABUN = {
    'イ': '.-', 'ロ': '.-.-', 'ハ': '-...', 'ニ': '-.-.', 'ホ': '-..', 'ヘ': '.', 'ト': '..-..', 'チ': '..-.', 'リ': '--.', 'ヌ': '....',
    'ル': '-.--.', 'ヲ': '.---', 'ワ': '-.-', 'カ': '.-..', 'ヨ': '--', 'タ': '-.', 'レ': '---', 'ソ': '---.', 'ツ': '.--.', 'ネ': '--.-',
    'ナ': '.-.', 'ラ': '...', 'ム': '-', 'ウ': '..-', 'ヰ': '.-..-', 'ノ': '..--', 'オ': '.-...', 'ク': '...-', 'ヤ': '.--', 'マ': '-..-',
    'ケ': '-.--', 'フ': '--..', 'コ': '----', 'エ': '-.---', 'テ': '.-.--', 'ア': '--.--', 'サ': '-.-.-', 'キ': '-.-..', 'ユ': '-..--',
    'メ': '-...-', 'ミ': '..-.-', 'シ': '--.-.', 'ヱ': '.--..', 'ヒ': '--..-', 'モ': '-..-.', 'セ': '.---.', 'ス': '---.-', 'ン': '.-.-.',
    '゛': '..', '゜': '..--.', 'ー': '.--.-', '、': '.-.-.-', '。': '.-.-..', '（': '-.--.-', '）': '.-..-.'
  };
  for (var dg = 0; dg < 10; dg++) WABUN[dg] = MORSE[dg];
  var WABUN_BACK = U.invert(WABUN);
  var VOICED = {}, HALF = {}, SMALL = {};
  (function () {
    var b = 'カキクケコサシスセソタチツテトハヒフヘホウ', v = 'ガギグゲゴザジズゼゾダヂヅデドバビブベボヴ', i;
    for (i = 0; i < b.length; i++) VOICED[v[i]] = b[i];
    for (i = 0; i < 5; i++) HALF['パピプペポ'[i]] = 'ハヒフヘホ'[i];
    var s = 'ァィゥェォャュョッヮヵヶ', f = 'アイウエオヤユヨツワカケ';
    for (i = 0; i < s.length; i++) SMALL[s[i]] = f[i];
  })();
  var VOICE_OF = U.invert(VOICED), HALF_OF = U.invert(HALF);
  // Romaji → katakana: Hepburn, Kunrei and Nihon-shiki spellings.
  var ROMA = {}, KANA_ROMA = {};
  (function () {
    var rows = { '': 'アイウエオ', k: 'カキクケコ', s: 'サシスセソ', t: 'タチツテト', n: 'ナニヌネノ', h: 'ハヒフヘホ', m: 'マミムメモ',
      r: 'ラリルレロ', g: 'ガギグゲゴ', z: 'ザジズゼゾ', d: 'ダヂヅデド', b: 'バビブベボ', p: 'パピプペポ' };
    for (var c in rows) for (var i = 0; i < 5; i++) { ROMA[c + 'aiueo'[i]] = rows[c][i]; KANA_ROMA[rows[c][i]] = c + 'aiueo'[i]; }
    var more = { ya: 'ヤ', yu: 'ユ', yo: 'ヨ', wa: 'ワ', wi: 'ヰ', we: 'ヱ', wo: 'ヲ', shi: 'シ', chi: 'チ', tsu: 'ツ', fu: 'フ', ji: 'ジ', vu: 'ヴ' };
    for (var m in more) { ROMA[m] = more[m]; KANA_ROMA[more[m]] = m; }
    ROMA.dzu = 'ヅ'; KANA_ROMA['ヂ'] = 'ji'; KANA_ROMA['ヅ'] = 'zu'; KANA_ROMA['ン'] = 'n';
    var y = { ky: 'キ', gy: 'ギ', sh: 'シ', sy: 'シ', j: 'ジ', jy: 'ジ', zy: 'ジ', ch: 'チ', ty: 'チ', cy: 'チ', dy: 'ヂ', ny: 'ニ', hy: 'ヒ',
      by: 'ビ', py: 'ピ', my: 'ミ', ry: 'リ' };
    for (var k in y) { ROMA[k + 'a'] = y[k] + 'ャ'; ROMA[k + 'u'] = y[k] + 'ュ'; ROMA[k + 'o'] = y[k] + 'ョ'; }
    var ext = { she: 'シェ', che: 'チェ', je: 'ジェ', fa: 'ファ', fi: 'フィ', fe: 'フェ', fo: 'フォ' };
    for (var e in ext) ROMA[e] = ext[e];
    var p = { 'ー': '-', '、': ',', '。': '.', '（': '(', '）': ')' };
    for (var q in p) KANA_ROMA[q] = p[q];
  })();
  var YOON = { 'キ': 'ky', 'ギ': 'gy', 'シ': 'sh', 'ジ': 'j', 'チ': 'ch', 'ヂ': 'j', 'ニ': 'ny', 'ヒ': 'hy', 'ビ': 'by', 'ピ': 'py', 'ミ': 'my', 'リ': 'ry' };
  var Y_VOWEL = { 'ヤ': 'a', 'ユ': 'u', 'ヨ': 'o' };
  var VOWEL = { a: 1, i: 1, u: 1, e: 1, o: 1 };
  var ASCII_JA = { ',': '、', '.': '。', '(': '（', ')': '）' };
  function isKana(c) { return c >= 'ァ' && c <= 'ヺ'; }
  // One romaji word (kana are taken as they are) → katakana; anything that
  // isn't romaji is dropped.
  function toKana(word) {
    var s = str(word).normalize('NFC').toLowerCase()
      .replace(/[āâ]/g, 'aa').replace(/[īî]/g, 'ii').replace(/[ūû]/g, 'uu').replace(/[ēê]/g, 'ee').replace(/[ōô]/g, 'ou')
      .replace(/[À-ɏ]/g, function (c) { return c.normalize('NFD').replace(MARKS, ''); })
      .replace(/[’‘]/g, "'");
    var out = '', i = 0;
    function last() { return out[out.length - 1] || ''; }
    function at(j) {
      for (var n = 3; n > 0; n--) { var k = ROMA[s.substr(j, n)]; if (k) return [k, n]; }
      return null;
    }
    while (i < s.length) {
      var c = s[i], nx = s[i + 1] || '', m;
      if (c >= 'ぁ' && c <= 'ゖ') c = String.fromCharCode(c.charCodeAt(0) + 0x60); // hiragana → katakana
      if (isKana(c) || c === '、' || c === '。' || c === '（' || c === '）') { out += c; i++; continue; }
      if (c === 'ー' || c === '-') { if (isKana(last())) out += 'ー'; i++; continue; }
      if (c >= '0' && c <= '9') { out += c; i++; continue; }
      if (ASCII_JA[c]) { out += ASCII_JA[c]; i++; continue; }
      if (c === 'n' && !VOWEL[nx] && !(nx === 'y' && at(i))) {
        // n' and a lone n are ン; "nn" before a consonant or the end is one ン
        out += 'ン';
        i += nx === "'" || (nx === 'n' && !VOWEL[s[i + 2] || ''] && s[i + 2] !== 'y') ? 2 : 1;
        continue;
      }
      if (c === 'm' && (nx === 'b' || nx === 'p' || nx === 'm')) { out += 'ン'; i++; continue; } // Hepburn shimbun
      if (/[bcdfghjkpqrstvwxz]/.test(c) && (nx === c || (c === 't' && nx === 'c' && s[i + 2] === 'h')) && at(i + 1)) { out += 'ッ'; i++; continue; }
      if ((m = at(i))) { out += m[0]; i += m[1]; continue; }
      i++;
    }
    return out;
  }
  // Katakana → Wabun signs: small kana go full size (Wabun has no small
  // kana) and voiced kana become the plain kana plus ゛ or ゜.
  function wabunUnits(k) {
    var out = [];
    for (var i = 0; i < k.length; i++) {
      var c = k[i];
      if (WABUN[c]) out.push(c);
      else if (SMALL[c]) out.push(SMALL[c]);
      else if (VOICED[c]) out.push(VOICED[c], '゛');
      else if (HALF[c]) out.push(HALF[c], '゜');
    }
    return out;
  }
  function wabunCompose(u) {
    var out = [];
    for (var i = 0; i < u.length; i++) {
      var c = u[i];
      if (c === '゛' || c === '゜') {
        var p = out.length - 1, v = p >= 0 && (c === '゛' ? VOICE_OF : HALF_OF)[out[p]];
        if (v) out[p] = v;
      } else out.push(c);
    }
    return out;
  }
  // Full-size katakana → romaji. Wabun can't mark small ャュョ, so ヤ ユ ヨ after
  // an i-row kana are read as one syllable (キヨ → kyo).
  function romanize(k) {
    var out = '';
    for (var i = 0; i < k.length; i++) {
      var c = k[i], nx = k[i + 1] || '';
      if (YOON[c] && Y_VOWEL[nx]) { out += YOON[c] + Y_VOWEL[nx]; i++; continue; }
      if (c === 'ン') { out += /[アイウエオヤユヨ]/.test(nx) ? "n'" : 'n'; continue; }
      out += KANA_ROMA[c] != null ? KANA_ROMA[c] : c;
    }
    return out;
  }
  CL.add({
    id: 'wabun', name: 'Wabun code', cat: 'codes',
    blurb: 'Japanese Morse code: romaji is turned into katakana and each kana gets its own dot-dash sign.',
    how: 'Konnichiwa becomes コンニチワ, sent as ---- .-.-. -.-. ..-. -.- (one sign per kana). A voiced kana is the plain kana plus a ゛ sign (ga is ka .-.. then ..); decoding turns the kana back into romaji.',
    tags: 'wabun,japanese,morse,kana,katakana,romaji,telegraph,iroha',
    lossy: 'Only romaji (or kana) survives, returned as romaji; Wabun has no small kana, so kitte comes back kitsute and kiyo as kyo',
    mono: true,
    encode: function (t) {
      return byWords(t, function (w) { return wabunUnits(toKana(w)).map(function (u) { return WABUN[u]; }).join(' '); }, ' / ');
    },
    decode: function (s) {
      return lines(s).map(function (line) {
        return dotWords(line).map(function (codes) {
          return romanize(wabunCompose(codes.map(function (c) { return WABUN_BACK[c] || '?'; })));
        }).filter(Boolean).join(' ');
      }).join('\n');
    },
    norm: function (t) { return byWords(t, function (w) { return romanize(wabunCompose(wabunUnits(toKana(w)))); }, ' '); }
  });

  // ------------------------------------------------------------ Braille
  // English Braille Grade 1 letters; capital, number and grade 1 indicators
  // and punctuation as in Unified English Braille.
  function cell(dots) { var v = 0; for (var i = 0; i < dots.length; i++) v |= 1 << (+dots[i] - 1); return String.fromCharCode(0x2800 + v); }
  var BR_LET = {}, BR_LET_BACK = {};
  '1 12 14 145 15 124 1245 125 24 245 13 123 134 1345 135 1234 12345 1235 234 2345 136 1236 2456 1346 13456 1356'.split(' ').forEach(function (d, i) {
    var l = String.fromCharCode(97 + i);
    BR_LET[l] = cell(d); BR_LET_BACK[cell(d)] = l;
  });
  var BR_CAP = cell('6'), BR_CAPS = BR_CAP + BR_CAP, BR_CAPS3 = BR_CAPS + BR_CAP, BR_CAPEND = BR_CAP + cell('3');
  var BR_NUM = cell('3456'), BR_G1 = cell('56');
  var BR_SYM = { ',': '2', ';': '23', ':': '25', '.': '256', '!': '235', '?': '236', "'": '3', '-': '36', '"': '6 2356', '(': '5 126',
    ')': '5 345', '/': '456 34', '–': '6 36', '—': '5 6 36' };
  for (var sym in BR_SYM) BR_SYM[sym] = BR_SYM[sym].split(' ').map(cell).join('');
  var BR_SYM_BACK = U.invert(BR_SYM);
  function isBrailleCell(c) { var n = c.charCodeAt(0); return n >= 0x2800 && n <= 0x28ff; }
  function brailleEncode(text) {
    var cs = chars(text), caps = [], out = '', num = false, capsOn = false, i, j, k;
    // A word whose letters (two or more) are all capitals gets ⠠⠠ once.
    for (i = 0; i < cs.length; i = j) {
      for (j = i; j < cs.length && !/\s/.test(cs[j]); j++);
      var up = 0, lo = 0;
      for (k = i; k < j; k++) { if (/^[A-Z]$/.test(cs[k])) up++; else if (/^[a-z]$/.test(cs[k])) lo++; }
      for (k = i; k < j; k++) caps[k] = up >= 2 && !lo;
      if (j === i) j++;
    }
    for (i = 0; i < cs.length; i++) {
      var c = cs[i];
      if (/\s/.test(c)) { out += c; num = capsOn = false; continue; }
      if (isBrailleCell(c)) continue;
      if (c >= '0' && c <= '9') { if (!num) out += BR_NUM; num = true; out += BR_LET['jabcdefghi'[+c]]; continue; }
      if (num && (c === ',' || c === '.')) { out += BR_SYM[c]; continue; } // numeric mode runs on through 1,000 and 3.14
      if (/^[A-Za-z]$/.test(c)) {
        var lc = c.toLowerCase(), pre = '';
        if (c !== lc) { if (!caps[i]) pre = BR_CAP; else if (!capsOn) { pre = BR_CAPS; capsOn = true; } }
        if (num && !pre && lc <= 'j') pre = BR_G1; // a–j right after a number would read as digits
        out += pre + BR_LET[lc]; num = false; continue;
      }
      num = false;
      out += BR_SYM[c] || c;
    }
    return out;
  }
  function brailleDecode(input) {
    var s = str(input), out = '', num = false, capNext = false, capWord = false, capPass = false;
    for (var i = 0; i < s.length;) {
      var c = s[i], t3 = s.substr(i, 3), t2 = s.substr(i, 2);
      if (c === '⠀' || /\s/.test(c)) { out += c === '⠀' ? ' ' : c; num = capNext = capWord = false; i++; continue; }
      if (!isBrailleCell(c)) { out += c; num = capNext = false; i++; continue; }
      if (t3 === BR_CAPS3) { capPass = true; num = false; i += 3; continue; }
      if (t3.length === 3 && BR_SYM_BACK[t3]) { out += BR_SYM_BACK[t3]; num = capNext = false; i += 3; continue; }
      if (t2 === BR_CAPS) { capWord = true; num = false; i += 2; continue; }
      if (t2 === BR_CAPEND) { capWord = capPass = false; i += 2; continue; }
      if (t2.length === 2 && BR_SYM_BACK[t2]) { out += BR_SYM_BACK[t2]; num = capNext = false; i += 2; continue; }
      i++;
      if (c === BR_NUM) { num = true; continue; }
      if (c === BR_G1) { num = false; continue; }
      if (c === BR_CAP) { capNext = true; num = false; continue; }
      var l = BR_LET_BACK[c];
      if (l) {
        if (num && !capNext && l <= 'j') out += String((l.charCodeAt(0) - 96) % 10);
        else { out += capNext || capWord || capPass ? l.toUpperCase() : l; num = false; }
        capNext = false; continue;
      }
      if (!(num && (c === BR_SYM[','] || c === BR_SYM['.']))) num = false;
      out += BR_SYM_BACK[c] || '?';
      capNext = false;
    }
    return out;
  }
  CL.add({
    id: 'braille', name: 'Braille', cat: 'codes',
    blurb: 'English Braille, Grade 1: one six-dot cell per letter, with capital and number signs.',
    how: 'Each letter is a pattern of raised dots in a 2×3 cell: a is ⠁, b is ⠃. The capital sign ⠠ marks a capital (⠠⠠ a whole word), and the number sign ⠼ turns a–j into the digits 1–0.',
    tags: 'braille,blind,tactile,dots,ueb,unified english braille,grade 1,louis braille',
    lossy: 'Characters with no Braille sign pass through as print; Braille cells already in the text are dropped',
    encode: brailleEncode, decode: brailleDecode,
    norm: function (t) { return chars(t).filter(function (c) { return !isBrailleCell(c); }).join(''); }
  });

  // ------------------------------------------------------------ numbers & keypads
  CL.add({
    id: 'a1z26', name: 'A1Z26', cat: 'codes',
    blurb: 'Letters as numbers: A = 1, B = 2 … Z = 26.',
    how: 'Each letter becomes its place in the alphabet, with dashes between letters and a slash between words: HELLO WORLD is 8-5-12-12-15 / 23-15-18-12-4.',
    tags: 'a1z26,a=1,numbers,alphabet position,letter numbers,puzzle,geocaching',
    lossy: 'Letters only, in capitals', mono: true,
    encode: function (t) {
      return byWords(t, function (w) {
        var cs = chars(w), out = [];
        for (var i = 0; i < cs.length; i++) { var l = carry(cs[i], isLetter); for (var j = 0; j < l.length; j++) out.push(l.charCodeAt(j) - 64); }
        return out.join('-');
      }, ' / ');
    },
    decode: function (s) {
      return lines(s).map(function (line) {
        // Words: split on "/", else on spaces when letters are joined by "-",
        // else spaces separate letters.
        var ws = /[\/|\\]/.test(line) ? slashWords(line) : /\d-\d/.test(line) ? line.split(/\s+/) : [line];
        return ws.map(function (w) {
          var ns = w.match(/\d+/g) || [], o = '';
          for (var i = 0; i < ns.length; i++) { var v = parseInt(ns[i], 10); o += v >= 1 && v <= 26 ? ALPHA[v - 1] : '?'; }
          return o;
        }).filter(Boolean).join(' ');
      }).join('\n');
    },
    norm: carriedWords(isLetter)
  });
  CL.add({
    id: 'ascii-codes', name: 'ASCII codes', cat: 'codes',
    blurb: 'Each character as its decimal code: ASCII, and the Unicode code point beyond it.',
    how: 'A is 65, a is 97 and a space is 32; characters past ASCII use their Unicode number, so é is 233 and 🙂 is 128578.',
    tags: 'ascii,decimal,character code,code point,unicode,numbers,charcode',
    mono: true,
    encode: function (t) { return chars(t).map(function (c) { return c.codePointAt(0); }).join(' '); },
    decode: function (s) {
      var ns = str(s).match(/\d+/g) || [], out = '';
      for (var i = 0; i < ns.length; i++) { var v = Number(ns[i]); out += v <= 0x10ffff ? String.fromCodePoint(v) : '�'; }
      return out;
    }
  });

  // ITU E.161 keypad. Multi-tap cycles through the key's letters, then its
  // digit, as on most phones; key 1 holds common punctuation.
  var KEYS = { 2: 'ABC', 3: 'DEF', 4: 'GHI', 5: 'JKL', 6: 'MNO', 7: 'PQRS', 8: 'TUV', 9: 'WXYZ' };
  var KEY_OF = {}, TAPS = {}, CYCLE = { 0: ' 0', 1: '.,?!1' };
  (function () {
    for (var k in KEYS) { CYCLE[k] = KEYS[k] + k; for (var i = 0; i < KEYS[k].length; i++) KEY_OF[KEYS[k][i]] = k; }
    for (var d in CYCLE) for (var j = 0; j < CYCLE[d].length; j++) if (CYCLE[d][j] !== ' ') TAPS[CYCLE[d][j]] = repeat(d, j + 1);
  })();
  var T9_PUNCT = { '.': 1, ',': 1, '?': 1, '!': 1, "'": 1, '-': 1, '@': 1, ':': 1, ';': 1, '"': 1 };
  CL.add({
    id: 't9', name: 'T9 keypad', cat: 'codes',
    blurb: 'Phone keypad with T9 predictive text: one key press per letter, so HELLO is 43556.',
    how: 'Each letter becomes the key it sits on (ABC on 2, DEF on 3 … WXYZ on 9), punctuation is 1 and a space is 0. The phone guessed the word from its dictionary.',
    tags: 't9,phone,keypad,predictive text,texting,sms,nokia,digits',
    oneWay: 'Many words share the same keys (4663 is good, home and gone); only a dictionary can choose.',
    mono: true,
    encode: function (t) {
      return byWords(t, function (w) {
        var cs = chars(w), o = '';
        for (var i = 0; i < cs.length; i++) {
          var l = carry(cs[i], function (c) { return KEY_OF[c] != null || (c >= '0' && c <= '9') || T9_PUNCT[c] != null; });
          for (var j = 0; j < l.length; j++) o += KEY_OF[l[j]] || (T9_PUNCT[l[j]] ? '1' : l[j]);
        }
        return o;
      }, '0');
    }
  });
  var hasTap = has(TAPS);
  CL.add({
    id: 'multitap', name: 'Phone multi-tap', cat: 'codes',
    blurb: 'Old-school phone texting: press a key once, twice or three times for each letter.',
    how: 'Each letter is its key pressed once per step along the key: H is 44, the second letter on 4, so HELLO is 44 33 555 555 666; a space is 0. Pressing past the letters gives the digit (2 is 2222).',
    tags: 'multitap,multi-tap,phone,keypad,texting,sms,nokia,feature phone',
    lossy: 'Capitals; only letters, digits and . , ? ! survive', mono: true,
    encode: function (t) {
      return byWords(t, function (w) {
        var cs = chars(w), out = [];
        for (var i = 0; i < cs.length; i++) { var l = carry(cs[i], hasTap); for (var j = 0; j < l.length; j++) out.push(TAPS[l[j]]); }
        return out.join(' ');
      }, ' 0 ');
    },
    decode: function (s) {
      return lines(s).map(function (line) {
        var runs = line.match(/(\d)\1*/g) || [], o = '';
        for (var i = 0; i < runs.length; i++) {
          var cyc = CYCLE[runs[i][0]], n = runs[i].length;
          while (n > 0) { var k = Math.min(n, cyc.length); o += cyc[k - 1]; n -= k; }
        }
        return o;
      }).join('\n');
    },
    norm: carriedWords(hasTap)
  });
})(globalThis.CipherLab);
