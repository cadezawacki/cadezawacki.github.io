/* Tests of the spelling dictionary: node txt/core/spell.test.js
 * With a small dictionary and a stand-in for typo-js. (Against the real ones, on 525,000 words:
 * node txt/core/spell.test.js <folder with typo.js, en_US.aff and en_US.dic of typo-js@1.2.5>) */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const SRC = fs.readFileSync(path.join(__dirname, 'spell.js'), 'utf8'), tests = [], test = (name, fn) => tests.push([name, fn]);
const same = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m);

const WORDS = ['the', 'then', 'tea', 'ten', 'their', 'Their', 'receive', 'received', 'relieve', 'caf\u00e9', "don't", 'Paris', 'NASA', 'a', 'I', 'house', 'houses', 'horse', '1th', 'bugger'];
// As typo-js makes its table: null, or for each time the word is listed its flags.
function Typo(lang, aff, dic) {
  this.flags = { NOSUGGEST: '!', ONLYINCOMPOUND: 'c' };
  this.dictionaryTable = {};
  for (const w of dic.split('\n')) this.dictionaryTable[w] = w === 'bugger' ? [['S', '!']] : w === '1th' ? [['c']] : w === 'house' ? [['S']] : null;
  this.checkExact = w => { const r = this.dictionaryTable[w]; return r === null || !!r && r.some(f => !f.includes('c')); };
}
function env(o) {
  o = o || {};
  const store = new Map(), asked = [], w = { asked, store };
  Object.assign(w, { console, URL: { createObjectURL: () => 'blob:', revokeObjectURL: () => { w.revoked = (w.revoked || 0) + 1; } }, Blob: function (parts) { this.text = parts.join(''); }, TextDecoder, Uint8Array, Response, setTimeout,
    caches: o.noCache ? undefined : { open: async () => ({ match: async k => store.has(k) ? new Response(store.get(k)) : undefined, put: async (k, r) => { store.set(k, Buffer.from(await r.arrayBuffer())); } }) },
    fetch: async u => { asked.push(u.split('/').pop()); if (o.down) throw new TypeError('no connection'); if (/typo\.js$/.test(u) && o.noLib) throw new TypeError('opaque'); return new Response(/\.dic$/.test(u) ? Buffer.from(o.dic || DIC, 'latin1') : /\.aff$/.test(u) ? 'SET ISO8859-1' : 'lib'); },
    document: { createElement: () => ({}), head: { appendChild: s => { w.Typo = Typo; setTimeout(s.onload); } } } });
  if (!o.noWorker) w.Worker = function () { w.workers = (w.workers || 0) + 1; const me = this; this.terminate = () => { w.workers--; }; this.postMessage = m => { const k = vm.runInNewContext('(' + /self\.onmessage = e => \{ const k = \(([\s\S]*)\)\(Typo, e\.data\.aff/.exec(w.code || (w.code = 'self.onmessage = e => { const k = (' + w.__cadeSpell._test.build + ')(Typo, e.data.aff'))[1] + ')', { Uint8Array })(Typo, m.aff, m.dic); setTimeout(() => o.broken ? me.onerror(new Error('x')) : me.onmessage({ data: k })); }; };
  w.window = w; vm.runInNewContext(SRC, w);
  return w;
}
// (a list as short as this one counts as cut short: make it long)
const FILL = Array.from({ length: 26 * 26 * 26 }, (_, i) => 'zzq' + String.fromCharCode(97 + i % 26, 97 + (i / 26 | 0) % 26, 97 + (i / 676 | 0)) + 'qzzqqzz'), DIC = WORDS.concat(FILL).join('\n');

test('words as they are kept, and back', () => {
  const T = env().__cadeSpell._test, kept = T.build(Typo, '', WORDS.join('\n')), l = T.unpack(kept), all = [];
  for (let i = 0; i < l.n; i++) all.push(Buffer.from(l.bytes.subarray(l.at[i], l.at[i + 1])).toString('latin1'));
  same(all, WORDS.filter(w => w !== '1th').sort()); same([...l.never].map(i => all[i]), ['bugger']);
  assert.ok(kept.length < all.join('').length + all.length, 'shorter than the words');
});
test('right or wrong, as typo-js says it', async () => {
  const s = await env().__cadeSpell.open(), ask = async w => (await s.check([w]))[0];
  for (const w of ['the', 'The', 'THE', ' the ', 'Paris', 'PARIS', 'NASA', "don't", 'caf\u00e9', 'bugger', '21st', '22nd', '113th', '11TH', 'I']) assert.ok(await ask(w), w);
  for (const w of ['teh', 'paris', 'Nasa', '1th', '11st', '22th', 'cafe', '', 'constructor', 'thethe', 'hous']) assert.ok(!await ask(w), w);
  same(await s.check(['the', 'teh', 'house']), [true, false, true]);
});
test('suggestions: the likeliest slip first, in the word\'s own capitals, never a rude one, and quickly for a long run', async () => {
  const s = await env().__cadeSpell.open();
  assert.strictEqual((await s.suggest('teh', 5))[0], 'the'); assert.strictEqual((await s.suggest('Teh', 5))[0], 'The'); assert.strictEqual((await s.suggest('recieve', 3))[0], 'receive'); assert.strictEqual((await s.suggest('cafe', 3))[0], 'caf\u00e9');
  assert.ok(!(await s.suggest('buger', 7)).includes('bugger')); same(await s.suggest('a'.repeat(41), 7), []); same(await s.suggest('', 7), []); assert.strictEqual((await s.suggest('housse', 2)).length, 2);
  assert.strictEqual((await s.suggest('Thier', 9)).filter(w => w === 'Their').length, 1, 'each word once');
});
test('made once, in a worker that goes away; from then on only read', async () => {
  const w = env(); await w.__cadeSpell.open(); await new Promise(r => setTimeout(r, 5));
  assert.strictEqual(w.workers, 0); assert.strictEqual(w.revoked, 1); assert.strictEqual(w.store.size, 1); same(w.asked.sort(), ['en_US.aff', 'en_US.dic', 'typo.js']);
  w.asked.length = 0; const s = await w.__cadeSpell.open(); same(w.asked, []); same(await s.check(['the', 'teh']), [true, false]);
});
test('without a worker, without the library as text, without a cache: still a dictionary', async () => {
  for (const o of [{ noWorker: true }, { broken: true }, { noLib: true }, { noCache: true }]) { const s = await env(o).__cadeSpell.open(); same(await s.check(['the', 'teh']), [true, false], JSON.stringify(o)); }
});
test('no connection, or half a dictionary: an error, and nothing is kept', async () => {
  for (const o of [{ down: true }, { dic: WORDS.join('\n') }]) { const w = env(o); await assert.rejects(w.__cadeSpell.open()); assert.strictEqual(w.store.size, 0); }
});
const REAL = process.argv[2];
if (REAL) test('the same answers as typo-js', async () => {
  const read = (f, e) => fs.readFileSync(path.join(REAL, f), e), T = env().__cadeSpell._test, Real = new Function(read('typo.js', 'utf8') + ';return Typo;')(), aff = read('en_US.aff', 'latin1'), dic = read('en_US.dic', 'latin1');
  const s = T.speller(T.unpack(T.build(Real, aff, dic))), typo = new Real('en_US', aff, dic, { platform: 'any' }), ask = new Set();
  let seed = 7; const rnd = n => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n;
  for (const w of Object.keys(typo.dictionaryTable)) { const i = rnd(w.length); [w, w.toUpperCase(), w[0].toUpperCase() + w.slice(1), w.toLowerCase(), w.slice(0, i) + String.fromCharCode(97 + rnd(26)) + w.slice(i + 1), w.slice(0, i) + w.slice(i + 1)].forEach(x => { if (x) ask.add(x); }); }
  const all = [...ask], mine = await s.check(all), other = all.filter((w, i) => typo.check(w) !== mine[i]);
  same(other, []); console.log('  ' + all.length + ' words compared');
});

(async () => {
  let ok = 0;
  for (const [name, fn] of tests) { try { await fn(); ok++; } catch (e) { console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; } }
  console.log(ok + '/' + tests.length + ' spelling tests passed');
})();
