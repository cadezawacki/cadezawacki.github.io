/* Currency without a page — run with: node txt/widgets/currency/currency.test.js
 * Reading the three services (and their nonsense), keeping rates, converting and rounding,
 * the keypad's arithmetic (typed at random against a plain calculator), the first currencies
 * from the locale, the search, the trip card, the chart's history and broken kept settings. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const K = require('../../core/widget-kit.js');
const C = require('./currency.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const D = '/tmp/claude-0/s/545642507041/scratchpad/w25/data/';
const sample = f => { try { return JSON.parse(fs.readFileSync(D + f, 'utf8')); } catch (e) { return null; } };
const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-9) * Math.max(1, Math.abs(b));

test('the table: ISO codes with names, places and digits; Bitcoin and Ether', () => {
  assert(C.CODES.length >= 150);
  C.CODES.forEach(c => { const x = C.CUR[c]; assert(/^[A-Z]{3}$/.test(c) && x.n && x.w && x.f && x.d >= 0 && x.d <= 8, c); assert(C.BUNDLED.rates[c] > 0, 'a bundled rate for ' + c); });
  assert.equal(C.CUR.JPY.d, 0); assert.equal(C.CUR.KWD.d, 3); assert.equal(C.CUR.EUR.f, 'EU'); assert.equal(C.CUR.USD.n, 'US dollar');
  assert.equal(C.BUNDLED.rates.USD, 1); assert.equal(C.BUNDLED.date, '2026-12-28');
  assert(!C.CUR.ADA && !C.CUR.DOGE && !C.CUR['1INCH'], 'no other crypto');
});

test('the three services: read when sound, refused when not', () => {
  const fz = sample('fawaz-usd.json'), pg = sample('fawaz-pages.json'), fr = sample('frankfurter-latest.json');
  if (fz) { const r = C.read(fz, 'fawaz'); assert.equal(r.date, '2026-12-28'); assert.equal(Object.keys(r.rates).length, C.CODES.length); assert(near(r.rates.EUR, fz.usd.eur)); assert(!('ADA' in r.rates)); }
  if (pg) assert.equal(C.read(pg, 'fawaz').date, '2026-12-29');
  if (fr) { const r = C.read(fr, 'frank'); assert.equal(r.rates.USD, 1); assert(near(r.rates.JPY, fr.rates.JPY)); }
  [null, 5, 'x', {}, { date: 'today', usd: { eur: 1 } }, { date: '2026-12-28', usd: null }, { date: '2026-12-28', usd: { eur: 0.9 } }, { date: '2026-12-28', usd: { eur: -1, jpy: 'x' } }].forEach(j => assert.equal(C.read(j, 'fawaz'), null, JSON.stringify(j)));
  assert.equal(C.read({ base: 'EUR', date: '2026-12-28', rates: fr ? fr.rates : {} }, 'frank'), null, 'another base is not per dollar');
  // frankfurter knows ~30: the others stay from before
  const old = { date: '2026-12-20', rates: Object.assign({}, C.BUNDLED.rates, { JPY: 150 }), t: 1 };
  const b = C.blend(old, { date: '2026-12-28', rates: { USD: 1, JPY: 162 } }, 99, 'frank');
  assert.equal(b.rates.JPY, 162); assert.equal(b.rates.VND, C.BUNDLED.rates.VND); assert.equal(b.date, '2026-12-28'); assert.equal(b.t, 99);
});

test('kept rates: cleaned; fetched at most twice a day, and not again right after a failure', () => {
  assert.equal(C.cleanRates(null), null); assert.equal(C.cleanRates({ date: 'x', rates: {} }), null); assert.equal(C.cleanRates({ date: '2026-12-28', rates: { EUR: 1 } }), null);
  const r = C.cleanRates({ date: '2026-12-28', t: 'no', src: 5, rates: Object.assign({ ZZZ: 3, EUR: -1, GBP: 'x' }, C.BUNDLED.rates, { EUR: -1 }) });
  assert(!('ZZZ' in r.rates) && !('EUR' in r.rates) && r.t === 0 && r.src === '5');
  const h = 3600e3, now = 100 * h;
  assert.equal(C.due(null, now, 0), true); assert.equal(C.due({ t: now - 11 * h }, now, 0), false); assert.equal(C.due({ t: now - 13 * h }, now, 0), true);
  assert.equal(C.due({ t: now - 13 * h }, now, now - 5 * 60e3), false, 'tried five minutes ago'); assert.equal(C.due({ t: 0 }, now, now - 30 * 60e3), true);
});

test('converting and rounding: 2 digits, 0 for yen, more when small', () => {
  const R = { USD: 1, EUR: 0.9, JPY: 160, BTC: 0.00001 };
  assert(near(C.conv(100, 'USD', 'EUR', R), 90)); assert(near(C.conv(90, 'EUR', 'JPY', R), 16000)); assert(isNaN(C.conv(1, 'USD', 'XXX', R)));
  C.setLocale('en-US');
  assert.equal(C.fmt(1234.5, 'USD'), '1,234.50'); assert.equal(C.fmt(1234.5, 'JPY'), '1,235'); assert.equal(C.fmt(0.5, 'JPY'), '0.50'); assert.equal(C.fmt(0.0123456, 'EUR'), '0.0123');
  assert.equal(C.fmt(5, 'KWD'), '5.000'); assert.equal(C.fmt(0.00001051, 'BTC'), '0.00001051'); assert.equal(C.fmt(12345678.9, 'USD'), '12,345,679'); assert.equal(C.fmt(NaN, 'USD'), '—'); assert.equal(C.fmt(0, 'USD'), '0');
  assert.equal(C.fmt(1234.5, 'USD', true), '1234.50');
  C.setLocale('de-DE'); assert.equal(C.fmt(1234.5, 'EUR'), '1.234,50'); assert.equal(C.shown('12.5+3'), '12,5 + 3'); C.setLocale('en-US');
});

test('the keypad: typing, operators, the first key after a tap replaces', () => {
  const type = (keys, e, fresh) => { keys.split(' ').forEach((k, i) => { e = C.press(e, k, fresh && i === 0); }); return e; };
  assert.equal(type('1 2 . 5', ''), '12.5'); assert.equal(type('1 2 + + ×', ''), '12×'); assert.equal(type('. 5', ''), '0.5'); assert.equal(type('0 0 7', ''), '7');
  assert.equal(type('5', '120', true), '5', 'fresh: replaced'); assert.equal(type('+ 5', '120', true), '120+5', 'fresh: an operator goes on');
  assert.equal(type('1 . 2 . 3', ''), '1.23'); assert.equal(type('⌫ ⌫', '12+3'), '12'); assert.equal(type('C', '12+3'), ''); assert.equal(type('=', '12+3×2'), '18');
  assert.equal(type('=', '10÷3'), '3.33333333'); assert.equal(type('−', ''), '−'); assert.equal(type('×', ''), '');
  assert.equal(C.calc('12+3×2−4÷2'), 16); assert.equal(C.calc('−5+2'), -3); assert(isNaN(C.calc('5÷0'))); assert(isNaN(C.calc('1..2'))); assert(isNaN(C.calc('abc'))); assert.equal(C.calc(''), 0); assert.equal(C.calc('7+'), 7);
  assert.equal(C.calc('2,5*4'), 10, 'a comma point and a star from a keyboard'); assert(isNaN(C.calc('1e9999')));
});

test('the keypad at random, against a plain calculator', () => {
  const r = K.rng('currency-keys'), keys = '0 1 2 3 4 5 6 7 8 9 . + − × ÷ ⌫'.split(' ');
  for (let i = 0; i < 3000; i++) {
    let e = '';
    for (let j = 0, m = r.int(14); j < m; j++) e = C.press(e, r.pick(keys), false);
    assert(/^[\d.+−×÷]*$/.test(e) && e.length <= 60, e);
    const v = C.calc(e);
    // the same with JavaScript's own arithmetic (on what is complete)
    const js = e.replace(/[+−×÷]+$/, '').replace(/^−/, '-').replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/\.(?=\D|$)/g, '');
    if (!js) { assert.equal(v, 0); continue; }
    const want = Function('"use strict";return (' + js.replace(/(^|[^\d.])0+(\d)/g, '$1$2') + ')')();
    if (!isFinite(want)) assert(isNaN(v), e); else assert(near(v, want, 1e-9), e + ' = ' + v + ' not ' + want);
  }
});

test('the first currencies come from the phone’s region', () => {
  assert.deepEqual(C.start('en-US'), ['USD', 'EUR', 'GBP', 'JPY']); assert.deepEqual(C.start('de-DE'), ['EUR', 'USD', 'GBP', 'CHF']);
  assert.deepEqual(C.start('ja-JP'), ['JPY', 'USD', 'EUR', 'GBP']); assert.deepEqual(C.start('pt_BR'), ['BRL', 'USD', 'EUR', 'GBP']); assert.deepEqual(C.start('en'), ['USD', 'EUR', 'GBP', 'JPY']); assert.deepEqual(C.start(''), ['USD', 'EUR', 'GBP', 'JPY']);
});

test('the search: code, name, country, without accents', () => {
  assert.equal(C.find('jpy')[0], 'JPY'); assert.equal(C.find('yen')[0], 'JPY'); assert.equal(C.find('Japan')[0], 'JPY'); assert.equal(C.find('dong')[0], 'VND');
  assert.equal(C.find('cote')[0], 'XOF'); assert.equal(C.find('zloty')[0], 'PLN'); assert.equal(C.find('Germany')[0], 'EUR'); assert.equal(C.find('bali')[0], 'IDR');
  assert.equal(C.find('us')[0], 'USD'); assert.deepEqual(C.find('xyzzy'), []); assert.equal(C.find('').length, C.CODES.length); assert.equal(C.find('a', 5).length, 5);
});

test('the trip card: round amounts both ways, scaled for each currency', () => {
  const R = { USD: 1, JPY: 160, EUR: 0.9, KWD: 0.3 };
  const t = C.trip('USD', 'JPY', R);
  assert.deepEqual(t.there.map(x => x[0]), [1, 5, 10, 20, 50, 100, 200, 500]); assert.equal(t.there[2][1], 1600);
  assert.deepEqual(t.back.map(x => x[0]), [100, 500, 1000, 2000, 5000, 10000, 20000, 50000]); assert.equal(t.back[0][1], 0.625);
  assert.deepEqual(C.trip('EUR', 'USD', R).back.map(x => x[0]).slice(0, 2), [1, 5]);
  assert.deepEqual(C.trip('KWD', 'USD', R).there.map(x => x[0]).slice(0, 2), [1, 5], 'never below 1');
  assert.equal(C.trip('USD', 'XXX', R), null);
});

test('the chart’s history: read, sorted, high and low, and the pairs it knows', () => {
  const s = sample('frankfurter-series.json');
  if (s) { const x = C.series(s, 'EUR'); assert(x.length > 50); assert.equal(x[0][0], '2026-09-29'); const st = C.stats(x); assert(x.every(p => p[1] >= x[st.lo][1] && p[1] <= x[st.hi][1])); }
  assert.deepEqual(C.series({ rates: { '2026-01-02': { EUR: 2 }, '2026-01-01': { EUR: 1 }, bad: { EUR: 3 }, '2026-01-03': { EUR: 'x' } } }, 'EUR'), [['2026-01-01', 1], ['2026-01-02', 2]]);
  assert.equal(C.series({ rates: {} }, 'EUR'), null); assert.equal(C.series(null, 'EUR'), null);
  assert(C.hasHistory('USD', 'EUR')); assert(!C.hasHistory('USD', 'VND')); assert(!C.hasHistory('EUR', 'EUR'));
  assert.equal(C.day('2026-12-28', 'en-US'), 'Dec 28'); assert.equal(C.day('nope'), '');
});

test('kept settings: broken ones become sound ones', () => {
  assert.deepEqual(C.cleanPrefs({}, 'en-US'), { list: ['USD', 'EUR', 'GBP', 'JPY'], on: 'USD', expr: '100', tab: 'rows', to: 'EUR', range: '3M' });
  const p = C.cleanPrefs({ list: ['JPY', 'XXX', 'JPY', 5, 'EUR'], on: 'GBP', expr: 'alert(1)', tab: 'moon', to: 'JPY', range: '10Y' }, 'en-US');
  assert.deepEqual(p, { list: ['JPY', 'EUR'], on: 'JPY', expr: '100', tab: 'rows', to: 'EUR', range: '3M' });
  assert.deepEqual(C.cleanPrefs({ list: ['CHF'], on: 'CHF' }).to, 'CHF');
  assert.deepEqual(C.cleanPrefs(C.cleanPrefs(p)), p, 'cleaning twice changes nothing');
});

// ---- added in review
test('review: tiny and negative results are written so the keypad can read them again', () => {
  const v = C.conv(0.01, 'USD', 'BTC', C.BUNDLED.rates);                     // 2.07e-7
  assert.equal(C.plain(v, C.digits(v, 'BTC')), '0.00000021'); assert(Math.abs(C.calc(C.plain(v, 8)) - 2.1e-7) < 1e-12);
  assert.equal(C.press('0.0000001÷10', '=', false), '0.00000001');
  assert.equal(C.press('5−10', '=', false), '−5'); assert.equal(C.calc('−5'), -5); assert.equal(C.cleanPrefs({ expr: '−5' }).expr, '−5');
  assert.equal(C.plain(1.5, 2), '1.5'); assert.equal(C.plain(100, 0), '100'); assert.equal(C.plain(0.1 + 0.2, 8), '0.3');
});
test('review: a language tag Intl does not know falls back to en-US', () => {
  C.setLocale('C'); assert.equal(C.fmt(1234.5, 'USD'), '1,234.50'); assert.equal(C.day('2026-12-28'), 'Dec 28'); C.setLocale('en-US');
});
test('review: an answer of an older day does not replace newer rates', () => {
  const kept = { date: '2026-12-29', rates: { USD: 1, EUR: 0.9 }, t: 1, src: '' };
  assert(!C.newer(kept, { date: '2026-12-20', rates: {} })); assert(C.newer(kept, { date: '2026-12-29', rates: {} }));
  assert(C.newer(Object.assign({}, kept, { src: 'bundled' }), { date: '2026-12-01', rates: {} }));
});

console.log(n + ' right');
