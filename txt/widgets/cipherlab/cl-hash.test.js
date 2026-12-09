/* Cipher Lab — known-answer tests for cl-hash.js (hashes, checksums, SRI/CSP
 * strings, Base58Check). Expected values were produced by independent
 * implementations and cross-checked: Python hashlib / zlib / mmh3 / xxhash /
 * blake3 / crcmod / base58, the hash-wasm npm package, and the RustCrypto
 * ripemd / tiger / whirlpool crates; plus published vectors from the
 * standards (RFC 1321, FIPS 180-4, RIPEMD and Tiger designers' pages,
 * Wikipedia's Fletcher / FNV / MurmurHash3 / Adler-32 examples).
 * Run: node txt/widgets/cipherlab/cl-hash.test.js */
'use strict';
var path = require('path');
require(path.join(__dirname, 'cl-core.js'));
require(path.join(__dirname, 'cl-hash.js'));
var CL = globalThis.CipherLab;

var passed = 0, failed = 0;
function check(name, fn) {
  try { fn(); passed++; } catch (e) { failed++; console.error('FAIL ' + name + '\n  ' + (e && e.message || e)); }
}
function eq(got, want, what) {
  if (got !== want) throw new Error(what + '\n  want ' + JSON.stringify(want) + '\n  got  ' + JSON.stringify(got));
}
function enc(id, s) { return CL.get(id).encode(s); }
function sha256hex(s) { return CL.util.hex(CL.lib.sha256(CL.util.utf8(s))); }

// Inputs: empty, "abc", a 3,000-character string (several blocks; three
// BLAKE3 chunks), and a mixed-script string with 2-, 3- and 4-byte UTF-8.
var LONG = '';
while (LONG.length < 3000) LONG += 'Meet me at the old bridge at midnight, bring 3 lanterns and the map. ';
LONG = LONG.slice(0, 3000);
var UNI = 'Ünïcödé ✓ 日本 🙂';
var DIRECT = ['', 'abc', LONG, UNI];
var DIRECT_NAMES = ['""', '"abc"', 'LONG', 'UNI'];

// A sweep over every length 0–300 and the block / chunk boundaries up to 8 KB,
// so every padding case is covered; compared as one digest per algorithm.
var PAT = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 .,!';
function pat(n) { var s = ''; while (s.length < n) s += PAT; return s.slice(0, n); }
var LENS = [];
for (var n = 0; n <= 300; n++) LENS.push(n);
LENS = LENS.concat([1023, 1024, 1025, 2047, 2048, 2049, 3071, 3072, 3073, 4095, 4096, 4097, 5121, 8193]);
var SWEEP = LENS.map(pat);

