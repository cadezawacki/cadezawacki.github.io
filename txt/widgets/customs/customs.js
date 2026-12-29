/* Customs at Dawn — a harbor counter. A boat docks, its paper lies on the counter with four pictures
 * (flag, seal, goods × count, how deep it sits). Compare with the boat and swipe the paper right to pass it,
 * left to stop it. Hold a finger on the hold to light it with the torch: it shows what hides in the crates,
 * but the queue behind keeps growing, and when it is full boats leave.
 * 25 shifts, each with one new trick of the smugglers; the endless shift (a tool every ten boats) and the daily shift.
 * Rules, shifts and the shift's clock need no page: node txt/widgets/customs/customs.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;
  const ID = 'customs';

  // =========================================================================
  // The world: flags, seals, goods and sail marks are numbers; the page draws them.
  // =========================================================================
  const FLAGS = 6, SEALS = 4, GOODS = 5, MARKS = 5, MAXN = 8, MAXSIGNS = 4, CAP = 4;   // CAP: boats that can wait behind the pier
  const GOOD_NAME = ['fish', 'apples', 'cheese', 'bottles', 'wheat'];
  const SEAL_NAME = ['round', 'square', 'triangle', 'star'];
  const FLAG_NAME = ['blue stripes', 'red cross', 'green diagonal', 'black sun', 'orange halves', 'purple chevron'];
  // The tricks in the order they come, one new each shift. rush and night change the shift, not a boat.
  const TRICKS = ['count', 'flag', 'goose', 'seal', 'weight', 'ruleGoods', 'stow', 'goods', 'ruleSeal', 'bribe', 'gold', 'ruleFlag', 'rush', 'ruleWeight', 'stern', 'ruleCount', 'patch', 'wanted', 'night'];
  const RULE_TRICK = { ruleGoods: 'goods', ruleSeal: 'seal', ruleFlag: 'flag', ruleWeight: 'weight', ruleCount: 'count', wanted: 'wanted' };
  const HIDDEN = { goose: 1, stow: 1, gold: 1 };
  const LIVING = { goose: 1, stow: 1 };

  // A sign: { k, v }. goods: v is forbidden · flag: v is forbidden · seal: only v · weight: at most v · count: at most v crates · wanted: the sail mark v
  function breaks(rule, b) {
    const p = b.paper, cr = b.hold.crates;
    switch (rule.k) {
      case 'goods': return p.goods === rule.v || cr.some(c => c.g === rule.v);
      case 'flag': return b.flag === rule.v;
      case 'seal': return p.seal !== rule.v || cr.some(c => c.s !== rule.v);
      case 'weight': return b.hold.wt > rule.v;
      case 'count': return cr.length > rule.v;
      case 'wanted': return b.mark === rule.v;
    }
    return false;
  }
  // What is wrong with a boat under these signs → [{ k, c: crate index, r: sign index }], [] when it may pass
  function judge(b, rules) {
    const out = [], p = b.paper, cr = b.hold.crates;
    if (p.flag !== b.flag) out.push({ k: 'flag' });
    if (b.stern !== b.flag) out.push({ k: 'stern' });
    if (cr.length !== p.n) out.push({ k: 'count' });
    const sl = cr.findIndex(c => c.s !== p.seal); if (sl >= 0) out.push({ k: 'seal', c: sl });
    const gd = cr.findIndex(c => c.g !== p.goods); if (gd >= 0) out.push({ k: 'goods', c: gd });
    if (b.hold.wt !== p.wt) out.push({ k: 'weight' });
    const hd = cr.findIndex(c => c.x); if (hd >= 0) out.push({ k: 'hidden', c: hd, x: cr[hd].x });
    if (p.coin) out.push({ k: 'bribe' });
    if (p.patch) out.push({ k: 'patch' });
    (rules || []).forEach((r, i) => { if (breaks(r, b)) out.push({ k: 'rule', r: i, rk: r.k }); });
    return out;
  }
  // What one sees without the torch (at night the hold is dark: crates are shapes, without seals or goods)
  function visible(b, rules, night) {
    return judge(b, rules).filter(f => f.k !== 'hidden' && !(night && (f.k === 'seal' || f.k === 'goods' || (f.k === 'rule' && (f.rk === 'goods' || f.rk === 'seal')))));
  }

  // =========================================================================
  // Shifts. A spec: { n, boats: [boat], gap: seconds between arrivals, rules0, events: [{ at, rule }], night, isNew }
  // =========================================================================
  const LV = [
    { t: 'count', boats: 4, gap: 4.5 },
    { t: 'flag', boats: 5, gap: 4.2 },
    { t: 'goose', boats: 5, gap: 4.6 },
    { t: 'seal', boats: 6, gap: 3.8 },
    { t: 'weight', boats: 6, gap: 3.8 },
    { t: 'ruleGoods', boats: 7, gap: 3.7, rules: ['goods'] },
    { t: 'stow', boats: 7, gap: 4 },
    { t: 'goods', boats: 8, gap: 3.5 },
    { t: 'ruleSeal', boats: 8, gap: 3.5, ev: [[3, 'seal']] },
    { t: 'bribe', boats: 10, gap: 3.4, rules: ['goods'] },
    { t: 'gold', boats: 11, gap: 3.9 },
    { t: 'ruleFlag', boats: 11, gap: 3.3, rules: ['goods'], ev: [[4, 'flag']] },
    { t: 'rush', boats: 15, gap: 2.3 },
    { t: 'ruleWeight', boats: 13, gap: 3.2, rules: ['flag'], ev: [[2, 'weight']] },
    { t: 'stern', boats: 13, gap: 3.2 },
    { t: 'ruleCount', boats: 13, gap: 3.1, rules: ['seal'], ev: [[5, 'count']] },
    { t: 'patch', boats: 14, gap: 3.1, rules: ['goods'] },
    { t: 'wanted', boats: 14, gap: 3.1, rules: ['wanted'] },
    { t: 'night', boats: 12, gap: 4.2, rules: ['goods'] },
    { boats: 15, gap: 3, rules: ['goods', 'flag'], ev: [[6, 'seal']] },
    { boats: 17, gap: 2.5, rules: ['wanted', 'weight'], ev: [[5, 'goods']], rush: 1 },
    { boats: 14, gap: 3.9, rules: ['seal', 'goods'], ev: [[5, 'flag']], night: 1 },
    { boats: 17, gap: 2.8, rules: ['count', 'goods', 'flag'], ev: [[4, 'wanted'], [9, 'seal']] },
    { boats: 18, gap: 2.5, rules: ['goods', 'flag', 'weight'], ev: [[5, 'seal'], [10, 'wanted']], rush: 1 },
    { boats: 17, gap: 3.4, rules: ['goods', 'flag', 'wanted'], ev: [[4, 'seal'], [9, 'count']], night: 1 }
  ];
  const LEVELS = LV.length;
  const DIFF = [{ name: 'Relaxed', gap: 1.45, hearts: 5, quick: 3.5 }, { name: 'Normal', gap: 1, hearts: 3, quick: 2.6 }, { name: 'Hard', gap: 0.8, hearts: 3, quick: 2 }];
  const FRAUD = t => !(t === 'rush' || t === 'night');
  const known = n => TRICKS.slice(0, TRICKS.indexOf(LV[n - 1].t || 'night') + 1).filter(FRAUD);

  function newRule(r, k, have) {
    const taken = have.filter(x => x.k === k).map(x => x.v);
    const top = { goods: GOODS, flag: FLAGS, seal: SEALS, weight: 2, count: 3, wanted: MARKS }[k];
    let v; for (let i = 0; i < 20; i++) { v = r.int(top); if (!taken.includes(v)) break; }
    if (k === 'weight') v += 2;          // at most 2 or 3
    if (k === 'count') v += 4;           // at most 4, 5 or 6 crates
    return { k, v };
  }
  // The signs while boat i is at the pier: the first ones, then each event from its boat on (four at most: the oldest goes)
  function rulesAt(spec, i) {
    let rs = spec.rules0.slice();
    spec.events.forEach(e => { if (e.at <= i) { rs = rs.filter(x => x.k !== e.rule.k).concat([e.rule]); if (rs.length > MAXSIGNS) rs = rs.slice(rs.length - MAXSIGNS); } });
    return rs;
  }

  // A boat that may pass under these signs
  function honest(r, rules, o) {
    o = o || {};
    const ok = b => !rules.some(x => breaks(x, b));
    for (let k = 0; k < 60; k++) {
      const flag = r.int(FLAGS), goods = r.int(GOODS), seal = r.int(SEALS), n = 2 + r.int(o.small ? 3 : MAXN - 1);
      const wt = K.clamp(Math.round(n / 2.4) + r.int(2), 1, 4);
      const b = { flag, stern: flag, mark: r.int(MARKS), hull: r.int(6), paper: { flag, seal, goods, n, wt, coin: 0, patch: 0 }, hold: { wt, crates: Array.from({ length: n }, () => ({ g: goods, s: seal, x: null })) } };
      if (ok(b)) return b;
    }
    // under many signs: build it to fit
    const allow = (k, top) => { const no = rules.filter(x => x.k === k).map(x => x.v); const yes = []; for (let v = 0; v < top; v++) if (!no.includes(v)) yes.push(v); return yes.length ? r.pick(yes) : 0; };
    const only = rules.find(x => x.k === 'seal'), maxw = Math.min(4, ...rules.filter(x => x.k === 'weight').map(x => x.v)), maxn = Math.min(MAXN, ...rules.filter(x => x.k === 'count').map(x => x.v));
    const flag = allow('flag', FLAGS), goods = allow('goods', GOODS), seal = only ? only.v : r.int(SEALS), n = 2 + r.int(Math.max(1, maxn - 1)), wt = K.clamp(Math.round(n / 2.4), 1, maxw);
    return { flag, stern: flag, mark: allow('wanted', MARKS), hull: r.int(6), paper: { flag, seal, goods, n, wt, coin: 0, patch: 0 }, hold: { wt, crates: Array.from({ length: n }, () => ({ g: goods, s: seal, x: null })) } };
  }
  const other = (r, top, not) => { let v = r.int(top - 1); if (v >= not) v++; return v; };
  // Make a boat carry trick t; false when it can't under these signs
  function trick(r, b, t, rules, lvl) {
    const p = b.paper, cr = b.hold.crates;
    const setN = n => { while (cr.length < n) cr.push({ g: p.goods, s: p.seal, x: null }); cr.length = n; };
    switch (t) {
      case 'count': {
        const d = lvl <= 2 ? 2 + r.int(2) : 1 + r.int(2);
        if (p.n + d > MAXN) { p.n = MAXN - d; setN(p.n); }
        setN(p.n + d); return true;
      }
      case 'flag': p.flag = other(r, FLAGS, b.flag); return true;
      case 'stern': b.stern = other(r, FLAGS, b.flag); return true;
      case 'seal': { const s = other(r, SEALS, p.seal); cr.forEach(c => { c.s = s; }); return true; }
      case 'goods': { const g = other(r, GOODS, p.goods); cr[r.int(cr.length)].g = g; return true; }
      case 'weight': { if (p.wt >= 4) { p.wt = 3; } b.hold.wt = Math.min(4, p.wt + 1 + (lvl <= 6 ? 1 : r.int(2))); return true; }
      case 'goose': case 'stow': case 'gold': cr[r.int(cr.length)].x = t; return true;
      case 'bribe': p.coin = 1; return true;
      case 'patch': p.patch = 1; return true;
      default: {
        // break a sign: the paper says so honestly
        const k = RULE_TRICK[t] || t, mine = rules.filter(x => x.k === k);
        if (!mine.length) return false;
        const rule = r.pick(mine);
        switch (k) {
          case 'goods': p.goods = rule.v; cr.forEach(c => { c.g = rule.v; }); break;
          case 'flag': b.flag = b.stern = p.flag = rule.v; break;
          case 'seal': { const s = other(r, SEALS, rule.v); p.seal = s; cr.forEach(c => { c.s = s; }); break; }
          case 'weight': if (rule.v >= 4) return false; p.wt = b.hold.wt = rule.v + 1 + r.int(4 - rule.v); break;
          case 'count': if (rule.v >= MAXN) return false; p.n = rule.v + 1 + r.int(Math.min(2, MAXN - rule.v)); setN(p.n); b.hold.wt = p.wt = K.clamp(Math.round(p.n / 2.4), 1, 4); break;
          case 'wanted': b.mark = rule.v; break;
        }
        return true;
      }
    }
  }
  // One boat i of a shift: fraud with this trick (or none), made to fit the signs
  function boatFor(seed, i, rules, t, lvl) {
    for (let k = 0; k < 30; k++) {
      const r = K.rng(seed + ':b' + i + ':' + k), b = honest(r, rules, { small: lvl <= 2 });
      b.id = i;
      if (t && !trick(r, b, t, rules, lvl)) { t = 'count'; continue; }
      // everything else must still fit: a boat has one thing wrong (two only when a sign and a trick meet)
      const f = judge(b, rules);
      if (!t && f.length) continue;
      if (t && !f.length) continue;
      b.t = t || null;
      return b;
    }
    const b = honest(K.rng(seed + ':b' + i + ':last'), rules); b.id = i; b.t = null; return b;
  }

  // The plan of a shift: which boats are fraud and with what. The new trick comes at least twice, the first time early.
  function planOf(r, count, pool, fresh, rate, firstHonest) {
    const plan = new Array(count).fill(null);
    for (let i = 0; i < count; i++) if (r() < rate && !(firstHonest && i === 0)) plan[i] = r.pick(pool);
    if (fresh) {
      const a = Math.min(count - 1, firstHonest ? 1 + r.int(2) : r.int(2)), rest = [];
      for (let i = a + 2; i < count; i++) rest.push(i);
      plan[a] = fresh;
      r.shuffle(rest).slice(0, count > 6 ? 2 : 1).forEach(i => { plan[i] = fresh; });
    }
    // at least four in ten carry something (three at the least), at most six in ten
    const few = () => plan.filter(Boolean).length < Math.max(3, Math.ceil(count * 0.4));
    for (let k = 0; few() && k < 200; k++) { const i = r.int(count); if (!plan[i] && !(firstHonest && i === 0)) plan[i] = r.pick(pool); }
    // at most six in ten carry something: an honest boat must stay the usual thing
    const over = () => plan.filter(Boolean).length > Math.ceil(count * 0.6);
    for (let k = 0; over() && k < 200; k++) { const i = r.int(count); if (plan[i] && plan[i] !== fresh) plan[i] = null; }
    for (let k = 0; over() && k < 200; k++) { const i = r.int(count); if (plan[i] && plan.filter(t => t === plan[i]).length > 3) plan[i] = null; }
    return plan;
  }
  function build(seed, base, lvl) {
    const r = K.rng(seed + ':plan');
    const spec = { n: base.n, gap: base.gap, night: !!base.night, rush: !!base.rush, rules0: [], events: [], boats: [], isNew: base.t || null, seed };
    (base.rules || []).forEach(k => spec.rules0.push(newRule(r, k, spec.rules0)));
    (base.ev || []).forEach(e => spec.events.push({ at: e[0], rule: newRule(r, e[1], rulesAt(spec, e[0])) }));
    const fresh = base.t && FRAUD(base.t) ? base.t : null;
    const plan = base.plan || planOf(r, base.boats, base.pool, fresh, base.rate, lvl <= 12);
    // a sign that comes in the middle: its first breaker docks right after it
    spec.events.forEach(e => { if (e.at < plan.length && base.t && RULE_TRICK[base.t] === e.rule.k) { plan[e.at] = base.t; if (e.at + 3 < plan.length) plan[e.at + 3] = base.t; } });
    for (let i = 0; i < plan.length; i++) {
      const rules = rulesAt(spec, i);
      let t = plan[i];
      if (t && RULE_TRICK[t] && !rules.some(x => x.k === RULE_TRICK[t])) t = rules.length ? 'rule:' + r.pick(rules).k : null;
      if (t && t.startsWith('rule:')) t = t.slice(5);
      spec.boats.push(boatFor(seed, i, rules, t, lvl));
    }
    return spec;
  }
  function poolOf(n) {
    const k = known(n), pool = [];
    k.forEach(t => { pool.push(t); if (RULE_TRICK[t]) pool.push(t); });       // signs come up more often
    return pool;
  }
  function levelSpec(n) {
    n = K.clamp(n | 0, 1, LEVELS);
    const L = LV[n - 1];
    const base = Object.assign({ n, pool: poolOf(n), rate: n === 1 ? 0.5 : Math.min(0.62, 0.45 + n * 0.007) }, L);
    if (n === 1) base.plan = [null, 'count', null, 'count'];
    if (L.t === 'night') base.night = 1;
    if (L.t === 'rush') base.rush = 1;
    return build('customs:' + n, base, n);
  }
  function dailySpec(key) {
    const r = K.rng('customs:daily:' + key), all = TRICKS.filter(FRAUD), pool = r.shuffle(all.slice()).slice(0, 8);
    const kinds = r.shuffle(['goods', 'flag', 'seal', 'weight', 'count', 'wanted']);
    if (!pool.some(t => RULE_TRICK[t])) pool.push('ruleGoods');
    return build('customs:daily:' + key, { n: 0, boats: 14, gap: 3, pool, rate: 0.5, rules: kinds.slice(0, 2), ev: [[6, kinds[2]]], night: r() < 0.2 }, 20);
  }
  // Endless: the tricks come one by one (a new one every third boat), a new sign every eighth, ever faster
  function endlessSpec(seed) {
    return { n: 0, endless: true, seed: 'customs:endless:' + seed, gap: 3.4, night: false, rules0: [], events: [], boats: [], isNew: null };
  }
  function endlessBoat(spec, i) {
    while (spec.events.length < Math.floor(i / 8)) {
      const at = (spec.events.length + 1) * 8, r = K.rng(spec.seed + ':ev' + at);
      spec.events.push({ at, rule: newRule(r, r.pick(['goods', 'flag', 'seal', 'weight', 'count', 'wanted']), rulesAt(spec, at)) });
    }
    const r = K.rng(spec.seed + ':t' + i), all = TRICKS.filter(FRAUD), pool = all.slice(0, Math.min(all.length, 2 + Math.floor(i / 3)));
    const rules = rulesAt(spec, i);
    let t = i && r() < 0.5 ? r.pick(pool) : null;
    if (t && RULE_TRICK[t]) t = rules.length ? r.pick(rules).k : 'count';
    const b = boatFor(spec.seed, i, rules, t, 20);
    spec.boats[i] = b;
    return b;
  }
  const gapOf = (spec, i) => spec.endless ? Math.max(1.6, 3.4 - i * 0.035) : spec.gap;
  const total = spec => spec.endless ? Infinity : spec.boats.length;
  function boatAt(spec, i) { return spec.boats[i] || (spec.endless ? endlessBoat(spec, i) : null); }
  // Coins for a perfect shift that is quick on every other boat: the three-star mark
  function gold(spec) {
    let base = 0; spec.boats.forEach((b, i) => { const f = judge(b, rulesAt(spec, i)); base += !f.length ? 1 : f.some(x => x.k === 'hidden') ? 3 : 2; });
    const n = spec.boats.length; return base + Math.ceil(n / 2) + 2 * Math.floor(n / 5);
  }

  // =========================================================================
  // The shift in time. step() moves the clock, decide() stamps the boat at the pier.
  // =========================================================================
  const TOOLS = {
    wide: 'Wide torch', dog: 'Harbor dog', scale: 'Scale', calm: 'Calm sea', heart: 'Spare heart', net: 'Gull net', lamp: 'Lamp'
  };
  const TOOL_DO = { wide: 'A bigger light', dog: 'Barks at stowaways and geese', scale: 'Spots a heavy hull', calm: 'Boats come slower', heart: 'One more heart', net: 'Gulls take no coins', lamp: 'Light at once, also at night' };
  function shift(spec, o) {
    o = o || {};
    const d = DIFF[o.diff == null ? 1 : o.diff];
    const S = { spec, d, tools: o.tools || {}, t: 0, i: 0, queue: [], pier: null, hearts: d.hearts, coins: 0, streak: 0, best: 0, right: 0, wrong: 0, lost: 0, caught: 0, done: 0, over: false, won: false, next: 0, log: [] };
    arrive(S); arrive(S); dock(S);
    S.next = gapOf(spec, S.i) * d.gap * (S.tools.calm ? 1.25 : 1);
    return S;
  }
  function arrive(S, ev) {
    if (S.i >= total(S.spec)) return;
    const b = boatAt(S.spec, S.i++);
    if (S.queue.length >= CAP) {                     // no room: the first in line gives up and sails away
      const gone = S.queue.shift(); S.lost++; S.hearts--; S.streak = 0;
      S.log.push({ i: gone.id, lost: 1 });
      if (ev) ev.push({ e: 'lost', b: gone });
      if (S.hearts <= 0) { S.over = true; if (ev) ev.push({ e: 'over' }); }
    }
    S.queue.push(b); if (ev) ev.push({ e: 'arrive', b });
  }
  function dock(S, ev) {
    if (S.pier || S.over) return;
    if (!S.queue.length && S.i < total(S.spec)) { arrive(S, ev); S.next = S.t + gapOf(S.spec, S.i) * S.d.gap * (S.tools.calm ? 1.25 : 1); }
    if (!S.queue.length) { if (!S.over && S.i >= total(S.spec)) { S.over = true; S.won = S.hearts > 0; if (ev) ev.push({ e: 'over' }); } return; }
    const b = S.queue.shift(), before = S.pier ? null : rulesKey(S);
    S.rules = rulesAt(S.spec, b.id);
    S.pier = { b, at: S.t };
    if (ev) { ev.push({ e: 'dock', b }); if (before !== null && before !== rulesKey(S) && b.id > 0) ev.push({ e: 'sign' }); }
  }
  const rulesKey = S => (S.rules || []).map(x => x.k + x.v).join(',');
  function step(S, dt) {
    const ev = [];
    if (S.over) return ev;
    S.t += dt;
    while (!S.over && S.t >= S.next && S.i < total(S.spec)) {
      arrive(S, ev);
      S.next += gapOf(S.spec, S.i) * S.d.gap * (S.tools.calm ? 1.25 : 1);
    }
    if (!S.pier) dock(S, ev);
    return ev;
  }
  // → { right, pass, faults, gain, quick, combo, hidden, ev }
  function decide(S, pass) {
    if (!S.pier || S.over) return null;
    const b = S.pier.b, faults = judge(b, S.rules), fraud = faults.length > 0, right = pass === !fraud, ev = [];
    const hidden = faults.some(f => f.k === 'hidden'), quick = right && S.t - S.pier.at <= S.d.quick;
    let gain = 0, combo = 0;
    if (right) {
      S.right++; S.streak++; S.best = Math.max(S.best, S.streak);
      gain = pass ? 1 : hidden ? 3 : 2; if (quick) gain++;
      if (S.streak % 5 === 0) { combo = 2; gain += 2; }
      if (!pass) S.caught++;
      S.coins += gain;
    } else {
      S.wrong++; S.streak = 0; S.hearts--;
      if (!S.tools.net && S.coins > 0) { S.coins--; gain = -1; }
      if (S.hearts <= 0) { S.over = true; ev.push({ e: 'over' }); }
    }
    S.done++;
    S.log.push({ i: b.id, pass: pass ? 1 : 0, right: right ? 1 : 0 });
    S.pier = null;
    if (!S.over) dock(S, ev);
    return { right, pass, faults, gain, quick, combo, hidden, b, ev };
  }
  function stars(S) {
    if (!S.won) return 0;
    if (S.wrong || S.lost) return 1;
    return S.spec.endless || S.coins < gold(S.spec) ? 2 : 3;
  }

  // =========================================================================
  // What is kept. { lv: { shift: stars }, coins: { shift: best coins }, best: endless best, d: { day: coins } }
  // Older keeping (a story of days): the stars of the days that are now shifts stay, so do the best and the dailies.
  // =========================================================================
  function clean(raw) {
    const o = { lv: {}, coins: {}, best: 0, d: {} };
    if (!raw || typeof raw !== 'object') return o;
    const num = v => (typeof v === 'number' && isFinite(v) ? v : 0);
    if (raw.lv && typeof raw.lv === 'object') Object.keys(raw.lv).forEach(k => { const n = +k, s = Math.round(num(raw.lv[k])); if (n >= 1 && n <= LEVELS && n === Math.floor(n) && s >= 1) o.lv[n] = Math.min(3, s); });
    else if (raw.done && typeof raw.done === 'object') Object.keys(raw.done).forEach(k => { const n = +k, v = raw.done[k], s = v && typeof v === 'object' ? Math.round(num(v.st)) : 0; if (n >= 1 && n <= LEVELS && n === Math.floor(n) && s >= 1) o.lv[n] = Math.min(3, s); });
    if (raw.coins && typeof raw.coins === 'object') Object.keys(raw.coins).forEach(k => { const n = +k, c = Math.floor(num(raw.coins[k])); if (n >= 1 && n <= LEVELS && n === Math.floor(n) && c > 0) o.coins[n] = Math.min(9999, c); });
    o.best = Math.max(0, Math.min(99999, Math.floor(num(raw.best))));
    if (raw.d && typeof raw.d === 'object') Object.keys(raw.d).forEach(k => { const c = Math.floor(num(raw.d[k])); if (/^\d{4}-\d\d-\d\d$/.test(k) && c >= 0) o.d[k] = Math.min(9999, c); });
    return o;
  }
  function merge(a, b) {
    a = clean(a); b = clean(b);
    const o = { lv: Object.assign({}, a.lv), coins: Object.assign({}, a.coins), best: Math.max(a.best, b.best), d: Object.assign({}, a.d) };
    Object.keys(b.lv).forEach(k => { o.lv[k] = Math.max(o.lv[k] || 0, b.lv[k]); });
    Object.keys(b.coins).forEach(k => { o.coins[k] = Math.max(o.coins[k] || 0, b.coins[k]); });
    Object.keys(b.d).forEach(k => { o.d[k] = Math.max(o.d[k] == null ? -1 : o.d[k], b.d[k]); });
    return o;
  }
  const unlocked = st => { let n = 1; while (n < LEVELS && st.lv[n]) n++; return n; };

  const Game = { FLAGS, SEALS, GOODS, MARKS, MAXN, CAP, TRICKS, LEVELS, DIFF, TOOLS, judge, visible, breaks, rulesAt, levelSpec, dailySpec, endlessSpec, boatAt, gold, shift, step, decide, stars, clean, merge, unlocked, HIDDEN, LIVING };
  if (NODE) { module.exports = Game; return; }
  window.__customsGame = Game;
  Cade.loadCSS('customs.css');

  // =========================================================================
  // The page
  // =========================================================================
  const TAU = Math.PI * 2;
  const FLAGC = [['#2f5d9e', '#f3efe4'], ['#c23a30', '#f2cf4a'], ['#2e8a5c', '#f4d84d'], ['#24262b', '#f0c21e'], ['#e0782c', '#1f8a8a'], ['#6a4fa0', '#f0ecf7']];
  const HULLS = ['#3c5a7d', '#8b3a32', '#2f6b57', '#6b5a3a', '#40404a', '#7a4f7a'];
  const INK = '#a3262b';
  const ease = k => 1 - Math.pow(1 - k, 3);

  function open() {
    let L = null, C = null, g = null, W = 0, H = 0, wide = false, box = {};
    const F = K.panel({
      id: ID, title: '🛃 Customs at Dawn', game: true, sound: true, size: [440, 760],
      html: '<div class="ck-stage cu-stage ck-hold"><canvas class="cu-cv" role="img" aria-label="A boat at the pier, its paper on the counter"></canvas></div>',
      head: [{ id: 'lv', icon: 'grid', title: 'Shifts', run: () => levels() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [{ label: 'Endless shift', icon: 'restart', run: () => start({ m: 'endless' }) }, { label: D.state.d[K.dayKey()] != null ? 'Daily shift · done' : 'Daily shift', icon: 'calendar', run: () => start({ m: 'daily' }) }],
      help: '<p>Swipe the paper right to pass the boat, left to stop it.</p><p>Stop it when boat and paper differ, or a sign forbids it.</p><p>Hold a finger on the hold: the torch shows what hides in the crates.</p><p>Behind the pier the queue grows. When it is full, a boat leaves.</p><p>Three mistakes and the shift is over.</p>',
      helpTitle: 'How to play',
      layout: (w, h) => size(w, h),
      pause: () => {}, resume: () => { last = 0; if (L) L.start(); },
      keys(k) {
        if (k === 'ArrowRight' || k === 'p') { stamp(true); return true; }
        if (k === 'ArrowLeft' || k === 's') { stamp(false); return true; }
        if (k === ' ' || k === 't') { kbTorch(); return true; }
        return false;
      },
      close: () => {}
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean, merge }), () => {});
    const P = K.prefs(ID, { diff: 1, m: 'lv', n: 0 });
    const cv = F.q('.cu-cv'), stage = F.q('.cu-stage');
    C = F.canvas(cv);
    const touch = K.coarse();

    // ---------------------------------------------------------------- state of the shift on screen
    let S = null, mode = null, last = 0, hitStop = 0, shake = 0, now = 0;
    let paper = null;            // { b, dx, dy, rot, in: 0..1, fly: null | { dir, t }, stampT }
    let flying = [];             // papers on their way out
    let boats = [];              // boats leaving: { b, kind: 'pass' | 'stop', t, rings, hold }
    let dockAnim = 1, queueX = [];
    let torch = null;            // { x, y } while held
    let reveal = {};             // crate index → 0..1 under the light
    let fx = [];                 // coins, puffs, geese, gulls, words
    let rings = null;            // { b, faults, t, wrongPass } after a mistake: the boat stays
    let signAnim = 0, bellT = -9, overT = 0, ended = false, picks = 0, tellT = 0, dogT = 0;
    let hudCoins = 0, hudPulse = 0, heartPulse = 0, drawMs = 0, maxDraw = 0;

    function start(o) {
      o = o || {};
      F.unsheet(); F.coach.done();
      const m = o.m || 'lv';
      let spec;
      if (m === 'endless') spec = endlessSpec(K.uid());
      else if (m === 'daily') spec = dailySpec(K.dayKey());
      else spec = levelSpec(o.n || unlocked(D.state));
      mode = { m, n: spec.n };
      P.set('m', m); if (m === 'lv') P.set('n', spec.n);
      S = shift(spec, { diff: P.diff, tools: {} });
      paper = null; flying = []; boats = []; fx = []; rings = null; torch = null; reveal = {}; ended = false; picks = 0;
      dockAnim = 0; signAnim = S.rules && S.rules.length ? 0 : 1; overT = 0; hudCoins = 0; queueX = [];
      cache = null;
      newPaper();
      firstCoach();
      F.say(m === 'endless' ? 'Endless shift' : m === 'daily' ? 'Daily shift' : 'Shift ' + spec.n);
      last = 0; L.start();
    }
    function newPaper() {
      if (!S.pier) { paper = null; return; }
      paper = { b: S.pier.b, dx: 0, dy: 0, in: 0, stampT: 0 };
      reveal = {}; tellT = 0; dogT = 0; dockAnim = 0;
      if (K.still()) { dockAnim = 1; paper.in = 1; }
      F.say(sayBoat(S.pier.b));
    }
    function sayBoat(b) { const p = b.paper; return 'Paper: ' + FLAG_NAME[p.flag] + ' flag, ' + SEAL_NAME[p.seal] + ' seal, ' + p.n + ' crates of ' + GOOD_NAME[p.goods] + ', weight ' + p.wt + '.'; }

    function firstCoach() {
      if (!S || !S.pier) return;
      const b = S.pier.b, f = judge(b, S.rules);
      if (mode.m === 'lv' && mode.n === 1 && !f.length) F.coach(touch ? 'Same as the paper? Swipe it right.' : 'Same as the paper? Drag it right.', 'pass');
      else if (mode.m === 'lv' && mode.n <= 2 && f.length) F.coach(touch ? 'Not the same? Swipe it left.' : 'Not the same? Drag it left.', 'stop');
      else if (b.hold.crates.some(c => c.x) || S.spec.night) F.coach(touch ? 'Hold a finger on the hold to look' : 'Hold the mouse on the hold to look', 'torch');
      else if (f.some(x => x.k === 'rule')) F.coach('A sign forbids it? Stop it.', 'sign');
    }

    // ---------------------------------------------------------------- deciding
    function stamp(pass, dir) {
      if (!S || S.over || !paper || paper.in < 0.6 || rings) return;
      const b = paper.b, before = S.rules;
      const r = decide(S, pass);
      if (!r) return;
      F.coach.done();
      // the stamp comes down on the paper, the paper flies off, the boat goes
      paper.stampT = now; paper.pass = pass; paper.right = r.right;
      if (!K.still()) flying.push(Object.assign(paper, { fly: { dir: dir || (pass ? 1 : -1), t: now } }));
      hitStop = 0.06; shake = K.still() ? 0 : r.right ? 2 : 7;
      F.play('thud', { loud: 1.2 });
      const P0 = paperBox();
      if (r.right) {
        const up = Math.min(12, S.streak - 1);
        F.play('coin', { up, after: 0.05 });
        if (r.combo) F.play('combo', { after: 0.12 });
        for (let k = 0; k < r.gain; k++) coin(P0.x + P0.w / 2 + (k - (r.gain - 1) / 2) * 14, P0.y + P0.h / 2, k * 0.05);
        word('+' + r.gain + (r.combo ? ' streak' : r.quick ? ' quick' : ''), P0.x + P0.w / 2, P0.y - 4, r.combo ? '#ffd34d' : '#fff3c4');
        if (!K.still()) boats.push({ b, kind: pass ? 'pass' : 'stop', t: now, faults: r.faults, rules: before });
        if (!pass && r.hidden) escape(r.faults.find(f => f.k === 'hidden'));
      } else {
        horn(); heartPulse = now;
        if (r.gain < 0) gull();
        F.buzz(30);
        rings = { b, faults: r.faults, t: now, pass, rules: before };
        if (pass) { const h = r.faults.find(f => f.k === 'hidden'); if (h) reveal[h.c] = 1; }
        F.say(pass ? 'That one was a smuggler.' : 'That one was fine.');
      }
      events(r.ev);
      if (!rings) newPaper();
      if (S.over) finish();
    }
    function events(ev) {
      (ev || []).forEach(e => {
        if (e.e === 'lost') { horn(0.7); fx.push({ k: 'leave', b: e.b, t: now }); heartPulse = now; F.coach('Hurry: when the queue is full, boats leave.', 'queue'); }
        if (e.e === 'sign') { signAnim = 0; bellT = now; bell(); F.coach('A new sign. It counts from now.', 'newsign'); }
        if (e.e === 'over') finish();
      });
    }
    function finish() {
      if (ended) return; ended = true; overT = now;
      F.later(results, S.won ? 650 : 900);
    }
    function results() {
      if (!S) return;
      const m = mode.m, st = D.state;
      if (m === 'endless') {
        const nb = S.coins > st.best; if (nb) { st.best = S.coins; D.save(); }
        F.play('lose');
        F.result({ title: 'Endless shift over', rows: [['Coins', String(S.coins), nb], ['Boats', String(S.done)]], buttons: [{ label: 'Shifts', run: () => F.later(levels, 30) }, { label: 'Again', go: true, icon: 'restart', run: () => start({ m: 'endless' }) }] });
        return;
      }
      if (m === 'daily') {
        const k = K.dayKey(), had = st.d[k];
        if (S.won && (had == null || S.coins > had)) { st.d[k] = S.coins; D.save(); }
        K.daily(ID, S.won ? String(S.coins) : '0', S.won ? undefined : { failed: true });
        F.play(S.won ? 'win' : 'lose');
        F.result({ title: S.won ? 'Daily shift done' : 'Daily shift lost', stars: S.won ? stars(S) : null, rows: [['Coins', String(S.coins), S.won && had != null && S.coins > had], ['Caught', String(S.caught)]], buttons: [{ label: 'Shifts', run: () => F.later(levels, 30) }, { label: 'Again', go: !S.won, icon: 'restart', run: () => start({ m: 'daily' }) }].concat(S.won ? [{ label: 'Next', go: true, run: () => start({ m: 'lv' }) }] : []) });
        return;
      }
      const n = mode.n;
      if (!S.won) {
        F.play('lose');
        F.result({ title: 'Shift lost', rows: [['Caught', String(S.caught)], ['Coins', String(S.coins)]], buttons: [{ label: 'Shifts', run: () => F.later(levels, 30) }, { label: 'Again', go: true, icon: 'restart', run: () => start({ m: 'lv', n }) }], closed: how => { if (how !== 'button' && !S.pier && ended) start({ m: 'lv', n }); } });
        return;
      }
      const s = stars(S), nb = S.coins > (st.coins[n] || 0);
      st.lv[n] = Math.max(st.lv[n] || 0, s); if (nb) st.coins[n] = S.coins; D.save();
      F.play('win');
      const more = n < LEVELS;
      F.result({
        title: 'Shift ' + n + ' done', stars: s, party: s === 3,
        rows: [['Coins', String(S.coins), nb], [s === 3 ? 'Best' : '★★★ at', String(s === 3 ? st.coins[n] : gold(S.spec))]],
        buttons: [{ label: 'Again', icon: 'restart', run: () => start({ m: 'lv', n }) }, more ? { label: 'Next', go: true, run: () => start({ m: 'lv', n: n + 1 }) } : { label: 'Endless', go: true, run: () => start({ m: 'endless' }) }]
      });
    }

    // ---------------------------------------------------------------- endless: a tool every ten boats
    function toolPick() {
      const have = S.tools, left = Object.keys(TOOLS).filter(k => !have[k]);
      if (left.length < 1) return;
      const r = K.rng(S.spec.seed + ':tool' + picks), two = r.shuffle(left.slice()).slice(0, 2);
      const node = K.el('div', { class: 'cu-tools' }, two.map(k => K.el('button', { class: 'cu-tool', type: 'button', 'data-tool': k, onclick: () => { have[k] = 1; if (k === 'heart') S.hearts++; F.unsheet(); F.play('star'); } }, [toolPic(k), K.el('b', {}, TOOLS[k]), K.el('small', {}, TOOL_DO[k])])));
      F.sheet({ title: 'Pick a tool', node, mid: true, stay: true });
    }
    function toolPic(k) {
      const c = document.createElement('canvas'), s = 64, d = window.devicePixelRatio || 1; c.width = c.height = s * d; c.style.width = c.style.height = s + 'px';
      const x = c.getContext('2d'); x.scale(d, d); drawTool(x, k, s / 2, s / 2, s * 0.8); return c;
    }

    // ---------------------------------------------------------------- the clock
    function tick(dt) {
      now += dt;
      if (hitStop > 0) { hitStop -= dt; draw(); return; }
      if (S && !S.over && !rings) {
        const ev = step(S, dt);
        if (ev.length) { events(ev); if (ev.some(e => e.e === 'dock') && (!paper || paper.b !== (S.pier && S.pier.b))) { newPaper(); firstCoach(); } }
        if (S.spec.endless && !S.over && S.done && S.done % 10 === 0 && picks < S.done / 10 && Object.keys(TOOLS).some(k => !S.tools[k])) { F.later(toolPick, 350); picks = S.done / 10; }
      }
      if (rings && now - rings.t > 1.1) { const b = rings.b; boats.push({ b, kind: rings.pass ? 'pass' : 'stop', t: now, faults: [], rules: rings.rules }); rings = null; if (S.pier) { S.pier.at = S.t; newPaper(); firstCoach(); } }
      if (paper) paper.in = Math.min(1, paper.in + dt / 0.22);
      dockAnim = Math.min(1, dockAnim + dt / 0.38);
      signAnim = Math.min(1, signAnim + dt / 0.5);
      // light under the torch
      if (torch && paper) { const bx = boatBox(paper.b, 1); crateRects(paper.b, bx).forEach((r, i) => { const cx = r.x + r.w / 2, cy = r.y + r.h / 2, d = Math.hypot(cx - torch.x, cy - torch.y); if (d < torchR() + r.w * 0.3) reveal[i] = Math.min(1, (reveal[i] || 0) + dt / (S.tools.lamp ? 0.05 : 0.35)); }); }
      // the tells: a goose crate hops and honks, eyes blink in a crate
      if (paper && dockAnim >= 1) {
        tellT += dt;
        const b = paper.b, gi = b.hold.crates.findIndex(c => c.x === 'goose');
        if (gi >= 0 && tellT > 1.4) { tellT = -0.6 - ((b.id * 7) % 10) / 10; honk(); }
        if (S.tools.dog && b.hold.crates.some(c => LIVING[c.x]) && dogT >= 0) { dogT += dt; if (dogT > 0.7) { dogT = -1; bark(); } }
      }
      boats = boats.filter(x => now - x.t < 0.45);
      flying = flying.filter(x => now - x.fly.t < 0.45);
      fx = fx.filter(f => now - f.t < (f.life || 1));
      if (shake > 0) shake = Math.max(0, shake - dt * 30);
      const t0 = performance.now(); draw(); drawMs = performance.now() - t0; maxDraw = Math.max(maxDraw, drawMs);
      if (S && S.over && ended && now - overT > 2.5 && !fx.length) L.stop();      // the shift is over and all has landed: rest
    }
    L = F.loop(tick, false);

    // ---------------------------------------------------------------- layout
    let cache = null;
    function size(w, h) {
      W = Math.max(200, Math.floor(stage.clientWidth || w)); H = Math.max(200, Math.floor(stage.clientHeight || h));
      g = C.size(W, H).g; wide = W > H * 1.12; cache = null;
      if (wide) { box.scene = { x: 0, y: 0, w: Math.round(W * 0.57), h: H }; box.desk = { x: box.scene.w, y: 0, w: W - box.scene.w, h: H }; }
      else { const sh = Math.round(H * 0.53); box.scene = { x: 0, y: 0, w: W, h: sh }; box.desk = { x: 0, y: sh, w: W, h: H - sh }; }
      if (!S) start({ m: P.m === 'endless' || P.m === 'daily' ? 'lv' : 'lv', n: P.n && P.n <= unlocked(D.state) ? P.n : unlocked(D.state) });
      draw();
    }
    // the paper on the counter, without its movement
    function paperBox() {
      const d = box.desk, padW = Math.min(64, d.w * 0.16), bottom = wide ? 50 : 56;
      let pw = Math.min(d.w - padW * 2 - 24, 330), ph = pw * 1.02;
      const room = d.h - 16 - bottom; if (ph > room) { ph = room; pw = Math.min(pw, ph / 0.86); }
      return { x: d.x + (d.w - pw) / 2, y: d.y + 10 + (room - ph) / 2 + 4, w: pw, h: ph };
    }
    function padBoxes() {
      const p = paperBox(), d = box.desk, r = Math.min(30, (p.x - d.x) / 2 - 4);
      return [{ pass: false, x: (d.x + p.x) / 2, y: p.y + p.h / 2, r }, { pass: true, x: (p.x + p.w + d.x + d.w) / 2, y: p.y + p.h / 2, r }];
    }
    // the boat at the pier: k from 0 (on the horizon) to 1 (docked)
    function boatBox(b, k) {
      const s = box.scene, signs = S && S.rules && S.rules.length ? 56 : 0, bw = Math.min((s.w - signs) * 0.92, (s.h - 44) / 0.93, 440), hh = bw * 0.4, dd = hh * 0.13, wy = s.y + s.h - 4 * dd - 6;
      const cx = s.x + (s.w - signs) / 2;
      const deck = wy - hh + b.hold.wt * dd;
      return { x: cx - bw / 2, w: bw, hh, dd, wy, deck };
    }
    function holdRect(bx) { return { x: bx.x + bx.w * 0.1, y: bx.deck + bx.hh * 0.07, w: bx.w * 0.74, h: bx.hh * 0.86 }; }
    function crateRects(b, bx) {
      const hr = holdRect(bx), n = b.hold.crates.length, per = 4, rows = n > per ? 2 : 1;
      const c = Math.min((hr.w - 10) / per - 4, (hr.h - 6) / 2 - 3), out = [];
      for (let i = 0; i < n; i++) {
        const row = i < per ? 0 : 1, inRow = row === 0 ? Math.min(n, per) : n - per, col = row === 0 ? i : i - per;
        const rw = inRow * (c + 4) - 4, x0 = hr.x + (hr.w - rw) / 2;
        out.push({ x: x0 + col * (c + 4), y: hr.y + hr.h - 3 - (row + 1) * c - row * 3, w: c, h: c });
      }
      return out;
    }
    const torchR = () => { const bx = paper ? boatBox(paper.b, 1) : { w: 300 }; return bx.w * (S && S.tools.wide ? 0.2 : 0.13); };

    // ---------------------------------------------------------------- touch: the paper swipes, the boat takes the torch
    let drag = null;
    K.drag(stage, {
      down(p) {
        K.audio && F.soundOn && K.audio();
        const x = p.x, y = p.y;
        const pb = paperBox();
        if (paper && !rings && x >= pb.x - 10 && x <= pb.x + pb.w + 10 && y >= pb.y - 10 && y <= pb.y + pb.h + 10) { drag = { k: 'paper', x0: x, y0: y }; F.play('card'); return; }
        const pad = padBoxes().find(q => Math.hypot(q.x - x, q.y - y) < Math.max(q.r + 10, 30));
        if (pad) { drag = { k: 'pad', pad }; return; }
        if (rings) { drag = { k: 'skip' }; return; }
        if (S && S.over && ended && now - overT > 1) { results(); return false; }
        if (x < box.scene.x + box.scene.w && y < box.scene.y + box.scene.h && paper) { drag = { k: 'torch' }; torch = { x, y: y - (touch ? 34 : 0) }; F.play('tick'); return; }
        drag = null;
      },
      move(p) {
        if (!drag) return;
        const x = p.x, y = p.y;
        if (drag.k === 'paper' && paper) { paper.dx = x - drag.x0; paper.dy = (y - drag.y0) * 0.25; }
        if (drag.k === 'torch') torch = { x, y: y - (touch ? 34 : 0) };
      },
      up(p) {
        const d = drag; drag = null; torch = null;
        if (!d) return;
        if (d.k === 'skip' && rings) { rings.t = now - 2; return; }
        if (d.k === 'pad') { stamp(d.pad.pass); return; }
        if (d.k === 'paper' && paper) {
          const pb = paperBox(), v = p.vx || 0;
          if (paper.dx > pb.w * 0.26 || (v > 500 && paper.dx > 16)) stamp(true, 1);
          else if (paper.dx < -pb.w * 0.26 || (v < -500 && paper.dx < -16)) stamp(false, -1);
          else { if (!p.moved) word(touch ? 'Swipe' : 'Drag it, or ← →', pb.x + pb.w / 2, pb.y + 26, '#ffffff'); paper.dx = 0; paper.dy = 0; }
        }
      },
      cancel() { drag = null; torch = null; if (paper) { paper.dx = 0; paper.dy = 0; } }
    });
    let kbT = 0;
    function kbTorch() {           // the keyboard: sweep the torch once over the hold
      if (!paper) return; const bx = boatBox(paper.b, 1), hr = holdRect(bx), t0 = now; kbT++; const me = kbT;
      const go = () => { if (me !== kbT || !paper) { torch = null; return; } const k = (now - t0) / 1.2; if (k >= 1) { torch = null; return; } torch = { x: hr.x + hr.w * k, y: hr.y + hr.h * (0.35 + 0.3 * Math.sin(k * 9)) }; F.later(go, 16); };
      go();
    }

    // ---------------------------------------------------------------- sounds of the harbor (made here, only with sound on)
    function tone(list) {
      if (!F.soundOn) return; const a = K.audio(); if (!a) return;
      const t0 = a.currentTime + 0.01;
      list.forEach(v => { try { const o = a.createOscillator(), gn = a.createGain(); o.type = v[0]; o.frequency.setValueAtTime(v[1], t0 + v[3]); o.frequency.linearRampToValueAtTime(v[2], t0 + v[3] + v[4]); gn.gain.setValueAtTime(0.0001, t0 + v[3]); gn.gain.exponentialRampToValueAtTime(v[5], t0 + v[3] + 0.02); gn.gain.setValueAtTime(v[5], t0 + v[3] + v[4] * 0.7); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + v[3] + v[4]); o.connect(gn); gn.connect(a.destination); o.start(t0 + v[3]); o.stop(t0 + v[3] + v[4] + 0.03); } catch (e) {} });
    }
    const horn = (k) => tone([['sawtooth', 110 * (k || 1), 104 * (k || 1), 0, 0.5, 0.05], ['sawtooth', 138 * (k || 1), 131 * (k || 1), 0, 0.5, 0.035]]);
    const honk = () => tone([['square', 520, 380, 0, 0.12, 0.03], ['square', 560, 400, 0.16, 0.12, 0.03]]);
    const bark = () => tone([['square', 300, 180, 0, 0.09, 0.05], ['square', 320, 190, 0.14, 0.09, 0.05]]);
    const bell = () => F.play('ring');
    const squawk = () => tone([['triangle', 1600, 1100, 0, 0.18, 0.04], ['triangle', 1500, 1000, 0.22, 0.16, 0.035]]);

    // ---------------------------------------------------------------- things that fly
    function hudPos(which) { const s = box.scene; return which === 'coins' ? { x: s.x + s.w / 2, y: s.y + 20 } : { x: s.x + 18, y: s.y + 20 }; }
    function coin(x, y, after) { if (K.still()) { hudPulse = now; return; } fx.push({ k: 'coin', x, y, t: now + (after || 0), life: 0.6 + (after || 0) }); }
    function word(text, x, y, col) { if (!text) return; fx.push({ k: 'word', text, x, y, col, t: now, life: 0.9 }); }
    function gull() { fx.push({ k: 'gull', t: now, life: 1.6 }); squawk(); }
    function escape(f) {
      if (!f || !paper) return; const bx = boatBox(paper.b, 1), r = crateRects(paper.b, bx)[f.c]; if (!r) return;
      fx.push({ k: 'escape', x: f.x, cx: r.x + r.w / 2, cy: r.y, t: now, life: 1.2 });
      if (f.x === 'goose') honk();
    }

    // ---------------------------------------------------------------- drawing
    function bg() {
      if (cache && cache.night === !!(S && S.spec.night) && cache.w === W && cache.h === H) return cache.c;
      const c = document.createElement('canvas'), d = Math.min(2, window.devicePixelRatio || 1); c.width = W * d; c.height = H * d;
      const x = c.getContext('2d'); x.scale(d, d);
      const s = box.scene, night = S && S.spec.night, hz = s.y + s.h * 0.34;
      let gr = x.createLinearGradient(0, s.y, 0, hz);
      if (night) { gr.addColorStop(0, '#141b3a'); gr.addColorStop(1, '#3b3d6b'); } else { gr.addColorStop(0, '#8fc4e8'); gr.addColorStop(1, '#f3dcb8'); }
      x.fillStyle = gr; x.fillRect(s.x, s.y, s.w, hz - s.y);
      // far shore
      x.fillStyle = night ? '#262a4e' : '#9db4a8'; x.beginPath(); x.moveTo(s.x, hz); for (let i = 0; i <= 12; i++) x.lineTo(s.x + s.w * i / 12, hz - 6 - 7 * Math.abs(Math.sin(i * 1.7))); x.lineTo(s.x + s.w, hz); x.fill();
      gr = x.createLinearGradient(0, hz, 0, s.y + s.h);
      if (night) { gr.addColorStop(0, '#22305a'); gr.addColorStop(1, '#0e1630'); } else { gr.addColorStop(0, '#5e9cc0'); gr.addColorStop(1, '#2c5f86'); }
      x.fillStyle = gr; x.fillRect(s.x, hz, s.w, s.y + s.h - hz);
      if (night) { x.fillStyle = '#f4efd2'; x.beginPath(); x.arc(s.x + s.w * 0.78, s.y + s.h * 0.14, 12, 0, TAU); x.fill(); x.fillStyle = '#141b3a'; x.beginPath(); x.arc(s.x + s.w * 0.78 + 5, s.y + s.h * 0.14 - 3, 11, 0, TAU); x.fill(); }
      // the post for the signs
      // the counter
      const d0 = box.desk; gr = x.createLinearGradient(0, d0.y, 0, d0.y + d0.h); gr.addColorStop(0, '#8a5a36'); gr.addColorStop(1, '#5e3b22');
      x.fillStyle = gr; x.fillRect(d0.x, d0.y, d0.w, d0.h);
      x.strokeStyle = 'rgba(0,0,0,.12)'; x.lineWidth = 1; for (let i = 1; i < 9; i++) { const yy = d0.y + d0.h * i / 9; x.beginPath(); x.moveTo(d0.x, yy + Math.sin(i) * 2); x.bezierCurveTo(d0.x + d0.w * 0.3, yy - 3, d0.x + d0.w * 0.7, yy + 3, d0.x + d0.w, yy); x.stroke(); }
      x.fillStyle = 'rgba(0,0,0,.25)'; if (wide) x.fillRect(d0.x, d0.y, 3, d0.h); else x.fillRect(d0.x, d0.y, d0.w, 4);
      cache = { c, w: W, h: H, night: !!night };
      return c;
    }
    function draw() {
      if (!g || !S) return;
      g.save(); g.clearRect(0, 0, W, H);
      if (shake > 0 && !K.still()) g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      g.drawImage(bg(), 0, 0, W, H);
      const s = box.scene;
      g.save(); g.beginPath(); g.rect(s.x, s.y, s.w, s.h); g.clip();
      waves(s);
      queue(s);
      boats.forEach(x => { const k = Math.min(1, (now - x.t) / 0.42), e = k * k * (3 - 2 * k); const off = x.kind === 'pass' ? { dx: e * s.w * 1.05, dy: -e * 6, alpha: 1 } : { dx: -e * s.w * 0.3, dy: e * s.h * 0.12, alpha: 1 - k }; drawBoat(x.b, 1 - (x.kind === 'pass' ? 0 : e * 0.2), off, x.rules, x.faults, 0); });
      if (rings) drawBoat(rings.b, 1, { dx: 0, dy: 0 }, rings.rules, rings.faults, now - rings.t);
      else if (paper) { const k = ease(dockAnim), sx = queueSlot(0), bb = boatBox(paper.b, 1); drawBoat(paper.b, 0.3 + 0.7 * k, { dx: (1 - k) * (sx.x - bb.x - bb.w / 2), dy: (1 - k) * (sx.y - bb.wy), arriving: k < 1 }, S.rules, null, 0); }
      signs(s);
      fx.forEach(f => { if (f.k === 'leave') drawLeaving(f); if (f.k === 'escape') drawEscape(f); });
      g.restore();
      desk();
      hud();
      fx.forEach(f => { if (f.k === 'coin') drawCoin(f); if (f.k === 'word') drawWord(f); if (f.k === 'gull') drawGull(f); });
      g.restore();
    }
    function waves(s) {
      const hz = s.y + s.h * 0.34, t = K.still() ? 0 : now;
      g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) { const y = hz + 10 + i * (s.h - (hz - s.y)) / 6, ph = t * (0.6 + i * 0.15) + i; g.beginPath(); for (let x = 0; x <= s.w; x += 12) { const yy = y + Math.sin(x / 22 + ph) * 1.6; if (x) g.lineTo(s.x + x, yy); else g.moveTo(s.x + x, yy); } g.stroke(); }
    }
    function queueSlot(i) { const s = box.scene, hz = s.y + s.h * 0.34; return { x: s.x + 26 + i * Math.min(40, (s.w - 80) / 5), y: hz + 6 }; }
    function queue(s) {
      const q = S.queue, full = q.length >= CAP, t = K.still() ? 0 : now;
      for (let i = q.length - 1; i >= 0; i--) {
        queueX[i] = queueX[i] == null ? queueSlot(i).x + 40 : queueX[i] + (queueSlot(i).x - queueX[i]) * 0.15;
        const p = queueSlot(i), x = queueX[i], bob = Math.sin(t * 2 + i) * 1.2, jig = full ? Math.sin(t * 22 + i) * 1.2 : 0;
        smallBoat(q[i], x + jig, p.y + bob, 0.32);
        if (full && Math.sin(t * 3 + i * 1.3) > 0.85) { g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(x + 14, p.y - 30 - (t * 20 % 8), 4, 0, TAU); g.arc(x + 19, p.y - 35 - (t * 20 % 8), 3, 0, TAU); g.fill(); }
      }
      queueX.length = q.length;
      // the queue's room: one mark a place, filled ones show how close the boats are to leaving
      const y = queueSlot(0).y + 18, w = 7;
      for (let i = 0; i < CAP; i++) { const x = queueSlot(i).x - 3; g.fillStyle = i < q.length ? (q.length >= CAP ? '#ff6b5e' : '#ffe6a8') : 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(x, y, i < q.length ? 3.5 : 2.5, 0, TAU); g.fill(); }
      void w;
    }
    function smallBoat(b, x, y, k) {
      const w = 90 * k * 1.3, h = w * 0.3;
      g.fillStyle = HULLS[b.hull]; g.beginPath(); g.moveTo(x - w / 2, y - h); g.lineTo(x + w / 2, y - h); g.lineTo(x + w * 0.38, y); g.lineTo(x - w * 0.42, y); g.closePath(); g.fill();
      g.strokeStyle = '#3a2a1a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x, y - h - w * 0.62); g.stroke();
      flagPic(b.flag, x + 1, y - h - w * 0.62, w * 0.3, w * 0.2);
    }

    // ---- the big boat
    function drawBoat(b, k, off, rules, faults, ft) {
      const bx0 = boatBox(b, 1), cx0 = bx0.x + bx0.w / 2;
      const t = K.still() ? 0 : now, bob = Math.sin(t * 1.6 + b.id) * 1.5;
      g.save(); if (off.alpha != null) g.globalAlpha = Math.max(0, off.alpha);
      g.translate(cx0 + (off.dx || 0), bx0.wy + (off.dy || 0) + bob);
      g.scale(k, k);
      g.translate(-cx0, -bx0.wy);
      const bx = bx0, hr = holdRect(bx), x0 = bx.x, x1 = bx.x + bx.w, top = bx.deck, bot = bx.deck + bx.hh;
      const night = S.spec.night && !S.tools.lamp;
      // mast, sail, flag
      const mx = x0 + bx.w * 0.5, mtop = top - bx.w * 0.42;
      g.strokeStyle = '#4a3220'; g.lineWidth = 4; g.beginPath(); g.moveTo(mx, top); g.lineTo(mx, mtop); g.stroke();
      g.lineWidth = 3; g.beginPath(); g.moveTo(mx - bx.w * 0.2, top - bx.w * 0.1); g.lineTo(mx + bx.w * 0.06, top - bx.w * 0.1); g.stroke();
      // the furled sail with its mark
      g.fillStyle = '#efe6d2'; g.beginPath(); g.moveTo(mx - 3, mtop + 14); g.lineTo(mx - 3, top - bx.w * 0.12); g.lineTo(mx - bx.w * 0.2, top - bx.w * 0.12); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; g.stroke();
      markPic(b.mark, mx - bx.w * 0.075, top - bx.w * 0.2, bx.w * 0.05, '#3a3a46');
      const fw = bx.w * 0.17, fh = fw * 0.66;
      g.strokeStyle = '#4a3220'; g.lineWidth = 2;
      flagPic(b.flag, mx + 2, mtop, fw, fh, t);
      // stern pole with a small flag
      const sx = x0 + bx.w * 0.04;
      g.strokeStyle = '#4a3220'; g.lineWidth = 2; g.beginPath(); g.moveTo(sx, top + 2); g.lineTo(sx - 6, top - bx.w * 0.15); g.stroke();
      flagPic(b.stern, sx - 6 - fw * 0.55, top - bx.w * 0.15, fw * 0.55, fh * 0.55, t, true);
      // cabin
      g.fillStyle = '#e8dcc2'; g.fillRect(x0 + bx.w * 0.06, top - bx.hh * 0.32, bx.w * 0.12, bx.hh * 0.32); g.fillStyle = '#7a5a3a'; g.fillRect(x0 + bx.w * 0.05, top - bx.hh * 0.36, bx.w * 0.14, bx.hh * 0.06);
      g.fillStyle = night ? '#ffd86a' : '#5a7da0'; g.fillRect(x0 + bx.w * 0.09, top - bx.hh * 0.24, bx.w * 0.05, bx.hh * 0.12);
      // hull
      g.fillStyle = HULLS[b.hull]; g.beginPath(); g.moveTo(x0, top); g.lineTo(x1 + bx.w * 0.02, top - 6); g.quadraticCurveTo(x1 - bx.w * 0.02, bot - bx.hh * 0.2, x1 - bx.w * 0.12, bot); g.lineTo(x0 + bx.w * 0.08, bot); g.quadraticCurveTo(x0 + 2, bot - bx.hh * 0.3, x0, top); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x0, top, bx.w, 4);
      // the waterline marks at the bow: the water touches the mark of the weight
      const wx = x1 - bx.w * 0.085;
      // the water over the hull's lower part
      g.fillStyle = S.spec.night ? 'rgba(14,22,48,.6)' : 'rgba(44,95,134,.62)';
      g.beginPath(); g.moveTo(x0 - 6, bx.wy); for (let xx = 0; xx <= bx.w + 14; xx += 8) g.lineTo(x0 - 6 + xx, bx.wy + Math.sin(xx / 16 + t * 2) * 1.4); g.lineTo(x1 + 8, bot + 6); g.lineTo(x0 - 6, bot + 6); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5; g.beginPath(); for (let xx = 0; xx <= bx.w + 14; xx += 8) { const yy = bx.wy + Math.sin(xx / 16 + t * 2) * 1.4; if (xx) g.lineTo(x0 - 6 + xx, yy); else g.moveTo(x0 - 6, yy); } g.stroke();
      g.font = '800 ' + Math.max(13, Math.round(bx.dd * 0.8)) + 'px ' + K.colors().font; g.textAlign = 'right'; g.textBaseline = 'middle';
      for (let m = 1; m <= 4; m++) { const y = top + bx.hh - m * bx.dd, at = m === b.hold.wt; g.fillStyle = at ? '#fff' : 'rgba(244,236,216,.75)'; g.fillRect(wx - 8, y - 1.2, at ? 16 : 11, 2.5); g.fillText(String(m), wx - 11, y); }
      // the hold, cut open
      g.fillStyle = night ? '#121212' : '#3a2a1c'; K.rr(g, hr.x, hr.y, hr.w, hr.h, 6); g.fill();
      g.strokeStyle = '#2a1c10'; g.lineWidth = 3; g.stroke();
      const rects = crateRects(b, bx);
      const gooseHop = gi => { if (K.still()) return 0; const ph = (now * 1.0 + gi) % 2; return ph < 0.25 ? -Math.sin(ph / 0.25 * Math.PI) * 5 : 0; };
      b.hold.crates.forEach((c, i) => { const r = rects[i]; const hop = c.x === 'goose' && !rings ? gooseHop(b.id) : 0; crate(c, r.x, r.y + hop, r.w, night && !(reveal[i] > 0.5 && paper && paper.b === b), b === (paper && paper.b) ? (reveal[i] || 0) : (rings && rings.b === b && reveal[i] ? 1 : 0)); });
      // the torch
      if (torch && paper && paper.b === b && !off.arriving) {
        g.save(); g.beginPath(); K.rr(g, hr.x, hr.y, hr.w, hr.h, 6); g.clip();
        g.fillStyle = 'rgba(0,0,0,' + (night ? 0.75 : 0.45) + ')'; g.beginPath(); g.rect(hr.x, hr.y, hr.w, hr.h); g.arc(torch.x, torch.y, torchR(), 0, TAU, true); g.fill();
        const rg = g.createRadialGradient(torch.x, torch.y, 0, torch.x, torch.y, torchR()); rg.addColorStop(0, 'rgba(255,248,200,.28)'); rg.addColorStop(1, 'rgba(255,248,200,0)'); g.fillStyle = rg; g.beginPath(); g.arc(torch.x, torch.y, torchR(), 0, TAU); g.fill();
        g.restore();
        g.strokeStyle = 'rgba(255,244,190,.8)'; g.lineWidth = 2; g.beginPath(); g.arc(torch.x, torch.y, torchR(), 0, TAU); g.stroke();
      }
      // the dog's nose knows
      if (S.tools.dog && paper && paper.b === b && dogT < 0) { const i = b.hold.crates.findIndex(c => LIVING[c.x]); if (i >= 0) { const r = rects[i]; g.fillStyle = '#ffd34d'; g.font = '800 18px ' + K.colors().font; g.textAlign = 'center'; g.fillText('!', r.x + r.w / 2, r.y - 8); } }
      // the scale reads the hull
      if (S.tools.scale && paper && paper.b === b && b.hold.wt !== b.paper.wt) { g.strokeStyle = '#ff6b5e'; g.lineWidth = 3; g.beginPath(); g.arc(wx - 4, bx.wy, 12, 0, TAU); g.stroke(); }
      // after a mistake: what gave it away
      if (faults && faults.length) ringFaults(b, bx, faults, rules, ft);
      g.restore();
    }
    function ringFaults(b, bx, faults, rules, ft) {
      const on = K.still() ? 1 : 0.5 + 0.5 * Math.abs(Math.sin(ft * 7));
      g.strokeStyle = 'rgba(255,90,80,' + on + ')'; g.lineWidth = 3.5;
      const ring = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); };
      const hr = holdRect(bx), rects = crateRects(b, bx), mx = bx.x + bx.w * 0.5, mtop = bx.deck - bx.w * 0.42, fw = bx.w * 0.17;
      faults.forEach(f => {
        if (f.k === 'flag' || (f.k === 'rule' && f.rk === 'flag')) ring(mx + 2 + fw / 2, mtop + fw * 0.33, fw * 0.7);
        if (f.k === 'stern') ring(bx.x + bx.w * 0.04 - 6 - fw * 0.27, bx.deck - bx.w * 0.15 + fw * 0.18, fw * 0.45);
        if (f.k === 'count' || (f.k === 'rule' && f.rk === 'count')) { g.save(); g.fillStyle = '#ff5a50'; const bw = 34; K.rr(g, hr.x + hr.w - bw + 6, hr.y - 14, bw, 26, 13); g.fill(); g.fillStyle = '#fff'; g.font = '800 17px ' + K.colors().font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(b.hold.crates.length), hr.x + hr.w - bw / 2 + 6, hr.y - 1); g.restore(); }
        if ((f.k === 'seal' || f.k === 'goods' || f.k === 'hidden') && rects[f.c]) { const r = rects[f.c]; ring(r.x + r.w / 2, r.y + r.h / 2, r.w * 0.72); }
        if (f.k === 'rule' && (f.rk === 'goods' || f.rk === 'seal')) { const r = rects[0]; if (r) ring(r.x + r.w / 2, r.y + r.h / 2, r.w * 0.72); }
        if (f.k === 'weight' || (f.k === 'rule' && f.rk === 'weight')) ring(bx.x + bx.w - bx.w * 0.085 - 6, bx.wy, 14);
        if (f.k === 'rule' && f.rk === 'wanted') ring(mx - bx.w * 0.075, bx.deck - bx.w * 0.2, bx.w * 0.07);
      });
    }
    function crate(c, x, y, s, dark, lit) {
      if (dark) { g.fillStyle = '#1e1a16'; K.rr(g, x, y, s, s, 3); g.fill(); g.strokeStyle = '#2c2620'; g.lineWidth = 1; g.stroke(); return; }
      g.fillStyle = '#c99a5b'; K.rr(g, x, y, s, s, 3); g.fill();
      g.strokeStyle = '#8a6332'; g.lineWidth = Math.max(1.5, s * 0.06); g.strokeRect(x + s * 0.06, y + s * 0.06, s * 0.88, s * 0.88);
      g.beginPath(); g.moveTo(x + s * 0.1, y + s * 0.1); g.lineTo(x + s * 0.9, y + s * 0.9); g.stroke();
      g.fillStyle = 'rgba(255,245,225,.82)'; g.beginPath(); g.arc(x + s * 0.5, y + s * 0.5, s * 0.3, 0, TAU); g.fill();
      goodPic(c.g, x + s * 0.5, y + s * 0.5, s * 0.46);
      sealPic(c.s, x + s * 0.8, y + s * 0.2, s * 0.17, INK, 2);
      // the tells
      if (c.x === 'stow' && !K.still() && (now % 2.6) < 0.45) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x + s * 0.4, y + s * 0.83, s * 0.045, 0, TAU); g.arc(x + s * 0.56, y + s * 0.83, s * 0.045, 0, TAU); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(x + s * 0.41, y + s * 0.835, s * 0.02, 0, TAU); g.arc(x + s * 0.57, y + s * 0.835, s * 0.02, 0, TAU); g.fill(); }
      if (lit > 0) {                     // the torch looks through the boards
        g.save(); g.globalAlpha = lit;
        g.fillStyle = 'rgba(20,28,40,.86)'; K.rr(g, x, y, s, s, 3); g.fill();
        g.strokeStyle = '#9fe3ff'; g.lineWidth = 1.5; K.rr(g, x + 1, y + 1, s - 2, s - 2, 3); g.stroke();
        if (c.x === 'goose') goosePic(x + s / 2, y + s * 0.58, s * 0.8);
        else if (c.x === 'stow') stowPic(x + s / 2, y + s * 0.6, s * 0.8);
        else { goodPic(c.g, x + s * 0.5, y + s * 0.42, s * 0.42); sealPic(c.s, x + s * 0.8, y + s * 0.2, s * 0.17, '#ff8a80', 2); if (c.x === 'gold') { g.fillStyle = '#f2c230'; for (let k = 0; k < 3; k++) { g.fillRect(x + s * (0.14 + k * 0.25), y + s * 0.74, s * 0.21, s * 0.13); } g.strokeStyle = '#9fe3ff'; g.beginPath(); g.moveTo(x + 3, y + s * 0.7); g.lineTo(x + s - 3, y + s * 0.7); g.stroke(); } }
        g.restore();
      }
    }
    function signs(s) {
      const rs = S.rules || []; if (rs.length) { g.fillStyle = '#6b4a2f'; g.fillRect(s.x + s.w - 32, s.y + 40, 6, s.h - 40); }
      const sz = Math.min(46, (s.h - 60) / MAXSIGNS - 6), x = s.x + s.w - 29 - sz / 2;
      rs.forEach((r, i) => {
        const fresh = i === rs.length - 1 && signAnim < 1, k = fresh ? ease(signAnim) : 1;
        const y = s.y + 46 + i * (sz + 8) - (1 - k) * 60, sw = Math.sin((now - bellT) * 12) * Math.max(0, 1 - (now - bellT)) * 0.25;
        g.save(); g.translate(x + sz / 2, y); g.rotate(K.still() ? 0 : sw);
        g.strokeStyle = '#3a2a1a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-sz * 0.3, 0); g.lineTo(0, -6); g.lineTo(sz * 0.3, 0); g.stroke();
        g.fillStyle = '#f6f0e0'; K.rr(g, -sz / 2, 0, sz, sz, 5); g.fill(); g.strokeStyle = '#3a2a1a'; g.lineWidth = 2; g.stroke();
        signPic(r, 0, sz / 2, sz);
        if (rings && rings.faults.some(f => f.k === 'rule' && f.r === i)) { g.strokeStyle = '#ff5a50'; g.lineWidth = 3.5; K.rr(g, -sz / 2 - 4, -4, sz + 8, sz + 8, 8); g.stroke(); }
        g.restore();
      });
    }
    function signPic(r, x, y, s) {
      const no = () => { g.strokeStyle = '#d33a2f'; g.lineWidth = Math.max(2.5, s * 0.08); g.beginPath(); g.arc(x, y, s * 0.4, 0, TAU); g.stroke(); g.beginPath(); g.moveTo(x - s * 0.28, y - s * 0.28); g.lineTo(x + s * 0.28, y + s * 0.28); g.stroke(); };
      const num = (t, yy) => { g.fillStyle = '#2a2a2a'; g.font = '800 ' + Math.max(12, Math.round(s * 0.34)) + 'px ' + K.colors().font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, yy); };
      if (r.k === 'goods') { goodPic(r.v, x, y, s * 0.5); no(); }
      if (r.k === 'flag') { flagPic(r.v, x - s * 0.24, y - s * 0.16, s * 0.48, s * 0.32); no(); }
      if (r.k === 'seal') { sealPic(r.v, x, y - s * 0.05, s * 0.26, INK, 3); g.strokeStyle = '#2f8a4c'; g.lineWidth = Math.max(2.5, s * 0.08); g.beginPath(); g.moveTo(x + s * 0.06, y + s * 0.3); g.lineTo(x + s * 0.17, y + s * 0.4); g.lineTo(x + s * 0.4, y + s * 0.12); g.stroke(); }
      if (r.k === 'weight') { hullPic(x, y + s * 0.02, s * 0.8, r.v, true); }
      if (r.k === 'count') { crateIcon(x - s * 0.18, y - s * 0.08, s * 0.3); num('≤' + r.v, y + s * 0.26); g.font = '800 ' + Math.round(s * 0.3) + 'px ' + K.colors().font; }
      if (r.k === 'wanted') { markPic(r.v, x, y, s * 0.24, '#2a2a2a'); no(); }
    }
    function crateIcon(x, y, s) { g.fillStyle = '#c99a5b'; g.fillRect(x, y - s / 2, s, s); g.strokeStyle = '#8a6332'; g.lineWidth = 1.5; g.strokeRect(x, y - s / 2, s, s); g.beginPath(); g.moveTo(x, y - s / 2); g.lineTo(x + s, y + s / 2); g.stroke(); const xx = x + s * 1.25; g.fillStyle = '#c99a5b'; g.fillRect(xx, y - s / 2, s, s); g.strokeRect(xx, y - s / 2, s, s); }

    // ---- the paper
    function desk() {
      const pads = padBoxes();
      pads.forEach(p => {
        const pressed = paper && !paper.fly && ((p.pass && paper.dx > 20) || (!p.pass && paper.dx < -20)), k = pressed ? Math.min(1, Math.abs(paper.dx) / (paperBox().w * 0.26)) : 0;
        g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.arc(p.x, p.y + 3, p.r, 0, TAU); g.fill();
        g.fillStyle = p.pass ? K.mix('#2f8a4c', '#56c776', k) : K.mix('#b23a30', '#ec5a4e', k); g.beginPath(); g.arc(p.x, p.y, p.r * (1 + k * 0.12), 0, TAU); g.fill();
        g.strokeStyle = '#fff'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath();
        const r = p.r * 0.42;
        if (p.pass) { g.moveTo(p.x - r, p.y); g.lineTo(p.x - r * 0.25, p.y + r * 0.7); g.lineTo(p.x + r, p.y - r * 0.6); } else { g.moveTo(p.x - r * 0.7, p.y - r * 0.7); g.lineTo(p.x + r * 0.7, p.y + r * 0.7); g.moveTo(p.x + r * 0.7, p.y - r * 0.7); g.lineTo(p.x - r * 0.7, p.y + r * 0.7); }
        g.stroke(); g.lineCap = 'butt';
      });
      flying.forEach(p => { const k = Math.min(1, (now - p.fly.t) / 0.4), e = k * k; const pb = paperBox(); drawPaper(p, p.dx + p.fly.dir * e * (W * 0.8), p.dy - e * 30, (p.dx / pb.w) * 0.3 + p.fly.dir * e * 0.5, 1); });
      if (rings) drawPaper({ b: rings.b, in: 1, faults: rings.faults, ft: now - rings.t }, 0, 0, 0, 1);
      else if (paper) { const k = ease(paper.in), pb = paperBox(); drawPaper(paper, paper.dx, paper.dy + (1 - k) * (H - pb.y + 10), (paper.dx / pb.w) * 0.3 + (1 - k) * 0.12, 1); }
    }
    function drawPaper(p, dx, dy, rot, alpha) {
      const pb = paperBox(), b = p.b, q = b.paper, cx = pb.x + pb.w / 2 + dx, cy = pb.y + pb.h / 2 + dy;
      g.save(); g.globalAlpha = alpha; g.translate(cx, cy); g.rotate(rot); g.translate(-pb.w / 2, -pb.h / 2);
      g.fillStyle = 'rgba(0,0,0,.28)'; K.rr(g, 3, 5, pb.w, pb.h, 8); g.fill();
      g.fillStyle = '#f7f1e1'; K.rr(g, 0, 0, pb.w, pb.h, 8); g.fill();
      g.strokeStyle = '#d9cba8'; g.lineWidth = 1; g.beginPath(); g.moveTo(pb.w / 2, 14); g.lineTo(pb.w / 2, pb.h - 14); g.moveTo(14, pb.h / 2); g.lineTo(pb.w - 14, pb.h / 2); g.stroke();
      const cw = pb.w / 2, ch = pb.h / 2, u = Math.min(cw, ch);
      // flag · seal / goods × count · weight
      flagPic(q.flag, cw / 2 - u * 0.33, ch / 2 - u * 0.22, u * 0.66, u * 0.44);
      sealPic(q.seal, cw * 1.5, ch / 2, u * 0.26, INK, 4);
      goodPic(q.goods, cw * 0.36, ch * 1.5, u * 0.42);
      g.fillStyle = '#2a2a2a'; g.font = '800 ' + Math.round(u * 0.32) + 'px ' + K.colors().font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('×' + q.n, cw * 0.72, ch * 1.52);
      if (q.patch) { g.save(); g.translate(cw * 0.72, ch * 1.52); g.rotate(-0.12); g.fillStyle = '#fff7b8'; g.fillRect(-u * 0.24, -u * 0.2, u * 0.48, u * 0.4); g.strokeStyle = 'rgba(0,0,0,.25)'; g.strokeRect(-u * 0.24, -u * 0.2, u * 0.48, u * 0.4); g.fillStyle = '#3a3aa0'; g.font = 'italic 700 ' + Math.round(u * 0.28) + 'px ' + K.colors().font; g.fillText(String(b.hold.crates.length), 0, 2); g.restore(); }
      hullPic(cw * 1.5, ch * 1.5, u * 0.78, q.wt);
      if (q.coin) { g.save(); g.translate(pb.w - 14, 12); g.fillStyle = '#f2c230'; g.beginPath(); g.arc(0, 0, 13, 0, TAU); g.fill(); g.strokeStyle = '#a8801a'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#a8801a'; g.font = '800 13px ' + K.colors().font; g.fillText('$', 0, 1); g.fillStyle = '#9aa0a8'; g.fillRect(-18, -4, 12, 8); g.restore(); }
      // tint while it is swiped
      const k = Math.max(-1, Math.min(1, dx / (pb.w * 0.26)));
      if (Math.abs(k) > 0.05 && !p.fly) { g.fillStyle = k > 0 ? 'rgba(60,170,90,' + Math.abs(k) * 0.22 + ')' : 'rgba(210,60,50,' + Math.abs(k) * 0.22 + ')'; K.rr(g, 0, 0, pb.w, pb.h, 8); g.fill(); }
      // the stamp
      if (p.fly) { const st = Math.min(1, (now - p.stampT) / 0.09), sc = 1.7 - 0.7 * st; stampPic(pb.w / 2, pb.h / 2, Math.min(pb.w, pb.h) * 0.36 * sc, p.pass, p.right); }
      if (p.faults) paperRings(p, cw, ch, u, pb);
      g.restore();
    }
    function paperRings(p, cw, ch, u, pb) {
      const on = K.still() ? 1 : 0.5 + 0.5 * Math.abs(Math.sin(p.ft * 7));
      g.strokeStyle = 'rgba(230,60,50,' + on + ')'; g.lineWidth = 3.5;
      const ring = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); };
      if (!p.faults.length) { stampPic(pb.w / 2, pb.h / 2, u * 0.7, true, false, true); return; }
      p.faults.forEach(f => {
        if (f.k === 'flag') ring(cw / 2, ch / 2, u * 0.42);
        if (f.k === 'seal') ring(cw * 1.5, ch / 2, u * 0.36);
        if (f.k === 'count' || f.k === 'patch') ring(cw * 0.72, ch * 1.52, u * 0.3);
        if (f.k === 'goods') ring(cw * 0.36, ch * 1.5, u * 0.3);
        if (f.k === 'weight') ring(cw * 1.5, ch * 1.5, u * 0.42);
        if (f.k === 'bribe') ring(pb.w - 14, 12, 18);
      });
    }
    function stampPic(x, y, r, pass, right, fine) {
      g.save(); g.translate(x, y); g.rotate(pass ? -0.18 : 0.14);
      const col = fine ? 'rgba(47,138,76,.9)' : pass ? 'rgba(47,138,76,.85)' : 'rgba(200,45,40,.85)';
      g.strokeStyle = col; g.lineWidth = Math.max(4, r * 0.1); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
      g.lineWidth = Math.max(6, r * 0.2); g.lineCap = 'round'; g.beginPath();
      if (pass || fine) { g.moveTo(-r * 0.45, 0); g.lineTo(-r * 0.1, r * 0.35); g.lineTo(r * 0.5, -r * 0.35); } else { g.moveTo(-r * 0.4, -r * 0.4); g.lineTo(r * 0.4, r * 0.4); g.moveTo(r * 0.4, -r * 0.4); g.lineTo(-r * 0.4, r * 0.4); }
      g.stroke(); g.restore();
      void right;
    }

    // ---- pictures
    function flagPic(f, x, y, w, h, t, left) {
      const c = FLAGC[f], wave = t == null || K.still() ? 0 : Math.sin(t * 4 + x * 0.05) * h * 0.06;
      g.save(); g.translate(left ? x + w : x, y); if (left) g.scale(-1, 1);
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(w / 2, wave, w, 0); g.lineTo(w, h); g.quadraticCurveTo(w / 2, h + wave, 0, h); g.closePath(); g.save(); g.clip();
      g.fillStyle = c[1]; g.fillRect(0, -4, w, h + 8); g.fillStyle = c[0];
      switch (f) {
        case 0: for (let i = 0; i < 3; i++) g.fillRect(0, -4 + i * h * 0.4, w, h * 0.2 + (i ? 0 : 4)); break;                                        // stripes
        case 1: g.fillRect(0, -4, w, h + 8); g.fillStyle = c[1]; g.fillRect(w * 0.3, -4, w * 0.16, h + 8); g.fillRect(0, h * 0.42, w, h * 0.18); break; // cross
        case 2: g.beginPath(); g.moveTo(0, h + 4); g.lineTo(0, -4); g.lineTo(w, -4); g.closePath(); g.fill(); break;                              // diagonal
        case 3: g.fillRect(0, -4, w, h + 8); g.fillStyle = c[1]; g.beginPath(); g.arc(w / 2, h / 2, h * 0.27, 0, TAU); g.fill(); break;           // sun
        case 4: g.fillRect(0, -4, w / 2, h + 8); break;                                                                                         // halves
        case 5: g.beginPath(); g.moveTo(0, -4); g.lineTo(w * 0.55, h / 2); g.lineTo(0, h + 4); g.closePath(); g.fill(); break;                  // chevron
      }
      g.restore();
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; g.stroke();
      g.restore();
    }
    function sealPic(s, x, y, r, col, lw) {
      g.save(); g.strokeStyle = col; g.fillStyle = K.alpha ? K.alpha(col, 0.15) : 'rgba(160,40,40,.15)'; g.lineWidth = lw || 2; g.beginPath();
      if (s === 0) g.arc(x, y, r, 0, TAU);
      else if (s === 1) g.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
      else if (s === 2) { g.moveTo(x, y - r); g.lineTo(x + r * 0.95, y + r * 0.7); g.lineTo(x - r * 0.95, y + r * 0.7); g.closePath(); }
      else { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); }
      g.fill(); g.stroke(); g.restore();
    }
    function goodPic(k, x, y, s) {
      g.save(); g.lineWidth = Math.max(1.2, s * 0.06);
      if (k === 0) { g.fillStyle = '#5c8fb3'; g.beginPath(); g.ellipse(x - s * 0.05, y, s * 0.36, s * 0.2, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(x + s * 0.25, y); g.lineTo(x + s * 0.5, y - s * 0.2); g.lineTo(x + s * 0.5, y + s * 0.2); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - s * 0.24, y - s * 0.04, s * 0.05, 0, TAU); g.fill(); }
      else if (k === 1) { g.fillStyle = '#d6453b'; g.beginPath(); g.arc(x - s * 0.12, y + s * 0.05, s * 0.25, 0, TAU); g.arc(x + s * 0.12, y + s * 0.05, s * 0.25, 0, TAU); g.fill(); g.fillStyle = '#3e8a3a'; g.beginPath(); g.ellipse(x + s * 0.1, y - s * 0.3, s * 0.14, s * 0.07, -0.5, 0, TAU); g.fill(); g.strokeStyle = '#5a3a1a'; g.beginPath(); g.moveTo(x, y - s * 0.16); g.lineTo(x + s * 0.02, y - s * 0.34); g.stroke(); }
      else if (k === 2) { g.fillStyle = '#f2c94c'; g.beginPath(); g.moveTo(x - s * 0.42, y + s * 0.25); g.lineTo(x + s * 0.42, y + s * 0.25); g.lineTo(x + s * 0.42, y - s * 0.05); g.lineTo(x - s * 0.42, y - s * 0.3); g.closePath(); g.fill(); g.fillStyle = '#d9a92a'; [[-0.2, 0.08], [0.15, 0.12], [0.05, -0.05]].forEach(p => { g.beginPath(); g.arc(x + p[0] * s, y + p[1] * s, s * 0.06, 0, TAU); g.fill(); }); }
      else if (k === 3) { g.fillStyle = '#3f8a5a'; K.rr(g, x - s * 0.15, y - s * 0.1, s * 0.3, s * 0.48, s * 0.06); g.fill(); g.fillRect(x - s * 0.06, y - s * 0.4, s * 0.12, s * 0.32); g.fillStyle = '#c99a5b'; g.fillRect(x - s * 0.07, y - s * 0.46, s * 0.14, s * 0.08); g.fillStyle = '#f7f1e1'; g.fillRect(x - s * 0.12, y + s * 0.04, s * 0.24, s * 0.14); }
      else { g.strokeStyle = '#c4962a'; g.lineWidth = Math.max(1.5, s * 0.07); for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(x, y + s * 0.4); g.quadraticCurveTo(x + i * s * 0.05, y, x + i * s * 0.14, y - s * 0.32); g.stroke(); g.fillStyle = '#e0b545'; g.beginPath(); g.ellipse(x + i * s * 0.14, y - s * 0.34, s * 0.05, s * 0.1, i * 0.25, 0, TAU); g.fill(); } g.strokeStyle = '#8a6a1a'; g.beginPath(); g.moveTo(x - s * 0.12, y + s * 0.12); g.lineTo(x + s * 0.12, y + s * 0.12); g.stroke(); }
      g.restore();
    }
    function markPic(m, x, y, r, col) {
      g.save(); g.fillStyle = col; g.strokeStyle = col; g.lineWidth = Math.max(2, r * 0.3);
      if (m === 0) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.fillStyle = '#efe6d2'; g.beginPath(); g.arc(x + r * 0.45, y - r * 0.2, r * 0.85, 0, TAU); g.fill(); }   // moon
      else if (m === 1) { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); g.fill(); }                                  // diamond
      else if (m === 2) { g.beginPath(); g.arc(x, y, r * 0.8, 0, TAU); g.stroke(); }                                                                                              // ring
      else if (m === 3) { g.fillRect(x - r, y - r * 0.22, r * 2, r * 0.44); g.fillRect(x - r * 0.22, y - r, r * 0.44, r * 2); }                                                  // cross
      else { g.beginPath(); g.moveTo(x - r, y + r * 0.3); g.quadraticCurveTo(x - r * 0.5, y - r * 0.6, x, y + r * 0.1); g.quadraticCurveTo(x + r * 0.5, y + r * 0.8, x + r, y - r * 0.2); g.stroke(); } // wave
      g.restore();
    }
    // a small hull with its four marks and the water at the weight's mark
    function hullPic(x, y, w, wt, limit) {
      const h = w * 0.42, dd = h * 0.2, top = y - h * 0.45, hull = () => { g.beginPath(); g.moveTo(x - w / 2, top); g.lineTo(x + w / 2, top); g.lineTo(x + w * 0.36, top + h); g.lineTo(x - w * 0.4, top + h); g.closePath(); };
      g.save();
      g.fillStyle = '#5a6a80'; hull(); g.fill();
      const wy = top + h - wt * dd;
      g.save(); hull(); g.clip(); g.fillStyle = limit ? 'rgba(211,58,47,.55)' : 'rgba(70,150,210,.75)'; g.fillRect(x - w, wy, w * 2, h); g.restore();
      for (let m = 1; m <= 4; m++) { const yy = top + h - m * dd; g.fillStyle = m === wt ? '#fff' : 'rgba(244,236,216,.6)'; g.fillRect(x + w * 0.2, yy - 1, w * (m === wt ? 0.18 : 0.12), 2); }
      g.strokeStyle = limit ? '#d33a2f' : '#1f5f95'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x - w / 2 - 6, wy); g.lineTo(x + w / 2 + 6, wy); g.stroke();
      const fs = Math.max(13, Math.round(w * 0.24));
      g.font = '800 ' + fs + 'px ' + K.colors().font; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#2a2a2a'; g.fillText((limit ? '≤' : '') + wt, x, top - fs * 0.62);
      g.restore();
    }
    function goosePic(x, y, s) {
      g.fillStyle = '#f4f4f0'; g.beginPath(); g.ellipse(x - s * 0.06, y + s * 0.08, s * 0.28, s * 0.18, 0, 0, TAU); g.fill();
      g.strokeStyle = '#f4f4f0'; g.lineWidth = s * 0.1; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + s * 0.12, y); g.quadraticCurveTo(x + s * 0.22, y - s * 0.2, x + s * 0.14, y - s * 0.32); g.stroke(); g.lineCap = 'butt';
      g.fillStyle = '#f08a24'; g.beginPath(); g.moveTo(x + s * 0.16, y - s * 0.36); g.lineTo(x + s * 0.32, y - s * 0.32); g.lineTo(x + s * 0.16, y - s * 0.28); g.fill();
      g.fillStyle = '#111'; g.beginPath(); g.arc(x + s * 0.13, y - s * 0.35, s * 0.025, 0, TAU); g.fill();
    }
    function stowPic(x, y, s) {
      g.fillStyle = '#4a6a8a'; g.beginPath(); g.ellipse(x, y + s * 0.15, s * 0.3, s * 0.2, 0, Math.PI, 0); g.fill();
      g.fillStyle = '#e0b08a'; g.beginPath(); g.arc(x, y - s * 0.12, s * 0.17, 0, TAU); g.fill();
      g.fillStyle = '#3a2a1a'; g.beginPath(); g.arc(x, y - s * 0.17, s * 0.17, Math.PI, 0); g.fill();
      g.fillStyle = '#111'; g.beginPath(); g.arc(x - s * 0.06, y - s * 0.1, s * 0.025, 0, TAU); g.arc(x + s * 0.06, y - s * 0.1, s * 0.025, 0, TAU); g.fill();
    }
    function drawTool(x0, k, x, y, s) {
      const keep = g; g = x0;
      if (k === 'wide') { g.fillStyle = '#ffe9a0'; g.beginPath(); g.arc(x, y, s * 0.4, 0, TAU); g.fill(); g.strokeStyle = '#b89a3a'; g.lineWidth = 3; g.stroke(); }
      else if (k === 'dog') { g.fillStyle = '#a5743f'; g.beginPath(); g.ellipse(x, y + s * 0.1, s * 0.3, s * 0.2, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(x + s * 0.25, y - s * 0.12, s * 0.16, 0, TAU); g.fill(); g.fillStyle = '#6b4a24'; g.beginPath(); g.ellipse(x + s * 0.18, y - s * 0.2, s * 0.06, s * 0.12, 0.4, 0, TAU); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(x + s * 0.38, y - s * 0.1, s * 0.04, 0, TAU); g.fill(); }
      else if (k === 'scale') { g.strokeStyle = '#555'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y - s * 0.35); g.lineTo(x, y + s * 0.3); g.moveTo(x - s * 0.35, y - s * 0.2); g.lineTo(x + s * 0.35, y - s * 0.2); g.stroke(); g.fillStyle = '#c99a5b'; g.beginPath(); g.arc(x - s * 0.35, y, s * 0.13, 0, Math.PI); g.arc(x + s * 0.35, y, s * 0.13, 0, Math.PI); g.fill(); }
      else if (k === 'calm') { g.strokeStyle = '#3c82be'; g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x - s * 0.35, y - s * 0.15 + i * s * 0.15); g.lineTo(x + s * 0.35, y - s * 0.15 + i * s * 0.15); g.stroke(); } }
      else if (k === 'heart') heart(x, y, s * 0.6, '#e0453b');
      else if (k === 'net') { g.strokeStyle = '#666'; g.lineWidth = 2; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(x + i * s * 0.14, y - s * 0.35); g.lineTo(x + i * s * 0.14, y + s * 0.35); g.moveTo(x - s * 0.35, y + i * s * 0.14); g.lineTo(x + s * 0.35, y + i * s * 0.14); g.stroke(); } }
      else if (k === 'lamp') { g.fillStyle = '#ffd86a'; g.beginPath(); g.arc(x, y, s * 0.22, 0, TAU); g.fill(); g.strokeStyle = '#6b4a24'; g.lineWidth = 3; g.strokeRect(x - s * 0.25, y - s * 0.3, s * 0.5, s * 0.6); }
      g = keep;
    }
    function heart(x, y, s, col) {
      g.fillStyle = col; g.beginPath(); g.moveTo(x, y + s * 0.38); g.bezierCurveTo(x - s * 0.6, y - s * 0.02, x - s * 0.3, y - s * 0.5, x, y - s * 0.18); g.bezierCurveTo(x + s * 0.3, y - s * 0.5, x + s * 0.6, y - s * 0.02, x, y + s * 0.38); g.fill();
    }

    // ---- the bar: hearts, coins, boats to go
    function hud() {
      const s = box.scene, y = s.y + 20, d = S.d.hearts + (S.tools.heart ? 1 : 0);
      g.fillStyle = 'rgba(0,0,0,.28)'; K.rr(g, s.x + 6, s.y + 5, s.w - 12, 30, 15); g.fill();
      const pulse = Math.max(0, 1 - (now - heartPulse) * 3);
      for (let i = 0; i < d; i++) { const on = i < S.hearts; heart(s.x + 22 + i * 20, y + (i === S.hearts && pulse ? -pulse * 4 : 0), 17, on ? '#ff5a4e' : 'rgba(255,255,255,.25)'); }
      // coins: they count up as they land
      if (hudCoins < S.coins) hudCoins = Math.min(S.coins, hudCoins + 0.25); else if (hudCoins > S.coins) hudCoins = S.coins;
      const cx = s.x + s.w / 2, cp = Math.max(0, 1 - (now - hudPulse) * 4);
      g.fillStyle = '#f2c230'; g.beginPath(); g.arc(cx - 16, y, 8 + cp * 2, 0, TAU); g.fill(); g.strokeStyle = '#a8801a'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = '#fff'; g.font = '800 17px ' + K.colors().font; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(String(Math.round(hudCoins)), cx - 4, y + 1);
      if (S.streak >= 2) { g.fillStyle = '#ffd34d'; g.font = '800 12px ' + K.colors().font; g.fillText('×' + S.streak, cx + 26 + String(Math.round(hudCoins)).length * 6, y + 1); }
      // boats to go (endless: boats done)
      const left = S.spec.endless ? S.done : S.spec.boats.length - S.done - S.lost;
      const bx = s.x + s.w - 20;
      g.fillStyle = '#fff'; g.font = '800 17px ' + K.colors().font; g.textAlign = 'right'; g.fillText(String(left), bx - 26, y + 1);
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(bx - 22, y - 1); g.lineTo(bx, y - 1); g.lineTo(bx - 4, y + 7); g.lineTo(bx - 19, y + 7); g.closePath(); g.fill(); g.fillRect(bx - 12, y - 11, 2, 10); g.beginPath(); g.moveTo(bx - 10, y - 11); g.lineTo(bx - 3, y - 5); g.lineTo(bx - 10, y - 4); g.fill();
          }
    function drawCoin(f) {
      const k = (now - f.t) / 0.55; if (k < 0) return;
      const to = hudPos('coins'), e = ease(Math.min(1, k)), x = f.x + (to.x - 16 - f.x) * e, y = f.y + (to.y - f.y) * e - Math.sin(e * Math.PI) * 50;
      if (k >= 1 && !f.hit) { f.hit = 1; hudPulse = now; }
      if (k >= 1) return;
      g.fillStyle = '#f2c230'; g.beginPath(); g.ellipse(x, y, 8 * Math.abs(Math.cos(now * 9 + f.x)) + 2, 8, 0, 0, TAU); g.fill(); g.strokeStyle = '#a8801a'; g.lineWidth = 1.5; g.stroke();
    }
    function drawWord(f) {
      const k = (now - f.t) / 0.9; g.save(); g.globalAlpha = Math.max(0, 1 - k * k); g.fillStyle = f.col; g.font = '800 15px ' + K.colors().font; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 3; g.strokeText(f.text, f.x, f.y - k * 26); g.fillText(f.text, f.x, f.y - k * 26); g.restore();
    }
    function gullAt(x, y, flap, carry) {
      g.strokeStyle = '#f4f4f0'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 14, y - flap); g.quadraticCurveTo(x - 6, y - 6, x, y); g.quadraticCurveTo(x + 6, y - 6, x + 14, y - flap); g.stroke(); g.lineCap = 'butt';
      g.fillStyle = '#f4f4f0'; g.beginPath(); g.ellipse(x, y + 2, 6, 3.5, 0, 0, TAU); g.fill();
      if (carry) { g.fillStyle = '#f2c230'; g.beginPath(); g.arc(x + 2, y + 8, 5, 0, TAU); g.fill(); }
    }
    function drawGull(f) {
      const k = (now - f.t) / 1.6, to = hudPos('coins'), s = box.scene, flap = Math.sin(now * 18) * 7;
      let x, y;
      if (k < 0.45) { const e = k / 0.45; x = s.x + s.w + 20 + (to.x - 16 - (s.x + s.w + 20)) * e; y = s.y + s.h * 0.4 + (to.y + 8 - (s.y + s.h * 0.4)) * e; gullAt(x, y, flap, false); }
      else { const e = (k - 0.45) / 0.55; x = to.x - 16 - e * (s.w * 0.6); y = to.y + 8 - Math.sin(e * Math.PI) * 10 + e * 20; gullAt(x, y, flap, true); }
    }
    function drawLeaving(f) {
      const k = (now - f.t) / 1, s = box.scene, p = queueSlot(0);
      smallBoat(f.b, p.x - k * 80, p.y + 2, 0.32);
      g.fillStyle = 'rgba(255,255,255,' + (1 - k) + ')'; g.beginPath(); g.arc(p.x - k * 80 + 10, p.y - 34 - k * 14, 5, 0, TAU); g.fill();
      void s;
    }
    function drawEscape(f) {
      const k = (now - f.t) / 1.2;
      if (f.x === 'goose') { const x = f.cx + k * 120, y = f.cy - k * 140 + Math.sin(k * 20) * 4; goosePic(x, y, 40); g.strokeStyle = '#f4f4f0'; g.lineWidth = 3; const fl = Math.sin(now * 20) * 10; g.beginPath(); g.moveTo(x - 10, y + 2); g.lineTo(x - 22, y - fl); g.stroke(); }
      else if (f.x === 'stow') { stowPic(f.cx - k * 140, f.cy - Math.abs(Math.sin(k * 14)) * 16, 34); }
      else { g.fillStyle = '#f2c230'; for (let i = 0; i < 4; i++) { g.save(); g.translate(f.cx + (i - 1.5) * 12, f.cy - k * 60 - i * 6); g.rotate(k * 6 + i); g.fillRect(-7, -4, 14, 8); g.restore(); } }
    }

    // ---------------------------------------------------------------- sheets
    function levels() {
      const st = D.state, open = unlocked(st), today = K.dayKey();
      const cells = [];
      for (let n = 1; n <= LEVELS; n++) {
        const lock = n > open;
        cells.push('<button class="ck-cell' + (st.lv[n] ? ' done' : '') + '" data-n="' + n + '"' + (lock ? ' disabled' : '') + (mode && mode.m === 'lv' && mode.n === n ? ' aria-current="true"' : '') + '><b>' + n + '</b>' + (st.lv[n] ? K.stars(st.lv[n]) : lock ? K.icon('lock') : '') + '</button>');
      }
      const s = F.sheet({
        title: 'Shifts',
        html: '<div class="cu-modes"><button class="ck-b soft" data-m="endless">' + K.icon('restart') + ' Endless' + (st.best ? ' · best ' + st.best : '') + '</button><button class="ck-b soft" data-m="daily">' + K.icon('calendar') + ' Daily' + (st.d[today] != null ? ' · ' + st.d[today] : '') + '</button></div><div class="ck-cells cu-cells">' + cells.join('') + '</div>'
      });
      s.qa('[data-n]').forEach(b => b.addEventListener('click', () => start({ m: 'lv', n: +b.dataset.n })));
      s.qa('[data-m]').forEach(b => b.addEventListener('click', () => start({ m: b.dataset.m })));
    }
    function settings() {
      const node = K.el('div', { class: 'cu-set' });
      node.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => F.setSound(v) }));
      node.append(K.el('div', { class: 'cu-srow' }, [K.el('span', {}, 'Difficulty'), K.seg({ options: [[0, 'Relaxed'], [1, 'Normal'], [2, 'Hard']], value: P.diff, onChange: v => { P.set('diff', +v); } })]));
      F.sheet({ title: 'Settings', node, buttons: [{ label: 'Start over', no: true, icon: 'restart', run: () => { F.later(startOver, 60); } }, { label: 'Done', go: true }] });
    }
    async function startOver() {
      if (!(await F.confirm({ title: 'Start over?', text: 'Stars, coins and bests are cleared.', ok: 'Start over', no: true }))) return;
      D.state = clean({}); D.save(); start({ m: 'lv', n: 1 });
    }

    F.peek = () => ({ drawMs, maxDraw, resetDraw: () => { maxDraw = 0; }, S, mode, paper: paper && { id: paper.b.id, in: paper.in }, rings: !!rings, faults: S && S.pier ? judge(S.pier.b, S.rules) : null, state: D.state, paperBox: paperBox(), boat: paper ? (() => { const bx = boatBox(paper.b, 1), hr = holdRect(bx); return { hold: hr }; })() : null, start, stamp, toolPick });
  }

  Cade.registerWidget({
    name: 'Customs at Dawn',
    description: 'A harbor counter: compare each boat with its paper, swipe to pass or stop it, and light the hold while the queue grows',
    icon: '🛃',
    tags: 'game,harbor,customs,swipe,spot the difference,smugglers,inspection,quick,arcade,daily,endless',
    open
  });
})();
