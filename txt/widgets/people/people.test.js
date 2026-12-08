/* Unit tests for the People widget's pure model (dates, keep-in-touch cadence,
 * snooze, upcoming dates, search / sort, vCard parse + export, merge with
 * tombstones, import, note text).
 * Not loaded by the app (not in the manifest). Run: node txt/widgets/people/people.test.js */
'use strict';
var assert = require('assert');
var M = require('./people.js');

var checks = 0, failed = 0;
function test(name, fn) {
  try { fn(); } catch (e) { failed++; console.error('FAIL ' + name + '\n' + (e.stack || e)); }
}
// Counted assertions.
function eq(a, b, msg) { checks++; assert.strictEqual(a, b, msg); }
function deep(a, b, msg) { checks++; assert.deepStrictEqual(a, b, msg); }
function ok(v, msg) { checks++; assert.ok(v, msg); }

var NOW = 1796000000;            // seconds, used as "now" for stamps
var TODAY = '2026-12-08';
var seq = 0;
function mkId() { return 'p' + (++seq); }
function person(f, id, nowS) { return M.makePerson(f || {}, id || mkId(), nowS || NOW, TODAY); }
function state(people, gone) { var s = M.emptyState(); s.people = people || []; s.gone = gone || {}; return s; }
function roundTrip(st) { return M.normalize(JSON.parse(JSON.stringify(M.serialize(st))), NOW); }
function talk(p, d, k, n, id, u) { return M.addEvent(p, { k: k || 't', d: d, n: n || '' }, id || 'e' + (++seq), u || NOW); }

// ---- dates ------------------------------------------------------------------------------
test('dates: keys, month-day values, arithmetic', function () {
  ok(M.isKey('2028-02-29'));
  ['2026-02-29', '2026-13-01', '2026-00-10', '2026-1-1', '26-10-14', '', null, 20261014, '0999-01-01'].forEach(function (k) {
    eq(M.isKey(k), false, String(k));
  });
  ok(M.isMD('--02-29'));
  eq(M.isMD('--02-30'), false);
  eq(M.isMD('--13-01'), false);
  eq(M.addDays('2026-12-31', 1), '2027-01-01');
  eq(M.diffDays('2027-01-05', '2026-12-20'), 16);
  eq(M.addMonths('2026-01-31', 1), '2026-02-28');
  eq(M.addMonths('2028-01-31', 1), '2028-02-29');
  eq(M.addMonths('2026-11-30', 3), '2027-02-28');
  eq(M.addMonths('2028-02-29', 12), '2029-02-28');
  eq(M.addMonths('2026-12-15', 1), '2027-01-15');
  eq(M.dateFrom(1990, 4, 12), '1990-04-12');
  eq(M.dateFrom('', 2, 29), '--02-29');
  eq(M.dateFrom(2026, 2, 29), '');
  eq(M.dateFrom(0, 0, 3), '');
  eq(M.fmtVal('1990-04-12'), '12 Apr 1990');
  eq(M.fmtVal('--04-12'), '12 Apr');
  eq(M.fmtDay('2026-12-08'), 'Tue 8 Dec');
  eq(M.ordinal(1) + M.ordinal(2) + M.ordinal(3) + M.ordinal(11) + M.ordinal(22) + M.ordinal(113), '1st2nd3rd11th22nd113th');
});

test('dates: lenient BDAY / date parsing', function () {
  var cases = {
    '1985-04-12': '1985-04-12', '19850412': '1985-04-12', '1985-4-2': '1985-04-02', '--0412': '--04-12', '--04-12': '--04-12',
    '1985-04-12T00:00:00Z': '1985-04-12', '19850412T000000': '1985-04-12', '1985-04-12T08:30:00-05:00': '1985-04-12',
    '1604-04-12': '--04-12', '0000-04-12': '--04-12', '04-12': '--04-12', '-0412': '--04-12', ' 2000-02-29 ': '2000-02-29',
    '2001-02-29': '', 'circa 1800': '', '1985-04': '', '': '', 'not a date': '',
  };
  Object.keys(cases).forEach(function (k) { eq(M.parseDate(k), cases[k], k); });
  eq(M.parseDate(null), '');
});

// ---- keep in touch ---------------------------------------------------------------------------
test('cadence: due from the last contact, notes and future entries ignored', function () {
  var p = person({ name: 'Ada', cad: 'm' });
  eq(p.ks, TODAY);
  var i = M.dueInfo(p, TODAY);
  ok(i.on); eq(i.due, TODAY); eq(i.over, 0); eq(i.state, 'due');          // nothing logged: due from the day the cadence was set
  eq(M.dueInfo(p, '2026-12-20').over, 12);
  talk(p, '2026-11-05');
  i = M.dueInfo(p, TODAY);
  eq(i.last, '2026-11-05'); eq(i.due, '2026-12-05'); eq(i.over, 3); eq(M.dueWords(i), '3 days overdue');
  talk(p, '2026-12-01', 'n');                                             // a note doesn't count
  eq(M.dueInfo(p, TODAY).last, '2026-11-05');
  talk(p, '2026-12-20', 'm');                                             // a planned meeting doesn't count yet
  eq(M.dueInfo(p, TODAY).last, '2026-11-05');
  talk(p, '2026-12-07', 'x');
  i = M.dueInfo(p, TODAY);
  eq(i.last, '2026-12-07'); eq(i.due, '2027-01-07'); eq(i.over, -30); eq(i.state, 'ok'); eq(M.dueWords(i), 'due 7 Jan');
  var w = person({ name: 'Bo', cad: 'w' });
  talk(w, '2026-12-03');
  i = M.dueInfo(w, TODAY);
  eq(i.over, -2); eq(i.state, 'soon'); eq(M.dueWords(i), 'due in 2 days');
  eq(M.dueWords(M.dueInfo(w, '2026-12-09')), 'due tomorrow');
  eq(M.dueWords(M.dueInfo(w, '2026-12-10')), 'due today');
  eq(M.dueWords(M.dueInfo(w, '2027-01-07')), '4 weeks overdue');
  eq(M.dueWords(M.dueInfo(w, '2027-04-10')), '3 months overdue');
  var yr = person({ name: 'Yo', cad: 'y' });
  talk(yr, TODAY);
  eq(M.dueWords(M.dueInfo(yr, TODAY)), 'due 8 Dec 2027');        // far ahead: with the year
  var off = person({ name: 'Cy' });
  i = M.dueInfo(off, TODAY);
  eq(i.on, false); eq(M.dueWords(i), '');
});