// Expected encode() output for DIRECT, per cipher id.
var V = {
  adler32: [
    '00000001',
    '024d0127',
    'f0f408f9',
    'e6161057'
  ],
  base58check: [
    '1Wh4bh',
    '14h3c6cfU92',
    'sha256:e175bc3d625dac1816fab15ab654104cc7df32397b039969792474b73d9d5068',
    '13yzy3NbMjTHh3tysGdJ6atFVUETLtfn1M16McepUexB'
  ],
  blake2b: [
    '786a02f742015903c6c6fd852552d272912f4740e15847618a86e217f71f5419d25e1031afee585313896444934eb04b903a685b1448b755d56f701afe9be2ce',
    'ba80a53f981c4d0d6a2797b69f12f6e94c212f14685ac4b74b12bb6fdbffa2d17d87c5392aab792dc252d5de4533cc9518d38aa8dbf1925ab92386edd4009923',
    '28bd92d3ddfbdbf6106b45b9aeead102ec7c6c19e3a4f0abcae85c0cc99296ec891a29b0d8ef340ed74488b8c960f04da0d74fe1d07a2dc16a13fb50cf8ba369',
    '396c60d02a88d064600eda57eb9524ee01f052acc4cc6b3b7b40f0aae3c20b73081919c1d9f4294cd8c01e0b1e0f2cc5bca1bfe7d9d42381b429674801b439a5'
  ],
  blake2s: [
    '69217a3079908094e11121d042354a7c1f55b6482ca1a51e1b250dfd1ed0eef9',
    '508c5e8c327c14e2e1a72ba34eeb452f37458b209ed63a294d999b4c86675982',
    '23eed743e6cd6fafda851037eb3ffde4b47e046cd763f27d04df219e08d8b269',
    '5315cfd11dde7d7e89cdd83dc354b713a61b7a8d0f9f4201c32238fc436c993d'
  ],
  blake3: [
    'af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262',
    '6437b3ac38465133ffb63b75273a8db548c558465d79db03fd359c6cd5bd9d85',
    'b14ebcf0da294a268ca0e720a04b752facd4e3c1e8c8e9dbb2b7e3a2fd054e08',
    '9f829fa7d7a9e9ad0e7af720e017f1aaccf5dac09c2b1beefd7789755d7d426c'
  ],
  crc32: [
    '00000000',
    '352441c2',
    '18639195',
    'd62acc21'
  ],
  crc64: [
    '0000000000000000',
    '2cd8094a1a277627',
    '029ad505e3f3c3e6',
    '8d8c7fd13041d110'
  ],
  csp: [
    "'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='",
    "'sha256-ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0='",
    "'sha256-A/aSQFCjDS72LLqAbcruLOTtSO2DDy45kI3z7P1TdmI='",
    "'sha256-AbzFuBp11QL85XPUnl32Yhk9o6/HnOZSxHe3nNMwvxE='"
  ],
  fletcher32: [
    '00000000',
    'c52562c4',
    'b33816b2',
    '602cd194'
  ],
  fnv1a: [
    '811c9dc5',
    '1a47e90b',
    'b78280bd',
    '7878277f'
  ],
  md5: [
    'd41d8cd98f00b204e9800998ecf8427e',
    '900150983cd24fb0d6963f7d28e17f72',
    '95ab0b69f0bf569f8d32d5a36712c5b8',
    '3f395c6be02ef88e6f2ba96c4b7e2943'
  ],
  murmur3: [
    '00000000',
    'b3dd93fa',
    'bf8d8a4f',
    '5c3559f4'
  ],
  ripemd128: [
    'cdf26213a150dc3ecb610f18f6b38b46',
    'c14a12199c66e4ba84636b0f69144c77',
    'c3b1d7e7f588706540ca1009eaabb465',
    '77d2c8b5298bae4ecc185d12830d8bdb'
  ],
  ripemd160: [
    '9c1185a5c5e9fc54612808977ee8f548b2258d31',
    '8eb208f7e05d987a9b044a8e98c6b087f15a0bfc',
    'a6fdf61ceb0cf9500e667d33b7f5ac7cc0dcfaec',
    '6eab7cd314b24ab5ae1b0586986afc45726a7d13'
  ],
  ripemd256: [
    '02ba4c4e5f8ecd1877fc52d64d30e37a2d9774fb1e5d026380ae0168e3c5522d',
    'afbd6e228b9d8cbbcef5ca2d03e6dba10ac0bc7dcbe4680e1e42d2e975459b65',
    'b1c8ba2ccc0102125c21b40c7e5513ed14b9adbafa6827d3d67724a0b9e669d0',
    '85412bf60daf00c106e3af7372ebdbd95649fc75b539abd0deef90e857166f7f'
  ],
  sha1: [
    'da39a3ee5e6b4b0d3255bfef95601890afd80709',
    'a9993e364706816aba3e25717850c26c9cd0d89d',
    '2d526d566d43ded9618deca9b8880942030898ba',
    'b701cea94ef28186f498e10fe5e83049307ca8c1'
  ],
  sha256: [
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    '03f6924050a30d2ef62cba806dcaee2ce4ed48ed830f2e39908df3ecfd537662',
    '01bcc5b81a75d502fce573d49e5df662193da3afc79ce652c477b79cd330bf11'
  ],
  'sha3-256': [
    'a7ffc6f8bf1ed76651c14756a061d662f580ff4de43b49fa82d80a4b80f8434a',
    '3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532',
    '72c203a3fc510b2cf16e25fd84398ca2784ec0121d96b3cbcc93e6ede80f26cf',
    '4e36c3e2fa5b1b584a99512f981fea94a24a81fb3f4d041624249b31879ffc82'
  ],
  sha512: [
    'cf83e1357eefb8bdf1542850d66d8007d620e4050b5715dc83f4a921d36ce9ce47d0d13c5d85f2b0ff8318d2877eec2f63b931bd47417a81a538327af927da3e',
    'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f',
    '9a9197f6bc4b040808f7e0c67e634929cb76f9c24088d14703c1ec454c80e67f456c685c4dcebf9b066c4a660e89ef92b5f7716910ec0743cefa4e23535ad471',
    'e0908f268cd7b2d523bcaf76d546216ffabad6c813dd38398f8a0b0b1597742da95465f593f850a15e53917a148762980f6a73f4e9a767eeceaa7b6d80dc74bc'
  ],
  sri: [
    'sha384-OLBgp1GsljhM2TJ+sbHjaiH9txEUvgdDTAzHv2P24donTt6/529l+9Ua0vFImLlb',
    'sha384-ywB1P0WjXou1oD1pmsZQBycsMqsO3tFjGotgWkP/W+2AhgcroefMI1i67KE0yCWn',
    'sha384-tqUOjnWjrzkzMaoBE+nH0S8CQO+OSe5TpQmU3jQVKY1i9KTMwcPeFbJlPbbPoiw6',
    'sha384-rPJDeHLxigt4/EvHEwJwM+J8R1Qq0XGL4r+zA8RCyLkDjs7b8hFd5unbr9oCVeHg'
  ],
  tiger: [
    '3293ac630c13f0245f92bbb1766e16167a4e58492dde73f3',
    '2aab1484e8c158f2bfb8c5ff41b57a525129131c957b5f93',
    '14f0f890e17b6af85609034fdc215d458cb887a857ba8c87',
    'c5f4d7fc4d5417e44e598df41c5dcd9c3cd8ee1888537973'
  ],
  whirlpool: [
    '19fa61d75522a4669b44e39c1d2e1726c530232130d407f89afee0964997f7a73e83be698b288febcf88e3e03c4f0757ea8964e59b63d93708b138cc42a66eb3',
    '4e2448a4c6f486bb16b6562c73b4020bf3043e3a731bce721ae1b303d97e6d4c7181eebdb6c57e277d0e34957114cbd6c797fc9d95d8b582d225292076d4eef5',
    '5ecdbd963688fb48034061ebb30a24762df5ee7ac06a8db1911e0656d44fd96dc8cc4a4f7a1bbf463a2d9d20cb384d510a9c458daf49f8979c449ccd347eaa23',
    'fce41629a1e92a68304a71981ff332b9d7af85672f582ebbe182f68bcde9080ea2878e22a92631d08a82ac7b1513b30a1b2848220ebfb9eb4441803984dc3b55'
  ],
  xxh32: [
    '02cc5d05',
    '32d153ff',
    '3211980e',
    'd4026b59'
  ],
  xxh64: [
    'ef46db3751d8e999',
    '44bc2cf5ad770999',
    'e4e90c740f7a090a',
    '2539942154c7ccf9'
  ]
};

