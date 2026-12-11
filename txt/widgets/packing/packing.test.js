/* Unit tests for the Packing Lists model: node txt/widgets/packing/packing.test.js */
'use strict';
var M = require('./packing.js');
var R = require('./packing-rules.js');
M.use(R);

var checks = 0, failed = 0;
function ok(cond, msg) {
  checks++;
  if (!cond) { failed++; console.error('FAIL: ' + msg); }
}
function eq(a, b, msg) {
  var sa = JSON.stringify(a), sb = JSON.stringify(b);
  ok(sa === sb, msg + ' — got ' + sa + ', want ' + sb);
}
function section(name, fn) {
  try { fn(); } catch (e) { failed++; console.error('FAIL: ' + name + ' threw ' + (e && e.stack || e)); }
}

var TODAY = '2026-12-08', T0 = 1765000000;
var seq = 0;
function trip(f) {
  var o = { s: '2026-12-20', e: '2026-12-25', p: M.makeTravelers({ a: 2 }), ty: [], ac: [], go: 'fly' };
  for (var k in f || {}) o[k] = f[k];
  return M.newTrip(o, 'trip' + (++seq), T0, TODAY);
}
function build(t, opts) { M.applyGenerated(t, M.generate(t, opts || {}), T0); return t; }
function items(t) { return M.liveItems(t); }
function byRule(t, r) { return items(t).filter(function (it) { return it.r === r; }); }
function has(t, r) { return byRule(t, r).length > 0; }
function q(t, r, w) { var x = byRule(t, r).filter(function (it) { return w == null || it.w === w; })[0]; return x ? x.q : 0; }
function state(trips, tpls) { return { trips: trips || [], tpls: tpls || [], sug: {}, gone: {} }; }
function clone(st) { return M.normalize(JSON.parse(JSON.stringify(M.serialize(st))), T0, TODAY); }
function daily(n, f) {
  var d = { time: [], temperature_2m_max: [], temperature_2m_min: [], precipitation_probability_max: [], precipitation_sum: [], snowfall_sum: [],
    wind_speed_10m_max: [], uv_index_max: [], weather_code: [] };
  for (var i = 0; i < n; i++) {
    var v = f(i);
    d.time.push(M.addDays('2026-12-20', i));
    d.temperature_2m_max.push(v.hi); d.temperature_2m_min.push(v.lo); d.precipitation_probability_max.push(v.pp || 0);
    d.precipitation_sum.push(v.ps || 0); d.snowfall_sum.push(v.sn || 0); d.wind_speed_10m_max.push(v.wd || 10);
    d.uv_index_max.push(v.uv == null ? 3 : v.uv); d.weather_code.push(v.code || 1);
  }
  return d;
}

