/* Known-answer vectors for the classic family (cl-classic.js), plus table
 * sanity checks and a randomized round-trip / messy-input sweep.
 * Not loaded by the app. Run: node txt/widgets/cipherlab/cl-classic.test.js */
'use strict';
var path = require('path');
require(path.join(__dirname, 'cl-core.js'));
require(path.join(__dirname, 'cl-classic.js'));
var CL = globalThis.CipherLab;

var passed = 0, failed = 0;
function eq(name, got, want) {
  if (got === want) { passed++; return; }
  failed++;
  console.error('FAIL ' + name + '\n  want ' + JSON.stringify(want) + '\n  got  ' + JSON.stringify(got));
}
function enc(id, input, want) { eq(id + ' encode ' + JSON.stringify(input), CL.get(id).encode(input), want); }
function dec(id, input, want) { eq(id + ' decode ' + JSON.stringify(input), CL.get(id).decode(input), want); }

// ---------------------------------------------------------------- classical
enc('atbash', 'wizard', 'draziw');
enc('atbash', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'ZYXWVUTSRQPONMLKJIHGFEDCBA');
enc('atbash', 'Hello, World!', 'Svool, Dliow!');
// ROT13 / ROT47: Wikipedia examples
enc('rot13', 'Why did the chicken cross the road?', 'Jul qvq gur puvpxra pebff gur ebnq?');
dec('rot13', 'Gb trg gb gur bgure fvqr!', 'To get to the other side!');
enc('rot47', 'The Quick Brown Fox Jumps Over The Lazy Dog.', '%96 "F:4< qC@H? u@I yF>AD ~G6C %96 {2KJ s@8]');
enc('rot47', 'Hello, World!', 'w6==@[ (@C=5P');
// Caesar, shift 3 (Suetonius' VENI VIDI VICI; the pangram as in most textbooks)
enc('caesar', 'VENI VIDI VICI', 'YHQL YLGL YLFL');
enc('caesar', 'THE QUICK BROWN FOX JUMPS OVER THE LAZY DOG', 'WKH TXLFN EURZQ IRA MXPSV RYHU WKH ODCB GRJ');
dec('caesar', 'abc xyz', 'xyz uvw');
// Trithemius: row n of the tabula recta for the nth letter
enc('trithemius', 'AAAAAAAAAAAAAAAAAAAAAAAAAAA', 'ABCDEFGHIJKLMNOPQRSTUVWXYZA');
enc('trithemius', 'HELLO', 'HFNOS');
enc('trithemius', 'a, b!', 'a, c!');
// Baconian, 26-letter table: A = AAAAA, J = ABAAB, U = BABAA, V = BABAB, Z = BBAAB
enc('baconian', 'A J U V Z', 'AAAAA / ABAAB / BABAA / BABAB / BBAAB');
enc('baconian', 'Hi!', 'AABBB ABAAA');
dec('baconian', 'aabbbaabaaababbababbabbba', 'HELLO');
dec('baconian', '00111 00100 / 01011 01011 01110', 'HE LLO');
// Polybius (I/J share 24)
enc('polybius', 'HELLO', '23 15 31 31 34');
enc('polybius', 'Jazz, man', '24 11 55 55 / 32 11 33');
dec('polybius', '2315313134', 'HELLO');
dec('polybius', ' 23-15, 31 (31) 34 / 52', 'HELLO W');
// Tap code (rows A F L Q V; K = C)
enc('tap', 'WATER', '..... ..  . .  .... ....  . .....  .... ..');
enc('tap', 'kick', '. ...  .. ....  . ...  . ...');
dec('tap', '••••• •• • • •••• •••• • ••••• •••• ••', 'WATER');
dec('tap', '52 11 44 15 42', 'WATER');
// Gold-Bug: Kidd's cryptogram exactly as printed (Project Gutenberg #2147)
var KIDD = '53‡‡†305))6*;4826)4‡.)4‡);806*;48†8¶60))85;1‡(;:‡*8†83(88)5*†\n' +
  ';46(;88*96*?;8)*‡(;485);5*†2:*‡(;4956*2(5*—4)8¶8*;4069285);)\n' +
  '6†8)4‡‡;1(‡9;48081;8:8‡1;48†85;4)485†528806*81(‡9;48;(88;4(‡?3\n' +
  '4;48)4‡;161;:188;‡?;';