// SHA-256 of the SWEEP outputs joined with newlines, per cipher id.
var SWEEP_DIGEST = {
  adler32: 'ecbc094eb9a42a7c2dae0ce9b7a16130fb86f6a22193cb3515ebbf876d4c0f7c',
  base58check: '0f2aab549adb8b97e82a42c9d9cd41de1037a19771c5e456d74f96ca6d7a1edf',
  blake2b: '9fa1d91998ff8a75bb7f03e5c8d6d298cc50db918eb633341d213a2aae6407ad',
  blake2s: '1637a5143daea43b75c672f3b33da6444f535b4e9dae7bfbe61c5638a10b140d',
  blake3: 'd9b9f06cec0a06d1055b3e8221639370c43756afd8713d9ad09ea42c691c44b8',
  crc32: 'b35958c7333f26b11e1f0e33a7135de29d44bd096573ff1e55dfe0c532864f9e',
  crc64: 'cd2f4ca0f7de7347ed11300d0294f328455dfbcdaa45ab798237d69ad538b217',
  csp: 'e77e714bdd3d8e184698c58608ad4fb4d33fa75dc15f3f6ce4c38122203bc08f',
  fletcher32: 'a97c07aa3738fa677032344c778ded91a68aff5855cebb51d18370a128f31417',
  fnv1a: 'a76e47d5c96ebdffb8fcfdb0d79e4f77dfd45bae134a379d73b7ed2c2924ded6',
  md5: 'e5efaba575f57f4addbad4f82d98c2b9df716b949488e6c8af85b9895b15a1c9',
  murmur3: '3a0af280a40b2e039ef69864befcde491f631c3b4e2532dcb637f73bdacf9e6d',
  ripemd128: '1051cb2b7fe6cabf34c4f088f297c10568a9349e825e7ef4825fe46230f709c0',
  ripemd160: 'cc850ba1012a93dba7bf6255a05ec93632f4f8949acbd6a9fffdef7e05de76f3',
  ripemd256: 'c49ac1e9fa011143400634e4e4e9feb31a79731e81d75de323091c4af32838fe',
  sha1: 'a6b1d66a2b2cf1930311af40cece783e6d2ede19afa4625f44f882d50cc13848',
  sha256: '76a09169c63348450e0dbf0af1d80c497a42ff065cf6354c56f059fb604e7d3a',
  'sha3-256': '7bca59b2421c508589c92467827476d181229f41791d1f198f770839e73a0583',
  sha512: '85f1f9a3349adc8e1618694c7ce40340ed3110cbf6d376ac8c6d35ea71e2d6c0',
  sri: '39247a91b5f87a986b99aeda2c0f7b4b622993b6768fa31ca247a7bfdcf84acd',
  tiger: 'c0690abb169ea02d8845070db98117161fbdb48a2f1db621bd65647986c2b814',
  whirlpool: '8e391e246ff5780270adf558cb951031eb316b3863b05e1b46fe88eb161f7b05',
  xxh32: '68183ca2dd78b8f275abf703a957a786d632f92c08fd1b8149633220e9ca923a',
  xxh64: '7d684430088e2a7ab4152d52e4a8df65206b93483e88c35af0be60f6d5c1a5d4'
};