test('cadence: every interval, month ends and leap days', function () {
  var cases = [['w', '2026-12-01', '2026-12-08'], ['2w', '2026-12-01', '2026-12-15'], ['m', '2026-01-31', '2026-02-28'],
    ['q', '2026-11-30', '2027-02-28'], ['y', '2028-02-29', '2029-02-28'], ['y', '2026-12-08', '2027-12-08']];
  cases.forEach(function (c) {
    var p = person({ name: 'X', cad: c[0] });
    talk(p, c[1]);
    eq(M.dueInfo(p, c[1]).due, c[2], c.join(' '));
  });
});

test('cadence: snooze, clearing on contact, changing cadence', function () {
  var p = person({ name: 'Dee', cad: 'w' });
  talk(p, '2026-11-20');                                  // due 27 Nov → 11 days overdue
  eq(M.dueInfo(p, TODAY).over, 11);
  M.snooze(p, '2026-12-15', NOW + 1);
  var i = M.dueInfo(p, TODAY);
  eq(i.eff, '2026-12-15'); eq(i.over, -7); eq(i.snoozed, '2026-12-15'); eq(i.state, 'soon');
  eq(M.dueWords(i), 'snoozed until Tue 15 Dec');
  eq(M.dueList([p], TODAY).length, 0);
  eq(M.dueInfo(p, '2026-12-15').over, 0);                 // the snooze ends: due again that day
  eq(M.dueInfo(p, '2026-12-18').over, 3);                 // and overdue counts from the snooze, not the old due day
  eq(M.dueInfo(p, '2026-12-18').snoozed, '');
  M.snooze(p, '2026-11-01', NOW + 2);                     // a snooze before the due day changes nothing
  eq(M.dueInfo(p, TODAY).over, 11);
  M.snooze(p, '2026-12-15', NOW + 3);
  eq(p.ku, NOW + 3);
  talk(p, '2026-12-08', 'n', '', 'en1', NOW + 4);          // a note keeps the snooze
  eq(p.snz, '2026-12-15');
  talk(p, '2026-12-08', 't', 'caught up', 'et1', NOW + 5);  // a talk clears it and resets the clock
  eq(p.snz, ''); eq(p.ku, NOW + 5);
  i = M.dueInfo(p, TODAY);
  eq(i.due, '2026-12-15'); eq(i.over, -7); eq(i.snoozed, '');
  ok(M.removeEvent(p, 'et1', NOW + 6));                   // undo the talk: overdue again
  eq(M.dueInfo(p, TODAY).over, 11);
  eq(M.removeEvent(p, 'nope', NOW + 6), false);
  ok(M.setCadence(p, 'm', '2026-12-10', NOW + 7));
  eq(p.ks, '2026-12-10'); eq(M.dueInfo(p, TODAY).due, '2026-12-20');
  eq(M.setCadence(p, 'm', TODAY, NOW + 8), false);
  ok(M.setCadence(p, '', TODAY, NOW + 9));
  eq(M.dueInfo(p, TODAY).on, false); eq(p.ks, '');
  M.setCadence(p, 'bogus', TODAY, NOW + 10);
  eq(p.cad, '');
});

test('cadence: the due list is most overdue first, then by name; next due', function () {
  var a = person({ name: 'Zed', cad: 'w' }); talk(a, '2026-11-01');      // 30 overdue
  var b = person({ name: 'Amy', cad: 'm' }); talk(b, '2026-10-01');      // 37 overdue
  var c = person({ name: 'Bob', cad: 'w' }); talk(c, '2026-11-01');      // 30 overdue (ties by name)
  var d = person({ name: 'Cal', cad: 'y' }); talk(d, '2026-06-01');      // fine
  var e = person({ name: 'Dot' });                                        // no cadence
  var f = person({ name: 'Eve', cad: 'w' }); talk(f, '2026-12-04');      // due in 3
  var list = M.dueList([a, b, c, d, e, f], TODAY);
  deep(list.map(function (x) { return x.p.name; }), ['Amy', 'Bob', 'Zed']);
  deep(list.map(function (x) { return x.info.over; }), [37, 30, 30]);
  eq(M.nextDue([a, b, c, d, e, f], TODAY).p.name, 'Eve');
  eq(M.nextDue([d, e], TODAY).p.name, 'Cal');
  eq(M.nextDue([e], TODAY), null);
  deep(M.sortPeople([a, b, c, d, e, f], 'due', TODAY).map(function (p) { return p.name; }), ['Amy', 'Bob', 'Zed', 'Eve', 'Cal', 'Dot']);
  deep(M.sortPeople([a, b, c, d, e, f], 'last', TODAY).map(function (p) { return p.name; }), ['Dot', 'Cal', 'Amy', 'Bob', 'Zed', 'Eve']);
  deep(M.sortPeople([f, e, d], 'name', TODAY).map(function (p) { return p.name; }), ['Cal', 'Dot', 'Eve']);
});

