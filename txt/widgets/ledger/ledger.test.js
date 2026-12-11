/* Unit tests for the Ledger widget's pure model: the line parser (dates,
 * amounts, transfers, recurring templates, budgets, bad lines), balances,
 * monthly rollups, budget progress, recurring occurrences, search, CSV import
 * (mapping, dates, dedupe, auto-categories) and add / edit / delete line
 * rewriting round trips. Not loaded by the app (not in the manifest).
 * Run: node txt/widgets/ledger/ledger.test.js */
'use strict';
var assert = require('assert');
var M = require('./ledger.js');

var checks = 0, failed = 0;
function test(name, fn) {
  var before = checks;
  try { fn(); } catch (e) { failed++; console.error('FAIL ' + name + '\n' + (e.stack || e)); }
  if (checks === before && !failed) checks++;
}
function eq(a, b, msg) { checks++; assert.deepStrictEqual(a, b, msg); }
function ok(v, msg) { checks++; assert.ok(v, msg); }

var K = M.SCALE;
var CTX = { year: 2026, month: 0, sym: '$' };
var TODAY = '2026-12-08';
function line(s, ctx) { return M.parseLine(s, ctx || CTX); }
function amt(s, sym) { var a = M.parseAmount(s, sym); return a ? a.u / K : null; }
function strong(s) { var a = M.parseAmount(s); return a ? a.strong : null; }
function ledger(lines, opts) {
  var o = { today: TODAY, sym: '$', acct: 'checking' };
  for (var k in opts || {}) o[k] = opts[k];
  return M.parseLedger(Array.isArray(lines) ? lines.join('\n') : lines, o);
}
var S = M.normSettings({ sym: '$', dec: 2 });

// ---- dates -----------------------------------------------------------------------------------
test('dates: ISO and numeric forms', function () {
  var d = function (s, ctx) { var r = M.parseDateAt(s, ctx || CTX); return r ? (r.key || 'ERR') : null; };
  eq(d('2026-12-08 x'), '2026-12-08');
  eq(d('2026/12/8 x'), '2026-12-08');
  eq(d('2026.12.08'), '2026-12-08');
  eq(d('2026-12-08, x'), '2026-12-08');
  eq(d('12/8/2026 x'), '2026-12-08');
  eq(d('12/8/26 x'), '2026-12-08');
  eq(d('12/8 x'), '2026-12-08');
  eq(d('12-08-2026 x'), '2026-12-08');
  eq(d('8.12.2026 x'), '2026-12-08');          // dotted is day-first
  eq(d('8.12. x'), '2026-12-08');
  eq(d('25/12 x'), '2026-12-25');              // can only be day-first
  eq(d('3/4 x'), '2026-03-04');
  eq(d('3/4 x', { year: 2026, dmy: true }), '2026-04-03');
  eq(d('12.08 coffee'), null);                  // needs the second dot
  eq(d('2026-12-08x'), null);
  eq(d('20261208 x'), null);
});
test('dates: month names, weekdays, ordinals', function () {
  var d = function (s) { var r = M.parseDateAt(s, CTX); return r ? (r.key || 'ERR') : null; };
  eq(d('Dec 8 x'), '2026-12-08');
  eq(d('Dec 8, 2025 x'), '2025-12-08');
  eq(d('December 8th 2025'), '2025-12-08');
  eq(d('Sept. 3 x'), '2026-09-03');
  eq(d('8 Dec 2025 x'), '2025-12-08');
  eq(d('8th December x'), '2026-12-08');
  eq(d('Tue, Dec 8 x'), '2026-12-08');
  eq(d('Mon 12/7 x'), '2026-12-07');
  eq(d('Market 5 -3'), null);
  eq(d('Mayfair 5 -3'), null);
  eq(d('5 apples'), null);
  eq(d('May 2026 budget'), null);
  eq(d('Sun Life -40'), null);
  var r = M.parseDateAt('Dec 8 1400 rent', CTX);   // 1400 isn't a year: it stays for the amount
  eq([r.key, r.len], ['2026-12-08', 5]);
});
test('dates: invalid calendar dates are errors, not silently skipped', function () {
  ['2026-02-30 x', '2026-13-01 x', '13/13/2026 x', 'Feb 30 x', '31.04.2026 x'].forEach(function (s) {
    var r = M.parseDateAt(s, CTX);
    ok(r && r.err && !r.key, s);
  });
  ok(M.parseDateAt('2028-02-29 x', CTX).key === '2028-02-29');
});
test('dates: a missing year follows the line above and rolls into January', function () {
  var L = ledger(['2025-11-30 A -1', '12/30 B -1', 'Jan 2 C -1', '1/3 D -1']);
  eq(L.entries.map(function (e) { return e.date; }), ['2025-11-30', '2025-12-30', '2026-01-02', '2026-01-03']);
  eq(ledger(['12/8 A -1']).entries[0].date, '2026-12-08');   // no line above: this year
});
test('date helpers', function () {
  eq(M.addMonths('2026-12', 1), '2027-01');
  eq(M.addMonths('2026-01', -1), '2025-12');
  eq(M.addMonths('2026-03', -14), '2025-01');
  eq(M.monthLast('2028-02'), '2028-02-29');
  eq(M.monthLast('2026-02'), '2026-02-28');
  eq(M.monthLabel('2026-12'), 'December 2026');
  eq(M.monthLabel('2026-12', true), 'Dec 2026');
  eq(M.fmtDate('2026-12-08', '2026'), 'Dec 8');
  eq(M.fmtDate('2025-12-08', '2026'), 'Dec 8, 2025');
  eq(M.dow('2026-12-08'), 2);   // Tuesday
  eq(M.diffDays('2027-01-01', '2026-12-31'), 1);
});