// ---- rules data --------------------------------------------------------------------
section('rules', function () {
  var ids = {};
  R.RULES.forEach(function (r) {
    ok(!ids[r.id], 'unique rule id ' + r.id); ids[r.id] = 1;
    ok(M.CATI()[r.c] != null, 'rule category exists: ' + r.id);
    ok(/^[a-z0-9-]+$/.test(r.id), 'rule id slug: ' + r.id);
    ok(!/'/.test(r.n), 'curly apostrophes only: ' + r.n);
    (r.t || []).forEach(function (t) { ok(R.TYPES.some(function (x) { return x[0] === t; }), r.id + ' type ' + t); });
    (r.a || []).forEach(function (a) { ok(R.ACTS.some(function (x) { return x[0] === a; }), r.id + ' act ' + a); });
    (r.w || []).concat(r.nw || []).forEach(function (w) { ok(R.WX[w], r.id + ' wx ' + w); });
    ok(typeof M.ruleWhen(r) === 'string' && M.ruleWhen(r).length > 0, 'ruleWhen ' + r.id);
  });
  ok(R.RULES.length >= 150, 'comprehensive rule set (' + R.RULES.length + ')');
  ok(R.RULES.filter(function (r) { return r.c === 'house'; }).length >= 12, 'before-you-leave list');
  eq(M.ruleWhen(M.rule('swimsuit')).indexOf('Beach') === 0, true, 'when text starts with types');
});

// ---- dates -------------------------------------------------------------------------
section('dates', function () {
  var t = trip();
  eq(M.nights(t), 5, 'nights');
  eq(M.nightsLabel(0), 'Day trip', 'day trip label');
  eq(M.nightsLabel(1), '1 night', 'one night');
  eq(M.fmtRange('2026-12-20', '2026-12-25', TODAY), 'Dec 20 – 25', 'same month');
  eq(M.fmtRange('2026-12-30', '2027-01-03', TODAY), 'Dec 30, 2026 – Jan 3, 2027', 'across years');
  eq(M.fmtRange('2026-11-28', '2026-12-02', TODAY), 'Nov 28 – Dec 2', 'across months');
  eq(M.fmtRange('2027-03-01', '2027-03-04', TODAY), 'Mar 1 – 4, 2027', 'next year');
  eq(M.countdown(t, TODAY), 'in 12 days', 'countdown');
  eq(M.countdown(t, '2026-12-19'), 'tomorrow', 'tomorrow');
  eq(M.countdown(t, '2026-12-21'), 'day 2 of 6', 'during');
  eq(M.countdown(t, '2027-01-01'), 'past', 'past');
  eq(M.shiftYear('2028-02-29', -1), '2027-02-28', 'leap day shift');
  var bad = M.newTrip({ s: '2026-12-20', e: '2026-12-10' }, 'x', T0, TODAY);
  ok(bad.e >= bad.s, 'end before start fixed');
  var long = M.newTrip({ s: '2026-12-20', e: '2027-12-20' }, 'y', T0, TODAY);
  eq(M.nights(long), M.MAX_NIGHTS, 'trip length capped');
});

// ---- travelers ------------------------------------------------------------------------
section('travelers', function () {
  var p = M.makeTravelers({ a: 2, k: 1, b: 1 }, { a: ['Alex', 'Sam'] });
  eq(p.map(function (x) { return x.id + ':' + x.n + ':' + x.k; }), ['t1:Alex:a', 't2:Sam:a', 't3:Kid 1:k', 't4:Baby 1:b'], 'make travelers');
  eq(M.travelersLabel(p), '2 adults · 1 kid · 1 baby', 'label');
  var p2 = M.resizeTravelers(p, { a: 1, k: 2, b: 0 });
  eq(p2.map(function (x) { return x.id + ':' + x.n; }), ['t1:Alex', 't3:Kid 1', 't5:Kid 2'], 'resize keeps ids, new ids are fresh');
  eq(M.makeTravelers({}).length, 1, 'at least one traveler');
  eq(M.initials('Adult 2'), 'A2', 'initials with number');
  eq(M.initials('sam'), 'S', 'initials');
});

// ---- generation: several setups ------------------------------------------------------
section('city weekend', function () {
  var t = build(trip({ s: '2026-12-11', e: '2026-12-13', ty: ['city'], go: 'train', d: { n: 'Paris', lat: 48.85, lon: 2.35 } }));
  eq(M.nights(t), 2, '2 nights');
  ok(has(t, 'socks') && q(t, 'socks', 't1') === 3 && q(t, 'socks', 't2') === 3, 'socks = nights + 1 per adult');
  eq(byRule(t, 'toothbrush').length, 2, 'toothbrush per person');
  eq(byRule(t, 'toothpaste').length, 1, 'toothpaste shared');
  ok(!has(t, 'swimsuit'), 'no swimsuit for a city trip');
  ok(!has(t, 'passport') && !has(t, 'adapter'), 'domestic: no passport / adapter');
  ok(has(t, 'tickets'), 'train: tickets');
  ok(!has(t, 'carkeys'), 'not driving: no car keys');
  ok(!has(t, 'liquidsbag'), 'train: no liquids bag');
  ok(has(t, 'h-lock') && has(t, 'h-chargers'), 'before you leave: lock + chargers');
  ok(!has(t, 'h-mail'), 'short trip: no mail hold');
  ok(has(t, 'coat'), 'Paris in December: warm coat (seasonal)');
});
section('family beach week', function () {
  var t = build(trip({ s: '2027-07-03', e: '2027-07-10', ty: ['beach'], ac: ['swim', 'snorkel'], go: 'drive',
    p: M.makeTravelers({ a: 2, k: 2, b: 1 }), d: { n: 'Outer Banks', lat: 35.5, lon: -75.5 } }));
  eq(M.nights(t), 7, '7 nights');
  eq(byRule(t, 'swimsuit').length, 4, 'swimsuits for adults and kids');
  eq(q(t, 'swimsuit', 't1'), 2, 'two swimsuits for a week');
  eq(q(t, 'diapers', 't5'), 56, 'diapers = days × 7');
  ok(has(t, 'swimdiapers') && has(t, 'stroller') && has(t, 'carseat'), 'baby gear');
  eq(byRule(t, 'booster').length, 2, 'booster per kid when driving');
  eq(q(t, 'beachtowels'), 5, 'beach towel per traveler');
  ok(has(t, 'floaties') && has(t, 'beachtoys'), 'kids beach gear');
  ok(has(t, 'snorkelset') && has(t, 'motion'), 'snorkel activity gear');
  ok(has(t, 'sunscreen') && q(t, 'sunscreen') >= 3, 'sunscreen scales with people × days');
  ok(has(t, 'carkeys') && has(t, 'carcharger') && has(t, 'h-car'), 'driving items');
  ok(!has(t, 'tickets') && !has(t, 'liquidsbag'), 'driving: no tickets, no liquids bag');
  ok(has(t, 'h-water') && has(t, 'h-mail'), 'a week away: water main, mail');
  ok(has(t, 'sunhat') && byRule(t, 'sunhat').length === 5, 'sun hats include the baby');
  ok(!has(t, 'coat'), 'July north: no warm coat');
});
section('business carry-on', function () {
  var t = build(trip({ s: '2026-12-14', e: '2026-12-18', ty: ['business'], ac: ['run'], co: true, in: true, p: M.makeTravelers({ a: 1 }),
    d: { n: 'Singapore', lat: 1.35, lon: 103.8, cc: 'SG' } }));
  ok(has(t, 'workwear') && q(t, 'workwear') === 5, 'work outfits = days, max 5');
  ok(has(t, 'laptop') && has(t, 'bizcards') && has(t, 'dressshoes'), 'business gear');
  ok(has(t, 'liquidsbag'), 'carry-on liquids bag');
  ok(has(t, 'passport') && has(t, 'adapter') && has(t, 'currency'), 'international items');
  ok(!has(t, 'h-ooo'), 'business trip: no vacation out-of-office');
  ok(has(t, 'workout') && has(t, 'sneakers'), 'running gear');
  ok(!has(t, 'luggagetags'), 'carry-on only: no luggage tags');
  var gen = M.generate(t, {}), sh = gen.items.filter(function (g) { return g.r === 'shampoo'; })[0];
  ok(sh && sh.notes.indexOf('≤100 ml') !== -1, 'liquids flagged ≤100 ml');
  var pb = gen.items.filter(function (g) { return g.r === 'powerbank'; })[0];
  ok(pb && pb.notes.indexOf('Batteries go in your carry-on') !== -1, 'flying note on power bank');
  ok(has(t, 'bugspray'), 'tropical destination: insect repellent');
  ok(has(t, 'sunhat') || has(t, 'sunglasses'), 'tropical: sun items');
});
section('camping + hiking', function () {
  var t = build(trip({ s: '2027-08-01', e: '2027-08-05', ty: ['camping', 'hiking'], go: 'drive', p: M.makeTravelers({ a: 3, k: 1 }),
    d: { n: 'Yosemite', lat: 37.8, lon: -119.5 } }));
  eq(q(t, 'tent'), 2, 'tents = ceil(people / 3)');
  eq(byRule(t, 'sleepingbag').length, 4, 'sleeping bag per person');
  ok(has(t, 'multitool'), 'multitool with checked bags');
  ok(has(t, 'stove') && has(t, 'waterfilter') && has(t, 'raincoat') && has(t, 'headlamp'), 'outdoor gear');
  ok(!has(t, 'umbrella'), 'no umbrella when hiking / camping');
  eq(q(t, 'powerbank'), 3, 'power banks: adults / 2 + 1 outdoors');
  var t2 = build(trip({ ty: ['camping'], co: true, go: 'fly' }));
  ok(!has(t2, 'multitool'), 'carry-on only: no knife');
  var stove = M.generate(t2, {}).items.filter(function (g) { return g.r === 'stove'; })[0];
  ok(stove && /fuel/.test(stove.notes.join(' ')), 'fuel note when flying');
});
section('ski + wedding', function () {
  var t = build(trip({ s: '2027-01-15', e: '2027-01-19', ty: ['ski'], d: { n: 'Zermatt', lat: 46.02, lon: 7.75 } }));
  ok(has(t, 'thermals') && has(t, 'skigoggles') && has(t, 'skihelmet') && has(t, 'handwarmers') && has(t, 'liftpass'), 'ski gear');
  ok(has(t, 'coat') && has(t, 'gloves') && has(t, 'beanie'), 'ski implies cold-weather clothes');
  ok(has(t, 'lipbalm') && has(t, 'sunscreen') && has(t, 'sunglasses'), 'ski sun protection');
  var w = build(trip({ s: '2026-12-18', e: '2026-12-20', ty: ['wedding'], ac: ['formal'] }));
  eq(q(w, 'formal', 't1'), 2, 'wedding weekend: two formal outfits');
  ok(has(w, 'weddingcard') && has(w, 'steamer') && has(w, 'dressshoes') && has(w, 'accessories'), 'wedding items');
});
section('day trip', function () {
  var t = build(trip({ s: '2026-12-12', e: '2026-12-12', go: 'drive', ty: ['city'] }));
  eq(M.nights(t), 0, 'day trip');
  ok(!has(t, 'socks') && !has(t, 'toothbrush') && !has(t, 'pajamas'), 'no overnight items');
  ok(has(t, 'phone') && has(t, 'bottle') && has(t, 'h-lock'), 'day essentials');
});

// ---- quantity scaling ------------------------------------------------------------------
section('quantities', function () {
  function socks(n, f) {
    var o = { s: '2027-05-01', e: M.addDays('2027-05-01', n), ty: ['city'] };
    for (var k in f || {}) o[k] = f[k];
    return q(build(trip(o)), 'socks', 't1');
  }
  eq(socks(1), 2, '1 night → 2 socks');
  eq(socks(3), 4, '3 nights → 4 socks');
  eq(socks(6), 7, '6 nights → 7 socks');
  eq(socks(10), 11, '10 nights, no laundry → 11');
  eq(socks(20), 14, 'no laundry caps at 14');
  eq(socks(10, { ld: true }), 7, 'laundry caps at 7');
  eq(socks(10, { co: true }), 5, 'carry-on caps at 5');
  eq(socks(3, { co: true }), 4, 'short carry-on trip unaffected');
  var long = build(trip({ s: '2027-05-01', e: '2027-05-15', ld: true, ty: ['city'] }));
  ok(has(long, 'laundrysoap'), 'long trip with laundry: soap');
  var co = build(trip({ s: '2027-05-01', e: '2027-05-07', co: true }));
  ok(has(co, 'laundrysoap'), 'carry-on 6 nights: wash midway');
  var t = build(trip({ s: '2027-05-01', e: '2027-05-10', p: M.makeTravelers({ a: 1, b: 1 }) }));
  eq(q(t, 'diapers', 't2'), 60, 'diapers capped at 60');
  var gen = M.generate(t, {}).items.filter(function (g) { return g.r === 'diapers'; })[0];
  ok(gen.notes.indexOf('Buy more there') !== -1, 'capped diapers note');
  eq(q(build(trip({ s: '2027-05-01', e: '2027-05-03', p: M.makeTravelers({ a: 5, k: 3 }) })), 'toothpaste'), 2, 'toothpaste per 4 people');
  eq(q(build(trip({ s: '2027-05-01', e: '2027-05-11' })), 'pajamas', 't1'), 2, 'long trip: 2 pajamas');
  eq(q(build(trip({ s: '2027-05-01', e: '2027-05-02' })), 'tops', 't1'), 2, 'tops for 2 days');
  eq(q(build(trip({ s: '2027-05-01', e: '2027-05-08' })), 'tops', 't1'), 6, 'tops for 8 days');
  eq(q(build(trip({ s: '2027-05-01', e: '2027-05-08' })), 'bottoms', 't1'), 3, 'bottoms for 8 days');
});

// ---- weather rules ------------------------------------------------------------------------
section('forecast summary', function () {
  var d = daily(6, function (i) { return { hi: 16 + i, lo: 9, pp: i === 2 || i === 3 ? 80 : 10, ps: i === 2 ? 6 : 0, uv: 2 }; });
  var t = trip({ d: { n: 'Lisbon', lat: 38.7, lon: -9.14 } });
  var wx = M.summarizeWx(d, 'fc', T0, t);
  eq([wx.n, wx.lo, wx.hi, wx.rd, wx.sd], [6, 9, 21, 2, 0], 'summary numbers');
  eq(wx.days.length, 6, 'days kept');
  t.wx = wx;
  ok(M.wxFits(t), 'fits the trip');
  var info = M.wxInfo(t);
  ok(info.flags.rain && info.flags.cool && !info.flags.cold && !info.flags.heat, 'rain + cool flags');
  eq(info.why.rain, 'Rain likely 2 of 6 days', 'rain reason');
  build(t);
  ok(has(t, 'umbrella') && has(t, 'raincoat') && has(t, 'ljacket'), 'rain → umbrella + rain jacket; cool → light jacket');
  ok(!has(t, 'coat'), 'forecast overrides the winter guess');
  var g = M.generate(t, {}).items.filter(function (x) { return x.r === 'umbrella'; })[0];
  eq([g.wf, g.why], ['rain', 'Rain likely 2 of 6 days'], 'weather reason on the item');
  eq(M.wxLabel(t, 'C').text, '9°–21° · rain 2/6 days', 'chip text');
  eq(M.wxLabel(t, 'F').text, '48°–70° · rain 2/6 days', 'chip text °F');
  // Lisbon in December as Open-Meteo gave it: rain in the model on 4 days, odds all under 50%
  var t2 = trip({ d: { n: 'Lisbon', lat: 38.7, lon: -9.14 } });
  t2.wx = M.summarizeWx({ time: ['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23'], weather_code: [53, 51, 51, 51, 55, 1],
    temperature_2m_max: [15.7, 18.8, 16.7, 16.6, 16.5, 17.4], temperature_2m_min: [10, 12, 12, 12, 12, 13], precipitation_probability_max: [25, 41, 33, 35, 20, 19],
    precipitation_sum: [3.6, 1.2, 0.6, 2.3, 6.7, 0] }, 'fc', T0, t2);
  eq(t2.wx.rd, 4, 'drizzle at 41% and rain totals ≥ 2 mm count as wet days');
  eq(M.wxInfo(t2).why.rain, 'Showers possible 4 of 6 days', 'low odds: showers possible');
  eq(M.wxLabel(t2, 'C').text, '10°–19° · showers 4/6 days', 'low odds chip text');
  ok(M.wxInfo(t2).flags.rain, 'still packs for rain');
  var moved = JSON.parse(JSON.stringify(t)); moved.s = '2026-12-21';
  ok(!M.wxFits(moved), 'dates changed: forecast no longer fits');
});
section('weather flags', function () {
  function flags(f) { return M.wxFlags(M.summarizeWx(daily(4, f), 'fc', T0), 'C').flags; }
  var cold = flags(function () { return { hi: 2, lo: -6, sn: 3, code: 73, wd: 55 }; });
  ok(cold.cold && cold.freeze && cold.snow && cold.wind && cold.cool, 'cold, freezing, snowy, windy');
  var hot = flags(function () { return { hi: 33, lo: 24, uv: 9 }; });
  ok(hot.heat && hot.sun && !hot.cool && !hot.rain, 'hot and sunny');
  var t = trip({ d: { n: 'Seville', lat: 37.4, lon: -6 }, s: '2027-07-01', e: '2027-07-05' });
  t.wx = M.summarizeWx(daily(5, function () { return { hi: 38, lo: 22, uv: 10 }; }), 'fc', T0, t);
  build(t);
  ok(has(t, 'sunhat') && has(t, 'electrolytes') && has(t, 'sunglasses') && has(t, 'sunscreen'), 'heat items');
  var s = trip({ d: { n: 'Oslo', lat: 59.9, lon: 10.7 } });
  s.wx = M.summarizeWx(daily(6, function () { return { hi: -1, lo: -8, sn: 2, code: 71 }; }), 'fc', T0, s);
  build(s);
  ok(has(s, 'snowboots') && has(s, 'thermals') && has(s, 'coat') && has(s, 'handwarmers') && has(s, 'scarf'), 'snow / freezing items');
  var hist = M.summarizeWx(daily(5, function (i) { return { hi: 12, lo: 4, ps: i < 3 ? 5 : 0, pp: null }; }), 'hist', T0);
  eq(M.wxFlags(hist).why.rain, 'Rained 3 of 5 days last year', 'history wording');
  eq(M.summarizeWx({ time: [] }, 'fc', T0), null, 'empty forecast → null');
  eq(M.summarizeWx({ time: ['2026-12-20'], temperature_2m_max: ['x'], temperature_2m_min: [null] }, 'fc', T0), null, 'garbage forecast → null');
});
section('seasonal fallback', function () {
  function sw(d, s) { return M.seasonWx(trip({ d: d, s: s, e: M.addDays(s, 4) })); }
  var nw = sw({ n: 'Chicago' }, '2027-01-10');
  ok(nw.flags.cold && nw.flags.freeze && nw.season === 'winter', 'north January: winter');
  ok(/guess/.test(nw.label), 'no coordinates: labeled a guess');
  var bw = M.seasonWx(trip({ d: { n: 'Sydney', ct: 'Australia' }, s: '2027-07-05', e: '2027-07-12', ty: ['beach'] }));
  ok(bw.season === 'winter' && bw.flags.cool && !bw.flags.cold && !bw.flags.freeze, 'beach trip in a southern winter, no coordinates: cool, not freezing');
  var sy = sw({ n: 'Sydney', ct: 'Australia' }, '2027-01-10');
  ok(sy.flags.sun && !sy.flags.cold && sy.season === 'summer', 'Sydney January: summer (keyword)');
  var sc = sw({ n: 'Somewhere', lat: -34.6, lon: -58.4 }, '2027-07-10');
  ok(sc.flags.cold && sc.season === 'winter', 'southern July from coordinates: winter');
  var tr = sw({ n: 'Phuket', ct: 'Thailand' }, '2027-03-01');
  ok(tr.flags.heat && tr.flags.rain && tr.flags.tropic, 'tropics: hot + showers');
  var de = sw({ n: 'Dubai' }, '2027-01-10');
  ok(de.flags.sun && de.flags.cool && !de.flags.heat, 'desert winter: sun, cool nights');
  var de2 = sw({ n: 'Dubai' }, '2027-07-10');
  ok(de2.flags.heat, 'desert summer: heat');
  var la = sw({ n: 'Los Angeles', lat: 34.05, lon: -118.2 }, '2027-07-10');
  ok(la.flags.heat && la.flags.sun, 'southern-latitude summer: heat');
  var mild = sw({ n: 'Miami-ish', lat: 25.8, lon: -80.2 }, '2027-01-10');
  ok(mild.flags.cool && !mild.flags.cold, 'low-latitude winter: cool, not cold');
  var sp = sw({ n: 'London' }, '2027-04-10');
  ok(sp.flags.rain && sp.flags.cool && sp.season === 'spring', 'spring showers');
  var over = trip({ d: { n: 'Nowhere' }, cl: 's', s: '2027-01-10', e: '2027-01-12' });
  eq(M.seasonWx(over).season, 'summer', 'manual hemisphere override');
  ok(!/sydney/.test('nosydneyx') || M.climate(trip({ d: { n: 'Lisbonaustraliax' } })).cl === 'n', 'keywords match whole words');
});
section('weather plan', function () {
  var near = trip({ s: '2026-12-12', e: '2026-12-30' });
  eq(M.wxPlan(near, TODAY), { kind: 'fc', from: '2026-12-12', to: '2026-12-23' }, 'forecast window clipped at 16 days');
  var far = trip({ s: '2027-03-01', e: '2027-03-05' });
  eq(M.wxPlan(far, TODAY), { kind: 'hist', from: '2026-03-01', to: '2026-03-05' }, 'far out: last year');
  var now = trip({ s: '2026-12-06', e: '2026-12-10' });
  eq(M.wxPlan(now, TODAY).from, TODAY, 'ongoing trip: from today');
  eq(M.wxPlan(trip({ s: '2026-11-01', e: '2026-11-03' }), TODAY), null, 'past trip: nothing');
  ok(M.needsWx(near, TODAY, T0), 'needs weather without data');
  near.wx = M.summarizeWx(daily(3, function () { return { hi: 10, lo: 2 }; }), 'fc', T0, near);
  ok(!M.needsWx(near, TODAY, T0 + 3600), 'fresh forecast');
  ok(M.needsWx(near, TODAY, T0 + 7 * 3600), 'stale after 6 h');
});

// ---- applying a new generation ------------------------------------------------------------
section('applyGenerated', function () {
  var t = build(trip({ s: '2026-12-20', e: '2026-12-23', ty: ['city'], d: { n: 'Rome', lat: 41.9, lon: 12.5 } }));
  var sid = 'r.socks.t1';
  eq(t.it[sid].q, 4, 'socks 3 nights');
  M.updateTrip(t, { e: '2026-12-27' }, T0 + 10);
  var res = M.applyGenerated(t, M.generate(t, {}), T0 + 10);
  eq(t.it[sid].q, 8, 'quantity follows the new length');
  ok(res.updated.indexOf(sid) !== -1, 'reported as updated');
  ok(has(t, 'h-mail'), 'a week away adds mail hold');
  M.editItem(t, 'r.socks.t2', { q: 3 }, T0 + 20);
  M.updateTrip(t, { e: '2026-12-29' }, T0 + 30);
  M.applyGenerated(t, M.generate(t, {}), T0 + 30);
  eq(t.it['r.socks.t2'].q, 3, 'hand-edited quantity is kept');
  // weather changes: a rain forecast adds rain gear; when it dries up, unpacked gear goes, packed stays
  t.wx = M.summarizeWx(daily(10, function () { return { hi: 14, lo: 8, pp: 90, ps: 8 }; }), 'fc', T0, t);
  t.wx.ts = t.s; t.wx.te = t.e;
  var r2 = M.applyGenerated(t, M.generate(t, {}), T0 + 40);
  ok(r2.added.indexOf('r.umbrella.s') !== -1 && has(t, 'raincoat'), 'rain gear added');
  M.toggle(t, 'r.raincoat.t1', T0 + 41);
  M.deleteItem(t, 'r.raincoat.t2', T0 + 42);
  t.wx = M.summarizeWx(daily(10, function () { return { hi: 14, lo: 8 }; }), 'fc', T0, t);
  t.wx.ts = t.s; t.wx.te = t.e;
  var r3 = M.applyGenerated(t, M.generate(t, {}), T0 + 50);
  ok(r3.removed.indexOf('r.umbrella.s') !== -1 && !has(t, 'umbrella'), 'unpacked suggestion removed');
  eq(t.it['r.umbrella.s'].d, 2, 'auto-removed tombstone');
  ok(t.it['r.raincoat.t1'] && !t.it['r.raincoat.t1'].d, 'packed item kept');
  t.wx = M.summarizeWx(daily(10, function () { return { hi: 14, lo: 8, pp: 90, ps: 8 }; }), 'fc', T0, t);
  t.wx.ts = t.s; t.wx.te = t.e;
  var r4 = M.applyGenerated(t, M.generate(t, {}), T0 + 60);
  ok(r4.added.indexOf('r.umbrella.s') !== -1, 'auto-removed item comes back');
  eq(t.it['r.raincoat.t2'].d, 1, 'user-deleted item stays deleted');
  // custom items are never touched
  var c = M.addItem(t, { n: 'Kindle' }, 'c1', T0 + 70);
  eq(c.c, 'tech', 'guessed category for a custom item');
  M.updateTrip(t, { ty: ['beach'] }, T0 + 80);
  M.applyGenerated(t, M.generate(t, {}), T0 + 80);
  ok(t.it.c1 && !t.it.c1.d, 'custom item kept on regenerate');
  // fewer travelers: the removed traveler's unpacked suggestions go
  M.updateTrip(t, { p: M.resizeTravelers(t.p, { a: 1 }) }, T0 + 90);
  M.applyGenerated(t, M.generate(t, {}), T0 + 90);
  ok(!t.it['r.toothbrush.t2'] || t.it['r.toothbrush.t2'].d, 'removed traveler’s items go');
});
section('suggestions on/off', function () {
  var st = M.emptyState();
  var t = trip({ ty: ['city'] });
  M.setSug(st, 'socks', false, T0);
  M.setSug(st, 'contacts', true, T0);
  build(t, { sug: st.sug });
  ok(!has(t, 'socks'), 'turned-off suggestion skipped');
  ok(has(t, 'contacts'), 'off-by-default suggestion turned on');
  ok(!has(build(trip()), 'contacts'), 'off by default');
  var blank = build(trip({ sm: false }));
  eq(M.liveCount(blank), 0, 'no smart suggestions: empty');
});

// ---- items --------------------------------------------------------------------------------
section('items', function () {
  var t = build(trip({ ty: ['city'], p: M.makeTravelers({ a: 2 }, { a: ['Alex', 'Sam'] }) }));
  eq(M.toggle(t, 'r.socks.t1', T0 + 1), 'p', 'toggle → packed');
  eq(M.toggle(t, 'r.socks.t1', T0 + 1), '', 'toggle again → to pack (same second)');
  ok(t.it['r.socks.t1'].su > T0 + 1, 'monotonic status stamp');
  M.setStatus(t, 'r.cash.s', 'b', T0 + 2);
  eq(M.toggle(t, 'r.cash.s', T0 + 3), 'p', 'bought and packed');
  M.setStatus(t, 'r.floss.s', 'x', T0 + 4);
  var p = M.progress(t);
  ok(p.total === M.view(t, '', 'all').cats.filter(function (c) { return c.id !== 'house'; }).reduce(function (s, c) { return s + c.total; }, 0), 'progress excludes the house list');
  eq(p.done, 1, 'one packed');
  ok(!M.view(t, '', 'all').cats.some(function (c) { return c.items.some(function (i) { return i.i === 'r.floss.s'; }) && c.total === c.items.length; }), 'left-out item not counted');
  // filters
  var alex = M.view(t, 't1', 'all');
  ok(alex.cats.every(function (c) { return c.items.every(function (i) { return i.w === 't1'; }); }), 'traveler filter');
  var shared = M.view(t, 's', 'all');
  ok(shared.cats.every(function (c) { return c.items.every(function (i) { return !i.w; }); }) && shared.total > 0, 'shared filter');
  M.setStatus(t, 'r.zipbags.s', 'b', T0 + 5);
  var buy = M.view(t, '', 'buy');
  eq(buy.cats.reduce(function (n, c) { return n + c.items.length; }, 0), 1, 'to-buy filter');
  var todo = M.view(t, '', 'todo');
  ok(!todo.cats.some(function (c) { return c.items.some(function (i) { return i.s === 'p' || i.s === 'x'; }); }), 'to-pack filter');
  // edit
  ok(M.editItem(t, 'r.cash.s', { n: 'Cash (euros)', w: 't2', nt: 'From the drawer' }, T0 + 6), 'edit');
  var cash = t.it['r.cash.s'];
  eq([cash.n, cash.w, cash.nt, cash.ue], ['Cash (euros)', 't2', 'From the drawer', 1], 'edited fields');
  M.editItem(t, 'r.cash.s', { n: 'Some cash' }, T0 + 7);
  eq(cash.n, '', 'renaming back to the default stores nothing');
  M.editItem(t, 'r.cash.s', { c: 'misc' }, T0 + 8);
  eq(M.resolveCat(cash), 'misc', 'moved category');
  ok(!M.editItem(t, 'r.cash.s', { q: cash.q }, T0 + 9), 'no-op edit');
  M.editItem(t, 'r.cash.s', { w: 't9' }, T0 + 10);
  eq(cash.w, '', 'unknown traveler → shared');
  // add / delete
  eq(M.addItem(t, { n: '   ' }, 'c0', T0), null, 'blank name rejected');
  var a = M.addItem(t, { n: 'Rain boots', w: 't1', q: 2 }, 'c1', T0 + 11);
  eq([a.c, a.w, a.q, a.g], ['clothes', 't1', 2, 0], 'custom item');
  eq(M.guessCat('Passport wallet'), 'docs', 'guess docs');
  eq(M.guessCat('Ibuprofen'), 'health', 'guess health');
  eq(M.guessCat('Diaper bag'), 'baby', 'guess baby');
  eq(M.guessCat('Lantern'), 'gear', 'guess from suggestion names');
  eq(M.guessCat('Hand warmers'), 'gear', 'the last word leads: hand warmers are gear, not hand cream');
  eq(M.guessCat('Neck pillow'), 'travel', '“pillow” is not pills');
  eq(M.guessCat('Spare glasses'), 'toiletries', 'whole word beats part of a word (glasses, not sunglasses)');
  eq(M.guessCat('Bug spray'), M.rule('bugspray').c, 'bug spray sits with insect repellent');
  eq(M.guessCat('zzz'), 'misc', 'fallback');
  ok(M.deleteItem(t, 'c1', T0 + 12) && t.it.c1.d === 1 && !t.it.c1.n, 'delete leaves a bare tombstone');
  // reorder
  var cat = M.view(t, '', 'all').cats.filter(function (c) { return c.id === 'docs'; })[0];
  var ids = cat.items.map(function (i) { return i.i; });
  var last = ids[ids.length - 1];
  ok(M.moveItem(t, last, ids, 0, T0 + 13), 'move to top');
  eq(M.view(t, '', 'all').cats.filter(function (c) { return c.id === 'docs'; })[0].items[0].i, last, 'now first');
  var ids2 = M.view(t, '', 'all').cats.filter(function (c) { return c.id === 'docs'; })[0].items.map(function (i) { return i.i; });
  M.moveItem(t, ids2[0], ids2, 2, T0 + 14);
  var ids3 = M.view(t, '', 'all').cats.filter(function (c) { return c.id === 'docs'; })[0].items.map(function (i) { return i.i; });
  eq(ids3[2], ids2[0], 'moved to index 2');
  // squeeze the gap until it renumbers
  for (var k = 0; k < 40; k++) {
    var cur = M.view(t, '', 'all').cats.filter(function (c) { return c.id === 'docs'; })[0].items.map(function (i) { return i.i; });
    M.moveItem(t, cur[cur.length - 1], cur, 1, T0 + 15 + k);
  }
  var os = M.view(t, '', 'all').cats.filter(function (c) { return c.id === 'docs'; })[0].items.map(function (i) { return i.o; });
  ok(os.every(function (o, i) { return i === 0 || o > os[i - 1]; }), 'order keys stay strictly increasing');
  eq(M.resetChecks(t, T0 + 100), 1, 'reset checks');
});

// ---- templates ------------------------------------------------------------------------------
section('templates', function () {
  var src = build(trip({ s: '2027-02-01', e: '2027-02-04', ty: ['ski'], p: M.makeTravelers({ a: 2, k: 1 }) }));
  M.addItem(src, { n: 'Board games', c: 'misc' }, 'c1', T0);
  M.addItem(src, { n: 'Ski wax', c: 'gear', w: 't1' }, 'c2', T0);
  M.addItem(src, { n: 'Ski wax', c: 'gear', w: 't2' }, 'c3', T0);
  M.setStatus(src, 'r.ereader.t1', 'x', T0);
  M.setStatus(src, 'r.ereader.t2', 'x', T0);
  M.editItem(src, 'r.skisocks.t1', { q: 6 }, T0);
  var tpl = M.makeTemplate(src, 'Ski weekend', 'tpl1', T0);
  eq(tpl.nm, 'Ski weekend', 'template name');
  eq(tpl.ty, ['ski'], 'template keeps trip types');
  var socks = tpl.it.filter(function (x) { return x.r === 'socks'; })[0];
  eq([socks.p, socks.k, socks.q], ['p', 'ak', undefined], 'per-traveler suggestion folds into one entry, auto quantity');
  var wax = tpl.it.filter(function (x) { return x.n === 'Ski wax'; })[0];
  eq([wax.p, wax.k, wax.c], ['p', 'a', 'gear'], 'custom per-adult entry');
  var games = tpl.it.filter(function (x) { return x.n === 'Board games'; })[0];
  eq([games.p, games.c], ['s', 'misc'], 'custom shared entry');
  ok(!tpl.it.some(function (x) { return x.r === 'ereader'; }), 'left-out items are not saved');
  eq(tpl.it.filter(function (x) { return x.r === 'skisocks'; })[0].q, 6, 'hand-set quantity saved');
  ok(tpl.it.every(function (x, i) { return i === 0 || M.CATI()[M.tplItemCat(x)] >= M.CATI()[M.tplItemCat(tpl.it[i - 1])]; }), 'template sorted by category');
  // apply to a longer trip with other travelers, smart suggestions off
  var t = trip({ s: '2027-03-01', e: '2027-03-08', p: M.makeTravelers({ a: 3 }), tp: ['tpl1'], sm: false });
  build(t, { tpls: [tpl] });
  eq(q(t, 'socks', 't3'), 8, 'suggestion entries re-scale to the new trip');
  eq(q(t, 'skisocks', 't1'), 6, 'fixed template quantity');
  eq(items(t).filter(function (i) { return M.resolveName(i) === 'Ski wax'; }).length, 3, 'per-adult custom entry for each adult');
  eq(items(t).filter(function (i) { return M.resolveName(i) === 'Board games'; }).length, 1, 'shared custom entry once');
  ok(!has(t, 'passport'), 'only the template, no smart suggestions');
  ok(!items(t).some(function (i) { return i.w === 't4'; }), 'no kid on this trip: kid entries skipped');
  // template + smart suggestions: no duplicates
  var both = build(trip({ ty: ['ski'], tp: ['tpl1'] }), { tpls: [tpl] });
  eq(byRule(both, 'socks').length, 2, 'no duplicate suggestion items');
  // per-night custom entries and auto templates
  var always = { id: 'tpl2', nm: 'Always', u: T0, au: true, ty: [], ac: [], it: [M.normTplItem({ n: 'Vitamins pack', c: 'health', q: 1, sc: 1, p: 's' }), M.normTplItem({ n: 'Lucky socks', c: 'clothes', p: 'p', k: 'a' })] };
  var t3 = build(trip({ s: '2027-04-01', e: '2027-04-06' }), { tpls: [tpl, always] });
  eq(items(t3).filter(function (i) { return M.resolveName(i) === 'Vitamins pack'; })[0].q, 5, 'per-night quantity scales');
  eq(items(t3).filter(function (i) { return M.resolveName(i) === 'Lucky socks'; }).length, 2, 'auto template applies to every list');
  ok(!items(t3).some(function (i) { return M.resolveName(i) === 'Ski wax'; }), 'unpicked template not applied');
  // disabled suggestion still comes from a template that names it
  var st = M.emptyState(); M.setSug(st, 'skisocks', false, T0);
  var t4 = build(trip({ ty: ['ski'], tp: ['tpl1'] }), { tpls: [tpl], sug: st.sug });
  ok(has(t4, 'skisocks'), 'template wins over a turned-off suggestion');
  // removing a template drops it from trips
  var st2 = state([t4], [tpl]);
  M.removeTpl(st2, 'tpl1', T0 + 5);
  ok(t4.tp.indexOf('tpl1') === -1 && st2.gone.tpl1, 'template removed + tombstone');
  // round trip through serialization
  var st3 = clone(state([], [tpl, always]));
  eq(M.serialize(st3).tpls, M.serialize(state([], [tpl, always])).tpls, 'templates round-trip');
  eq(M.normTplItem({ n: '' }), null, 'nameless template item rejected');
  eq(M.normTplItem({ r: 'socks', p: 'p', k: 'zz' }).k, 'ak', 'bad kinds → default');
});

// ---- sync: per-item merge -----------------------------------------------------------------
section('merge', function () {
  var base = build(trip({ ty: ['city'], p: M.makeTravelers({ a: 2 }) }));
  var st = state([base]);
  var A = clone(st), B = clone(st);
  var ta = A.trips[0], tb = B.trips[0];
  // two phones check different items at once
  M.toggle(ta, 'r.socks.t1', T0 + 10);
  M.toggle(tb, 'r.socks.t2', T0 + 11);
  var m1 = M.merge(A, B, TODAY), m2 = M.merge(B, A, TODAY);
  eq(m1.trips[0].it['r.socks.t1'].s + m1.trips[0].it['r.socks.t2'].s, 'pp', 'both checks survive');
  ok(M.same(m1, m2), 'merge is commutative');
  ok(M.same(M.merge(m1, m1, TODAY), m1), 'merge is idempotent');
  ok(M.same(M.merge(m1, A, TODAY), m1), 'merging an older copy changes nothing');
  // same item: newest status wins
  M.setStatus(ta, 'r.cash.s', 'b', T0 + 20);
  M.setStatus(tb, 'r.cash.s', 'p', T0 + 21);
  eq(M.merge(A, B, TODAY).trips[0].it['r.cash.s'].s, 'p', 'newer status wins');
  eq(M.merge(B, A, TODAY).trips[0].it['r.cash.s'].s, 'p', 'newer status wins (other order)');
  // content and status are separate: a rename on one phone, a check on the other
  M.editItem(ta, 'r.floss.s', { n: 'Floss picks', q: 2 }, T0 + 30);
  M.toggle(tb, 'r.floss.s', T0 + 31);
  var f = M.merge(A, B, TODAY).trips[0].it['r.floss.s'];
  eq([f.n, f.q, f.s], ['Floss picks', 2, 'p'], 'rename and check both survive');
  // same-second tie resolves the same way on both sides
  M.setStatus(ta, 'r.keys.s', 'b', T0 + 40);
  M.setStatus(tb, 'r.keys.s', 'x', T0 + 40);
  eq(M.merge(A, B, TODAY).trips[0].it['r.keys.s'].s, M.merge(B, A, TODAY).trips[0].it['r.keys.s'].s, 'ties converge');
  // delete vs later check: the check brings it back; delete after the check wins
  M.deleteItem(ta, 'r.tissues.s', T0 + 50);
  M.toggle(tb, 'r.tissues.s', T0 + 51);
  var res = M.merge(A, B, TODAY).trips[0].it['r.tissues.s'];
  ok(!res.d && res.s === 'p', 'checked after deletion: back');
  M.toggle(tb, 'r.sanitizer.s', T0 + 60);
  M.deleteItem(ta, 'r.sanitizer.s', T0 + 61);
  ok(M.merge(A, B, TODAY).trips[0].it['r.sanitizer.s'].d === 1, 'deleted after the check: gone');
  ok(M.same(M.merge(A, B, TODAY), M.merge(B, A, TODAY)), 'still commutative');
  // custom items added on both phones
  M.addItem(ta, { n: 'Snorkel' }, 'cA', T0 + 70);
  M.addItem(tb, { n: 'Kite' }, 'cB', T0 + 70);
  var mm = M.merge(A, B, TODAY).trips[0];
  ok(mm.it.cA && mm.it.cB, 'both custom items kept');
  // trip settings: newest wins, items still merge
  M.updateTrip(ta, { nm: 'Rome!' }, T0 + 80);
  M.updateTrip(tb, { ld: true }, T0 + 81);
  var ms = M.merge(A, B, TODAY).trips[0];
  ok(ms.ld && ms.nm === '', 'newest settings edit wins as a whole');
  // weather merges by fetch time, independently of settings
  ta.wx = M.summarizeWx(daily(3, function () { return { hi: 10, lo: 2 }; }), 'fc', T0 + 90, ta);
  eq(M.merge(A, B, TODAY).trips[0].wx.f, T0 + 90, 'weather from the newer fetch');
  // trip deletion
  var C = clone(M.merge(A, B, TODAY));
  M.removeTrip(C, base.id, T0 + 100);
  eq(M.merge(C, B, TODAY).trips.length, 0, 'deleted trip stays deleted');
  M.updateTrip(tb, { nm: 'Still going' }, T0 + 200);
  eq(M.merge(C, B, TODAY).trips.length, 1, 'edited after the delete: back');
  // templates and suggestion toggles
  var X = M.emptyState(), Y = M.emptyState();
  M.setSug(X, 'socks', false, T0 + 1); M.setSug(Y, 'socks', true, T0 + 2); M.setSug(Y, 'tent', false, T0 + 1);
  var sm = M.merge(X, Y, TODAY);
  ok(sm.sug.socks.on === true && sm.sug.tent.on === false, 'suggestion toggles merge per rule');
  X.tpls.push({ id: 'k1', nm: 'Old', u: T0 + 1, au: false, ty: [], ac: [], it: [] });
  Y.tpls.push({ id: 'k1', nm: 'New', u: T0 + 2, au: false, ty: [], ac: [], it: [] });
  eq(M.merge(X, Y, TODAY).tpls[0].nm, 'New', 'newer template wins');
});
section('merge: many random concurrent edits converge', function () {
  var base = build(trip({ ty: ['beach'], p: M.makeTravelers({ a: 2, k: 1 }) }));
  var ids = Object.keys(base.it);
  var rnd = 12345;
  function rand(n) { rnd = (rnd * 1103515245 + 12345) & 0x7fffffff; return rnd % n; }
  for (var round = 0; round < 20; round++) {
    var A = clone(state([base])), B = clone(state([base]));
    for (var k = 0; k < 30; k++) {
      var side = rand(2) ? A : B, t = side.trips[0], id = ids[rand(ids.length)], now = T0 + 1000 + rand(50);
      var op = rand(5);
      if (op === 0) M.toggle(t, id, now);
      else if (op === 1) M.setStatus(t, id, ['', 'p', 'b', 'x'][rand(4)], now);
      else if (op === 2) M.editItem(t, id, { q: 1 + rand(5) }, now);
      else if (op === 3) M.deleteItem(t, id, now);
      else M.editItem(t, id, { nt: 'n' + rand(9) }, now);
    }
    var ab = M.merge(A, B, TODAY), ba = M.merge(B, A, TODAY);
    ok(M.same(ab, ba), 'random round ' + round + ' commutative');
    ok(M.same(M.merge(ab, A, TODAY), ab) && M.same(M.merge(B, ab, TODAY), ab), 'random round ' + round + ' absorbs inputs');
  }
});

// ---- persistence ------------------------------------------------------------------------------
section('serialize / normalize', function () {
  var t = build(trip({ ty: ['beach', 'city'], ac: ['swim'], p: M.makeTravelers({ a: 2, k: 1, b: 1 }), co: true, in: true,
    d: { n: 'Lisbon', lat: 38.7, lon: -9.1, cc: 'pt', ct: 'Portugal' } }));
  M.toggle(t, 'r.socks.t1', T0 + 5);
  M.editItem(t, 'r.socks.t2', { w: '' }, T0 + 6);
  M.addItem(t, { n: 'Kite', w: 't3' }, 'cK', T0 + 7);
  M.deleteItem(t, 'r.floss.s', T0 + 8);
  t.wx = M.summarizeWx(daily(5, function () { return { hi: 15, lo: 8, pp: 70 }; }), 'fc', T0, t);
  var st = state([t]);
  M.setSug(st, 'contacts', true, T0);
  var ser = M.serialize(st), back = M.normalize(JSON.parse(JSON.stringify(ser)), T0, TODAY);
  ok(M.same(back, st), 'round trip');
  eq(back.trips[0].d.cc, 'PT', 'country code normalized');
  eq(back.trips[0].it['r.socks.t2'].w, '', 'reassigned-to-shared survives compaction');
  eq(back.trips[0].it['r.socks.t1'].w, 't1', 'traveler derived from the id');
  eq(back.trips[0].it['r.socks.t1'].r, 'socks', 'rule derived from the id');
  eq(back.trips[0].it.cK.g, 0, 'custom item flagged custom');
  var size = JSON.stringify(ser).length;
  ok(size < 9000, 'family trip stays compact (' + size + ' bytes)');
  // garbage in
  var g = M.normalize({ trips: [null, 5, { id: 'bad id!' }, { id: 'ok', s: 'nope', p: [['x', 1, 2]], it: [{ i: 'r.socks.t1', q: 'lots' }, { i: 5 }, null], wx: { n: 'x' } }],
    tpls: [{ id: 'k', it: [{}, { n: 'Hat', q: -4 }] }], sug: { socks: 'yes', tent: [0, 5] }, gone: { x: 'later' } }, T0, TODAY);
  eq(g.trips.length, 1, 'only the valid trip');
  eq(g.trips[0].p.length, 1, 'a traveler is always there');
  eq(g.trips[0].s, TODAY, 'bad date → today');
  eq(Object.keys(g.trips[0].it), ['r.socks.t1'], 'only valid items');
  eq(g.trips[0].it['r.socks.t1'].q, 1, 'bad quantity → 1');
  eq(g.trips[0].wx, null, 'bad weather dropped');
  eq(g.tpls[0].it.length, 1, 'bad template items dropped');
  eq(Object.keys(g.sug), ['tent'], 'bad suggestion toggles dropped');
  eq(M.normalize(null, T0, TODAY), M.emptyState(), 'null → empty');
  eq(M.normalize('[]', T0, TODAY), M.emptyState(), 'string → empty');
  // old tombstones are pruned
  var old = M.normalize({ trips: [{ id: 'o', c: 1000, u: 1000, s: TODAY, e: TODAY, it: [{ i: 'x1', d: 1, u: 0 }] }], gone: { z: 1000 } }, T0, TODAY);
  eq(Object.keys(old.trips[0].it).length, 0, 'old item tombstone pruned');
  eq(old.gone, {}, 'old trip tombstone pruned');
  // trip cap: oldest past trips go first
  var many = [];
  for (var i = 0; i < M.MAX_TRIPS + 5; i++) many.push(M.serialize(state([trip({ s: M.addDays('2020-01-01', i * 10), e: M.addDays('2020-01-03', i * 10) })])).trips[0]);
  var capped = M.normalize({ trips: many }, T0, TODAY);
  eq(capped.trips.length, M.MAX_TRIPS, 'trip cap');
  ok(capped.trips.every(function (x) { return x.s >= '2020-02-20'; }), 'oldest dropped');
});

// ---- export -------------------------------------------------------------------------------
section('markdown export', function () {
  var t = build(trip({ s: '2026-12-20', e: '2026-12-23', ty: ['city'], co: true, p: M.makeTravelers({ a: 2 }, { a: ['Alex', 'Sam'] }), d: { n: 'Rome', lat: 41.9, lon: 12.5 } }));
  M.toggle(t, 'r.socks.t1', T0 + 1);
  M.setStatus(t, 'r.cash.s', 'b', T0 + 2);
  M.setStatus(t, 'r.floss.s', 'x', T0 + 3);
  M.addItem(t, { n: 'Notebook [red]', c: 'misc', nt: 'the *good* one' }, 'c1', T0 + 4);
  var md = M.toMarkdown(t, { today: TODAY });
  var lines = md.split('\n');
  eq(lines[0], '### 🧳 Rome · Dec 20 – 23 (3 nights)', 'heading');
  ok(/2 adults · City · Flying, carry-on only/.test(lines[1]), 'meta line');
  ok(/Carry-on liquids: 100 ml/.test(md), 'liquids note');
  ok(md.indexOf('- [x] Socks ×4 — Alex') !== -1, 'packed item with quantity and traveler');
  ok(md.indexOf('- [ ] Socks ×4 — Sam') !== -1, 'unpacked item');
  ok(md.indexOf('- [ ] Some cash — to buy') !== -1, 'to-buy note');
  ok(md.indexOf('Floss') === -1, 'left-out item skipped');
  ok(md.indexOf('Notebook \\[red\\] — the \\*good\\* one') !== -1, 'markdown escaped');
  ok(md.indexOf('**🏠 Before you leave the house**') !== -1, 'house section');
  ok(md.indexOf('**🪪 Documents & money** · ') !== -1, 'category progress');
  ok(md.indexOf('**👕 Clothes**') < md.indexOf('**🏠 Before you leave the house**'), 'category order');
  var sam = M.toMarkdown(t, { today: TODAY, who: 't2' });
  ok(/— Sam’s items/.test(sam.split('\n')[0]) && sam.indexOf('Alex') === -1 && sam.indexOf('- [ ] Socks ×4') !== -1, 'one traveler’s list');
  var buy = M.toMarkdown(t, { today: TODAY, show: 'buy' });
  ok(/Still to buy/.test(buy) && buy.indexOf('- [ ] Some cash') !== -1 && buy.indexOf('Socks') === -1, 'shopping list');
  var txt = M.toText(t, { today: TODAY });
  ok(txt.indexOf('☑ Socks ×4 — Alex') !== -1 && txt.indexOf('☐ Socks ×4 — Sam') !== -1 && txt.indexOf('🪪 DOCUMENTS & MONEY') !== -1, 'plain-text share');
  ok(txt.indexOf('- [') === -1, 'no markdown boxes in text');
  var empty = M.toMarkdown(build(trip({ sm: false })), { today: TODAY });
  ok(/Nothing to pack here/.test(empty), 'empty list message');
  var plan = M.insertPlan('', 10, 10, 'text', 'more', 'BLOCK');
  eq(plan, { from: 10, to: 10, insert: '\nBLOCK\n', cursor: 6 }, 'insert on a blank line');
  var plan2 = M.insertPlan('hello', 0, 5, null, null, 'BLOCK');
  eq(plan2.insert, '\n\nBLOCK', 'insert after a line');
});
section('units', function () {
  eq(M.unitFor('en-US'), 'F', 'US → °F');
  eq(M.unitFor('en-GB'), 'C', 'GB → °C');
  eq(M.unitFor('fr'), 'C', 'no region → °C');
  eq(M.regionOf('pt-BR'), 'BR', 'region');
  eq(M.fmtT(0, 'F'), '32°F', 'freezing in °F');
  eq(M.fmtT(-2.4, 'C'), '\u22122°C', 'below zero gets a real minus sign');
  eq(M.fmtT(-0.4, 'C'), '0°C', 'no “−0”');
  eq(M.fmtT0(-19, 'F'), '\u22122°', 'short form below zero');
});

console.log('packing: ' + (failed ? failed + ' FAILED of ' : 'ok — ') + checks + ' checks');
process.exit(failed ? 1 : 0);