// ---- upcoming dates ------------------------------------------------------------------------------
test('upcoming: next occurrence across the year boundary, ages, unknown years', function () {
  var o = M.nextOcc('1990-01-05', '2026-12-20');
  deep(o, { key: '2027-01-05', days: 16, years: 37 });
  deep(M.nextOcc('--01-05', '2026-12-20'), { key: '2027-01-05', days: 16, years: null });
  deep(M.nextOcc('1990-12-20', '2026-12-20'), { key: '2026-12-20', days: 0, years: 36 });
  deep(M.nextOcc('1990-12-19', '2026-12-20'), { key: '2027-12-19', days: 364, years: 37 });
  deep(M.nextOcc('2027-03-01', '2026-12-20'), { key: '2027-03-01', days: 71, years: 0 });   // a date still ahead
  deep(M.nextOcc('2026-12-20', '2026-12-20'), { key: '2026-12-20', days: 0, years: 0 });
  eq(M.nextOcc('bad', '2026-12-20'), null);
});

test('upcoming: 29 February in common and leap years', function () {
  deep(M.nextOcc('2000-02-29', '2027-02-20'), { key: '2027-02-28', days: 8, years: 27 });
  deep(M.nextOcc('2000-02-29', '2028-02-20'), { key: '2028-02-29', days: 9, years: 28 });
  deep(M.nextOcc('2000-02-29', '2027-02-28'), { key: '2027-02-28', days: 0, years: 27 });
  deep(M.nextOcc('2000-02-29', '2027-03-01'), { key: '2028-02-29', days: 365, years: 28 });
  deep(M.nextOcc('--02-29', '2026-12-08'), { key: '2027-02-28', days: 82, years: null });
  deep(M.nextOcc('2000-02-28', '2028-02-28'), { key: '2028-02-28', days: 0, years: 28 });
});

test('upcoming: the 30-day window, sorting and wording', function () {
  var a = person({ name: 'Ann', bd: '1990-12-25', dt: [['Anniversary', '2016-01-02']] });
  var b = person({ name: 'Ben', bd: '--12-08' });
  var c = person({ name: 'Cleo', bd: '2001-01-07' });      // 30 days ahead: in
  var d = person({ name: 'Dan', bd: '2001-01-08' });       // 31: out
  var e = person({ name: 'Eli', dt: [['Name day', '--12-09']] });
  var up = M.upcoming([a, b, c, d, e], TODAY);
  deep(up.map(function (o) { return o.p.name + ':' + o.kind + ':' + o.days; }), ['Ben:bd:0', 'Eli:dt:1', 'Ann:bd:17', 'Ann:dt:25', 'Cleo:bd:30']);
  eq(M.occWords(up[0]), 'birthday');
  eq(M.occWords(up[1]), 'name day');
  eq(M.occWords(up[2]), 'turns 36');
  eq(M.occWords(up[3]), 'anniversary · 11 years');
  eq(M.occWords({ kind: 'dt', label: 'Wedding', years: 1 }), 'wedding · 1 year');
  eq(M.whenWords(0) + '|' + M.whenWords(1) + '|' + M.whenWords(9), 'today|tomorrow|in 9 days');
  eq(M.upcoming([a, b, c, d, e], TODAY, 0).length, 1);
  eq(M.upcoming([d], '2026-12-31').length, 1);           // from New Year's Eve, early January is near
});

// ---- look, links -------------------------------------------------------------------------------
test('initials, colors and links', function () {
  eq(M.initials('Sam Rivera'), 'SR');
  eq(M.initials('  sam  '), 'S');
  eq(M.initials('Mary-Jane van der Berg'), 'MB');
  eq(M.initials('Dr. Ann (Annie) Lee'), 'DL');
  eq(M.initials('Émile Zola'), 'ÉZ');
  eq(M.initials('李 小龍'), '李小');
  eq(M.initials('— & —'), '?');
  eq(M.initials(''), '?');
  eq(M.initials('😀 Smile'), '😀S');
  var p = person({ name: 'X' }, 'abc');
  ok(M.PALETTE.indexOf(M.colorFor(p)) !== -1);
  eq(M.colorFor(p), M.colorFor(person({ name: 'Y' }, 'abc')));
  eq(M.hrefFor('ph', '+1 (555) 010-0100'), 'tel:+15550100100');
  eq(M.hrefFor('ph', 'call me'), '');
  eq(M.hrefFor('em', 'sam@example.com'), 'mailto:sam@example.com');
  eq(M.hrefFor('em', 'not an email'), '');
  eq(M.hrefFor('ln', 'example.com/sam'), 'https://example.com/sam');
  eq(M.hrefFor('ln', 'https://example.org'), 'https://example.org');
  eq(M.hrefFor('ln', 'javascript:alert(1)'), '');
  eq(M.hrefFor('ad', '12 Elm St'), 'https://www.openstreetmap.org/search?query=12%20Elm%20St');
  eq(M.linkText('https://www.example.com/'), 'example.com');
});

