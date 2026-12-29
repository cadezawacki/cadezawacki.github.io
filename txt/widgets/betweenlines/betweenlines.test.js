// node txt/widgets/betweenlines/betweenlines.test.js — the rules without a page
'use strict';
const R = require('./betweenlines.js'), K = require('../../core/widget-kit.js');
let right = 0, wrong = 0;
const ok = (v, label) => { if (v) { right++; console.log('ok    ' + label); } else { wrong++; console.log('WRONG ' + label); } };
const t0 = Date.now();

// ---- the type
{
  const lv = R.prep({ t: 'Lost: one gray cat, answers to Biscuit, does not answer to Biscuit.', w: 160, c: 8, s: 14 });
  let fine = true;
  for (let s = R.LO; s <= R.HI; s++) {
    const L = R.layout(lv, s, 0);
    L.rows.forEach(r => { if (!r.ws) return; let x = -1; r.ws.forEach(w => { if (w[1] < x - 1e-6) fine = false; x = w[1] + w[2]; }); if (r.ws.length > 1 && x > r.x1 + 1e-6) fine = false; if (!r.last && r.ws.length > 1 && Math.abs(x - r.x1) > 1e-6) fine = false; });
  }
  ok(fine, 'words never overlap, full lines are justified to both edges, at every size');
  const L = R.layout(lv, 14, 0);
  ok(L.rows[0].lane === 'T' && L.nodes[lv.exit] && L.nodes[lv.exit].row === L.rows.length - 1, 'the top lane first, the full stop on the last line');
}
// ---- riding and popping
{
  const lv = R.prep({ t: 'Lost: one gray cat, answers to Biscuit, does not answer to Biscuit.', w: 160, c: 8, s: 14 });
  let rode = 0, popped = 0;
  for (let a = R.LO; a <= R.HI; a++) {
    const L = R.layout(lv, a, 0), from = R.reach(lv, L, [], 'T');
    for (const key in from) {
      if (key === 'T') continue;
      const G = R.walk(lv, Object.assign(R.startOf(lv), { s: a }), key).G;
      for (let b = R.LO; b <= R.HI; b++) { if (b === a) continue; const r = R.resize(lv, G, b); if (r.popped) { popped++; if (r.G.at !== 'T') rode = -1e9; } else if (r.G.at === key) rode++; }
    }
  }
  ok(rode > 0 && popped > 0, 'a new size keeps the creature with its words (' + rode + ') or pops it to the top (' + popped + ')');
}
// ---- every page can be won with all three drops, through the rules
{
  let all = true, bad = [], tooEasy = [], n = 0, most = 0;
  R.PAGES.forEach((pg, i) => {
    const lv = R.prep(pg), s = R.solve(lv, true);
    if (!s) { all = false; bad.push(i + 1); return; }
    const G = R.play(lv, s.moves);
    if (!G || !R.won(lv, G) || R.bits(G.got) !== 3) { all = false; bad.push(i + 1); }
    n += s.n; most = Math.max(most, s.n);
    // from page 6 on, one size alone is not enough (on a bookworm's page, the worm is the other step)
    if (i >= 5) { const s1 = R.solve(lv, false); if (!s1 || s1.n < (pg.worm != null ? 1 : 2)) tooEasy.push(i + 1); }
  });
  ok(R.PAGES.length >= 50, R.PAGES.length + ' pages');
  ok(all, 'every page won with three drops through the rules' + (bad.length ? ' — not: ' + bad.join(', ') : '') + ' (sizes changed: ' + n + ' in all, ' + most + ' at most)');
  ok(!tooEasy.length, 'from page 6 on, no page falls to one size change alone' + (tooEasy.length ? ' — but: ' + tooEasy.join(', ') : ''));
  ok(R.PAGES.every(pg => { const lv = R.prep(pg); return !R.won(lv, R.startOf(lv)) && !(lv.exit in R.reach(lv, R.layout(lv, pg.s, 0), R.blotsAt(lv, 0), 'T')); }), 'no page is won at its first size');
  ok(R.PAGES.every(pg => pg.drops.length === 3 && new Set(pg.drops).size === 3), 'three drops on every page');
}
// ---- every daily page too
{
  let all = true;
  R.DAILY.forEach((r, i) => { const pg = R.dailyPage(K.dayOf(K.dayNo('2026-12-29') + i)), lv = R.prep(pg), s = R.solve(lv, true); if (!s || !R.won(lv, R.play(lv, s.moves))) all = false; });
  ok(R.DAILY.length >= 20 && all, R.DAILY.length + ' daily pages, every one won with three drops');
  ok(R.dailyPage('2026-12-29').t === R.dailyPage('2026-12-29').t && R.dailyPage('2026-12-29').t !== R.dailyPage('2026-12-30').t, 'one daily page a day, another the next');
}
// ---- a careless player: random sizes, always as deep as it goes; wins the later pages seldom
{
  const rng = K.rng('careless');
  let tries = 0, wins = 0;
  R.PAGES.slice(30).forEach(pg => {
    const lv = R.prep(pg);
    for (let t = 0; t < 20; t++) {
      let G = R.startOf(lv);
      for (let m = 0; m < 3 && !R.won(lv, G); m++) {
        G = R.resize(lv, G, R.LO + rng.int(R.HI - R.LO + 1)).G;
        const L = R.layout(lv, G.s, G.e), from = R.reach(lv, L, R.blotsAt(lv, G.n), G.at);
        let best = G.at; for (const k in from) if (L.nodes[k].row > L.nodes[best].row) best = k;
        if (lv.exit in from) best = lv.exit;
        if (best !== G.at) G = R.walk(lv, G, best, R.pathTo(from, best)).G;
      }
      tries++; if (R.won(lv, G)) wins++;
    }
  });
  ok(wins / tries < 0.25, 'three random sizes win a late page ' + Math.round(wins / tries * 100) + '% of the time');
}
// ---- the bookworm, blots, the picture
{
  const pw = R.PAGES.find(p => p.worm != null), lv = R.prep(pw), L0 = R.layout(lv, pw.s, 0), L1 = R.layout(lv, pw.s, 1);
  ok(L1.rows.every(r => !r.ws || r.ws.every(w => w[0] !== pw.worm)) && L0.rows.some(r => r.ws && r.ws.some(w => w[0] === pw.worm)), 'the bookworm’s word is gone once eaten');
  const s1 = R.solve(lv, false), s2 = R.solve(R.prep(Object.assign({}, pw, { worm: null })), false);
  ok(s1 && (!s2 || s2.n > s1.n), 'on its page the worm is needed');
  const pb = R.PAGES.find(p => p.blots && p.blots.some(b => b[3])), lb = R.prep(pb);
  ok(R.blotsAt(lb, 3)[0][2] > R.blotsAt(lb, 0)[0][2] && R.blotsAt(lb, 50)[0][2] === R.blotsAt(lb, 8)[0][2], 'a growing blot spreads with each size change, up to a limit');
  const pf = R.PAGES.find(p => p.fig), lf = R.prep(pf), f = pf.fig;
  ok([R.LO, 18, R.HI].every(s => R.layout(lf, s, 0).rows.every(r => !r.ws || r.y + r.h <= f[1] || r.y >= f[1] + f[3] || (f[0] === 'r' ? r.x1 <= lf.W - f[2] : r.x0 >= f[2]))), 'the text goes around the picture');
}
// ---- the Eraser
{
  const rng = K.rng(7), seen = [];
  let fine = true;
  for (let i = 0; i < 40; i++) { const p = R.eraserPara(rng, seen, i); seen.push(p.pg.t); let n = 0; for (let s = R.LO; s <= R.HI; s++) if (R.crosses(p, s)) n++; if (n < 1 || n === R.HI - R.LO + 1) fine = false; }
  ok(fine, 'every Eraser paragraph can be crossed at some sizes, never at all of them');
}
// ---- kept data, old and broken
{
  const old = { at: 41, st: { p1: 3, p7: 2 }, mv: { p1: 2 }, lt: { p3: 1 }, end: { ferry: 1 }, notes: { j1: 1 } };
  const c = R.clean(old);
  ok(c.at === 41 && !Object.keys(c.st).length && c.deep === 0 && !('lt' in c), 'the old book’s data: pages reached stay open, the rest falls away');
  ok([null, 'x', 5, [], { at: 'zz', st: 'no', d: [1] }, { at: 1e9, st: { q1: 99, q999: 3 }, deep: -4 }].every(x => { const y = R.clean(x); return y.at >= 0 && y.at < R.PAGES.length && y.deep >= 0 && Object.values(y.st).every(v => v >= 0 && v <= 3) && !('q999' in y.st); }), 'broken data makes a sound state');
  const a = { at: 3, st: { q1: 2, q2: 3 }, d: { '2026-12-29': 1 }, deep: 9 }, b = { at: 5, st: { q1: 3 }, d: { '2026-12-29': 3, '2026-12-28': 2 }, deep: 4 };
  ok(K.same(R.merge(a, b), R.merge(b, a)) && R.merge(a, b).at === 5 && R.merge(a, b).st.q1 === 3 && R.merge(a, b).deep === 9 && R.merge(a, b).d['2026-12-29'] === 3, 'two devices merge, the better of each');
}
ok(Date.now() - t0 < 30000, 'all in ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
console.log(right + ' right' + (wrong ? ', ' + wrong + ' wrong' : ''));
process.exitCode = wrong ? 1 : 0;
