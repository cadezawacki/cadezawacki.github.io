/* Card Wallet without a page — run with: node txt/widgets/cardwallet/cardwallet.test.js
 * Check digits and the guess, codes drawn exactly as the standards' tables say, and the reader on
 * pictures made here: scaled, blurred, noisy, turned, in uneven light, among clutter, upside down —
 * and never a read on noise or random stripes. Then ordering, backup text and two devices. */
'use strict';
const assert = require('assert');
const M = require('./cardwallet.js');
const K = require('../../core/widget-kit.js');
let n = 0;
const test = (name, fn) => { const t = Date.now(); fn(); n++; console.log('ok   ' + name + (Date.now() - t > 400 ? '  (' + ((Date.now() - t) / 1000).toFixed(1) + ' s)' : '')); };

// ---- pictures of a code: box-filtered bars (anti-aliased like a camera), turned, blurred, lit unevenly, noisy
function picture(code, o) {
  const r = K.rng(o.seed || 1), mods = [], quietL = code.quiet[0];
  let u = quietL; code.runs.forEach((w, i) => { if (!(i % 2)) mods.push([u, u + w]); u += w; });
  const W = u + code.quiet[1], spread = o.spread || 0;
  const RES = 32, W0 = u + code.quiet[1], tab = new Float32Array(Math.ceil((W0 + 4) * RES) + 2);       // the dark part from 0 to x, looked up
  { let s = 0; for (let k = 0; k < tab.length; k++) { const x = k / RES - 2; tab[k] = s; if (mods.some(([a, b]) => x >= a - spread && x < b + spread)) s += 1 / RES; } }
  const cum = x => { const f = (K.clamp(x, -2, W0 + 1.9) + 2) * RES, i = Math.floor(f); return tab[i] + (tab[i + 1] - tab[i]) * (f - i); };
  const m = o.mod, cw = W * m, ch = o.tall || Math.max(30, cw * 0.4), ang = (o.angle || 0) * Math.PI / 180;
  const w = Math.round(o.w || cw * Math.abs(Math.cos(ang)) + ch * Math.abs(Math.sin(ang)) + (o.margin == null ? 40 : o.margin)), h = Math.round(o.h || cw * Math.abs(Math.sin(ang)) + ch * Math.abs(Math.cos(ang)) + (o.margin == null ? 40 : o.margin));
  const img = new Float32Array(w * h), cx = w / 2 + (o.dx || 0), cy = h / 2, ca = Math.cos(ang), sa = Math.sin(ang), hw = 0.5 / m;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = x + 0.5 - cx, Y = y + 0.5 - cy, U = (X * ca + Y * sa) / m + W / 2, V = -X * sa + Y * ca;
    let d = 0;
    if (U > -1 && U < W + 1 && Math.abs(V) < ch / 2) d = (cum(U + hw) - cum(U - hw)) / (2 * hw) * K.clamp(ch / 2 - Math.abs(V) + 0.5, 0, 1);
    img[y * w + x] = 232 - 200 * (o.contrast || 1) * d;
  }
  (o.clutter || []).forEach(([x0, y0, x1, y1, v]) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (x >= 0 && y >= 0 && x < w && y < h) img[y * w + x] = v; });
  if (o.blur) blur(img, w, h, o.blur);
  const g = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = img[y * w + x];
    if (o.light) v *= 1 - o.light * (0.5 + 0.5 * Math.cos(x / w * 2.4 + y / h * 1.3));      // a shadow across it
    if (o.noise) v += (r() + r() + r() - 1.5) * o.noise * 2;
    g[y * w + x] = K.clamp(Math.round(v), 0, 255);
  }
  return { g, w, h };
}
function blur(img, w, h, s) {
  const k = [], R = Math.ceil(s * 2.5); let t = 0;
  for (let i = -R; i <= R; i++) { const v = Math.exp(-i * i / (2 * s * s)); k.push(v); t += v; }
  const tmp = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let a = 0; for (let i = -R; i <= R; i++) a += img[y * w + K.clamp(x + i, 0, w - 1)] * k[i + R]; tmp[y * w + x] = a / t; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let a = 0; for (let i = -R; i <= R; i++) a += tmp[K.clamp(y + i, 0, h - 1) * w + x] * k[i + R]; img[y * w + x] = a / t; }
}
const read = p => M.scan(p.g, p.w, p.h);
const got = (p, kind, text) => { const l = read(p), b = l[0]; return !!b && b.kind === kind && b.text === text && b.n >= 2 && l.every(x => x === b || x.n < 2); };

