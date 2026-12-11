/* Checks for the File Converter's encode-as-text / decode-from-text layer:
 * Base64 / URL-safe Base64 / hex / data: URI / PEM detection, the
 * "plain words never qualify" guard, decoded names + types, and targets.
 * Not loaded by the app. Run: node txt/widgets/convert/convert-encode.test.js */
'use strict';
var assert = require('assert');
var fs = require('fs'), path = require('path');
var passed = 0;
function test(name, fn) { try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; } }

var reg = null;
var fakeWin = { Cade: { loadCSS: function () {}, asset: function (r) { return r; }, registerWidget: function (o) { reg = o; }, escapeHtml: String } };
new Function('window', fs.readFileSync(path.join(__dirname, 'convert.js'), 'utf8'))(fakeWin);
var C = reg._test;

var PNG = new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0]);
var b64 = function (u8) { return Buffer.from(u8).toString('base64'); };
var same = function (a, b) { assert.strictEqual(Buffer.compare(Buffer.from(a), Buffer.from(b)), 0); };

test('Base64 round trip, any length, chunk boundaries included', function () {
  [0, 1, 2, 3, 24575, 24576, 24577, 100000].forEach(function (n) {
    var u = new Uint8Array(n);
    for (var i = 0; i < n; i++) u[i] = (i * 31 + 7) & 255;
    var s = C.bytesToB64(u);
    assert.strictEqual(s, b64(u), 'encode ' + n);
    same(C.b64ToBytes(s), u);
  });
  same(C.b64ToBytes('aGk'), Buffer.from('hi'), 'missing padding is fine');
  same(C.b64ToBytes('-_8'), C.b64ToBytes('+/8='), 'URL-safe alphabet');
  assert.strictEqual(C.b64ToBytes('abc!'), null);
  assert.strictEqual(C.b64ToBytes('abcde'), null, 'impossible length');
  same(C.hexToBytes('0xDE ad:be EF'), [0xde, 0xad, 0xbe, 0xef]);
  assert.strictEqual(C.hexToBytes('abc'), null);
});

test('whole-text detection: Base64, wrapped, URL-safe, data URI, hex, PEM', function () {
  var e = C.findEncoded(b64(PNG));
  assert.ok(e && e.whole); same(e.items[0].bytes, PNG); assert.strictEqual(e.items[0].enc, 'Base64');
  var wrapped = b64(PNG).replace(/(.{8})/g, '$1\n');
  same(C.findEncoded('\n  ' + wrapped + '  \n').items[0].bytes, PNG);
  var pdf = Buffer.from('%PDF-1.7\n%âã\n1 0 obj\n<<>>\nendobj\n');
  var url = pdf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  var u = C.findEncoded(url);
  assert.ok(u && u.whole); same(u.items[0].bytes, pdf);
  var d = C.findEncoded('data:image/png;name=dot%20one.png;base64,' + b64(PNG));
  assert.strictEqual(d.items[0].mime, 'image/png'); assert.strictEqual(d.items[0].name, 'dot one.png'); same(d.items[0].bytes, PNG);
  var dt = C.findEncoded('data:,Hello%2C%20World');
  same(dt.items[0].bytes, Buffer.from('Hello, World'));
  var h = C.findEncoded(Buffer.from(PNG).toString('hex'));
  assert.strictEqual(h.items[0].enc, 'Hex'); same(h.items[0].bytes, PNG);
  var pem = '-----BEGIN CERTIFICATE-----\n' + b64(Buffer.alloc(300, 0x30)).replace(/(.{64})/g, '$1\n').trim() + '\n-----END CERTIFICATE-----';
  var p = C.findEncoded(pem);
  assert.ok(p.whole); assert.strictEqual(p.items[0].ext, 'der'); assert.strictEqual(p.items[0].bytes.length, 300);
  var txt = C.findEncoded(Buffer.from('The quick brown fox jumps over the lazy dog.').toString('base64'));
  assert.ok(txt && txt.whole, 'Base64 of plain text decodes');
});

test('plain words, prose, hashes and identifiers are not files', function () {
  ['hello', 'HelloWorld', 'Supercalifragilisticexpialidocious', 'thisIsAVeryLongCamelCaseIdentifierName',
    'The quick brown fox jumps over the lazy dog again and again and again',
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', // sha-256 hex
    'session_token_abcDEF123_xyz789_qwerty', '# Title\n\nSome *markdown* text.\n', '{"a": 1, "b": [1, 2, 3]}',
    '1234567890123456789012345678901234567890'].forEach(function (s) {
    assert.strictEqual(C.findEncoded(s), null, JSON.stringify(s));
  });
});

