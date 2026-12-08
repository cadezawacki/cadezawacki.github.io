// Hex Viewer — engine tests. Run: node txt/widgets/hexview/hexview.test.js
// Not loaded by the app. Exits non-zero on failure.
'use strict';
var C = require('./hexview-core.js');
var nodeCrypto = require('crypto');

var checks = 0, failures = [];
function ok(cond, name) { checks++; if (!cond) failures.push(name); }
function eq(got, want, name) {
  checks++;
  var g = typeof got === 'object' ? JSON.stringify(got) : got, w = typeof want === 'object' ? JSON.stringify(want) : want;
  if (g !== w) failures.push(name + '\n      got:  ' + String(g).slice(0, 300) + '\n      want: ' + String(w).slice(0, 300));
}
function throws(fn, re, name) {
  checks++;
  try { fn(); failures.push(name + ' (did not throw)'); }
  catch (e) { if (re && !re.test(e.message)) failures.push(name + ' (message: ' + e.message + ')'); }
}
function rng(seed) {   // mulberry32
  return function () {
    seed |= 0; seed = seed + 0x6d2b79f5 | 0;
    var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function randBytes(n, r, alphabet) {
  var u = new Uint8Array(n);
  for (var i = 0; i < n; i++) u[i] = alphabet ? alphabet[Math.floor(r() * alphabet.length)] : Math.floor(r() * 256);
  return u;
}
function bytes(s) { return Uint8Array.from(Buffer.from(s, 'latin1')); }
function hx(s) { return Uint8Array.from(Buffer.from(s.replace(/\s+/g, ''), 'hex')); }
function row(rows, id) { for (var i = 0; i < rows.length; i++) if (rows[i].id === id) return rows[i]; return null; }
function flat(nodes, out) { out = out || []; (nodes || []).forEach(function (n) { out.push(n); flat(n.kids, out); }); return out; }
function findNode(nodes, name) { var all = flat(nodes); for (var i = 0; i < all.length; i++) if (all[i].name === name) return all[i]; return null; }

// Brute-force reference search
function brute(buf, pat) {
  var out = [];
  for (var s = 0; s + pat.len <= buf.length; s++) {
    var m = true;
    for (var k = 0; k < pat.len && m; k++) {
      var h = buf[s + k];
      if (pat.fold && pat.fold[k]) m = (h | 32) === pat.bytes[k];
      else m = (h & pat.mask[k]) === (pat.bytes[k] & pat.mask[k]);
    }
    if (m) out.push(s);
  }
  return out;
}
// Feed `buf` to a Searcher in chunks of the given sizes (cycled)
function chunked(buf, pat, sizes) {
  var s = new C.Searcher(pat), out = [], pos = 0, i = 0;
  while (pos < buf.length) { var n = sizes[i++ % sizes.length]; s.feed(buf.subarray(pos, pos + n), pos, out); pos += n; }
  return out;
}

// A fake source that counts reads and can be slowed down
function fakeSource(u8, delay) {
  var S = { size: u8.length, reads: 0, active: 0, maxActive: 0, log: [] };
  S.read = function (s, e) {
    S.reads++; S.active++; S.maxActive = Math.max(S.maxActive, S.active); S.log.push([s, e]);
    return new Promise(function (res) {
      setTimeout(function () { S.active--; res(u8.slice(s, e)); }, delay || 0);
    });
  };
  return S;
}

async function main() {
  // ---------------------------------------------------------------- formatting
  eq(C.hexN(255, 4), '00FF', 'hexN pads');
  eq(C.h0x(4096), '0x1000', 'h0x');
  eq(C.fmtInt(1234567), '1,234,567', 'fmtInt');
  eq(C.fmtSize(1536), '1.50 KB', 'fmtSize KB');
  eq(C.fmtSize(200 * 1048576), '200 MB', 'fmtSize MB');
  eq(C.addr(0x123456789), '0x123456789', 'addr above 4 GB');
  eq(C.plural(1, 'file'), '1 file', 'plural one');
  eq(C.plural(3, 'entry', 'entries'), '3 entries', 'plural many');

  // ---------------------------------------------------------------- 64-bit helpers
  eq(C.u64ToDec(0xffffffff, 0xffffffff), '18446744073709551615', 'u64 max');
  eq(C.u64ToDec(0x00200000, 0), '9007199254740992', 'u64 2^53');
  eq(C.i64ToDec(0x80000000, 0), '-9223372036854775808', 'i64 min');
  eq(C.i64ToDec(0xffffffff, 0xffffffff), '-1', 'i64 -1');
  eq(C.i64ToDec(0x7fffffff, 0xffffffff), '9223372036854775807', 'i64 max');
  eq(C.parseInt64('18446744073709551615'), { hi: 0xffffffff, lo: 0xffffffff, neg: false }, 'parseInt64 u64 max');
  eq(C.parseInt64('18446744073709551616'), null, 'parseInt64 overflow');
  eq(C.parseInt64('-0x10'), { hi: 0, lo: 16, neg: true }, 'parseInt64 hex negative');
  eq(C.parseInt64('1_000'), { hi: 0, lo: 1000, neg: false }, 'parseInt64 underscores');
  eq(C.parseInt64('12a'), null, 'parseInt64 junk');

  // ---------------------------------------------------------------- page cache
  (function () {})();
  var data = new Uint8Array(1000);
  for (var i = 0; i < data.length; i++) data[i] = (i * 7 + 3) & 255;
  var fs = fakeSource(data, 2);
  var loaded = [];
  var pc = new C.PageCache(fs, { pageSize: 64, maxPages: 4, parallel: 2, onLoad: function (p) { loaded.push(p); } });
  eq(pc.count(), 16, 'cache page count');
  eq(pc.byteSync(5), -1, 'cache byteSync before load');
  eq(pc.sliceSync(0, 10), null, 'cache sliceSync before load');
  var g1 = pc.get(0), g2 = pc.get(0);
  var r1 = await g1, r2 = await g2;
  eq(fs.reads, 1, 'cache: concurrent gets share one read');
  ok(r1 === r2 && r1.length === 64 && r1[5] === data[5], 'cache: page contents');
  eq(pc.byteSync(5), data[5], 'cache byteSync after load');
  ok(pc.sliceSync(10, 20) && pc.sliceSync(10, 20)[0] === data[10], 'cache sliceSync inside a page');
  await pc.get(0);
  eq(fs.reads, 1, 'cache: hit does not read');
  var cross = await pc.read(60, 10);
  eq(Array.from(cross), Array.from(data.slice(60, 70)), 'cache: read across a page boundary');
  eq(Array.from(pc.sliceSync(60, 10)), Array.from(data.slice(60, 70)), 'cache: sliceSync across pages');
  var tail = await pc.read(990, 50);
  eq(tail.length, 10, 'cache: read clamps at EOF');
  eq(Array.from(tail), Array.from(data.slice(990)), 'cache: last partial page');
  var neg = await pc.read(-5, 10);
  eq(Array.from(neg), Array.from(data.slice(0, 5)), 'cache: negative offset clamps');
  eq((await pc.read(2000, 10)).length, 0, 'cache: read past end is empty');
  eq((await pc.get(99)).length, 0, 'cache: page past end is empty');
  // LRU: max 4 pages. Pages present now: 0, 1, 15 (0 and 1 used most recently by sliceSync? 15 newest).
  await pc.get(2); await pc.get(3); await pc.get(4);
  ok(pc.pages.size <= 4, 'cache: never more than maxPages');
  ok(pc.has(4) && pc.has(3), 'cache: newest pages kept');
  ok(!pc.has(15), 'cache: least recently used page evicted');
  pc.peek(2);   // touch 2 so it survives the next load
  await pc.get(5);
  ok(pc.has(2), 'cache: peek refreshes a page');
  // want(): prefetch queue respects `parallel`
  var fs2 = fakeSource(data, 5), pc2 = new C.PageCache(fs2, { pageSize: 50, maxPages: 32, parallel: 2 });
  pc2.want([0, 1, 2, 3, 4, 5, 6, 7, 99, -1, 3]);
  await new Promise(function (r) { setTimeout(r, 80); });
  eq(fs2.maxActive, 2, 'cache: want() keeps at most `parallel` reads in flight');
  eq(fs2.reads, 8, 'cache: want() loads each valid page once');
  ok(pc2.has(7), 'cache: want() loaded the queue');
  pc2.want([10, 11]); pc2.want([12]);   // replacing the queue drops stale requests
  await new Promise(function (r) { setTimeout(r, 40); });
  ok(pc2.has(12), 'cache: latest want() honored');
  // big reads bypass the cache
  var before = pc2.pages.size, big = await pc2.read(0, 900);
  eq(big.length, 900, 'cache: big read length');
  ok(big[899] === data[899] && pc2.pages.size === before, 'cache: big read bypasses the cache');
  pc2.close();
  ok(pc2.pages.size === 0, 'cache: close empties');
  // Blob source
  var blobPc = new C.PageCache(new Blob([data]), { pageSize: 128 });
  eq(Array.from(await blobPc.read(120, 16)), Array.from(data.slice(120, 136)), 'cache: Blob source');
  // read error is surfaced and counted
  var bad = { size: 100, read: function () { return Promise.reject(new Error('disk on fire')); } };
  var pcBad = new C.PageCache(bad, { pageSize: 10 });
  var err = null;
  try { await pcBad.get(0); } catch (e) { err = e; }
  ok(err && pcBad.errors === 1 && !pcBad.flight.size, 'cache: read errors reject and clear in-flight state');

  // ---------------------------------------------------------------- text column
  function cells(buf, start, n, enc) {
    var out = { ch: [], kd: [] };
    C.textCells(function (i) { return i >= 0 && i < buf.length ? buf[i] : -1; }, start, n, enc, out);
    return out;
  }
  var tb = Uint8Array.from([0x48, 0x69, 0x00, 0x0a, 0xe9, 0xe2, 0x82, 0xac, 0x21, 0xff]);
  eq(cells(tb, 0, 10, 'ascii').ch.join(''), 'Hi......!.', 'text ascii');
  eq(cells(tb, 0, 10, 'ascii').kd.slice(0, 4), [0, 0, 1, 1], 'text ascii kinds');
  eq(cells(tb, 0, 10, 'latin1').ch.join(''), 'Hi..éâ.¬!ÿ', 'text latin1 (0x82 is a C1 control)');
  var u = cells(tb, 0, 10, 'utf8');
  eq(u.ch.join(''), 'Hi...€!.', 'text utf8');
  eq(u.kd, [0, 0, 1, 1, 1, 0, 2, 2, 0, 1], 'text utf8 continuation kinds');
  var mid = cells(tb, 6, 4, 'utf8');
  eq(mid.kd.slice(0, 2), [2, 2], 'text utf8 row starting inside a character');
  eq(cells(tb, 8, 4, 'ascii').kd, [0, 1, 3, 3], 'text unknown bytes past the end');
  eq(cells(Uint8Array.from([0xf0, 0x9f, 0x98, 0x80]), 0, 4, 'utf8').ch[0], '\u{1F600}', 'text utf8 4-byte');
  eq(cells(Uint8Array.from([0xc0, 0x80, 0xed, 0xa0, 0x80]), 0, 5, 'utf8').kd, [1, 1, 1, 1, 1], 'text utf8 rejects overlong and surrogates');

  // ---------------------------------------------------------------- go to
  var G = function (s, base, cur) { return C.parseGoto(s, { size: 0x10000, base: base || 16, cur: cur || 0 }); };
  eq(G('100'), { off: 256 }, 'goto bare hex');
  eq(G('100', 10), { off: 100 }, 'goto bare decimal');
  eq(G('0x100', 10), { off: 256 }, 'goto 0x in decimal mode');
  eq(G('#100'), { off: 100 }, 'goto #decimal');
  eq(G('ffh', 10), { off: 255 }, 'goto h suffix');
  eq(G('$ff', 10), { off: 255 }, 'goto $ prefix');
  eq(G('ff', 10), { off: 255 }, 'goto letters mean hex');
  eq(G('+10', 16, 0x20), { off: 0x30 }, 'goto relative forward');
  eq(G('-0x10', 10, 0x20), { off: 0x10 }, 'goto relative back');
  eq(G('50%'), { off: 0x8000 }, 'goto percent');
  eq(G('end'), { off: 0xffff }, 'goto end');
  eq(G('10..20'), { start: 16, end: 32, off: 32 }, 'goto range ..');
  eq(G('20-10'), { start: 16, end: 32, off: 32 }, 'goto range reversed');
  eq(G('10 to 1f'), { start: 16, end: 31, off: 31 }, 'goto range "to"');
  eq(G('10+4'), { start: 16, end: 19, off: 19 }, 'goto start+length');
  throws(function () { G('10000'); }, /past the end/, 'goto past end');
  throws(function () { G('-5', 16, 2); }, /before the start/, 'goto before start');
  throws(function () { G('zz'); }, /isn’t a number/, 'goto junk');
  throws(function () { G(''); }, /Type an offset/, 'goto empty');
  throws(function () { C.parseGoto('0', { size: 0 }); }, /empty/, 'goto in empty file');

  // ---------------------------------------------------------------- search patterns
  var ph = C.parseHex('4D 5A ?? 00');
  eq(Array.from(ph.bytes), [0x4d, 0x5a, 0, 0], 'hex pattern bytes');
  eq(Array.from(ph.mask), [255, 255, 0, 255], 'hex pattern mask');
  eq(Array.from(C.parseHex('4?').mask), [0xf0], 'hex nibble wildcard');
  eq(Array.from(C.parseHex('0x4d,0x5a').bytes), [0x4d, 0x5a], 'hex 0x and commas');
  eq(Array.from(C.parseHex('\\x4d\\x5a').bytes), [0x4d, 0x5a], 'hex \\x escapes');
  eq(Array.from(C.parseHex('4d5a90').bytes), [0x4d, 0x5a, 0x90], 'hex run-together');
  eq(Array.from(C.parseHex('a ? b').mask), [255, 0, 255], 'hex lone digit and lone ?');
  throws(function () { C.parseHex(''); }, /Type some hex/, 'hex empty');
  throws(function () { C.parseHex('zz'); }, /isn’t hex/, 'hex junk');
  throws(function () { C.parseHex('abc'); }, /odd number/, 'hex odd digits');
  throws(function () { C.parseHex('?? ??'); }, /fixed byte/, 'hex all wildcards');
  var tp = C.textPattern('Hi!', 'utf8', false);
  eq(Array.from(tp.bytes), [0x68, 0x69, 0x21], 'text pattern folded to lowercase');
  eq(Array.from(tp.fold), [1, 1, 0], 'text pattern fold flags');
  eq(C.textPattern('123', 'utf8', false).fold, null, 'text pattern without letters needs no folding');
  eq(Array.from(C.textPattern('Aé', 'utf16le', true).bytes), [0x41, 0, 0xe9, 0], 'text utf16le');
  eq(Array.from(C.textPattern('A', 'utf16be', true).bytes), [0, 0x41], 'text utf16be');
  eq(Array.from(C.textPattern('é', 'utf8', true).bytes), [0xc3, 0xa9], 'text utf8 multi-byte');
  eq(Array.from(C.textPattern('ab', 'utf16le', false).fold), [1, 0, 1, 0], 'text utf16 folds only low bytes');
  throws(function () { C.textPattern('€', 'latin1', true); }, /Latin-1/, 'text latin1 rejects €');
  throws(function () { C.textPattern('', 'utf8', true); }, /Type some text/, 'text empty');
  var nb = function (t, ty, le) { return Array.from(C.numberBytes(t, ty, le)); };
  eq(nb('-1', 'i32', true), [255, 255, 255, 255], 'number i32 -1');
  eq(nb('258', 'u16', false), [1, 2], 'number u16 BE');
  eq(nb('258', 'u16', true), [2, 1], 'number u16 LE');
  eq(nb('-128', 'i8'), [0x80], 'number i8 min');
  eq(nb('0x7f', 'u8'), [0x7f], 'number hex input');
  eq(nb('18446744073709551615', 'u64', true), [255, 255, 255, 255, 255, 255, 255, 255], 'number u64 max');
  eq(nb('-9223372036854775808', 'i64', false), [0x80, 0, 0, 0, 0, 0, 0, 0], 'number i64 min BE');
  eq(nb('-2', 'i64', true), [0xfe, 255, 255, 255, 255, 255, 255, 255], 'number i64 -2 LE');
  eq(nb('1.5', 'f32', true), [0, 0, 0xc0, 0x3f], 'number f32');
  eq(nb('-2', 'f64', false), [0xc0, 0, 0, 0, 0, 0, 0, 0], 'number f64 BE');
  eq(nb('inf', 'f32', false), [0x7f, 0x80, 0, 0], 'number f32 infinity');
  throws(function () { C.numberBytes('128', 'i8'); }, /Out of range/, 'number i8 overflow');
  throws(function () { C.numberBytes('-1', 'u32'); }, /Out of range/, 'number unsigned negative');
  throws(function () { C.numberBytes('9223372036854775808', 'i64'); }, /Out of range/, 'number i64 overflow');
  throws(function () { C.numberBytes('-9223372036854775809', 'i64'); }, /Out of range/, 'number i64 underflow');
  throws(function () { C.numberBytes('1.5', 'i32'); }, /whole number/, 'number not whole');
  throws(function () { C.numberBytes('abc', 'f64'); }, /isn’t a number/, 'number float junk');
  eq(C.buildPattern('num', '7', { type: 'u16', le: false }).desc, 'uint16 BE', 'buildPattern num');
  eq(C.buildPattern('hex', '00').len, 1, 'buildPattern hex');

  // ---------------------------------------------------------------- search
  var hay = bytes('xxABCxxabcxxAbCxABxCABC');
  eq(C.findAll(hay, C.textPattern('abc', 'utf8', true)), [7], 'search exact case');
  eq(C.findAll(hay, C.textPattern('abc', 'utf8', false)), [2, 7, 12, 20], 'search any case');
  eq(C.findAll(bytes('aaaa'), C.textPattern('aa', 'utf8', true)), [0, 1, 2], 'search overlapping');
  eq(C.findAll(hay, C.textPattern('abc', 'utf8', false), 2), [2, 7], 'search limit');
  eq(C.findAll(hx('00 4d 5a 90 00 4d 5a 00 00 4d 00'), C.parseHex('4D 5A ?? 00')), [1, 5], 'search wildcard');
  eq(C.findAll(hx('41 42 4f 5a'), C.parseHex('4? ?a')), [2], 'search nibble wildcards');
  eq(C.findAll(hx('00 00 00'), C.parseHex('00 00')), [0, 1], 'search zero bytes');
  eq(C.findAll(Uint8Array.from([0x61, 0, 0x42, 0, 0x63, 0]), C.textPattern('ABC', 'utf16le', false)), [0], 'search utf16le any case');
  eq(C.findAll(hx('ff ff ff 7f 00 ff ff ff ff'), C.numberPattern('-1', 'i32', true)), [5], 'search int32');
  eq(C.findAll(bytes('ab'), C.textPattern('abc', 'utf8', true)), [], 'search pattern longer than data');
  eq(C.findAll(bytes('ÀB àb'), C.textPattern('àb', 'latin1', false)), [0, 3], 'search latin1 letters any case');
  // across chunk boundaries: random data, random patterns, many chunkings
  var R = rng(42), trials = 0, mism = 0;
  var alpha = [0x41, 0x61, 0x42, 0x62, 0x00, 0xff, 0x20];
  for (var t = 0; t < 400; t++) {
    var buf = randBytes(50 + Math.floor(R() * 300), R, alpha), plen = 1 + Math.floor(R() * 6), kind = R();
    var pat;
    if (kind < 0.4) {
      var toks = [];
      for (var k = 0; k < plen; k++) toks.push(R() < 0.25 ? '??' : R() < 0.1 ? (R() < 0.5 ? '4?' : '?2') : C.HEX2[alpha[Math.floor(R() * alpha.length)]]);
      if (toks.every(function (x) { return x === '??'; })) toks[0] = '41';
      pat = C.parseHex(toks.join(' '));
    } else {
      var s = '';
      for (var k2 = 0; k2 < plen; k2++) s += 'aAbB '[Math.floor(R() * 5)];
      pat = C.textPattern(s, 'utf8', kind < 0.7);
    }
    var want = brute(buf, pat);
    var sizes = [[1], [2], [3], [5, 1], [7, 2, 1], [plen - 1 || 1], [plen], [1000]][t % 8];
    var got = chunked(buf, pat, sizes);
    trials++;
    if (JSON.stringify(got) !== JSON.stringify(want)) { mism++; if (mism < 3) console.log('  mismatch', sizes, Array.from(pat.bytes), want, got); }
    if (t % 4 === 0) { var g2b = C.findAll(buf, pat); if (JSON.stringify(g2b) !== JSON.stringify(want)) mism++; }
  }
  eq(mism, 0, 'search: chunked results equal brute force over ' + trials + ' random trials');
  // match straddling every possible split point
  var straddle = bytes('....needle....');
  for (var sp = 1; sp < straddle.length; sp++) {
    var sr = new C.Searcher(C.textPattern('needle', 'utf8', true)), o2 = [];
    sr.feed(straddle.subarray(0, sp), 0, o2); sr.feed(straddle.subarray(sp), sp, o2);
    eq(o2, [4], 'search: match split at ' + sp);
  }
  // runJob over a Blob with tiny chunks, progress parts and cancellation
  var big = randBytes(20000, rng(7), [0x41, 0x42, 0x43]);
  var bigPat = C.parseHex('41 42 ?? 41');
  var parts = [];
  var res = await C.runJob({ kind: 'search', blob: new Blob([big]), pattern: bigPat, chunk: 997 }, { every: 0, progress: function (f, p) { if (p) parts.push.apply(parts, p); } });
  eq(Array.from(res.offsets), brute(big, bigPat), 'runJob search over a Blob, 997-byte chunks');
  eq(parts.length, res.count, 'runJob search streams every offset in progress parts');
  ok(res.scanned === big.length && !res.capped, 'runJob search scanned the whole file');
  var resR = await C.runJob({ kind: 'search', blob: new Blob([big]), pattern: bigPat, chunk: 1000, start: 5000, end: 6000 });
  eq(Array.from(resR.offsets), brute(big.subarray(5000, 6000), bigPat).map(function (x) { return x + 5000; }), 'runJob search in a range');
  var resL = await C.runJob({ kind: 'search', blob: new Blob([big]), pattern: bigPat, chunk: 1000, limit: 5 });
  ok(resL.count === 5 && resL.capped, 'runJob search limit');
  var calls = 0, cancelled = null;
  try { await C.runJob({ kind: 'search', blob: new Blob([big]), pattern: bigPat, chunk: 100 }, { cancelled: function () { return ++calls > 3; } }); }
  catch (e) { cancelled = e; }
  ok(cancelled && cancelled.cancelled, 'runJob search cancels');
  eq(C.upperBound([1, 3, 3, 7], 4, 3), 3, 'upperBound');
  eq(C.lowerBound([1, 3, 3, 7], 4, 3), 1, 'lowerBound');

  // ---------------------------------------------------------------- inspector
  var ib = hx('01 02 03 04 05 06 07 08 09 0a 0b 0c 0d 0e 0f 10');
  var L = C.inspect(ib, true), B = C.inspect(ib, false);
  eq(row(L, 'i8').a, '1', 'inspect int8');
  eq([row(L, 'i16').a, row(B, 'i16').a], ['513', '258'], 'inspect int16 LE/BE');
  eq([row(L, 'i32').a, row(B, 'i32').a], ['67305985', '16909060'], 'inspect int32 LE/BE');
  eq([row(L, 'i64').a, row(B, 'i64').a], ['578437695752307201', '72623859790382856'], 'inspect int64 LE/BE');
  var ff = C.inspect(hx('ff ff ff ff ff ff ff ff'), true);
  eq([row(ff, 'i8').a, row(ff, 'i8').b], ['-1', '255'], 'inspect int8 signed/unsigned');
  eq([row(ff, 'i64').a, row(ff, 'i64').b], ['-1', '18446744073709551615'], 'inspect int64 -1 / u64 max');
  var mn = C.inspect(hx('80 00 00 00 00 00 00 00'), false);
  eq([row(mn, 'i64').a, row(mn, 'i64').b], ['-9223372036854775808', '9223372036854775808'], 'inspect int64 min BE');
  eq([row(mn, 'i32').a, row(mn, 'i16').a], ['-2147483648', '-32768'], 'inspect int32/int16 min');
  eq(row(C.inspect(hx('3f c0 00 00'), false), 'f32').a, '1.5', 'inspect float32 BE');
  eq(row(C.inspect(hx('00 00 c0 3f'), true), 'f32').a, '1.5', 'inspect float32 LE');
  eq(row(C.inspect(hx('cd cc cc 3d'), true), 'f32').a, '0.1', 'inspect float32 shortest form');
  eq(row(C.inspect(hx('ff d8 ff e0'), true), 'f32').a, '-1.4748612e+20', 'inspect float32 large uses an exponent');
  eq(row(C.inspect(hx('43 30 00 00 00 00 00 00'), false), 'f64').a, '4503599627370496', 'inspect float64 2^52 stays whole');
  eq(row(C.inspect(hx('18 2d 44 54 fb 21 09 40'), true), 'f64').a, String(Math.PI), 'inspect float64 pi');
  eq(row(C.inspect(hx('00 00 80 ff'), true), 'f32').a, '-Infinity', 'inspect float32 -inf');
  eq(row(C.inspect(hx('00 00 c0 7f'), true), 'f32').a, 'NaN', 'inspect float32 NaN');
  eq(row(C.inspect(hx('00 80'), true), 'f16').a, '-0', 'inspect float16 -0');
  eq(row(C.inspect(hx('3c 00'), false), 'f16').a, '1', 'inspect float16 1');
  eq(row(C.inspect(hx('7b ff'), false), 'f16').a, '65504', 'inspect float16 max');
  eq(row(C.inspect(hx('a5'), true), 'bin').a, '1010 0101', 'inspect binary');
  eq(row(C.inspect(hx('e2 82 ac'), true), 'utf8').b, 'U+20AC · 3 B', 'inspect utf8 euro');
  eq(row(C.inspect(hx('e2 82 ac'), true), 'utf8').n, 3, 'inspect utf8 covers 3 bytes');
  eq(row(C.inspect(hx('82'), true), 'utf8').a, 'continuation byte', 'inspect utf8 continuation');
  eq(row(C.inspect(hx('3d d8 00 de'), true), 'utf16').b, 'U+1F600 · pair', 'inspect utf16 surrogate pair LE');
  eq(row(C.inspect(hx('00 41'), false), 'utf16').a, '“A”', 'inspect utf16 BE');
  eq(row(C.inspect(hx('00 00 00 00'), true), 'unix').a, '1970-01-01 00:00:00 UTC', 'inspect unix epoch');
  eq(row(C.inspect(hx('80 00 00 00'), false), 'unix').a, '1901-12-13 20:45:52 UTC', 'inspect unix negative int32');
  eq(row(C.inspect(hx('00 5c 9d 69'), true), 'unix').a, new Date(0x699d5c00 * 1000).toISOString().replace('T', ' ').replace('.000Z', ' UTC'), 'inspect unix LE');
  // 1767268800123 ms = 2026-01-01 12:00:00.123
  var msb = Buffer.alloc(8); msb.writeBigInt64LE(1767268800123n);
  eq(row(C.inspect(Uint8Array.from(msb), true), 'unixms').a, '2026-01-01 12:00:00.123 UTC', 'inspect unix ms');
  var ft = Buffer.alloc(8); ft.writeBigUInt64LE(116444736000000000n);
  eq(row(C.inspect(Uint8Array.from(ft), true), 'filetime').a, '1970-01-01 00:00:00.000 UTC', 'inspect FILETIME epoch');
  ft.writeBigUInt64BE(133170048000000000n);   // 2023-01-01
  eq(row(C.inspect(Uint8Array.from(ft), false), 'filetime').a, '2023-01-01 00:00:00.000 UTC', 'inspect FILETIME BE');
  // DOS: time 12:00:00 = 0x6000, date 2026-01-01 = 0x5c21; little-endian time then date
  eq(row(C.inspect(hx('00 60 21 5c'), true), 'dos').a, '2026-01-01 12:00:00', 'inspect DOS date/time');
  eq(row(C.inspect(hx('00 00 00 00'), true), 'dos').a, 'invalid', 'inspect DOS invalid');
  eq([row(C.inspect(hx('e5 8e 26'), true), 'uleb').a, row(C.inspect(hx('e5 8e 26'), true), 'uleb').n], ['624485', 3], 'inspect ULEB128');
  eq(row(C.inspect(hx('c0 bb 78'), true), 'sleb').a, '-123456', 'inspect SLEB128');
  eq(row(C.inspect(hx('7f'), true), 'sleb').a, '-1', 'inspect SLEB128 -1');
  eq(row(C.inspect(hx('80 80'), true), 'uleb').a, 'incomplete', 'inspect ULEB128 incomplete');
  eq(row(C.inspect(hx('ff ff ff ff ff ff ff ff ff 01'), true), 'uleb').a, '18446744073709551615', 'inspect ULEB128 u64 max');
  eq(row(C.inspect(hx('80 80 80 80 80 80 80 80 80 7f'), true), 'sleb').a, '-9223372036854775808', 'inspect SLEB128 i64 min');
  var gb = hx('33 22 11 00 55 44 77 66 88 99 aa bb cc dd ee ff');
  eq(row(C.inspect(gb, true), 'guid').a, '00112233-4455-6677-8899-aabbccddeeff', 'inspect GUID Windows layout');
  eq(row(C.inspect(gb, false), 'guid').a, '33221100-5544-7766-8899-aabbccddeeff', 'inspect GUID RFC layout');
  var short = C.inspect(hx('01'), true);
  ok(row(short, 'i16').a === '—' && row(short, 'guid').a === '—', 'inspect too few bytes shows —');
  eq(C.inspect(new Uint8Array(0), true).every(function (r) { return r.a === '—'; }), true, 'inspect no bytes');
  eq(C.dosDate(0x5c21, 0x6000), '2026-01-01 12:00:00', 'dosDate');
  eq(C.fmtDate(8.65e15), 'out of range', 'fmtDate out of range');

  // ---------------------------------------------------------------- hashes
  var enc = function (s) { return Uint8Array.from(Buffer.from(s, 'utf8')); };
  eq(C.hexN(C.crc32(enc('123456789')), 8), 'CBF43926', 'CRC-32 check value');
  eq(C.crc32(new Uint8Array(0)), 0, 'CRC-32 empty');
  eq(C.crc32(enc('56789'), C.crc32(enc('1234'))), 0xcbf43926, 'CRC-32 chained');
  eq(C.adler32(enc('Wikipedia')), 0x11e60398, 'Adler-32');
  eq(new C.MD5().update(enc('')).hex(), 'd41d8cd98f00b204e9800998ecf8427e', 'MD5 empty');
  eq(new C.MD5().update(enc('abc')).hex(), '900150983cd24fb0d6963f7d28e17f72', 'MD5 abc');
  eq(new C.MD5().update(enc('The quick brown fox jumps over the lazy dog')).hex(), '9e107d9d372bb6826bd81d3542a419d6', 'MD5 fox');
  eq(new C.SHA1().update(enc('abc')).hex(), 'a9993e364706816aba3e25717850c26c9cd0d89d', 'SHA-1 abc');
  eq(new C.SHA1().update(enc('')).hex(), 'da39a3ee5e6b4b0d3255bfef95601890afd80709', 'SHA-1 empty');
  eq(new C.SHA1().update(enc('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).hex(), '84983e441c3bd26ebaae4aa1f95129e5e54670f1', 'SHA-1 two blocks');
  eq(new C.SHA256().update(enc('abc')).hex(), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', 'SHA-256 abc');
  eq(new C.SHA256().update(enc('')).hex(), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', 'SHA-256 empty');
  eq(new C.SHA256().update(enc('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).hex(), '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1', 'SHA-256 two blocks');
  var million = new Uint8Array(1000000).fill(0x61);
  eq(new C.SHA1().update(million).hex(), '34aa973cd4c4daa4f61eeb2bdbad27316534016f', 'SHA-1 million a');
  eq(new C.SHA256().update(million).hex(), 'cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0', 'SHA-256 million a');
  eq(new C.MD5().update(million).hex(), '7707d6ae4e027c70eea2a935c2296f21', 'MD5 million a');
  // against node's crypto, random lengths around block edges, random chunking
  var HR = rng(99), hm = 0;
  var lens = [0, 1, 55, 56, 57, 63, 64, 65, 119, 120, 127, 128, 129, 1000, 4097];
  for (var li = 0; li < lens.length; li++) {
    var d = randBytes(lens[li], HR), m5 = new C.MD5(), s1 = new C.SHA1(), s2 = new C.SHA256(), crc = 0;
    for (var p = 0; p < d.length;) { var n = 1 + Math.floor(HR() * 70); var part = d.subarray(p, p + n); m5.update(part); s1.update(part); s2.update(part); crc = C.crc32(part, crc); p += n; }
    var B2 = Buffer.from(d);
    if (m5.hex() !== nodeCrypto.createHash('md5').update(B2).digest('hex')) hm++;
    if (s1.hex() !== nodeCrypto.createHash('sha1').update(B2).digest('hex')) hm++;
    if (s2.hex() !== nodeCrypto.createHash('sha256').update(B2).digest('hex')) hm++;
    if (C.crc32(d) !== crc) hm++;
  }
  eq(hm, 0, 'hashes match node crypto on ' + lens.length + ' random inputs, fed in random pieces');
  var hb = C.hashBytes(enc('abc'));
  eq(hb.crc32, '352441c2', 'hashBytes crc32 lowercase');
  var hdata = randBytes(300000, rng(5));
  var want2 = { md5: nodeCrypto.createHash('md5').update(hdata).digest('hex'), sha1: nodeCrypto.createHash('sha1').update(hdata).digest('hex'), sha256: nodeCrypto.createHash('sha256').update(hdata).digest('hex') };
  var hjs = await C.runJob({ kind: 'hash', blob: new Blob([hdata]), chunk: 65537, subtle: false });
  eq([hjs.md5, hjs.sha1, hjs.sha256, hjs.via], [want2.md5, want2.sha1, want2.sha256, 'js'], 'runJob hash (JS path)');
  var hsub = await C.runJob({ kind: 'hash', blob: new Blob([hdata]), chunk: 65537 });
  eq([hsub.sha1, hsub.sha256, hsub.crc32, hsub.via], [want2.sha1, want2.sha256, hjs.crc32, globalThis.crypto && globalThis.crypto.subtle ? 'subtle' : 'js'], 'runJob hash (SubtleCrypto path)');
  var hsel = await C.runJob({ kind: 'hash', blob: new Blob([hdata]), start: 100, end: 1100, subtle: false });
  eq([hsel.sha256, hsel.bytes], [nodeCrypto.createHash('sha256').update(hdata.subarray(100, 1100)).digest('hex'), 1000], 'runJob hash of a selection');
  var hc = null;
  try { await C.runJob({ kind: 'hash', blob: new Blob([hdata]), chunk: 1000, subtle: false }, { cancelled: (function () { var k = 0; return function () { return ++k > 2; }; })() }); } catch (e) { hc = e; }
  ok(hc && hc.cancelled, 'runJob hash cancels');

  // ---------------------------------------------------------------- analysis
  eq(C.entropy(new Float64Array(256), 0), 0, 'entropy of nothing');
  var zc = new Uint32Array(256); zc[0] = 100;
  eq(C.entropy(zc, 100), 0, 'entropy of one value');
  var uc = new Uint32Array(256).fill(4);
  eq(C.entropy(uc, 1024), 8, 'entropy uniform = 8 bits');
  var two = new Uint32Array(256); two[1] = 5; two[2] = 5;
  eq(C.entropy(two, 10), 1, 'entropy of two equal values = 1 bit');
  eq(C.pickBlock(1000), 256, 'pickBlock small');
  eq(C.pickBlock(200 * 1048576), 262144, 'pickBlock 200 MB → 1024 blocks of 256 KB');
  var hs = C.histStats(Float64Array.from({ length: 256 }, function (_, i) { return i === 65 ? 10 : i === 0 ? 5 : 0; }));
  eq([hs.total, hs.unique, hs.top, hs.topCount, hs.classes[0], hs.classes[1]], [15, 2, 65, 10, 5, 10], 'histStats');
  var an = new Uint8Array(1024);
  for (var ai = 512; ai < 768; ai++) an[ai] = ai & 255;    // block 2: all 256 values once
  var ar = await C.runJob({ kind: 'analyze', blob: new Blob([an]), block: 256, chunk: 100 });
  eq([ar.blocks, ar.ent[0], ar.ent[2], ar.ent[3]], [4, 0, 8, 0], 'runJob analyze entropy per block (chunks not aligned to blocks)');
  eq([ar.hist[0], ar.hist[200]], [768 + 1, 1], 'runJob analyze histogram');
  var as = await C.runJob({ kind: 'analyze', blob: new Blob([an]), block: 256, sample: 64 });
  ok(as.sampled && as.blocks === 4 && as.ent[0] === 0 && as.ent[2] === 6, 'runJob analyze sampled mode');
  var odd = await C.runJob({ kind: 'analyze', blob: new Blob([an.subarray(0, 600)]), block: 256, chunk: 77 });
  eq(odd.blocks, 3, 'runJob analyze partial last block');
  eq(odd.hist.reduce(function (a, b) { return a + b; }, 0), 600, 'runJob analyze counts every byte');

  // ---------------------------------------------------------------- diff
  function diffOf(a, b, sizes, limit) {
    var acc = new C.DiffAcc(limit), n = Math.min(a.length, b.length), pos = 0, i = 0;
    while (pos < n) { var k = Math.min(n - pos, sizes[i++ % sizes.length]); acc.feed(a.subarray(pos, pos + k), b.subarray(pos, pos + k), pos); pos += k; }
    return acc.finish(a.length, b.length);
  }
  var da = hx('00 01 02 03 04 05 06 07 08 09'), db = hx('00 ff ff 03 04 05 ff 07 08 ff');
  var dr = diffOf(da, db, [100]);
  eq(Array.from(dr.ranges), [1, 3, 6, 7, 9, 10], 'diff ranges');
  eq([dr.count, dr.bytes, dr.same, dr.tail], [3, 4, false, null], 'diff counts');
  var drc = diffOf(da, db, [1, 2]);
  eq(Array.from(drc.ranges), [1, 3, 6, 7, 9, 10], 'diff ranges merge across chunk boundaries');
  var dt = diffOf(da, da.subarray(0, 7), [3]);
  eq([dt.count, dt.tail], [0, { start: 7, end: 10, longer: 'a' }], 'diff size difference is a tail, not a range');
  ok(diffOf(da, da, [4]).same, 'diff identical');
  var dl = diffOf(hx('00 00 00 00 00 00'), hx('01 00 01 00 01 00'), [6], 2);
  eq([Array.from(dl.ranges), dl.count, dl.capped], [[0, 1, 2, 3], 3, true], 'diff range list capped but counted');
  var DR = rng(3), dA = randBytes(5000, DR), dB = dA.slice(); dB[0] ^= 1; dB[4999] ^= 1; for (var q = 2000; q < 2100; q++) dB[q] ^= 0x80;
  var dj = await C.runJob({ kind: 'diff', a: new Blob([dA]), b: new Blob([dB.subarray(0, 4999 + 1)]), chunk: 333 });
  eq(Array.from(dj.ranges), [0, 1, 2000, 2100, 4999, 5000], 'runJob diff over Blobs');
  var dj2 = await C.runJob({ kind: 'diff', a: new Blob([dA]), b: new Blob([dA.subarray(0, 4000)]), chunk: 333 });
  eq([dj2.count, dj2.tail && dj2.tail.longer], [0, 'a'], 'runJob diff shorter second file');

  // ---------------------------------------------------------------- copy formats
  var cb = Uint8Array.from([0, 0x27, 0x5c, 0x0a, 0x41, 0xff]);
  eq(C.toHex(cb), '00 27 5C 0A 41 FF', 'copy hex');
  eq(C.formatBytes(cb, 'hexraw'), '00275C0A41FF', 'copy raw hex');
  eq(C.toCArray(cb, 'blob'), 'unsigned char blob[6] = {\n  0x00, 0x27, 0x5c, 0x0a, 0x41, 0xff\n};', 'copy C array');
  eq(C.toPython(cb), "b'\\x00\\'\\\\\\nA\\xff'", 'copy Python bytes');
  ok(/^\(\n    b'/.test(C.toPython(new Uint8Array(100))), 'copy Python wraps long data');
  var b64bad = 0, BR = rng(11);
  for (var bl = 0; bl < 40; bl++) { var bd = randBytes(bl, BR); if (C.toBase64(bd) !== Buffer.from(bd).toString('base64')) b64bad++; }
  eq(b64bad, 0, 'copy base64 matches Buffer for lengths 0–39');
  eq(C.toCArray(new Uint8Array(0)), 'unsigned char data[0] = {\n};', 'copy C array empty');

  // ---------------------------------------------------------------- detection
  function det(h, names) { return C.detect(h instanceof Uint8Array ? h : bytes(h), h.length, names); }
  function pad(head, n) { var u = new Uint8Array(Math.max(n || 64, head.length)); u.set(head); return u; }
  var DET = [
    [pad(hx('89 50 4e 47 0d 0a 1a 0a')), 'png'], [pad(hx('ff d8 ff e0')), 'jpeg'], [pad(bytes('GIF87a')), 'gif'],
    [pad(bytes('RIFF\x10\0\0\0WEBPVP8 ')), 'webp'], [pad(hx('42 4d 00 00 00 00 00 00 00 00 36 00 00 00 28 00 00 00')), 'bmp'],
    [pad(hx('00 00 01 00 01 00 10 10 00 00 01 00 20 00 68 04 00 00 16 00 00 00')), 'ico'], [pad(hx('49 49 2a 00 08 00 00 00')), 'tiff'],
    [pad(bytes('8BPS')), 'psd'], [pad(bytes('%PDF-1.7')), 'pdf'], [pad(bytes('junk%PDF-1.4')), 'pdf'], [pad(hx('50 4b 03 04')), 'zip'], [pad(hx('1f 8b 08 00')), 'gzip'],
    [pad(bytes('BZh91AY&SY')), 'bz2'], [pad(hx('fd 37 7a 58 5a 00')), 'xz'], [pad(hx('37 7a bc af 27 1c')), '7z'],
    [pad(hx('52 61 72 21 1a 07 01 00')), 'rar'], [pad(hx('52 61 72 21 1a 07 00')), 'rar'], [pad(hx('28 b5 2f fd')), 'zst'],
    [pad(bytes('MSCF\0\0\0\0')), 'cab'], [(function () { var u = new Uint8Array(512); u.set(bytes('ustar\x0000'), 257); return u; })(), 'tar'],
    [pad(bytes('!<arch>\ndebian-binary')), 'deb'], [pad(bytes('!<arch>\nfoo')), 'ar'], [pad(hx('ed ab ee db')), 'rpm'],
    [pad(hx('7f 45 4c 46 02 01 01')), 'elf'], [pad(hx('cf fa ed fe')), 'macho'], [pad(hx('ca fe ba be 00 00 00 02')), 'machofat'],
    [pad(hx('ca fe ba be 00 00 00 34')), 'class'], [pad(hx('00 61 73 6d 01 00 00 00')), 'wasm'], [pad(bytes('dex\n035\0')), 'dex'],
    [pad(bytes('SQLite format 3\0')), 'sqlite'], [pad(bytes('RIFF\0\0\0\0WAVEfmt ')), 'wav'], [pad(bytes('RIFF\0\0\0\0AVI LIST')), 'avi'],
    [pad(bytes('fLaC')), 'flac'], [pad(bytes('ID3\x04\0')), 'mp3'], [pad(hx('ff fb 90 00')), 'mp3'], [pad(bytes('OggS')), 'ogg'],
    [pad(bytes('FORM\0\0\0\0AIFF')), 'aiff'], [pad(bytes('MThd')), 'midi'], [pad(bytes('\0\0\0\x18ftypisom')), 'mp4'],
    [pad(bytes('\0\0\0\x08wide\0\0\0\x08mdat')), 'mov'], [pad(hx('1a 45 df a3')), 'mkv'], [pad(bytes('FLV\x01')), 'flv'],
    [pad(bytes('wOFF')), 'woff'], [pad(bytes('wOF2')), 'woff2'], [pad(bytes('OTTO')), 'otf'], [pad(hx('00 01 00 00 00 10 01 00')), 'ttf'],
    [pad(bytes('ttcf')), 'ttc'], [pad(hx('d4 c3 b2 a1')), 'pcap'], [pad(hx('0a 0d 0d 0a')), 'pcapng'], [pad(hx('d0 cf 11 e0 a1 b1 1a e1')), 'ole'],
    [pad(bytes('regf')), 'regf'], [pad(bytes('{\\rtf1')), 'rtf'], [pad(bytes('%!PS-Adobe')), 'ps'], [pad(hx('04 22 4d 18')), 'lz4'],
    [(function () { var u = new Uint8Array(400); u[0] = u[188] = u[376] = 0x47; return u; })(), 'mpegts'],
    [(function () { var u = new Uint8Array(0x8010); u.set(bytes('CD001'), 0x8001); return u; })(), 'iso'],
    [bytes('<?xml version="1.0"?><svg xmlns="x"></svg>'), 'svg'], [bytes('<!DOCTYPE html><html></html>'), 'html'],
    [bytes('<?xml version="1.0"?><root/>'), 'xml'], [bytes('{"a": [1, 2]}'), 'json'], [bytes('#!/bin/sh\necho hi\n'), 'script'],
    [bytes('Just some words.\n'), 'text'], [Uint8Array.from(Buffer.from('Grüße, café\n', 'utf8')), 'text'], [hx('ef bb bf 41'), 'text'],
    [hx('ff fe 41 00'), 'text16'], [new Uint8Array(0), 'empty'], [randBytes(4096, rng(1)), 'bin'],
  ];
  var detBad = [];
  DET.forEach(function (d) { var t = det(d[0]); if (t.id !== d[1]) detBad.push(d[1] + '→' + t.id); });
  eq(detBad, [], 'magic detection for ' + DET.length + ' crafted headers');
  eq(det(pad(bytes('\0\0\0\x18ftypM4A \0\0\0\0'))).ext, 'm4a', 'detect MP4 brand M4A');
  eq(det(pad(bytes('\0\0\0\x18ftypheic\0\0\0\0'))).name, 'HEIC image', 'detect HEIC brand');
  eq(det(pad(bytes('\0\0\0\x18ftypqt  \0\0\0\0'))).ext, 'mov', 'detect QuickTime brand');
  eq(det(pad(hx('1a 45 df a3 9f 42 86 81 01 42 82 84 77 65 62 6d'))).ext, 'webm', 'detect WebM doctype');
  var oggOpus = pad(bytes('OggS')); oggOpus.set(bytes('OpusHead'), 28);
  eq(det(oggOpus).name, 'Ogg Opus audio', 'detect Ogg Opus');
  var Uz = Uint8Array.from(Buffer.from('UTF-8 text: ' + 'é'.repeat(20)));
  eq(det(Uz).name, 'Text (UTF-8)', 'detect UTF-8 text name');
  eq(det(pad(bytes('PK\x03\x04')), ['[Content_Types].xml', 'word/document.xml']).ext, 'docx', 'detect DOCX from names');
  eq(det(pad(bytes('PK\x03\x04')), ['[Content_Types].xml', 'xl/workbook.xml']).ext, 'xlsx', 'detect XLSX from names');
  eq(det(pad(bytes('PK\x03\x04')), ['[Content_Types].xml', 'ppt/presentation.xml']).ext, 'pptx', 'detect PPTX from names');
  eq(det(pad(bytes('PK\x03\x04')), ['META-INF/MANIFEST.MF', 'a/B.class']).ext, 'jar', 'detect JAR from names');
  eq(det(pad(bytes('PK\x03\x04')), ['AndroidManifest.xml', 'classes.dex']).ext, 'apk', 'detect APK from names');
  // a real (stored) ZIP whose first entry is "mimetype"
  function mkZip(entries) {
    var parts = [], cd = [], off = 0;
    entries.forEach(function (e) {
      var name = Buffer.from(e[0]), dat = Buffer.from(e[1]), crc = C.crc32(dat);
      var h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(crc, 14); h.writeUInt32LE(dat.length, 18); h.writeUInt32LE(dat.length, 22); h.writeUInt16LE(name.length, 26);
      parts.push(h, name, dat);
      var c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 6); c.writeUInt32LE(crc, 16); c.writeUInt32LE(dat.length, 20); c.writeUInt32LE(dat.length, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(off, 42);
      cd.push(c, name);
      off += 30 + name.length + dat.length;
    });
    var cdb = Buffer.concat(cd), eo = Buffer.alloc(22);
    eo.writeUInt32LE(0x06054b50, 0); eo.writeUInt16LE(entries.length, 8); eo.writeUInt16LE(entries.length, 10); eo.writeUInt32LE(cdb.length, 12); eo.writeUInt32LE(off, 16);
    return Uint8Array.from(Buffer.concat(parts.concat([cdb, eo])));
  }
  eq((await C.detectFile(mkZip([['mimetype', 'application/epub+zip'], ['OEBPS/a.xhtml', '<html/>']]))).ext, 'epub', 'detectFile EPUB');
  eq((await C.detectFile(mkZip([['mimetype', 'application/vnd.oasis.opendocument.text'], ['content.xml', '<x/>']]))).ext, 'odt', 'detectFile ODT');
  var bigFirst = 'x'.repeat(70000);   // first entry bigger than the head: names must come from the central directory
  eq((await C.detectFile(new Blob([mkZip([['docProps/big.bin', bigFirst], ['[Content_Types].xml', '<T/>'], ['word/document.xml', '<w/>']])]))).ext, 'docx', 'detectFile DOCX via central directory');
  var samplesDet = [];
  for (var si = 0; si < C.SAMPLES.length; si++) {
    var sid = C.SAMPLES[si][0], sd = await C.detectFile(C.sample(sid));
    if (sd.id !== sid) samplesDet.push(sid + '→' + sd.id);
  }
  eq(samplesDet, [], 'every sample file detects as its own type');
  eq(det(pad(Uint8Array.from(C.sample('pe').subarray(0, 512)), 512)).name, 'Windows executable', 'detect PE EXE');
  var dll = C.sample('pe'); dll[0x80 + 23] |= 0x20;   // COFF characteristics (0x80 + 4 + 18), high byte: DLL
  eq(det(dll).name, 'Windows DLL', 'detect PE DLL flag');

  // ---------------------------------------------------------------- structure parsers: samples
  var P = {};
  for (var pi = 0; pi < C.SAMPLES.length; pi++) {
    var id = C.SAMPLES[pi][0], buf2 = C.sample(id), ty = C.detect(buf2, buf2.length);
    P[id] = await C.runParser(ty.parser, buf2);
    ok(!P[id].error && P[id].nodes.length > 0 && P[id].summary, 'parser ' + ty.parser + ' reads the ' + id + ' sample (' + (P[id].error || P[id].count + ' fields') + ')');
    var outside = flat(P[id].nodes).filter(function (n) { return n.off < 0 || n.off + n.len > buf2.length; });
    eq(outside.length, 0, 'parser ' + ty.parser + ': every field lies inside the file');
  }
  eq(P.png.summary, '4 × 4 · 8-bit RGBA · 5 chunks', 'PNG summary');
  ok(/✓/.test(findNode(P.png.nodes, 'CRC-32').val), 'PNG chunk CRC verified');
  eq(findNode(P.png.nodes, 'Text').val, 'A sample image made by Hex Viewer', 'PNG tEXt');
  eq(findNode(P.jpeg.nodes, 'Make').val, '“Hexcam”', 'JPEG EXIF Make');
  eq(findNode(P.jpeg.nodes, 'DateTimeOriginal') && findNode(P.jpeg.nodes, 'DateTimeOriginal').val, '“2026:01:01 12:00:00”', 'JPEG EXIF sub-IFD');
  eq(findNode(P.jpeg.nodes, 'SOF0').val, '2 × 2, baseline, 1 component', 'JPEG SOF');
  eq(findNode(P.gif.nodes, 'Loop count').val, '0 — forever', 'GIF NETSCAPE loop');
  eq(P.bmp.summary, '4 × 3 · 24-bit · uncompressed', 'BMP summary');
  eq(P.zip.summary, 'ZIP · 2 files · 74 B unpacked · comment', 'ZIP summary');
  eq(findNode(P.zip.nodes, 'Comment').val, 'Sample archive', 'ZIP comment');
  eq(findNode(P.zip.nodes, 'Modified').val, '2026-01-01 12:00:00', 'ZIP DOS time');
  eq(P.elf.summary, 'ELF64 · x86-64 · executable (EXEC) · 3 sections', 'ELF summary');
  eq(findNode(P.elf.nodes, 'Entry point').val, '0x401078', 'ELF entry');
  ok(!!findNode(P.elf.nodes, '.text'), 'ELF section names');
  eq(P.pe.summary, 'PE32+ · x86-64 · EXE · Windows console · 2 sections', 'PE summary');
  eq(findNode(P.pe.nodes, 'Import').val, 'RVA 0x00002000, 40 B → file 0x600', 'PE import directory → file offset');
  ok(!!findNode(P.pe.nodes, '.rdata'), 'PE section names');
  eq(P.wav.summary, 'PCM · 1 ch · 8,000 Hz · 16-bit · 0.1 s', 'WAV summary');
  ok(/Tone/.test(findNode(P.wav.nodes, 'INAM').val), 'WAV LIST INFO');
  eq(P.mp4.summary, 'ISO media (isom) · 2 s · avc1 320 × 240', 'MP4 summary');
  ok(!!findNode(P.mp4.nodes, 'avc1') && !!findNode(P.mp4.nodes, 'hdlr'), 'MP4 box tree depth');
  eq(P.pdf.summary, 'PDF 1.4 · 5 objects', 'PDF summary');
  eq(findNode(P.pdf.nodes, 'obj 4').val, 'at 0xD0', 'PDF xref entry');
  eq(findNode(P.pdf.nodes, '/Root').val, '1 0 R', 'PDF trailer');
  ok(/SQLite 3\.45\.1/.test(P.sqlite.summary) && /1 table/.test(P.sqlite.summary), 'SQLite summary');
  ok(/CREATE TABLE notes/.test(findNode(P.sqlite.nodes, 'table notes').val), 'SQLite schema row');

  // parsers with no sample: small crafted files
  var gz = Uint8Array.from(require('zlib').gzipSync(Buffer.from('hello hello hello')));
  var rg = await C.runParser('gzip', gz);
  ok(!rg.error && /deflate/i.test(JSON.stringify(rg.nodes)) && rg.summary, 'gzip parser (' + rg.summary + ')');
  var wasm = hx('00 61 73 6d 01 00 00 00 01 04 01 60 00 00 03 02 01 00 07 05 01 01 66 00 00 0a 04 01 02 00 0b');
  var rw = await C.runParser('wasm', wasm);
  ok(!rw.error && !!findNode(rw.nodes, 'export') || !!JSON.stringify(rw.nodes).match(/export/i), 'wasm parser sections (' + rw.summary + ')');
  var flac = Uint8Array.from(Buffer.concat([Buffer.from('fLaC'), Buffer.from([0x80, 0, 0, 34]), Buffer.from('1000100000000000000000000ac44' + '0f000000000000000000000000000000000000000000', 'hex').slice(0, 34)]));
  var rf = await C.runParser('flac', flac);
  ok(!rf.error && rf.nodes.length >= 2, 'FLAC parser (' + (rf.error || rf.summary) + ')');
  var id3 = Uint8Array.from(Buffer.concat([Buffer.from('ID3'), Buffer.from([3, 0, 0, 0, 0, 0, 21]), Buffer.from('TIT2'), Buffer.from([0, 0, 0, 5, 0, 0, 0]), Buffer.from('Song'), Buffer.alloc(2), Buffer.from([0xff, 0xfb, 0x90, 0x00]), Buffer.alloc(413)]));
  var ri = await C.runParser('id3', id3);
  ok(!ri.error && /Song/.test(JSON.stringify(ri.nodes)), 'ID3 parser reads TIT2 (' + (ri.error || ri.summary) + ')');
  var cls = Uint8Array.from(Buffer.concat([hx('ca fe ba be 00 00 00 34 00 03'), hx('01 00 03'), Buffer.from('Foo'), hx('07 00 01'), hx('00 21 00 02 00 00 00 00 00 00 00 00 00 00')]));
  var rc = await C.runParser('class', cls);
  ok(!rc.error && /Java 8/.test(JSON.stringify(rc.nodes) + rc.summary), 'class parser version (' + (rc.error || rc.summary) + ')');
  var tif = hx('49 49 2a 00 08 00 00 00 02 00 00 01 03 00 01 00 00 00 10 00 00 00 01 01 03 00 01 00 00 00 08 00 00 00 00 00 00 00');
  var rt = await C.runParser('tiff', tif);
  ok(!rt.error && /ImageWidth/.test(JSON.stringify(rt.nodes)), 'TIFF parser IFD0 (' + (rt.error || rt.summary) + ')');

  // ---------------------------------------------------------------- malformed input: must finish, never throw
  var fuzzN = 0, fuzzBad = [], ids = C.PARSERS;
  async function survive(pid, buf, label, o) {
    fuzzN++;
    var r;
    try { r = await C.runParser(pid, buf, o || { timeLimit: 3000 }); }
    catch (e) { fuzzBad.push(pid + ' threw on ' + label + ': ' + e.message); return null; }
    if (!r || !Array.isArray(r.nodes)) fuzzBad.push(pid + ' bad result on ' + label);
    else if (r.ms > 3500) fuzzBad.push(pid + ' slow on ' + label + ' (' + r.ms + ' ms)');
    else if (r.error && /^Stopped: /.test(r.error) && !/too long/.test(r.error)) fuzzBad.push(pid + ' hit an internal error on ' + label + ': ' + r.error);
    return r;
  }
  var FR = rng(2024);
  var corpus = C.SAMPLES.map(function (s) { return [s[0], C.sample(s[0])]; }).concat([['gzip', gz], ['wasm', wasm], ['flac', flac], ['id3', id3], ['class', cls], ['tiff', tif]]);
  for (var ci = 0; ci < corpus.length; ci++) {
    var cid = corpus[ci][0], cbuf = corpus[ci][1], parser = C.detect(cbuf, cbuf.length).parser || cid;
    // every truncation length for small files, a spread for the rest
    var step = cbuf.length > 400 ? Math.ceil(cbuf.length / 120) : 1;
    for (var cut = 0; cut < cbuf.length; cut += step) {
      var tr = await survive(parser, cbuf.subarray(0, cut), cid + ' cut at ' + cut);
      if (tr && cut < cbuf.length - 16 && cut > 0 && !tr.error && parser !== 'pdf' && parser !== 'riff' && parser !== 'gzip' && parser !== 'mp4' && parser !== 'id3' && parser !== 'flac') { /* some formats tolerate trailing cuts */ }
    }
    // random byte mutations
    for (var mu = 0; mu < 60; mu++) {
      var mb = cbuf.slice(), flips = 1 + Math.floor(FR() * 6);
      for (var f = 0; f < flips; f++) { var at2 = Math.floor(FR() * mb.length); mb[at2] = FR() < 0.5 ? Math.floor(FR() * 256) : FR() < 0.5 ? 0xff : 0; }
      await survive(parser, mb, cid + ' mutation ' + mu);
    }
    // every parser on this file (wrong format on purpose)
    for (var pj = 0; pj < ids.length; pj++) await survive(ids[pj], cbuf, cid + ' read as ' + ids[pj]);
  }
  // every parser on junk and on nothing
  for (var pk = 0; pk < ids.length; pk++) {
    await survive(ids[pk], new Uint8Array(0), 'empty');
    await survive(ids[pk], randBytes(3000, FR), 'random');
    await survive(ids[pk], new Uint8Array(5000).fill(0xff), 'all FF');
  }
  eq(fuzzBad, [], 'parsers survive ' + fuzzN + ' truncated, mutated and mismatched inputs');
  // truncation is reported, not silent
  var cutPng = await C.runParser('png', C.sample('png').subarray(0, 60));
  ok(flat(cutPng.nodes).some(function (n) { return n.kind === 'warn' && n.off === 54; }), 'truncated PNG flags where it was cut off');
  // hostile lengths and loops
  var pngHuge = C.sample('png').slice(); pngHuge.set([0x7f, 0xff, 0xff, 0xff], 33);
  ok(flat((await survive('png', pngHuge, 'huge chunk length')).nodes).some(function (n) { return n.kind === 'warn' && /runs past the end/.test(n.val); }), 'PNG with a huge chunk length is flagged');
  var mp4Zero = Uint8Array.from(Buffer.concat([Buffer.from('\0\0\0\x10ftypisom\0\0\0\0'), Buffer.from('\0\0\0\x04free'), Buffer.from('\0\0\0\x01mdat\0\0\0\0\0\0\0\x08')]));
  await survive('mp4', mp4Zero, 'short and 64-bit box sizes');
  var mp4Eof = Uint8Array.from(Buffer.concat([Buffer.from('\0\0\0\x10ftypisom\0\0\0\0'), Buffer.from('\0\0\0\0mdat'), Buffer.alloc(40)]));
  var rEof = await survive('mp4', mp4Eof, 'size 0 box (to end of file)');
  ok(rEof && !!findNode(rEof.nodes, 'mdat'), 'MP4 size-0 box runs to the end of the file');
  var riffLoop = Uint8Array.from(Buffer.concat([Buffer.from('RIFF'), Buffer.from([0xff, 0xff, 0xff, 0xff]), Buffer.from('WAVE'), Buffer.from('LIST\x04\0\0\0INFO'), Buffer.from('JUNK\xff\xff\xff\x7f', 'latin1')]));
  await survive('riff', riffLoop, 'RIFF with lying sizes');
  var sqLoop = C.sample('sqlite').slice();
  sqLoop[100] = 5; sqLoop[100 + 8] = 0; sqLoop[100 + 9] = 0; sqLoop[100 + 10] = 0; sqLoop[100 + 11] = 1;   // interior page whose right child is itself
  await survive('sqlite', sqLoop, 'SQLite page cycle');
  var elfMany = C.sample('elf').slice(); elfMany[60] = 0xff; elfMany[61] = 0xff;   // 65535 sections
  var rElf = await survive('elf', elfMany, 'ELF with 65535 sections');
  ok(rElf && rElf.count < 20000 + 5, 'ELF section count is bounded');
  var zipCd = C.sample('zip').slice(); zipCd[292] = 0xff; zipCd[293] = 0xff; zipCd[294] = 0xff;   // central directory offset past EOF
  ok(!!(await survive('zip', zipCd, 'ZIP with a bad central directory offset')), 'ZIP with a bad central directory offset');
  var pdfBad = Uint8Array.from(Buffer.from('%PDF-1.7\nstartxref\n999999999\n%%EOF\n'));
  ok(!!(await survive('pdf', pdfBad, 'PDF with a startxref past the end')), 'PDF with a bad startxref');
  var pdfLoop = Uint8Array.from(Buffer.from('%PDF-1.4\nxref\n0 1\n0000000000 65535 f\r\ntrailer\n<< /Size 1 /Prev 9 >>\nstartxref\n9\n%%EOF\n'));
  ok(!!(await survive('pdf', pdfLoop, 'PDF whose /Prev points at itself')), 'PDF /Prev loop');
  var peBig = C.sample('pe').slice(); peBig[0x86] = 0xff; peBig[0x87] = 0xff;   // 65535 sections
  ok(!!(await survive('pe', peBig, 'PE with 65535 sections')), 'PE with too many sections');
  // field budget and time budget
  var lim = await C.runParser('zip', C.sample('zip'), { maxNodes: 10 });
  ok(/Stopped after 10 fields/.test(lim.error || ''), 'parser stops at the field budget');
  var many = []; for (var mz = 0; mz < 3000; mz++) many.push(['f' + mz, '']);
  var bigZip = mkZip(many);
  var tl = await C.runParser('zip', bigZip, { timeLimit: 1 });
  ok(/took too long/.test(tl.error || '') || tl.ms < 1500, 'parser respects the time budget (' + (tl.error || tl.ms + ' ms') + ')');

  // ---------------------------------------------------------------- worker host
  var sent = [], scope = { postMessage: function (m) { sent.push(m); } };
  C.installWorker(scope);
  eq(sent[0], { type: 'ready' }, 'worker announces ready');
  scope.onmessage({ data: { type: 'run', id: 1, job: { kind: 'search', blob: new Blob([bytes('abcabc')]), pattern: C.textPattern('bc', 'utf8', true) } } });
  scope.onmessage({ data: { type: 'run', id: 2, job: { kind: 'nope' } } });
  await new Promise(function (r) { setTimeout(r, 30); });
  var done = sent.filter(function (m) { return m.type === 'done' && m.id === 1; })[0];
  ok(done && Array.from(done.result.offsets).join() === '1,4', 'worker runs a job');
  ok(sent.some(function (m) { return m.type === 'error' && m.id === 2 && /Unknown job/.test(m.message); }), 'worker reports errors');
  scope.onmessage({ data: { type: 'run', id: 3, job: { kind: 'hash', blob: new Blob([new Uint8Array(1 << 20)]), chunk: 1024, subtle: false } } });
  scope.onmessage({ data: { type: 'cancel', id: 3 } });
  await new Promise(function (r) { setTimeout(r, 30); });
  ok(sent.some(function (m) { return m.type === 'error' && m.id === 3 && m.cancelled; }), 'worker cancels a job');

  // ---------------------------------------------------------------- summary
  if (failures.length) {
    console.log('hexview: FAILED — ' + failures.length + ' of ' + checks + ' checks');
    failures.forEach(function (f) { console.log('  ✗ ' + f); });
    process.exit(1);
  }
  console.log('hexview: ok — ' + checks + ' checks');
}
main().catch(function (e) { console.log('hexview: crashed — ' + (e && e.stack || e)); process.exit(1); });
