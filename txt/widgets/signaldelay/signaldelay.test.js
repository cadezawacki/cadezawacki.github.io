// Signal Delay without a page: node txt/widgets/signaldelay/signaldelay.test.js
'use strict';
const R = require('./signaldelay.js');
const SITES = require('./signaldelay-sites.js');
const K = require('../../core/widget-kit.js');
let right = 0, wrong = 0;
const ok = (v, label) => { if (v) right++; else { wrong++; console.log('WRONG ' + label); } if (v) console.log('ok   ' + label); };

// every site: its stored orders, sent one a turn through the real link, reach the beacon on the solver's turn
let all = true, bad = [];
SITES.forEach((x, k) => {
  const s = R.parse(x), run = R.play(s, x.sol), a = R.seen(run), when = run.S.findIndex(q => q.won);
  if (!a.won || when !== x.par) { all = false; bad.push(k + 1); }
});
ok(all, 'all ' + SITES.length + ' sites are won by their stored orders through the link, on par' + (bad.length ? ' (not: ' + bad.join(',') + ')' : ''));

// the solver agrees with the stored par on a sample (it is the proof that par is the least)
const sample = [1, 4, 8, 11, 17, 23, 29, 34].map(n => SITES[n - 1]);
ok(sample.every(x => { const r = R.solve(R.parse(x), { cap: 900000 }); return r && r.t === x.par; }), 'the solver finds the same least turns on a sample of 8 sites');

// one site each: what is new arrives early
const has = f => SITES.findIndex(f) + 1;
const firsts = { haze: has(x => /[orx]/.test(x.map)), ice: has(x => /=/.test(x.map)), devils: has(x => x.dv), trailer: has(x => x.pk), dark: has(x => x.dark), two: has(x => /&/.test(x.map)), d4: has(x => x.D === 4), d5: has(x => x.D === 5) };
ok(firsts.haze <= 8 && firsts.ice <= 10 && firsts.devils <= 12 && firsts.trailer <= 20 && firsts.two <= 30, 'new things come early: ' + JSON.stringify(firsts));
ok(SITES.slice(0, 5).every(x => x.par <= 16 || x.id === 's5'), 'the first five are short (par ' + SITES.slice(0, 5).map(x => x.par).join(', ') + ')');

// a careless player: always one step toward the beacon on the map as it looks, sent all at once, no waiting
function careless(x) {
  const s = R.parse(x), look = i => (s.fog[i] ? '.' : s.g[i]), blind = Object.assign(R.parse(x), { devils: [], timed: false, pk: 0 });
  let a = R.start(blind); const moves = [];
  for (let k = 0; k < s.D; k++) a = R.step(blind, a, '.', look);
  for (let k = 0; k < 40 && !a.won && !a.lost; k++) {
    const p = a.pos[0], goal = s.goals.reduce((b, c) => (Math.abs(c % s.w - p % s.w) + Math.abs((c / s.w | 0) - (p / s.w | 0)) < Math.abs(b % s.w - p % s.w) + Math.abs((b / s.w | 0) - (p / s.w | 0)) ? c : b));
    const dx = goal % s.w - p % s.w, dy = (goal / s.w | 0) - (p / s.w | 0);
    const tries = (Math.abs(dy) >= Math.abs(dx) ? [dy < 0 ? 'N' : 'S', dx < 0 ? 'W' : 'E'] : [dx < 0 ? 'W' : 'E', dy < 0 ? 'N' : 'S']).concat(['N', 'E', 'W', 'S']);
    let o = tries.find(q => { const b = R.step(blind, a, q, look); return b.pos[0] !== p && !b.lost; }) || 'N';
    moves.push(o); a = R.step(blind, a, o, look);
  }
  return R.seen(R.play(s, moves.join(''))).won;
}
const later = SITES.slice(10), lucky = later.filter(careless).map(x => x.id);
ok(lucky.length <= Math.floor(later.length * 0.25), 'a careless player wins few of sites 11-40 (' + lucky.length + ' of ' + later.length + (lucky.length ? ': ' + lucky.join(' ') : '') + ')');

// the trailer: standing still too long gets the rover caught; a dust devil ends a drive
const tr = SITES.find(x => x.pk), st = R.parse(tr);
const caught = R.seen(R.play(st, tr.sol.slice(0, 2) + '.'.repeat(st.pk + 1))).lost;
ok(caught === 'trail', 'on ' + tr.name + ' standing still ' + (st.pk + 1) + ' turns after moving gets it caught (' + caught + ')');
const dvs = SITES.find(x => x.dv), sd = R.parse(dvs), straight = R.seen(R.play(sd, 'N'.repeat(7))).lost;
ok(straight === 'devil', 'on ' + dvs.name + ' driving straight in meets the devil (' + straight + ')');