var KIDD_PLAIN = 'agoodglassinthebishopshostelinthedevilsseatfortyonedegreesandthirteenminutesnortheastandbynorthmainbranchseventhlimbeastsideshootfromthelefteyeofthedeathsheadabeelinefromthetreethroughtheshotfiftyfeetout';
eq('goldbug decodes Kidd', CL.get('goldbug').decode(KIDD).replace(/\n/g, ''), KIDD_PLAIN);
eq('goldbug encodes Kidd', CL.get('goldbug').encode(KIDD_PLAIN), KIDD.replace(/\n/g, ''));
enc('goldbug', 'A good glass', '5 3‡‡† 305))');
enc('goldbug', 'Jack wins 7 QUIZ-zones!', 'J5—k w6*)  Q?6Zz‡*8)!');
dec('goldbug', '53‡‡† 2-, 2–', 'agood bc, bc');

// ---------------------------------------------------------------- Morse
enc('morse', 'SOS', '... --- ...');
enc('morse', 'paris', '.--. .- .-. .. ...');
enc('morse', 'Hi, 10 @ É!', '.... .. --..-- / .---- ----- / .--.-. / ..-.. -.-.--');
enc('morse', 'Ünï × ’', '..- -. .. / -..- / .----.');
dec('morse', '•••  −−−  •••', 'SOS');
dec('morse', '.... . .-.. .-.. ---   .-- --- .-. .-.. -..', 'HELLO WORLD');
dec('morse', '..../.|.-..', 'H E L');
dec('morse', '...---... ......', '??');
enc('signal-flash', 'A', '▄ ▄▄▄');
enc('signal-flash', 'EE', '▄   ▄');
enc('signal-flash', 'E e', '▄       ▄');
enc('signal-flash', 'SOS', '▄ ▄ ▄   ▄▄▄ ▄▄▄ ▄▄▄   ▄ ▄ ▄');
dec('signal-flash', '█ ███   ███ █ █ █ / ███ ███', 'AB M');
dec('signal-flash', '=.===...===.=.=.=.......===.===', 'AB M');

// ---------------------------------------------------------------- spelling alphabets
enc('nato', 'SOS', 'SIERRA OSCAR SIERRA');
enc('nato', 'Jax 1990', 'JULIETT ALFA X-RAY / ONE NINE NINE ZERO');
dec('nato', 'alpha, Juliet  bravo / x ray niner tree', 'AJB X93');
dec('nato', 'Hotel-Echo-Lima-Lima-Oscar Whisky-Oscar-Romeo-Lima-Delta', 'HELLO WORLD');
// FAA AIM TBL 4-2-7
enc('icao', 'AB', 'AL-FAH BRAH-VOH');
enc('icao', 'QU 3590', 'KEH-BECK YOU-NEE-FORM / TREE FIFE NIN-ER ZEE-RO');
dec('icao', 'al fah brah voh / nin er fife ze-ro', 'AB 950');
dec('icao', 'SHAR-LEE OO-NEE-FORM HOH-TELL', 'CUH');
// Navajo Code Talkers' Dictionary (1945); the cia.gov puzzles and answers
enc('navajo', 'Navy', 'TSAH WOL-LA-CHEE A-KEH-DI-GLINI TSAH-AS-ZIH');
dec('navajo', 'Ne-Zhoni-Lin-Tkin-Ah-Jad-Tkin-Ne-Zhoni Ah-Ya-Tsinne-A-Kha-Lin-A-Chin-Klesh-D-Ah-A-Kha-A-Chin', 'PHILIP JOHNSTON');
dec('navajo', 'Tkin-Gloe-lh-A-Kha Ah-Ya-Tsinne-Tkin-Tsin-Tliti-Tse-Nill', 'IWO JIMA');
dec('navajo', 'be la sana shush moasi be dzeh / ma-e jeha lin', 'ABCDE FGH');
dec('navajo', 'KLIZZIE KLIZZIE YAZZIE DIBEH DIBEH-YAZZIE TSAH TSAH AS ZIH', 'GKSLNY');