// ---- search ---------------------------------------------------------------------------------------
test('search: ranking, tags, phones, accents, notes, private notes', function () {
  var sam = person({ name: 'Sam Rivera', how: 'college roommate', tags: ['friends', 'climbing'], ph: [['mobile', '+1 (555) 010-0100']], em: [['', 'sam@example.com']] }, 's1');
  var sami = person({ name: 'Samira Haddad', tags: ['work'], note: 'Loves jazz' }, 's2');
  var isa = person({ name: 'Isabel Samson', gifts: [['Pottery class', 0]] }, 's3');
  var zoe = person({ name: 'Zoë Ng', tags: ['family'], ad: [['home', '4 Oak Lane, Portland']] }, 's4');
  talk(zoe, '2026-11-11', 't', 'talked about the garden');
  var all = [isa, sami, sam, zoe];
  var names = function (r) { return r.map(function (p) { return p.name; }); };
  deep(names(M.search(all, 'sam')), ['Sam Rivera', 'Samira Haddad', 'Isabel Samson']);
  deep(names(M.search(all, 'riv sam')), ['Sam Rivera']);
  deep(names(M.search(all, 'zoe')), ['Zoë Ng']);
  deep(names(M.search(all, 'ZOË')), ['Zoë Ng']);
  deep(names(M.search(all, '#fam')), ['Zoë Ng']);
  deep(names(M.search(all, 'climbing')), ['Sam Rivera']);
  deep(names(M.search(all, 'roommate')), ['Sam Rivera']);
  deep(names(M.search(all, '5550100')), ['Sam Rivera']);
  deep(names(M.search(all, '010-0100')), ['Sam Rivera']);
  deep(names(M.search(all, '55')), []);                      // too few digits to match a phone
  deep(names(M.search(all, 'example.com')), ['Sam Rivera']);
  deep(names(M.search(all, 'jazz')), ['Samira Haddad']);
  deep(names(M.search(all, 'pottery')), ['Isabel Samson']);
  deep(names(M.search(all, 'portland')), ['Zoë Ng']);
  deep(names(M.search(all, 'garden')), ['Zoë Ng']);
  deep(names(M.search(all, 'secret')), []);
  deep(names(M.search(all, 'secret', { priv: { s3: 'a SECRET plan' } })), ['Isabel Samson']);
  deep(names(M.search(all, '', { tag: 'work' })), ['Samira Haddad']);
  deep(names(M.search(all, 'sam', { tag: 'friends' })), ['Sam Rivera']);
  eq(M.search(all, '   ').length, 4);
  deep(M.allTags(all), [{ tag: 'climbing', n: 1 }, { tag: 'family', n: 1 }, { tag: 'friends', n: 1 }, { tag: 'work', n: 1 }]);
  deep(M.normTags('#Family, friends;;  Old  School ,family'), ['family', 'friends', 'old school']);
});

// ---- vCard -------------------------------------------------------------------------------------------
test('vCard: folded lines, several TEL / EMAIL, types, groups, BDAY forms', function () {
  var vcf = [
    'BEGIN:VCARD', 'VERSION:3.0',
    'FN:Sam Rivera',
    'N:Rivera;Sam;;;',
    'ORG:Ridge Climbing Co;Coaching',
    'TITLE:Head coach',
    'TEL;TYPE=CELL,VOICE:+1 555 010 0100',
    'TEL;TYPE=HOME:+1 555 010 0199',
    'TEL;TYPE=WORK,FAX:+1 555 010 0177',
    'item1.TEL:+44 20 7946 0000',
    'item1.X-ABLabel:Mom\'s',
    'EMAIL;TYPE=INTERNET,HOME:sam@example.com',
    'EMAIL;TYPE=INTERNET;TYPE=WORK:sam.r@example.org',
    'EMAIL;TYPE=INTERNET:sam@example.com',
    'ADR;TYPE=HOME:;;12 Elm St\\nApt 4;Springfield;OR;97477;USA',
    'URL:https://example.com/sam',
    'item2.URL:https://example.net/sam',
    'item2.X-ABLabel:_$!<HomePage>!$_',
    'BDAY;VALUE=date:1990-04-12',
    'item3.X-ABDATE;type=pref:2016-06-20',
    'item3.X-ABLabel:_$!<Anniversary>!$_',
    'CATEGORIES:Friends,Climbing',
    'NOTE:Line one\\nLine two\\, with a comma\\; and a semicolon. This note is long enough that it has to be',
    '  folded across a second line',
    '\tand a third (tab).',
    'END:VCARD',
  ].join('\r\n');
  var cards = M.parseVCards(vcf);
  eq(cards.length, 1);
  var c = cards[0];
  eq(c.name, 'Sam Rivera');
  eq(c.how, 'Head coach · Ridge Climbing Co');
  deep(c.ph, [['mobile', '+1 555 010 0100'], ['home', '+1 555 010 0199'], ['fax', '+1 555 010 0177'], ["mom's", '+44 20 7946 0000']]);
  deep(c.em, [['home', 'sam@example.com'], ['work', 'sam.r@example.org']]);
  deep(c.ad, [['home', '12 Elm St, Apt 4, Springfield, OR 97477, USA']]);
  deep(c.ln, [['', 'https://example.com/sam'], ['homepage', 'https://example.net/sam']]);
  eq(c.bd, '1990-04-12');
  deep(c.dt, [['Anniversary', '2016-06-20']]);
  deep(c.tags, ['friends', 'climbing']);
  eq(c.note, 'Line one\nLine two, with a comma; and a semicolon. This note is long enough that it has to be folded across a second lineand a third (tab).');

  var forms = { 'BDAY:19850412': '1985-04-12', 'BDAY:--0412': '--04-12', 'BDAY:--04-12': '--04-12', 'BDAY:1985-04-12T00:00:00Z': '1985-04-12',
    'BDAY;X-APPLE-OMIT-YEAR=1604:1604-04-12': '--04-12', 'BDAY;VALUE=text:circa 1985': '', 'BDAY:2001-02-29': '' };
  Object.keys(forms).forEach(function (line) {
    var r = M.parseVCards('BEGIN:VCARD\nVERSION:3.0\nFN:A\n' + line + '\nEND:VCARD\n');
    eq(r[0].bd, forms[line], line);
  });
  var v4 = M.parseVCards('BEGIN:VCARD\nVERSION:4.0\nFN:Kim\nTEL;VALUE=uri;TYPE="voice,cell":tel:+1-555-010-0123\nANNIVERSARY:20090808\nEMAIL;PREF=1:kim@example.com\nEND:VCARD');
  deep(v4[0].ph, [['mobile', '+1-555-010-0123']]);
  deep(v4[0].dt, [['Anniversary', '2009-08-08']]);
  deep(v4[0].em, [['', 'kim@example.com']]);
});

