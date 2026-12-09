/* Known-answer tests for cl-bytes.js (byte encodings). Encoder vectors come
 * from Python's base64, binascii, urllib.parse and codecs (punycode, cp037),
 * the PyPI packages base45, base58 and base91, Python 3.10's binhex module,
 * and the RFC 4648, RFC 9285, RFC 3492 and RFC 2047 examples; the rest are
 * worked by hand from the specs. Every encode vector must also decode back.
 * Not loaded by the app. Run: node txt/widgets/cipherlab/cl-bytes.test.js */
'use strict';
var path = require('path');
require(path.join(__dirname, 'cl-core.js'));
require(path.join(__dirname, 'cl-bytes.js'));
var CL = globalThis.CipherLab;

var passed = 0, failed = 0;
function check(name, got, want) {
  if (got === want) { passed++; return; }
  failed++;
  console.error('FAIL ' + name + '\n  want ' + JSON.stringify(want) + '\n  got  ' + JSON.stringify(got));
}
function rep(s, n) { return new Array(n + 1).join(s); }

var HQX = '(This file must be converted with BinHex 4.0)\n\n';
// [cipher id, text, exact encoding]
var ENC = [
  ["base64", "foobar", "Zm9vYmFy"],
  ["base32", "foobar", "MZXW6YTBOI======"],
  ["base64", "f", "Zg=="],
  ["base32", "f", "MY======"],
  ["base64", "Hello, World!", "SGVsbG8sIFdvcmxkIQ=="],
  ["base32", "Hello, World!", "JBSWY3DPFQQFO33SNRSCC==="],
  ["base64", "\u00dcn\u00efc\u00f6d\u00e9 \u2713 \u65e5\u672c \ud83d\ude42", "w5xuw69jw7Zkw6kg4pyTIOaXpeacrCDwn5mC"],
  ["base32", "\u00dcn\u00efc\u00f6d\u00e9 \u2713 \u65e5\u672c \ud83d\ude42", "YOOG5Q5PMPB3MZGDVEQOFHETEDTJPJPGTSWCB4E7TGBA===="],
  ["base36", "Hello, World!", "fg3h7vqw7een6jwwnzmp"],
  ["base58", "Hello, World!", "72k1xXWG59fYdzSNoA"],
  ["base62", "Hello, World!", "1wJfrzvdbtXUOlUjUf"],
  ["base36", "\u00dcn\u00efc\u00f6d\u00e9 \u2713 \u65e5\u672c \ud83d\ude42", "cibxu5otc5vu50vyxehfibz5cimweybw6lk9uywx36"],
  ["base58", "\u00dcn\u00efc\u00f6d\u00e9 \u2713 \u65e5\u672c \ud83d\ude42", "TSPeKdgdP7MtgnaxLUzzozwaTUmXRLouH3849"],
  ["base62", "\u00dcn\u00efc\u00f6d\u00e9 \u2713 \u65e5\u672c \ud83d\ude42", "2OZAtvpksO3XMCd8wgqrDO0jHqlNwbJYrK7mM"],
  ["base36", "\u0000\u0000abc", "003ssir"],
  ["base58", "\u0000\u0000abc", "11ZiCa"],
  ["base62", "\u0000\u0000abc", "00QmIN"],
  ["base45", "AB", "BB8"],
  ["base45", "Hello!!", "%69 VD92EX0"],
  ["base45", "base-45", "UJCLQE7W581"],
  ["base45", "ietf!", "QED8WEX0"],
  ["base45", "\u00dcn\u00efc\u00f6d\u00e9 \u2713 \u65e5\u672c \ud83d\ude42", " WO50EY7MHXOAXC6HL7TS:QI 6TZ/KD JH74.7K+2"],
  ["base85", "Hello", "NM&qnZv"],
  ["base85", "Hello, World!", "NM&qnZ!92JZ*pv8Ap"],
  ["base85", "\u00dcn\u00efc\u00f6d\u00e9 \u2713 \u65e5\u672c \ud83d\ude42", "!<=rzuVcfuWW%W-;+&Hp=9i`BoU9=5pP7O"],
  ["ascii85", "Man is distinguished", "<~9jqo^BlbD-BleB1DJ+*+F(f,q~>"],
  ["ascii85", "\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000x", "<~zzGQ~>"],
  ["ascii85", "\u00dcn\u00efc\u00f6d\u00e9 \u2713 \u65e5\u672c \ud83d\ude42", "<~_jkV^Y@GJYAAbAhigc2Tk*Mq,S?*k&T:(9~>"],
  ["z85", "Hello, World", "nm=QNz.92jz/PV8"],
  ["z85", "Hello, World!", "nm=QNz.92jz/PV8aPIGx"],
  ["z85", "\u00dcn\u00efc\u00f6d\u00e9 \u2713 \u65e5\u672c \ud83d\ude42", ".<>RZUvCFUww+w?&*=hP>9I}bOu9>5Pp7oh"],
  ["base91", "test", "fPNKd"],
  ["base91", "Hello, world!", ">OwJh>}A\"=r@@Y?F"],
  ["base91", "\u00dcn\u00efc\u00f6d\u00e9 \u2713 \u65e5\u672c \ud83d\ude42", "^@V=1hGTMg+EqHv?P3?v/Qkl1b|td~B2nB"],
  ["url", "Hello, World!", "Hello%2C%20World%21"],
  ["url", "\u00dcn\u00efc\u00f6d\u00e9 \u2713 \u65e5\u672c \ud83d\ude42", "%C3%9Cn%C3%AFc%C3%B6d%C3%A9%20%E2%9C%93%20%E6%97%A5%E6%9C%AC%20%F0%9F%99%82"],
  ["quoted-printable", "caf\u00e9 = 100% ok. ", "caf=C3=A9 =3D 100% ok.=20"],
  ["quoted-printable", "tab\there\nnext line \nend", "tab\there\nnext line=20\nend"],
  ["quoted-printable", "Meet me at the old bridge at midnight, bring 3 lanterns and the map. Caf\u00e9!", "Meet me at the old bridge at midnight, bring 3 lanterns and the map. Caf=C3=\n=A9!"],
  ["uuencode", "Cat", "begin 644 message.txt\n#0V%T\n`\nend"],
  ["xxencode", "Cat", "begin 644 message.txt\n1Eq3o\n+\nend"],
  ["uuencode", "Hello, World!", "begin 644 message.txt\n-2&5L;&\\L(%=O<FQD(0``\n`\nend"],
  ["xxencode", "Hello, World!", "begin 644 message.txt\nBG4JgP4wg63RjQalY6E++\n+\nend"],
  ["uuencode", "The quick brown fox jumps over the lazy dog. 0123456789", "begin 644 message.txt\nM5&AE('%U:6-K(&)R;W=N(&9O>\"!J=6UP<R!O=F5R('1H92!L87IY(&1O9RX@\n*,#$R,S0U-C<X.0``\n`\nend"],
  ["xxencode", "The quick brown fox jumps over the lazy dog. 0123456789", "begin 644 message.txt\nhJ4VZ653pOKBf647mPrRi64NjS0-eRKpkQm-jRaJm65FcNG-gMLdt64FjNmsU\n8A12mAnEpBXQsCE++\n+\nend"],
  ["punycode", "b\u00fccher", "bcher-kva"],
  ["punycode", "Hello World", "Hello World-"],
  ["punycode", "\u0644\u064a\u0647\u0645\u0627\u0628\u062a\u0643\u0644\u0645\u0648\u0634\u0639\u0631\u0628\u064a\u061f", "egbpdaj6bu4bxfgehfvwxn"],
  ["punycode", "3\u5e74B\u7d44\u91d1\u516b\u5148\u751f", "3B-ww4c5e180e575a65lsy2b"],
  ["punycode", "\u5b89\u5ba4\u5948\u7f8e\u6075-with-SUPER-MONKEYS", "-with-SUPER-MONKEYS-pc58ag80a8qai00g7n9n"],
  ["punycode", "\u00dcn\u00efc\u00f6d\u00e9 \u2713 \u65e5\u672c \ud83d\ude42", "ncd   -osa1i4b3d6570d4syhqqdp807p"],
  ["ebcdic", "Hello", "C8 85 93 93 96"],
  ["ebcdic", "Hello, World!", "C8 85 93 93 96 6B 40 E6 96 99 93 84 5A"],
  ["ebcdic", "\u00dcn\u00efc\u00f6d\u00e9 \u2713 \u65e5\u672c \ud83d\ude42", "FC 95 57 83 CC 84 51 40 6F 40 6F 6F 40 6F"],
  ['base58', 'Hello World!', '2NEpo7TZRRrLZSi2U'],
  ['base36', 'Hi', 'eax'],
  ['base62', 'Hi', '4oz'],
  ['hex', 'Hi \u00e9', '48 69 20 c3 a9'],
  ['binary', 'Hi', '01001000 01101001'],
  ['utf16', '\ud83d\ude42Hi', 'D83D DE42 0048 0069'],
  ['code-points', '\u00e9\ud83d\ude42A', 'U+00E9 U+1F642 U+0041'],
  ['html-entities', 'Tom & Jerry <3 caf\u00e9!', 'Tom &amp; Jerry &lt;3 caf&eacute;&#33;'],
  ['html-entities', '\u201cHi\u201d \u2014 5\u20ac \ud83d\ude42\nok', '&ldquo;Hi&rdquo; &mdash; 5&euro; &#128578;\nok'],
  ['mime-word', 'Hi', '=?UTF-8?B?SGk=?='],
  ['mime-word', 'Meet me at the old bridge at midnight, bring 3 lanterns and the map.',
    '=?UTF-8?B?TWVldCBtZSBhdCB0aGUgb2xkIGJyaWRnZSBhdCBtaWRuaWdodCwgYnJpbmcg?=\n =?UTF-8?B?MyBsYW50ZXJucyBhbmQgdGhlIG1hcC4=?='],
  // 47 bytes: the split falls before the 15th CJK character, not inside it.
  ['mime-word', '\u00e9' + rep('\u65e5\u672c\u8a9e', 5),
    '=?UTF-8?B?w6nml6XmnKzoqp7ml6XmnKzoqp7ml6XmnKzoqp7ml6XmnKzoqp7ml6XmnKw=?=\n =?UTF-8?B?6Kqe?='],
  ['yenc', 'Hi', '=ybegin line=128 size=2 name=message.txt\nr\u0093\n=yend size=2'],
  // byte 04 → "." at the start of a line, escaped; 2E → X
  ['yenc', '\u0004.', '=ybegin line=128 size=2 name=message.txt\n=nX\n=yend size=2'],
  // DF → TAB at the start of a line, escaped; 80 → AA
  ['yenc', '\u07c0', '=ybegin line=128 size=2 name=message.txt\n=I\u00aa\n=yend size=2'],
  // E3 → CR (critical), 13 → "=" (critical)
  ['yenc', '\u3042\u0013', '=ybegin line=128 size=4 name=message.txt\n=M\u00ab\u00ac=}\n=yend size=4'],
  ['yenc', rep('a', 200), '=ybegin line=128 size=200 name=message.txt\n' + rep('\u008b', 128) + '\n' + rep('\u008b', 72) + '\n=yend size=200'],
  ['binhex', 'Hello, World!', HQX + ":#fePFh0KCf8ZG(Kd!&4&@&3rN!3!N!80!*!%RqC)C@aXEb`J9fpbE'3K6pB!!!:"],
  // D0 90 …: every 0x90 data byte is escaped as 90 00
  ['binhex', '\u041f\u0440\u0438\u0432\u0435\u0442, \u043c\u0438\u0440! ' + rep('\u0410', 8),
    HQX + ":#fePFh0KCf8ZG(Kd!&4&@&3rN!3!N!8Q!*!%Hkh3Rp'!d,M3XY#edB)X)0#md,M\n4J#%Jd*!!d*!!d*!!d*!!d*!!d*!!d*!!d*!!Mem!!!:"],
  ['binhex', 'aaaaaaaaaa \u0410', HQX + ':#fePFh0KCf8ZG(Kd!&4&@&3rN!3!N!80!*!%RqCKN!SJd*!!e1F!!!:'],
  ['binhex', rep('z', 300), HQX + ':#fePFh0KCf8ZG(Kd!&4&@&3rN!3!N!3",!#3"(LMHT$rHT!YD3`!!!:'],
  ['hexdump', 'Hello World\n', '00000000  48 65 6c 6c 6f 20 57 6f  72 6c 64 0a              |Hello World.|\n0000000c'],
  ['hexdump', rep('a', 48) + 'b', '00000000  61 61 61 61 61 61 61 61  61 61 61 61 61 61 61 61  |aaaaaaaaaaaaaaaa|\n*\n' +
    '00000030  62                                                |b|\n00000031'],
  ['regex-escape', '1+1=2?', '1\\+1=2\\?'],
  ['regex-escape', 'a/b (c) [d] {e} ^$|.*\\ -', 'a\\/b \\(c\\) \\[d\\] \\{e\\} \\^\\$\\|\\.\\*\\\\ -'],
  ['ebcdic', '\u65e5', '6F']
];
ENC.forEach(function (v) {
  var def = CL.get(v[0]);
  check(v[0] + ' encode ' + JSON.stringify(v[1]).slice(0, 40), def.encode(v[1]), v[2]);
  check(v[0] + ' decode ' + JSON.stringify(v[2]).slice(0, 40), def.decode(v[2]), def.norm ? def.norm(v[1]) : v[1]);
});