// ---------------------------------------------------------------- teleprinter codes
// Baudot (continental): Wikipedia's table, bits I–V
enc('baudot', 'A', '10000');
enc('baudot', 'Été', '11000 10101 11000');
enc('baudot', 'Y 3', '00100 00001 00010 00100');
enc('baudot', '1 2', '00010 10000 00010 01000');
enc('baudot', 'PARIS 1874.', '11111 10000 00111 01100 00101 00001 00010 10000 00110 01010 10100 10001');
dec('baudot', '1111110000 00111-01100-00101 xx', 'PARIS');
// ITA2: Wikipedia's ITA2 table, bits 1–5 in sending order ("RY" test pattern)
enc('ita2', 'RYRY', '01010 10101 01010 10101');
enc('ita2', 'A1-b', '11000 11011 11101 11000 11111 10011');
enc('ita2', 'A\nB', '11000 00010 01000\n10011');
dec('ita2', '11000 00010 01000 10011 01000 11011 01110', 'A\nB\n:');
dec('ita2', '0010110000010010100100011', 'HELLO');

// ---------------------------------------------------------------- Wabun
// Wikipedia "Wabun code" chart
enc('wabun', 'iroha', '.- .-.- -...');
enc('wabun', 'ga pa', '.-.. .. / -... ..--.');
enc('wabun', 'konnichiwa', '---- .-.-. -.-. ..-. -.-');
enc('wabun', 'kyōto, 1964', '-.-.. -- ..- ..-.. .-.-.- / .---- ----. -.... ....-');
enc('wabun', 'ごはん', '---- .. -... .-.-.');
dec('wabun', '---- .-.-. -.-. ..-. -.-', 'konnichiwa');
dec('wabun', '-.-.. -- ..-.. / .-.. .. .--. ---- ..-', 'kyoto gatsukou');
dec('wabun', '. .-.-. .-- .-.-.', "hen'yan");
eq('wabun norm', CL.get('wabun').norm('Shimbun desu. Tōkyō-to, sushi! hello'), 'shinbun desu. toukyou-to, sushi heo');

// ---------------------------------------------------------------- Braille (UEB, Grade 1)
enc('braille', 'Hello, World!', '⠠⠓⠑⠇⠇⠕⠂ ⠠⠺⠕⠗⠇⠙⠖');
enc('braille', 'abc xyz', '⠁⠃⠉ ⠭⠽⠵');
enc('braille', 'HELLO 123', '⠠⠠⠓⠑⠇⠇⠕ ⠼⠁⠃⠉');
enc('braille', '1,000 3.14 1a 1A 2x', '⠼⠁⠂⠚⠚⠚ ⠼⠉⠲⠁⠙ ⠼⠁⠰⠁ ⠼⠁⠠⠁ ⠼⠃⠭');
enc('braille', '"(it\'s) a/b – c?"', '⠠⠶⠐⠣⠊⠞⠄⠎⠐⠜ ⠁⠸⠌⠃ ⠠⠤ ⠉⠦⠠⠶');
dec('braille', '⠠⠓⠑⠇⠇⠕⠀⠠⠠⠺⠕⠗⠇⠙', 'Hello WORLD');
dec('braille', '⠠⠠⠠⠁⠃ ⠉⠠⠄⠙', 'AB Cd');