test('vCard: 2.1 quoted-printable, bare types, charsets, N fallback, several cards', function () {
  var vcf = [
    'BEGIN:VCARD', 'VERSION:2.1',
    'N;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:M=C3=BCller;J=C3=B6rg;;;',
    'TEL;CELL;PREF:+49 30 1234567',
    'TEL;HOME;VOICE:030 7654321',
    'NOTE;ENCODING=QUOTED-PRINTABLE;CHARSET=UTF-8:Caf=C3=A9 au lait=0D=0Aund noch eine lange Zeile, die umgebro=',
    'chen wurde=20=',
    ' und weiter.',
    'ADR;HOME;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:;;Stra=C3=9Fe 1;Berlin;;10115;Deutschland',
    'END:VCARD',
    '',
    'BEGIN:VCARD', 'VERSION:2.1',
    'N;ENCODING=QUOTED-PRINTABLE;CHARSET=ISO-8859-1:Le=F3n;Jos=E9',
    'EMAIL;INTERNET:jose@example.com',
    'END:VCARD',
    'BEGIN:VCARD', 'VERSION:3.0',
    'EMAIL:nobody@example.com',
    'END:VCARD',
    'BEGIN:VCARD', 'VERSION:3.0',
    'END:VCARD',
  ].join('\n');
  var cards = M.parseVCards('﻿' + vcf);
  eq(cards.length, 3);
  eq(cards[0].name, 'Jörg Müller');
  deep(cards[0].ph, [['mobile', '+49 30 1234567'], ['home', '030 7654321']]);
  eq(cards[0].note, 'Café au lait\nund noch eine lange Zeile, die umgebrochen wurde und weiter.');
  deep(cards[0].ad, [['home', 'Straße 1, Berlin, 10115, Deutschland']]);
  eq(cards[1].name, 'José León');
  deep(cards[1].em, [['', 'jose@example.com']]);
  eq(cards[2].name, 'nobody@example.com');
  eq(M.qpDecode('Gr=C3=BC=C3=9Fe'), 'Grüße');
  eq(M.qpDecode('na=EFve', 'iso-8859-1'), 'naïve');
  eq(M.qpDecode('na=EFve'), 'naïve');                     // invalid UTF-8 falls back to Latin-1
  deep(M.unfold('A:1\r\n 2\r\n\t3\nB:4'), ['A:123', 'B:4']);
});

test('vCard: inline photos (3.0 base64 and 4.0 data URLs)', function () {
  var b64 = '/9j/4AAQSkZJRgABAQ' + 'A'.repeat(140);
  var vcf = 'BEGIN:VCARD\nVERSION:3.0\nFN:Pic One\nPHOTO;ENCODING=b;TYPE=JPEG:' + b64.slice(0, 60) + '\n ' + b64.slice(60) + '\nEND:VCARD\n' +
    'BEGIN:VCARD\nVERSION:4.0\nFN:Pic Two\nPHOTO:data:image/png;base64,iVBORw0KGgo=\nEND:VCARD\n' +
    'BEGIN:VCARD\nVERSION:3.0\nFN:Pic Three\nPHOTO;VALUE=uri:https://example.com/a.jpg\nEND:VCARD';
  var c = M.parseVCards(vcf);
  eq(c[0].photo, 'data:image/jpeg;base64,' + b64);
  eq(c[1].photo, 'data:image/png;base64,iVBORw0KGgo=');
  eq(c[2].photo, '');
});