// ---- amounts -----------------------------------------------------------------------------------
test('amounts: signs, parentheses, symbols, separators', function () {
  eq(amt('-54.20'), -54.2);
  eq(amt('54.20'), 54.2);
  eq(amt('+3,200.00'), 3200);
  eq(amt('(54.20)'), -54.2);
  eq(amt('($1,400.00)'), -1400);
  eq(amt('54.20-'), -54.2);
  eq(amt('$-54.20'), -54.2);
  eq(amt('-$54.20'), -54.2);
  eq(amt('−€54,20'), -54.2);
  eq(amt('–12'), -12);
  eq(amt('54.20€'), 54.2);
  eq(amt('1.234,56'), 1234.56);
  eq(amt('1.234.567'), 1234567);
  eq(amt('1,234,567.89'), 1234567.89);
  eq(amt('1,234'), 1234);
  eq(amt('1.234'), 1.234);
  eq(amt('54,2'), 54.2);
  eq(amt("1'234.50"), 1234.5);
  eq(amt('.50'), 0.5);
  eq(amt('£12'), 12);
  eq(amt('US$5'), 5);
  eq(amt('12kr', 'kr'), 12);
  eq(amt('CHF12', 'CHF'), 12);
  eq(amt('1400,'), 1400);
  eq(amt('0'), 0);
  eq(amt('-0.00'), 0);
  ok(Object.is(M.parseAmount('-0').u, 0), 'no negative zero');
});
test('amounts: not money', function () {
  ['', 'abc', '4B', '--5', '-+5', '1.2.3', '12:30', '3/4', '1st', '#5', '$', '-', '5-5', '2026-12-08', '1,23,4', '(5'].forEach(function (s) {
    eq(M.parseAmount(s), null, s);
  });
});
test('amounts: strong vs weak', function () {
  eq(strong('66'), false);
  eq(strong('-66'), true);
  eq(strong('66.00'), true);
  eq(strong('$66'), true);
  eq(strong('(66)'), true);
  eq(strong('1,000'), true);
});
test('amounts: precision is exact in thousandths', function () {
  var L = ledger(['2026-12-01 a 0.1', '2026-12-01 b 0.2', '2026-12-01 c -0.3']);
  eq(M.monthStats(L, '2026-12').net, 0);
  eq(M.parseAmount('12.3456').u, 12346);
});