// the link: an order lands D turns after it is sent, its picture D turns after that
const s1 = R.parse(SITES[0]), run = R.link(s1); run.queue = ['N'];
const at = []; for (let k = 0; k < 6; k++) { R.tick(run); at.push(run.S[run.t].pos[0] !== s1.starts[0] ? 1 : 0); }
const seenAt = []; const run2 = R.link(s1); run2.queue = ['N']; for (let k = 0; k < 6; k++) { R.tick(run2); seenAt.push(R.seen(run2).pos[0] !== s1.starts[0] ? 1 : 0); }
ok(at.join('') === '001111' && seenAt.join('') === '000011', 'with delay 2 an order sent on turn 1 lands on turn 3 and is seen on turn 5 (' + at.join('') + ' / ' + seenAt.join('') + ')');
const busyEnd = R.link(s1); busyEnd.queue = ['N']; let n = 0; while (R.busy(busyEnd) && n < 20) { R.tick(busyEnd); n++; }
ok(n === 5, 'the clock stops once the order is seen (' + n + ' turns)');

// the reckoning: the dashed rover is where the orders put it; haze is taken for open ground until seen
const hz = SITES.find(x => /x/.test(x.map) && !x.dark), sh = R.parse(hz), rh = R.link(sh), xcell = sh.g.findIndex((c, i) => c === 'X' && sh.fog[i]);
const believed = R.reckon(rh, i => (sh.fog[i] ? '.' : sh.g[i]));
ok(xcell >= 0 && believed.ghost.pos[0] === sh.starts[0] && R.reckon(rh).now.pos[0] === sh.starts[0], 'the reckoning starts at the rover; ' + hz.name + ' hides a crevasse under haze');

// the daily: the same for everybody, solvable, its par from the solver
const DAY = { w: 7, h: 9, D: 3, rock: 0.13, crev: 2, ice: 1, fog: 4, dv: 1, len: [14, 30], trick: 1 };
const days = ['2026-12-29', '2027-01-01', '2027-02-14', '2027-06-30', '2027-11-11'];
const t0 = Date.now();
const made = days.map(d => R.pick(DAY, 'day:' + d, 6));
ok(made.every((raw, i) => raw && R.seen(R.play(R.parse(raw), raw.sol)).won && R.same ? true : raw && R.seen(R.play(R.parse(raw), raw.sol)).won) && JSON.stringify(R.pick(DAY, 'day:' + days[0], 6)) === JSON.stringify(made[0]), 'daily sites for 5 dates are made the same each time and won by their solution (' + (Date.now() - t0) + ' ms)');

// clean: anything becomes a sound state; the old version's progress becomes the same share of the new sites
const ids = SITES.map(x => x.id);
const junk = [null, 7, 'x', [], { at: 'nine', st: 5 }, { at: -3, st: { s1: 'a', s2: [0, 9], zz: [3, 3] }, d: { nope: 1, '2026-12-01': -5 }, far: 'far' }];
ok(junk.every(j => { const c = R.clean(j, ids); return c.at >= 1 && c.at <= 40 && Object.keys(c.st).every(k => ids.indexOf(k) >= 0) && Object.keys(c.d).length === 0 && c.far === 0; }), 'broken kept data becomes a sound state');
const old = { at: 33, st: { '1-1': [12, 9, 3], '4-6': [20, 14, 2] }, pf: { p1: 1 }, ch: { c1: 'keep' }, seen: { b1: 1 }, pics: [], end: { filed: 1 }, d: { '2026-12-28': 17 }, sv: 4 };
const co = R.clean(old, ids);
ok(co.at === 21 && Object.keys(co.st).length === 0 && co.d['2026-12-28'] === 17 && co.v === 2, 'the old version\'s data: site 33 of 64 opens site 21 of 40, its daily stays (' + JSON.stringify(co) + ')');
const a = R.clean({ v: 2, at: 5, st: { s1: [9, 2], s3: [14, 3] }, d: { '2026-12-29': 20 }, far: 12 }, ids), b = R.clean({ v: 2, at: 8, st: { s1: [8, 1], s9: [30, 1], gone: [1, 3] }, d: { '2026-12-29': 18 }, far: 7 }, ids);
const m1 = R.merge(a, b, ids), m2 = R.merge(b, a, ids);
ok(K.same(m1, m2) && m1.at === 8 && m1.st.s1[0] === 8 && m1.st.s1[1] === 2 && !m1.st.gone && m1.d['2026-12-29'] === 18 && m1.far === 12, 'two devices merge the same either way, the better of each');

console.log(right + ' right' + (wrong ? ', ' + wrong + ' wrong' : ''));
process.exitCode = wrong ? 1 : 0;