// ---------------------------------------------------------------- numbers & keypads
enc('a1z26', 'Hello World', '8-5-12-12-15 / 23-15-18-12-4');
enc('a1z26', 'A-Z', '1-26');
dec('a1z26', '8 5 12 12 15', 'HELLO');
dec('a1z26', '8-5-12-12-15 23-15-18-12-4', 'HELLO WORLD');
dec('a1z26', '8,5,12,12,15 / 27 0', 'HELLO ??');
enc('ascii-codes', 'Hi!', '72 105 33');
enc('ascii-codes', 'é 🙂\n', '233 32 128578 10');
dec('ascii-codes', '72,105;33  0x', 'Hi!\u0000');
dec('ascii-codes', '9999999', '�');
// ITU E.161 keypad
enc('t9', 'HELLO', '43556');
enc('t9', 'good home gone', '46630466304663');
enc('t9', 'Hi, you!', '44109681');
eq('t9 is one-way', !CL.get('t9').decode && !!CL.get('t9').oneWay, true);
enc('multitap', 'HELLO', '44 33 555 555 666');
enc('multitap', 'Hi 2 u?', '44 444 0 2222 0 88 111');
dec('multitap', '44 33 555  555 666 0 9 666 777 555 3', 'HELLO WORLD');
dec('multitap', '7777 777777', 'S7P');

// ---------------------------------------------------------------- tables
function unique(name, map) {
  var seen = {}, dup = [];
  Object.keys(map).forEach(function (k) { if (seen[map[k]]) dup.push(k + '/' + seen[map[k]]); seen[map[k]] = k; });
  eq(name + ' codes are unique', dup.join(', '), '');
}
var morse = {};
'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,:?\'-/()"=+@É!&;_$'.split('').forEach(function (c) { morse[c] = CL.get('morse').encode(c); });
unique('Morse', morse);
eq('Morse covers 55 signs', Object.keys(morse).filter(function (k) { return morse[k]; }).length, 55);
var wabun = {};
'イロハニホヘトチリヌルヲワカヨタレソツネナラムウヰノオクヤマケフコエテアサキユメミシヱヒモセスン0123456789'.split('').forEach(function (c) { wabun[c] = CL.get('wabun').encode(c); });
unique('Wabun', wabun);
eq('Wabun covers every kana', Object.keys(wabun).filter(function (k) { return !wabun[k]; }).join(''), '');
['baudot', 'ita2'].forEach(function (id) {
  var L = {}, F = {};
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach(function (c) { L[c] = CL.get(id).encode(c); });
  unique(id + ' letters', L);
  '0123456789'.split('').forEach(function (c) { F[c] = CL.get(id).encode(c); });
  unique(id + ' figures', F);
});
// Spelling alphabets: every pair of encoded letters reads back (greedy
// longest match can't swallow the next word) and every listed word decodes.
['nato', 'icao', 'navajo'].forEach(function (id) {
  var d = CL.get(id), keys = id === 'navajo' ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', bad = [];
  for (var i = 0; i < keys.length; i++) for (var j = 0; j < keys.length; j++) {
    var w = keys[i] + keys[j], e = d.encode(w);
    if (d.decode(e) !== w || d.decode(e.replace(/-/g, ' ')) !== w || d.decode(e.replace(/ /g, '-')) !== w) bad.push(w);
  }
  eq(id + ': all pairs read back, with hyphens or spaces', bad.join(' '), '');
});
var NAVAJO_ALL = 'A WOL-LA-CHEE BE-LA-SANA TSE-NILL|B NA-HASH-CHID SHUSH TOISH-JEH|C MOASI TLA-GIN BA-GOSHI|D BE CHINDI LHA-CHA-EH|E AH-JAH DZEH AH-NAH|F CHUO TSA-E-DONIN-EE MA-E|G AH-TAD KLIZZIE JEHA|H TSE-GAH CHA LIN|I TKIN YEH-HES A-CHI|J TKELE-CHO-G AH-YA-TSINNE YIL-DOI|K JAD-HO-LONI BA-AH-NE-DI-TININ KLIZZIE-YAZZIE|L DIBEH-YAZZIE AH-JAD NASH-DOIE-TSO|M TSIN-TLITI BE-TAS-TNI NA-AS-TSO-SI|N TSAH A-CHIN|O A-KHA TLO-CHIN NE-AHS-JAH|P CLA-GI-AIH BI-SO-DIH NE-ZHONI|Q CA-YEILTH|R GAH DAH-NES-TSA AH-LOSZ|S DIBEH KLESH|T D-AH A-WOH THAN-ZIE|U SHI-DA NO-DA-IH|V A-KEH-DI-GLINI|W GLOE-IH|X AL-NA-AS-DZOH|Y TSAH-AS-ZIH|Z BESH-DO-TLIZ';
var navBad = [], navWords = [], navLetters = '';
NAVAJO_ALL.split('|').forEach(function (row) {
  var p = row.split(' ');
  for (var i = 1; i < p.length; i++) { if (CL.get('navajo').decode(p[i]) !== p[0]) navBad.push(p[i]); navWords.push(p[i]); navLetters += p[0]; }
});
eq('navajo: every dictionary word decodes', navBad.join(' '), '');
eq('navajo: all 64 words in a row', CL.get('navajo').decode(navWords.join(' ')), navLetters);