test('vCard: export folds at 75 octets and round-trips', function () {
  var a = person({
    name: 'Zoë Ångström-Lee', how: 'met at the pottery studio, Tuesdays', tags: ['friends', 'art club'],
    ph: [['mobile', '+1 555 010 0100'], ['work', '+1 555 010 0101'], ['grandma', '+1 555 010 0102'], ['', '+1 555 010 0103']],
    em: [['home', 'zoe@example.com'], ['', 'z@example.org'], ['school', 'zoe@uni.example.edu']],
    ad: [['home', '4 Oak Lane, Apt 2; Portland, OR 97201'], ['cabin', 'Lakeside Rd, Bend']],
    ln: [['', 'https://example.com/zoe'], ['portfolio', 'https://example.net/zoe?a=1,2']],
    bd: '--02-29', dt: [['Anniversary', '2016-06-20'], ['Graduation (MIT)', '--05-30']],
    note: 'Café owner — allergic to cats.\nSecond line, with; punctuation\\ and a very long tail that needs folding: ' + 'éü'.repeat(60),
  });
  var b = person({ name: 'Cher', bd: '1946-05-20', tags: ['music'] });
  var text = M.toVCard([a, b], { });
  ok(/\r\n$/.test(text));
  text.split('\r\n').forEach(function (line) { ok(Buffer.byteLength(line, 'utf8') <= 75, 'line too long: ' + line); });
  ok(text.indexOf('TEL;TYPE=CELL:+1 555 010 0100') !== -1);
  ok(text.indexOf('EMAIL;TYPE=INTERNET,HOME:zoe@example.com') !== -1);
  ok(text.indexOf('BDAY:--02-29') !== -1);
  var back = M.parseVCards(text);
  eq(back.length, 2);
  var r = back[0];
  ['name', 'how', 'bd', 'note'].forEach(function (k) { eq(r[k], a[k], k); });
  ['tags', 'ph', 'em', 'ad', 'ln', 'dt'].forEach(function (k) { deep(r[k], a[k], k); });
  eq(back[1].name, 'Cher'); eq(back[1].bd, '1946-05-20'); deep(back[1].tags, ['music']);
  var withPic = M.toVCard([a], (function () { var o = {}; o[a.id] = 'data:image/jpeg;base64,' + 'QUJD'.repeat(50); return o; })());
  eq(M.parseVCards(withPic)[0].photo, 'data:image/jpeg;base64,' + 'QUJD'.repeat(50));
  eq(M.toVCard([]), '');
  ok(M.foldLine('x'.repeat(200)).split('\r\n').every(function (l) { return l.length <= 75; }));
  ok(M.foldLine('😀'.repeat(40)).split('\r\n').every(function (l) { return Buffer.byteLength(l, 'utf8') <= 75 && !/[\uD800-\uDBFF]$/.test(l); }));
});

// ---- import ----------------------------------------------------------------------------------------------
test('import: new people added, matches by name / email / phone fill in missing details', function () {
  var st = state([person({ name: 'Sam Rivera', ph: [['mobile', '+1 555 010 0100']], note: 'Old note' }, 'sam'),
    person({ name: 'Kim Park', em: [['', 'kim@example.com']] }, 'kim')]);
  var cards = M.parseVCards([
    'BEGIN:VCARD', 'FN:sam rivera', 'TEL;CELL:+1 (555) 010-0100', 'EMAIL:sam@example.com', 'BDAY:1990-04-12', 'NOTE:New note', 'END:VCARD',
    'BEGIN:VCARD', 'FN:Kimberly Park', 'EMAIL:KIM@example.com', 'CATEGORIES:work', 'END:VCARD',
    'BEGIN:VCARD', 'FN:Lee Wong', 'TEL:555-010-0144', 'END:VCARD',
    'BEGIN:VCARD', 'FN:Lee Wong', 'EMAIL:lee@example.com', 'END:VCARD',
    'BEGIN:VCARD', 'FN:Kim Park', 'END:VCARD',
  ].join('\n'));
  var res = M.importCards(st, cards, NOW + 50, TODAY, mkId);
  eq(res.added.length, 1); eq(res.updated.length, 2); eq(res.same, 1);
  eq(st.people.length, 3);
  var sam = M.findPerson(st, 'sam');
  deep(sam.ph, [['mobile', '+1 555 010 0100']]);
  deep(sam.em, [['', 'sam@example.com']]);
  eq(sam.bd, '1990-04-12');
  eq(sam.note, 'Old note\n\nNew note');
  eq(sam.u, NOW + 50);
  deep(M.findPerson(st, 'kim').tags, ['work']);
  var lee = M.findPerson(st, res.added[0]);
  eq(lee.name, 'Lee Wong');
  deep(lee.em, [['', 'lee@example.com']]);
  var again = M.importCards(st, cards, NOW + 60, TODAY, mkId);
  eq(again.added.length + again.updated.length, 0);
});

test('import: JSON backup restores, merges and brings deleted people back', function () {
  var a = person({ name: 'Ann' }, 'ann', NOW); talk(a, '2026-11-01', 't', '', 'ea', NOW);
  var b = person({ name: 'Ben' }, 'ben', NOW);
  var st = state([a, b]);
  var backup = JSON.parse(JSON.stringify(M.toJSON(st, { ann: 'private!', zzz: 'stale' }, '2026-12-08T10:00:00Z')));
  eq(backup.app, 'cade-people');
  deep(backup.private, { ann: 'private!' });
  M.removePerson(st, 'ben', NOW + 10);
  M.updatePerson(a, { how: 'neighbor' }, NOW + 20);
  var res = M.importJSON(st, backup, NOW + 30);
  deep(res.added, ['ben']); eq(res.same, 1); deep(res.priv, { ann: 'private!' });
  eq(M.findPerson(st, 'ann').how, 'neighbor');            // the newer local edit is kept
  var ben = M.findPerson(st, 'ben');
  ok(ben); eq(st.gone.ben, undefined); eq(ben.u, NOW + 30);
  // another device that still holds the tombstone keeps Ben too
  var other = state([], { ben: NOW + 10 });
  eq(M.findPerson(M.merge(other, st), 'ben').name, 'Ben');
  eq(M.importJSON(st, { nope: 1 }, NOW), null);
  eq(M.importJSON(st, '[]', NOW), null);
});