// ------------------------------------------------------------ the vectors
Object.keys(V).forEach(function (id) {
  check(id + ': registered', function () {
    var d = CL.get(id);
    if (!d) throw new Error('no cipher ' + id);
    eq(d.cat, id === 'base58check' ? 'encoding' : 'hash', 'cat');
    eq(d.mono, true, 'mono');
    if (id !== 'base58check' && !d.oneWay) throw new Error('oneWay missing');
  });
  V[id].forEach(function (want, i) {
    check(id + ': ' + DIRECT_NAMES[i], function () {
      var got = enc(id, DIRECT[i]);
      if (/^sha256:/.test(want)) eq('sha256:' + sha256hex(got), want, 'digest of output');
      else eq(got, want, 'output');
    });
  });
  check(id + ': length sweep', function () {
    eq(sha256hex(SWEEP.map(function (s) { return enc(id, s); }).join('\n')), SWEEP_DIGEST[id], 'sweep digest');
  });
});
check('every hash-family cipher has vectors', function () {
  CL.list().forEach(function (d) {
    if (d.cat === 'hash' && !V[d.id]) throw new Error('no vectors for ' + d.id);
  });
});

// ------------------------------------------------- published test vectors
var PUBLISHED = [
  // RFC 1321 §A.5
  ['md5', 'message digest', 'f96b697d7cb7938d525a2f31aaf161d0'],
  ['md5', 'abcdefghijklmnopqrstuvwxyz', 'c3fcd3d76192e4007dfb496cca67e13b'],
  // FIPS 180-4 examples (the 448-bit message)
  ['sha1', 'abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq', '84983e441c3bd26ebaae4aa1f95129e5e54670f1'],
  ['sha256', 'abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq', '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1'],
  ['sha512', 'abc', 'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f'],
  // FIPS 202 example values
  ['sha3-256', 'abc', '3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532'],
  // RFC 7693 Appendix A / B
  ['blake2b', 'abc', 'ba80a53f981c4d0d6a2797b69f12f6e94c212f14685ac4b74b12bb6fdbffa2d17d87c5392aab792dc252d5de4533cc9518d38aa8dbf1925ab92386edd4009923'],
  ['blake2s', 'abc', '508c5e8c327c14e2e1a72ba34eeb452f37458b209ed63a294d999b4c86675982'],
  // BLAKE3 reference empty-input digest
  ['blake3', '', 'af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262'],
  // RIPEMD designers' page (Bosselaers)
  ['ripemd128', 'message digest', '9e327b3d6e523062afc1132d7df9d1b8'],
  ['ripemd160', 'message digest', '5d0689ef49d2fae572b881b123a85ffa21595f36'],
  ['ripemd256', 'message digest', '87e971759a1ce47a514d5c914c392c9018c7c46bc14465554afcdf54a5070c0e'],
  // Tiger designers' page (original padding)
  ['tiger', 'abc', '2aab1484e8c158f2bfb8c5ff41b57a525129131c957b5f93'],
  ['tiger', 'Tiger', 'dd00230799f5009fec6debc838bb6a27df2b9d6f110c7937'],
  // Whirlpool ISO test vector
  ['whirlpool', 'abc', '4e2448a4c6f486bb16b6562c73b4020bf3043e3a731bce721ae1b303d97e6d4c7181eebdb6c57e277d0e34957114cbd6c797fc9d95d8b582d225292076d4eef5'],
  // CRC catalog check values ("123456789")
  ['crc32', '123456789', 'cbf43926'],
  ['crc64', '123456789', '995dc9bbdf1939fa'],
  // Wikipedia examples
  ['adler32', 'Wikipedia', '11e60398'],
  ['fletcher32', 'abcde', 'f04fc729'],
  ['fletcher32', 'abcdef', '56502d2a'],
  ['fletcher32', 'abcdefgh', 'ebe19591'],
  ['fnv1a', 'a', 'e40c292c'],
  ['fnv1a', 'foobar', 'bf9cf968'],
  ['murmur3', 'The quick brown fox jumps over the lazy dog', '2e4ff723'],
  // xxHash reference: empty input, seed 0
  ['xxh32', '', '02cc5d05'],
  ['xxh64', '', 'ef46db3751d8e999'],
  // Base58Check of an empty payload with version 0
  ['base58check', '', '1Wh4bh']
];
PUBLISHED.forEach(function (v) {
  check(v[0] + ': published ' + JSON.stringify(v[1].slice(0, 24)), function () { eq(enc(v[0], v[1]), v[2], 'output'); });
});