test('check digits and the guess from a typed number', () => {
  ['4006381333931', '5901234123457', '036000291452', '96385074', '00012345600012'].forEach(s => assert(M.checks(s), s));
  ['4006381333932', '036000291451', '96385075'].forEach(s => assert(!M.checks(s), s));
  assert.equal(M.guess('4006381333931'), 'ean13'); assert.equal(M.guess('4006 3813 3393 1'), 'ean13'); assert.equal(M.guess('036000291452'), 'upca'); assert.equal(M.guess('96385074'), 'ean8');
  assert.equal(M.guess('4006381333932'), 'code128'); assert.equal(M.guess('6012 3456 7890 12'), 'code128'); assert.equal(M.guess('ABC-123'), 'code128');
  assert.equal(M.tidy(' 1234 5678-90 '), '1234567890'); assert.equal(M.tidy('AB 12'), 'AB 12');
  assert.equal(M.problem('ean13', '4006381333932'), 'The last digit should be 1'); assert.equal(M.problem('ean8', '123'), 'EAN-8 has 8 digits'); assert.equal(M.problem('itf', '123'), 'ITF needs an even number of digits');
  assert.equal(M.problem('code39', 'abc-12'), ''); assert(M.problem('code39', 'a_b')); assert(M.problem('code128', 'café')); assert.equal(M.problem('code128', ''), 'Type the number');
  assert.equal(M.groups('ean13', '4006381333931'), '4 006381 333931'); assert.equal(M.groups('upca', '036000291452'), '0 36000 29145 2');
  assert.equal(M.groups('code128', '601234567890'), '6012 3456 7890'); assert.equal(M.groups('code128', 'AB-12'), 'AB-12');
});

test('the tables: Code 128, Code 39 and ITF patterns are well formed', () => {
  M.C128.forEach((p, i) => { const w = p.split('').map(Number), s = w.reduce((a, b) => a + b, 0); assert.equal(s, i === 106 ? 13 : 11, 'value ' + i); if (i < 106) assert.equal((w[0] + w[2] + w[4]) % 2, 0, 'bars of ' + i + ' are even'); });
  assert.equal(new Set(M.C128).size, 107);
  M.C39W.concat(M.C39STAR).forEach(w => assert.equal(w.toString(2).split('1').length - 1, 3)); assert.equal(new Set(M.C39W.concat(M.C39STAR)).size, 44);
  M.ITFW.forEach(p => assert.equal(p.split('1').length - 1, 2)); assert.equal(new Set(M.ITFW).size, 10);
});