// [cipher id, messy or foreign input, decoded text]
var DEC = [
  ['base64', 'SGVs\nbG8s IFdv\r\ncmxkIQ', 'Hello, World!'],
  ['base64', 'w7xiZXI_', '\u00fcber?'],
  ['base32', 'mzxw6ytboi', 'foobar'],
  ['base36', 'EAX', 'Hi'],
  ['base36', '0eax', '\u0000Hi'],
  ['base45', 'BB8\n', 'AB'],
  ['base45', '%69 VD92EX0', 'Hello!!'],
  ['base58', ' 2NEpo7TZ RRrLZSi2U \n', 'Hello World!'],
  ['base58', '11Cn8eVZg', '\u0000\u0000hello'],
  ['base85', 'NM&q\n nZv', 'Hello'],
  ['ascii85', '87cURDZ', 'Hello'],
  ['ascii85', '  <~87cU\nRDZ~>  ', 'Hello'],
  ['ascii85', '<~zz~>', rep('\u0000', 8)],
  ['z85', 'HelloWorld', CL.util.utf8d(new Uint8Array([0x86, 0x4f, 0xd2, 0x6f, 0xb5, 0x59, 0xf7, 0x5b]))],
  ['base91', 'fPN Kd\n', 'test'],
  ['hex', '0x48,0x69', 'Hi'],
  ['hex', '48:69', 'Hi'],
  ['hex', '\\x48\\x69', 'Hi'],
  ['hex', '4869', 'Hi'],
  ['binary', '0100100001101001', 'Hi'],
  ['binary', '1001000 1101001', 'Hi'],
  ['utf16', '\\uD83D\\uDE42', '\ud83d\ude42'],
  ['utf16', '0x0048, 0x0069', 'Hi'],
  ['utf16', 'D83DDE42', '\ud83d\ude42'],
  ['code-points', 'U+48 U+69', 'Hi'],
  ['code-points', 'u+1f642', '\ud83d\ude42'],
  ['url', 'Hello+World%21%e2%9c%93', 'Hello World!\u2713'],
  ['url', ' a%2 b%\n', 'a%2 b%'],
  ['html-entities', '&lt;p&gt;caf&#xE9; &#233; &eacute &copy2026 &apos;x&apos; &excl; &bogus;', '<p>caf\u00e9 \u00e9 \u00e9 \u00a92026 \'x\' ! &bogus;'],
  ['quoted-printable', 'caf=c3=a9 =3D ok=20  \r\nsoft=\r\nbreak', 'caf\u00e9 = ok \nsoftbreak'],
  // RFC 2047 section 8 examples
  ['mime-word', '=?ISO-8859-1?Q?Andr=E9?= Pirard <PIRARD@vm1.ulg.ac.be>', 'Andr\u00e9 Pirard <PIRARD@vm1.ulg.ac.be>'],
  ['mime-word', '=?US-ASCII?Q?Keith_Moore?=', 'Keith Moore'],
  ['mime-word', '(=?ISO-8859-1?Q?a?= =?ISO-8859-1?Q?b?=)', '(ab)'],
  ['mime-word', '(=?ISO-8859-1?Q?a?= b)', '(a b)'],
  ['mime-word', '=?utf-8?q?=C3?=\r\n =?UTF-8?Q?=A9?=', '\u00e9'],
  ['mime-word', 'plain text', 'plain text'],
  ['uuencode', '  #0V%T\r\n', 'Cat'],
  ['uuencode', 'begin 644 cat.txt\n#0V%T\n \nend\n', 'Cat'],
  ['xxencode', 'begin 644 cat.txt\r\n  1Eq3o\r\n+\r\nend', 'Cat'],
  ['yenc', '=ybegin line=128 size=2 name=x\r\n  r\u0093  \r\n=yend size=2 crc32=00000000\r\n', 'Hi'],
  ['punycode', 'bcher-KVA \n', 'b\u00fccher'],
  ['punycode', 'egbpdaj6bu4bxfgehfvwxn', '\u0644\u064a\u0647\u0645\u0627\u0628\u062a\u0643\u0644\u0645\u0648\u0634\u0639\u0631\u0628\u064a\u061f'],
  ['ebcdic', 'c8 85 93 93 96', 'Hello'],
  ['hexdump', '00000000: 4865 6c6c 6f20 576f 726c 640a            Hello World.', 'Hello World\n'],
  ['hexdump', '00000000  61 7c 62                                          |a|b|\n00000003', 'a|b'],
  ['hexdump', '48 65 6c 6c 6f', 'Hello'],
  ['regex-escape', '\\d\\.\\n\\x41\\u00e9\\u{1F642}\\ ', '\\d.\nA\u00e9\ud83d\ude42 ']
];
DEC.forEach(function (v) {
  check(v[0] + ' decode ' + JSON.stringify(v[1]).slice(0, 40), CL.get(v[0]).decode(v[1]), v[2]);
});