// ------------------------------------------------------------ Base58Check
var B58C = CL.get('base58check');
check('base58check: round trips', function () {
  ['hello', 'Hello, World!', UNI, LONG, '\u0000lead'].forEach(function (s) { eq(B58C.decode(B58C.encode(s)), s, 'round trip'); });
  eq(B58C.encode('hello'), '12L5B5yqsf7vwb', 'encode hello');
});
check('base58check: tolerates spaces, line breaks and stray characters', function () {
  eq(B58C.decode('  12L5B5yqsf7vwb \n'), 'hello', 'padded');
  eq(B58C.decode('12L5B 5yqs f7vwb'), 'hello', 'spaced');
  eq(B58C.decode('"12L5B5yqsf7vwb".'), 'hello', 'quoted');
  eq(B58C.decode(''), '', 'empty');
  eq(B58C.decode('   '), '', 'blank');
});
check('base58check: reports bad input without throwing', function () {
  eq(B58C.decode('12L5B5yqsf7vwc'), 'checksum mismatch', 'one character changed');
  eq(B58C.decode('12L5B5yqsf7wvb'), 'checksum mismatch', 'two characters swapped');
  eq(B58C.decode('1'), 'too short for Base58Check', 'too short');
  eq(typeof B58C.decode(null), 'string', 'null');
  eq(typeof B58C.decode('0OIl'), 'string', 'only invalid characters');
});

