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
    embargo: { can: (c, R) => R.ban.some(b => calmBan(b, R)), go(c, r, d, R) { banInto(c, r, R, 'kessick'); } },
    transit: { can: (c, R) => R.ban.some(b => calmBan(b, R)) && R.laws.transit, go(c, r, d, R) { banInto(c, r, R, r.pick(['quell', 'cassary', 'skarre', 'hammervold'])); } },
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
  const calmBan = (b, R) => !b.origin || harborPorts(b.origin).some(p => !R.quar.some(q => q.port === p.id));
  function banInto(c, r, R, dest) {
    const bans = R.ban.filter(b => calmBan(b, R)), b = r.pick(bans.length ? bans : R.ban), g = b.good === '*' ? r.pick(W.goods.filter(x => !x.banned && !x.story && !(b.except || []).includes(x.id) && x.from.includes(b.origin || 'be'))) : GOOD[b.good];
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
    if (Array.isArray(raw.log)) o.log = raw.log.filter(x => x && typeof x === 'object' && typeof x.s === 'string').slice(-300).map(x => ({ d: x.d | 0, s: String(x.s).slice(0, 40), r: REM.includes(x.r) ? x.r : 'clear', t: REM.includes(x.t) ? x.t : 'clear', k: Array.isArray(x.k) ? x.k.filter(k => KIND_DAY[k]).slice(0, 4) : [], x: x.x ? String(x.x).slice(0, 200) : undefined }));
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
      if (k === 'owed') return st.owed >= v;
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
  const PAY = { ok: 4, wrong: -3, soft: -1, held: -2 };
  // A day's end → { pay, rows } and the state moved on. o: { ok, n, held, complaints, wrong: [notices] }
  function closeDay(st, day, o) {
    const sd = S.days[day - 1], rows = [], wr = o.soft ? PAY.soft : PAY.wrong, pay = o.ok * PAY.ok + (o.n - o.ok) * wr + o.held * PAY.held;
    rows.push(['Wages, ' + K.plural(o.ok, 'ship') + ' right', o.ok * PAY.ok]);
    if (o.n - o.ok) rows.push(['Docked, ' + K.plural(o.n - o.ok, 'error'), (o.n - o.ok) * wr]);
    if (o.held) rows.push(['Held over to tomorrow', o.held * PAY.held]);
    const costs = sd.costs || S.costs(day);
    costs.forEach(c => rows.push([c[0], -c[1]]));
    st.money += pay - costs.reduce((s, c) => s + c[1], 0);
    st.standing = K.clamp(st.standing + o.ok - (o.n - o.ok) * (o.soft ? 2 : 5) - o.held * 2 - (o.complaints || 0), 0, 100);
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
  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('customs.css');
  const ID = 'customs';
  const KNAME = { wsum: 'weights don’t add up', nsum: 'packages don’t add up', shipname: 'another ship’s name', permexp: 'permit expired', permlate: 'permit written at sea', officeclosed: 'stamp of a closed office', officeforeign: 'stamped in the wrong country', noharbor: 'port with no harbor', voyage: 'voyage too fast', master: 'another master', crewshort: 'a hand missing', crewextra: 'an extra hand', crewdup: 'a name twice', origincert: 'wrong or missing origin', sanmissing: 'no sanitary certificate', sanexp: 'sanitary certificate too old', sanport: 'sanitary from another port', invmath: 'invoice line wrong', invsum: 'invoice total wrong', invqty: 'invoice counts fewer', landed: 'invoice counts more', invweight: 'invoice weight differs', tariff: 'goods under a cheaper code', tariffban: 'a prohibited good renamed', regflag: 'false flag', overload: 'more cargo than burden', built: 'surveyed before built', yard: 'built nowhere near the sea', signature: 'a signature not on file', signleft: 'signed after leaving office', ink: 'wet ink on an old paper', sealnum: 'hold seal number differs', sealport: 'sealed where it never called', draft: 'heavier than declared', holdextra: 'goods hidden in the hold', embargo: 'banned by bulletin', transit: 'banned, but in transit', quarantine: 'called at a quarantined port', needdoc: 'a paper the bulletin requires', visa: 'a passenger without a good visa', souls: 'more souls than listed' };
  const STAMPS = [['clear', 'Clear', 'papers in order'], ['fine', 'Fine', 'a figure or code is wrong'], ['seal', 'Seal the hold', 'may not land, may stay'], ['turn', 'Turn away', 'papers missing or invalid'], ['seize', 'Seize', 'forgery or smuggling']];
  const INK = { od: '#34408f', be: '#b02e28', ca: '#2a7653', tu: '#26272b', as: '#1b6c86', qu: '#5c3d8c', pilot: '#555', hold: '#555', book: '#333' };
  const CREST = {
    key: '<circle cx="9" cy="12" r="4.2"/><path d="M13 12h8M18 12v3M21 12v2.5"/>',
    heron: '<path d="M7 21l3-7M10 14c-1-4 1-7 4-7 1.5 0 2.5 1 2.5 2.2L20 9l-3.5 1.4c-.4 1.8-2 3.2-4 3.6M10 14l5-1M9 21h5"/>',
    ring: '<circle cx="12" cy="5" r="1.4"/><circle cx="17.5" cy="7.6" r="1.4"/><circle cx="18.8" cy="13.6" r="1.4"/><circle cx="15" cy="18.4" r="1.4"/><circle cx="9" cy="18.4" r="1.4"/><circle cx="5.2" cy="13.6" r="1.4"/><circle cx="6.5" cy="7.6" r="1.4"/>',
    tower: '<path d="M8 21V9h8v12M7 9V5h2v2h2V5h2v2h2V5h2v4M11 21v-4h2v4M10.5 12h3"/>',
    sun: '<circle cx="12" cy="12" r="3.6"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
    gate: '<path d="M5 21V10a7 7 0 0 1 14 0v11M9 21v-9h6v9M5 21h14M12 12v9"/>',
    pilot: '<path d="M12 3v18M7 7l5-4 5 4M5 15a7 7 0 0 0 14 0"/>',
    hold: '<path d="M4 8h16v12H4zM4 8l3-4h10l3 4M10 12h4"/>',
    book: '<path d="M12 6.5C10 5 7.5 4.5 4 4.5v13.5c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2V4.5c-3.5 0-6 .5-8 2zM12 6.5V20"/>'
  };
  const crest = (k, cls) => '<svg class="cu-crest' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (CREST[k] || CREST.book) + '</svg>';
  const SKINS = ['#f1d3bc', '#e6bc98', '#d39b74', '#b97f5a', '#8f5c3e', '#6e4530'], HAIRS = ['#1f1a16', '#3d2a1e', '#6b4a2f', '#a57a4a', '#c9b38a', '#8c8a86', '#dedad2', '#9a3e1e'];

  function open() {
    const F = K.panel({
      id: ID, title: '🛃 Customs at Dawn', game: true, sound: true, size: [1000, 720],
      html: `
        <div class="cu-win"><canvas class="cu-sky" role="img" aria-label="The harbor"></canvas>
          <div class="cu-say" hidden><b></b><span></span></div></div>
        <div class="cu-tabs" role="tablist" aria-label="Papers"></div>
        <div class="ck-stage cu-desk"><div class="cu-pane" data-pane="0"></div><div class="cu-pane" data-pane="1" hidden></div><div class="cu-stampfx" aria-hidden="true"></div></div>
        <div class="cu-notes" aria-label="Faults found"></div>
        <div class="cu-queue" aria-label="Ships of the day"></div>
        <div class="ck-bar">
          <button class="ck-tool" data-act="two">${K.icon('layers')}<span>Two papers</span></button>
          <button class="ck-tool" data-act="ask">${K.icon('help')}<span>Ask</span></button>
          <button class="ck-tool" data-act="inspect">${K.icon('search')}<span>Inspect</span></button>
          <button class="ck-tool go" data-act="stamp">${K.icon('check')}<span>Stamp</span></button>
        </div>
        <svg class="cu-thread" aria-hidden="true"></svg>
        <div class="cu-talk" hidden></div>`,
      head: [{ id: 'journal', icon: 'book', title: 'Journal', run: () => journal() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        G && G.m === 'story' ? { label: D.state.d[K.dayKey()] != null ? 'Daily shift: done' : 'Daily shift', icon: 'calendar', run: () => startDaily() } : { label: D.state.end ? 'The story' : 'Back to the story', icon: 'left', run: () => startStory() },
        G && G.m !== 'endless' ? { label: 'Endless watch', icon: 'restart', run: () => startEndless() } : null,
        { label: 'Rules of the desk', icon: 'list', run: () => showDoc('rules') },
        { label: 'Ambience', icon: 'note', on: !!P.amb, run: () => { P.set('amb', P.amb ? 0 : 1); ambience(); } }],
      help: S.help, helpTitle: 'How the desk works',
      layout, save, pause: () => { paused = true; ambience(); }, resume: () => { paused = false; ambience(); tickStart(); },
      back: () => { if (pick) { pick = null; render(); return true; } if (talkQ.length) { endTalk(); return true; } return false; },
      keys(k) {
        if (k === 'ArrowRight' || k === 'ArrowLeft') { stepTab(k === 'ArrowRight' ? 1 : -1); return true; }
        if (/^[1-9]$/.test(k)) { const t = tabs()[+k - 1]; if (t) { showDoc(t.id); } return true; }
        const act = { s: 'stamp', a: 'ask', i: 'inspect', t: 'two' }[k];
        if (act) { acts[act](); return true; }
        if ((k === 'Enter' || k === ' ') && talkQ.length) { nextTalk(); return true; }
        return false;
      },
      close: () => { stopAmb(); }
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean, merge }), () => { hud(); });
    const P = K.prefs(ID, { diff: 1, big: 0, left: 0, amb: 1, game: null, side: null, last: 'story' });
    const C = F.canvas(F.q('.cu-sky')), sky = F.loop(drawSkyLoop, false);
    const tabsEl = F.q('.cu-tabs'), panes = F.qa('.cu-pane'), notesEl = F.q('.cu-notes'), thread = F.q('.cu-thread'), talkEl = F.q('.cu-talk'), sayEl = F.q('.cu-say');
    let G = null, sh = null, cs = null, R = null, docs = [], pick = null, paused = false, clockT = null, anim = { t0: 0, ship: 0, gull: 0 }, talkQ = [], talkDone = null, ring = 0;
    const today = K.dayKey();
    F.root.classList.toggle('cu-big', !!P.big); F.root.classList.toggle('cu-left', !!P.left);

    // ---------------------------------------------------------------- the game at hand
    function fresh(m, o) {
      return Object.assign({ m, day: 1, key: '', seed: '', i: 0, clock: 330, res: [], cur: null, stage: 'shift', held: 0, comp: 0, err: 0, talk: null, fx: 0, evening: 0 }, o || {});
    }
    function startStory() {
      if (D.state.end) { G = fresh('endless', { seed: 'after:' + K.uid(), day: 99 }); begin(); F.coach('The story is told. The harbor still runs: an endless watch.', 'after'); return; }
      const was = P.game;
      G = was && was.m === 'story' && (was.day === D.state.day || (was.stage === 'evening' && was.day === D.state.day - 1)) ? was : fresh('story', { day: D.state.day });
      begin();
    }
    function startDaily() { const was = P.side; G = was && was.m === 'daily' && was.key === today ? was : fresh('daily', { key: today, day: 99 }); begin(); }
    function startEndless() { const was = P.side; G = was && was.m === 'endless' ? was : fresh('endless', { seed: K.uid(), day: 99 }); begin(); }
    function shiftNow() {
      if (G.m === 'story') return shiftOf(G.day, P.diff);
      if (G.m === 'daily') return dailyShift(G.key);
      return endlessShift(G.seed, K.clamp(D.state.end ? 26 : D.state.day, 9, 26), 400);
    }
    function begin() {
      sh = shiftNow(); pick = null; F.unsheet(); endTalk(true);
      if (G.cur && G.cur.stamped) { G.i++; G.cur = null; }
      if (G.stage === 'evening') { loadCase(true); evening(); return; }
      if (G.i >= sh.ships.length) { loadCase(true); dayDone(); return; }
      loadCase();
      if (G.m === 'story' && !G.fx) { G.fx = 1; morningFx(); }
      if (G.m === 'story' && G.talk == null) G.talk = 0;
      if (G.m === 'story' && G.talk >= 0) talk(S.days[G.day - 1].morning || [], G.talk, () => { G.talk = -1; save(); coachNow(); }, k => { G.talk = k; save(); });
      else coachNow();
      save(); tickStart(); ambience();
    }
    function morningFx() { (S.days[G.day - 1].fx || []).forEach(x => { if (holds(x.when, D.state)) applyFx(x.fx, D.state); }); D.save(); }
    function save() { if (!G) return; if (G.m === 'story') P.set('game', G); else P.set('side', G); P.set('last', G.m === 'story' ? 'story' : 'side'); }

    // ---------------------------------------------------------------- one ship
    function loadCase(quiet) {
      const i = Math.min(G.i, sh.ships.length - 1), s = sh.ships[i];
      ({ c: cs, R } = caseOf(sh, i, P.diff, sh.endless));
      cs.setInfo = s.set || null;
      if (!G.cur || G.cur.n !== i) {
        G.cur = { n: i, t0: Math.max(G.clock, s.at), cited: [], asked: [], view: {}, insp: 0, tab: 'man', tab2: '', two: F.root.classList.contains('ck-wide') && F.w >= 860 ? 1 : 0, offer: '', at: s.at, hello: 0 };
        if (G.clock < s.at) G.clock = s.at;
        anim.ship = performance.now(); anim.leave = 0;
      }
      if (G.clock < 330) G.clock = 330;
      buildDocs(); render(); hud(); drawSky();
      if (quiet) { G.cur.hello = 1; G.cur.stamped = G.cur.stamped || ((G.res[G.res.length - 1] || {}).r) || 'clear'; render(); }
      else if (!G.cur.hello) { G.cur.hello = 1; say(cs.setInfo && cs.setInfo.hello ? whoName(cs.setInfo.who) : cs.captain, cs.setInfo && cs.setInfo.hello ? cs.setInfo.hello : helloLine()); F.play('pop'); horn(); }
      else say(cs.setInfo ? whoName(cs.setInfo.who) : cs.captain, G.cur.last || helloLine());
    }
    const whoName = w => (S.cast[w] && S.cast[w].name) || w;
    function fill(t) { const g = GOOD(cs.man.lines[0].g); return t.replace(/\{ship\}/g, cs.ship).replace(/\{port\}/g, portName(cs.man.origin, 'en')).replace(/\{goods\}/g, g.name); }
    const GOOD = id => Game.W().goods.find(g => g.id === id);
    function helloLine() { const r = K.rng(cs.seed + ':hi'); return fill(r.pick(S.hello[cs.flag] || S.hello.od)); }
    function view() { return { dis: G.cur.view.dis, lnd: G.cur.view.lnd, hol: G.cur.view.hol }; }
    function buildDocs() {
      docs = papers(cs, R, view()).concat(books(R));
      const si = cs.setInfo;
      if (si && si.label) docs[0].table.rows[0][0].text = si.label;
      if (si && si.hold && G.cur.view.hol) { const h = docs.find(d => d.id === 'hol'); if (h) h.rows.push({ id: 'hol:story', label: 'Note', text: si.hold, hand: 1, big: 1 }); }
    }
    const tabs = () => docs;
    // faults as the desk sees them now (asked papers included, the hold only once inspected)
    const seen = () => judge(cs, R, view());

    // ---------------------------------------------------------------- the papers, drawn
    const esc = K.esc;
    function factBtn(r, extra) {
      if (r.dead) return '<span class="cu-f dead' + (extra || '') + '">' + esc(r.text) + '</span>';
      const on = pick === r.id, cited = citedIds().has(r.id);
      return '<button type="button" class="cu-f' + (r.big ? ' big' : '') + (r.mono ? ' mono' : '') + (r.hand ? ' hand' : '') + (on ? ' sel' : '') + (cited ? ' cited' : '') + (r.no ? ' neg' : '') + (r.gone ? ' gone' : '') + (extra || '') + '" data-f="' + esc(r.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        (r.label ? '<span class="l">' + esc(r.label) + '</span>' : '') + '<span class="v">' + esc(r.text) + '</span>' + (r.note ? '<span class="n">' + esc(r.note) + '</span>' : '') + (r.also ? '<span class="a">also ' + esc(r.also) + '</span>' : '') + (r.rem ? '<span class="rm">' + esc(r.rem) + '</span>' : '') + '</button>';
    }
    function stampSvg(r, f) {
      const ink = INK[f] || '#333', name = String(r.text).toUpperCase(), rot = (K.hash(r.text + r.date) % 23) - 11, id = 'cp' + K.hash(r.text).toString(36);
      return '<button type="button" class="cu-f cu-stamp' + (pick === r.id ? ' sel' : '') + (citedIds().has(r.id) ? ' cited' : '') + '" data-f="' + r.id + '" aria-label="Stamp: ' + esc(r.text) + ', ' + esc(r.date) + '" aria-pressed="' + (pick === r.id) + '">' +
        '<svg viewBox="0 0 120 120" style="transform:rotate(' + rot + 'deg);color:' + ink + '"><defs><path id="' + id + '" d="M60 60m-43 0a43 43 0 1 1 86 0a43 43 0 1 1-86 0"/></defs>' +
        '<circle cx="60" cy="60" r="55" fill="none" stroke="currentColor" stroke-width="3.5"/><circle cx="60" cy="60" r="34" fill="none" stroke="currentColor" stroke-width="1.6"/>' +
        '<text font-size="11" fill="currentColor" font-weight="700" letter-spacing="' + (name.length > 20 ? 0.4 : 1) + '"><textPath href="#' + id + '" startOffset="50%" text-anchor="middle">' + esc(name) + '</textPath></text>' +
        '<text x="60" y="58" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">' + esc(r.date) + '</text><path d="M38 66h44" stroke="currentColor" stroke-width="1.2"/><text x="60" y="82" text-anchor="middle" font-size="10.5" fill="currentColor" letter-spacing="1.5">PASSED</text></svg></button>';
    }
    function sigBtn(r) {
      return '<button type="button" class="cu-f cu-sig' + (r.fresh ? ' wet' : '') + (pick === r.id ? ' sel' : '') + (citedIds().has(r.id) ? ' cited' : '') + '" data-f="' + r.id + '" aria-pressed="' + (pick === r.id) + '" aria-label="Signed ' + esc(r.text) + (r.fresh ? ', the ink still wet' : '') + '"><span class="l">Signed</span><span class="v">' + esc(r.text) + '</span>' + (r.fresh ? '<i class="smear"></i>' : '') + '</button>';
    }
    function paperHtml(d) {
      const ctry = Game.W().countries[d.form], cls = 'cu-paper t-' + d.id + ' f-' + d.form + (d.small ? ' small' : '') + (d.book ? ' book' : '');
      let h = '<article class="' + cls + '" data-doc="' + d.id + '">';
      if (d.book) h += '<header><span class="cr">' + crest('book') + '</span><div><b>' + esc(d.title) + '</b><small>Customs House, Kessick · ' + fmtDate(R.date, 'long') + '</small></div></header>';
      else if (ctry) h += '<header><span class="cr">' + crest(ctry.crest) + '</span><div><small>' + esc(ctry.long) + '</small><b>' + esc(d.firm || d.title) + '</b>' + (d.firm ? '<small>' + esc(d.title) + '</small>' : '') + '</div>' + (d.no ? '<em>' + esc(d.no) + '</em>' : '') + '</header>';
      else h += '<header><span class="cr">' + crest(d.form) + '</span><div><small>' + (d.form === 'pilot' ? 'Kessick Pilotage' : 'Kessick Customs · holds') + '</small><b>' + esc(d.title) + '</b></div></header>';
      h += '<div class="body">';
      if (d.id === 'rules') {
        const bull = d.rows.filter(r => r.bull), laws = d.rows.filter(r => !r.bull);
        if (bull.length) h += '<h4>Bulletins</h4><div class="wire">' + bull.slice().reverse().map(r => factBtn(r, ' tape')).join('') + '</div>';
        h += '<h4>The book</h4>' + laws.map(r => factBtn(r, ' law')).join('');
      } else if (d.id === 'ports') {
        h += '<h4>Ports</h4><div class="grid g-ports">' + d.rows.map(r => factBtn(r)).join('') + '</div>';
        if (d.rows2 && d.rows2.length) h += '<h4>Offices</h4><div class="grid g-offs">' + d.rows2.map(r => factBtn(r)).join('') + '</div>';
      } else if (d.id === 'tariff') {
        h += '<div class="grid g-tar">' + d.rows.map(r => factBtn(r)).join('') + '</div><p class="foot">✱ perishable: sanitary certificate needed. Class C: certificate of origin.</p>';
      } else if (d.id === 'hands') {
        h += d.groups.map(g => '<section>' + factBtn(g.head, ' head') + g.rows.map(r => factBtn(Object.assign({}, r, { text: r.text }), ' spec')).join('') + '</section>').join('');
      } else {
        if (!d.onlyTable) h += '<div class="rows">' + d.rows.map(r => factBtn(r)).join('') + '</div>';
        if (d.table) {
          const t = d.table;
          h += '<div class="tbl c' + t.head.length + '">' + t.head.map(x => '<span class="th">' + esc(x) + '</span>').join('') + t.rows.map((rr, i) => rr.map(r => factBtn(r, ' cell')).join('') + (t.sub ? '<div class="sub">' + t.sub[i].map(r => factBtn(r, ' cell')).join('') + '</div>' : '')).join('') + (t.foot ? t.foot.map(r => factBtn(r, ' cell foot')).join('') : '') + '</div>';
        }
        if (d.stamp || d.sig) h += '<div class="seal">' + (d.sig ? sigBtn(d.sig) : '') + (d.stamp ? stampSvg(d.stamp, Game.W().offices.find(o => o.id === d.stamp.office).c) : '') + '</div>';
      }
      const st = G.res && d.id === 'man' && G.cur && G.cur.stamped ? '<div class="cu-mark m-' + G.cur.stamped + '">' + esc(REMNAME[G.cur.stamped]) + '</div>' : '';
      return h + '</div>' + st + '</article>';
    }
    let lastPane = 0;
    function render() {
      const cur = G.cur, t1 = docs.find(d => d.id === cur.tab) ? cur.tab : 'man', t2 = cur.two ? (docs.find(d => d.id === cur.tab2) ? cur.tab2 : (docs[1] || docs[0]).id) : '';
      cur.tab = t1; cur.tab2 = t2;
      const showing = [t1, t2];
      const pickDoc = pick ? pick.split(':')[0] : '';
      const docOf = id => { const p = id.split(':')[0]; return ({ rule: 'rules', port: 'ports', off: 'ports', tar: 'tariff', hand: 'hands', hoff: 'hands' })[p] || p; };
      const citedDocs = new Set([...citedIds()].map(docOf));
      tabsEl.innerHTML = docs.map((d, i) => '<button type="button" role="tab" class="cu-tab' + (d.book ? ' bk' : '') + ' f-' + d.form + (showing.includes(d.id) ? ' on' : '') + (docOf(pick || '-') === d.id ? ' pin' : '') + (citedDocs.has(d.id) ? ' hit' : '') + (d.fresh ? ' new' : '') + '" data-tab="' + d.id + '" aria-selected="' + showing.includes(d.id) + '">' + esc(d.book ? d.title.replace('Rules of the Desk', 'Rules').replace('Specimen Signatures', 'Hands').replace('Tariff Book', 'Tariff') : DOCNAME[d.id] || d.title) + '</button>').join('');
      panes[0].innerHTML = paperHtml(docs.find(d => d.id === t1));
      panes[1].hidden = !cur.two;
      F.root.classList.toggle('cu-two', !!cur.two);
      if (cur.two) panes[1].innerHTML = paperHtml(docs.find(d => d.id === t2));
      panes.forEach((p, i) => p.classList.toggle('act', !!cur.two && i === lastPane));
      F.q('[data-act="two"]').setAttribute('aria-pressed', cur.two ? 'true' : 'false');
      notes();
      F.later(strings, 0);
      void pickDoc;
    }
    function citedIds() { const s = new Set(); if (G && G.cur) G.cur.cited.forEach(c => { s.add(c.a); s.add(c.b); }); return s; }
    function notes() {
      const live = seen(), cur = G.cur;
      notesEl.innerHTML = cur.cited.length ? cur.cited.map((c, i) => { const f = live.find(x => x.kind === c.k); const settled = !f; return '<button type="button" class="cu-note' + (settled ? ' ok' : '') + (cur.asked.includes(c.k) ? ' asked' : '') + '" data-note="' + i + '">' + (settled ? K.icon('check') : '<i class="pin"></i>') + '<span>' + esc(settled ? 'Settled: ' + KNAME[c.k] : KNAME[c.k]) + '</span>' + (settled || cur.asked.includes(c.k) ? '' : K.icon('help')) + '</button>'; }).join('') : '<span class="cu-hint">' + (pick ? 'Now the fact that disagrees with it' : 'Tap two facts that disagree') + '</span>';
      F.q('[data-act="ask"]').disabled = !cur.cited.some(c => !cur.asked.includes(c.k)) || !!cur.stamped;
      F.q('[data-act="inspect"]').disabled = !!cur.insp || !!cur.stamped;
      F.q('[data-act="stamp"]').disabled = !!cur.stamped;
    }
    // the red strings between facts that were tied
    function strings() {
      if (!F.open) return;
      const R0 = F.root.getBoundingClientRect(), out = [];
      const where = id => {
        const el = F.root.querySelector('.cu-pane:not([hidden]) [data-f="' + CSS.escape(id) + '"]');
        if (el) { const r = el.getBoundingClientRect(), pr = el.closest('.cu-pane').getBoundingClientRect(); if (r.bottom > pr.top + 4 && r.top < pr.bottom - 4) return [r.left + Math.min(r.width - 8, 18) - R0.left, r.top + r.height / 2 - R0.top]; }
        const p = id.split(':')[0], d = ({ rule: 'rules', port: 'ports', off: 'ports', tar: 'tariff', hand: 'hands', hoff: 'hands' })[p] || p, t = tabsEl.querySelector('[data-tab="' + d + '"]');
        if (t) { const r = t.getBoundingClientRect(), tr = tabsEl.getBoundingClientRect(); const x = K.clamp(r.left + r.width / 2, tr.left + 6, tr.right - 6); return [x - R0.left, r.bottom - 4 - R0.top]; }
        return null;
      };
      const line = (a, b, cls) => { const p = where(a), q = where(b); if (!p || !q) return; const mx = (p[0] + q[0]) / 2, my = Math.max(p[1], q[1]) + 18 + Math.abs(p[0] - q[0]) * 0.08; out.push('<path class="' + cls + '" d="M' + p[0] + ' ' + p[1] + 'Q' + mx + ' ' + my + ' ' + q[0] + ' ' + q[1] + '"/><circle class="tack" cx="' + p[0] + '" cy="' + p[1] + '" r="3.4"/><circle class="tack" cx="' + q[0] + '" cy="' + q[1] + '" r="3.4"/>'); };
      G.cur.cited.forEach(c => line(c.a, c.b, 'str'));
      if (flying) line(flying[0], flying[1], 'str fly' + (flying[2] ? '' : ' no'));
      thread.setAttribute('viewBox', '0 0 ' + R0.width + ' ' + R0.height);
      thread.innerHTML = out.join('');
    }
    let flying = null;

    // ---------------------------------------------------------------- touching facts
    F.on(F.q('.cu-desk'), 'click', e => {
      const b = e.target.closest('[data-f]'); if (!b) return;
      const pane = b.closest('.cu-pane'); if (pane) lastPane = +pane.dataset.pane;
      touch(b.dataset.f);
    });
    F.on(tabsEl, 'click', e => { const b = e.target.closest('[data-tab]'); if (b) showDoc(b.dataset.tab); });
    F.on(notesEl, 'click', e => { const b = e.target.closest('[data-note]'); if (b) ask(G.cur.cited[+b.dataset.note]); });
    F.on(talkEl, 'click', e => { if (e.target.closest('[data-x]')) endTalk(); else nextTalk(); });
    F.on(sayEl, 'click', () => { sayEl.classList.toggle('open'); });
    panes.forEach(p => F.on(p, 'scroll', () => { if (!sraf) sraf = requestAnimationFrame(() => { sraf = 0; strings(); }); }, { passive: true }));
    let sraf = 0;
    // a sideways swipe on a paper goes to the next one
    panes.forEach(p => {
      let st = null;
      F.on(p, 'pointerdown', e => { st = { x: e.clientX, y: e.clientY, t: performance.now() }; }, { passive: true });
      F.on(p, 'pointerup', e => { if (!st) return; const dx = e.clientX - st.x, dy = e.clientY - st.y; if (Math.abs(dx) > 60 && Math.abs(dy) < 45 && performance.now() - st.t < 600) { lastPane = +p.dataset.pane; stepTab(dx < 0 ? 1 : -1); } st = null; }, { passive: true });
      F.on(p, 'pointercancel', () => { st = null; });
    });
    function showDoc(id) {
      if (!docs.find(d => d.id === id)) return;
      const cur = G.cur;
      if (cur.two && lastPane === 1) { if (cur.tab === id) cur.tab = cur.tab2; cur.tab2 = id; } else { if (cur.two && cur.tab2 === id) cur.tab2 = cur.tab; cur.tab = id; }
      const d = docs.find(x => x.id === id); if (d) d.fresh = 0;
      F.play('card'); render(); scrollTabIntoView(id); save();
      const el = panes[cur.two ? lastPane : 0]; el.scrollTop = 0;
      if (id === 'ports' || id === 'rules' || id === 'tariff' || id === 'hands') F.coach.done();
    }
    function scrollTabIntoView(id) { const t = tabsEl.querySelector('[data-tab="' + id + '"]'); if (t && t.scrollIntoView) try { t.scrollIntoView({ block: 'nearest', inline: 'center', behavior: K.still() ? 'auto' : 'smooth' }); } catch (e) {} }
    function stepTab(d) { const list = docs.map(x => x.id), at = G.cur.two && lastPane === 1 ? G.cur.tab2 : G.cur.tab, i = list.indexOf(at); showDoc(list[(i + d + list.length) % list.length]); slide(d); }
    function slide(d) { if (K.still()) return; const el = panes[G.cur.two ? lastPane : 0].firstElementChild; if (!el) return; el.animate([{ transform: 'translateX(' + d * 40 + 'px)', opacity: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
    function touch(id) {
      if (G.cur.stamped) return;
      if (!pick) { pick = id; F.play('tap'); F.buzz(5); render(); return; }
      if (pick === id) { pick = null; render(); return; }
      const a = pick, b = id; pick = null;
      const live = seen(), hit = live.find(f => f.pairs.some(p => (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a)));
      if (hit && !G.cur.cited.some(c => c.k === hit.kind)) {
        G.cur.cited.push({ k: hit.kind, a, b }); F.play('pick', { up: 3 }); F.buzz(12); flash('Tied: ' + KNAME[hit.kind]);
        F.coach.done(); if (G.m === 'story' && G.day === 1) F.later(() => F.coach('Now stamp it: the fault decides', 'stamp'), 400);
      } else if (hit) { flash('Already tied'); }
      else {
        const cost = P.diff === 0 ? 0 : P.diff === 2 ? 5 : 3;
        flying = [a, b, false]; F.later(() => { flying = null; strings(); }, 700);
        G.clock += cost; F.play('bad'); flash(cost ? 'These agree · ' + cost + ' min' : 'These agree');
      }
      render(); hud(); save();
    }
    function flash(t) { F.flash(t, 1300, 0.56); }

    // ---------------------------------------------------------------- the window: who says what
    function say(who, text) {
      G.cur.last = text;
      sayEl.hidden = false; sayEl.classList.remove('open');
      sayEl.querySelector('b').textContent = who; sayEl.querySelector('span').textContent = text;
      if (!K.still()) sayEl.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'ease-out' });
      F.say(who + ': ' + text);
    }
    // a story conversation, one page at a time, at the top of the desk; choices come up as a sheet
    function talk(pages, from, done, step) {
      talkQ = pages.slice(); talkAt = from || 0; talkDone = done; talkStep = step || null;
      showTalk();
    }
    let talkAt = 0, talkStep = null;
    function showTalk() {
      while (talkAt < talkQ.length && !holds(talkQ[talkAt].when, D.state)) talkAt++;
      if (talkAt >= talkQ.length) { endTalk(); return; }
      const pg = talkQ[talkAt];
      if (pg.choose) { talkEl.hidden = true; choice(pg, () => { talkAt++; if (talkStep) talkStep(talkAt); showTalk(); }); return; }
      const who = S.cast[pg.w] || S.cast.narr, last = talkAt === talkQ.length - 1;
      talkEl.hidden = false;
      talkEl.className = 'cu-talk w-' + pg.w;
      talkEl.innerHTML = (who.look ? '<canvas class="face" width="88" height="88" aria-hidden="true"></canvas>' : pg.w === 'note' ? '<span class="face ink">' + crest('book') + '</span>' : pg.w === 'letter' ? '<span class="face ink">' + K.icon('file') + '</span>' : '') +
        '<div class="tx">' + (who.name ? '<b>' + esc(who.name) + (who.role ? ' <small>' + esc(who.role) + '</small>' : '') + '</b>' : '') + '<p>' + esc(pg.t) + '</p></div>' +
        '<span class="go">' + K.icon(last ? 'check' : 'next') + '</span><button type="button" class="x" data-x="1" aria-label="Skip">' + K.icon('x') + '</button>';
      const cv = talkEl.querySelector('canvas.face'); if (cv) { const k = 2, g = cv.getContext('2d'); cv.width = 44 * k; cv.height = 44 * k; cv.style.width = cv.style.height = '44px'; g.scale(k, k); face(g, 22, 47, 40, who.look, pg.w); }
      if (!K.still()) talkEl.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' });
      F.say((who.name ? who.name + ': ' : '') + pg.t);
      if (talkStep) talkStep(talkAt);
    }
    function nextTalk() { if (!talkQ.length) return; F.play('flip'); talkAt++; showTalk(); }
    function endTalk(quiet) {
      // skipping still makes the choices: they come up one after the other
      const rest = talkQ.slice(talkAt + 1).filter(p => p.choose && holds(p.when, D.state)), cur = talkQ[talkAt];
      if (!quiet && cur && !cur.choose && rest.length) { talkAt = talkQ.indexOf(rest[0]); showTalk(); return; }
      talkQ = []; talkEl.hidden = true; talkEl.innerHTML = '';
      const d = talkDone; talkDone = null; talkStep = null;
      if (d && !quiet) d();
    }
    function choice(pg, done) {
      const who = S.cast[pg.w] || S.cast.narr, opts = pg.choose.filter(o => holds(o.when, D.state));
      F.sheet({ title: who.name || 'A choice', stay: true, mid: true, cls: 'cu-choice', html: '<p class="cu-story">' + esc(pg.t) + '</p>',
        buttons: opts.map((o, i) => ({ label: o.l, go: i === 0, run: () => { applyFx(o.fx, D.state); D.save(); F.play('card'); F.later(() => { if (o.then && o.then.length) { const keep = { q: talkQ, at: talkAt, done: talkDone, step: talkStep }; talk(o.then, 0, () => { talkQ = keep.q; talkAt = keep.at; talkDone = keep.done; talkStep = keep.step; done(); }); } else done(); }, 60); } })) });
    }

    // ---------------------------------------------------------------- asking, inspecting
    function ask(c) {
      if (!c || G.cur.stamped) return;
      if (G.cur.asked.includes(c.k)) { flash('Asked already'); return; }
      G.cur.asked.push(c.k);
      const cost = P.diff === 0 ? 0 : 5; G.clock += cost;
      const r = K.rng(cs.seed + ':ask:' + c.k), si = cs.setInfo, port = cs.man.via && (c.k === 'crewshort' || c.k === 'landed') ? cs.man.via : cs.man.origin;
      let text = '';
      if (c.k === 'crewshort' && cs.dis) { G.cur.view.dis = 1; text = S.good.crewshort.replace('{port}', portName(cs.dis.port, 'en')); }
      else if (c.k === 'landed' && cs.lnd) { G.cur.view.lnd = 1; text = S.good.landed.replace('{port}', portName(cs.lnd.port, 'en')); }
      else text = si && si.ask && (si.ask[c.k] || si.ask.any) || fill(r.pick(S.ask[c.k] || ['…'])).replace('{port}', portName(port, 'en'));
      say(si ? whoName(si.who) : cs.captain, text);
      F.play('tap');
      if (G.cur.view.dis || G.cur.view.lnd) { buildDocs(); const nd = docs.find(d => (d.id === 'dis' && G.cur.view.dis) || (d.id === 'lnd' && G.cur.view.lnd)); if (nd) nd.fresh = 1; F.play('card'); }
      render(); hud(); save();
    }
    function inspect() {
      if (G.cur.insp || G.cur.stamped) return;
      const cost = P.diff === 0 ? 0 : P.diff === 2 ? 30 : 25, perish = cs.man.lines.some(l => GOOD(l.g).perish);
      F.sheet({ title: 'Send a man into the hold?', mid: true, html: '<p class="ck-p">Every package opened and counted. ' + (cost ? 'It takes ' + cost + ' minutes' + (perish ? ', and fruit or fish that is handled spoils.' : '.') : (perish ? 'Fruit or fish that is handled spoils.' : '')) + '</p>',
        buttons: [{ label: 'Not now' }, { label: 'Inspect', go: true, icon: 'search', run: () => {
          G.cur.insp = 1; G.cur.view.hol = 1; G.clock += cost;
          if (cs.setInfo && cs.setInfo.onInspect) { applyFx(cs.setInfo.onInspect, D.state); D.save(); }
          const found = cs.hold.extra.length || (cs.setInfo && cs.setInfo.hold);
          if (perish && !cs.hold.extra.length) { G.comp++; G.cur.spoil = 1; }
          buildDocs(); const h = docs.find(d => d.id === 'hol'); if (h) h.fresh = 1;
          say(whoName('ossian'), found ? 'You’ll want to come and see this. Or read it. Reading is drier.' : perish ? 'All as declared. And now it’s all been handled. The captain is saying words.' : 'All as declared. I got tar on my good knee for nothing.');
          F.play('thud'); render(); hud(); save(); F.later(() => showDoc('hol'), 300);
        } }] });
    }

    // ---------------------------------------------------------------- the stamp
    function stampSheet() {
      if (G.cur.stamped) return;
      const si = cs.setInfo;
      if (si && si.offer && !G.cur.offer) {
        F.sheet({ title: whoName(si.who), mid: true, stay: true, html: '<p class="cu-story">' + esc(si.offer.t) + '</p>', buttons: [{ label: si.offer.leave, run: () => { G.cur.offer = 'left'; applyFx(si.offer.no, D.state); D.save(); save(); F.later(stampSheet, 60); } }, { label: si.offer.take, go: true, run: () => { G.cur.offer = 'took'; applyFx(si.offer.fx, D.state); D.save(); F.play('coin'); save(); F.later(stampSheet, 60); } }] });
        return;
      }
      if (si && si.plea && !G.cur.pled) { G.cur.pled = 1; say(whoName(si.who), si.plea); }
      const live = seen().filter(f => G.cur.cited.some(c => c.k === f.kind));
      const s = F.sheet({ title: 'Stamp the manifest', cls: 'cu-stamps', html: '<div class="cu-stampset">' + STAMPS.map(x => '<button type="button" class="cu-rs r-' + x[0] + '" data-r="' + x[0] + '"><i>' + esc(x[1]) + '</i><small>' + esc(x[2]) + '</small></button>').join('') + '</div>' +
        '<p class="cu-cites">' + (live.length ? 'Tied: ' + live.map(f => esc(KNAME[f.kind])).join(' · ') : 'Nothing tied') + '</p>' });
      s.body.addEventListener('click', e => {
        const b = e.target.closest('[data-r]'); if (!b) return;
        const r = b.dataset.r;
        if (r !== 'clear' && !live.length) { F.flash('Tie the fault first: two facts that disagree', 1800, 0.3); F.play('bad'); return; }
        s.close(); land(r);
      });
    }
    function land(r) {
      const t = truth(cs, R), ok = r === t.rem;
      G.cur.stamped = r; G.clock += P.diff === 0 ? 0 : 3;
      const si = cs.setInfo;
      if (si && si.onStamp && si.onStamp[r]) { applyFx(si.onStamp[r], D.state); }
      const wrong = t.faults.filter(f => !(f.soft && ((f.kind === 'crewshort' && cs.dis) || (f.kind === 'landed' && cs.lnd))));
      const notice = ok ? '' : noticeFor(r, t, wrong);
      G.res.push({ s: cs.ship, r, t: t.rem, ok: ok ? 1 : 0, x: notice, k: wrong.map(f => f.kind), fish: cs.type === 'trawler' && G.clock - G.cur.at > 120 ? 1 : 0 });
      if (G.m === 'story') { D.state.log.push({ d: G.day, s: cs.ship, r, t: t.rem, k: wrong.map(f => f.kind).slice(0, 4), x: notice ? notice.replace(/<[^>]+>/g, '').slice(0, 200) : undefined }); if (D.state.log.length > 300) D.state.log.splice(0, D.state.log.length - 300); }
      D.save();
      showDoc('man');
      stampFx(r, () => {
        const bye = si && si.bye && (si.bye[r] || si.bye.any) || K.rng(cs.seed + ':bye').pick(S.bye[r]);
        say(si ? whoName(si.who) : cs.captain, bye);
        if (G.m !== 'story' && !ok) { G.err++; F.snack(notice.replace(/<[^>]+>/g, ''), null, null, 6500); }
        F.later(next, K.still() ? 600 : 1300);
      });
      render(); hud(); save();
    }
    function noticeFor(r, t, wrong) {
      if (!wrong.length) return 'Stamped “' + REMNAME[r] + '”, but the papers of <i>' + K.esc(cs.ship) + '</i> were in order.';
      const top = wrong.slice().sort((a, b) => REM.indexOf(b.rem) - REM.indexOf(a.rem))[0];
      return 'Stamped “' + REMNAME[r] + '”; it should have been “' + REMNAME[t.rem] + '”. ' + top.say + (top.by ? ' (bulletin)' : '');
    }
    function stampFx(r, done) {
      const fx = F.q('.cu-stampfx');
      F.play('thud'); stampSound(); F.buzz(20);
      if (K.still()) { done(); return; }
      fx.innerHTML = '<div class="cu-big r-' + r + '">' + esc(REMNAME[r]) + '</div>';
      const el = fx.firstChild;
      el.animate([{ transform: 'translate(-50%,-50%) scale(1.9) rotate(-14deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(0.96) rotate(-8deg)', opacity: 1, offset: 0.7 }, { transform: 'translate(-50%,-50%) scale(1) rotate(-8deg)', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.5,0,.9,.4)' });
      const paper = panes[0].firstElementChild;
      if (paper) paper.animate([{ transform: 'none' }, { transform: 'translateY(3px) scale(.995)' }, { transform: 'none' }], { duration: 180, delay: 170 });
      F.later(() => { el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }); }, 900);
      F.later(() => { fx.innerHTML = ''; done(); }, 1100);
      anim.leave = performance.now(); sky.start();
    }
    function next() {
      if (!F.open) return;
      const last = G.res[G.res.length - 1];
      if (last && last.fish) G.comp++;
      G.i++; G.cur = null; pick = null;
      if (G.m === 'endless' && G.err >= 3) { endlessOver(); return; }
      if (G.i >= sh.ships.length) { dayDone(); return; }
      loadCase(); save(); coachNow();
      // a bulletin over the wire, between two ships
      const b = sh.bulletins.find(x => (x.day === sh.day || sh.endless) && x.after === G.i - 1);
      if (b) wire(b);
    }
    function wire(b) {
      telegraph(); F.play('ring');
      const from = b.from === 'ministry' ? 'Ministry of the Interior' : b.from === 'board' ? 'Harbor Board' : 'Port Office';
      F.sheet({ title: 'Over the wire · ' + (b.time || ''), mid: true, cls: 'cu-wire', html: '<div class="cu-tape"><small>' + esc(from.toUpperCase()) + ' · KESSICK CUSTOMS</small><p>' + esc(b.text.toUpperCase()) + '</p></div>' + (R.bull.length > 1 || (R.allBull || []).length > R.bull.length ? '<p class="ck-p">The rule book has the current text.</p>' : ''),
        buttons: [{ label: 'Rules', icon: 'list', run: () => { F.later(() => showDoc('rules'), 50); } }, { label: 'Back to the desk', go: true }] });
      const d = docs.find(x => x.id === 'rules'); if (d) d.fresh = 1; render();
    }
    function coachNow() {
      if (G.m !== 'story' || talkQ.length) return;
      if (G.day === 1 && G.i === 0) F.coach('Tap two facts that disagree: a total and its lines', 'link');
      else if (G.day === 1 && G.i === 1) F.coach('Nothing wrong? Stamp it Clear', 'clear');
      else if (G.day === 2 && G.i === 0) F.coach('Swipe a paper, or tap its tab, to see the next one', 'tabs');
      else if (G.day === 3 && G.i === 0) F.coach('The books are papers too: tie a stamp to the Gazetteer', 'books');
      else if (G.day === 5 && G.i === 0) F.coach('A fault you can’t place? Ask: some have an answer', 'ask');
      else if (G.day === 16 && G.i === 0) F.coach('Heavier than its papers? Inspect the hold', 'insp');
    }

    // ---------------------------------------------------------------- a day ends
    function dayDone() {
      stopClock();
      const n = G.res.length, ok = G.res.filter(x => x.ok).length, held = G.held + Math.max(0, sh.ships.length - G.i), wrong = G.res.filter(x => !x.ok);
      if (G.m === 'daily') {
        const was = D.state.d[G.key], score = ok;
        if (was == null || score > was) { D.state.d[G.key] = score; D.save(); }
        K.daily(ID, score + '/' + sh.ships.length, { day: G.key });
        F.result({ title: 'Daily shift', stars: score >= 10 ? 3 : score >= 8 ? 2 : 1, rows: [['Right', score + '/' + sh.ships.length, was != null && score > was], ['Clock', clockText(G.clock)]], html: wrong.length ? '<div class="cu-notices">' + wrong.map(x => '<p>' + x.x + '</p>').join('') + '</div>' : '', party: score === sh.ships.length,
          buttons: [{ label: 'Share', icon: 'share', run: () => { K.share({ text: 'Customs at Dawn · daily ' + G.key + ': ' + score + '/' + sh.ships.length + ' ' + G.res.map(x => (x.ok ? '■' : '□')).join('') }); return false; } }, { label: 'The story', go: true, run: () => { F.later(startStory, 60); } }] });
        P.set('side', null); G = fresh('daily', { key: G.key, i: sh.ships.length, res: G.res }); return;
      }
      if (G.stage !== 'evening') {
        const rows = closeDay(D.state, G.day, { ok, n, held, complaints: G.comp, soft: P.diff === 0 });
        D.save();
        G.stage = 'evening'; G.evening = 0; G.ledger = { rows, ok, n, held, wrong: wrong.map(x => x.x), comp: G.comp, money: D.state.money };
        save();
      }
      evening(true);
    }
    function evening(first) {
      const L = G.ledger || { rows: [], ok: 0, n: 0, wrong: [] }, sd = S.days[G.day - 1];
      const go = () => {
        talk(sd.evening || [], G.evening || 0, () => afterEvening(), k => { G.evening = k; save(); });
        if (!talkQ.length) afterEvening();
      };
      if (!first && G.evening > 0) { go(); return; }
      const total = L.rows.reduce((s, r) => s + r[1], 0);
      F.result({ title: 'Day ' + G.day + ' · ' + sd.t, stars: D.state.done[G.day] ? D.state.done[G.day].st : 1,
        html: '<div class="cu-ledger">' + L.rows.map(r => '<p><span>' + esc(r[0]) + '</span><b class="' + (r[1] < 0 ? 'neg' : '') + '">' + (r[1] < 0 ? '−' : '+') + Math.abs(r[1]) + '</b></p>').join('') + '<p class="sum"><span>Purse</span><b class="' + (L.money < 0 ? 'neg' : '') + '">' + L.money + ' Kr</b></p></div>' +
          (L.comp ? '<p class="ck-p">' + K.plural(L.comp, 'complaint') + ' from the harbor master.</p>' : '') +
          (L.wrong.length ? '<h4 class="cu-h">Notices</h4><div class="cu-notices">' + L.wrong.map(x => '<p>' + x + '</p>').join('') + '</div>' : '') + (D.state.money < 0 ? '<p class="ck-p cu-warn">The purse is empty: ' + K.plural(D.state.owed, 'day') + ' owing to Mrs. Halvorsen.</p>' : ''),
        rows: [['Right', L.ok + '/' + L.n], ['Standing', D.state.standing]], party: L.n > 0 && L.ok === L.n, stay: true,
        buttons: [{ label: 'Evening', go: true, icon: 'next', run: () => { F.later(go, 80); } }] });
      F.play(L.ok === L.n ? 'win' : 'go');
    }
    function afterEvening() {
      const day = G.day, broke = brokeOff(D.state);
      if (broke) { ending(broke); return; }
      if (day >= S.days.length) { ending(endingFor(D.state, true)); return; }
      G = fresh('story', { day: D.state.day }); save();
      begin();
    }
    function ending(id) {
      const e = S.endings[id];
      D.state.end = id; D.state.endings[id] = 1; D.save();
      talk(e.early ? e.pages : e.pages.concat(S.after || []), 0, () => {
        F.result({ title: e.title, html: '<p class="ck-p">' + K.plural(Object.keys(D.state.endings).length, 'ending') + ' of ' + S.endingOrder.length + ' found.</p>', party: true, stay: true,
          buttons: [{ label: 'Begin again', icon: 'restart', run: () => { F.later(startOver, 60); } }, { label: 'Endless watch', go: true, run: () => { P.set('game', null); F.later(startStory, 60); } }] });
      });
    }
    function endlessOver() {
      const n = G.res.filter(x => x.ok).length, better = n > D.state.best;
      if (better) { D.state.best = n; D.save(); }
      F.result({ title: 'Three notices', rows: [['Ships right', n, better && n > 0], ['Best', D.state.best]], buttons: [{ label: 'Again', go: true, icon: 'restart', run: () => { G = fresh('endless', { seed: K.uid() }); F.later(begin, 50); } }] });
      P.set('side', null);
    }
    async function startOver() {
      const yes = await F.confirm({ title: 'Start over?', text: 'The story begins again at day 1. Endings found and dailies are kept.', ok: 'Start over', no: true });
      if (!yes) return;
      const keep = { endings: D.state.endings, d: D.state.d, best: D.state.best };
      D.state = clean(keep); D.save(); P.set('game', null); F.unsheet(); startStory();
    }

    // ---------------------------------------------------------------- the clock
    const clockText = m => { const h = Math.floor(m / 60), mm = Math.floor(m % 60); return h + ':' + K.pad(mm); };
    const endOf = () => 360 + (sh.endless ? 1e6 : (sh.ships.length ? sh.ships[sh.ships.length - 1].at - 360 : 300) + 75);
    function tickStart() {
      stopClock();
      if (!G || P.diff === 0 || G.stage === 'evening' || G.m === 'endless' && false) return;
      const per = DIFF[P.diff].clock * 1000;
      clockT = F.every(() => {
        if (paused || F.busy || F.min || talkQ.length || !G.cur || G.cur.stamped) return;
        G.clock += 1; hud();
        if (!G.cur.waited && G.cur.t0 != null && G.clock - G.cur.t0 > 35) { G.cur.waited = 1; say(cs.setInfo ? whoName(cs.setInfo.who) : cs.captain, K.rng(cs.seed + ':w').pick(S.wait)); F.play('tock'); }
        const q = queue();
        if (q >= 3 && G.clock - ring > 45) { ring = G.clock; F.play('ring'); say('Ouvrard, on the telephone', K.rng(G.clock + ':ph').pick(S.phone)); G.comp += P.diff >= 1 ? 1 : 0; }
        if (G.clock % 5 === 0) { drawSky(); save(); }
        if (!sh.endless && G.m === 'story' && G.clock >= endOf()) shiftOver();
      }, per);
    }
    function stopClock() { if (clockT) { F.stop(clockT); clockT = null; } }
    const queue = () => (sh ? sh.ships.filter((s, i) => i > G.i && s.at <= G.clock).length : 0);
    function shiftOver() {
      stopClock();
      G.held = sh.ships.length - G.i; G.i = sh.ships.length;
      F.play('lose'); say('Marta', 'Noon. The desk is closed; the rest wait for tomorrow’s tide.');
      F.later(dayDone, 900);
    }

    // ---------------------------------------------------------------- numbers at the top
    function hud() {
      if (!G || !sh) return;
      const q = queue();
      const lbl = G.m === 'story' ? 'Day ' + G.day + ' · ' + fmtDate(sh.date, 'short') : G.m === 'daily' ? 'Daily · ' + G.key.slice(5) : 'Endless · ' + K.plural(G.res.filter(x => x.ok).length, 'ship');
      hudData = { lbl, clock: clockText(G.clock), q, ship: (G.i + 1) + '/' + sh.ships.length, money: D.state.money, err: G.err };
      queueList();
      drawSky();
      C.el.setAttribute('aria-label', lbl + ', ' + hudData.clock + ', ' + K.plural(q, 'ship') + ' waiting. ' + (cs ? cs.ship + ' at the quay.' : ''));
    }
    let hudData = null, names = {};
    function shipName(i) {
      const k = (sh.endless ? sh.lawDay + ':' : sh.day + ':') + sh.ships[i].seed;
      if (!names[k]) { try { names[k] = caseOf(sh, i, P.diff, sh.endless).c.ship; } catch (e) { names[k] = '—'; } }
      return names[k];
    }
    function queueList() {
      const el = F.q('.cu-queue');
      if (!F.root.classList.contains('ck-wide') || !sh) { el.innerHTML = ''; return; }
      const from = Math.max(0, G.i - (sh.endless ? 3 : 99)), to = Math.min(sh.ships.length, G.i + (sh.endless ? 5 : 99));
      let h = '';
      for (let i = from; i < to; i++) {
        const s = sh.ships[i], r = G.res[i], cur = i === G.i;
        const st = r ? '<span class="cu-qs m-' + r.r + '">' + esc(REMNAME[r.r]) + '</span>' + (G.m !== 'story' ? (r.ok ? K.icon('check') : K.icon('x')) : '') : cur ? '<span class="cu-qs now">at the quay</span>' : i < G.i ? '<span class="cu-qs">—</span>' : s.at <= G.clock ? '<span class="cu-qs">waiting</span>' : '<span class="cu-qs">' + clockText(s.at) + '</span>';
        h += '<div class="cu-q' + (cur ? ' cur' : '') + (r ? ' done' : '') + '"><b>' + esc(i <= G.i || s.at <= G.clock + 25 ? shipName(i) : 'Ship ' + (i + 1)) + '</b>' + st + '</div>';
      }
      el.innerHTML = h;
    }

    // ---------------------------------------------------------------- settings and journal
    function settings() {
      const node = K.el('div', { class: 'cu-set' });
      const row = (label, ctl) => { const r = K.el('div', { class: 'cu-srow' }, [K.el('span', {}, label), ctl]); node.append(r); };
      node.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => { F.setSound(v); ambience(); } }));
      node.append(K.toggle({ label: 'Harbor ambience', value: !!P.amb, onChange: v => { P.set('amb', v ? 1 : 0); ambience(); } }));
      row('Difficulty', K.seg({ options: [[0, 'Relaxed'], [1, 'Normal'], [2, 'Hard']], value: P.diff, onChange: v => { P.set('diff', +v); tickStart(); hud(); } }));
      node.append(K.el('p', { class: 'ck-p cu-small' }, ['Relaxed: no clock, and the faults are plain. Hard: a faster clock, small differences, and wrong ties cost more. From the next ship on.']));
      node.append(K.toggle({ label: 'Larger print', value: !!P.big, onChange: v => { P.set('big', v ? 1 : 0); F.root.classList.toggle('cu-big', v); F.later(strings, 50); } }));
      node.append(K.toggle({ label: 'Left hand', value: !!P.left, onChange: v => { P.set('left', v ? 1 : 0); F.root.classList.toggle('cu-left', v); F.later(strings, 50); } }));
      F.sheet({ title: 'Settings', node, buttons: [{ label: 'Start over', no: true, icon: 'restart', run: () => { F.later(startOver, 60); } }, { label: 'Done', go: true }] });
    }
    function journal() {
      const st = D.state, days = Object.keys(st.done).map(Number).sort((a, b) => a - b);
      const page = { days: '', cases: '', venn: '', ends: '' };
      page.days = days.length ? days.map(d => { const sd = S.days[d - 1], x = st.done[d]; return '<details class="cu-day"><summary><b>Day ' + d + '</b> · ' + esc(sd.t) + '<span>' + x.ok + '/' + x.n + ' ' + K.stars(x.st) + '</span></summary>' + (sd.morning || []).concat(sd.evening || []).filter(p => !p.choose && holds(p.when, st)).map(p => '<p><b>' + esc((S.cast[p.w] || {}).name || '') + '</b> ' + esc(p.t) + '</p>').join('') + '</details>'; }).join('') : '<p class="ck-p">The days you work are kept here, to read again.</p>';
      const log = st.log.slice().reverse();
      page.cases = log.length ? log.map(x => '<div class="cu-case' + (x.r === x.t ? '' : ' bad') + '"><b>' + esc(x.s) + '</b><small>Day ' + x.d + ' · ' + REMNAME[x.r] + (x.r === x.t ? '' : ' · should have been ' + REMNAME[x.t]) + '</small>' + (x.k.length ? '<small>' + x.k.map(k => esc(KNAME[k])).join(' · ') + '</small>' : '') + (x.x ? '<p>' + esc(x.x) + '</p>' : '') + '</div>').join('') : '<p class="ck-p">Every ship you stamp is kept here.</p>';
      const vn = S.days.slice(0, st.day - 1 + (G && G.stage === 'evening' ? 1 : 0)).map((d, i) => d.venn && (i < 17 || st.flags.stove) ? '<p class="cu-green">' + esc(d.venn) + '<small>Day ' + (i + 1) + '</small></p>' : '').join('');
      const crates = st.log.filter(x => /Second Thought|Fidèle|Sauvage|Patience/.test(x.s)).length;
      page.venn = (vn || '<p class="ck-p">Nothing yet.</p>') + '<p class="ck-p">Purse ' + st.money + ' Kr · standing ' + st.standing + (st.flags.cratelog ? ' · the crate written down' : '') + '</p>';
      void crates;
      page.ends = S.endingOrder.map(id => '<div class="cu-end' + (st.endings[id] ? ' got' : '') + '">' + (st.endings[id] ? K.icon('check') + '<b>' + esc(S.endings[id].title) + '</b>' : K.icon('lock') + '<b>—</b>') + '</div>').join('') + '<p class="ck-p">Endless best: ' + st.best + ' ships</p>';
      let tab = 'days';
      const s = F.sheet({ title: 'Journal', full: true, html: '<div class="cu-jtabs"></div><div class="cu-jbody"></div>' });
      const seg = K.seg({ options: [['days', 'Days'], ['cases', 'Cases'], ['venn', 'Green ink'], ['ends', 'Endings']], value: tab, onChange: v => { tab = v; draw(); } });
      seg.classList.add('tabs');
      s.q('.cu-jtabs').append(seg);
      const draw = () => { s.q('.cu-jbody').innerHTML = page[tab]; };
      draw();
    }

    // ---------------------------------------------------------------- the view from the window
    function layout() {
      const w = F.q('.cu-win');
      if (!w.clientWidth) return;
      F.root.classList.toggle('cu-short', !F.root.classList.contains('ck-wide') && F.h < 540);
      C.size(w.clientWidth, w.clientHeight);
      const desk = F.q('.cu-desk');
      talkEl.style.top = desk.offsetTop + 'px'; talkEl.style.left = desk.offsetLeft + 'px'; talkEl.style.width = Math.max(200, desk.offsetWidth - 16) + 'px';
      drawSky(); F.later(strings, 0);
    }
    function drawSkyLoop(dt, t) {
      drawSky(t);
      const now = performance.now();
      if (now - anim.ship > 2600 && now - (anim.leave || 0) > 2600 && now - anim.gull > 7000) sky.stop();
    }
    let lastAct = performance.now();
    F.on(F.root, 'pointerdown keydown', () => { lastAct = performance.now(); }, { passive: true });
    F.every(() => { if (!paused && !F.min && !K.still() && P.amb && performance.now() - lastAct < 60000) { anim.gull = performance.now(); sky.start(); if (F.soundOn && P.amb && Math.random() < 0.5) gull(); } }, 21000);
    function lightAt(m) {
      const keys = [[300, ['#1c2433', '#2c3647', '#3b4659']], [360, ['#2c3a55', '#7c6a8a', '#e3a27a']], [420, ['#4d6f96', '#c7a49a', '#f3c98b']], [480, ['#6f9cc4', '#b9cfd9', '#f2e2bd']], [600, ['#7fb0d8', '#cfe1ea', '#eef0e6']], [800, ['#86b6dc', '#d4e6ef', '#f2f2ea']]];
      let a = keys[0], b = keys[keys.length - 1];
      for (let i = 0; i < keys.length - 1; i++) if (m >= keys[i][0] && m <= keys[i + 1][0]) { a = keys[i]; b = keys[i + 1]; break; }
      if (m < keys[0][0]) b = a; if (m > keys[keys.length - 1][0]) a = b;
      const k = a === b ? 0 : (m - a[0]) / (b[0] - a[0]);
      return a[1].map((c, i) => K.mix(c, b[1][i], k));
    }
    function drawSky(t) {
      if (!C.w || !G) return;
      const g = C.clear(), w = C.w, h = C.h, m = G.clock, sd = G.m === 'story' ? S.days[G.day - 1] : null, part = sd ? Math.min(5, Math.floor((G.day - 1) / 6)) : 3;
      const now = t || performance.now(), [top, mid, low] = lightAt(m), horizon = h * 0.52;
      let gr = g.createLinearGradient(0, 0, 0, horizon); gr.addColorStop(0, top); gr.addColorStop(0.7, mid); gr.addColorStop(1, low); g.fillStyle = gr; g.fillRect(0, 0, w, horizon + 1);
      // the sun climbs on the right
      const sunK = K.clamp((m - 345) / 300, 0, 1), sx = w * (0.86 - sunK * 0.18), sy = horizon - sunK * horizon * 0.85 + 6;
      const sg = g.createRadialGradient(sx, sy, 2, sx, sy, h * 0.6); sg.addColorStop(0, K.alpha('#fff2c8', 0.9)); sg.addColorStop(0.12, K.alpha('#ffd98a', 0.55)); sg.addColorStop(1, K.alpha('#ffd98a', 0)); g.fillStyle = sg; g.fillRect(0, 0, w, horizon);
      g.fillStyle = '#fff4d6'; g.beginPath(); g.arc(sx, sy, Math.max(5, h * 0.06), 0, 7); g.fill();
      // the south bank, low and blue, lamps still lit in the dark
      g.fillStyle = K.mix(mid, '#2d3a48', 0.55); g.beginPath(); g.moveTo(0, horizon);
      for (let x = 0; x <= w; x += 8) g.lineTo(x, horizon - 5 - Math.abs(Math.sin(x * 0.013) * 7 + Math.sin(x * 0.041) * 3));
      g.lineTo(w, horizon); g.fill();
      if (m < 410) { g.fillStyle = K.alpha('#ffcf7a', K.clamp((410 - m) / 50, 0, 1)); for (let i = 0; i < 9; i++) { const x = (K.hash('lamp' + i) % 1000) / 1000 * w; g.fillRect(x, horizon - 6 - (i % 3), 1.6, 1.6); } }
      // the water
      gr = g.createLinearGradient(0, horizon, 0, h); gr.addColorStop(0, K.mix(low, '#3d5d6e', 0.6)); gr.addColorStop(1, '#1d3440'); g.fillStyle = gr; g.fillRect(0, horizon, w, h - horizon);
      g.strokeStyle = K.alpha('#ffffff', 0.12); g.lineWidth = 1;
      for (let i = 0; i < 14; i++) { const y = horizon + 4 + i * i * 0.5 * (h - horizon) / 100 + i * 2; if (y > h) break; const off = (now / 1600 + i * 0.37) % 1; g.beginPath(); for (let x = -20 + off * 30; x < w; x += 30 + i * 3) { g.moveTo(x, y); g.lineTo(x + 8 + i, y); } g.stroke(); }
      // sunlight on the water
      g.fillStyle = K.alpha('#ffe7a8', 0.18 + sunK * 0.12); for (let i = 0; i < 10; i++) { const y = horizon + 3 + i * (h - horizon) / 11; g.fillRect(sx - 8 - i * 3 + Math.sin(now / 500 + i) * 2, y, 16 + i * 6, 1.4); }
      // the breakwater and the light at Brask Head
      g.fillStyle = '#26323a'; g.fillRect(0, horizon + 6, w * 0.24, 5); K.rr(g, w * 0.04, horizon - h * 0.2, 9, h * 0.2 + 7, 2); g.fill();
      g.fillStyle = '#e9e3d6'; g.fillRect(w * 0.04 + 1.5, horizon - h * 0.2 + 5, 6, 4); g.fillStyle = '#b2392f'; g.fillRect(w * 0.04, horizon - h * 0.2, 9, 4);
      if (m < 420) { const lg = g.createRadialGradient(w * 0.04 + 4.5, horizon - h * 0.2 + 7, 1, w * 0.04 + 4.5, horizon - h * 0.2 + 7, 26); lg.addColorStop(0, K.alpha('#fff1b0', 0.8)); lg.addColorStop(1, K.alpha('#fff1b0', 0)); g.fillStyle = lg; g.fillRect(0, 0, w * 0.2, horizon); }
      // ships waiting outside, smaller the further
      if (sh) {
        const wait = sh.ships.map((s, i) => [s, i]).filter(([s, i]) => i > G.i && s.at <= G.clock + 25).slice(0, 6);
        wait.forEach(([s, i], k) => { const r = K.rng(s.seed + ':look'), far = 0.35 + k * 0.1, x = w * (0.3 + ((k * 0.17 + r() * 0.08) % 0.5)), y = horizon + 3 + (1 - far) * 6; shipShape(g, x, y, (h * 0.12) * (1 - far * 0.6), r.pick(['trawler', 'schooner', 'steamer', 'barge']), r.pick(['od', 'be', 'ca', 'tu', 'as', 'qu']), 0.85); });
        // the ship at the quay
        if (cs) {
          const T = W.types[cs.type], since = (now - anim.ship) / 1800, away = anim.leave ? K.clamp((now - anim.leave) / 2200, 0, 1) : 0;
          const inK = K.still() ? 1 : K.clamp(since, 0, 1), ease = 1 - Math.pow(1 - inK, 3);
          const x = w * (0.42 + 0.22 * ease) + away * w * 0.5, y = h * 0.86;
          if (G.cur && !G.cur.stamped || away < 1) shipShape(g, x, y, h * 0.34, T.look === 'steamer' ? (cs.type === 'coaster' ? 'coaster' : 'steamer') : T.look, cs.flag, 1);
          if (inK < 1 || (away > 0 && away < 1)) sky.start();
        }
      }
      // fog, thick in the first weeks and early in the day
      const fog = K.clamp((sd ? [0.8, 0.45, 0.35, 0.55, 0.5, 0.7][part] : 0.3) * K.clamp((540 - m) / 180, 0.15, 1), 0, 0.9);
      if (fog > 0.05) for (let i = 0; i < 4; i++) { const y = horizon - 14 + i * 11, off = ((now / 30000 + i * 0.27) % 1) * w; const fg = g.createLinearGradient(0, y - 14, 0, y + 14); fg.addColorStop(0, K.alpha('#e8ecef', 0)); fg.addColorStop(0.5, K.alpha('#e8ecef', fog * 0.55)); fg.addColorStop(1, K.alpha('#e8ecef', 0)); g.fillStyle = fg; g.fillRect(-w + off, y - 14, w * 2, 28); }
      // gulls
      const gk = (now - anim.gull) / 7000;
      if (gk >= 0 && gk < 1 && !K.still()) { g.strokeStyle = K.alpha('#20262c', 0.75); g.lineWidth = 1.5; for (let i = 0; i < 4; i++) { const x = (gk * 1.3 - 0.15 - i * 0.07) * w, y = h * (0.18 + i * 0.06) + Math.sin(now / 400 + i) * 3, f = Math.sin(now / 110 + i * 1.3) * 3.2, s = 5 + i; g.beginPath(); g.moveTo(x - s, y - f); g.quadraticCurveTo(x - s / 2, y - 3 - f / 2, x, y); g.quadraticCurveTo(x + s / 2, y - 3 - f / 2, x + s, y - f); g.stroke(); } }
      else { g.strokeStyle = K.alpha('#20262c', 0.6); g.lineWidth = 1.3; [[0.2, 0.22], [0.27, 0.16]].forEach(([a, b]) => { const x = a * w, y = b * h; g.beginPath(); g.moveTo(x - 5, y); g.quadraticCurveTo(x - 2, y - 3, x, y); g.quadraticCurveTo(x + 2, y - 3, x + 5, y); g.stroke(); }); }
      // the window frame and the sill
      g.fillStyle = '#3a2a1e'; g.fillRect(0, h - 7, w, 7); g.fillStyle = K.alpha('#000', 0.25); g.fillRect(0, h - 9, w, 2);
      g.fillStyle = '#4a3626'; g.fillRect(w * 0.5 - 2, 0, 4, h - 7);
      // the captain at the window
      if (cs && G.cur) { const look = lookOf(), fx = w - Math.min(w * 0.17, 74), sz = Math.min(h * 0.78, 96); face(g, fx, h - 6, sz, look, cs.setInfo && cs.setInfo.who || cs.captain); }
      // the brass clock and the numbers
      clockFace(g, 8 + h * 0.2, 8 + h * 0.2, h * 0.2, m, sunK);
      if (hudData) {
        const fs = Math.max(12, Math.round(h * 0.1)), x0 = 16 + h * 0.4;
        g.font = '700 ' + fs + 'px ' + K.colors().font; g.textBaseline = 'top'; g.textAlign = 'left';
        const third = (G.m === 'endless' ? K.plural(hudData.err, 'notice') + ' of 3 · ' : '') + 'Ship ' + hudData.ship + (hudData.q ? ' · ' + hudData.q + ' waiting' : '');
        const lines = h < 112 ? [[hudData.clock, 1], [hudData.lbl.replace(/ · .*/, '') + (h < 80 ? '' : ' · ' + third), 0]] : [[hudData.clock, 1], [hudData.lbl, 0], [third, 0]];
        lines.forEach((l, i) => { g.font = (l[1] ? '700 ' + Math.round(fs * 1.25) : '600 ' + fs) + 'px ' + K.colors().font; const y = 8 + (i ? fs * 1.35 + (i - 1) * fs * 1.25 : 0); g.fillStyle = K.alpha('#0d1418', 0.55); g.fillText(l[0], x0 + 1, y + 1); g.fillStyle = '#fbf6ea'; g.fillText(l[0], x0, y); });
      }
    }
    function clockFace(g, x, y, r, m, sunK) {
      const br = g.createRadialGradient(x - r * 0.4, y - r * 0.4, 1, x, y, r * 1.2); br.addColorStop(0, '#fff2bf'); br.addColorStop(0.35, '#d9aa4e'); br.addColorStop(1, '#7a5520');
      g.fillStyle = br; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.fillStyle = '#f6efdc'; g.beginPath(); g.arc(x, y, r * 0.8, 0, 7); g.fill();
      g.strokeStyle = '#3a2c1a'; g.lineWidth = 1;
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.beginPath(); g.moveTo(x + Math.sin(a) * r * 0.66, y - Math.cos(a) * r * 0.66); g.lineTo(x + Math.sin(a) * r * 0.76, y - Math.cos(a) * r * 0.76); g.stroke(); }
      const hr = (m / 60) % 12, mi = m % 60;
      g.lineCap = 'round';
      g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(hr / 12 * 6.283) * r * 0.42, y - Math.cos(hr / 12 * 6.283) * r * 0.42); g.stroke();
      g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(mi / 60 * 6.283) * r * 0.64, y - Math.cos(mi / 60 * 6.283) * r * 0.64); g.stroke();
      g.fillStyle = K.alpha('#ffffff', 0.25 + sunK * 0.5); g.beginPath(); g.ellipse(x - r * 0.45, y - r * 0.5, r * 0.25, r * 0.12, -0.7, 0, 7); g.fill();
    }
    function shipShape(g, x, y, s, look, flag, a) {
      const col = W.countries[flag].colors;
      g.save(); g.translate(x, y); g.globalAlpha = a;
      const hull = '#1f272d', L = s * (look === 'steamer' ? 2.6 : look === 'barge' ? 2.1 : look === 'coaster' ? 2.2 : 1.7);
      g.fillStyle = hull; g.beginPath(); g.moveTo(-L / 2, -s * 0.28); g.lineTo(L / 2 + s * 0.12, -s * 0.34); g.lineTo(L / 2 - s * 0.08, 0); g.lineTo(-L / 2 + s * 0.1, 0); g.closePath(); g.fill();
      g.fillStyle = K.alpha('#ffffff', 0.18); g.fillRect(-L / 2 + s * 0.1, -s * 0.12, L - s * 0.2, Math.max(1, s * 0.04));
      g.fillStyle = '#2a343b';
      if (look === 'steamer' || look === 'coaster') {
        g.fillRect(-L * 0.18, -s * 0.62, L * 0.36, s * 0.34); g.fillStyle = '#e4dccb'; for (let i = 0; i < 5; i++) g.fillRect(-L * 0.15 + i * L * 0.065, -s * 0.52, s * 0.07, s * 0.06);
        g.fillStyle = col[0]; g.fillRect(-s * 0.12, -s * 1.02, s * 0.24, s * 0.42); g.fillStyle = col[1]; g.fillRect(-s * 0.12, -s * 0.92, s * 0.24, s * 0.08);
        g.strokeStyle = '#2a343b'; g.lineWidth = Math.max(1, s * 0.04); g.beginPath(); g.moveTo(L * 0.36, -s * 0.3); g.lineTo(L * 0.36, -s * 1.05); g.moveTo(-L * 0.4, -s * 0.28); g.lineTo(-L * 0.4, -s * 0.9); g.stroke();
      } else if (look === 'schooner') {
        g.strokeStyle = '#2a343b'; g.lineWidth = Math.max(1, s * 0.04); g.beginPath(); g.moveTo(-L * 0.12, -s * 0.3); g.lineTo(-L * 0.12, -s * 1.5); g.moveTo(L * 0.18, -s * 0.32); g.lineTo(L * 0.18, -s * 1.7); g.moveTo(L * 0.18, -s * 1.7); g.lineTo(L * 0.62, -s * 0.36); g.stroke();
        g.fillStyle = K.alpha('#efe7d4', 0.95); g.beginPath(); g.moveTo(-L * 0.1, -s * 1.42); g.lineTo(-L * 0.1, -s * 0.42); g.lineTo(L * 0.14, -s * 0.44); g.closePath(); g.fill(); g.beginPath(); g.moveTo(L * 0.2, -s * 1.6); g.lineTo(L * 0.2, -s * 0.44); g.lineTo(L * 0.5, -s * 0.46); g.closePath(); g.fill();
      } else if (look === 'trawler') {
        g.fillRect(-L * 0.05, -s * 0.66, L * 0.26, s * 0.38); g.fillStyle = '#e4dccb'; g.fillRect(L * 0.02, -s * 0.58, L * 0.14, s * 0.1);
        g.strokeStyle = '#2a343b'; g.lineWidth = Math.max(1, s * 0.04); g.beginPath(); g.moveTo(-L * 0.3, -s * 0.28); g.lineTo(-L * 0.3, -s * 1.25); g.lineTo(-L * 0.05, -s * 0.66); g.moveTo(-L * 0.3, -s * 1.0); g.lineTo(-L * 0.5, -s * 0.32); g.stroke();
      } else { g.fillRect(L * 0.18, -s * 0.5, L * 0.2, s * 0.22); g.fillStyle = '#6a5a40'; g.fillRect(-L * 0.38, -s * 0.42, L * 0.46, s * 0.14); }
      // the flag at the stern: two colors, and its pattern, so it is not told by color alone
      const fw = s * 0.36, fh = s * 0.24, fx = -L / 2 + s * 0.02, fy = -s * 0.86;
      g.strokeStyle = '#2a343b'; g.lineWidth = Math.max(1, s * 0.03); g.beginPath(); g.moveTo(fx, -s * 0.28); g.lineTo(fx, fy); g.stroke();
      g.fillStyle = col[0]; g.fillRect(fx - fw, fy, fw, fh); g.fillStyle = col[1];
      if (flag === 'od') g.fillRect(fx - fw, fy + fh * 0.4, fw, fh * 0.2); else if (flag === 'be') g.fillRect(fx - fw * 0.55, fy, fw * 0.2, fh); else if (flag === 'ca') { g.beginPath(); g.arc(fx - fw / 2, fy + fh / 2, fh * 0.28, 0, 7); g.fill(); } else if (flag === 'tu') g.fillRect(fx - fw, fy, fw / 2, fh / 2); else if (flag === 'as') { g.beginPath(); g.moveTo(fx - fw, fy); g.lineTo(fx, fy + fh); g.lineTo(fx - fw, fy + fh); g.fill(); } else g.fillRect(fx - fw, fy + fh * 0.66, fw, fh * 0.34);
      g.restore();
    }
    // a person, from the shoulders up, standing at the window
    function lookOf() {
      const si = cs.setInfo; if (si && S.cast[si.who] && S.cast[si.who].look) return S.cast[si.who].look;
      const r = K.rng(cs.captain + ':face'), hat = { trawler: 'sou', schooner: 'cap', ketch: 'cap', steamer: 'peak', coaster: 'peak', barge: 'flat' }[cs.type] || 'cap';
      return { skin: r.pick(SKINS), hair: r.pick(HAIRS), hat: r() < 0.82 ? hat : 'none', beard: r() < 0.35 ? r.pick(['full', 'short']) : '', mustache: r() < 0.25, coat: r.pick(['#24313d', '#3d2f2a', '#30402f', '#4a3b52', '#1f2a36', '#5a4632']), glasses: r() < 0.15, age: r.int(3), bun: r() < 0.15, long: r() < 0.25 };
    }
    function face(g, x, base, s, L, seed) {
      const r = K.rng(String(seed) + ':f'), skin = L.skin || '#e0b896', hair = L.hair || '#3a2a1e';
      const hw = s * 0.27, hh = s * 0.33, cy = base - s * 0.58;
      g.save();
      // shoulders and coat
      g.fillStyle = L.coat || '#2a3440'; g.beginPath(); g.moveTo(x - s * 0.5, base); g.bezierCurveTo(x - s * 0.5, base - s * 0.26, x - s * 0.3, base - s * 0.3, x - s * 0.12, base - s * 0.32); g.lineTo(x + s * 0.12, base - s * 0.32); g.bezierCurveTo(x + s * 0.3, base - s * 0.3, x + s * 0.5, base - s * 0.26, x + s * 0.5, base); g.fill();
      if (L.apron) { g.fillStyle = '#f3efe4'; g.fillRect(x - s * 0.18, base - s * 0.26, s * 0.36, s * 0.26); }
      g.fillStyle = K.mix(L.coat || '#2a3440', '#000', 0.25); g.beginPath(); g.moveTo(x - s * 0.12, base - s * 0.32); g.lineTo(x, base - s * 0.12); g.lineTo(x + s * 0.12, base - s * 0.32); g.fill();
      // neck and head
      g.fillStyle = K.mix(skin, '#000', 0.12); g.fillRect(x - s * 0.08, cy + hh * 0.6, s * 0.16, s * 0.16);
      if (L.hat === 'veil') { g.fillStyle = '#2c3d52'; g.beginPath(); g.ellipse(x, cy + hh * 0.2, hw * 1.35, hh * 1.25, 0, 0, 7); g.fill(); }
      if (L.hat === 'scarf') { g.fillStyle = L.coat; g.beginPath(); g.ellipse(x, cy + hh * 0.05, hw * 1.25, hh * 1.18, 0, 0, 7); g.fill(); }
      g.fillStyle = skin; g.beginPath(); g.ellipse(x, cy, hw, hh, 0, 0, 7); g.fill();
      g.beginPath(); g.ellipse(x - hw, cy + hh * 0.05, hw * 0.16, hh * 0.2, 0, 0, 7); g.ellipse(x + hw, cy + hh * 0.05, hw * 0.16, hh * 0.2, 0, 0, 7); g.fill();
      // hair
      g.fillStyle = hair;
      if (L.hat === 'none' || L.hat === 'beret' || L.hat === 'cloche' || !L.hat) { g.beginPath(); g.ellipse(x, cy - hh * 0.5, hw * 1.04, hh * 0.58, 0, Math.PI, 0); g.fill(); const side = L.long ? 0.95 : L.short ? 0 : 0.32; if (side) { g.fillRect(x - hw * 1.04, cy - hh * 0.5, hw * 0.24, hh * side); g.fillRect(x + hw * 0.8, cy - hh * 0.5, hw * 0.24, hh * side); } if (L.bun) { g.beginPath(); g.arc(x + hw * 0.1, cy - hh * 1.02, hw * 0.32, 0, 7); g.fill(); } }
      // eyes, brows, nose, mouth
      const ey = cy - hh * 0.05, ink = K.mix(skin, '#1a1410', 0.8);
      g.fillStyle = ink; g.beginPath(); g.arc(x - hw * 0.38, ey, Math.max(1.1, s * 0.022), 0, 7); g.arc(x + hw * 0.38, ey, Math.max(1.1, s * 0.022), 0, 7); g.fill();
      g.strokeStyle = K.mix(hair, '#000', 0.2); g.lineWidth = Math.max(1, s * 0.02); g.beginPath(); g.moveTo(x - hw * 0.58, ey - hh * 0.2 + (L.age > 1 ? 1 : 0)); g.lineTo(x - hw * 0.2, ey - hh * 0.24); g.moveTo(x + hw * 0.2, ey - hh * 0.24); g.lineTo(x + hw * 0.58, ey - hh * 0.2 + (L.age > 1 ? 1 : 0)); g.stroke();
      g.strokeStyle = K.mix(skin, '#000', 0.35); g.lineWidth = Math.max(1, s * 0.016); g.beginPath(); g.moveTo(x + hw * 0.02, ey + hh * 0.05); g.lineTo(x + hw * 0.12, ey + hh * 0.32); g.lineTo(x - hw * 0.04, ey + hh * 0.34); g.stroke();
      if (L.age > 1) { g.beginPath(); g.moveTo(x - hw * 0.62, ey + hh * 0.18); g.lineTo(x - hw * 0.5, ey + hh * 0.24); g.moveTo(x + hw * 0.62, ey + hh * 0.18); g.lineTo(x + hw * 0.5, ey + hh * 0.24); g.stroke(); }
      if (L.freckles) { g.fillStyle = K.alpha('#a0522d', 0.6); [[-0.45, 0.2], [-0.3, 0.26], [0.32, 0.22], [0.46, 0.27]].forEach(([a, b]) => g.fillRect(x + hw * a, ey + hh * b, 1.2, 1.2)); }
      if (L.beard) { g.fillStyle = L.age > 1 ? K.mix(hair, '#e8e4dc', 0.5) : hair; g.beginPath(); g.moveTo(x - hw * 0.95, cy + hh * 0.05); g.quadraticCurveTo(x - hw * 0.9, cy + hh * (L.beard === 'full' ? 1.25 : 1.02), x, cy + hh * (L.beard === 'full' ? 1.32 : 1.06)); g.quadraticCurveTo(x + hw * 0.9, cy + hh * (L.beard === 'full' ? 1.25 : 1.02), x + hw * 0.95, cy + hh * 0.05); g.quadraticCurveTo(x, cy + hh * 0.62, x - hw * 0.95, cy + hh * 0.05); g.fill(); }
      if (L.mustache || L.beard) { g.fillStyle = L.beard && L.age > 1 ? K.mix(hair, '#e8e4dc', 0.4) : hair; g.beginPath(); g.ellipse(x - hw * 0.2, ey + hh * 0.46, hw * 0.26, hh * 0.07, 0.15, 0, 7); g.ellipse(x + hw * 0.2, ey + hh * 0.46, hw * 0.26, hh * 0.07, -0.15, 0, 7); g.fill(); }
      g.strokeStyle = K.mix(skin, '#5a2a20', 0.6); g.lineWidth = Math.max(1, s * 0.018); g.beginPath(); g.moveTo(x - hw * 0.26, ey + hh * 0.6); g.quadraticCurveTo(x, ey + hh * (0.6 + (r() - 0.4) * 0.12), x + hw * 0.26, ey + hh * 0.6); g.stroke();
      if (L.glasses) { g.strokeStyle = '#2a2a2a'; g.lineWidth = Math.max(1, s * 0.016); g.beginPath(); g.arc(x - hw * 0.38, ey, hw * 0.25, 0, 7); g.moveTo(x + hw * 0.63, ey); g.arc(x + hw * 0.38, ey, hw * 0.25, 0, 7); g.moveTo(x - hw * 0.13, ey); g.lineTo(x + hw * 0.13, ey); g.stroke(); }
      // hats
      const hc = { cap: '#2b3138', peak: '#1d2836', sou: '#d8b02a', flat: '#4a4038', beret: '#253f3a', bowler: '#1d1a18', homburg: '#2b2b2f', cloche: '#7d2a32' }[L.hat];
      if (hc) {
        g.fillStyle = hc; const ty = cy - hh * 0.62;
        if (L.hat === 'sou') { g.beginPath(); g.ellipse(x, ty + hh * 0.18, hw * 1.45, hh * 0.22, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(x, ty, hw * 1.02, hh * 0.5, 0, Math.PI, 0); g.fill(); }
        else if (L.hat === 'bowler' || L.hat === 'homburg') { g.beginPath(); g.ellipse(x, ty + hh * 0.15, hw * 1.32, hh * 0.13, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(x, ty + hh * 0.1, hw * 0.92, hh * 0.62, 0, Math.PI, 0); g.fill(); if (L.hat === 'homburg') { g.fillStyle = '#444'; g.fillRect(x - hw * 0.9, ty, hw * 1.8, hh * 0.08); } }
        else if (L.hat === 'beret') { g.beginPath(); g.ellipse(x + hw * 0.15, ty + hh * 0.05, hw * 1.15, hh * 0.32, -0.12, 0, 7); g.fill(); }
        else if (L.hat === 'cloche') { g.beginPath(); g.ellipse(x, ty + hh * 0.2, hw * 1.12, hh * 0.62, 0, Math.PI, 0); g.fill(); g.fillRect(x - hw * 1.18, ty + hh * 0.16, hw * 2.36, hh * 0.1); }
        else { g.beginPath(); g.ellipse(x, ty + hh * 0.12, hw * 1.08, hh * 0.45, 0, Math.PI, 0); g.fill(); g.beginPath(); g.ellipse(x + hw * 0.45, ty + hh * 0.14, hw * 0.75, hh * 0.1, 0, 0, 7); g.fill(); if (L.hat === 'peak') { g.fillStyle = '#d9b44a'; g.fillRect(x - hw * 0.35, ty - hh * 0.02, hw * 0.7, hh * 0.05); } }
      }
      g.restore();
    }

    // ---------------------------------------------------------------- sounds made here
    const snd = fn => { if (!F.soundOn) return; const a = K.audio(); if (!a) return; try { fn(a, a.currentTime + 0.01); } catch (e) {} };
    const noiseBuf = a => { if (noiseBuf.b && noiseBuf.b.sampleRate === a.sampleRate) return noiseBuf.b; const b = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noiseBuf.b = b; return b; };
    function env(a, node, t, peak, len) { const gn = a.createGain(); gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(peak, t + 0.01); gn.gain.exponentialRampToValueAtTime(0.0001, t + len); node.connect(gn); gn.connect(a.destination); return gn; }
    function stampSound() { snd((a, t) => { const o = a.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.16); env(a, o, t, 0.35, 0.2); o.start(t); o.stop(t + 0.22); const n = a.createBufferSource(), f = a.createBiquadFilter(); n.buffer = noiseBuf(a); f.type = 'lowpass'; f.frequency.value = 900; n.connect(f); env(a, f, t, 0.25, 0.09); n.start(t); n.stop(t + 0.1); }); }
    function horn() { if (!P.amb) return; snd((a, t) => { [98, 98.8].forEach(fq => { const o = a.createOscillator(), f = a.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = fq; f.type = 'lowpass'; f.frequency.value = 520; o.connect(f); const gn = a.createGain(); gn.gain.setValueAtTime(0.0001, t + 0.2); gn.gain.exponentialRampToValueAtTime(0.05, t + 0.35); gn.gain.setValueAtTime(0.05, t + 1.1); gn.gain.exponentialRampToValueAtTime(0.0001, t + 1.5); f.connect(gn); gn.connect(a.destination); o.start(t + 0.2); o.stop(t + 1.55); }); }); }
    function gull() { snd((a, t) => { for (let i = 0; i < 3; i++) { const o = a.createOscillator(), s = t + i * 0.16; o.type = 'triangle'; o.frequency.setValueAtTime(1500 + i * 60, s); o.frequency.exponentialRampToValueAtTime(850, s + 0.13); env(a, o, s, 0.025, 0.14); o.start(s); o.stop(s + 0.15); } }); }
    function telegraph() { snd((a, t) => { [0, 0.08, 0.16, 0.36, 0.44, 0.64, 0.72, 0.8].forEach(d => { const o = a.createOscillator(); o.type = 'square'; o.frequency.value = 820; env(a, o, t + d, 0.03, 0.05); o.start(t + d); o.stop(t + d + 0.06); }); }); }
    let amb = null;
    function ambience() {
      const want = F.open && P.amb && F.soundOn && !paused && !F.min;
      if (!want) { stopAmb(); return; }
      if (amb) return;
      const a = K.audio(); if (!a) return;
      try {
        const n = a.createBufferSource(), f = a.createBiquadFilter(), gn = a.createGain(), lfo = a.createOscillator(), lg = a.createGain();
        n.buffer = noiseBuf(a); n.loop = true; f.type = 'lowpass'; f.frequency.value = 380; gn.gain.value = 0.018; lfo.frequency.value = 0.09; lg.gain.value = 0.012;
        lfo.connect(lg); lg.connect(gn.gain); n.connect(f); f.connect(gn); gn.connect(a.destination); n.start(); lfo.start();
        amb = { stop() { try { n.stop(); lfo.stop(); gn.disconnect(); } catch (e) {} } };
      } catch (e) { amb = null; }
    }
    function stopAmb() { if (amb) { amb.stop(); amb = null; } }
    F.on(F.root, 'pointerdown', () => { if (!amb) ambience(); }, { passive: true });

    // ---------------------------------------------------------------- the buttons
    const acts = {
      two() { G.cur.two = G.cur.two ? 0 : 1; if (G.cur.two && !G.cur.tab2) G.cur.tab2 = (docs.find(d => d.id !== G.cur.tab && !d.book) || docs[1]).id; lastPane = G.cur.two ? 1 : 0; F.play('slide'); render(); save(); },
      ask() { const c = G.cur.cited.slice().reverse().find(x => !G.cur.asked.includes(x.k)); if (c) ask(c); },
      inspect, stamp: stampSheet
    };
    F.acts(acts);
    F.onTheme(() => { drawSky(); });

    const jump = (day, i, talkToo) => { const done = {}; for (let d = 1; d < day; d++) done[d] = { ok: 7, n: 8, held: 0, st: 2 }; D.state = clean(Object.assign({}, D.state, { day, done, end: null, money: 60 })); D.save(); G = fresh('story', { day, i: i || 0, talk: talkToo ? null : -1, fx: 1 }); begin(); };
    const showFact = (id, pane) => { const p = id.split(':')[0], d = ({ rule: 'rules', port: 'ports', off: 'ports', tar: 'tariff', hand: 'hands', hoff: 'hands' })[p] || p; lastPane = G.cur.two ? pane || 0 : 0; showDoc(d); };
    F.peek = () => ({ jump, show: showFact, wire: b => wire(Object.assign({ time: '7:40', from: 'ministry', text: 'Test.' }, b)), ending, stampSheet, G, cs, R, docs: docs.map(d => d.id), truth: cs && truth(cs, R), seen: cs && G.cur ? seen() : [], pick, talk: talkQ.length ? talkAt : -1, D: D.state, at: id => { const el = F.root.querySelector('.cu-pane:not([hidden]) [data-f="' + CSS.escape(id) + '"]'); if (!el) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; } });

    // ---- go on where it was left
    const side = P.side;
    if (P.last === 'side' && side && ((side.m === 'daily' && side.key === today && side.i < 10) || side.m === 'endless')) { G = side; begin(); }
    else startStory();
  }

  Cade.registerWidget({
    name: 'Customs at Dawn',
    description: 'A harbor desk between two closing borders: check manifests against permits, stamps and rules that change mid-shift — 36 days, a crate that keeps coming back, nine endings',
    icon: '🛃',
    tags: 'game,simulation,documents,inspection,harbor,deduction,story,papers,customs,stamps,rules,mystery,daily,endless',
    open: () => { if (W && S) open(); else Promise.all([K.load('./txt/widgets/customs/customs-world.js'), K.load('./txt/widgets/customs/customs-story.js')]).then(() => { W = window.__customsWorld; S = window.__customsStory; index(); open(); }); }
  });
})();