test('data: URIs embedded in documents are found, not the whole text', function () {
  var html = '<p>hi</p><img src="data:image/png;base64,' + b64(PNG) + '"> and ![x](data:image/gif;base64,' + b64(Buffer.from('GIF89a\u0001\u0000\u0001\u0000\u0000\u0000\u0000;')) + ')';
  var e = C.findEncoded(html);
  assert.ok(e && !e.whole); assert.strictEqual(e.items.length, 2);
  var outs = C.decodedOutputs(e, 'Page.html');
  assert.deepStrictEqual(outs.map(function (o) { return o.name; }), ['Page-1.png', 'Page-2.gif']);
  assert.deepStrictEqual(outs.map(function (o) { return o.mime; }), ['image/png', 'image/gif']);
  assert.strictEqual(C.findEncoded('<p>No images, just a data: label</p>'), null);
});

test('decoded names and types', function () {
  var one = function (text, name) { return C.decodedOutputs(C.findEncoded(text), name)[0]; };
  assert.strictEqual(one(b64(PNG), 'Pasted.txt').name, 'Decoded.png');
  assert.strictEqual(one(b64(PNG), 'photo.png.b64.txt').name, 'photo.png', 'round trip keeps the name');
  assert.strictEqual(one(b64(PNG), 'icon.base64').name, 'icon.png');
  assert.strictEqual(one('data:image/png;name=a.png;base64,' + b64(PNG), 'Pasted.txt').name, 'a.png');
  var t = one(Buffer.from('Some plain text that was encoded for transport.').toString('base64'), 'Pasted.txt');
  assert.strictEqual(t.name, 'Decoded.txt'); assert.strictEqual(t.mime, 'text/plain');
  var bin = one(b64(Buffer.alloc(400, 7)), 'Pasted.txt');
  assert.strictEqual(bin.name, 'Decoded.bin'); assert.strictEqual(bin.mime, 'application/octet-stream');
  var dm = one('data:application/vnd.ms-excel;base64,' + b64(Buffer.alloc(40, 9)), 'Pasted.txt');
  assert.strictEqual(dm.mime, 'application/vnd.ms-excel', 'declared type kept when the bytes are unknown');
});

test('targets: everything can be encoded; encoded text decodes', function () {
  var png = C.targetsFor({ fmt: 'png', cat: 'image' });
  assert.deepStrictEqual(png.slice(-2), ['b64', 'datauri']);
  assert.deepStrictEqual(C.targetsFor({ fmt: 'zip', cat: 'none' }), ['b64', 'datauri'], 'unconvertible files can still be encoded');
  assert.strictEqual(C.defaultTarget({ fmt: 'zip', cat: 'none' }, {}, null), 'b64');
  var sn = C.encodedSn(C.findEncoded(b64(PNG)), 'txt');
  assert.deepStrictEqual(C.targetsFor(sn), ['decoded']);
  assert.strictEqual(C.defaultTarget(sn, {}, null), 'decoded');
  assert.strictEqual(sn.innerCat, 'image');
  assert.ok(/PNG image/.test(sn.label) && /Base64/.test(sn.label));
  assert.strictEqual(C.planFor({ sn: sn, target: 'decoded', opts: {} }, {}).engine, 'decode');
  assert.strictEqual(C.planFor({ sn: { fmt: 'mp4', cat: 'video' }, target: 'b64', opts: {} }, {}).engine, 'encode');
  var opts = C.targetOptions({ target: 'jpeg', sn: { fmt: 'png', cat: 'image' } }, png);
  assert.ok(/<optgroup label="Encode as text"><option value="b64">Base64 text<\/option><option value="datauri">Data URI<\/option><\/optgroup>$/.test(opts));
  var dopt = C.targetOptions({ target: 'decoded', sn: sn }, ['decoded']);
  assert.ok(/Decoded file \(\.png\)/.test(dopt));
  var md = { fmt: 'md', cat: 'md', enc: C.findEncoded('![x](data:image/png;base64,' + b64(PNG) + ')') };
  assert.ok(C.targetsFor(md).indexOf('decoded') !== -1);
  assert.ok(/Extract embedded file</.test(C.targetOptions({ target: 'docx', sn: md }, C.targetsFor(md))));
});

console.log((process.exitCode ? 'FAILED, ' : '') + 'convert-encode: ' + passed + ' passed');