// --------------------------------------------------------- shared library
check('CL.lib primitives', function () {
  var abc = new Uint8Array([97, 98, 99]);
  eq(CL.util.hex(CL.lib.md5(abc)), '900150983cd24fb0d6963f7d28e17f72', 'md5');
  eq(CL.util.hex(CL.lib.sha1(abc)), 'a9993e364706816aba3e25717850c26c9cd0d89d', 'sha1');
  eq(CL.util.hex(CL.lib.sha256(abc)), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', 'sha256');
  eq(CL.util.hex(CL.lib.sha512(abc)).slice(0, 16), 'ddaf35a193617aba', 'sha512');
  eq(CL.lib.crc32(CL.util.utf8('123456789')), 0xcbf43926, 'crc32 is a uint32 number');
  eq(CL.lib.sha256(abc) instanceof Uint8Array && CL.lib.sha256(abc).length, 32, 'sha256 returns 32 bytes');
  eq(CL.lib.sha512(abc).length, 64, 'sha512 length');
  eq(CL.util.hex(CL.lib.sha256([97, 98, 99])), CL.util.hex(CL.lib.sha256(abc)), 'plain arrays accepted');
  eq(CL.util.hex(CL.lib.sha256(new Uint8Array(0))), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', 'empty');
});

// ------------------------------------------------------- robustness, speed
check('encode never throws on odd input', function () {
  var odd = ['\ud800', 'x\udfffy', '\u0000', '🙂'.repeat(3000), null, undefined, 12345];
  Object.keys(V).forEach(function (id) {
    odd.forEach(function (s) { var o = enc(id, s); if (typeof o !== 'string' || !o) throw new Error(id + ' gave ' + o); });
  });
});
check('hex outputs are lowercase and full length', function () {
  var LEN = { md5: 32, sha1: 40, sha256: 64, sha512: 128, 'sha3-256': 64, blake2b: 128, blake2s: 64, blake3: 64, ripemd128: 32, ripemd160: 40,
    ripemd256: 64, tiger: 48, whirlpool: 128, crc32: 8, crc64: 16, adler32: 8, fletcher32: 8, fnv1a: 8, murmur3: 8, xxh32: 8, xxh64: 16 };
  Object.keys(LEN).forEach(function (id) {
    ['', 'abc', UNI].forEach(function (s) {
      var o = enc(id, s);
      if (!/^[0-9a-f]+$/.test(o) || o.length !== LEN[id]) throw new Error(id + ' gave ' + o);
    });
  });
  if (!/^sha384-[A-Za-z0-9+/]{64}$/.test(enc('sri', 'x'))) throw new Error('sri format');
  if (!/^'sha256-[A-Za-z0-9+/]{43}='$/.test(enc('csp', 'x'))) throw new Error('csp format');
});
check('2,000 characters encode in well under 50 ms (first call included)', function () {
  var ascii = LONG.slice(0, 2000), cjk = '日本語の文章🙂'.repeat(300).slice(0, 2000), slow = [];
  Object.keys(V).forEach(function (id) {
    [ascii, cjk].forEach(function (s, k) {
      var t0 = process.hrtime.bigint();
      enc(id, s);
      var ms = Number(process.hrtime.bigint() - t0) / 1e6;
      if (ms > 40) slow.push(id + (k ? ' (CJK)' : '') + ' ' + ms.toFixed(1) + ' ms');
    });
  });
  if (slow.length) throw new Error('slow: ' + slow.join(', '));
});

console.log(passed + ' passed, ' + failed + ' failed');
if (failed) process.exitCode = 1;
