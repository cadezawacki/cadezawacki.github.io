/* Customs at Dawn — a harbor desk between two countries that are closing their borders.
 * Ships come in at dawn; their papers are compared fact against fact, under laws that grow day by day and
 * bulletins that change them mid-shift. Each case is made from its seed: a consistent set of papers, then
 * the faults of the day put in; a judge that knows nothing of how it was made reads the papers again
 * by the rules of the hour. The test holds both against each other for thousands of ships.
 * Rules, cases, judge, story flow and endings need no page: node txt/widgets/customs/customs.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;
  let W = NODE ? require('./customs-world.js') : window.__customsWorld || null;
  let S = NODE ? require('./customs-story.js') : window.__customsStory || null;

  // =========================================================================
  // Dates: whole days since 1970, written the way each country writes them
  // =========================================================================
  const dn = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 864e5);
  const ymd = n => { const t = new Date(n * 864e5); return [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()]; };
  const dA = a => (a ? dn(a[0], a[1], a[2]) : null);
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  function fmtDate(n, style) {
    const [y, m, d] = ymd(n);
    switch (style) {
      case 'be': return d + '·' + ROMAN[m - 1] + '·' + y;
      case 'ca': return MON[m - 1] + ' ' + d + ', ' + y;
      case 'tu': return y + '-' + K.pad(m) + '-' + K.pad(d);
      case 'as': return K.pad(d) + '/' + K.pad(m) + '/' + String(y).slice(2);
      case 'qu': return d + ' ' + MONTH[m - 1].toUpperCase() + ' ' + y;
      case 'long': return d + ' ' + MONTH[m - 1] + ' ' + y;
      case 'short': return MON[m - 1] + ' ' + d;
      default: return d + ' ' + MON[m - 1] + ' ' + y;
    }
  }
  const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const weekday = n => WEEK[(((n + 4) % 7) + 7) % 7];
  const FIRST = dn(1931, 10, 15);                     // the first shift; there is no work on Sundays
  function storyDate(day) { let n = FIRST, k = 1; while (k < day) { n++; if (weekday(n) !== 'Sunday') k++; } return n; }
  const esc = t => String(t).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const num = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const kg = n => num(n) + ' kg';

  // =========================================================================
  // The world, looked up
  // =========================================================================
  let PORT = {}, OFFICE = {}, GOOD = {}, OFFL = {};
  function index() {
    PORT = {}; OFFICE = {}; GOOD = {}; OFFL = {};
    W.ports.forEach(p => { PORT[p.id] = p; });
    W.offices.forEach(o => { OFFICE[o.id] = o; });
    W.goods.forEach(g => { GOOD[g.id] = g; });
    W.officials.forEach(o => { OFFL[o.id] = o; });
  }
  if (W) index();
  const cn = c => W.countries[c];
  // the name of a port as a paper of country `form` writes it: the other bank uses its own name
  function portName(id, form) {
    const p = PORT[id];
    if (!p) return id;
    if (p.alt && ((form === 'be' && p.c === 'od') || (form === 'od' && p.c === 'be'))) return p.alt;
    return p.name;
  }
  const REM = ['clear', 'fine', 'seal', 'turn', 'seize'];
  const REMNAME = { clear: 'Clear', fine: 'Fine', seal: 'Seal the hold', turn: 'Turn away', seize: 'Seize' };
  const RANK = { ministry: 3, board: 2, office: 1 };

  // =========================================================================
  // The laws of the desk. day: the shift they are first in force. The text is what the rule book says.
  // =========================================================================
  const LAWS = [
    { id: 'tot', day: 1, title: 'Totals', text: 'Manifest totals of packages and of weight must equal the sum of the lines.', rem: 'Fine' },
    { id: 'name', day: 2, title: 'The ship', text: 'Every paper must name the ship at the quay. A former name listed in its registry is the same ship.', rem: 'Turn away' },
    { id: 'permit', day: 2, title: 'Export permit', text: 'Valid on the day of arrival, and issued before the ship sailed. Expired: turn away. Issued after sailing: seize; it was written at sea.', rem: 'Turn away / Seize' },
    { id: 'stamp', day: 3, title: 'Stamps', text: 'A stamp is good only while its office is open (see Ports). Stamp of a closed office: seize. An export permit is stamped in the country of the port of loading; if not: turn away.', rem: 'Seize / Turn away' },
    { id: 'port', day: 4, title: 'Ports of loading', text: 'The port of loading must be a sea harbor in the gazetteer, and no voyage is faster than its sailing days. If not: turn away.', rem: 'Turn away' },
    { id: 'crew', day: 5, title: 'Crew', text: 'The crew list names the master of the manifest and as many hands as the manifest counts. Another master: turn away. More hands, or one name twice: fine. Fewer hands: ask; a discharge paper settles it, else fine.', rem: 'Turn away / Fine' },
    { id: 'origin', day: 7, title: 'Origin', text: 'Goods of class C need a certificate of origin naming the country of the port of loading. Missing or wrong: turn away.', rem: 'Turn away' },
    { id: 'san', day: 7, title: 'Sanitary', text: 'Perishable goods (✱ in the tariff) need a sanitary certificate from the port of loading, at most 10 days old on arrival. If not: turn away.', rem: 'Turn away' },
    { id: 'inv', day: 9, title: 'Invoices', text: 'The invoice counts the packages of the manifest; each line is quantity × price, the total their sum; net + tare is the weight of the manifest line. If not: fine. Fewer on the manifest than invoiced: ask; a landing receipt settles it.', rem: 'Fine' },
    { id: 'tariff', day: 9, title: 'Tariff', text: 'Goods are declared under their own code, whatever they are called (see Tariff). Under a cheaper code: fine. A prohibited good under any name: seize.', rem: 'Fine / Seize' },
    { id: 'reg', day: 11, title: 'Registry', text: 'The registry must carry the flag of the manifest (else seize), tonnage for the cargo (else turn away), a survey after the ship was built and a yard in a sea harbor (else seize).', rem: 'Seize / Turn away' },
    { id: 'hands', day: 13, title: 'Signatures', text: 'Only officials in the specimen book sign, for their own office, within their dates. Any other hand: seize.', rem: 'Seize' },
    { id: 'ink', day: 14, title: 'Ink', text: 'Ink browns within ten days. Wet ink on a paper dated earlier than that: seize.', rem: 'Seize' },
    { id: 'seal', day: 15, title: 'Hold seal', text: 'The seal on the hold carries the number of the manifest and was put on at the port of loading or of call. If not: seize.', rem: 'Seize' },
    { id: 'pilot', day: 16, title: 'Pilot', text: 'The pilot’s estimate of the load may differ from the manifest by a tenth at most; more: fine, and an inspection may find why. Goods in the hold that are not on the manifest: seize.', rem: 'Fine / Seize' },
    { id: 'transit', day: 19, title: 'Transit', text: 'Goods that may not land, carried in transit to another port, are not turned away: seal the hold.', rem: 'Seal' },
    { id: 'pax', day: 25, title: 'Passengers', text: 'Every passenger carries an entry visa of a visa office (see Ports). If not: turn away.', rem: 'Turn away' },
    { id: 'souls', day: 26, title: 'Souls aboard', text: 'The pilot’s count of persons aboard may not exceed crew and passengers listed. If it does: seize.', rem: 'Seize' },
    { id: 'order', day: 1, title: 'Remedies', text: 'One ship, one stamp: the strongest remedy wins. Seize › Turn away › Seal › Fine › Clear. Bulletins outrank this book; the Ministry outranks the Harbor Board; of equals, the later stands.', rem: '' }
  ];
  const LAW = {}; LAWS.forEach(l => { LAW[l.id] = l; });

  // What is in force for one ship: { day, date, laws: { id: 1 }, bull: [bulletins in force], closed: { office: date }, ban: [], need: [], quar: [], remedy: [], sanDays }
  // bulletins: [{ id, topic, rank, from ('ministry' | 'board' | 'office'), eff: {...}, day, after }]
  function inForce(day, date, bulletins, lawDay) {
    const laws = {};
    LAWS.forEach(l => { if (l.day <= (lawDay || day)) laws[l.id] = 1; });
    const byTopic = {}, order = [];
    (bulletins || []).forEach((b, i) => {
      const cur = byTopic[b.topic];
      if (cur && RANK[cur.from] > RANK[b.from]) { b.over = cur.id; return; }     // a lower office cannot overrule
      if (cur) cur.over = b.id;
      byTopic[b.topic] = b; order.push(b);
    });
    const R = { day, date, laws, bull: [], closed: {}, ban: [], need: [], quar: [], remedy: [], sanDays: 10, visaOff: {} };
    W.offices.forEach(o => { if (o.closed) R.closed[o.id] = dA(o.closed); if (o.kinds.includes('visa')) R.visaOff[o.id] = 1; });
    Object.keys(byTopic).forEach(t => {
      const b = byTopic[t], e = b.eff || {};
      if (e.revoke) return;
      R.bull.push(b);
      if (e.close) R.closed[e.close] = e.since != null ? e.since : date;
      if (e.ban) R.ban.push(Object.assign({ id: b.id }, e.ban));
      if (e.need) R.need.push(Object.assign({ id: b.id }, e.need));
      if (e.quar) R.quar.push(Object.assign({ id: b.id }, e.quar));
      if (e.remedy) R.remedy.push(Object.assign({ id: b.id }, e.remedy));
      if (e.sanDays) R.sanDays = e.sanDays;
      if (e.visaShut) delete R.visaOff[e.visaShut];
    });
    return R;
  }
  const banHits = (b, g) => (b.good === '*' ? !(b.except || []).includes(g) : b.good === g);
  const isClosed = (R, office, at) => R.closed[office] != null && at >= R.closed[office];
  function signerOk(name, office, at) {
    const o = W.officials.find(x => x.name === name && x.office === office);
    return !!o && dA(o.from) <= at && (!o.until || at <= dA(o.until));
  }
  const goodBy = id => GOOD[id];
  // the good a written description names: its name or one of its other names, before the comma
  function goodOf(text) {
    const h = String(text).split(',')[0].trim().toLowerCase();
    return W.goods.find(g => g.name.toLowerCase() === h || (g.alias || []).some(a => a.toLowerCase() === h)) || null;
  }

  // =========================================================================
  // A ship and its papers, consistent. Then the faults of the day are put in.
  // ctx: { R (inForce), kinds: [allowed], fraud: chance, diff: 0 relaxed … 2 hard, force: {…} }
  // =========================================================================
  const pickW = (r, list) => { let s = 0; list.forEach(x => { s += x[1]; }); let k = r() * s; for (const x of list) { k -= x[1]; if (k < 0) return x[0]; } return list[0][0]; };
  const person = (r, c) => r.pick(W.names[c].first) + ' ' + r.pick(W.names[c].last);
  function shipName(r, c) { const p = W.ships[c]; return (r.pick(p.a) + (c === 'tu' || c === 'qu' ? '' : ' ') + r.pick(p.b)).trim(); }
  const harborPorts = c => W.ports.filter(p => p.harbor && p.id !== 'kessick' && (!c || p.c === c));
  const TYPES_BY = { od: [['trawler', 3], ['coaster', 2], ['barge', 2], ['ketch', 1]], be: [['schooner', 3], ['coaster', 2], ['trawler', 1], ['ketch', 1]], ca: [['steamer', 2], ['schooner', 2]], tu: [['steamer', 2], ['coaster', 2], ['trawler', 1]], as: [['steamer', 3], ['schooner', 1]], qu: [['coaster', 2], ['steamer', 1], ['ketch', 1]] };

  function makeCase(seed, ctx) {
    const r = K.rng('customs:' + seed), R = ctx.R, f = ctx.force || {}, L = R.laws, today = R.date;
    const c = { seed: String(seed), kinds: [], tell: {} };
    // the ship
    c.flag = f.flag || pickW(r, [['od', 3], ['be', 3], ['ca', 1.4], ['tu', 1.4], ['as', 1], ['qu', 1]]);
    c.type = f.type || pickW(r, TYPES_BY[c.flag]);
    const T = W.types[c.type];
    c.ship = f.ship || shipName(r, c.flag);
    c.tons = T.tons[0] + r.int(T.tons[1] - T.tons[0] + 1);
    c.captain = f.captain || person(r, c.flag);
    // where from: mostly its own country, never home
    let origin = f.origin;
    const calm = p => !R.quar.some(q => q.port === p.id);
    if (!origin) { const own = harborPorts(c.flag).filter(calm), all = harborPorts().filter(calm); origin = (own.length && r() < 0.6 ? r.pick(own) : r.pick(all)).id; }
    const O = PORT[origin];
    let via = f.via !== undefined ? f.via : null;
    if (f.via === undefined && r() < 0.28) { const v = harborPorts().filter(p => p.id !== origin && p.days <= O.days + 1 && calm(p)); if (v.length) via = r.pick(v).id; }
    const sail = O.days + r.int(3) + (via ? 1 : 0);
    // the cargo
    const lines = [], nLines = f.goods ? f.goods.length : 1 + r.int(Math.min(3, 1 + Math.floor((R.day || 9) / 6)));
    const free = g => !g.banned && !g.story && !R.ban.some(b => (!b.origin || b.origin === O.c) && banHits(b, g.id));
    const fit = W.goods.filter(g => free(g) && g.from.includes(O.c));
    const choice = fit.length ? fit : W.goods.filter(free);
    const used = {};
    for (let i = 0; i < nLines; i++) {
      let g = f.goods ? GOOD[f.goods[i]] : r.pick(choice);
      if (!f.goods) for (let t = 0; t < 8 && used[g.id]; t++) g = r.pick(choice);
      if (used[g.id]) continue;
      used[g.id] = 1;
      lines.push({ g: g.id, n: 0, w: 0 });
    }
    const cap = c.tons * 1000 * (0.35 + r() * 0.45);
    lines.forEach((l, i) => {
      const g = GOOD[l.g], share = cap / lines.length;
      l.n = f.pkgs && f.pkgs[i] ? f.pkgs[i] : K.clamp(Math.round(share / g.per), 2, 400);
      const per = g.per * (0.92 + r() * 0.16);
      l.w = f.weights && f.weights[i] ? f.weights[i] : Math.max(5, Math.round(l.n * per / 5) * 5);
    });
    if (f.tons) c.tons = f.tons;
    const tw = lines.reduce((s, l) => s + l.w, 0);
    if (tw > c.tons * 900) c.tons = Math.ceil(tw / 800);
    const crew = f.crew || T.crew[0] + r.int(T.crew[1] - T.crew[0] + 1), arr = today, dep = arr - sail;
    const dest = f.dest || 'kessick';
    c.man = { ship: c.ship, flag: c.flag, master: c.captain, origin, via, dest, dep, arr, crew, seal: null, lines: lines.map(l => ({ g: l.g, n: l.n, w: l.w })), tn: lines.reduce((s, l) => s + l.n, 0), tw };
    // the hold holds what is declared
    c.hold = { lines: lines.map(l => ({ g: l.g, n: l.n })), extra: [] };
    // export permit
    if (L.permit) {
      const offs = W.offices.filter(o => o.c === O.c && o.kinds.includes('export') && !isClosed(R, o.id, dep - 1));
      const off = offs.find(o => o.port === origin) || r.pick(offs);
      const issued = dep - 1 - r.int(12), signer = signerAt(r, off.id, issued);
      c.per = { no: (O.c.toUpperCase()) + '-' + (10000 + r.int(89999)), ship: c.ship, office: off.id, issued, until: arr + 5 + r.int(60), ext: null, signer, fresh: arr - issued < 10 && r() < 0.6 };
      if (c.per.until < arr) c.per.until = arr + 3;
    }
    if (L.crew) {
      const names = [], pool = [c.flag, c.flag, O.c, r.pick(W.flagOrder)];
      while (names.length < crew - 1) { const n = person(r, r.pick(pool)); if (n !== c.captain && !names.includes(n)) names.push(n); }
      c.crw = { master: c.captain, names };
    }
    // certificates
    const hasC = lines.some(l => GOOD[l.g].cls === 'C'), hasP = lines.some(l => GOOD[l.g].perish);
    const needs = R.need.filter(n => needApplies(n, c));
    if (L.origin && (hasC || needs.some(n => n.doc === 'ori'))) {
      const off = r.pick(W.offices.filter(o => o.c === O.c && o.kinds.includes('origin') && !isClosed(R, o.id, dep - 1)).concat(W.offices.filter(o => o.id === 'o-hask')).filter(o => o.c === O.c || !W.offices.some(x => x.c === O.c && x.kinds.includes('origin') && !isClosed(R, x.id, dep - 1))));
      c.ori = { country: O.c, office: off.id, date: dep - 1 - r.int(6), goods: lines.filter(l => GOOD[l.g].cls === 'C').map(l => l.g) };
      c.ori.signer = signerAt(r, off.id, c.ori.date);
    }
    if (L.san && (hasP || needs.some(n => n.doc === 'san'))) {
      const date = Math.max(dep - 3, arr - R.sanDays + 1) - r.int(Math.max(1, Math.min(4, R.sanDays - 2)));
      c.san = { port: origin, date: Math.max(date, arr - R.sanDays + 1), doctor: 'Dr. ' + person(r, O.c).split(' ')[1], goods: lines.filter(l => GOOD[l.g].perish).map(l => l.g) };
    }
    if (L.inv) {
      const fc = O.c, firm = r.pick(W.firms[fc]);
      c.inv = { firm, fc, cur: fc, lines: lines.map(l => { const g = GOOD[l.g], u = Math.max(1, Math.round(g.price * (0.8 + r() * 0.5))), tare = Math.round(l.n * (g.per > 60 ? 4 : 2) / 5) * 5 || 5; return { d: (g.alias && r() < 0.4 ? r.pick(g.alias) : g.name) + ', ' + g.pk, g: l.g, q: l.n, u, t: l.n * u, net: l.w - tare, tare }; }) };
      c.inv.tot = c.inv.lines.reduce((s, l) => s + l.t, 0);
    }
    if (L.reg) {
      const yards = W.ports.filter(p => p.yard && p.harbor && p.c === c.flag), yard = (yards.length ? r.pick(yards) : r.pick(W.ports.filter(p => p.yard && p.harbor))).id;
      const built = 1886 + r.int(43), survey = dn(Math.min(1931, built + 1 + r.int(Math.max(1, 1931 - built - 1))), 1 + r.int(12), 1 + r.int(27));
      c.reg = { ship: c.ship, former: null, flag: c.flag, built, yard, tons: c.tons, survey: Math.min(survey, arr - 30), no: c.flag.toUpperCase() + ' ' + (100 + r.int(899)) + '/' + String(built).slice(2) };
      if (L.name && r() < 0.18 && !f.ship) { c.reg.former = shipName(r, c.flag); if (c.reg.former === c.ship) c.reg.former = null; }
      if (c.reg.former && c.per && r() < 0.5) c.per.ship = c.reg.former;        // the permit was written before the new name: the same ship
    }
    if (L.seal) {
      const no = String(100000 + r.int(899999));
      c.man.seal = no; c.sea = { no, port: via && r() < 0.4 ? via : origin, date: dep };
    }
    if (L.pilot) c.pil = { load: Math.round(tw / 1000 * (0.94 + r() * 0.12) * 10) / 10, souls: crew, draft: Math.round((1.2 + c.tons / 300) * 10) / 10 };
    if (L.pax && (f.pax || (c.type === 'steamer' || c.type === 'coaster' || c.type === 'schooner') && r() < 0.45)) {
      const n = f.pax || 1 + r.int(6), visas = W.offices.filter(o => R.visaOff[o.id]);
      c.pas = { list: [] };
      for (let i = 0; i < n; i++) { const nat = r.pick([O.c, c.flag, 'be', 'od']); c.pas.list.push({ name: person(r, nat), nat, visa: { office: r.pick(visas).id, no: 'V' + (1000 + r.int(8999)) } }); }
      if (c.pil) c.pil.souls = crew + n;
    }
    // ---- faults
    const want = f.kinds ? f.kinds.slice() : [];
    if (!f.kinds && ctx.kinds && ctx.kinds.length && r() < (ctx.fraud == null ? 0.5 : ctx.fraud)) {
      want.push(r.pick(ctx.kinds));
      if (r() < (ctx.double || 0)) want.push(r.pick(ctx.kinds));
    }
    want.sort((a, b) => (FIRSTK.includes(b) ? 1 : 0) - (FIRSTK.includes(a) ? 1 : 0));
    want.forEach(k => { const M = MUT[k]; if (M && !c.kinds.includes(k) && M.can(c, R, ctx) && !clash(c, k)) { M.go(c, r, ctx.diff == null ? 1 : ctx.diff, R); c.kinds.push(k); } });
    return c;
  }
  // two faults that would hide or make each other: not on one ship
  const GROUPS = [['wsum', 'draft', 'holdextra', 'overload'], ['nsum'], ['shipname'], ['permexp', 'permlate', 'officeclosed', 'officeforeign', 'signature', 'signleft', 'ink', 'voyage'], ['noharbor', 'sanport', 'sealport', 'origincert', 'quarantine', 'voyage'], ['master', 'crewshort', 'crewextra', 'crewdup', 'souls'], ['sanmissing', 'sanexp', 'sanport'], ['invmath', 'invsum', 'invqty', 'invweight', 'tariff', 'tariffban', 'landed'], ['regflag', 'built', 'yard', 'overload'], ['sealnum', 'sealport'], ['embargo', 'transit', 'needdoc', 'tariff', 'tariffban'], ['visa', 'souls']];
  const FIRSTK = ['embargo', 'transit', 'needdoc', 'quarantine'];
  const clash = (c, k) => c.kinds.some(x => GROUPS.some(g => g.includes(x) && g.includes(k)));
  function signerAt(r, office, at) {
    const ok = W.officials.filter(o => o.office === office && dA(o.from) <= at && (!o.until || at <= dA(o.until)));
    return ok.length ? r.pick(ok).name : W.officials.find(o => o.office === office).name;
  }
  function needApplies(n, c) {
    if (n.flag && c.flag !== n.flag) return false;
    if (n.origin && PORT[c.man.origin].c !== n.origin) return false;
    if (n.goods === 'perish' && !c.man.lines.some(l => GOOD[l.g].perish)) return false;
    return true;
  }
  const sz = (d, a, b, cc) => [a, b, cc][d];           // how obvious, by difficulty
  const rnd5 = n => Math.round(n / 5) * 5;

  // How each fault is put into a consistent ship. can: it fits this ship and the rules of the hour.
  const MUT = {
    wsum: { can: c => true, go(c, r, d) {
      const m = c.man, s = m.tw, k = sz(d, c.pil ? 0.05 + r() * 0.01 : 0.18 + r() * 0.15, c.pil ? 0.03 + r() * 0.03 : 0.05 + r() * 0.06, 0);
      const x = Math.max(10, k ? rnd5(s * k) : (10 + r.int(c.pil ? 3 : 8) * 10)), down = r() < 0.5 || (c.reg && s + x > c.reg.tons * 1000);
      m.tw = down && s - x > 0 ? s - x : s + x;
      if (c.pil) c.pil.load = Math.round(s / 100) / 10; } },
    nsum: { can: c => true, go(c, r, d) { const m = c.man, x = sz(d, 6 + r.int(8), 2 + r.int(3), 1); m.tn = m.tn + (r() < 0.5 && m.tn - x > 0 ? -x : x); } },
    shipname: { can: (c, R) => R.laws.name && (c.per || c.reg), go(c, r, d) { let n = d === 2 ? near(c.ship, r) : shipName(r, c.flag); if (n === c.ship || (c.reg && n === c.reg.former)) n = c.ship + ' II'; if (c.per && (!c.reg || r() < 0.6)) c.per.ship = n; else c.reg.ship = n; } },
    permexp: { can: c => !!c.per, go(c, r, d) { c.per.until = c.man.arr - sz(d, 20 + r.int(30), 3 + r.int(12), 1 + r.int(2)); if (c.per.until <= c.per.issued) { c.per.issued = c.per.until - 30; c.per.signer = signerAt(r, c.per.office, c.per.issued); } c.per.fresh = false; } },
    permlate: { can: c => !!c.per && c.man.arr - c.man.dep >= 2, go(c, r, d, R) { c.per.issued = c.man.dep + 1 + r.int(Math.max(1, c.man.arr - c.man.dep - 1)); if (c.per.issued >= c.man.arr) c.per.issued = c.man.arr - 1;
      if (isClosed(R, c.per.office, c.per.issued)) c.per.office = W.offices.find(o => o.c === OFFICE[c.per.office].c && o.kinds.includes('export') && !isClosed(R, o.id, c.per.issued)).id; c.per.signer = signerAt(r, c.per.office, c.per.issued); c.per.fresh = false; } },
    officeclosed: { can: (c, R) => R.laws.stamp && !!c.per && W.offices.some(o => o.c === PORT[c.man.origin].c && o.kinds.includes('export') && R.closed[o.id] != null && R.closed[o.id] < c.per.issued), go(c, r, d, R) { const o = r.pick(W.offices.filter(x => x.c === PORT[c.man.origin].c && x.kinds.includes('export') && R.closed[x.id] != null && R.closed[x.id] < c.per.issued)); c.per.office = o.id; c.per.signer = (W.officials.find(x => x.office === o.id) || {}).name || c.per.signer; } },
    officeforeign: { can: (c, R) => R.laws.stamp && !!c.per, go(c, r, d, R) { const oc = PORT[c.man.origin].c, o = r.pick(W.offices.filter(x => x.c !== oc && x.kinds.includes('export') && !isClosed(R, x.id, c.per.issued))); c.per.office = o.id; c.per.signer = signerAt(r, o.id, c.per.issued); } },
    noharbor: { can: (c, R) => R.laws.port && W.ports.some(p => !p.harbor && p.c === PORT[c.man.origin].c), go(c, r) { const p = r.pick(W.ports.filter(x => !x.harbor && x.c === PORT[c.man.origin].c)); const was = c.man.origin; c.man.origin = p.id; if (c.san && c.san.port === was) c.san.port = p.id; if (c.sea && c.sea.port === was) c.sea.port = p.id; } },
    voyage: { can: (c, R) => R.laws.port && PORT[c.man.origin].days >= 3 && !c.man.via, go(c, r) { const want = PORT[c.man.origin].days - 1 - r.int(Math.min(2, PORT[c.man.origin].days - 2)); c.man.dep = c.man.arr - Math.max(1, want); if (c.per && c.per.issued >= c.man.dep) c.per.issued = c.man.dep - 2; if (c.sea) c.sea.date = c.man.dep; if (c.ori && c.ori.date >= c.man.dep) c.ori.date = c.man.dep - 1; } },
    master: { can: c => !!c.crw, go(c, r) { let n = person(r, c.flag); if (n === c.captain) n = person(r, 'qu'); c.crw.master = n; } },
    crewshort: { can: c => !!c.crw && c.crw.names.length > 2, go(c, r) { const i = r.int(c.crw.names.length), name = c.crw.names.splice(i, 1)[0]; if (r() < 0.55) c.dis = { name, port: c.man.via || c.man.origin, date: c.man.dep + (c.man.via ? 1 : 0), why: r.pick(['discharged, ill', 'discharged at own request', 'left to join another vessel']) }; c.soft = 'crewshort'; } },
    crewextra: { can: c => !!c.crw, go(c, r) { let n = person(r, r.pick(W.flagOrder)); while (c.crw.names.includes(n) || n === c.captain) n = person(r, 'qu'); c.crw.names.splice(r.int(c.crw.names.length + 1), 0, n); } },
    crewdup: { can: c => !!c.crw && c.crw.names.length > 3, go(c, r) { const a = r.int(c.crw.names.length); let b = r.int(c.crw.names.length); if (b === a) b = (a + 1) % c.crw.names.length; c.crw.names[b] = c.crw.names[a]; } },
    origincert: { can: c => !!c.ori, go(c, r) { c.ori.country = r.pick(W.flagOrder.filter(x => x !== c.ori.country)); } },
    sanmissing: { can: c => !!c.san && c.san.goods.length > 0, go(c) { c.san = null; } },
    sanexp: { can: c => !!c.san, go(c, r, d, R) { c.san.date = c.man.arr - R.sanDays - sz(d, 8 + r.int(12), 2 + r.int(5), 1); if (c.san.date > c.man.dep) c.san.date = c.man.dep - 1; } },
    sanport: { can: c => !!c.san, go(c, r) { c.san.port = r.pick(harborPorts().filter(p => p.id !== c.man.origin && p.id !== c.man.via)).id; } },
    invmath: { can: c => !!c.inv, go(c, r, d) { const l = r.pick(c.inv.lines), x = sz(d, Math.max(20, Math.round(l.t * 0.3)), Math.max(5, Math.round(l.t * 0.08)), 1 + r.int(9)); l.t += r() < 0.5 && l.t > x ? -x : x; c.inv.tot = c.inv.lines.reduce((s, y) => s + y.t, 0); } },
    invsum: { can: c => !!c.inv, go(c, r, d) { const x = sz(d, Math.max(30, Math.round(c.inv.tot * 0.25)), Math.max(10, Math.round(c.inv.tot * 0.06)), 10 * (1 + r.int(9))); c.inv.tot += r() < 0.5 && c.inv.tot > x ? -x : x; } },
    invqty: { can: c => !!c.inv && c.man.lines.some(l => l.n > 2), go(c, r, d) { const ok = c.inv.lines.map((y, j) => j).filter(j => c.man.lines[j].n > 2), i = r.pick(ok), l = c.inv.lines[i], x = Math.min(l.q - 1, sz(d, 5 + r.int(10), 1 + r.int(4), 1)); l.q = Math.max(1, l.q - x); if (l.q === c.man.lines[i].n) l.q = l.q > 1 ? l.q - 1 : l.q; l.t = l.q * l.u; c.inv.tot = c.inv.lines.reduce((s, y) => s + y.t, 0); } },
    invweight: { can: c => !!c.inv, go(c, r, d) { const l = r.pick(c.inv.lines), x = sz(d, Math.max(50, rnd5(l.net * 0.2)), Math.max(15, rnd5(l.net * 0.05)), 5 * (1 + r.int(3))); l.net = l.net > x + 5 && r() < 0.5 ? l.net - x : l.net + x; } },
    landed: { can: c => !!c.inv && !!c.man.via, go(c, r) { const i = r.int(c.inv.lines.length), l = c.inv.lines[i], x = Math.max(1, Math.round(l.q * (0.1 + r() * 0.2))); l.q += x; l.t = l.q * l.u; c.inv.tot = c.inv.lines.reduce((s, y) => s + y.t, 0); if (r() < 0.55) c.lnd = { port: c.man.via, line: i, n: x, date: c.man.dep + 1 }; c.soft = 'landed'; } },
    tariff: { can: (c, R) => !!c.inv && tariffLow(c, R).length > 0, go(c, r, d, R) { const [i, low] = tariffLow(c, R)[0]; c.man.lines[i].g = r.pick(low).id; } },
    tariffban: { can: c => !!c.inv, go(c, r) {
      const b = r.pick(W.goods.filter(g => g.banned)), i = r.int(c.man.lines.length), l = c.man.lines[i], il = c.inv.lines[i];
      il.d = r.pick(b.alias) + ', ' + b.pk; il.g = b.id; c.hold.lines[i].g = b.id; } },
    regflag: { can: c => !!c.reg, go(c, r) { c.reg.flag = r.pick(W.flagOrder.filter(x => x !== c.flag)); } },
    overload: { can: c => !!c.reg && c.man.tw > 3000, go(c, r) { c.reg.tons = Math.max(1, Math.floor(c.man.tw / 1000 * (0.55 + r() * 0.3))); } },
    built: { can: c => !!c.reg && c.reg.built > 1888, go(c, r) { const [, m, dd] = ymd(c.reg.survey); c.reg.survey = dn(c.reg.built - 1 - r.int(3), m, Math.min(dd, 28)); } },
    yard: { can: c => !!c.reg, go(c, r) { c.reg.yard = r.pick(W.ports.filter(p => !p.harbor)).id; } },
    signature: { can: (c, R) => R.laws.hands && !!c.per, go(c, r) { if (r() < 0.5) c.per.signer = r.pick(W.forgers); else { const o = r.pick(W.officials.filter(x => x.office !== c.per.office)); c.per.signer = o.name; } } },
    signleft: { can: (c, R) => R.laws.hands && !!c.per && W.officials.some(o => o.office === c.per.office && o.until && dA(o.until) < c.per.issued), go(c) { c.per.signer = W.officials.find(o => o.office === c.per.office && o.until && dA(o.until) < c.per.issued).name; } },
    ink: { can: (c, R) => R.laws.ink && !!c.per, go(c, r) { if (c.man.arr - c.per.issued < 14) c.per.issued = Math.min(c.man.dep - 1, c.man.arr - 14 - r.int(20)); c.per.signer = signerAt(r, c.per.office, c.per.issued); c.per.fresh = true; } },
    sealnum: { can: c => !!c.sea, go(c, r, d) { const s = c.sea.no.split(''); if (d === 2) { const i = r.int(6); s[i] = String((+s[i] + 1 + r.int(8)) % 10); } else for (let i = 3; i < 6; i++) s[i] = String(r.int(10)); c.sea.no = s.join(''); if (c.sea.no === c.man.seal) c.sea.no = String(+c.sea.no + 1); } },
    sealport: { can: c => !!c.sea, go(c, r) { c.sea.port = r.pick(harborPorts().filter(p => p.id !== c.man.origin && p.id !== c.man.via)).id; } },
    draft: { can: c => !!c.pil && !c.hold.extra.length, go(c, r, d) { c.pil.load = Math.round(c.man.tw / 1000 * sz(d, 1.45 + r() * 0.3, 1.18 + r() * 0.1, 1.13 + r() * 0.03) * 10) / 10; } },
    holdextra: { can: c => !!c.pil, go(c, r) { const b = r.pick(W.goods.filter(g => g.banned || g.id === 'tobacco' || g.id === 'rum')), n = Math.max(2, Math.round(c.man.tw * (0.2 + r() * 0.25) / b.per)); c.hold.extra.push({ g: b.id, n }); c.pil.load = Math.round((c.man.tw + n * b.per) / 1000 * (0.99 + r() * 0.04) * 10) / 10; if (Math.abs(c.pil.load * 1000 - c.man.tw) <= c.man.tw * 0.1) c.pil.load = Math.round(c.man.tw * 1.2 / 100) / 10; } },
    embargo: { can: (c, R) => R.ban.length > 0, go(c, r, d, R) { banInto(c, r, R, 'kessick'); } },
    transit: { can: (c, R) => R.ban.length > 0 && R.laws.transit, go(c, r, d, R) { banInto(c, r, R, r.pick(['quell', 'cassary', 'skarre', 'hammervold'])); } },
    quarantine: { can: (c, R) => R.quar.length > 0, go(c, r, d, R) { const q = r.pick(R.quar); if (c.man.origin !== q.port) { if (c.sea && c.sea.port === c.man.via) c.sea.port = c.man.origin; c.man.via = q.port; if (c.man.arr - c.man.dep < 2) c.man.dep = c.man.arr - 2; } } },
    needdoc: { can: (c, R) => R.need.some(n => (!n.goods || c.man.lines.some(l => GOOD[l.g].perish)) && !(n.doc === 'ori' && c.man.lines.some(l => GOOD[l.g].cls === 'C')) && !(n.doc === 'san' && c.man.lines.some(l => GOOD[l.g].perish))), go(c, r, d, R) { const n = r.pick(R.need.filter(x => (!x.goods || c.man.lines.some(l => GOOD[l.g].perish)) && !(x.doc === 'ori' && c.man.lines.some(l => GOOD[l.g].cls === 'C')) && !(x.doc === 'san' && c.man.lines.some(l => GOOD[l.g].perish)))); if (n.flag) { c.flag = c.man.flag = n.flag; if (c.reg) c.reg.flag = n.flag; } if (n.origin && PORT[c.man.origin].c !== n.origin) moveOrigin(c, r, n.origin, R); c[n.doc] = null; c.needGone = n.doc; } },
    visa: { can: c => !!c.pas, go(c, r, d, R) { const p = r.pick(c.pas.list); if (r() < 0.5) p.visa = null; else p.visa = { office: r.pick(W.offices.filter(o => !R.visaOff[o.id])).id, no: 'V' + (1000 + r.int(8999)) }; } },
    souls: { can: (c, R) => R.laws.souls && !!c.pil, go(c, r, d) { c.pil.souls += sz(d, 8 + r.int(14), 3 + r.int(6), 1 + r.int(2)); } }
  };
  // the cheaper codes a line of dearer goods could hide under: [[line, goods] …]
  function tariffLow(c, R) {
    const out = [];
    c.man.lines.forEach((l, i) => { const t = GOOD[l.g]; if (t.cls === 'A' || t.story) return; const low = W.goods.filter(g => !g.banned && !g.story && !g.perish && g.cls < t.cls && !c.man.lines.some(x => x.g === g.id) && !R.ban.some(b => (!b.origin || b.origin === PORT[c.man.origin].c) && banHits(b, g.id))); if (low.length) out.push([i, low]); });
    return out;
  }
  function near(name, r) { const s = name.split(''), i = 1 + r.int(Math.max(1, s.length - 2)); if (/[a-z]/.test(s[i])) s.splice(i, 0, s[i]); else s.push('e'); return s.join(''); }
  function moveOrigin(c, r, country, R) {
    const calm = harborPorts(country).filter(p => !R.quar.some(q => q.port === p.id)), p = r.pick(calm.length ? calm : harborPorts(country)), was = c.man.origin;
    c.man.origin = p.id; c.man.dep = Math.min(c.man.dep, c.man.arr - p.days - (c.man.via ? 1 : 0));
    if (c.san && c.san.port === was) c.san.port = p.id; if (c.sea && c.sea.port === was) c.sea.port = p.id; if (c.ori) c.ori.country = country;
    if (c.per) { const o = W.offices.filter(x => x.c === country && x.kinds.includes('export') && !isClosed(R, x.id, c.man.arr)); c.per.office = r.pick(o).id; c.per.issued = Math.min(c.per.issued, c.man.dep - 1); c.per.signer = signerAt(r, c.per.office, c.per.issued); }
    if (c.ori) { const oo = W.offices.filter(x => x.c === country && x.kinds.includes('origin') && !isClosed(R, x.id, c.man.arr)); c.ori.office = oo.length ? r.pick(oo).id : c.ori.office; c.ori.date = Math.min(c.ori.date, c.man.dep - 1); c.ori.signer = signerAt(r, c.ori.office, c.ori.date); }
    if (c.inv) { c.inv.fc = country; c.inv.cur = country; c.inv.firm = r.pick(W.firms[country]); }
    if (c.san) c.san.date = Math.max(c.san.date, c.man.arr - 9);
  }
  // put a banned good of a bulletin on board, from the banned country, for Kessick or in transit
  function banInto(c, r, R, dest) {
    const b = r.pick(R.ban), g = b.good === '*' ? r.pick(W.goods.filter(x => !x.banned && !x.story && !(b.except || []).includes(x.id) && x.from.includes(b.origin || 'be'))) : GOOD[b.good];
    if (b.origin && PORT[c.man.origin].c !== b.origin) moveOrigin(c, r, b.origin, R);
    const l = c.man.lines[0], was = l.g;
    l.g = g.id; c.hold.lines[0].g = g.id;
    const n = Math.max(2, Math.round(l.w / g.per)); l.n = n; c.hold.lines[0].n = n;
    const w = Math.round(n * g.per / 5) * 5, dw = w - l.w; l.w = w; c.man.tw += dw; c.man.tn = c.man.lines.reduce((s, x) => s + x.n, 0);
    if (c.reg && c.reg.tons * 1000 < c.man.tw) c.reg.tons = Math.ceil(c.man.tw / 800);
    if (c.pil) c.pil.load = Math.round(c.man.tw / 1000 * 10) / 10;
    if (c.inv) { const il = c.inv.lines[0]; il.d = g.name + ', ' + g.pk; il.g = g.id; il.q = n; il.t = n * il.u; il.tare = Math.round(n * 2 / 5) * 5 || 5; il.net = w - il.tare; c.inv.tot = c.inv.lines.reduce((s, y) => s + y.t, 0); }
    const lawsOn = R.laws;
    if (lawsOn.origin && g.cls === 'C' && !c.ori) { const off = W.offices.find(o => o.c === PORT[c.man.origin].c && o.kinds.includes('origin') && !isClosed(R, o.id, c.man.dep - 1)) || W.offices.find(o => o.id === 'o-hask'); c.ori = { country: PORT[c.man.origin].c, office: off.id, date: c.man.dep - 2, goods: [g.id], signer: signerAt(r, off.id, c.man.dep - 2) }; }
    if (c.ori) c.ori.goods = c.man.lines.filter(x => GOOD[x.g].cls === 'C').map(x => x.g);
    if (c.san) { c.san.goods = c.man.lines.filter(x => GOOD[x.g].perish).map(x => x.g); }
    if (lawsOn.san && g.perish && !c.san) c.san = { port: c.man.origin, date: c.man.arr - 3, doctor: 'Dr. ' + r.pick(W.names[PORT[c.man.origin].c].last), goods: [g.id] };
    c.man.dest = dest;
    if (was === g.id) return;
  }

  // =========================================================================
  // The judge: reads the papers by the rules in force, knowing nothing of how they were made.
  // view: { dis, lnd, hol } papers that were asked for or found. → [{ kind, rem, pairs, say, soft }]
  // =========================================================================
  function judge(c, R, view) {
    view = view || {};
    const out = [], L = R.laws, m = c.man, add = (kind, rem, pairs, say, soft) => out.push({ kind, rem, pairs, say, soft: !!soft });
    const lineF = (pre, n) => Array.from({ length: n }, (x, i) => pre + i);
    const nm = '<i>' + esc(m.ship) + '</i>';
    if (L.tot) {
      const sw = m.lines.reduce((s, l) => s + l.w, 0), sn = m.lines.reduce((s, l) => s + l.n, 0);
      if (sw !== m.tw) add('wsum', 'fine', lineF('man:w', m.lines.length).map(x => ['man:tw', x]), 'The manifest of ' + nm + ' gave ' + kg(m.tw) + ' in all; its lines add up to ' + kg(sw) + '.');
      if (sn !== m.tn) add('nsum', 'fine', lineF('man:n', m.lines.length).map(x => ['man:tn', x]), 'The manifest of ' + nm + ' counted ' + m.tn + ' packages; its lines hold ' + sn + '.');
    }
    if (L.name) {
      const ok = s => s === m.ship || (c.reg && c.reg.former && s === c.reg.former);
      if (c.per && !ok(c.per.ship)) add('shipname', 'turn', [['per:ship', 'man:ship']].concat(c.reg ? [['per:ship', 'reg:ship'], ['per:ship', 'reg:former']] : []), 'The export permit was written for the <i>' + esc(c.per.ship) + '</i>, not for ' + nm + '.');
      if (c.reg && c.reg.ship !== m.ship && c.reg.former !== m.ship) add('shipname', 'turn', [['reg:ship', 'man:ship']], 'The registry belongs to the <i>' + esc(c.reg.ship) + '</i>, not to ' + nm + '.');
    }
    if (c.per && L.permit) {
      const until = c.per.ext || c.per.until;
      if (until < m.arr) add('permexp', 'turn', [['per:until', 'man:arr']], 'The export permit of ' + nm + ' ran out on ' + fmtDate(until) + ', before it arrived.');
      if (c.per.issued > m.dep) add('permlate', 'seize', [['per:issued', 'man:dep'], ['per:stamp', 'man:dep']], 'The export permit of ' + nm + ' is dated ' + fmtDate(c.per.issued) + ', after the ship sailed on ' + fmtDate(m.dep) + ': it was written at sea.');
    }
    const offOpen = (doc, office, at) => !(L.stamp && isClosed(R, office, at));
    if (L.stamp) {
      [['per', 'stamp', 'issued'], ['ori', 'stamp', 'date']].forEach(([d, f, df]) => {
        const p = c[d]; if (!p) return;
        if (isClosed(R, p.office, p[df])) add('officeclosed', 'seize', [[d + ':' + f, 'off:' + p.office], [d + ':' + df, 'off:' + p.office]], 'The stamp of the ' + OFFICE[p.office].name + ' on the ' + (d === 'per' ? 'export permit' : 'certificate of origin') + ' of ' + nm + ' is dated ' + fmtDate(p[df]) + '; that office closed on ' + fmtDate(R.closed[p.office]) + '.');
      });
      if (c.per && OFFICE[c.per.office].c !== PORT[m.origin].c && !isClosed(R, c.per.office, c.per.issued)) add('officeforeign', 'turn', [['per:stamp', 'man:origin'], ['per:stamp', 'port:' + m.origin]], 'The export permit of ' + nm + ' was stamped in ' + cn(OFFICE[c.per.office].c).name + ', but it loaded at ' + PORT[m.origin].name + ' in ' + cn(PORT[m.origin].c).name + '.');
    }
    if (L.port) {
      const P = PORT[m.origin];
      if (!P.harbor) add('noharbor', 'turn', [['man:origin', 'port:' + m.origin]], nm + ' claimed to load at ' + P.name + '. ' + P.name + ' has no sea harbor.');
      else if (m.arr - m.dep < P.days + (m.via ? 1 : 0) && !(m.via && m.arr - m.dep >= P.days)) add('voyage', 'turn', [['man:dep', 'port:' + m.origin], ['man:dep', 'man:origin']], nm + ' sailed from ' + P.name + ' on ' + fmtDate(m.dep) + '; that voyage takes ' + K.plural(P.days, 'day') + ' at least.');
    }
    if (c.crw && L.crew) {
      const cw = c.crw, list = cw.names.length + 1;
      if (cw.master !== m.master) add('master', 'turn', [['crw:master', 'man:master']], 'The crew list of ' + nm + ' names ' + esc(cw.master) + ' as master; the manifest names ' + esc(m.master) + '.');
      const seen = {}; let dup = -1;
      cw.names.forEach((x, i) => { if (seen[x] != null && dup < 0) dup = i; else if (seen[x] == null) seen[x] = i; });
      if (dup >= 0) add('crewdup', 'fine', [['crw:m' + dup, 'crw:m' + seen[cw.names[dup]]]], 'The crew list of ' + nm + ' names ' + esc(cw.names[dup]) + ' twice.');
      if (list > m.crew) add('crewextra', 'fine', [['crw:count', 'man:crew']], 'The crew list of ' + nm + ' has ' + list + ' souls; the manifest counts ' + m.crew + '.');
      if (list < m.crew && !(view.dis && c.dis && list + 1 === m.crew)) add('crewshort', 'fine', [['crw:count', 'man:crew']], 'The crew list of ' + nm + ' has ' + list + ' souls; the manifest counts ' + m.crew + '.' + (c.dis ? ' The master had a discharge paper for the missing hand; asking would have shown it.' : ''), true);
    }
    const hasC = m.lines.some(l => GOOD[l.g].cls === 'C'), hasP = m.lines.some(l => GOOD[l.g].perish);
    if (L.origin) {
      const firstC = m.lines.findIndex(l => GOOD[l.g].cls === 'C');
      if (hasC && !c.ori) add('origincert', 'turn', [['man:g' + firstC, 'rule:origin'], ['man:g' + firstC, 'tar:' + m.lines[firstC].g]], nm + ' carried ' + GOOD[m.lines[firstC].g].name.toLowerCase() + ' (class C) without a certificate of origin.');
      if (c.ori && c.ori.country !== PORT[m.origin].c) add('origincert', 'turn', [['ori:country', 'man:origin'], ['ori:country', 'port:' + m.origin]], 'The certificate of origin of ' + nm + ' says ' + cn(c.ori.country).name + '; it loaded at ' + PORT[m.origin].name + ', ' + cn(PORT[m.origin].c).name + '.');
    }
    if (L.san) {
      const firstP = m.lines.findIndex(l => GOOD[l.g].perish);
      if (hasP && !c.san) add('sanmissing', 'turn', [['man:g' + firstP, 'rule:san'], ['man:g' + firstP, 'tar:' + m.lines[firstP].g]], nm + ' carried ' + GOOD[m.lines[firstP].g].name.toLowerCase() + ', which spoils, without a sanitary certificate.');
      if (c.san && m.arr - c.san.date > R.sanDays) add('sanexp', 'turn', [['san:date', 'man:arr'], ['san:date', 'rule:san']], 'The sanitary certificate of ' + nm + ' was ' + (m.arr - c.san.date) + ' days old on arrival; ' + R.sanDays + ' is the most.');
      if (c.san && c.san.port !== m.origin) add('sanport', 'turn', [['san:port', 'man:origin']], 'The sanitary certificate of ' + nm + ' was written at ' + PORT[c.san.port].name + '; it loaded at ' + PORT[m.origin].name + '.');
    }
    if (c.inv && L.inv) {
      const iv = c.inv;
      iv.lines.forEach((l, i) => {
        if (l.q * l.u !== l.t) add('invmath', 'fine', [['inv:t' + i, 'inv:u' + i], ['inv:t' + i, 'inv:q' + i]], 'On the invoice of ' + nm + ', ' + l.q + ' × ' + l.u + ' is ' + num(l.q * l.u) + ', not ' + num(l.t) + '.');
        const ml = m.lines[i];
        if (ml && l.q !== ml.n) {
          const ok = view.lnd && c.lnd && c.lnd.line === i && l.q - c.lnd.n === ml.n;
          if (!ok) add(l.q > ml.n ? 'landed' : 'invqty', 'fine', [['inv:q' + i, 'man:n' + i]], 'The invoice of ' + nm + ' bills ' + l.q + ' packages of line ' + (i + 1) + '; the manifest carries ' + ml.n + '.' + (c.lnd && c.lnd.line === i ? ' A landing receipt from ' + PORT[c.lnd.port].name + ' accounted for them; asking would have shown it.' : ''), l.q > ml.n);
        }
        if (ml && l.net + l.tare !== ml.w) add('invweight', 'fine', [['inv:net' + i, 'man:w' + i], ['inv:tare' + i, 'man:w' + i]], 'The invoice of ' + nm + ' weighs line ' + (i + 1) + ' at ' + kg(l.net) + ' net and ' + kg(l.tare) + ' tare: ' + kg(l.net + l.tare) + ', not the ' + kg(ml.w) + ' of the manifest.');
      });
      const sum = iv.lines.reduce((s, l) => s + l.t, 0);
      if (sum !== iv.tot) add('invsum', 'fine', iv.lines.map((l, i) => ['inv:tot', 'inv:t' + i]), 'The invoice of ' + nm + ' totals ' + num(iv.tot) + '; its lines make ' + num(sum) + '.');
    }
    if (c.inv && L.tariff) {
      c.inv.lines.forEach((l, i) => {
        const g = goodOf(l.d), ml = m.lines[i]; if (!g || !ml) return;
        if (g.banned) add('tariffban', 'seize', [['inv:d' + i, 'tar:' + g.id], ['inv:d' + i, 'man:g' + i]], 'The invoice of ' + nm + ' says “' + esc(l.d.split(',')[0]) + '”: that is ' + g.name.toLowerCase() + ', which may not land under any name.');
        else if (g.id !== ml.g && GOOD[ml.g].cls < g.cls) add('tariff', 'fine', [['inv:d' + i, 'man:g' + i], ['inv:d' + i, 'tar:' + g.id]], nm + ' declared ' + GOOD[ml.g].name.toLowerCase() + ' (' + GOOD[ml.g].code + ', class ' + GOOD[ml.g].cls + '); the invoice sells ' + g.name.toLowerCase() + ' (' + g.code + ', class ' + g.cls + ').');
      });
    }
    if (c.reg && L.reg) {
      const g = c.reg;
      if (g.flag !== m.flag) add('regflag', 'seize', [['reg:flag', 'man:flag']], nm + ' flew the colors of ' + cn(m.flag).name + '; its registry is ' + cn(g.flag).adj + '.');
      if (g.tons * 1000 < m.tw) add('overload', 'turn', [['reg:tons', 'man:tw']], nm + ' is registered for ' + g.tons + ' tons; the manifest declared ' + kg(m.tw) + '.');
      if (ymd(g.survey)[0] < g.built) add('built', 'seize', [['reg:survey', 'reg:built']], 'The registry of ' + nm + ' shows a survey in ' + ymd(g.survey)[0] + ', before the ship was built in ' + g.built + '.');
      if (!PORT[g.yard].harbor) add('yard', 'seize', [['reg:yard', 'port:' + g.yard]], 'The registry of ' + nm + ' says it was built at ' + PORT[g.yard].name + ', which is nowhere near the sea.');
    }
    if (L.hands) {
      [['per', 'issued'], ['ori', 'date']].forEach(([d, df]) => {
        const p = c[d]; if (!p || !offOpen(d, p.office, p[df])) return;
        if (!signerOk(p.signer, p.office, p[df])) {
          const o = W.officials.find(x => x.name === p.signer && x.office === p.office);
          add(o ? 'signleft' : 'signature', 'seize', [[d + ':sig', 'hoff:' + p.office]].concat(o ? [[d + ':sig', 'hand:' + o.id]] : []), o ? esc(p.signer) + ' signed the ' + (d === 'per' ? 'export permit' : 'certificate') + ' of ' + nm + ' on ' + fmtDate(p[df]) + ', after leaving the ' + OFFICE[p.office].name + '.' : 'The ' + (d === 'per' ? 'export permit' : 'certificate') + ' of ' + nm + ' is signed “' + esc(p.signer) + '”: no such hand signs for the ' + OFFICE[p.office].name + '.');
        }
      });
    }
    if (c.per && L.ink && c.per.fresh && m.arr - c.per.issued >= 10) add('ink', 'seize', [['per:sig', 'per:issued']], 'The ink on the export permit of ' + nm + ' was still wet; the paper is dated ' + fmtDate(c.per.issued) + '.');
    if (c.sea && L.seal) {
      if (c.sea.no !== m.seal) add('sealnum', 'seize', [['sea:no', 'man:seal']], 'The seal on the hold of ' + nm + ' read ' + c.sea.no + '; the manifest gave ' + m.seal + '.');
      if (c.sea.port !== m.origin && c.sea.port !== m.via) add('sealport', 'seize', [['sea:port', 'man:origin']].concat(m.via ? [['sea:port', 'man:via']] : []), 'The hold of ' + nm + ' was sealed at ' + PORT[c.sea.port].name + ', where it never called.');
    }
    if (c.pil && L.pilot) {
      if (Math.abs(c.pil.load * 1000 - m.tw) > m.tw * 0.1) add('draft', 'fine', [['pil:load', 'man:tw']], 'The pilot put the load of ' + nm + ' at ' + c.pil.load + ' t; the manifest declared ' + kg(m.tw) + '.');
      if (view.hol) c.hold.extra.forEach((x, i) => add('holdextra', 'seize', [['hol:x' + i, 'man:tw']].concat(m.lines.map((l, j) => ['hol:x' + i, 'man:g' + j])), 'In the hold of ' + nm + ': ' + x.n + ' ' + GOOD[x.g].pk + ' of ' + GOOD[x.g].name.toLowerCase() + ', on no paper.'));
    }
    // bulletins
    R.ban.forEach(b => {
      if (b.origin && PORT[m.origin].c !== b.origin) return;
      m.lines.forEach((l, i) => {
        if (!banHits(b, l.g)) return;
        const transit = m.dest !== 'kessick' && L.transit;
        add(transit ? 'transit' : 'embargo', transit ? 'seal' : 'turn', [['man:g' + i, 'rule:' + b.id], ['man:origin', 'rule:' + b.id]].concat(transit ? [['man:dest', 'rule:' + b.id]] : []), nm + ' carried ' + GOOD[l.g].name.toLowerCase() + ' from ' + cn(PORT[m.origin].c).name + ' under the ban of the bulletin' + (transit ? ', in transit to ' + PORT[m.dest].name + ': the hold is sealed, not the ship sent away.' : '.'));
      });
    });
    R.quar.forEach(q => { if (m.origin === q.port || m.via === q.port) add('quarantine', 'seal', [[m.origin === q.port ? 'man:origin' : 'man:via', 'rule:' + q.id]], nm + ' called at ' + PORT[q.port].name + ', under quarantine by bulletin: seal the hold.'); });
    R.need.forEach(n => { if (needApplies(n, c) && !c[n.doc]) add('needdoc', 'turn', [[n.flag ? 'man:flag' : 'man:origin', 'rule:' + n.id]].concat(n.goods ? m.lines.map((l, i) => ['man:g' + i, 'rule:' + n.id]) : []), nm + ' had no ' + (n.doc === 'san' ? 'sanitary certificate' : 'certificate of origin') + ', which the bulletin requires.'); });
    if (c.pas && L.pax) c.pas.list.forEach((p, i) => { if (!p.visa || !R.visaOff[p.visa.office]) add('visa', 'turn', [['pas:v' + i, 'rule:pax']].concat(p.visa ? [['pas:v' + i, 'off:' + p.visa.office]] : [['pas:p' + i, 'rule:pax']]), esc(p.name) + ', a passenger on ' + nm + ', had ' + (p.visa ? 'a visa of the ' + OFFICE[p.visa.office].name + ', which issues none' : 'no entry visa') + '.'); });
    if (c.pil && L.souls) { const n = m.crew + (c.pas ? c.pas.list.length : 0); if (c.pil.souls > n) add('souls', 'seize', [['pil:souls', 'man:crew']].concat(c.pas ? [['pil:souls', 'pas:count']] : []), 'The pilot counted ' + c.pil.souls + ' persons aboard ' + nm + '; its papers list ' + n + '.'); }
    // bulletins may make a remedy harder for one flag
    out.forEach(x => R.remedy.forEach(b => { if ((!b.flag || b.flag === m.flag) && (x.rem === b.from || (b.from === '*' && x.rem !== 'clear')) && REM.indexOf(b.to) > REM.indexOf(x.rem)) { x.rem = b.to; x.by = b.id; } }));
    return out;
  }
  // The truth: every paper there is (what asking and the hold would show); soft faults that a paper settles are none.
  function truth(c, R) { const f = judge(c, R, { dis: 1, lnd: 1, hol: 1 }); return { faults: f, rem: f.reduce((a, x) => (REM.indexOf(x.rem) > REM.indexOf(a) ? x.rem : a), 'clear') }; }
  const strongest = list => list.reduce((a, x) => (REM.indexOf(x.rem) > REM.indexOf(a) ? x.rem : a), 'clear');

  // =========================================================================
  // The papers as they are shown: docs of rows; each row a fact that can be touched.
  // =========================================================================
  const DOCNAME = { man: 'Manifest', per: 'Export permit', crw: 'Crew list', dis: 'Discharge', ori: 'Origin', san: 'Sanitary', inv: 'Invoice', lnd: 'Landing receipt', reg: 'Registry', sea: 'Hold seal', pil: 'Pilot', pas: 'Passengers', hol: 'Hold report' };
  function papers(c, R, view) {
    view = view || {};
    const m = c.man, docs = [], fs = c.flag, oc = PORT[m.origin].c;
    const row = (id, label, text, o) => Object.assign({ id, label, text: String(text) }, o || {});
    const D = (id, form, title, rows, o) => docs.push(Object.assign({ id, form, title, rows }, o || {}));
    const mr = [row('man:ship', 'Vessel', m.ship, { big: 1 }), row('man:flag', 'Flag', cn(m.flag).long), row('man:master', 'Master', m.master),
      row('man:origin', 'Port of loading', portName(m.origin, fs)), row('man:dep', 'Sailed', fmtDate(m.dep, cn(fs).date))];
    if (m.via) mr.push(row('man:via', 'Called at', portName(m.via, fs)));
    mr.push(row('man:arr', 'Arrived Kessick', fmtDate(m.arr, cn(fs).date)));
    if (m.dest !== 'kessick') mr.push(row('man:dest', 'Bound for', 'In transit to ' + portName(m.dest, fs)));
    if (R.laws.crew || m.crew) mr.push(row('man:crew', 'Crew, all told', m.crew));
    if (m.seal) mr.push(row('man:seal', 'Hold seal no.', m.seal, { mono: 1 }));
    D('man', fs, 'Manifest of Cargo', mr, { table: { head: ['Goods', 'Pkgs', 'Weight'], rows: m.lines.map((l, i) => [row('man:g' + i, 'Line ' + (i + 1) + ' goods', GOOD[l.g].code + ' ' + GOOD[l.g].name), row('man:n' + i, 'Line ' + (i + 1) + ' packages', l.n + ' ' + GOOD[l.g].pk), row('man:w' + i, 'Line ' + (i + 1) + ' weight', kg(l.w))]), foot: [row('man:tot', '', 'Totals', { dead: 1 }), row('man:tn', 'Total packages', m.tn), row('man:tw', 'Total weight', kg(m.tw))] }, no: 'M-' + K.hash(c.seed).toString().slice(-5) });
    if (c.per) { const p = c.per, f = OFFICE[p.office].c;
      D('per', f, 'Export Permit', [row('per:no', 'Permit no.', p.no, { mono: 1 }), row('per:ship', 'For the vessel', p.ship, { big: 1 }), row('per:issued', 'Issued', fmtDate(p.issued, cn(f).date)), row('per:until', 'Valid until', fmtDate(p.until, cn(f).date))],
        { stamp: row('per:stamp', 'Stamp', OFFICE[p.office].name, { office: p.office, date: fmtDate(p.issued, cn(f).date) }), sig: row('per:sig', 'Signed', p.signer, { fresh: p.fresh }) }); }
    if (c.crw) D('crw', fs, 'Crew List', [row('crw:master', 'Master', c.crw.master, { big: 1 })].concat(c.crw.names.map((n, i) => row('crw:m' + i, 'Hand ' + (i + 1), n))).concat([row('crw:count', 'Souls listed', c.crw.names.length + 1)]));
    if (c.dis && view.dis) D('dis', PORT[c.dis.port].c, 'Discharge of a Seaman', [row('dis:name', 'Seaman', c.dis.name), row('dis:port', 'At', portName(c.dis.port, PORT[c.dis.port].c)), row('dis:date', 'On', fmtDate(c.dis.date, cn(PORT[c.dis.port].c).date)), row('dis:why', 'Reason', c.dis.why)], { small: 1 });
    if (c.ori) { const f = OFFICE[c.ori.office].c; D('ori', f, 'Certificate of Origin', [row('ori:country', 'Goods are of', cn(c.ori.country).long, { big: 1 }), row('ori:goods', 'Goods', c.ori.goods.map(g => GOOD[g].name).join(', ') || '—'), row('ori:date', 'Dated', fmtDate(c.ori.date, cn(f).date))], { stamp: row('ori:stamp', 'Stamp', OFFICE[c.ori.office].name, { office: c.ori.office, date: fmtDate(c.ori.date, cn(f).date) }), sig: row('ori:sig', 'Signed', c.ori.signer) }); }
    if (c.san) { const f = PORT[c.san.port].c; D('san', f, 'Sanitary Certificate', [row('san:port', 'Port of inspection', portName(c.san.port, f)), row('san:goods', 'Goods inspected', c.san.goods.map(g => GOOD[g].name).join(', ') || '—'), row('san:date', 'Date', fmtDate(c.san.date, cn(f).date)), row('san:doc', 'Port physician', c.san.doctor, { hand: 1 })]); }
    if (c.inv) { const v = c.inv, cur = cn(v.cur).curSign;
      D('inv', v.fc, 'Commercial Invoice', [row('inv:firm', 'From', v.firm, { big: 1 }), row('inv:cur', 'Prices in', cn(v.cur).cur)], { firm: v.firm, table: { head: ['Description', 'Qty', 'Price', 'Amount'], rows: v.lines.map((l, i) => [row('inv:d' + i, 'Line ' + (i + 1), l.d), row('inv:q' + i, 'Quantity', l.q), row('inv:u' + i, 'Price', cur + ' ' + num(l.u)), row('inv:t' + i, 'Amount', cur + ' ' + num(l.t))]), sub: v.lines.map((l, i) => [row('inv:net' + i, 'Net weight', 'net ' + kg(l.net)), row('inv:tare' + i, 'Tare', 'tare ' + kg(l.tare))]), foot: [row('inv:tl', '', 'Total', { dead: 1 }), row('inv:tot', 'Total', cur + ' ' + num(v.tot))] } }); }
    if (c.lnd && view.lnd) { const f = PORT[c.lnd.port].c; D('lnd', f, 'Landing Receipt', [row('lnd:port', 'Landed at', portName(c.lnd.port, f)), row('lnd:n', 'Packages landed', c.lnd.n + ' of line ' + (c.lnd.line + 1)), row('lnd:date', 'On', fmtDate(c.lnd.date, cn(f).date))], { small: 1 }); }
    if (c.reg) { const g = c.reg, f = g.flag; D('reg', f, 'Certificate of Registry', [row('reg:no', 'Official no.', g.no, { mono: 1 }), row('reg:ship', 'Name', g.ship, { big: 1 })].concat(g.former ? [row('reg:former', 'Formerly', g.former)] : []).concat([row('reg:flag', 'Registered in', cn(g.flag).long), row('reg:built', 'Built', g.built), row('reg:yard', 'Yard', portName(g.yard, f)), row('reg:tons', 'Burden', g.tons + ' tons'), row('reg:survey', 'Last survey', fmtDate(g.survey, cn(f).date))])); }
    if (c.sea) D('sea', PORT[c.sea.port].c, 'Hold Seal', [row('sea:no', 'Seal no.', c.sea.no, { mono: 1, big: 1 }), row('sea:port', 'Sealed at', portName(c.sea.port, PORT[c.sea.port].c)), row('sea:date', 'On', fmtDate(c.sea.date, cn(PORT[c.sea.port].c).date))], { small: 1, tag: 1 });
    if (c.pil) D('pil', 'pilot', 'Pilot’s Slip', [row('pil:draft', 'Draft', c.pil.draft + ' m'), row('pil:load', 'Load, by draft', c.pil.load + ' t', { hand: 1, big: 1 })].concat(R.laws.souls ? [row('pil:souls', 'Persons seen aboard', c.pil.souls, { hand: 1 })] : []), { small: 1 });
    if (c.pas) D('pas', fs, 'Passenger List', c.pas.list.map((p, i) => row('pas:p' + i, 'Passenger ' + (i + 1), p.name + ' (' + cn(p.nat).adj + ')')).concat([row('pas:count', 'Passengers', c.pas.list.length)]), { table: { head: ['Passenger', 'Entry visa'], rows: c.pas.list.map((p, i) => [row('pas:pp' + i, 'Passenger ' + (i + 1), p.name + ', ' + cn(p.nat).adj, { dead: 1 }), row('pas:v' + i, 'Visa', p.visa ? p.visa.no + ' · ' + OFFICE[p.visa.office].name : 'none')]) }, onlyTable: 1 });
    if (view.hol) D('hol', 'hold', 'Hold Report', m.lines.map((l, i) => { const h = c.hold.lines[i]; return row('hol:f' + i, 'Line ' + (i + 1), h.g === l.g && h.n === l.n ? h.n + ' ' + GOOD[l.g].pk + ' ' + GOOD[l.g].name.toLowerCase() + ', as declared' : h.n + ' ' + GOOD[h.g].pk + ' of ' + GOOD[h.g].name.toLowerCase(), { hand: 1 }); }).concat(c.hold.extra.map((x, i) => row('hol:x' + i, 'Also found', x.n + ' ' + GOOD[x.g].pk + ' of ' + GOOD[x.g].name.toLowerCase() + ', under the rest', { hand: 1, big: 1 }))).concat(c.hold.extra.length ? [] : [row('hol:ok', 'Nothing else', 'Nothing else in the hold.', { hand: 1 })]));
    return docs;
  }
  // The books on the desk, as far as they are open on this day
  function books(R, story) {
    const L = R.laws, out = [];
    const row = (id, label, text, o) => Object.assign({ id, label, text: String(text) }, o || {});
    const rules = LAWS.filter(l => L[l.id]).map(l => row('rule:' + l.id, l.title, l.text, { rem: l.rem }));
    const bull = (R.allBull || R.bull).map(b => row('rule:' + b.id, (b.from === 'ministry' ? 'Ministry' : b.from === 'board' ? 'Harbor Board' : 'Port Office') + ' · ' + (b.time || ''), b.text, { bull: 1, gone: !R.bull.includes(b) }));
    out.push({ id: 'rules', form: 'book', title: 'Rules of the Desk', rows: bull.concat(rules), book: 1 });
    if (L.stamp || L.port) {
      const ports = W.ports.filter(p => p.id !== 'kessick').map(p => row('port:' + p.id, cn(p.c).name, p.name + (p.alt ? ' (' + p.alt + ')' : ''), { note: p.harbor ? K.plural(p.days, 'day') : 'no harbor', no: !p.harbor }));
      const offs = L.stamp ? W.offices.map(o => row('off:' + o.id, cn(o.c).name, o.name, { note: (R.closed[o.id] != null ? 'closed ' + fmtDate(R.closed[o.id], 'short') + (R.closed[o.id] > dn(1931, 9, 1) ? ' ' + ymd(R.closed[o.id])[0] : ' ' + ymd(R.closed[o.id])[0]) : 'open') + (L.pax && R.visaOff[o.id] ? ' · visas' : ''), no: R.closed[o.id] != null })) : [];
      out.push({ id: 'ports', form: 'book', title: 'Gazetteer', rows: ports, rows2: offs, book: 1 });
    }
    if (L.tariff || L.origin || L.san) out.push({ id: 'tariff', form: 'book', title: 'Tariff Book', rows: W.goods.map(g => row('tar:' + g.id, g.code, g.name + (g.perish ? ' ✱' : ''), { note: g.banned ? 'prohibited' : 'class ' + g.cls, also: (g.alias || []).join(', '), no: !!g.banned })), book: 1 });
    if (L.hands) out.push({ id: 'hands', form: 'book', title: 'Specimen Signatures', groups: W.offices.map(o => ({ head: row('hoff:' + o.id, cn(o.c).name, o.name), rows: W.officials.filter(x => x.office === o.id).map(x => row('hand:' + x.id, x.deputy ? 'deputy' : 'chief', x.name, { note: 'from ' + fmtDate(dA(x.from), 'short') + ' ' + x.from[0] + (x.until ? ' to ' + fmtDate(dA(x.until), 'short') + ' ' + x.until[0] : ''), sigName: x.name })) })), book: 1 });
    return out;
  }

  // =========================================================================
  // A shift: the ships of one day, with the bulletins between them
  // =========================================================================
  const DIFF = [{ name: 'Relaxed', clock: 0, fraud: 0.45 }, { name: 'Normal', clock: 1.6, fraud: 0.5 }, { name: 'Hard', clock: 1.05, fraud: 0.55 }];
  // kinds of fault, by the day they may first appear
  const KIND_DAY = { wsum: 1, nsum: 1, shipname: 2, permexp: 2, permlate: 3, officeclosed: 3, officeforeign: 3, noharbor: 4, voyage: 4, master: 5, crewextra: 5, crewdup: 6, crewshort: 6, origincert: 7, sanmissing: 7, sanexp: 8, sanport: 8, invmath: 9, invsum: 9, invqty: 9, tariff: 10, tariffban: 10, invweight: 10, landed: 10, regflag: 11, overload: 11, built: 12, yard: 12, signature: 13, signleft: 13, ink: 14, sealnum: 15, sealport: 15, draft: 16, holdextra: 16, embargo: 6, needdoc: 8, quarantine: 20, transit: 19, visa: 25, souls: 26 };
  const KINDS = Object.keys(KIND_DAY);
  const kindsFor = day => KINDS.filter(k => KIND_DAY[k] <= day);
  // the newest kinds come more often on the day they come
  function dayKinds(day) { const all = kindsFor(day), fresh = all.filter(k => KIND_DAY[k] >= day - 1); return fresh.length ? all.concat(fresh, fresh) : all; }

  // A story day → { date, ships: [{ seed, force, set, at (arrival minute) }], bulletins: [{ after, …b }] }
  function shiftOf(day, diff) {
    const sd = S.days[day - 1], date = storyDate(day), n = sd.ships, ships = [];
    const sets = {}; (sd.set || []).forEach(s => { sets[s.at] = s; });
    for (let i = 0; i < n; i++) ships.push({ seed: 'd' + day + ':' + i + ':' + diff, set: sets[i] || null, at: 360 + Math.round(i * (sd.span || 260) / n) });
    return { day, date, ships, bulletins: bulletinsFor(day) };
  }
  // all bulletins up to this day, in order; each knows the day and ship after which it came
  function bulletinsFor(day) {
    const out = [];
    for (let d = 1; d <= day; d++) (S.days[d - 1].bulletins || []).forEach(b => { if (!b.days || d + b.days > day) out.push(Object.assign({ day: d }, b)); });
    return out;
  }
  function rulesAt(sh, i, lawDay) {
    const bs = sh.bulletins.filter(b => b.day < sh.day || b.after < i).map(b => Object.assign({}, b, { eff: resolveEff(b.eff, sh.date) }));
    const R = inForce(sh.day, sh.date, bs, lawDay);
    R.allBull = bs;
    return R;
  }
  function resolveEff(e, date) { if (!e) return e; const o = Object.assign({}, e); if (o.since && Array.isArray(o.since)) o.since = dA(o.since); return o; }
  // the case for ship i of a shift
  function caseOf(sh, i, diff, endless) {
    const s = sh.ships[i], R = rulesAt(sh, i, endless ? sh.lawDay : 0);
    const ctx = { R, kinds: endless ? sh.kinds : dayKinds(sh.day), fraud: DIFF[diff].fraud, diff, double: sh.day > 18 ? 0.18 : sh.day > 9 ? 0.08 : 0, force: s.set && s.set.force };
    const c = makeCase(s.seed, ctx);
    if (s.set) c.set = s.set.id;
    return { c, R };
  }

  // =========================================================================
  // Endless and the daily: no story, all that is known, bulletins every few ships
  // =========================================================================
  const BULL_T = [
    r => { const g = r.pick(W.goods.filter(x => !x.banned && x.cls !== 'A')), c = r.pick(['be', 'od', 'ca', 'tu', 'as', 'qu']); return { topic: 'ban-' + g.id, from: 'ministry', text: GOOD[g.id].name + ' from ' + cn(c).name + ' may not land until further notice.', eff: { ban: { good: g.id, origin: c } } }; },
    r => { const p = r.pick(harborPorts()); return { topic: 'quar-' + p.id, from: 'board', text: 'Quarantine: ships that called at ' + p.name + ' are to have their holds sealed.', eff: { quar: { port: p.id } } }; },
    r => { const f = r.pick(['ca', 'qu', 'tu', 'as']); return { topic: 'need-ori-' + f, from: 'ministry', text: cn(f).adj + '-flag ships carry a certificate of origin for all cargo.', eff: { need: { doc: 'ori', flag: f } } }; },
    r => { const f = r.pick(['be', 'ca', 'qu']); return { topic: 'rem-' + f, from: 'board', text: cn(f).adj + '-flag ships: faults to be fined are turned away instead.', eff: { remedy: { flag: f, from: 'fine', to: 'turn' } } }; },
    r => ({ topic: 'san-days', from: 'board', text: 'Sanitary certificates are good for 7 days, not 10.', eff: { sanDays: 7 } })
  ];
  function endlessShift(seed, lawDay, count) {
    const r = K.rng('customs-endless:' + seed), date = dn(1931, 12, 1) + r.int(20), ships = [], bulletins = [];
    for (let i = 0; i < count; i++) ships.push({ seed: 'e' + seed + ':' + i, set: null, at: 360 + i * 22 });
    for (let i = 3; i < count; i += 4 + r.int(3)) { const b = BULL_T[r.int(BULL_T.length)](r); b.id = 'e' + i; b.after = i - 1; b.day = 99; b.time = K.pad(7 + Math.floor(i / 3)) + ':' + K.pad((i * 17) % 60); bulletins.push(b); }
    return { day: 99, date, ships, bulletins, lawDay, kinds: kindsFor(lawDay), endless: true };
  }
  const dailyShift = key => endlessShift('daily:' + key, 26, 10);

  // =========================================================================
  // What is kept, and the story's choices
  // =========================================================================
  const START = { day: 1, money: 20, standing: 60, flags: {}, done: {}, log: [], end: null, endings: {}, read: {}, owed: 0, best: 0, d: {} };
  function clean(raw) {
    const o = JSON.parse(JSON.stringify(START));
    if (!raw || typeof raw !== 'object') return o;
    o.day = K.clamp(Math.floor(raw.day) || 1, 1, 37);
    o.money = Number.isFinite(raw.money) ? Math.round(raw.money) : 20;
    o.standing = Number.isFinite(raw.standing) ? K.clamp(Math.round(raw.standing), 0, 100) : 60;
    o.owed = K.clamp(Math.floor(raw.owed) || 0, 0, 9);
    if (raw.flags && typeof raw.flags === 'object') Object.keys(raw.flags).forEach(k => { if (/^[a-z0-9_-]{1,24}$/i.test(k) && Number.isFinite(raw.flags[k])) o.flags[k] = raw.flags[k]; });
    if (raw.done && typeof raw.done === 'object') Object.keys(raw.done).forEach(k => { const v = raw.done[k]; if (/^\d+$/.test(k) && v && typeof v === 'object') o.done[k] = { ok: v.ok | 0, n: v.n | 0, held: v.held | 0, st: K.clamp(v.st | 0, 0, 3) }; });
    if (Array.isArray(raw.log)) o.log = raw.log.filter(x => x && typeof x === 'object' && typeof x.s === 'string').slice(-500).map(x => ({ d: x.d | 0, s: String(x.s).slice(0, 40), r: REM.includes(x.r) ? x.r : 'clear', t: REM.includes(x.t) ? x.t : 'clear', k: Array.isArray(x.k) ? x.k.filter(k => KIND_DAY[k]).slice(0, 4) : [], x: x.x ? String(x.x).slice(0, 260) : undefined }));
    if (raw.end && typeof raw.end === 'string' && S && S.endings[raw.end]) o.end = raw.end;
    if (raw.endings && typeof raw.endings === 'object') Object.keys(raw.endings).forEach(k => { if (S && S.endings[k]) o.endings[k] = 1; });
    if (raw.read && typeof raw.read === 'object') Object.keys(raw.read).forEach(k => { if (/^[a-z0-9:_-]{1,30}$/i.test(k)) o.read[k] = 1; });
    o.best = Math.max(0, Math.floor(raw.best) || 0);
    if (raw.d && typeof raw.d === 'object') Object.keys(raw.d).forEach(k => { if (/^\d{4}-\d\d-\d\d$/.test(k) && raw.d[k] >= 0 && raw.d[k] <= 10) o.d[k] = raw.d[k] | 0; });
    if (o.day > 1 && !o.done[o.day - 1] && !o.end) o.day = Math.max(1, Object.keys(o.done).reduce((a, k) => Math.max(a, +k + 1), 1));
    return o;
  }
  // two devices: the one further along wins the story (a story can't be half of each); best, endings, dailies and reading are joined
  function merge(a, b) {
    const ahead = a.day !== b.day ? (a.day > b.day ? a : b) : a.log.length >= b.log.length ? a : b, o = JSON.parse(JSON.stringify(ahead));
    const other = ahead === a ? b : a;
    o.endings = Object.assign({}, a.endings, b.endings); o.read = Object.assign({}, a.read, b.read); o.best = Math.max(a.best, b.best);
    o.d = Object.assign({}, other.d, ahead.d); Object.keys(other.d).forEach(k => { o.d[k] = Math.max(o.d[k] || 0, other.d[k]); });
    return o;
  }
  // story conditions: { flag: n } at least, { '!flag': 1 } not set, money / standing / bribes
  function holds(cond, st) {
    if (!cond) return true;
    return Object.keys(cond).every(k => {
      const v = cond[k];
      if (k === 'money') return st.money >= v;
      if (k === 'poor') return st.money < v;
      if (k === 'standing') return st.standing >= v;
      if (k === 'low') return st.standing < v;
      if (k[0] === '!') return !st.flags[k.slice(1)];
      return (st.flags[k] || 0) >= v;
    });
  }
  function applyFx(fx, st) {
    if (!fx) return;
    Object.keys(fx).forEach(k => {
      const v = fx[k];
      if (k === 'money') st.money += v; else if (k === 'standing') st.standing = K.clamp(st.standing + v, 0, 100);
      else if (k[0] === '+') st.flags[k.slice(1)] = (st.flags[k.slice(1)] || 0) + v; else st.flags[k] = v;
    });
  }
  // the ending for a finished story (or a broken one): the first of the story's list whose conditions hold
  function endingFor(st, final) { return S.endingOrder.find(id => { const e = S.endings[id]; return (final ? e.final !== false : e.early) && holds(e.when, st); }) || 'inland'; }
  // pay for one ship: right decisions earn, wrong cost
  const PAY = { ok: 3, wrong: -4, held: -2 };
  // A day's end → { pay, rows } and the state moved on. o: { ok, n, held, complaints, wrong: [notices] }
  function closeDay(st, day, o) {
    const sd = S.days[day - 1], rows = [], pay = o.ok * PAY.ok + (o.n - o.ok) * PAY.wrong + o.held * PAY.held;
    rows.push(['Wages, ' + K.plural(o.ok, 'ship') + ' right', o.ok * PAY.ok]);
    if (o.n - o.ok) rows.push(['Docked, ' + K.plural(o.n - o.ok, 'error'), (o.n - o.ok) * PAY.wrong]);
    if (o.held) rows.push(['Held over to tomorrow', o.held * PAY.held]);
    const costs = sd.costs || S.costs(day);
    costs.forEach(c => rows.push([c[0], -c[1]]));
    st.money += pay - costs.reduce((s, c) => s + c[1], 0);
    st.standing = K.clamp(st.standing + o.ok - (o.n - o.ok) * 3 - o.held * 2 - (o.complaints || 0), 0, 100);
    st.owed = st.money < 0 ? st.owed + 1 : 0;
    st.done[day] = { ok: o.ok, n: o.n, held: o.held, st: o.n ? (o.ok === o.n && !o.held ? 3 : o.ok >= o.n * 0.75 ? 2 : 1) : 1 };
    st.day = day + 1;
    return rows;
  }
  // a story ends early: evicted (three days owing), or sent inland (standing gone)
  function brokeOff(st) { if (st.owed >= 3) return 'evicted'; if (st.standing <= 10 && st.day > 6) return 'inland'; return null; }

  const Game = { W: () => W, S: () => S, dn, ymd, fmtDate, storyDate, weekday, LAWS, inForce, makeCase, judge, truth, strongest, papers, books, MUT, KIND_DAY, KINDS, kindsFor, dayKinds, shiftOf, rulesAt, caseOf, bulletinsFor, endlessShift, dailyShift, clean, merge, holds, applyFx, endingFor, closeDay, brokeOff, REM, REMNAME, DOCNAME, goodOf, portName, DIFF, PAY, num, kg };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;

  window.__customsGame = Game;
  /*UI*/
})();