// ---- normalize / serialize / merge ---------------------------------------------------------------------------
test('normalize: hostile and old shapes, round-trip, compact serialization', function () {
  var st = M.normalize({
    people: [
      { id: 'a', name: '  Ann\u0000 Lee ', tags: '#Friends, family', ph: [{ l: 'Mobile', v: ' 555 0100 ' }, ['', ''], 'x'],
        bd: '19900412', dt: [{ l: '', d: '2016-06-20' }, ['Bad', 'nope']], gifts: ['Book', ['Scarf', 1], { t: '' }],
        cad: 'zz', snz: 'soon', ev: [{ k: 't', d: '2026-11-01', u: 5 }, { k: '?', d: '2026-11-01' }, { k: 'm', d: '2026-13-01' }], pic: 'javascript:1', u: 5 },
      null, 'str', { name: 'Bob', id: 'bad id!' },
      { id: 'a', name: 'Ann Lee', u: 1 },
    ], gone: { 'b@d': 1, ok1: 99 },
  }, NOW);
  eq(st.people.length, 2);
  var a = M.findPerson(st, 'a');
  eq(a.name, 'Ann Lee');
  deep(a.tags, ['friends', 'family']);
  deep(a.ph, [['mobile', '555 0100'], ['', 'x']]);
  eq(a.bd, '1990-04-12');
  deep(a.dt, [['Date', '2016-06-20']]);
  deep(a.gifts, [['Book', 0], ['Scarf', 1]]);
  eq(a.cad, ''); eq(a.snz, ''); eq(a.pic, '');
  eq(a.ev.length, 1);
  deep(st.gone, {});                                         // bad ids dropped, ok1 too old (pruned)
  var rt = roundTrip(st);
  ok(M.same(st, rt));
  var ser = M.serialize(st).people.filter(function (p) { return p.name === 'Bob'; })[0];
  deep(Object.keys(ser).sort(), ['id', 'name', 'u']);
  eq(M.normalize(null, NOW).people.length, 0);
  eq(M.normalize({ people: 'x' }, NOW).people.length, 0);
  ok(M.validPic('data:image/jpeg;base64,QUJD'));
  eq(M.validPic('data:image/jpeg;base64,' + 'A'.repeat(M.PIC_MAX)), '');
  eq(M.validPic('data:image/svg+xml;base64,QUJD'), '');
});

test('merge: per part, per timeline entry, ties go to remote', function () {
  var base = person({ name: 'Ann', cad: 'w', note: 'base' }, 'a', 100);
  talk(base, '2026-11-01', 't', '', 'e1', 100);
  var L = state([M.normalize(M.serialize(state([base])), NOW).people[0]]);
  var R = state([M.normalize(M.serialize(state([base])), NOW).people[0]]);
  var la = L.people[0], ra = R.people[0];
  M.updatePerson(la, { note: 'local note' }, 200);           // local: profile edit
  talk(la, '2026-12-01', 'm', 'lunch', 'e2', 210);           // local: new entry
  M.snooze(ra, '2026-12-20', 220);                           // remote: snooze (keep-in-touch part)
  talk(ra, '2026-12-02', 'n', 'sent a card', 'e3', 230);     // remote: new entry (a note keeps the snooze)
  ra.ev.filter(function (e) { return e.id === 'e1'; })[0].n = 'edited remotely';
  ra.ev.filter(function (e) { return e.id === 'e1'; })[0].u = 240;
  var m = M.merge(L, R), p = m.people[0];
  eq(p.note, 'local note'); eq(p.u, 200);
  eq(p.snz, '2026-12-20'); eq(p.ku, 220);
  deep(p.ev.map(function (e) { return e.id; }), ['e3', 'e2', 'e1']);
  eq(p.ev[2].n, 'edited remotely');
  ok(M.same(m, M.merge(R, L)));                              // order doesn't matter when stamps differ
  // tie: remote's profile wins
  var x = person({ name: 'Tie', how: 'local' }, 't', 500), y = person({ name: 'Tie', how: 'remote' }, 't', 500);
  eq(M.merge(state([x]), state([y])).people[0].how, 'remote');
  // c keeps the earliest creation
  x.c = 400;
  eq(M.mergePerson(x, y).c, 400);
});

test('merge: tombstones for people and timeline entries', function () {
  var a = person({ name: 'Ann' }, 'a', 100);
  talk(a, '2026-11-01', 't', '', 'e1', 100);
  talk(a, '2026-11-02', 't', '', 'e2', 100);
  var L = roundTrip(state([a])), R = roundTrip(state([a]));
  // deleted here after the last edit there → gone everywhere
  M.removePerson(L, 'a', 300);
  var m = M.merge(L, R);
  eq(m.people.length, 0); eq(m.gone.a, 300);
  eq(M.merge(R, L).people.length, 0);
  // edited there after the delete → the person comes back (an edit beats an older delete)
  var R2 = roundTrip(R);
  M.updatePerson(R2.people[0], { how: 'still here' }, 400);
  var m2 = M.merge(L, R2);
  eq(m2.people.length, 1); eq(m2.people[0].how, 'still here');
  // a timeline entry deleted on one device stays deleted after merging an older copy
  var L3 = roundTrip(state([a])), R3 = roundTrip(state([a]));
  ok(M.removeEvent(L3.people[0], 'e1', 500));
  var m3 = M.merge(L3, R3);
  deep(m3.people[0].ev.map(function (e) { return e.id; }), ['e2']);
  eq(m3.people[0].xg.e1, 500);
  deep(M.merge(R3, L3).people[0].ev.map(function (e) { return e.id; }), ['e2']);
  // ...and survives normalize; an entry re-added later (newer stamp) is kept
  var n3 = roundTrip(m3);
  eq(n3.people[0].ev.length, 1);
  var R4 = roundTrip(state([a]));
  R4.people[0].ev[1].u = 600;                                // e1 edited after the delete
  deep(M.merge(m3, R4).people[0].ev.map(function (e) { return e.id; }).sort(), ['e1', 'e2']);
  // old tombstones are pruned on load
  var old = M.normalize({ people: [], gone: { a: NOW - 401 * 86400, b: NOW - 10 } }, NOW);
  deep(Object.keys(old.gone), ['b']);
  // a person in a blob whose tombstone is newer is dropped by normalize too
  eq(M.normalize({ people: [{ id: 'z', name: 'Z', u: 5 }], gone: { z: NOW - 5 } }, NOW).people.length, 0);
  eq(M.lastEdit(a), 100);
});