const bits = c => c.runs.map((w, i) => (i % 2 ? '0' : '1').repeat(w)).join('');
test('EAN-13, EAN-8 and UPC-A drawn as in the standard', () => {
  // 5901234123457, the standard's own example: guard, LGGLLG for the 5, middle, right half, guard
  assert.equal(bits(M.build('ean13', '5901234123457')), '101' + '0001011' + '0100111' + '0110011' + '0010011' + '0111101' + '0011101' + '01010' + '1100110' + '1101100' + '1000010' + '1011100' + '1001110' + '1000100' + '101');
  assert.equal(bits(M.build('ean8', '96385074')), '101' + '0001011' + '0101111' + '0111101' + '0110111' + '01010' + '1001110' + '1110010' + '1000100' + '1011100' + '101');
  const up = M.build('upca', '036000291452'); assert.equal(bits(up), bits(M.build('ean13', '0036000291452'))); assert.deepEqual(up.quiet, [9, 9]);
  assert.equal(M.width(M.build('ean13', '5901234123457')), 113); assert.equal(M.build('ean13', '5901234123458'), null);
});
test('Code 128: digits in pairs (set C), text in B, the check value', () => {
  const v = c => { const r = c.runs.slice(), out = []; while (r.length > 7) out.push(M.C128.indexOf(r.splice(0, 6).join(''))); assert.equal(r.join(''), '2331112'); return out; };
  assert.deepEqual(v(M.build('code128', '123456')), [105, 12, 34, 56, (105 + 12 + 34 * 2 + 56 * 3) % 103]);
  assert.deepEqual(v(M.build('code128', 'AB')), [104, 33, 34, (104 + 33 + 68) % 103]);
  const mixed = v(M.build('code128', 'X12345678')); assert.deepEqual(mixed.slice(0, 7), [104, 56, 99, 12, 34, 56, 78]);
  const odd = v(M.build('code128', '12345')); assert.deepEqual(odd.slice(0, 4), [104, 17, 99, 23]);
  assert.equal(M.width(M.build('code128', 'Wikipedia')), 20 + 11 * 11 + 13);
});
test('Code 39 and ITF', () => {
  const c = M.build('code39', 'a1'); assert.equal(c.text, 'A1'); assert.equal(bits(c).slice(0, 16), '100010111011101' + '0'); assert.equal(M.build('itf', '123'), null);
  const i = M.build('itf', '1234'); assert.deepEqual(i.runs.slice(0, 4), [1, 1, 1, 1]); assert.deepEqual(i.runs.slice(-3), [3, 1, 1]);
  assert.deepEqual(i.runs.slice(4, 14), [3, 1, 1, 3, 1, 1, 1, 1, 3, 3]);          // 1 = WNNNW in the bars, 2 = NWNNW in the spaces
});

const SAMPLES = [['ean13', '4006381333931'], ['ean13', '5901234123457'], ['upca', '036000291452'], ['ean8', '96385074'], ['code128', '601234567890123'], ['code128', 'GROCERY-77 a'], ['code128', '9'],
  ['code39', 'MEMBER 4471'], ['itf', '00012345600012'], ['code128', 'LIB0047119'], ['ean13', '2000000000008']];