// Properties that are easier to state than to list.
var bh = CL.get('binhex'), good = bh.encode('Hello, World!');
check('binhex tolerates CRLF and indentation', bh.decode(good.replace(/\n/g, '\r\n    ')), 'Hello, World!');
check('binhex reports a CRC failure', /^\[BinHex CRC check failed\] /.test(bh.decode(good.replace('9fpbE', '9fpbF'))), true);
check('z85 strips NUL padding', CL.get('z85').decode(CL.get('z85').encode('abc\u0000')), 'abc');
check('z85 output is a multiple of 5', CL.get('z85').encode('abcde').length % 5, 0);
check('ebcdic marks unknown characters', CL.get('ebcdic').decode(CL.get('ebcdic').encode('na\u00efve \u2713')), 'na\u00efve ?');
var hd = CL.get('hexdump').encode(rep('The quick brown fox. ', 9)).split('\n');
check('hexdump ASCII column is aligned', hd.slice(0, -1).every(function (l) { return l === '*' || l.indexOf('|') === 60; }), true);
check('hexdump squeezed lines decode', CL.get('hexdump').decode(CL.get('hexdump').encode(rep('0123456789abcdef', 5) + '!')), rep('0123456789abcdef', 5) + '!');
var q = CL.get('quoted-printable').encode(rep('\u00e9', 60) + ' x ').split('\n');
check('quoted-printable lines are at most 76', q.every(function (l) { return l.length <= 76; }), true);
check('quoted-printable trailing space is encoded', /=20$/.test(q[q.length - 1]), true);
var mw = CL.get('mime-word').encode(rep('\ud83d\ude42', 40)).split('\n ');
check('mime words are at most 75 characters', mw.every(function (w) { return w.length <= 75; }), true);
var all = ''; for (var c = 0; c < 128; c++) all += String.fromCharCode(c);
check('regex escape matches literally (u flag)', new RegExp('^' + CL.get('regex-escape').encode(all) + '$', 'u').test(all), true);
check('leading BOM survives a byte round trip', CL.get('base64').decode(CL.get('base64').encode('\ufeffhi')), '\ufeffhi');
var long = ''; for (var k = 0; k < 3000; k++) long += String.fromCodePoint(0x4e00 + k * 7 % 20000);
['base36', 'base58', 'base62'].forEach(function (id) {
  var t0 = Date.now(), e = CL.get(id).encode(long), ms = Date.now() - t0;
  check(id + ' long round trip', CL.get(id).decode(e), long);
  check(id + ' long encode is fast (' + ms + ' ms)', ms < 200, true);
});

console.log(passed + ' passed, ' + failed + ' failed');
if (failed) process.exitCode = 1;