test('edits: people, gifts, timeline caps and ordering', function () {
  var st = state([]);
  var p = person({ name: 'Mo', cad: 'q' }, 'mo', NOW);
  M.addPerson(st, p);
  M.addPerson(st, person({ name: 'Al' }, 'al', NOW));
  deep(st.people.map(function (x) { return x.name; }), ['Al', 'Mo']);
  ok(M.addGift(p, '  Hiking   socks ', NOW + 1));
  eq(M.addGift(p, '   ', NOW + 1), false);
  ok(M.toggleGift(p, 0, NOW + 2));
  deep(p.gifts, [['Hiking socks', 1]]);
  ok(M.removeGift(p, 0, NOW + 3));
  eq(M.removeGift(p, 0, NOW + 3), false);
  eq(p.u, NOW + 3);
  eq(M.addEvent(p, { k: 'q', d: TODAY }, 'e', NOW), null);
  eq(M.addEvent(p, { k: 't', d: '2026-02-30' }, 'e', NOW), null);
  for (var i = 0; i < 320; i++) talk(p, M.addDays('2026-01-01', i), 't', '', 'x' + i, NOW);
  eq(p.ev.length, 300);
  eq(p.ev[0].d, M.addDays('2026-01-01', 319));             // newest kept, newest first
  M.updatePerson(p, { name: '   ', tags: ['a', 'A', '#a'] }, NOW + 9);
  eq(p.name, 'Mo'); deep(p.tags, ['a']);
  M.removePerson(st, 'mo', NOW + 10);
  deep(st.people.map(function (x) { return x.name; }), ['Al']);
  eq(st.gone.mo, NOW + 10);
});

// ---- note text ------------------------------------------------------------------------------------------------
test('note text: a person card, the digest, and where it goes', function () {
  var p = person({ name: 'Sam Rivera', how: 'college roommate', tags: ['friends', 'rock climbing'], ph: [['mobile', '+1 555 010 0100']],
    em: [['', 'sam@example.com']], ad: [['home', '12 Elm St']], ln: [['', 'example.com/sam']], bd: '1990-04-12', dt: [['Anniversary', '--06-20']],
    gifts: [['Chalk bag', 0], ['Given already', 1]], note: 'Moving to Denver in spring.', cad: 'm' }, 'sam');
  talk(p, '2026-11-01');
  eq(M.cardText(p, TODAY), [
    '**Sam Rivera** — college roommate',
    '- Tags: #friends #rock-climbing',
    '- Mobile: +1 555 010 0100',
    '- Email: sam@example.com',
    '- Home address: 12 Elm St',
    '- Link: example.com/sam',
    '- Birthday: 12 Apr 1990',
    '- Anniversary: 20 Jun',
    '- Last in touch: 1 Nov 2026',
    '- Keep in touch: every month (7 days overdue)',
    '- Gift ideas: Chalk bag',
    '',
    'Moving to Denver in spring.',
  ].join('\n'));
  eq(M.cardText(person({ name: 'Bare' }), TODAY), '**Bare**');
  var q = person({ name: 'Kim', bd: '--12-10' }, 'kim');
  eq(M.digestText(state([p, q]), TODAY), '**Keep in touch**\n- [ ] Sam Rivera — 7 days overdue\n\n**Coming up**\n- Thu 10 Dec — Kim: birthday');
  eq(M.digestText(state([]), TODAY), '');
  function apply(doc, pos, block) {
    var starts = [0], lines = doc.split('\n'), i;
    for (i = 0; i < lines.length - 1; i++) starts.push(starts[i] + lines[i].length + 1);
    var n = 0;
    for (i = 0; i < lines.length; i++) if (pos >= starts[i] && pos <= starts[i] + lines[i].length) { n = i; break; }
    var pl = M.insertPlan(lines[n], starts[n], starts[n] + lines[n].length, n ? lines[n - 1] : null, n < lines.length - 1 ? lines[n + 1] : null, block);
    return doc.slice(0, pl.from) + pl.insert + doc.slice(pl.to);
  }
  eq(apply('', 0, 'B'), 'B');
  eq(apply('a', 1, 'B'), 'a\n\nB');
  eq(apply('a\n\nb', 2, 'B'), 'a\n\nB\n\nb');
  eq(apply('a\nb', 0, 'B'), 'a\n\nB\n\nb');
});

test('relative wording', function () {
  eq(M.ago(0), 'today'); eq(M.ago(1), 'yesterday'); eq(M.ago(5), '5 days ago'); eq(M.ago(20), '2 weeks ago');
  eq(M.ago(100), '3 months ago'); eq(M.ago(800), '2 years ago'); eq(M.ago(-3), 'in 3 days');
  eq(M.agoShort(0), 'today'); eq(M.agoShort(9), '9d'); eq(M.agoShort(30), '4w'); eq(M.agoShort(200), '6mo'); eq(M.agoShort(1000), '2y');
});

if (failed) { console.error('people: FAILED — ' + failed + ' test(s) failed, ' + checks + ' checks ran'); process.exitCode = 1; }
else console.log('people: ok — ' + checks + ' checks');