test('read back sharp and at many sizes, both directions, upright and sideways', () => {
  SAMPLES.forEach(([k, t]) => { const c = M.build(k, t); [1.6, 2.5, 4.2].forEach(mod => [0, 180, 90, 270].forEach(a => assert(got(picture(c, { mod, angle: a }), k, c.text), k + ' ' + t + ' ' + mod + ' ' + a))); });
});
test('read back blurred, noisy, turned, in a shadow, with ink spread, among clutter', () => {
  const r = K.rng('hard'); let tries = 0, ok = 0; const misses = [];
  for (let i = 0; i < 200; i++) {
    const [k, t] = SAMPLES[i % SAMPLES.length], c = M.build(k, t), o = { mod: 1.7 + r() * 2.4, angle: (r() - 0.5) * 30 + (r() < 0.3 ? 90 : 0), blur: r() * 1.3, noise: r() * 9, light: r() * 0.55, spread: (r() - 0.5) * 0.25, contrast: 0.55 + r() * 0.45, seed: i, margin: 50 };
    if (r() < 0.4) o.clutter = [[0, 0, 30, 12, 40], [10, 20, 18, 60, 30]];
    tries++; if (got(picture(c, o), k, c.text)) ok++; else misses.push(k + ' ' + JSON.stringify(o, (a, b) => (typeof b === 'number' ? +b.toFixed(2) : b)));
  }
  console.log('     ' + ok + ' of ' + tries + ' read' + (misses.length ? '; missed:\n       ' + misses.join('\n       ') : ''));
  assert(ok >= tries * 0.95, ok + ' of ' + tries);
});
test('no read on noise, random stripes, text-like clutter, or a code cut in half', () => {
  const r = K.rng('noise'); let wrong = 0;
  for (let i = 0; i < 160; i++) {
    const w = 320, h = 200, g = new Uint8Array(w * h), kind = i % 3;
    // stripes of random widths (the worst case for codes without a check digit), plain noise, blocks
    const runs = []; for (let x = 0; x < w;) { const s = 1 + Math.floor(r() * (r() < 0.5 ? 3 : 7) * (1 + (i % 4))); runs.push(s); x += s; }
    for (let y = 0; y < h; y++) { let x = 0, dark = 0; runs.forEach(s => { for (let q = 0; q < s && x < w; q++, x++) g[y * w + x] = kind === 0 ? (dark ? 40 : 220) : kind === 1 ? Math.floor(r() * 255) : ((x >> 3) + (y >> 4)) % 3 ? 210 : 60; dark ^= 1; }); }
    wrong += M.scan(g, w, h).filter(x => x.n >= 2).length;
  }
  const half = M.build('ean13', '4006381333931'), p = picture(half, { mod: 3, w: 200, dx: 130 });     // most of it outside the picture
  wrong += read(p).filter(x => x.n >= 2).length;
  assert.equal(wrong, 0);
});
test('Data Matrix and PDF417 pictures from Cipher Lab become grids', () => {
  global.CipherLab = undefined; require('../cipherlab/cl-core.js'); require('../cipherlab/cl-barcode.js');
  const lib = { cl: globalThis.CipherLab, qr: require('../qr/qr-core.js') };
  const dm = M.build('datamatrix', '1234567890', lib), pdf = M.build('pdf417', 'MEMBER 0042', lib), qr = M.build('qr', 'https://example.com/m/42', lib);
  assert(dm.grid.length >= 10 && dm.grid.length === dm.grid[0].length); assert(dm.grid.some(r => r.some(Boolean)));
  assert(dm.grid[dm.grid.length - 3].slice(2, -2).every(Boolean), 'the L of the finder at the bottom');
  assert(pdf.grid[0].length > pdf.grid.length); assert.equal(qr.grid.length, qr.grid[0].length); assert.equal(qr.quiet, 4);
  assert.deepEqual(M.svgGrid('<svg viewBox="0 0 4 3"><path d="M1 0h2v1h-2zm0 2h1v1h-1z"/></svg>').grid, [[0, 1, 1, 0], [0, 0, 0, 0], [0, 1, 0, 0]]);
});
test('as large as it can be: whole pixels, sideways when upright would be too fine', () => {
  const e = M.build('ean13', '4006381333931'), long = M.build('code128', 'ABCDEFGHIJKLMNOPQRSTUVWX');
  let p = M.place(e, 1110, 900, 3); assert(!p.side); assert.equal(p.px, Math.floor(1110 / 113));
  p = M.place(long, 1110, 1800, 3); assert(p.side); assert.equal(p.px, Math.floor(1800 / M.width(long)));
  p = M.place(long, 2000, 600, 1); assert(!p.side);
});

