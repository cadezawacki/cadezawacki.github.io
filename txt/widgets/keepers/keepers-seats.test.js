/* Node test for the pure parts of keepers-seats.js (stories for three or four: whose seat is whose): node keepers-seats.test.js */
'use strict';
var Se = require('./keepers-seats.js'), fs = require('fs'), n = 0;
function ok(c, m) { n++; if (!c) throw new Error('FAIL: ' + m); }
function eq(a, b, m) { ok(JSON.stringify(a) === JSON.stringify(b), (m || '') + ' ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b)); }

// ---------------------------------------------------------------- words
eq(Se.names([]), ''); eq(Se.names(['Ann']), 'Ann'); eq(Se.names(['Ann', 'Ben']), 'Ann and Ben'); eq(Se.names(['Ann', 'Ben', 'Cleo']), 'Ann, Ben and Cleo');
eq(Se.the({ role: 'Second Violin' }), 'the second violin'); eq(Se.the({ role: 'The relief keeper' }), 'the relief keeper'); eq(Se.the('Cello'), 'the cello');
eq(Se.the({ role: 'The clerk of Hask', the: 'the clerk of Hask' }), 'the clerk of Hask', 'a name in a role keeps its capital');

// ---------------------------------------------------------------- signs and colors
var story = { seats: { A: { role: 'The clerk', color: '#123456' }, B: { role: 'Viola', icon: '<path d="M4 4h16"/>' } } };
eq(Se.colors(story).A, '#123456', 'the story’s own color'); ok(/^#[0-9a-f]{6}$/.test(Se.colors(story).B) && Se.colors(story).B !== Se.colors(story).C, 'or one for each');
ok(/<b>C<\/b>/.test(Se.disc(story, 'A')) && /--c:#123456/.test(Se.disc(story, 'A')), 'a letter, without the article');
ok(/<svg[^>]*><path/.test(Se.disc(story, 'B', 'is-big')) && /kp-disc is-big/.test(Se.disc(story, 'B', 'is-big')), 'or the sign of its own');
ok(!/<script/.test(Se.disc({ seats: { A: { role: '<script>', color: '"><script>' } } }, 'A')), 'nothing gets out of its quotes');

// ---------------------------------------------------------------- how a seat stands
function at(p, seats) { return { who: 'me', seats: function () { return seats; }, game: { state: { p: p } } }; }
var P = { A: { joined: true, name: 'Ann' }, B: { joined: false, name: 'B' }, C: { joined: true, name: 'Viola', co: 'A' } };
eq(Se.stateOf(at(P, { A: { w: 'you' } }), 'A'), { how: 'taken', by: 'Ann' }); eq(Se.stateOf(at(P, { A: { w: 'me' } }), 'A'), { how: 'ours', by: 'Ann' });
eq(Se.stateOf(at(P, {}), 'B'), { how: 'free', by: '' }); eq(Se.stateOf(at(P, null), 'B'), { how: 'free', by: '' }, 'no word of the seats yet');
eq(Se.stateOf(at(P, { B: { w: 'you' } }), 'B'), { how: 'taken', by: 'somebody' }, 'just taken, not in the story yet');
eq(Se.stateOf(at(P, {}), 'A'), { how: 'taken', by: 'Ann' }, 'in the story, whatever the connection says');
eq(Se.stateOf(at(P, { C: { w: 'you' } }), 'C'), { how: 'co', by: 'Ann' }, 'played as well: free for somebody who comes'); eq(Se.stateOf(at(P, { C: { w: 'me' } }), 'C').how, 'ours');

// ---------------------------------------------------------------- spelling
ok(!/colour|\bgrey\b|centre|favour/.test(fs.readFileSync(__dirname + '/keepers-seats.js', 'utf8') + fs.readFileSync(__dirname + '/keepers-seats.css', 'utf8')), 'American spelling');
console.log('keepers-seats: ok — ' + n + ' checks');