// ---------------------------------------------------------------- sweep
// Random text: decode(encode(x)) must equal norm(x); garbage must not throw.
var seed = 12345;
function rnd(n) { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % n; }
var POOL = 'aAbBcCdDeEfFgGhHiIjJkKlLmMnNoOpPqQrRsStTuUvVwWxXyYzZ0123456789 .,;:!?\'"-/()@&=+$%_—–†‡¶*#\n\t  éÉüßñō×’ーかがぱっゃアキャンヴ⠁⠠⠼日🙂▄█';
var GARBAGE = '.-/|01AB ab12345▄=•—⠁⠠⠼⠠⠠⠐⠸⠰\n\r\t?*‡;()NIN-ER ALFA WOL-LA-CHEE xyz';
var mine = CL.list().filter(function (d) { return ['atbash', 'rot13', 'rot47', 'caesar', 'trithemius', 'baconian', 'polybius', 'tap', 'goldbug', 'morse', 'signal-flash', 'nato', 'icao', 'navajo', 'baudot', 'ita2', 'wabun', 'braille', 'a1z26', 'ascii-codes', 't9', 'multitap'].indexOf(d.id) >= 0; });
eq('family size', mine.length, 22);
mine.forEach(function (d) {
  var bad = null, i, k, s;
  for (i = 0; i < 300 && !bad; i++) {
    s = '';
    for (k = rnd(40); k > 0; k--) s += Array.from(POOL)[rnd(Array.from(POOL).length)];
    var e = d.encode(s);
    if (e !== d.encode(s)) bad = 'not deterministic for ' + JSON.stringify(s);
    else if (d.decode && !d.fuzzy) {
      var want = d.norm ? d.norm(s) : s, got = d.decode(e);
      if (got !== want) bad = JSON.stringify(s) + ' → ' + JSON.stringify(got) + ', norm ' + JSON.stringify(want);
    }
  }
  eq(d.id + ': random round trips', bad, null);
  if (d.decode) {
    var threw = null;
    for (i = 0; i < 300 && !threw; i++) {
      s = '';
      for (k = rnd(60); k > 0; k--) s += GARBAGE[rnd(GARBAGE.length)];
      try { if (typeof d.decode(s) !== 'string') threw = 'non-string for ' + JSON.stringify(s); } catch (err) { threw = JSON.stringify(s) + ': ' + err.message; }
    }
    eq(d.id + ': messy input never throws', threw, null);
  }
  var t0 = Date.now(), big = '';
  while (big.length < 10000) big += 'Ünïcödé ✓ 日本 🙂 The quick brown fox, 0123456789! ';
  d.encode(big); if (d.decode) d.decode(d.encode(big.slice(0, 2000)));
  var ms = Date.now() - t0;
  eq(d.id + ': 10k chars fast (' + ms + ' ms)', ms < 400, true);
});

console.log(passed + ' passed, ' + failed + ' failed');
if (failed) process.exitCode = 1;