const card = (id, o) => Object.assign({ id, u: 10, o: 1, name: 'C' + id, code: '4006381333931', kind: 'ean13', color: 2, note: '', pin: 0 }, o);
test('most used first, pinned on top, search', () => {
  const now = Date.UTC(2026, 11, 29), day = 864e5;
  const s = M.clean({ cards: [card('a'), card('b', { name: 'Target' }), card('c', { pin: 1 }), card('d', { code: 'LIB 7', kind: 'code128', name: 'Library', note: 'blue card' }), card('e')], use: { a: [20, now - 30 * day], b: [6, now - day], d: [1, now], e: [40, now - 300 * day] } });
  assert.deepEqual(M.order(s, now).map(c => c.id), ['c', 'a', 'b', 'd', 'e']);          // forty uses long ago count less than one today
  assert.deepEqual(M.find(s.cards, 'tar').map(c => c.id), ['b']); assert.deepEqual(M.find(s.cards, 'BLUE').map(c => c.id), ['d']); assert.deepEqual(M.find(s.cards, '4006 381').length, 4);
});
test('backup as text and back; lines of names and numbers', () => {
  const s = M.clean({ cards: [card('a', { name: 'Gym', note: 'locker 12' }), card('b', { name: 'Books', code: 'B-12', kind: 'code39', color: 7, pin: 1 })] });
  const back = M.importText(M.exportText(s)); assert.deepEqual(back.map(c => [c.name, c.code, c.kind, c.color, c.note, c.pin]), [['Gym', '4006381333931', 'ean13', 2, 'locker 12', 0], ['Books', 'B-12', 'code39', 7, '', 1]]);
  const l = M.importText('Costco: 1112 2233 4455\n- Library, 29384001\nnonsense\n036000291452');
  assert.deepEqual(l.map(c => [c.name, c.code, c.kind]), [['Costco', '111222334455', 'code128'], ['Library', '29384001', 'code128'], ['Card', '036000291452', 'upca']]);
  assert.deepEqual(M.importText('{broken'), []); assert.deepEqual(M.importText(''), []);
});
test('two devices: newest edit wins, deleted stays deleted, uses add up the same either way; nonsense is cleaned', () => {
  const a = M.clean({ cards: [card('a', { u: 50, name: 'New name' }), card('b')], use: { a: [3, 100], b: [1, 5] }, gone: {} });
  const b = M.clean({ cards: [card('a', { u: 20 }), card('c')], use: { a: [5, 90] }, gone: { b: 60 } });
  const m = M.clean(M.merge(a, b)); assert.deepEqual(m, M.clean(M.merge(b, a))); assert.deepEqual(M.clean(M.merge(m, a)), m);
  assert.deepEqual(m.cards.map(c => c.id + c.name), ['aNew name', 'cCc']); assert.deepEqual(m.use, { a: [5, 100] }); assert.equal(m.gone.b, 60);
  assert.deepEqual(M.clean({}), { cards: [], use: {}, gone: {} });
  const x = M.clean({ cards: [null, 5, { id: 'q', code: '  ' }, { id: 'z', code: '4006381333932', kind: 'ean13', color: 99, name: '' }, { id: 'y', code: '96385074', kind: 'weird' }], use: { z: 'x', y: [2, 3], nope: [1, 1] }, gone: { k: 'x' } });
  assert.deepEqual(x.cards.map(c => [c.id, c.kind, c.color, c.name]), [['z', 'code128', 11, 'Card'], ['y', 'ean8', 0, 'Card']]); assert.deepEqual(x.use, { y: [2, 3] }); assert.deepEqual(x.gone, {});
});

test('QR: what passes as not too long can be drawn (1,200 “é” are 2,400 bytes: the encoder threw)', () => {
  const QR = require('../qr/qr-core.js');
  ['é'.repeat(1200), '😀'.repeat(600), '中'.repeat(500)].forEach(t => assert.equal(M.problem('qr', t), 'Too long'));
  ['é'.repeat(600), '9'.repeat(1200), 'A'.repeat(1200), '~'.repeat(1200)].forEach(t => { assert.equal(M.problem('qr', t), ''); assert(M.build('qr', t, { qr: QR }).grid.length > 21); });
});
test('kept cards that no barcode holds are drawn as a QR code, not left without a code', () => {
  const s = M.clean({ cards: [card('a', { code: 'Ü-123', kind: 'code128' }), card('b', { code: 'X'.repeat(120), kind: 'code39' })] });
  assert.deepEqual(s.cards.map(c => c.kind), ['qr', 'qr']);
  s.cards.forEach(c => assert.equal(M.problem(c.kind, c.code), '', c.id));
});

console.log(n + ' right');