// ---- one line ------------------------------------------------------------------------------------
test('entries: the documented example', function () {
  var r = line('2026-12-08  Groceries at the market  -54.20  #food  @checking  ; split with Sam');
  eq([r.type, r.date, r.payee, r.u, r.cat, r.acct, r.note, r.kind], ['entry', '2026-12-08', 'Groceries at the market', -54200, 'food', 'checking', 'split with Sam', 'entry']);
});
test('entries: forgiving layouts', function () {
  var r = line('2026-12-08 -54.20 Groceries #food');
  eq([r.payee, r.u, r.cat], ['Groceries', -54200, 'food']);
  r = line('12/8 Coffee $4.50- #coffee');
  eq([r.date, r.payee, r.u], ['2026-12-08', 'Coffee', -4500]);
  r = line('Dec 8, 2026  Paycheck  +3,200.00  #salary');
  eq([r.u, r.cat], [3200000, 'salary']);
  r = line('8 Dec 2026  Dinner  (45.00)  #eating-out @card');
  eq([r.u, r.cat, r.acct], [-45000, 'eating-out', 'card']);
  r = line('2026-12-08 Route 66 Diner -12.50');
  eq([r.payee, r.u], ['Route 66 Diner', -12500]);
  r = line('2026-12-08  Groceries  USD 54.20-');
  eq([r.payee, r.u], ['Groceries', -54200]);
  r = line('2026-12-08  Groceries  -€54,20');
  eq(r.u, -54200);
  r = line('2026-12-08 - Hardware store - -19.99 #home');
  eq([r.payee, r.u], ['Hardware store', -19990]);
  r = line('2026-12-08 Paycheck 3200');
  eq(r.u, 3200000);
  r = line('2026-12-08 Lunch -12 #food #work @card');
  eq([r.cat, r.tags, r.acct], ['food', ['food', 'work'], 'card']);
  r = line('2026-12-08 Takeout -12 #Food/Takeout.');
  eq([r.cat], ['food/takeout']);
  r = line('2026-12-08 Dinner with @sam -40 @card');
  eq([r.payee, r.acct], ['Dinner with @sam', 'card']);
  r = line('2026-12-08 #1 fan shop -10');
  eq([r.payee, r.cat], ['#1 fan shop', '']);
  r = line('2026-12-08 401k -500 #401k');
  eq(r.cat, '401k');
  r = line('2026-12-08  $ 54.20  Books');
  eq([r.payee, r.u], ['Books', 54200]);
});
test('entries: bullets, checkboxes and prefixes are kept', function () {
  var r = line('- 2026-12-08 Rent -1400 #housing');
  eq([r.type, r.prefix, r.u], ['entry', '- ', -1400000]);
  r = line('  * [x] 2026-12-08 Rent -1400');
  eq([r.type, r.prefix], ['entry', '  * [x] ']);
});
test('entries: opening balances', function () {
  ok(line('2026-01-01 Opening balance 2500 @checking').open);
  ok(line('2026-01-01 Starting balance 2500').open);
  ok(line('2026-01-01 Savings 2500 #opening').open);
  ok(!line('2026-01-01 Opening night tickets -50').open);
});
test('transfers', function () {
  var r = line('2026-12-08  @checking > @savings  200');
  eq([r.kind, r.acct, r.to, r.u, r.payee], ['transfer', 'checking', 'savings', 200000, '']);
  r = line('2026-12-08  Move money  @checking->@savings  1.234,56 €');
  eq([r.kind, r.payee, r.u], ['transfer', 'Move money', 1234560]);
  r = line('2026-12-08 @card → @checking -50 #pay');
  eq([r.kind, r.acct, r.to, r.u, r.cat], ['transfer', 'card', 'checking', 50000, 'pay']);
  r = line('2026-12-08 @checking to @savings 10');
  eq(r.kind, 'transfer');
  r = line('2026-12-08 @checking>@savings 10');
  eq([r.kind, r.to], ['transfer', 'savings']);
  r = line('2026-12-08 @checking => @savings 10');
  eq(r.kind, 'transfer');
  eq(line('2026-12-08 @checking > @checking 10').msg, 'A transfer needs two different accounts');
  eq(line('2026-12-08 @checking > @savings').msg, 'Transfer has no amount');
  eq(line('2026-12-08 Price > 5 @card -3').kind, 'entry');
});
test('recurring templates', function () {
  var r = line('~monthly Rent -1400 #housing @checking');
  eq([r.type, r.every, r.anchor, r.payee, r.u, r.cat, r.acct], ['recurring', { n: 1, u: 'm' }, null, 'Rent', -1400000, 'housing', 'checking']);
  eq(line('~weekly Gym -20').every, { n: 7, u: 'd' });
  eq(line('~biweekly Pay 2000').every, { n: 14, u: 'd' });
  eq(line('~fortnightly Pay 2000').every, { n: 14, u: 'd' });
  eq(line('~quarterly Water -90').every, { n: 3, u: 'm' });
  eq(line('~yearly Insurance -600').every, { n: 12, u: 'm' });
  eq(line('~annually Insurance -600').every, { n: 12, u: 'm' });
  eq(line('~daily Coffee -4').every, { n: 1, u: 'd' });
  eq(line('~every 3 months Water -90').every, { n: 3, u: 'm' });
  eq(line('~every 2 weeks Pay 2000').every, { n: 14, u: 'd' });
  eq(line('~every 10 days Plants -5').every, { n: 10, u: 'd' });
  eq(line('~every year Domain -12').every, { n: 12, u: 'm' });
  r = line('~every 2 weeks 2026-01-02 Paycheck 2100 #salary');
  eq([r.anchor, r.payee, r.u], ['2026-01-02', 'Paycheck', 2100000]);
  r = line('~monthly from Jan 15, 2026 Gym -40 #health');
  eq([r.anchor, r.payee], ['2026-01-15', 'Gym']);
  r = line('~ monthly @checking > @savings 200');
  eq([r.kind, r.to], ['transfer', 'savings']);
  ok(/Unknown repeat/.test(line('~sometimes Gym -20').msg));
  ok(/needs a repeat/.test(line('~ -20').msg));
  eq(line('~monthly Gym').msg, 'No amount found');
  ok(/Not a real date/.test(line('~monthly 2026-02-31 Gym -5').msg));
  eq(line('~~~').type, 'comment');
});
test('budgets', function () {
  var b = function (s) { var r = line(s); return r.type === 'budget' ? [r.cat, r.u / K, r.per] : r.msg; };
  eq(b('budget #food 600/month'), ['food', 600, 'month']);
  eq(b('budget #food 600 / mo'), ['food', 600, 'month']);
  eq(b('budget #food 600 monthly'), ['food', 600, 'month']);
  eq(b('budget #food $600'), ['food', 600, 'month']);
  eq(b('Budget: #fun $50 per week'), ['fun', 50, 'week']);
  eq(b('budget #travel 2,400/year'), ['travel', 2400, 'year']);
  eq(b('budget total 3,000 a month'), ['*', 3000, 'month']);
  eq(b('budget * 3000/mo'), ['*', 3000, 'month']);
  eq(b('budget groceries: 400'), ['groceries', 400, 'month']);
  eq(b('budget #food/takeout 100/week ; easy on the pizza'), ['food/takeout', 100, 'week']);
  eq(b('budget #food -600'), ['food', 600, 'month']);
  ok(/Couldn/.test(b('budget #food lots')));
  ok(/needs an amount/.test(b('budget #food')));
  ok(/needs a #category/.test(b('budget 600')));
  ok(/one #category/.test(b('budget #a #b 5')));
});
test('bad lines, comments and prose', function () {
  eq(line('2026-12-08 Bought 2 tickets').msg, 'No amount found');
  eq(line('2026-12-08').msg, 'No amount found');
  ok(/Not a real date/.test(line('2026-02-30 Bad -5').msg));
  eq(line('Groceries -54.20 #food').msg, 'Doesn’t start with a date');
  eq(line('Spent $40 @card').type, 'error');
  ['# Ledger', '## December', '; a comment', '// note', '> quote', '| a | b |', '```', '---', '<!-- x -->', '#'].forEach(function (s) {
    eq(line(s).type, 'comment', s);
  });
  ['Some prose about money', 'Spent 40 on stuff', 'Remember #food is fine', 'December 2026', '* * *'].forEach(function (s) {
    eq(line(s).type, 'text', s);
  });
  eq(line('   ').type, 'blank');
  eq(line('#food -5').type, 'error');   // a tag line with money but no date
});

// ---- the whole note ----------------------------------------------------------------------------------
var NOTE = [
  '# Ledger',
  '; household money',
  'budget #food 600/month',
  'budget #fun 50/week',
  'budget total 3000/month',
  '~monthly Rent -1400 #housing',
  '~monthly 2026-01-15 Gym -40 #health @card',
  '~monthly @checking > @savings 200',
  '',
  '2026-11-01  Opening balance  2500  @checking',
  '2026-11-01  Opening balance  -300  @card',
  '2026-11-03  Paycheck  3200  #salary',
  '2026-11-05  Rent  -1400  #housing',
  '2026-11-10  Groceries  -120.50  #food',
  '2026-11-20  Gym  -40  #health  @card',
  '2026-12-01  Rent  -1400  #housing',
  '2026-12-02  Groceries  -88.20  #food',
  '2026-12-03  Groceries refund  12.20  #food',
  '2026-12-04  Takeout  -30  #food/takeout  @card',
  '2026-12-05  Movie  -25  #fun',
  '2026-12-06  Bookshop  -18.50',
  '2026-12-07  Sold a chair  40',
  '2026-12-07  @checking > @savings  200',
  '2026-12-08  Card payment  @checking > @card  300',
  '2026-12-08  Bus  -2.75  #transit  ; to the market',
  '2026-12-20  Concert  -60  #fun  ; future',
  'Mystery -5 #food',
  '2026-12-09 nothing here',
];
test('parseLedger: kinds, default account, errors with line numbers', function () {
  var L = ledger(NOTE);
  eq(L.entries.length, 17);
  eq(L.recurring.length, 3);
  eq(L.budgets.map(function (b) { return b.cat; }), ['food', 'fun', '*']);
  eq(L.errors.map(function (e) { return [e.ln, e.msg]; }), [[26, 'Doesn’t start with a date'], [27, 'No amount found']]);
  eq(L.accounts, ['checking', 'card', 'savings']);
  eq(L.entries[2].acct, 'checking');
  eq(L.entries[2].explicitAcct, false);
  eq(L.entries[0].explicitAcct, true);
  eq(L.cats[0], 'food');
  eq(L.entries.every(function (e) { return e.raw === NOTE[e.ln]; }), true);
});
test('parseLedger: a later budget line for the same category wins', function () {
  var L = ledger(['budget #food 500', 'budget #fun 20/week', 'budget #food 650/month']);
  eq(L.budgets.map(function (b) { return [b.cat, b.u / K]; }), [['food', 650], ['fun', 20]]);
});
test('parseLedger: default account and day-first are options', function () {
  var L = ledger(['3/4 A -1', '2026-01-01 B -1 @card'], { acct: 'Wallet', dmy: true });
  eq([L.entries[0].date, L.entries[0].acct], ['2026-04-03', 'wallet']);
  eq(L.accounts, ['wallet', 'card']);
});

// ---- balances & rollups ------------------------------------------------------------------------------
test('balances: entries, transfers, openings; future lines wait', function () {
  var L = ledger(NOTE), b = M.balances(L, TODAY), by = {};
  b.list.forEach(function (a) { by[a.name] = a; });
  // checking: 2500 + 3200 - 1400 - 120.5 - 1400 - 88.2 + 12.2 - 25 - 18.5 + 40 - 200 - 300 - 2.75
  eq(by.checking.u / K, 2500 + 3200 - 1400 - 120.5 - 1400 - 88.2 + 12.2 - 25 - 18.5 + 40 - 200 - 300 - 2.75);
  eq(by.card.u / K, -300 - 40 - 30 + 300);
  eq(by.savings.u / K, 200);
  eq(by.checking.future, 1);   // the concert on Dec 20
  eq(b.total, b.list.reduce(function (s, a) { return s + a.u; }, 0));
  eq(M.balances(L, '2026-12-31').list[0].u, by.checking.u - 60000);
});
test('monthStats: income / spent / net; transfers and openings excluded', function () {
  var L = ledger(NOTE), st = M.monthStats(L, '2026-12');
  eq(st.income / K, 12.2 + 40);
  eq(st.spend / K, 1400 + 88.2 + 30 + 25 + 18.5 + 2.75 + 60);
  eq(st.net, st.income - st.spend);
  var nov = M.monthStats(L, '2026-11');
  eq([nov.income / K, nov.spend / K], [3200, 1400 + 120.5 + 40]);
});
test('monthStats: categories net refunds; uncategorized lines are not netted', function () {
  var L = ledger(NOTE), st = M.monthStats(L, '2026-12'), by = {};
  st.cats.forEach(function (c) { by[c.cat] = c; });
  eq(by.food.spend / K, 88.2 - 12.2);
  eq(by['food/takeout'].spend / K, 30);
  eq(by[''].spend / K, 18.5);
  eq(by[''].income / K, 40);
  eq(st.cats[0].cat, 'housing');   // biggest first
});
test('series and catSeries: 12 months across a year boundary', function () {
  var L = ledger(NOTE), s = M.series(L, '2027-02', 12);
  eq(s.length, 12);
  eq(s[0].m, '2026-03');
  eq(s[11].m, '2027-02');
  var nov = s.filter(function (x) { return x.m === '2026-11'; })[0];
  eq([nov.income / K, nov.spend / K, nov.net / K], [3200, 1560.5, 1639.5]);
  var food = M.catSeries(L, 'food', '2026-12', 2);
  eq(food.map(function (x) { return x.spend / K; }), [120.5, 76]);
  var un = M.catSeries(L, '', '2026-12', 1);
  eq([un[0].spend / K, un[0].income / K], [18.5, 40]);
  eq(M.catTotals(L, '').filter(function (c) { return c.cat === 'food'; })[0].spend / K, 120.5 + 76);
});

// ---- budgets -----------------------------------------------------------------------------------------
test('budgetStatus: monthly, weekly, total, sub-tags and states', function () {
  var L = ledger(NOTE), bs = M.budgetStatus(L, TODAY, TODAY), by = {};
  bs.forEach(function (b) { by[b.cat] = b; });
  eq(by.food.spent / K, 88.2 - 12.2 + 30);         // #food/takeout counts toward #food
  eq([by.food.from, by.food.to], ['2026-12-01', '2026-12-31']);
  eq(by.food.state, 'ok');
  eq(by.food.pace, 8 / 31);
  eq([by.fun.from, by.fun.to], ['2026-12-07', '2026-12-13']);   // Monday-start week around Dec 8
  eq(by.fun.spent, 0);                                            // the movie was Dec 5, the concert is next week
  eq(by['*'].spent / K, 1400 + 88.2 + 30 + 25 + 18.5 + 2.75 + 60);
  eq(by['*'].state, 'ok');
  var L2 = ledger(['budget #food 100', '2026-12-01 a -79.99 #food']);
  eq(M.budgetStatus(L2, TODAY)[0].state, 'ok');
  L2 = ledger(['budget #food 100', '2026-12-01 a -80 #food']);
  eq(M.budgetStatus(L2, TODAY)[0].state, 'warn');
  L2 = ledger(['budget #food 100', '2026-12-01 a -100 #food']);
  eq(M.budgetStatus(L2, TODAY)[0].state, 'warn');
  L2 = ledger(['budget #food 100', '2026-12-01 a -100.01 #food']);
  var b2 = M.budgetStatus(L2, TODAY)[0];
  eq([b2.state, b2.left / K], ['over', -0.01]);
  L2 = ledger(['budget #trips 1200/year', '2026-03-01 a -300 #trips', '2025-12-30 b -999 #trips']);
  b2 = M.budgetStatus(L2, '2026-06-15', '2026-06-15')[0];
  eq([b2.spent / K, b2.from, b2.to, b2.ratio], [300, '2026-01-01', '2026-12-31', 0.25]);
  eq(M.budgetStatus(L2, '2026-06-15', '2027-02-01')[0].pace, 1);   // a past period is all elapsed
});

// ---- recurring -----------------------------------------------------------------------------------------
test('occurrences: default anchors and clamped month ends', function () {
  var o = function (s, from, to) { return M.occurrences(line(s), from, to); };
  eq(o('~monthly Rent -1', '2026-12-01', '2026-12-31'), ['2026-12-01']);
  eq(o('~monthly Rent -1', '2026-12-02', '2027-02-28'), ['2027-01-01', '2027-02-01']);
  eq(o('~monthly 2026-01-31 X -1', '2026-02-01', '2026-04-30'), ['2026-02-28', '2026-03-31', '2026-04-30']);
  eq(o('~weekly X -1', '2026-12-01', '2026-12-31'), ['2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28']);   // Mondays
  eq(o('~every 2 weeks 2026-01-02 X 1', '2026-12-01', '2026-12-31'), ['2026-12-04', '2026-12-18']);
  eq(o('~quarterly X -1', '2026-01-01', '2026-12-31'), ['2026-01-01', '2026-04-01', '2026-07-01', '2026-10-01']);
  eq(o('~quarterly 2026-02-15 X -1', '2026-01-01', '2026-12-31'), ['2026-02-15', '2026-05-15', '2026-08-15', '2026-11-15']);
  eq(o('~yearly 2025-03-10 X -1', '2026-01-01', '2027-12-31'), ['2026-03-10', '2027-03-10']);
  eq(o('~monthly 2027-03-05 X -1', '2026-12-01', '2027-04-30'), ['2027-03-05', '2027-04-05']);   // nothing before the start
  eq(o('~daily X -1', '2026-12-30', '2027-01-02'), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  eq(o('~monthly X -1', '2026-12-31', '2026-12-01'), []);
});
test('recurringStatus: posted, due, upcoming', function () {
  var L = ledger(NOTE), rs = M.recurringStatus(L, '2026-12', TODAY);
  eq(rs.map(function (x) { return [x.r.payee || x.r.kind, x.date, x.status]; }), [
    ['Rent', '2026-12-01', 'posted'],
    ['transfer', '2026-12-01', 'posted'],
    ['Gym', '2026-12-15', 'upcoming'],
  ]);
  eq(rs[0].match.ln, NOTE.indexOf('2026-12-01  Rent  -1400  #housing'));
  var nov = M.recurringStatus(L, '2026-11', TODAY);
  eq(nov.map(function (x) { return x.status; }), ['posted', 'due', 'posted']);   // Rent on Nov 5 and Gym on Nov 20 are near enough; no transfer in November
  var rent = nov.filter(function (x) { return x.r.payee === 'Rent'; })[0];
  eq(rent.status, 'posted');
  eq(M.recurringLine(L.recurring[1], '2026-12-15', S), '2026-12-15  Gym  -40.00  #health  @card');
  eq(M.recurringLine(L.recurring[0], '2027-01-01', S), '2027-01-01  Rent  -1400.00  #housing');
  eq(M.recurringLine(L.recurring[2], '2027-01-01', S), '2027-01-01  @checking > @savings  200.00');
  // a posted line is matched once: two occurrences need two lines
  var L2 = ledger(['~weekly Coffee -4', '2026-12-07 Coffee -4']);
  eq(M.recurringStatus(L2, '2026-12', TODAY).map(function (x) { return x.status; }), ['posted', 'upcoming', 'upcoming', 'upcoming']);
});

// ---- formatting & rewriting ------------------------------------------------------------------------------
test('money formatting', function () {
  eq(M.fmtMoney(-1234560, S), '−$1,234.56');
  eq(M.fmtMoney(54200, S, { plus: true }), '+$54.20');
  eq(M.fmtMoney(0, S, { plus: true }), '$0.00');
  eq(M.fmtMoney(-1, S), '$0.00');   // rounds to zero: no sign
  eq(M.fmtMoney(-54200, S, { ascii: true }), '-$54.20');
  eq(M.fmtMoney(1234560, M.normSettings({ sym: '€', pos: 'post', dec: 2 })), '1,234.56 €');
  eq(M.fmtMoney(1234560, M.normSettings({ sym: 'kr', dec: 0 })), 'kr 1,235');
  eq(M.fmtMoney(1234560, M.normSettings({ sym: '', dec: 3 })), '1,234.560');
  eq(M.fmtPlain(-54200, 2), '-54.20');
  eq(M.fmtPlain(-54205, 2), '-54.205');   // never loses precision
  eq(M.fmtPlain(1400000, 0), '1400');
  eq(M.fmtAxis(2500000, 3000000), '2,500');
  eq(M.fmtAxis(15000000, 20000000), '15k');
  eq(M.fmtAxis(1500000000, 2000000000), '1.5m');
  eq(M.niceTicks(3200000, 4), [0, 1000000, 2000000, 3000000, 4000000]);
  eq(M.niceTicks(0, 3), [0, 1000]);
  var t = M.niceTicks(87000, 3);
  ok(t[t.length - 1] >= 87000 && t.length <= 5, t.join());
});
test('formatLine: standard lines that parse back to the same fields', function () {
  var e = { date: '2026-12-08', kind: 'entry', payee: 'Groceries at the market', u: -54200, cat: 'food', tags: ['work'], acct: 'checking', note: 'split with Sam' };
  var s = M.formatLine(e, S);
  eq(s, '2026-12-08  Groceries at the market  -54.20  #food #work  @checking  ; split with Sam');
  var r = line(s);
  eq([r.date, r.payee, r.u, r.cat, r.tags, r.acct, r.note], [e.date, e.payee, e.u, 'food', ['food', 'work'], 'checking', e.note]);
  s = M.formatLine({ date: '2026-12-08', kind: 'transfer', payee: '', u: -200000, acct: 'Checking', to: 'Rainy Day' }, S);
  eq(s, '2026-12-08  @checking > @rainy-day  200.00');
  r = line(s);
  eq([r.kind, r.acct, r.to, r.u], ['transfer', 'checking', 'rainy-day', 200000]);
  s = M.formatLine({ date: '2026-12-08', kind: 'entry', payee: '#1 @home; done ~ok', u: 5000, cat: 'Eating Out', acct: '' }, S);
  eq(s, '2026-12-08  1 home, done ok  5.00  #eating-out');
  eq(line(s).payee, '1 home, done ok');
  s = M.formatLine({ date: '2026-12-08', kind: 'entry', payee: 'Route 66', u: -12000, cat: '' }, S);
  eq([line(s).payee, line(s).u], ['Route 66', -12000]);
  s = M.formatLine({ date: '2026-12-08', kind: 'entry', payee: '', u: -12000, cat: 'food' }, S);
  eq(line(s).u, -12000);
  eq(M.slug('  Eating Out!  '), 'eating-out');
  eq(M.slug('2024'), '');
  eq(M.slug('@Card'), 'card');
});
test('line rewriting: add, edit, delete round trips', function () {
  var text = ['# Ledger', 'budget #food 600', '', '2026-12-01  Rent  -1400  #housing', '- 2026-12-02 Lunch -12 #food #work', '2026-12-03 Bus -2.75'].join('\n');
  // add
  var add = M.formatLine({ date: '2026-12-08', kind: 'entry', payee: 'Groceries', u: -54200, cat: 'food', acct: '' }, S);
  var t1 = M.appendLines(text, add);
  eq(t1.split('\n').length, 7);
  eq(t1.split('\n').slice(0, 6).join('\n'), text);
  var L1 = ledger(t1), added = L1.entries[L1.entries.length - 1];
  eq([added.payee, added.u, added.cat, added.ln], ['Groceries', -54200, 'food', 6]);
  eq(M.appendLines(text + '\n', [add, add]), text + '\n' + add + '\n' + add + '\n');
  eq(M.appendLines('', add), add + '\n');
  eq(M.appendLines('  \n', add), add + '\n');
  // edit: only that line changes; the bullet and the extra tag stay
  var lunch = L1.entries[1];
  var next = M.rewriteEntry(lunch, { date: '2026-12-02', kind: 'entry', payee: 'Lunch with Ana', u: -18500, cat: 'eating-out', acct: 'card', note: 'birthday' }, S);
  eq(next, '- 2026-12-02  Lunch with Ana  -18.50  #eating-out #work  @card  ; birthday');
  var t2 = M.replaceLine(t1, lunch.ln, lunch.raw, next);
  var a = t1.split('\n'), b = t2.split('\n');
  eq(a.length, b.length);
  a.forEach(function (l, i) { if (i !== lunch.ln) eq(b[i], l); });
  var L2 = ledger(t2), e2 = L2.entries[1];
  eq([e2.payee, e2.u, e2.cat, e2.tags, e2.acct, e2.note, e2.prefix], ['Lunch with Ana', -18500, 'eating-out', ['eating-out', 'work'], 'card', 'birthday', '- ']);
  // delete
  var bus = L2.entries[2];
  var t3 = M.replaceLine(t2, bus.ln, bus.raw, null);
  eq(t3.split('\n').length, b.length - 1);
  eq(ledger(t3).entries.map(function (e) { return e.payee; }), ['Rent', 'Lunch with Ana', 'Groceries']);
  // the note moved on (a line was added above): the same text is found nearby
  var shifted = 'New first line\n' + t2;
  var t4 = M.replaceLine(shifted, bus.ln, bus.raw, null);
  ok(t4 !== null && t4.indexOf('Bus') < 0);
  eq(t4.split('\n').length, shifted.split('\n').length - 1);
  // the line was changed elsewhere: refuse rather than guess
  eq(M.replaceLine(t2.replace('Bus -2.75', 'Bus -3.00'), bus.ln, bus.raw, null), null);
  // duplicates: the one at the expected index is the one replaced
  var dup = 'x\n2026-12-01 a -1\n2026-12-01 a -1';
  eq(M.replaceLine(dup, 2, '2026-12-01 a -1', 'Z'), 'x\n2026-12-01 a -1\nZ');
  // a transfer edit keeps the transfer
  var tr = M.rewriteEntry(null, { date: '2026-12-09', kind: 'transfer', payee: 'Save', u: 50000, acct: 'checking', to: 'savings', note: '' }, S);
  eq(tr, '2026-12-09  Save  @checking > @savings  50.00');
});

// ---- search & suggestions -------------------------------------------------------------------------------
test('filterEntries: words, #tags, @accounts, sizes, month, category', function () {
  var L = ledger(NOTE);
  var p = function (f) { return M.filterEntries(L, f).map(function (e) { return e.payee || '>' + e.to; }); };
  eq(p({ q: 'groceries' }), ['Groceries refund', 'Groceries', 'Groceries']);
  eq(p({ q: '#food' }), ['Takeout', 'Groceries refund', 'Groceries', 'Groceries']);
  eq(p({ q: '#food/t' }), ['Takeout']);
  eq(p({ q: '@savings' }), ['>savings']);
  eq(p({ q: '>1000' }), ['Rent', 'Rent', 'Paycheck', 'Opening balance']);   // newest first
  eq(p({ q: '<3' }), ['Bus']);
  eq(p({ q: 'market' }), ['Bus']);   // notes are searched
  eq(p({ q: '88.2' }), ['Groceries']);
  eq(p({ month: '2026-11', cat: 'food' }), ['Groceries']);
  eq(p({ cat: '-', month: '2026-12' }), ['Sold a chair', 'Bookshop']);
  eq(p({ acct: 'card', month: '2026-12' }), ['Card payment', 'Takeout']);
  eq(p({ q: 'rent #housing >1000', month: '2026-12' }), ['Rent']);
  eq(p({ q: 'nothing-like-this' }), []);
});
test('payee index: suggestions from past lines', function () {
  var L = ledger(['2026-11-01 WHOLEFDS MKT 10234 -50 #groceries', '2026-11-08 Wholefds Mkt -30 #groceries @card', '2026-11-09 Corner Cafe -4 #coffee', '2026-11-10 Corner Cafe -4 #coffee', '2026-11-11 Corner Cafe -9 #lunch']);
  var ix = M.payeeIndex(L);
  eq(M.suggest(ix, 'Wholefds Mkt #5521').cat, 'groceries');
  eq(M.suggest(ix, 'Wholefds Mkt').acct, 'card');
  eq(M.suggest(ix, 'corner cafe').cat, 'coffee');
  eq(M.suggest(ix, 'CORNER CAFE DOWNTOWN').cat, 'coffee');
  eq(M.suggest(ix, 'Nowhere'), null);
  eq(ix.names[0], 'Corner Cafe');
  eq(M.payeeKey('POS PURCHASE WHOLEFDS MKT #10234'), 'wholefds mkt');
  eq(M.tidyPayee('GREEN GROCER #221'), 'Green Grocer');
  eq(M.tidyPayee('AMZN Mktp US*2K4 REF 99812345'), 'AMZN Mktp US*2K4 REF');
  eq(M.tidyPayee('Route 66 Diner'), 'Route 66 Diner');
});

// ---- CSV import --------------------------------------------------------------------------------------------
test('parseCSV: quotes, escapes, CRLF, BOM, blank rows', function () {
  var r = M.parseCSV('﻿Date,Description,Amount\r\n12/01/2026,"Coffee, Bar",-4.50\r\n\r\n12/02/2026,"He said ""hi""","1,200.00"\n');
  eq(r.delim, ',');
  eq(r.rows, [['Date', 'Description', 'Amount'], ['12/01/2026', 'Coffee, Bar', '-4.50'], ['12/02/2026', 'He said "hi"', '1,200.00']]);
  eq(M.parseCSV('a,"multi\nline",c').rows, [['a', 'multi\nline', 'c']]);
  eq(M.parseCSV('a,b').rows, [['a', 'b']]);
});
test('detectDelim: semicolons with decimal commas, tabs, pipes', function () {
  eq(M.detectDelim('Datum;Text;Betrag\n08.12.2026;Bäckerei;-4,50\n09.12.2026;Gehalt;2.500,00'), ';');
  eq(M.detectDelim('a\tb\tc\n1\t2\t3'), '\t');
  eq(M.detectDelim('a|b|c\n1|2|3'), '|');
  eq(M.detectDelim('date,desc,amount\n1,"x, y",3'), ',');
});
test('parseCsvDate and detectDateFormat', function () {
  eq(M.parseCsvDate('2026-12-08', 'mdy'), '2026-12-08');
  eq(M.parseCsvDate('2026-12-08T10:22:00Z', 'mdy'), '2026-12-08');
  eq(M.parseCsvDate('12/08/2026 10:22 AM', 'mdy'), '2026-12-08');
  eq(M.parseCsvDate('08/12/2026', 'dmy'), '2026-12-08');
  eq(M.parseCsvDate('08.12.26', 'dmy'), '2026-12-08');
  eq(M.parseCsvDate('20261208', 'mdy'), '2026-12-08');
  eq(M.parseCsvDate('Dec 8, 2026', 'mdy'), '2026-12-08');
  eq(M.parseCsvDate('8 Dec 2026', 'mdy'), '2026-12-08');
  eq(M.parseCsvDate('31/02/2026', 'dmy'), null);
  eq(M.parseCsvDate('soon', 'mdy'), null);
  eq(M.detectDateFormat(['2026-12-01', '2026-12-02']), 'ymd');
  eq(M.detectDateFormat(['12/01/2026', '12/25/2026']), 'mdy');
  eq(M.detectDateFormat(['01/12/2026', '25/12/2026']), 'dmy');
  eq(M.detectDateFormat(['01.12.2026']), 'dmy');
  eq(M.detectDateFormat(['01/02/2026']), 'mdy');
  eq(M.detectDateFormat(['01/02/2026'], true), 'dmy');
});
test('guessMapping: header names, debit / credit, content fallback', function () {
  var rows = M.parseCSV('Transaction Date,Posted Date,Transaction Type,Description,Category,Amount,Balance\n12/01/2026,12/02/2026,Sale,COFFEE BAR,Food,-4.50,100.00').rows;
  var m = M.guessMapping(rows, true);
  eq([m.date, m.desc, m.cat, m.amount, m.mode], [0, 3, 4, 5, 'amount']);
  rows = M.parseCSV('Date,Details,Debit Amount,Credit Amount,Balance\n2026-12-01,Shop,4.50,,10').rows;
  m = M.guessMapping(rows, true);
  eq([m.date, m.desc, m.amount, m.debit, m.credit, m.mode], [0, 1, -1, 2, 3, 'split']);
  rows = M.parseCSV('12/01/2026,COFFEE BAR DOWNTOWN,-4.50\n12/02/2026,GROCERY OUTLET,-30.00\n12/03/2026,PAYROLL,2000.00').rows;
  m = M.guessMapping(rows, false);
  eq([m.date, m.desc, m.amount], [0, 1, 2]);
});
test('buildImport: mapping, signs, categories, dedupe, lines', function () {
  var L = ledger([
    '2026-11-01  Corner Cafe  -4.50  #coffee',
    '2026-11-02  Wholefds Mkt  -61.20  #groceries',
    '2026-12-01  Corner Cafe  -4.50  #coffee',
    '2026-12-03  Paycheck  2000  #salary',
    '2026-12-04  @checking > @savings  150',
  ]);
  var csv = 'Date,Description,Amount\n' +
    '12/01/2026,CORNER CAFE #0042,-4.50\n' +        // already there (same day)
    '12/01/2026,CORNER CAFE #0042,-4.50\n' +        // a second real coffee: new
    '12/05/2026,PAYROLL ACME,2000.00\n' +           // Paycheck on 12/03, two days off: duplicate
    '12/04/2026,TRANSFER TO SAVINGS,-150.00\n' +    // the transfer's checking side: duplicate
    '12/06/2026,WHOLEFDS MKT 10234,-58.10\n' +      // new, auto-categorized
    '12/07/2026,MYSTERY SHOP,-9.99\n' +             // new, no category
    'soon,BROKEN,-1\n' +
    '12/08/2026,NO AMOUNT,\n';
  var rows = M.parseCSV(csv).rows, map = M.guessMapping(rows, true);
  var cfg = { header: true, date: map.date, desc: map.desc, amount: map.amount, debit: -1, credit: -1, cat: -1, mode: 'amount', fmt: 'mdy', flip: false, acct: '' };
  var items = M.buildImport(rows, cfg, L, { sym: '$', dec: 2, acct: 'checking', today: TODAY });
  eq(items.map(function (x) { return x.status; }), ['dup', 'new', 'dup', 'dup', 'new', 'new', 'bad', 'bad']);
  eq(items[2].msg, 'Already in the ledger (2 days apart)');
  eq(items[1].line, '2026-12-01  Corner Cafe  -4.50  #coffee');
  eq([items[4].payee, items[4].cat, items[4].auto], ['Wholefds Mkt', 'groceries', true]);
  eq(items[5].line, '2026-12-07  Mystery Shop  -9.99');
  ok(/Unreadable date/.test(items[6].msg));
  eq(items[7].msg, 'No amount');
  var lines = M.importLines(items);
  eq(lines, ['2026-12-01  Corner Cafe  -4.50  #coffee', '2026-12-06  Wholefds Mkt  -58.10  #groceries', '2026-12-07  Mystery Shop  -9.99']);
  // appended and parsed again: re-importing the same file finds everything
  var L2 = ledger(M.appendLines(L.entries.map(function (e) { return e.raw; }).join('\n'), lines));
  var again = M.buildImport(rows, cfg, L2, { sym: '$', dec: 2, acct: 'checking', today: TODAY });
  eq(again.filter(function (x) { return x.status === 'new'; }).length, 0);
  // into another account: nothing matches, the account is written
  var card = M.buildImport(rows, Object.assign({}, cfg, { acct: 'Card' }), L, { sym: '$', dec: 2, acct: 'checking', today: TODAY });
  eq(card.filter(function (x) { return x.status === 'new'; }).length, 6);
  eq(card[0].line, '2026-12-01  Corner Cafe  -4.50  #coffee  @card');
});
test('buildImport: debit / credit columns, flipped signs, category column, day-first', function () {
  var L = ledger([]);
  var rows = M.parseCSV('Datum;Text;Soll;Haben;Kategorie\n08.12.2026;Bäckerei;4,50;;Food\n09.12.2026;Gehalt;;2.500,00;Salary\n10.12.2026;Leer;;;').rows;
  var cfg = { header: true, date: 0, desc: 1, amount: -1, debit: 2, credit: 3, cat: 4, mode: 'split', fmt: 'dmy', flip: false, acct: '' };
  var items = M.buildImport(rows, cfg, L, { sym: '€', dec: 2, acct: 'checking', today: TODAY });
  eq(items.map(function (x) { return [x.date, x.u / K, x.cat, x.status]; }), [['2026-12-08', -4.5, 'food', 'new'], ['2026-12-09', 2500, 'salary', 'new'], ['2026-12-10', 0, '', 'bad']]);
  rows = M.parseCSV('date,description,amount\n2026-12-01,Shop,4.50\n2026-12-02,Refund,-2.00').rows;
  cfg = { header: true, date: 0, desc: 1, amount: 2, debit: -1, credit: -1, cat: -1, mode: 'amount', fmt: 'ymd', flip: true, acct: '' };
  eq(M.buildImport(rows, cfg, L, { sym: '$', dec: 2 }).map(function (x) { return x.u / K; }), [-4.5, 2]);
});
test('dedupe: each existing line matches once, nearest day first', function () {
  var L = ledger(['2026-12-01 Coffee -4.50', '2026-12-04 Coffee -4.50']);
  var items = ['2026-12-03', '2026-12-01', '2026-12-02'].map(function (d, i) { return { i: i, date: d, u: -4500, acctEff: 'checking', status: 'new', on: true }; });
  M.dedupe(items, L);
  eq(items.map(function (x) { return x.status; }), ['dup', 'dup', 'new']);   // 12/01 exact, 12/03 ↔ 12/04, 12/02 left over
});

// ---- summary, insert, settings -----------------------------------------------------------------------------
test('summaryMd: a Markdown table for the month', function () {
  var L = ledger(NOTE), md = M.summaryMd(L, '2026-12', S, TODAY);
  var lines = md.split('\n');
  eq(lines[0], '**Ledger — December 2026**');
  ok(md.indexOf('| Income | $52.20 |') >= 0, md);
  ok(md.indexOf('| Spent | $1,624.45 |') >= 0, md);
  ok(md.indexOf('| **Net** | **-$1,572.25** |') >= 0, md);
  ok(md.indexOf('| #food | $76.00 | $600.00 | 18% |') >= 0, md);   // #food/takeout is its own row; the budget counts both
  ok(md.indexOf('| #housing | $1,400.00 | – | – |') >= 0, md);
  ok(md.indexOf('| Uncategorized | $18.50 |') >= 0, md);
  ok(md.indexOf('| **All spending** | $1,624.45 | $3,000.00 | 54% |') >= 0, md);
  var table = lines.filter(function (l) { return /^\|/.test(l); });
  ok(table.every(function (l) { return line(l).type === 'comment'; }), 'the summary is never read as entries');
});
test('insertPlan: blank-line separation around the block', function () {
  function apply(doc, pos, block) {
    var starts = [0], lines = doc.split('\n');
    for (var i = 0; i < lines.length - 1; i++) starts.push(starts[i] + lines[i].length + 1);
    var n = 0;
    while (n + 1 < starts.length && starts[n + 1] <= pos) n++;
    var p = M.insertPlan(lines[n], starts[n], starts[n] + lines[n].length, n ? lines[n - 1] : null, n < lines.length - 1 ? lines[n + 1] : null, block);
    return doc.slice(0, p.from) + p.insert + doc.slice(p.to);
  }
  eq(apply('', 0, 'B'), 'B');
  eq(apply('a', 1, 'B'), 'a\n\nB');
  eq(apply('a\n\nb', 2, 'B'), 'a\n\nB\n\nb');
  eq(apply('a\nb', 0, 'B'), 'a\n\nB\n\nb');
});
test('normSettings: defaults and cleaning', function () {
  eq(M.normSettings(null), { v: 1, room: 'ledger', sym: '$', pos: 'pre', dec: 2, acct: 'checking', dmy: false, u: 0 });
  var s = M.normSettings({ room: '  My Money ', sym: ' €9; ', pos: 'post', dec: '7', acct: '@Main Card', dmy: true, u: 5 });
  eq([s.room, s.sym, s.pos, s.dec, s.acct, s.dmy, s.u], ['my money', '€', 'post', 3, 'main-card', true, 5]);
  eq(M.normSettings({ sym: '' }).sym, '');
  eq(M.normSettings({ room: '__secret' }).room, 'ledger');
  eq(M.normSettings({ dec: 'x', dmy: 'yes' }).dec, 2);
  eq(M.normSettings({ dmy: 'yes' }).dmy, false);
});
test('the starter note adds nothing to the numbers', function () {
  var L = ledger(M.STARTER);
  eq([L.entries.length, L.recurring.length, L.budgets.length, L.errors.length], [0, 0, 0, 0]);
});

console.log((failed ? 'ledger: FAILED — ' + failed + ' test(s) failed, ' : 'ledger: ok — ') + checks + ' checks');
if (failed) process.exitCode = 1;
