/* Crystals for Cade.txt — a field guide to rocks, minerals, gems and gem-like organics.
 *
 * CATALOG: crystals-data.js (≈280 KB, precached) is loaded on first open: 400+ entries
 * from common rocks to collector rarities, with varieties linked to their species. Search
 * is fuzzy (typos, aliases, trade names, color words, localities, meanings) and filterable
 * by color, hardness, rarity, type, crystal system, chakra, formation, effect and country.
 *
 * DETAIL: every fact in sections (Identify · Formation · Where found · History · Meaning ·
 * Care · Fakes), with a procedural Raw / Polished illustration drawn as SVG from the
 * entry's palette, habit and optical effects, plus an optional Wikipedia photo fetched
 * lazily when online (never required, never blocking).
 *
 * IDENTIFY: a one-question-per-screen wizard (form, color, transparency, luster, pattern,
 * shape, hardness, heft, magnet, streak, vinegar, region). Scoring is a transparent sum of
 * log-likelihood-style weights per answer plus a rarity prior; contradictions weigh far
 * more than matches; confidence is a softmax over all eligible entries. Results explain
 * every match / conflict and show how to tell the top lookalikes apart.
 *
 * COLLECTION: named collections and wishlists of owned stones (form, size, price, source…),
 * stats and JSON import/export, in Cade.syncedBlob('crystals') with a local shadow copy and
 * a per-item newest-wins merge (deletions are tombstones).
 *
 * The Model section is DOM-free and unit-tested by crystals.test.js.
 */
(function () {
  'use strict';

  // =========================================================================
  // Pure model — no DOM, no Cade.
  // =========================================================================
  var Model = (function () {
    function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function arr(s) { return s ? String(s).split(' ').filter(Boolean) : []; }

    // ---- vocabularies --------------------------------------------------------------------
    var TYPES = [
      { id: 'min', label: 'Mineral' }, { id: 'var', label: 'Variety' }, { id: 'grp', label: 'Mineral group' },
      { id: 'rck', label: 'Rock' }, { id: 'org', label: 'Organic & fossil' }, { id: 'mnd', label: 'Mineraloid' },
      { id: 'gls', label: 'Natural glass' }, { id: 'syn', label: 'Man-made / treated' }
    ];
    var COLORS = [
      { id: 'clr', label: 'Clear', hex: '#e6eef3' }, { id: 'wht', label: 'White', hex: '#f3f1ea' },
      { id: 'gry', label: 'Gray', hex: '#9aa0a6' }, { id: 'blk', label: 'Black', hex: '#232326' },
      { id: 'red', label: 'Red', hex: '#b3261e' }, { id: 'pnk', label: 'Pink', hex: '#e9a0b4' },
      { id: 'org', label: 'Orange', hex: '#e2782c' }, { id: 'yel', label: 'Yellow', hex: '#e8c640' },
      { id: 'brn', label: 'Brown', hex: '#8a5a36' }, { id: 'grn', label: 'Green', hex: '#3f8f5a' },
      { id: 'tea', label: 'Teal', hex: '#2aa198' }, { id: 'blu', label: 'Blue', hex: '#2f5fb3' },
      { id: 'pur', label: 'Purple', hex: '#7b4bb0' }, { id: 'gld', label: 'Gold / brass', hex: '#c9a43a' },
      { id: 'slv', label: 'Silver / steel', hex: '#a9adb3' }, { id: 'cop', label: 'Copper', hex: '#b8693d' },
      { id: 'mul', label: 'Multicolor', hex: '#888' }
    ];
    var LUSTERS = [
      { id: 'vit', label: 'Glassy' }, { id: 'ada', label: 'Brilliant (diamond-like)' }, { id: 'wax', label: 'Waxy' },
      { id: 'grs', label: 'Greasy' }, { id: 'res', label: 'Resinous' }, { id: 'met', label: 'Metallic' },
      { id: 'sbm', label: 'Submetallic' }, { id: 'sil', label: 'Silky' }, { id: 'prl', label: 'Pearly' }, { id: 'dul', label: 'Dull / earthy' }
    ];
    var TRANS = [{ id: 't', label: 'Transparent' }, { id: 'tl', label: 'Translucent' }, { id: 'o', label: 'Opaque' }];
    var PATTERNS = [
      { id: 'sol', label: 'Solid / even' }, { id: 'bnd', label: 'Bands' }, { id: 'spk', label: 'Spots & speckles' },
      { id: 'vei', label: 'Veins / web' }, { id: 'poc', label: 'Play-of-color' }, { id: 'lab', label: 'Labradorescence' },
      { id: 'adu', label: 'Moonstone glow' }, { id: 'chat', label: 'Cat’s-eye / silky shimmer' }, { id: 'ast', label: 'Star' },
      { id: 'avn', label: 'Glitter' }, { id: 'den', label: 'Moss / dendrites' }, { id: 'ndl', label: 'Needles inside' },
      { id: 'inc', label: 'Inclusions / phantoms' }, { id: 'orb', label: 'Orbs / eyes' }, { id: 'zon', label: 'Color zones' },
      { id: 'cc', label: 'Color change' }, { id: 'drz', label: 'Druzy sparkle' }, { id: 'iri', label: 'Rainbow film' },
      { id: 'brc', label: 'Brecciated' }
    ];
    var SPECIAL = { poc: 1, lab: 1, adu: 1, chat: 1, ast: 1, avn: 1, cc: 1, iri: 1, drz: 1 };
    var HABITS = [
      { id: 'cub', label: 'Cubes' }, { id: 'oct', label: 'Octahedra' }, { id: 'dod', label: 'Ball-like (12–24 faces)' },
      { id: 'hex', label: 'Six-sided points' }, { id: 'pri', label: 'Long prisms' }, { id: 'pyr', label: 'Pyramids' },
      { id: 'tab', label: 'Flat plates' }, { id: 'bla', label: 'Blades' }, { id: 'shs', label: 'Peeling sheets' },
      { id: 'ndl', label: 'Needles' }, { id: 'fib', label: 'Fibers' }, { id: 'bot', label: 'Bubbly (botryoidal)' },
      { id: 'rho', label: 'Rhombs' }, { id: 'dru', label: 'Druzy crust' }, { id: 'geo', label: 'Geode' },
      { id: 'nod', label: 'Nodules / pebbles' }, { id: 'msv', label: 'Massive' }, { id: 'gra', label: 'Granular' },
      { id: 'sta', label: 'Stalactites' }, { id: 'den', label: 'Branching' }, { id: 'nug', label: 'Nuggets / wires' }
    ];
    var FORMATIONS = [
      { id: 'ign', label: 'Igneous (plutonic)' }, { id: 'vol', label: 'Volcanic' }, { id: 'peg', label: 'Pegmatite' },
      { id: 'hyd', label: 'Hydrothermal' }, { id: 'met', label: 'Metamorphic' }, { id: 'sed', label: 'Sedimentary' },
      { id: 'eva', label: 'Evaporite' }, { id: 'oxi', label: 'Oxidation zone' }, { id: 'bio', label: 'Biological' },
      { id: 'imp', label: 'Impact / meteorite' }, { id: 'plc', label: 'Placer gravels' }, { id: 'syn', label: 'Man-made' }
    ];
    var SYSTEMS = [
      { id: 'cub', label: 'Cubic' }, { id: 'tet', label: 'Tetragonal' }, { id: 'hex', label: 'Hexagonal' },
      { id: 'trg', label: 'Trigonal' }, { id: 'ort', label: 'Orthorhombic' }, { id: 'mon', label: 'Monoclinic' },
      { id: 'tri', label: 'Triclinic' }, { id: 'amo', label: 'Amorphous' }, { id: 'agg', label: 'Aggregate (rock)' }
    ];
    var CHAKRAS = [
      { id: 'R', label: 'Root', hex: '#c0392b' }, { id: 'S', label: 'Sacral', hex: '#e67e22' },
      { id: 'P', label: 'Solar plexus', hex: '#d4ac0d' }, { id: 'H', label: 'Heart', hex: '#27ae60' },
      { id: 'T', label: 'Throat', hex: '#2e86c1' }, { id: 'E', label: 'Third eye', hex: '#5b3fa8' },
      { id: 'C', label: 'Crown', hex: '#9b59b6' }
    ];
    var ZODIAC = { ari: 'Aries', tau: 'Taurus', gem: 'Gemini', can: 'Cancer', leo: 'Leo', vir: 'Virgo', lib: 'Libra', sco: 'Scorpio', sag: 'Sagittarius', cap: 'Capricorn', aqu: 'Aquarius', pis: 'Pisces' };
    var RARITY = [null, 'Very common', 'Common', 'Uncommon', 'Rare', 'Very rare'];
    var CARE = {
      wat: 'Keep dry — water damages or dissolves it.', sun: 'Store out of strong sunlight; the color can fade.',
      tox: 'Contains toxic elements: wash hands after handling, never ingest, never make gem elixirs.',
      dus: 'Hazardous dust: never sand, grind or cut it dry.', rad: 'Radioactive: keep in a closed box away from bedrooms; never wear.',
      sft: 'Soft: store apart from harder stones; it scratches easily.', brt: 'Brittle / cleaves easily: avoid knocks and drops.',
      hea: 'Heat-sensitive: no hot water, sudden temperature change or steam.', aci: 'Acid-sensitive: no vinegar, lemon or acidic cleaners.',
      por: 'Porous: keep away from oils, soaps and perfume; it absorbs dye easily.', dry: 'Can dry out and crack: avoid dry heat.',
      asb: 'Fibrous forms can release asbestos: do not break or sand.', ult: 'Avoid ultrasonic and steam cleaners.'
    };
    var MAP = {};
    [['type', TYPES], ['color', COLORS], ['luster', LUSTERS], ['trans', TRANS], ['pattern', PATTERNS], ['habit', HABITS],
      ['formation', FORMATIONS], ['system', SYSTEMS], ['chakra', CHAKRAS]].forEach(function (p) {
      var m = {}; p[1].forEach(function (x) { m[x.id] = x; }); MAP[p[0]] = m;
    });
    function label(kind, id) { var m = MAP[kind]; return m && m[id] ? m[id].label : id; }

    // Regions for the wizard's "where" step. Countries and US states / Canadian provinces
    // found in the data's locality strings.
    var REGIONS = [
      { id: 'na', label: 'North America' }, { id: 'sa', label: 'Central & South America' }, { id: 'eu', label: 'Europe' },
      { id: 'af', label: 'Africa' }, { id: 'as', label: 'Asia & Middle East' }, { id: 'oc', label: 'Australia & Oceania' }
    ];
    var COUNTRY_REGION = {
      usa: 'na', canada: 'na', mexico: 'na', greenland: 'na',
      brazil: 'sa', uruguay: 'sa', argentina: 'sa', bolivia: 'sa', peru: 'sa', chile: 'sa', colombia: 'sa', 'dominican republic': 'sa', guatemala: 'sa', andes: 'sa',
      switzerland: 'eu', scotland: 'eu', england: 'eu', wales: 'eu', 'northern ireland': 'eu', ireland: 'eu', germany: 'eu', france: 'eu', italy: 'eu', spain: 'eu', portugal: 'eu', austria: 'eu', norway: 'eu', sweden: 'eu', finland: 'eu', poland: 'eu', 'czech republic': 'eu', ukraine: 'eu', slovenia: 'eu', greece: 'eu', romania: 'eu', bulgaria: 'eu', iceland: 'eu', denmark: 'eu', lithuania: 'eu', 'baltic coast': 'eu', russia: 'eu', sicily: 'eu',
      zambia: 'af', madagascar: 'af', 'south africa': 'af', namibia: 'af', mozambique: 'af', congo: 'af', 'democratic republic of the congo': 'af', 'dr congo': 'af', tanzania: 'af', kenya: 'af', nigeria: 'af', zimbabwe: 'af', botswana: 'af', malawi: 'af', morocco: 'af', egypt: 'af', ethiopia: 'af', mali: 'af', angola: 'af', tunisia: 'af', algeria: 'af', libya: 'af', cameroon: 'af', rwanda: 'af', 'egypt / libya': 'af', 'morocco/algeria': 'af', sahara: 'af', ghana: 'af',
      india: 'as', china: 'as', pakistan: 'as', afghanistan: 'as', 'sri lanka': 'as', myanmar: 'as', thailand: 'as', vietnam: 'as', cambodia: 'as', japan: 'as', indonesia: 'as', iran: 'as', turkey: 'as', israel: 'as', kazakhstan: 'as', tajikistan: 'as', nepal: 'as', taiwan: 'as', 'south korea': 'as', malaysia: 'as', oman: 'as', armenia: 'as', tibet: 'as', kashmir: 'as',
      australia: 'oc', 'new zealand': 'oc', 'french polynesia': 'oc', antarctica: 'oc'
    };
    var EXTRA_REGION = { russia: ['as'], turkey: ['eu'] };

    // ---- text helpers --------------------------------------------------------------------
    function norm(s) {
      s = String(s == null ? '' : s).toLowerCase();
      if (s.normalize) s = s.normalize('NFD').replace(/[̀-ͯ]/g, '');
      return s.replace(/[’'`ʼ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    }
    // Optimal-string-alignment distance with an early exit above `max`.
    function lev(a, b, max) {
      if (a === b) return 0;
      var la = a.length, lb = b.length;
      if (Math.abs(la - lb) > max) return max + 1;
      var prev2 = null, prev = new Array(lb + 1), cur;
      for (var j = 0; j <= lb; j++) prev[j] = j;
      for (var i = 1; i <= la; i++) {
        cur = new Array(lb + 1); cur[0] = i; var rowMin = i;
        for (j = 1; j <= lb; j++) {
          var cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
          var v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
          if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
          cur[j] = v; if (v < rowMin) rowMin = v;
        }
        if (rowMin > max) return max + 1;
        prev2 = prev; prev = cur;
      }
      return prev[lb];
    }
    function tolerance(len) { return len <= 3 ? 0 : len <= 5 ? 1 : len <= 9 ? 2 : 3; }

    // Color and pattern words that search understands.
    var COLOR_WORDS = {
      clear: 'clr', colorless: 'clr', colourless: 'clr', transparent: 'clr', white: 'wht', gray: 'gry', grey: 'gry', black: 'blk',
      red: 'red', crimson: 'red', scarlet: 'red', pink: 'pnk', rose: 'pnk', magenta: 'pnk', orange: 'org', peach: 'org', tangerine: 'org',
      yellow: 'yel', lemon: 'yel', brown: 'brn', tan: 'brn', green: 'grn', olive: 'grn', mint: 'grn', teal: 'tea', aqua: 'tea', cyan: 'tea',
      blue: 'blu', navy: 'blu', purple: 'pur', violet: 'pur', lavender: 'pur', lilac: 'pur', gold: 'gld', golden: 'gld', brass: 'gld',
      silver: 'slv', metallic: 'slv', copper: 'cop', rainbow: 'mul', multicolor: 'mul', multicolored: 'mul'
    };
    var EFFECT_WORDS = {
      banded: 'bnd', striped: 'bnd', speckled: 'spk', spotted: 'spk', flash: 'lab', flashy: 'lab', labradorescent: 'lab', shimmer: 'chat',
      chatoyant: 'chat', 'cats eye': 'chat', star: 'ast', glitter: 'avn', sparkly: 'avn', sparkle: 'avn', moss: 'den', dendritic: 'den',
      opalescent: 'adu', iridescent: 'iri', druzy: 'drz', drusy: 'drz', 'color change': 'cc', needles: 'ndl', veined: 'vei'
    };

    // ---- build ---------------------------------------------------------------------------
    var INHERIT = ['f', 'cs', 'h', 'sg', 'lu', 'tr', 'cl', 'st', 'hb', 'fm', 'fx', 'loc', 'cf', 'ca', 'mg', 'uv', 'fk'];
    function range(v) {
      if (v == null || v === '') return null;
      if (Array.isArray(v)) return [Number(v[0]), Number(v[v.length - 1])];
      return [Number(v), Number(v)];
    }
    function streakCodes(st) {
      var s = String(st || '').toLowerCase(), out = {};
      if (/none|white|colorless/.test(s)) out.wht = 1;
      if (/red|scarlet/.test(s)) out.red = 1;
      if (/brown/.test(s)) out.brn = 1;
      if (/yellow/.test(s)) out.yel = 1;
      if (/black|gray|grey|dark/.test(s)) out.blk = 1;
      if (/green/.test(s)) out.grn = 1;
      if (/blue/.test(s)) out.blu = 1;
      if (/orange/.test(s)) out.org = 1;
      if (/pink|lilac|purple/.test(s)) out.pnk = 1;
      if (/gold/.test(s)) out.yel = 1;
      if (/copper|silver/.test(s)) out.blk = out.blk || 0;
      return out;
    }
    var STRONG_FIZZ = { calcite: 1, aragonite: 1, limestone: 1, marble: 1, chalk: 1, travertine: 1, coral: 1, pearl: 1, 'onyx-marble': 1, orthoceras: 1, 'petoskey-stone': 1, 'septarian-nodule': 1, abalone: 1, 'mother-of-pearl': 1, cerussite: 1, azurite: 1, malachite: 1, azurmalachite: 1 };
    function placesOf(loc) {
      var out = [];
      String(loc || '').split(';').forEach(function (part) {
        var p = part.replace(/\(.*?\)/g, '').trim();
        if (p) out.push(p);
      });
      return out;
    }
    function regionsOf(loc) {
      var s = norm(loc), r = {};
      if (/worldwide|manufactured|lab grown|laboratory/.test(s)) { if (/worldwide/.test(s)) REGIONS.forEach(function (x) { r[x.id] = 1; }); return r; }
      placesOf(loc).forEach(function (p) {
        var k = p.toLowerCase().replace(/\s+/g, ' ');
        if (COUNTRY_REGION[k]) r[COUNTRY_REGION[k]] = 1;
        if (EXTRA_REGION[k]) EXTRA_REGION[k].forEach(function (x) { r[x] = 1; });
      });
      if (/\b(usa|canada)\b/.test(s)) r.na = 1;
      return r;
    }

    function build(raw) {
      var src = (raw && raw.entries) || [], byId = {}, list = [];
      src.forEach(function (r) { byId[r.id] = r; });
      function chainGet(r, k) {
        var guard = 0, cur = r;
        while (cur && guard++ < 8) {
          if (own(cur, k) && cur[k] != null && cur[k] !== '') return cur[k];
          cur = cur.p ? byId[cur.p] : null;
        }
        return null;
      }
      var out = {};
      src.forEach(function (r) {
        var e = {};
        for (var k in r) if (own(r, k)) e[k] = r[k];
        INHERIT.forEach(function (k) { if (e[k] == null || e[k] === '') { var v = chainGet(r, k); if (v != null) e[k] = v; } });
        e.h = range(e.h); e.sg = range(e.sg);
        e.lu = arr(e.lu); e.tr = arr(e.tr); e.c = arr(e.c); e.pt = arr(e.pt); e.hb = arr(e.hb); e.fm = arr(e.fm);
        e.cf = arr(e.cf); e.lk = arr(e.lk); e.zo = arr(e.zo);
        e.ch = String(e.ch || '').split('').filter(function (x) { return /[RSPHTEC]/.test(x); });
        e.mg = Number(e.mg || 0); e.r = Number(e.r || 3); e.mc = !!e.mc; e.nw = !!e.nw;
        e.stc = streakCodes(e.st);
        e.places = placesOf(e.loc);
        e.reg = regionsOf(e.loc);
        e.fizz = STRONG_FIZZ[e.id] || STRONG_FIZZ[e.p] ? 2 : (/CO₃/.test(e.f || '') ? 1 : 0);
        out[e.id] = e; list.push(e);
      });
      // children, root lineage, search keys
      var kids = {};
      list.forEach(function (e) {
        if (e.p && out[e.p]) (kids[e.p] = kids[e.p] || []).push(e.id);
      });
      list.forEach(function (e) {
        e.kids = kids[e.id] || [];
        var names = [e.n].concat(String(e.a || '').split(',')).map(norm).filter(Boolean);
        e.sn = norm(e.n); e.keys = names; e.keysNs = names.map(function (x) { return x.replace(/ /g, ''); });
        e.toks = {}; names.forEach(function (n) { n.split(' ').forEach(function (t) { if (t.length > 1) e.toks[t] = 1; }); });
        var pn = e.p && out[e.p] ? norm(out[e.p].n) : '';
        e.weak = norm([pn, e.loc, e.mi, label('type', e.t), e.fm.map(function (f) { return label('formation', f); }).join(' '),
          e.ch.map(function (c) { return label('chakra', c); }).join(' '), e.zo.map(function (z) { return ZODIAC[z] || ''; }).join(' ')].join(' '));
        e.wtoks = {}; e.weak.split(' ').forEach(function (t) { if (t.length > 2) e.wtoks[t] = 1; });
      });
      // wizard eligibility: not hidden, groups only when no eligible child species
      list.forEach(function (e) {
        e.wz = !e.nw;
        if (e.t === 'grp') e.wz = !e.kids.some(function (k) { return !out[k].nw; });
      });
      var diffs = {};
      ((raw && raw.diffs) || []).forEach(function (d) { diffs[pairKey(d[0], d[1])] = d[2]; });
      var countries = {};
      list.forEach(function (e) { e.places.forEach(function (p) { if (!/worldwide|lab|manufactured|ocean/i.test(p) && p.length < 40) countries[p] = (countries[p] || 0) + 1; }); });
      var clist = Object.keys(countries).sort(function (a, b) { return countries[b] - countries[a] || a.localeCompare(b); });
      return { list: list, byId: out, diffs: diffs, countries: clist };
    }
    function pairKey(a, b) { return a < b ? a + '|' + b : b + '|' + a; }
    function lineage(D, e) {
      var out = [], cur = e, g = 0;
      while (cur && cur.p && D.byId[cur.p] && g++ < 8) { cur = D.byId[cur.p]; out.push(cur); }
      return out;
    }

    // ---- search ---------------------------------------------------------------------------
    // Score one query token against an entry: 1 for exact name tokens, down to ~0.5 for typos.
    function tokenScore(e, t) {
      if (e.toks[t]) return 1;
      var best = 0, tol = tolerance(t.length);
      for (var k in e.toks) {
        if (k.length > t.length && k.indexOf(t) === 0) best = Math.max(best, t.length >= 3 ? 0.85 : 0.5);
        else if (tol) { var d = lev(t, k, tol); if (d <= tol) best = Math.max(best, 0.78 - 0.12 * d); }
      }
      return best;
    }
    function searchScore(e, q) {
      var qn = norm(q);
      if (!qn) return 0;
      var qs = qn.replace(/ /g, ''), s = 0;
      // whole-phrase against names and aliases
      for (var i = 0; i < e.keys.length; i++) {
        var k = e.keys[i], kn = e.keysNs[i];
        if (k === qn || kn === qs) { s = Math.max(s, i === 0 ? 120 : 105); continue; }
        if (k.indexOf(qn) === 0) s = Math.max(s, i === 0 ? 92 : 80);
        else if (qn.length >= 3 && k.indexOf(qn) > 0) s = Math.max(s, 66);
        var tol = tolerance(qs.length);
        if (tol && kn[0] === qs[0] && Math.abs(kn.length - qs.length) <= tol) {
          var d = lev(qs, kn, tol);
          if (d <= tol) s = Math.max(s, (i === 0 ? 88 : 80) - 10 * d);
        }
      }
      // token by token: names, then colors/effects, then weak fields (locality, meaning…)
      var toks = qn.split(' '), sum = 0, all = true, used = 0;
      for (var j = 0; j < toks.length; j++) {
        var t = toks[j]; if (!t) continue;
        var two = j + 1 < toks.length ? t + ' ' + toks[j + 1] : null;
        if (two && EFFECT_WORDS[two] && e.pt.indexOf(EFFECT_WORDS[two]) >= 0) { sum += 0.7; j++; used++; continue; }
        var ts = tokenScore(e, t), sc = ts;
        var cw = COLOR_WORDS[t];
        if (cw) { if (e.c.indexOf(cw) >= 0) sc = Math.max(sc, 0.75 - Math.min(0.3, e.c.length * 0.025)); }
        var ew = EFFECT_WORDS[t];
        if (ew && e.pt.indexOf(ew) >= 0) sc = Math.max(sc, 0.7);
        if (sc < 0.5) {
          if (e.wtoks[t]) sc = Math.max(sc, 0.55);
          else if (t.length >= 4 && e.weak.indexOf(t) >= 0) sc = Math.max(sc, 0.5);
        }
        if (sc <= 0) all = false;
        sum += sc; used++;
      }
      if (used && all) s = Math.max(s, 60 * sum / used + (used > 1 ? 4 : 0));
      if (s > 0) s += (5 - e.r) * 0.6;   // gentle nudge toward common stones on ties
      return s;
    }
    function matchesFilters(e, f) {
      if (!f) return true;
      if (f.colors && f.colors.length && !f.colors.some(function (c) { return e.c.indexOf(c) >= 0; })) return false;
      if (f.types && f.types.length && f.types.indexOf(e.t) < 0) return false;
      if (f.rarity && f.rarity.length && f.rarity.indexOf(e.r) < 0) return false;
      if (f.systems && f.systems.length && f.systems.indexOf(e.cs) < 0) return false;
      if (f.chakras && f.chakras.length && !f.chakras.some(function (c) { return e.ch.indexOf(c) >= 0; })) return false;
      if (f.forms && f.forms.length && !f.forms.some(function (c) { return e.fm.indexOf(c) >= 0; })) return false;
      if (f.effects && f.effects.length && !f.effects.some(function (c) { return e.pt.indexOf(c) >= 0; })) return false;
      if (f.country && !e.places.some(function (p) { return p === f.country; })) return false;
      if ((f.hMin != null || f.hMax != null)) {
        if (!e.h) return false;
        var lo = f.hMin == null ? 0 : f.hMin, hi = f.hMax == null ? 10 : f.hMax;
        if (e.h[1] < lo || e.h[0] > hi) return false;
      }
      if (f.owned && !f.owned[e.id]) return false;
      return true;
    }
    var SORTS = [
      { id: 'rel', label: 'Best match' }, { id: 'az', label: 'Name A–Z' }, { id: 'rare', label: 'Rarest first' },
      { id: 'common', label: 'Most common first' }, { id: 'hard', label: 'Hardest first' }, { id: 'soft', label: 'Softest first' }, { id: 'heavy', label: 'Heaviest first' }
    ];
    function search(D, q, f, sort) {
      var qn = norm(q), res = [];
      D.list.forEach(function (e) {
        if (!matchesFilters(e, f)) return;
        var s = qn ? searchScore(e, q) : 0;
        if (qn && s < 30) return;
        res.push({ e: e, s: s });
      });
      var by = {
        az: function (a, b) { return a.e.n.localeCompare(b.e.n); },
        rare: function (a, b) { return b.e.r - a.e.r || a.e.n.localeCompare(b.e.n); },
        common: function (a, b) { return a.e.r - b.e.r || a.e.n.localeCompare(b.e.n); },
        hard: function (a, b) { return hv(b.e, 1) - hv(a.e, 1) || a.e.n.localeCompare(b.e.n); },
        soft: function (a, b) { return hv(a.e, 0) - hv(b.e, 0) || a.e.n.localeCompare(b.e.n); },
        heavy: function (a, b) { return sv(b.e) - sv(a.e) || a.e.n.localeCompare(b.e.n); },
        rel: function (a, b) { return b.s - a.s || a.e.r - b.e.r || a.e.n.localeCompare(b.e.n); }
      };
      var cmp = by[sort] || by.rel;
      if ((!sort || sort === 'rel') && !qn) cmp = by.az;
      res.sort(cmp);
      return res;
    }
    function hv(e, i) { return e.h ? e.h[i] : (i ? -1 : 99); }
    function sv(e) { return e.sg ? e.sg[1] : 0; }

    // ---- identification wizard -------------------------------------------------------------
    var HARD_BINS = {
      a: { lo: 1, hi: 2.5, label: 'Fingernail scratches it' },
      b: { lo: 2.5, hi: 3.5, label: 'A copper coin scratches it (fingernail doesn’t)' },
      c: { lo: 3.5, hi: 5.5, label: 'Steel scratches it (coin doesn’t)' },
      d: { lo: 5.5, hi: 10, label: 'It scratches glass; steel can’t scratch it' },
      e: { lo: 7.5, hi: 10, label: 'It scratches quartz too' }
    };
    var HEFT_BINS = {
      vlight: { lo: 0, hi: 1.6, label: 'Feather-light' }, light: { lo: 1.4, hi: 2.4, label: 'Surprisingly light' }, normal: { lo: 2.4, hi: 3.3, label: 'Normal for a stone' },
      heavy: { lo: 3.3, hi: 5, label: 'Noticeably heavy' }, vheavy: { lo: 5, hi: 30, label: 'Very heavy, like metal' }
    };
    var LU_GROUP = { vit: 'g', ada: 'g', wax: 'w', grs: 'w', res: 'w', met: 'm', sbm: 'm', sil: 's', prl: 'p', dul: 'd' };
    var PRIOR = [0, 1.2, 0.6, 0, -1.2, -2.5];
    var STRONG = -2.5;

    function scoreEntry(D, e, A) {
      var s = PRIOR[e.r] || 0, why = [], hard = 0;
      function add(v, text) { s += v; why.push({ v: v, t: text }); if (v <= STRONG) hard++; }
      var raw = A.form === 'raw', polished = A.form && A.form !== 'raw';
      // form
      if (raw && e.t === 'syn' && e.fm.indexOf('syn') >= 0 && !/aura|quartz|bismuth/.test(e.id)) add(-1.5, 'Man-made — not found as natural rough');
      if (A.form === 'cut' && e.t === 'rck') add(-0.5, 'Rocks are rarely faceted');
      if (polished && /^(not|rarely|seldom)\b/i.test(e.pol || '')) add(-1.2, 'Rarely ' + (A.form === 'cut' ? 'cut' : 'tumbled or polished'));
      // color
      if (A.color && A.color.length) {
        var m = A.color.filter(function (c) { return e.c.indexOf(c) >= 0; });
        var nc = e.c.length || 1, names = m.map(function (c) { return label('color', c).toLowerCase(); }).join(' & ');
        if (!m.length) {
          if (e.c.indexOf('mul') >= 0) add(-0.5, 'Multicolored stone; your colors aren’t typical');
          else add(-2.5, 'Not usually ' + A.color.map(function (c) { return label('color', c).toLowerCase(); }).join(' or ') + ' (typical: ' + e.c.map(function (c) { return label('color', c).toLowerCase(); }).join(', ') + ')');
        } else {
          var spec = Math.max(0.6, 2.2 - 0.15 * nc);
          var v = spec * (0.6 + 0.4 * m.length / A.color.length);
          if (A.color.length > m.length) v -= 0.3 * (A.color.length - m.length);
          add(v, 'Comes in ' + names + (nc <= 2 ? ' — its signature color' : ''));
          if (e.mc) {
            var miss = e.c.filter(function (c) { return A.color.indexOf(c) < 0; });
            if (miss.length) add(-0.9 * miss.length, 'Should also show ' + miss.map(function (c) { return label('color', c).toLowerCase(); }).join(' & '));
          }
        }
      }
      // transparency
      if (A.tr && e.tr.length) {
        var has = function (x) { return e.tr.indexOf(x) >= 0; };
        if (A.tr === 't') { if (has('t')) add(1, 'Can be transparent'); else if (has('tl')) add(-0.5, 'Usually only translucent'); else add(-2.5, 'Always opaque'); }
        else if (A.tr === 'tl') { if (has('tl')) add(0.8, 'Typically translucent'); else if (has('t')) add(0.2, 'Transparent material can look translucent'); else add(-0.8, 'Usually fully opaque'); }
        else { if (has('o')) add(0.8, 'Often opaque'); else if (has('tl')) add(-0.4, 'Usually lets some light through'); else add(-2.5, 'Normally transparent'); }
      }
      // luster
      if (A.lu && e.lu.length) {
        var g = LU_GROUP[A.lu], groups = e.lu.map(function (l) { return LU_GROUP[l]; });
        var metalE = groups.indexOf('m') >= 0, metalOnly = groups.every(function (x) { return x === 'm'; });
        if (e.lu.indexOf(A.lu) >= 0) add(1.2, label('luster', A.lu) + ' luster fits');
        else if (groups.indexOf(g) >= 0) add(0.6, 'Similar luster (' + e.lu.map(function (l) { return label('luster', l).toLowerCase(); }).join(', ') + ')');
        else if (g === 'm' && !metalE) add(-3, 'Never metallic');
        else if (g !== 'm' && metalOnly) add(-3, 'Always metallic');
        else add(polished ? -0.6 : -1.3, 'Luster is usually ' + e.lu.map(function (l) { return label('luster', l).toLowerCase(); }).join(' or '));
      }
      // pattern
      if (A.pat && A.pat.length) {
        A.pat.forEach(function (p) {
          if (p === 'sol') {
            if (!e.pt.length || e.pt.indexOf('sol') >= 0) add(0.6, 'Often evenly colored');
            else if (e.pt.every(function (x) { return SPECIAL[x]; })) add(-1.5, 'Known for ' + e.pt.map(function (x) { return label('pattern', x).toLowerCase(); }).join(', '));
            else add(-0.4, 'Usually patterned');
          } else if (e.pt.indexOf(p) >= 0) add(SPECIAL[p] ? 2.2 : 1.2, label('pattern', p) + ' is typical');
          else add(SPECIAL[p] ? -2.5 : -0.8, 'Doesn’t show ' + label('pattern', p).toLowerCase());
        });
        var lead = e.pt[0];
        if (lead && SPECIAL[lead] && lead !== 'drz' && A.pat.indexOf(lead) < 0 && !(lead === 'cc')) add(-1.2, 'Usually shows an obvious ' + label('pattern', lead).toLowerCase());
      }
      // crystal shape (raw only)
      if (raw && A.shape && e.hb.length) {
        if (e.hb.indexOf(A.shape) >= 0) add(1.5, label('habit', A.shape) + ' are a typical form');
        else if (A.shape === 'msv' || A.shape === 'gra') add(e.hb.indexOf('msv') >= 0 || e.hb.indexOf('gra') >= 0 ? 0.5 : -0.3, 'Shapeless masses');
        else add(-1, 'Doesn’t usually form ' + label('habit', A.shape).toLowerCase());
      }
      // hardness
      if (A.hard && HARD_BINS[A.hard] && e.h) {
        var b = HARD_BINS[A.hard], gap = Math.max(0, b.lo - e.h[1], e.h[0] - b.hi);
        var hs = 'Hardness ' + fmtRange(e.h);
        if (gap === 0) add(1.8, hs + ' fits your scratch test');
        else if (gap <= 0.5) add(0.2, hs + ' — borderline');
        else if (gap <= 1) add(-1.5, hs + ' doesn’t quite fit');
        else add(-4, hs + ' contradicts your scratch test');
      }
      // heft
      if (A.heft && HEFT_BINS[A.heft] && e.sg) {
        var hb = HEFT_BINS[A.heft], hg = Math.max(0, hb.lo - e.sg[1], e.sg[0] - hb.hi);
        var ss = 'Specific gravity ' + fmtRange(e.sg);
        if (hg === 0) add(1, ss + ' matches the weight');
        else if (hg <= 0.25) add(0, ss + ' — close');
        else if (hg <= 0.8) add(-1.5, ss + ' — weight doesn’t fit');
        else add(-3, ss + ' — far ' + (hb.lo > e.sg[1] ? 'lighter' : 'heavier') + ' than you describe');
      }
      // magnetism
      if (A.mag) {
        var mg = e.mg;
        if (A.mag === 'strong') add(mg === 2 ? 4 : mg === 1 ? 1 : -4, mg === 2 ? 'Strongly magnetic' : mg === 1 ? 'Only weakly magnetic' : 'Not magnetic');
        else if (A.mag === 'weak') add(mg === 1 ? 2.5 : mg === 2 ? 1 : -2, mg === 1 ? 'Weakly magnetic' : mg === 2 ? 'Usually strongly magnetic' : 'Not magnetic');
        else add(mg === 2 ? -4 : mg === 1 ? -0.5 : 0.2, mg === 2 ? 'Should stick to a magnet' : mg === 1 ? 'Can be weakly magnetic' : 'Not magnetic');
      }
      // streak
      if (A.streak && e.st) {
        if (e.stc[A.streak]) add(2, 'Streak ' + e.st);
        else add(-2.5, 'Streak should be ' + e.st);
      }
      // vinegar
      if (A.fizz) {
        if (A.fizz === 'yes') add(e.fizz === 2 ? 2.5 : e.fizz === 1 ? 0.8 : -3, e.fizz === 2 ? 'Carbonate — fizzes in acid' : e.fizz === 1 ? 'Carbonate — fizzes weakly or when powdered' : 'Not a carbonate; shouldn’t fizz');
        else add(e.fizz === 2 ? -2 : e.fizz === 1 ? 0.2 : 0.3, e.fizz === 2 ? 'Should fizz in vinegar' : e.fizz === 1 ? 'Fizzes only weakly' : 'No fizz expected');
      }
      // region
      if (A.region && A.region !== 'any') {
        var rk = Object.keys(e.reg);
        if (rk.length) { if (e.reg[A.region]) add(0.5, 'Found in ' + regionLabel(A.region)); else add(-0.6, 'Not known from ' + regionLabel(A.region)); }
      }
      return { e: e, s: s, why: why, hard: hard };
    }
    function regionLabel(id) { for (var i = 0; i < REGIONS.length; i++) if (REGIONS[i].id === id) return REGIONS[i].label; return id; }
    function fmtNum(n) { return (Math.round(n * 100) / 100).toString(); }
    function fmtRange(r) { return !r ? '–' : r[0] === r[1] ? fmtNum(r[0]) : fmtNum(r[0]) + '–' + fmtNum(r[1]); }
    function answered(A) {
      var n = 0;
      for (var k in A) if (own(A, k) && A[k] != null && !(Array.isArray(A[k]) && !A[k].length) && A[k] !== 'skip') n++;
      return n;
    }
    var SHARP = 1.25;   // softmax sharpness: how strongly score gaps turn into confidence
    function identify(D, A, opts) {
      A = A || {};
      var res = [];
      D.list.forEach(function (e) { if (e.wz) res.push(scoreEntry(D, e, A)); });
      var max = -Infinity;
      res.forEach(function (r) { if (r.s > max) max = r.s; });
      var z = 0;
      res.forEach(function (r) { r.w = Math.exp(SHARP * (r.s - max)); z += r.w; });
      res.forEach(function (r) { r.p = r.w / z; });
      res.sort(function (a, b) { return b.s - a.s || a.e.r - b.e.r; });
      var candidates = res.filter(function (r) { return r.hard === 0; }).length;
      return { ranked: res.slice(0, (opts && opts.limit) || 12), candidates: candidates, total: res.length, answered: answered(A) };
    }

    // How to tell two entries apart: the hand-written note when there is one, then the
    // property differences big enough to test at home.
    function distinguish(D, a, b) {
      var out = [];
      var note = D.diffs[pairKey(a.id, b.id)];
      if (!note) {
        var la = lineage(D, a), lb = lineage(D, b);
        for (var i = 0; i < la.length && !note; i++) note = D.diffs[pairKey(la[i].id, b.id)];
        for (var j = 0; j < lb.length && !note; j++) note = D.diffs[pairKey(a.id, lb[j].id)];
      }
      if (note) out.push(note);
      if (a.h && b.h) {
        var ha = (a.h[0] + a.h[1]) / 2, hb = (b.h[0] + b.h[1]) / 2;
        if (Math.abs(ha - hb) >= 1.2) {
          var hard = ha > hb ? a : b, soft = ha > hb ? b : a;
          out.push('Hardness: ' + hard.n + ' is ' + fmtRange(hard.h) + ', ' + soft.n + ' only ' + fmtRange(soft.h) + scratchHint(soft.h, hard.h));
        }
      }
      if (a.sg && b.sg) {
        var sa = (a.sg[0] + a.sg[1]) / 2, sb = (b.sg[0] + b.sg[1]) / 2;
        if (Math.abs(sa - sb) / Math.min(sa, sb) >= 0.15) {
          var hv2 = sa > sb ? a : b, lt = sa > sb ? b : a;
          out.push('Weight: ' + hv2.n + ' (SG ' + fmtRange(hv2.sg) + ') feels heavier than ' + lt.n + ' (SG ' + fmtRange(lt.sg) + ') for the same size.');
        }
      }
      if (a.mg !== b.mg && Math.max(a.mg, b.mg) === 2) out.push('Magnet: ' + (a.mg > b.mg ? a.n : b.n) + ' sticks to a magnet; ' + (a.mg > b.mg ? b.n : a.n) + ' doesn’t.');
      var sk = Object.keys(a.stc).join(), sk2 = Object.keys(b.stc).join();
      if (a.st && b.st && sk !== sk2 && !(a.stc.wht && b.stc.wht)) out.push('Streak: ' + a.n + ' leaves ' + a.st + '; ' + b.n + ' leaves ' + b.st + '.');
      if ((a.fizz === 2) !== (b.fizz === 2)) out.push('Vinegar: ' + (a.fizz === 2 ? a.n : b.n) + ' fizzes in a drop of vinegar; ' + (a.fizz === 2 ? b.n : a.n) + ' doesn’t.');
      var spa = a.pt.filter(function (p) { return SPECIAL[p] && b.pt.indexOf(p) < 0; }), spb = b.pt.filter(function (p) { return SPECIAL[p] && a.pt.indexOf(p) < 0; });
      if (spa.length) out.push('Look: ' + a.n + ' can show ' + spa.map(function (p) { return label('pattern', p).toLowerCase(); }).join(', ') + '.');
      if (spb.length) out.push('Look: ' + b.n + ' can show ' + spb.map(function (p) { return label('pattern', p).toLowerCase(); }).join(', ') + '.');
      if (!out.length) out.push('They are very similar by eye; a gemologist’s refractive index or specific gravity test is the reliable way to tell them apart.');
      return out;
    }
    function scratchHint(soft, hard) {
      if (hard[0] >= 5.5 && soft[1] < 5.5) return ' — the harder one scratches glass, the softer one doesn’t.';
      if (soft[1] <= 2.5) return ' — a fingernail marks the softer one.';
      if (soft[1] <= 5.5 && hard[0] > 5.5) return ' — a steel blade scratches only the softer one.';
      return '.';
    }

    // ---- collections ------------------------------------------------------------------------
    var FORMS = [
      { id: 'raw', label: 'Raw' }, { id: 'tumbled', label: 'Tumbled' }, { id: 'polished', label: 'Polished' },
      { id: 'cut', label: 'Faceted' }, { id: 'cluster', label: 'Cluster' }, { id: 'point', label: 'Point / tower' },
      { id: 'sphere', label: 'Sphere' }, { id: 'carving', label: 'Carving' }, { id: 'slab', label: 'Slab / slice' },
      { id: 'geode', label: 'Geode' }, { id: 'jewelry', label: 'Jewelry' }, { id: 'specimen', label: 'Specimen' }
    ];
    function defaultCollections(now) {
      return { v: 1, cols: [{ id: 'main', name: 'My collection', kind: 'own', t: 0 }, { id: 'wish', name: 'Wishlist', kind: 'wish', t: 0 }], items: [], del: {} };
    }
    function str(v, max) { return typeof v === 'string' ? v.slice(0, max || 200) : ''; }
    function num(v) { var n = typeof v === 'number' ? v : parseFloat(v); return isFinite(n) ? n : null; }
    function normalizeColl(x) {
      var out = defaultCollections();
      if (!x || typeof x !== 'object') return out;
      var del = {};
      if (x.del && typeof x.del === 'object') for (var k in x.del) if (own(x.del, k) && isFinite(x.del[k])) del[String(k).slice(0, 40)] = Number(x.del[k]);
      var cols = {};
      out.cols.forEach(function (c) { cols[c.id] = c; });
      (Array.isArray(x.cols) ? x.cols : []).forEach(function (c) {
        if (!c || typeof c.id !== 'string' || !c.id) return;
        var t = Number(c.t) || 0;
        var prev = cols[c.id];
        if (prev && prev.t > t) return;
        cols[c.id] = { id: c.id.slice(0, 40), name: str(c.name, 60) || 'Collection', kind: c.kind === 'wish' ? 'wish' : 'own', t: t };
      });
      var items = {};
      (Array.isArray(x.items) ? x.items : []).forEach(function (it) {
        if (!it || typeof it.id !== 'string' || typeof it.s !== 'string') return;
        var t = Number(it.t) || 0;
        if (items[it.id] && items[it.id].t > t) return;
        items[it.id] = {
          id: it.id.slice(0, 40), c: typeof it.c === 'string' ? it.c.slice(0, 40) : 'main', s: it.s.slice(0, 60),
          nk: str(it.nk, 80), fm: str(it.fm, 20), sz: str(it.sz, 40), wt: str(it.wt, 40), src: str(it.src, 120),
          pr: num(it.pr), dt: /^\d{4}-\d{2}-\d{2}$/.test(it.dt || '') ? it.dt : '', nt: str(it.nt, 2000), t: t
        };
      });
      out.del = del;
      out.cols = Object.keys(cols).map(function (k) { return cols[k]; }).filter(function (c) { return !(del['c:' + c.id] >= c.t && c.id !== 'main'); });
      var colIds = {}; out.cols.forEach(function (c) { colIds[c.id] = 1; });
      out.items = Object.keys(items).map(function (k) { return items[k]; }).filter(function (it) { return !(del[it.id] >= it.t); });
      out.items.forEach(function (it) { if (!colIds[it.c]) it.c = 'main'; });
      out.items.sort(function (a, b) { return a.t - b.t; });
      return out;
    }
    function mergeColl(a, b) {
      a = normalizeColl(a); b = normalizeColl(b);
      var del = {}, k;
      for (k in a.del) del[k] = a.del[k];
      for (k in b.del) del[k] = Math.max(del[k] || 0, b.del[k]);
      return normalizeColl({ cols: a.cols.concat(b.cols), items: a.items.concat(b.items), del: del });
    }
    function sameColl(a, b) { return JSON.stringify(normalizeColl(a)) === JSON.stringify(normalizeColl(b)); }
    function collStats(D, coll, cid) {
      var items = coll.items.filter(function (it) { return cid ? it.c === cid : true; });
      var st = { count: items.length, species: 0, value: 0, priced: 0, byColor: {}, byChakra: {}, byType: {}, rarest: null, hardest: null };
      var seen = {};
      items.forEach(function (it) {
        var e = D.byId[it.s];
        if (it.pr != null) { st.value += it.pr; st.priced++; }
        if (!e) return;
        if (!seen[e.id]) { seen[e.id] = 1; st.species++; }
        e.c.forEach(function (c) { st.byColor[c] = (st.byColor[c] || 0) + 1; });
        e.ch.forEach(function (c) { st.byChakra[c] = (st.byChakra[c] || 0) + 1; });
        st.byType[e.t] = (st.byType[e.t] || 0) + 1;
        if (!st.rarest || e.r > st.rarest.r || (e.r === st.rarest.r && e.n < st.rarest.n)) st.rarest = e;
        if (e.h && (!st.hardest || e.h[1] > st.hardest.h[1])) st.hardest = e;
      });
      st.value = Math.round(st.value * 100) / 100;
      return st;
    }
    function ownedMap(coll, kind) {
      var kinds = {}; coll.cols.forEach(function (c) { kinds[c.id] = c.kind; });
      var m = {};
      coll.items.forEach(function (it) { if (!kind || kinds[it.c] === kind) m[it.s] = (m[it.s] || 0) + 1; });
      return m;
    }
    function exportColl(coll) { return { app: 'cade-crystals', v: 1, exported: new Date().toISOString(), data: normalizeColl(coll) }; }
    function importColl(cur, json) {
      var x = typeof json === 'string' ? JSON.parse(json) : json;
      if (x && x.app === 'cade-crystals' && x.data) x = x.data;
      if (!x || !Array.isArray(x.items)) throw new Error('Not a Crystals collection file');
      return mergeColl(cur, x);
    }

    // ---- swatches ---------------------------------------------------------------------------
    function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
    function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    function hexRgb(h) { h = String(h).replace('#', ''); if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join(''); var n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
    function rgbHex(r) { return '#' + r.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
    function mix(a, b, t) { var x = hexRgb(a), y = hexRgb(b); return rgbHex([0, 1, 2].map(function (i) { return x[i] + (y[i] - x[i]) * t; })); }
    var SHAPE_OF = { cub: 'cube', oct: 'octa', pyr: 'octa', dod: 'dodeca', hex: 'points', pri: 'prisms', tab: 'plates', bla: 'plates', shs: 'plates', ndl: 'needles', fib: 'needles', bot: 'botryoidal', geo: 'geode', nod: 'nodule', dru: 'druzy', rho: 'rhomb', nug: 'nugget', den: 'nugget', msv: 'chunk', gra: 'chunk', sta: 'chunk' };
    var SHOWY = ['poc', 'lab', 'adu', 'avn'];
    var PAT_ORDER = ['poc', 'lab', 'adu', 'chat', 'ast', 'avn', 'iri', 'orb', 'bnd', 'den', 'spk', 'vei', 'ndl', 'zon', 'brc', 'drz', 'inc', 'cc', 'sol'];
    function palette(e) {
      if (e.sw && e.sw.length) return e.sw.slice(0, 3);
      var cs = e.c.filter(function (c) { return c !== 'mul'; });
      var hx = cs.map(function (c) { return MAP.color[c].hex; });
      if (!hx.length) hx = ['#8a8a8a'];
      return [hx[0], hx[1] || mix(hx[0], '#ffffff', 0.35), hx[2] || mix(hx[0], '#000000', 0.3)];
    }
    // Faceted when the description says so; otherwise only clear, even-colored stones
    // whose polished look isn't described as a cabochon, tumble, bead or carving.
    function wantsFacet(e, trans, metal, pattern) {
      var pol = e.pol || '';
      if (/facet|brilliant|step.cut|emerald.cut/i.test(pol) && !/rarely facet|seldom facet|not facet|too soft to facet/i.test(pol)) return true;
      if (trans !== 'clear' || metal || e.t === 'rck' || e.t === 'org' || !e.h || e.h[1] < 5.5) return false;
      if (!/^(sol|inc|zon|cc|iri)$/.test(pattern)) return false;
      return !/cabochon|tumbl|bead|sphere|carv|slab|natural|\b(not|rarely|seldom)\b|left as/i.test(pol);
    }
    function swatchParams(e) {
      var shape = 'chunk';
      for (var i = 0; i < e.hb.length; i++) if (SHAPE_OF[e.hb[i]]) { shape = SHAPE_OF[e.hb[i]]; break; }
      if (e.hb.indexOf('geo') >= 0 && e.t !== 'min') shape = 'geode';
      // the first listed pattern is the typical look, unless a showy effect defines the stone
      var pattern = e.pt[0] || 'sol';
      for (var j = 0; j < SHOWY.length; j++) if (e.pt.indexOf(SHOWY[j]) >= 0) { pattern = SHOWY[j]; break; }
      var metal = e.lu[0] === 'met' || (e.lu.indexOf('met') >= 0 && e.lu.length === 1);
      var trans = e.tr[0] === 't' ? 'clear' : e.tr[0] === 'tl' ? 'trans' : 'opaque';
      return { id: e.id, shape: shape, pattern: pattern, metal: metal, trans: trans, pal: palette(e), seed: hash(e.id), facet: wantsFacet(e, trans, metal, pattern) };
    }

    function f1(n) { return Math.round(n * 10) / 10; }
    function pts(a) { return a.map(function (p) { return f1(p[0]) + ',' + f1(p[1]); }).join(' '); }

    // Pattern layer drawn inside the polished stone's clip, in a 100×100 box.
    function patternSvg(P, R, uid) {
      var p = P.pal, h = '', i, n;
      switch (P.pattern) {
        case 'bnd':
          n = 7 + Math.floor(R() * 4);
          for (i = n; i > 0; i--) {
            var rx = 6 + i * (48 / n), ry = rx * (0.55 + R() * 0.2), cx = 44 + R() * 12, cy = 52 + R() * 8;
            h += '<ellipse cx="' + f1(cx) + '" cy="' + f1(cy) + '" rx="' + f1(rx) + '" ry="' + f1(ry) + '" fill="' + (i % 2 ? p[1] : p[0]) + '" opacity="0.85"/>';
          }
          break;
        case 'spk':
          for (i = 0; i < 40; i++) h += '<circle cx="' + f1(R() * 100) + '" cy="' + f1(R() * 100) + '" r="' + f1(0.8 + R() * 3.2) + '" fill="' + (R() < 0.6 ? p[1] : p[2]) + '"/>';
          break;
        case 'vei':
          for (i = 0; i < 6; i++) {
            var x = R() * 100, y = R() * 100, d = 'M' + f1(x) + ' ' + f1(y);
            for (var k = 0; k < 6; k++) { x += (R() - 0.5) * 34; y += (R() - 0.3) * 22; d += ' L' + f1(x) + ' ' + f1(y); }
            h += '<path d="' + d + '" stroke="' + p[2] + '" stroke-width="' + f1(0.6 + R() * 1.4) + '" fill="none" opacity="0.8"/>';
          }
          break;
        case 'poc':
          for (i = 0; i < 26; i++) {
            var hue = Math.floor(R() * 360);
            h += '<polygon points="' + pts(blob(R, 8 + R() * 84, 8 + R() * 84, 4 + R() * 9, 5)) + '" fill="hsl(' + hue + ',85%,58%)" opacity="0.75"/>';
          }
          break;
        case 'lab':
          h += '<ellipse cx="38" cy="44" rx="34" ry="20" fill="url(#lb1' + uid + ')"/><ellipse cx="64" cy="62" rx="30" ry="16" fill="url(#lb2' + uid + ')"/>';
          break;
        case 'adu':
          h += '<ellipse cx="46" cy="40" rx="30" ry="22" fill="url(#ad' + uid + ')"/>';
          break;
        case 'chat':
          for (i = 0; i < 14; i++) h += '<rect x="0" y="' + f1(i * 7.5) + '" width="100" height="3.6" fill="' + (i % 2 ? p[1] : p[2]) + '" opacity="0.5"/>';
          h += '<rect x="0" y="40" width="100" height="16" fill="url(#ch' + uid + ')"/>';
          break;
        case 'ast':
          for (i = 0; i < 3; i++) { var a = i * Math.PI / 3 + 0.3; h += '<line x1="' + f1(50 - Math.cos(a) * 40) + '" y1="' + f1(50 - Math.sin(a) * 40) + '" x2="' + f1(50 + Math.cos(a) * 40) + '" y2="' + f1(50 + Math.sin(a) * 40) + '" stroke="#fff" stroke-width="1.6" opacity="0.75" stroke-linecap="round"/>'; }
          break;
        case 'avn':
          for (i = 0; i < 70; i++) h += '<circle cx="' + f1(R() * 100) + '" cy="' + f1(R() * 100) + '" r="' + f1(0.4 + R() * 0.9) + '" fill="' + (R() < 0.5 ? '#fff' : p[1]) + '" opacity="' + f1(0.5 + R() * 0.5) + '"/>';
          break;
        case 'den':
          for (i = 0; i < 5; i++) h += branch(R, 10 + R() * 80, 90, -Math.PI / 2 + (R() - 0.5), 4, p[2]);
          break;
        case 'ndl':
          for (i = 0; i < 18; i++) { var ax = R() * 100, ay = R() * 100, an = R() * Math.PI, L = 15 + R() * 40; h += '<line x1="' + f1(ax) + '" y1="' + f1(ay) + '" x2="' + f1(ax + Math.cos(an) * L) + '" y2="' + f1(ay + Math.sin(an) * L) + '" stroke="' + p[1] + '" stroke-width="0.8" opacity="0.9"/>'; }
          break;
        case 'orb':
          for (i = 0; i < 7; i++) { var ox = R() * 100, oy = R() * 100, or = 5 + R() * 9; h += '<circle cx="' + f1(ox) + '" cy="' + f1(oy) + '" r="' + f1(or) + '" fill="' + p[1] + '" stroke="' + p[2] + '" stroke-width="1.6"/><circle cx="' + f1(ox) + '" cy="' + f1(oy) + '" r="' + f1(or * 0.45) + '" fill="' + p[2] + '" opacity="0.7"/>'; }
          break;
        case 'zon':
          h += '<polygon points="0,0 100,0 100,' + f1(30 + R() * 20) + ' 0,' + f1(55 + R() * 20) + '" fill="' + p[1] + '" opacity="0.8"/>';
          break;
        case 'iri':
          h += '<rect x="0" y="0" width="100" height="100" fill="url(#ir' + uid + ')" opacity="0.6"/>';
          break;
        case 'brc':
          for (i = 0; i < 12; i++) h += '<polygon points="' + pts(blob(R, R() * 100, R() * 100, 6 + R() * 10, 4)) + '" fill="' + (R() < 0.5 ? p[1] : p[0]) + '" stroke="' + p[2] + '" stroke-width="1.2"/>';
          break;
        case 'drz':
          for (i = 0; i < 90; i++) h += '<circle cx="' + f1(R() * 100) + '" cy="' + f1(R() * 100) + '" r="' + f1(0.5 + R() * 1.1) + '" fill="#fff" opacity="' + f1(0.3 + R() * 0.6) + '"/>';
          break;
        case 'inc':
          for (i = 0; i < 4; i++) h += '<ellipse cx="' + f1(20 + R() * 60) + '" cy="' + f1(20 + R() * 60) + '" rx="' + f1(6 + R() * 14) + '" ry="' + f1(2 + R() * 4) + '" fill="' + p[2] + '" opacity="0.35" transform="rotate(' + Math.floor(R() * 180) + ' 50 50)"/>';
          break;
        case 'cc':
          h += '<rect x="0" y="0" width="100" height="100" fill="url(#cc' + uid + ')" opacity="0.7"/>';
          break;
      }
      return h;
    }
    function blob(R, cx, cy, r, n) {
      var out = [];
      for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2, rr = r * (0.7 + R() * 0.5); out.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
      return out;
    }
    function branch(R, x, y, a, depth, col) {
      if (depth <= 0) return '';
      var L = 8 + R() * 10, x2 = x + Math.cos(a) * L, y2 = y + Math.sin(a) * L;
      var s = '<line x1="' + f1(x) + '" y1="' + f1(y) + '" x2="' + f1(x2) + '" y2="' + f1(y2) + '" stroke="' + col + '" stroke-width="' + f1(depth * 0.45) + '" stroke-linecap="round" opacity="0.85"/>';
      return s + branch(R, x2, y2, a - 0.5 + R() * 0.3, depth - 1, col) + branch(R, x2, y2, a + 0.3 + R() * 0.3, depth - 1, col);
    }
    function defs(P, uid) {
      var p = P.pal;
      return '<defs>' +
        '<radialGradient id="bd' + uid + '" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="' + mix(p[0], '#ffffff', P.trans === 'opaque' ? 0.22 : 0.45) + '"/><stop offset="0.6" stop-color="' + p[0] + '"/><stop offset="1" stop-color="' + mix(p[0], '#000000', 0.35) + '"/></radialGradient>' +
        '<linearGradient id="mt' + uid + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + mix(p[0], '#ffffff', 0.6) + '"/><stop offset="0.45" stop-color="' + p[0] + '"/><stop offset="0.55" stop-color="' + mix(p[0], '#000000', 0.45) + '"/><stop offset="1" stop-color="' + mix(p[0], '#ffffff', 0.25) + '"/></linearGradient>' +
        '<radialGradient id="lb1' + uid + '"><stop offset="0" stop-color="' + (p[1] || '#2a7ab0') + '" stop-opacity="0.95"/><stop offset="1" stop-color="' + (p[1] || '#2a7ab0') + '" stop-opacity="0"/></radialGradient>' +
        '<radialGradient id="lb2' + uid + '"><stop offset="0" stop-color="' + (p[2] || '#c8a040') + '" stop-opacity="0.9"/><stop offset="1" stop-color="' + (p[2] || '#c8a040') + '" stop-opacity="0"/></radialGradient>' +
        '<radialGradient id="ad' + uid + '"><stop offset="0" stop-color="#e8f4ff" stop-opacity="0.95"/><stop offset="0.5" stop-color="#9ccaf2" stop-opacity="0.45"/><stop offset="1" stop-color="#9ccaf2" stop-opacity="0"/></radialGradient>' +
        '<linearGradient id="ch' + uid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.8"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
        '<linearGradient id="ir' + uid + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff4fa3"/><stop offset="0.3" stop-color="#ffd23f"/><stop offset="0.55" stop-color="#3fd38a"/><stop offset="0.8" stop-color="#3f8bff"/><stop offset="1" stop-color="#a24fff"/></linearGradient>' +
        '<linearGradient id="cc' + uid + '" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="' + p[0] + '" stop-opacity="0"/><stop offset="1" stop-color="' + (p[1] || p[0]) + '"/></linearGradient>' +
        '<radialGradient id="hl' + uid + '" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff" stop-opacity="0.85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
        '</defs>';
    }
    var uidN = 0;
    function svgPolished(P, size) {
      var R = rng(P.seed), uid = 'p' + (++uidN), p = P.pal;
      var body = P.metal ? 'url(#mt' + uid + ')' : 'url(#bd' + uid + ')';
      var h = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="' + size + '" height="' + size + '" aria-hidden="true">' + defs(P, uid);
      h += '<ellipse cx="50" cy="88" rx="34" ry="5" fill="#000" opacity="0.14"/>';
      if (P.facet) {
        // a round brilliant seen from above
        var ring = [], tbl = [], i, n = 8;
        for (i = 0; i < n; i++) { var a = (i + 0.5) / n * Math.PI * 2; ring.push([50 + Math.cos(a) * 40, 48 + Math.sin(a) * 40]); tbl.push([50 + Math.cos(a) * 20, 48 + Math.sin(a) * 20]); }
        h += '<polygon points="' + pts(ring) + '" fill="' + body + '" stroke="' + mix(p[0], '#000', 0.4) + '" stroke-width="0.8"/>';
        for (i = 0; i < n; i++) {
          var j = (i + 1) % n, shade = i % 2 ? mix(p[0], '#ffffff', 0.35 + R() * 0.2) : mix(p[0], '#000000', 0.12 + R() * 0.2);
          h += '<polygon points="' + pts([ring[i], ring[j], tbl[j], tbl[i]]) + '" fill="' + shade + '" opacity="0.55"/>';
        }
        h += '<polygon points="' + pts(tbl) + '" fill="' + mix(p[0], '#ffffff', 0.25) + '" opacity="0.75"/>';
        h += '<polygon points="' + pts([tbl[5], tbl[6], [50, 48]]) + '" fill="#fff" opacity="0.6"/>';
        if (P.pattern !== 'sol' && P.pattern !== 'inc') h += '<g opacity="0.35" clip-path="none">' + '</g>';
      } else {
        var rx = 40, ry = 34 + R() * 4;
        h += '<clipPath id="cl' + uid + '"><ellipse cx="50" cy="50" rx="' + rx + '" ry="' + f1(ry) + '"/></clipPath>';
        h += '<ellipse cx="50" cy="50" rx="' + rx + '" ry="' + f1(ry) + '" fill="' + body + '"/>';
        h += '<g clip-path="url(#cl' + uid + ')">' + patternSvg(P, R, uid) + '</g>';
        h += '<ellipse cx="50" cy="50" rx="' + rx + '" ry="' + f1(ry) + '" fill="none" stroke="' + mix(p[0], '#000', 0.45) + '" stroke-opacity="0.45" stroke-width="1"/>';
        h += '<ellipse cx="36" cy="32" rx="16" ry="8" fill="url(#hl' + uid + ')" opacity="' + (P.trans === 'opaque' ? 0.55 : 0.8) + '" transform="rotate(-24 36 32)"/>';
      }
      return h + '</svg>';
    }
    function svgRaw(P, size) {
      var R = rng(P.seed ^ 0x9e3779b9), uid = 'r' + (++uidN), p = P.pal, h, i;
      var c0 = p[0], lt = mix(c0, '#ffffff', P.metal ? 0.55 : 0.32), dk = mix(c0, '#000000', P.metal ? 0.5 : 0.32);
      var op = P.trans === 'clear' ? 0.82 : P.trans === 'trans' ? 0.92 : 1;
      var stroke = ' stroke="' + mix(c0, '#000', 0.5) + '" stroke-opacity="0.5" stroke-width="0.7" stroke-linejoin="round"';
      h = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="' + size + '" height="' + size + '" aria-hidden="true">' + defs(P, uid);
      h += '<ellipse cx="50" cy="90" rx="38" ry="5" fill="#000" opacity="0.14"/>';
      var matrix = '#8a8178', mLt = '#a79e94', mDk = '#635b53';
      function base() { return '<polygon points="' + pts([[10, 86], [20, 70], [44, 66], [70, 68], [90, 76], [86, 88], [50, 92]]) + '" fill="' + mDk + '"/><polygon points="' + pts([[20, 70], [44, 66], [70, 68], [90, 76], [60, 78], [30, 80]]) + '" fill="' + mLt + '"/>'; }
      function prism(x, yb, w, ht, tilt, pointy) {
        var hw = w / 2, tip = pointy ? w * 0.9 : 0, s = '';
        var b1 = [x - hw, yb], b2 = [x + hw, yb], t1 = [x - hw + tilt, yb - ht], t2 = [x + hw + tilt, yb - ht], mid = [x + tilt, yb - ht], ap = [x + tilt, yb - ht - tip];
        s += '<polygon points="' + pts([b1, [x, yb + 2], [x + tilt, yb - ht + 2], t1]) + '" fill="' + lt + '" opacity="' + op + '"' + stroke + '/>';
        s += '<polygon points="' + pts([[x, yb + 2], b2, t2, [x + tilt, yb - ht + 2]]) + '" fill="' + c0 + '" opacity="' + op + '"' + stroke + '/>';
        if (pointy) {
          s += '<polygon points="' + pts([t1, [x + tilt, yb - ht + 2], ap]) + '" fill="' + mix(lt, '#fff', 0.3) + '" opacity="' + op + '"' + stroke + '/>';
          s += '<polygon points="' + pts([[x + tilt, yb - ht + 2], t2, ap]) + '" fill="' + dk + '" opacity="' + op + '"' + stroke + '/>';
        } else s += '<polygon points="' + pts([t1, mid, t2, [x + tilt, yb - ht - 3]]) + '" fill="' + mix(lt, '#fff', 0.3) + '" opacity="' + op + '"' + stroke + '/>';
        return s;
      }
      switch (P.shape) {
        case 'points': case 'prisms':
          h += base();
          var nP = P.shape === 'points' ? 4 : 3;
          for (i = 0; i < nP; i++) {
            var w = P.shape === 'points' ? 12 + R() * 6 : 9 + R() * 5;
            h += prism(26 + i * (48 / nP) + R() * 8, 76 - R() * 4, w, 26 + R() * 30, (R() - 0.5) * 18, P.shape === 'points');
          }
          break;
        case 'cube':
          var cubes = [[38, 46, 26], [64, 60, 18], [28, 70, 14]];
          cubes.forEach(function (c) {
            var x = c[0], y = c[1], s = c[2];
            h += '<polygon points="' + pts([[x, y - s * 0.5], [x + s, y - s * 0.95], [x + s * 2, y - s * 0.5], [x + s, y - s * 0.05]]) + '" fill="' + lt + '" opacity="' + op + '"' + stroke + '/>';
            h += '<polygon points="' + pts([[x, y - s * 0.5], [x + s, y - s * 0.05], [x + s, y + s * 0.95], [x, y + s * 0.5]]) + '" fill="' + c0 + '" opacity="' + op + '"' + stroke + '/>';
            h += '<polygon points="' + pts([[x + s, y - s * 0.05], [x + s * 2, y - s * 0.5], [x + s * 2, y + s * 0.5], [x + s, y + s * 0.95]]) + '" fill="' + dk + '" opacity="' + op + '"' + stroke + '/>';
            if (P.metal) for (var k = 1; k < 4; k++) h += '<line x1="' + f1(x + s * k / 4) + '" y1="' + f1(y - s * 0.5 - s * 0.45 * k / 4 + 0.1) + '" x2="' + f1(x + s + s * k / 4) + '" y2="' + f1(y - s * 0.05 - s * 0.45 * k / 4) + '" stroke="' + dk + '" stroke-width="0.4" opacity="0.6"/>';
          });
          break;
        case 'octa': case 'dodeca':
          var cx = 50, cy = 50, rr = 32, top = [cx, cy - rr * 1.15], bot = [cx, cy + rr * 1.05], l = [cx - rr, cy], r2 = [cx + rr, cy], fr = [cx + 6, cy + 6];
          if (P.shape === 'dodeca') {
            var hex = []; for (i = 0; i < 6; i++) { var a2 = i / 6 * Math.PI * 2 - Math.PI / 2; hex.push([cx + Math.cos(a2) * rr, cy + Math.sin(a2) * rr]); }
            h += '<polygon points="' + pts(hex) + '" fill="' + c0 + '" opacity="' + op + '"' + stroke + '/>';
            var inner = hex.map(function (q) { return [cx + (q[0] - cx) * 0.45 - 4, cy + (q[1] - cy) * 0.45 - 4]; });
            for (i = 0; i < 6; i++) { var jn = (i + 1) % 6; h += '<polygon points="' + pts([hex[i], hex[jn], inner[jn], inner[i]]) + '" fill="' + (i < 3 ? dk : lt) + '" opacity="' + (op * 0.6) + '"' + stroke + '/>'; }
            h += '<polygon points="' + pts(inner) + '" fill="' + lt + '" opacity="' + op + '"' + stroke + '/>';
          } else {
            h += '<polygon points="' + pts([top, l, fr]) + '" fill="' + lt + '" opacity="' + op + '"' + stroke + '/>';
            h += '<polygon points="' + pts([top, fr, r2]) + '" fill="' + c0 + '" opacity="' + op + '"' + stroke + '/>';
            h += '<polygon points="' + pts([l, bot, fr]) + '" fill="' + c0 + '" opacity="' + op + '"' + stroke + '/>';
            h += '<polygon points="' + pts([fr, bot, r2]) + '" fill="' + dk + '" opacity="' + op + '"' + stroke + '/>';
          }
          break;
        case 'plates':
          for (i = 0; i < 5; i++) {
            var px = 22 + R() * 40, py = 30 + i * 10, pw = 30 + R() * 22, ph = 6 + R() * 6, sk = (R() - 0.5) * 16;
            h += '<polygon points="' + pts([[px, py], [px + pw, py + sk * 0.3], [px + pw + 4, py + ph + sk * 0.3], [px + 4, py + ph]]) + '" fill="' + (i % 2 ? c0 : lt) + '" opacity="' + op + '"' + stroke + '/>';
          }
          break;
        case 'needles':
          h += base();
          for (i = 0; i < 26; i++) { var an = -Math.PI / 2 + (R() - 0.5) * 2.2, L = 24 + R() * 40; h += '<line x1="50" y1="74" x2="' + f1(50 + Math.cos(an) * L) + '" y2="' + f1(74 + Math.sin(an) * L) + '" stroke="' + (i % 3 ? c0 : lt) + '" stroke-width="' + f1(0.8 + R() * 1.4) + '" stroke-linecap="round"/>'; }
          break;
        case 'botryoidal':
          for (i = 0; i < 16; i++) {
            var bx = 20 + R() * 60, by = 36 + R() * 40, br = 7 + R() * 9;
            h += '<circle cx="' + f1(bx) + '" cy="' + f1(by) + '" r="' + f1(br) + '" fill="url(#bd' + uid + ')"' + stroke + '/>';
            h += '<circle cx="' + f1(bx - br * 0.35) + '" cy="' + f1(by - br * 0.35) + '" r="' + f1(br * 0.3) + '" fill="#fff" opacity="0.4"/>';
          }
          break;
        case 'geode':
          var outer = blob(R, 50, 52, 40, 14), inn = blob(R, 50, 52, 28, 12);
          h += '<polygon points="' + pts(outer) + '" fill="' + matrix + '"/>';
          h += '<polygon points="' + pts(outer.map(function (q) { return [50 + (q[0] - 50) * 0.86, 52 + (q[1] - 52) * 0.86]; })) + '" fill="' + mix(p[1] || c0, '#ffffff', 0.4) + '"/>';
          h += '<polygon points="' + pts(inn) + '" fill="' + dk + '"/>';
          for (i = 0; i < 46; i++) {
            var ga = R() * Math.PI * 2, gr = R() * 26, gx = 50 + Math.cos(ga) * gr, gy = 52 + Math.sin(ga) * gr * 0.9, gs = 2 + R() * 4;
            h += '<polygon points="' + pts([[gx - gs, gy + gs], [gx, gy - gs * 1.3], [gx + gs, gy + gs]]) + '" fill="' + (R() < 0.5 ? c0 : lt) + '" opacity="0.95"/>';
          }
          break;
        case 'druzy':
          h += '<polygon points="' + pts(blob(R, 50, 56, 36, 11)) + '" fill="' + matrix + '"/>';
          h += '<polygon points="' + pts(blob(R, 50, 52, 30, 11)) + '" fill="' + c0 + '"/>';
          for (i = 0; i < 80; i++) h += '<circle cx="' + f1(24 + R() * 52) + '" cy="' + f1(30 + R() * 44) + '" r="' + f1(0.5 + R() * 1.3) + '" fill="' + (R() < 0.6 ? '#fff' : lt) + '" opacity="' + f1(0.4 + R() * 0.6) + '"/>';
          break;
        case 'rhomb':
          var o = [30, 70], u = [44, -14], v = [-10, -36];
          var A0 = o, A1 = [o[0] + u[0], o[1] + u[1]], A2 = [A1[0] + 28, A1[1] + 6], A3 = [o[0] + 28, o[1] + 6];
          var T0 = [A0[0] + v[0] + 22, A0[1] + v[1]], T1 = [A1[0] + v[0] + 22, A1[1] + v[1]];
          h += '<polygon points="' + pts([A0, A1, T1, T0]) + '" fill="' + lt + '" opacity="' + op + '"' + stroke + '/>';
          h += '<polygon points="' + pts([A0, A3, A2, A1]) + '" fill="' + c0 + '" opacity="' + op + '"' + stroke + '/>';
          h += '<polygon points="' + pts([A1, A2, [A2[0] + v[0] + 22, A2[1] + v[1]], T1]) + '" fill="' + dk + '" opacity="' + op + '"' + stroke + '/>';
          break;
        case 'nugget':
          h += '<polygon points="' + pts(blob(R, 50, 54, 30, 13)) + '" fill="' + (P.metal ? 'url(#mt' + uid + ')' : 'url(#bd' + uid + ')') + '"' + stroke + '/>';
          for (i = 0; i < 8; i++) h += '<circle cx="' + f1(30 + R() * 40) + '" cy="' + f1(36 + R() * 34) + '" r="' + f1(1 + R() * 3) + '" fill="' + dk + '" opacity="0.35"/>';
          break;
        case 'nodule':
          h += '<polygon points="' + pts(blob(R, 50, 54, 34, 16)) + '" fill="' + mix(c0, matrix, 0.45) + '"' + stroke + '/>';
          h += '<polygon points="' + pts(blob(R, 46, 50, 18, 9)) + '" fill="' + c0 + '" opacity="0.9"/>';
          for (i = 0; i < 24; i++) h += '<circle cx="' + f1(22 + R() * 56) + '" cy="' + f1(28 + R() * 50) + '" r="' + f1(0.6 + R() * 1.6) + '" fill="' + dk + '" opacity="0.35"/>';
          break;
        default: // chunk: an irregular broken lump with flat fracture faces
          var ch = blob(R, 50, 54, 34, 9), ctr = [44 + R() * 8, 46 + R() * 8];
          for (i = 0; i < ch.length; i++) {
            var nx = ch[(i + 1) % ch.length], t = R();
            h += '<polygon points="' + pts([ch[i], nx, ctr]) + '" fill="' + (t < 0.33 ? lt : t < 0.66 ? c0 : dk) + '" opacity="' + op + '"' + stroke + '/>';
          }
          if (P.pattern === 'bnd' || P.pattern === 'spk' || P.pattern === 'vei' || P.pattern === 'avn') {
            for (i = 0; i < 18; i++) h += '<circle cx="' + f1(28 + R() * 44) + '" cy="' + f1(34 + R() * 40) + '" r="' + f1(0.6 + R() * 1.6) + '" fill="' + (p[1] || lt) + '" opacity="0.7"/>';
          }
      }
      return h + '</svg>';
    }

    return {
      TYPES: TYPES, COLORS: COLORS, LUSTERS: LUSTERS, TRANS: TRANS, PATTERNS: PATTERNS, HABITS: HABITS, FORMATIONS: FORMATIONS,
      SYSTEMS: SYSTEMS, CHAKRAS: CHAKRAS, ZODIAC: ZODIAC, RARITY: RARITY, CARE: CARE, REGIONS: REGIONS, SORTS: SORTS, FORMS: FORMS,
      HARD_BINS: HARD_BINS, HEFT_BINS: HEFT_BINS, MAP: MAP, SPECIAL: SPECIAL,
      label: label, norm: norm, lev: lev, build: build, lineage: lineage, search: search, searchScore: searchScore, matchesFilters: matchesFilters,
      identify: identify, scoreEntry: scoreEntry, distinguish: distinguish, fmtRange: fmtRange, regionLabel: regionLabel, answered: answered,
      defaultCollections: defaultCollections, normalizeColl: normalizeColl, mergeColl: mergeColl, sameColl: sameColl, collStats: collStats,
      ownedMap: ownedMap, exportColl: exportColl, importColl: importColl,
      swatchParams: swatchParams, svgPolished: svgPolished, svgRaw: svgRaw, mix: mix, hash: hash
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =========================================================================
  // Panel UI
  // =========================================================================
  var Cade = window.Cade;
  Cade.loadCSS('crystals.css');
  var DATA_URL = Cade.asset('crystals-data.js');
  var PANEL_ID = 'crystals-panel';
  var TITLE = '💎 Crystals';
  var PREFS_KEY = 'cade-crystals-prefs', SHADOW_KEY = 'cade-crystals-shadow', WIZ_KEY = 'cade-crystals-wizard', WIKI_KEY = 'cade-crystals-wiki';
  var WIKI_TITLE = { moonstone: 'Moonstone (gemstone)', jet: 'Jet (lignite)', coral: 'Precious coral', serpentine: 'Serpentine subgroup', sunstone: 'Sunstone', 'clear-quartz': 'Quartz', 'black-tourmaline': 'Schorl', glass: 'Glass', 'iron-meteorite': 'Iron meteorite', chondrite: 'Chondrite', 'tigers-eye': 'Tiger’s eye', 'hawks-eye': 'Hawk’s eye', 'cats-eye-chrysoberyl': 'Chrysoberyl', 'lapis-lazuli': 'Lapis lazuli', jade: 'Jade', 'onyx-marble': 'Onyx marble', mica: 'Mica', feldspar: 'Feldspar' };

  var D = null, dataLoading = null, blob = null, coll = null, P = null, wikiMem = {};
  var prefs = { tab: 'cat', sort: 'rel', view: 'pol', f: {}, col: 'main' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 1800); } catch (e) {} }
  function haptic(ms) { try { if (Cade.haptic) Cade.haptic(ms); } catch (e) {} }
  function sget(k) { try { return Cade.store.get(k); } catch (e) { return null; } }
  function sset(k, v) { try { Cade.store.set(k, v); } catch (e) {} }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function money(n) { return n == null ? '' : '$' + (Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); }

  function loadPrefs() {
    try {
      var p = JSON.parse(sget(PREFS_KEY) || 'null');
      if (!p) return;
      if (/^(cat|wiz|col)$/.test(p.tab)) prefs.tab = p.tab;
      if (Model.SORTS.some(function (s) { return s.id === p.sort; })) prefs.sort = p.sort;
      if (p.view === 'raw' || p.view === 'pol') prefs.view = p.view;
      if (p.f && typeof p.f === 'object') prefs.f = p.f;
      if (typeof p.col === 'string') prefs.col = p.col;
    } catch (e) {}
  }
  function savePrefs() { sset(PREFS_KEY, JSON.stringify(prefs)); }

  function loadData() {
    if (D) return Promise.resolve();
    if (window.__cadeCrystalsData) { D = Model.build(window.__cadeCrystalsData); return Promise.resolve(); }
    if (dataLoading) return dataLoading;
    dataLoading = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = DATA_URL;
      s.onload = function () { try { D = Model.build(window.__cadeCrystalsData); resolve(); } catch (e) { dataLoading = null; reject(e); } };
      s.onerror = function () { dataLoading = null; reject(new Error('load failed')); };
      document.head.appendChild(s);
    });
    return dataLoading;
  }

  // ---- collection persistence: synced blob + local shadow ---------------------------------
  function loadColl() {
    if (coll) return;
    var shadow = null;
    try { blob = Cade.syncedBlob ? Cade.syncedBlob('crystals', { onChange: onRemote }) : null; } catch (e) { blob = null; }
    var cur = Model.normalizeColl(blob ? blob.get() : null);
    try { shadow = JSON.parse(sget(SHADOW_KEY) || 'null'); } catch (e) {}
    coll = shadow ? Model.mergeColl(shadow, cur) : cur;
    if (shadow && !Model.sameColl(coll, cur)) persistNow();
  }
  var persistT = 0;
  function persist() { clearTimeout(persistT); persistT = setTimeout(persistNow, 600); }
  function persistNow() {
    clearTimeout(persistT); persistT = 0;
    if (!coll) return;
    try { if (blob) blob.set(coll); } catch (e) {}
    sset(SHADOW_KEY, JSON.stringify(coll));
  }
  function onRemote(data) {
    var remote = Model.normalizeColl(data);
    coll = Model.mergeColl(coll || Model.defaultCollections(), remote);
    if (!Model.sameColl(coll, remote)) persist(); else sset(SHADOW_KEY, JSON.stringify(coll));
    if (P && P.tab === 'col') renderCol();
  }
  window.addEventListener('pagehide', function () { if (persistT) persistNow(); });

  // ---- swatches (cached per entry and view) -----------------------------------------------
  var svgCache = {};
  function swatch(e, kind, size) {
    var k = e.id + '|' + kind + '|' + size;
    if (!svgCache[k]) { var sp = Model.swatchParams(e); svgCache[k] = kind === 'raw' ? Model.svgRaw(sp, size) : Model.svgPolished(sp, size); }
    return svgCache[k];
  }
  function rarityDots(r) { var s = ''; for (var i = 1; i <= 5; i++) s += '<i class="' + (i <= r ? 'on' : '') + '"></i>'; return '<span class="cy-rd" title="' + esc(Model.RARITY[r]) + '">' + s + '</span>'; }
  function typeLine(e) {
    var t = Model.label('type', e.t), p = e.p && D.byId[e.p];
    if (!p) return t;
    if (e.t === 'var') return 'Variety of ' + p.n;
    if (p.t === 'grp' && e.t === 'min') return p.n + ' group';
    return t + ' · ' + p.n;
  }

  // =========================================================================
  // Shell
  // =========================================================================
  function shellHtml() {
    return '<div class="cy-root" tabindex="-1">' +
      '<div class="cy-top"><div class="cy-tabs" role="tablist">' +
      '<button type="button" class="cy-tab" data-tab="cat" role="tab">Catalog</button>' +
      '<button type="button" class="cy-tab" data-tab="wiz" role="tab">Identify</button>' +
      '<button type="button" class="cy-tab" data-tab="col" role="tab">Collection</button>' +
      '</div></div>' +
      '<div class="cy-view cy-vcat"></div><div class="cy-view cy-vwiz"></div><div class="cy-view cy-vcol"></div>' +
      '<div class="cy-sheet" tabindex="-1" hidden></div>' +
      '<input type="file" class="cy-file" accept="application/json,.json" hidden>' +
      '</div>';
  }
  function renderTab() {
    P.root.setAttribute('data-tab', P.tab);
    [].forEach.call(P.root.querySelectorAll('.cy-tab'), function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === P.tab); b.setAttribute('aria-selected', b.getAttribute('data-tab') === P.tab); });
    P.vcat.hidden = P.tab !== 'cat'; P.vwiz.hidden = P.tab !== 'wiz'; P.vcol.hidden = P.tab !== 'col';
    if (P.tab === 'cat') { if (!P.catBuilt) buildCat(); else renderList(); }
    else if (P.tab === 'wiz') renderWiz();
    else renderCol();
  }

  // =========================================================================
  // Catalog
  // =========================================================================
  function buildCat() {
    P.catBuilt = true;
    P.vcat.innerHTML =
      '<div class="cy-sbar"><div class="cy-search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>' +
      '<input type="search" class="cy-sin" placeholder="Name, color, place… e.g. “amethist”" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" aria-label="Search the catalog"></div>' +
      '<button type="button" class="cy-btn cy-fbtn" data-act="filters">Filters<span class="cy-fn"></span></button></div>' +
      '<div class="cy-fpanel" hidden></div><div class="cy-chips"></div>' +
      '<div class="cy-count"><span class="cy-cn"></span><label class="cy-sortl"><span>Sort</span><select class="cy-select cy-sort" aria-label="Sort">' + Model.SORTS.map(function (s) { return '<option value="' + s.id + '">' + esc(s.label) + '</option>'; }).join('') + '</select></label>' +
      '<span class="cy-seg cy-vseg"><button type="button" data-view="pol">Polished</button><button type="button" data-view="raw">Raw</button></span></div>' +
      '<div class="cy-list" role="list"></div>';
    P.sin = P.vcat.querySelector('.cy-sin');
    P.sin.value = P.q || '';
    P.vcat.querySelector('.cy-sort').value = prefs.sort;
    renderFilterPanel();
    renderList();
  }
  function f() { return prefs.f; }
  function filterCount() {
    var n = 0, F = f();
    ['colors', 'types', 'rarity', 'systems', 'chakras', 'forms', 'effects'].forEach(function (k) { if (F[k] && F[k].length) n += F[k].length; });
    if (F.country) n++; if (F.hMin != null || F.hMax != null) n++; if (F.owned) n++;
    return n;
  }
  function chipGroup(key, items, fn) {
    var sel = f()[key] || [];
    return items.map(function (x) {
      var on = sel.indexOf(x.id) >= 0;
      return '<button type="button" class="cy-chip' + (on ? ' on' : '') + '" data-fk="' + key + '" data-fv="' + esc(x.id) + '" aria-pressed="' + on + '">' + (fn ? fn(x) : '') + esc(x.label) + '</button>';
    }).join('');
  }
  function renderFilterPanel() {
    var box = P.vcat.querySelector('.cy-fpanel'), F = f();
    var hopts = '<option value="">any</option>' + [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10].map(function (v) { return '<option value="' + v + '">' + v + '</option>'; }).join('');
    box.innerHTML =
      '<div class="cy-fg"><div class="cy-ml">Color</div><div class="cy-fw">' + chipGroup('colors', Model.COLORS, function (c) { return '<i class="cy-dot" style="background:' + (c.id === 'mul' ? 'conic-gradient(#e33,#fd3,#3c6,#39f,#a3f,#e33)' : c.hex) + '"></i>'; }) + '</div></div>' +
      '<div class="cy-fg"><div class="cy-ml">Hardness (Mohs)</div><div class="cy-fw cy-hrow">from <select class="cy-select" data-h="hMin">' + hopts + '</select> to <select class="cy-select" data-h="hMax">' + hopts + '</select></div></div>' +
      '<div class="cy-fg"><div class="cy-ml">Rarity</div><div class="cy-fw">' + chipGroup('rarity', [1, 2, 3, 4, 5].map(function (r) { return { id: r, label: Model.RARITY[r] }; })) + '</div></div>' +
      '<div class="cy-fg"><div class="cy-ml">Type</div><div class="cy-fw">' + chipGroup('types', Model.TYPES) + '</div></div>' +
      '<div class="cy-fg"><div class="cy-ml">Optical effect & pattern</div><div class="cy-fw">' + chipGroup('effects', Model.PATTERNS.filter(function (p) { return p.id !== 'sol'; })) + '</div></div>' +
      '<div class="cy-fg"><div class="cy-ml">Chakra <span class="cy-faint">(traditional)</span></div><div class="cy-fw">' + chipGroup('chakras', Model.CHAKRAS, function (c) { return '<i class="cy-dot" style="background:' + c.hex + '"></i>'; }) + '</div></div>' +
      '<div class="cy-fg"><div class="cy-ml">How it formed</div><div class="cy-fw">' + chipGroup('forms', Model.FORMATIONS) + '</div></div>' +
      '<div class="cy-fg"><div class="cy-ml">Crystal system</div><div class="cy-fw">' + chipGroup('systems', Model.SYSTEMS) + '</div></div>' +
      '<div class="cy-fg"><div class="cy-ml">Where found</div><div class="cy-fw"><select class="cy-select cy-country" aria-label="Country"><option value="">Anywhere</option>' +
      D.countries.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('') + '</select>' +
      '<button type="button" class="cy-chip' + (F.owned ? ' on' : '') + '" data-act="owned">In my collection</button></div></div>' +
      '<div class="cy-frow"><button type="button" class="cy-link" data-act="fclear">Clear all filters</button><button type="button" class="cy-btn primary" data-act="filters">Done</button></div>';
    box.querySelector('[data-h="hMin"]').value = F.hMin != null ? String(F.hMin) : '';
    box.querySelector('[data-h="hMax"]').value = F.hMax != null ? String(F.hMax) : '';
    box.querySelector('.cy-country').value = F.country || '';
  }
  function renderChips() {
    var F = f(), h = '';
    function chip(label, key, val) { h += '<button type="button" class="cy-achip" data-rk="' + key + '" data-rv="' + esc(val == null ? '' : val) + '">' + esc(label) + ' <span aria-hidden="true">×</span></button>'; }
    (F.colors || []).forEach(function (c) { chip(Model.label('color', c), 'colors', c); });
    (F.types || []).forEach(function (c) { chip(Model.label('type', c), 'types', c); });
    (F.rarity || []).forEach(function (c) { chip(Model.RARITY[c], 'rarity', c); });
    (F.effects || []).forEach(function (c) { chip(Model.label('pattern', c), 'effects', c); });
    (F.chakras || []).forEach(function (c) { chip(Model.label('chakra', c) + ' chakra', 'chakras', c); });
    (F.forms || []).forEach(function (c) { chip(Model.label('formation', c), 'forms', c); });
    (F.systems || []).forEach(function (c) { chip(Model.label('system', c), 'systems', c); });
    if (F.country) chip(F.country, 'country');
    if (F.hMin != null || F.hMax != null) chip('Hardness ' + (F.hMin != null ? F.hMin : 1) + '–' + (F.hMax != null ? F.hMax : 10), 'hard');
    if (F.owned) chip('In my collection', 'owned');
    var box = P.vcat.querySelector('.cy-chips');
    box.innerHTML = h; box.hidden = !h;
    var n = filterCount();
    P.vcat.querySelector('.cy-fn').textContent = n ? ' · ' + n : '';
  }
  function currentFilters() {
    var F = {}, src = f();
    for (var k in src) F[k] = src[k];
    if (F.owned) F.owned = Model.ownedMap(coll);
    return F;
  }
  function renderList(more) {
    if (!P || !P.catBuilt) return;
    renderChips();
    var res = Model.search(D, P.q || '', currentFilters(), prefs.sort);
    P.res = res;
    if (!more) P.shown = 60;
    var owned = Model.ownedMap(coll, 'own'), wish = Model.ownedMap(coll, 'wish');
    var h = '';
    res.slice(0, P.shown).forEach(function (r) {
      var e = r.e;
      h += '<button type="button" class="cy-row" role="listitem" data-open="' + e.id + '">' +
        '<span class="cy-sw">' + swatch(e, prefs.view === 'raw' ? 'raw' : 'pol', 44) + '</span>' +
        '<span class="cy-rmain"><span class="cy-rn">' + esc(e.n) + (owned[e.id] ? ' <span class="cy-own" title="In your collection">●</span>' : '') + (wish[e.id] ? ' <span class="cy-wish" title="On your wishlist">♡</span>' : '') + '</span>' +
        '<span class="cy-rs">' + esc(typeLine(e)) + ' · ' + e.c.slice(0, 4).map(function (c) { return '<i class="cy-dot sm" style="background:' + (c === 'mul' ? 'conic-gradient(#e33,#fd3,#3c6,#39f,#a3f,#e33)' : Model.MAP.color[c].hex) + '"></i>'; }).join('') + '</span></span>' +
        '<span class="cy-rmeta"><span class="cy-num">H ' + Model.fmtRange(e.h) + '</span>' + rarityDots(e.r) + '</span></button>';
    });
    if (!res.length) h = '<div class="cy-empty">No stones match. Try fewer filters or a different spelling.</div>';
    if (res.length > P.shown) h += '<button type="button" class="cy-btn cy-more" data-act="more">Show more (' + (res.length - P.shown) + ' left)</button>';
    P.vcat.querySelector('.cy-list').innerHTML = h;
    P.vcat.querySelector('.cy-cn').textContent = res.length === D.list.length ? res.length + ' stones' : res.length + ' of ' + D.list.length;
    [].forEach.call(P.vcat.querySelectorAll('[data-view]'), function (b) { b.classList.toggle('on', b.getAttribute('data-view') === (prefs.view === 'raw' ? 'raw' : 'pol')); });
  }
  function toggleFilter(key, val) {
    var F = f(); if (key === 'rarity') val = Number(val);
    var a = (F[key] || []).slice(), i = a.indexOf(val);
    if (i >= 0) a.splice(i, 1); else a.push(val);
    F[key] = a; savePrefs();
  }

  // =========================================================================
  // Detail sheet
  // =========================================================================
  function openSheet(html, cls) {
    P.sheet.className = 'cy-sheet ' + (cls || '');
    P.sheet.innerHTML = html; P.sheet.hidden = false; P.sheet.scrollTop = 0;
    P.root.classList.add('cy-sheet-open');
    try { P.sheet.focus({ preventScroll: true }); } catch (e) {}
  }
  function closeSheet() {
    if (!P) return;
    P.sheet.hidden = true; P.sheet.innerHTML = ''; P.detail = null; P.root.classList.remove('cy-sheet-open');
    if (P.tab === 'cat') renderList(true); else if (P.tab === 'col') renderCol();
    try { P.root.focus({ preventScroll: true }); } catch (e) {}
  }
  function factRow(k, v) { return v ? '<div class="cy-fact"><dt>' + esc(k) + '</dt><dd>' + v + '</dd></div>' : ''; }
  function section(title, body, id) { return body ? '<section class="cy-sec"' + (id ? ' data-sec="' + id + '"' : '') + '><h3 class="cy-ml">' + esc(title) + '</h3>' + body + '</section>' : ''; }
  function p(text) { return text ? '<p>' + esc(text) + '</p>' : ''; }
  function link(e, extra) { return '<button type="button" class="cy-ilink" data-open="' + e.id + '">' + esc(e.n) + (extra || '') + '</button>'; }
  function openDetail(id, push) {
    var e = D.byId[id]; if (!e) return;
    if (push !== false && P.detail && P.detail !== id) (P.hist = P.hist || []).push(P.detail);
    if (push === undefined && !P.detail) P.hist = [];
    P.detail = id;
    var view = P.dview || prefs.view;
    var lin = Model.lineage(D, e);
    var owned = Model.ownedMap(coll, 'own')[id] || 0, wished = Model.ownedMap(coll, 'wish')[id] || 0;
    var colors = e.c.map(function (c) { return '<span class="cy-tag"><i class="cy-dot sm" style="background:' + (c === 'mul' ? 'conic-gradient(#e33,#fd3,#3c6,#39f,#a3f,#e33)' : Model.MAP.color[c].hex) + '"></i>' + esc(Model.label('color', c)) + '</span>'; }).join('');
    var kids = e.kids.map(function (k) { return D.byId[k]; }).sort(function (a, b) { return a.n.localeCompare(b.n); });
    var looks = e.lk.map(function (k) { return D.byId[k]; }).filter(Boolean);
    var h = '<div class="cy-shead"><button type="button" class="cy-ib" data-act="back" aria-label="Back"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button>' +
      '<div class="cy-stitle"><div class="cy-sname">' + esc(e.n) + '</div><div class="cy-ssub">' + esc(typeLine(e)) + '</div></div></div>' +
      '<div class="cy-dtop"><div class="cy-dart"><div class="cy-big" data-raw="' + (view === 'raw') + '">' + swatch(e, view === 'raw' ? 'raw' : 'pol', 168) + '</div>' +
      '<div class="cy-seg"><button type="button" data-dview="raw" class="' + (view === 'raw' ? 'on' : '') + '">Raw</button><button type="button" data-dview="pol" class="' + (view !== 'raw' ? 'on' : '') + '">Polished</button></div>' +
      '<div class="cy-cap">' + esc(view === 'raw' ? (e.raw || '') : (e.pol || '')) + '</div></div>' +
      '<div class="cy-dinfo"><div class="cy-badges"><span class="cy-badge r' + e.r + '">' + esc(Model.RARITY[e.r]) + '</span>' + (e.cf.indexOf('tox') >= 0 ? '<span class="cy-badge warn">Toxic</span>' : '') + (e.cf.indexOf('rad') >= 0 ? '<span class="cy-badge warn">Radioactive</span>' : '') + (e.t === 'syn' ? '<span class="cy-badge">Man-made / treated</span>' : '') + '</div>' +
      '<dl class="cy-facts">' +
      factRow('Hardness', e.h ? '<span class="cy-num">' + Model.fmtRange(e.h) + '</span> Mohs' + hardBar(e.h) : '') +
      factRow('Specific gravity', e.sg ? '<span class="cy-num">' + Model.fmtRange(e.sg) + '</span>' : '') +
      factRow('Formula', e.f ? esc(e.f) : '') +
      factRow('Crystal system', e.cs ? esc(Model.label('system', e.cs)) : '') +
      factRow('Luster', esc(e.lu.map(function (l) { return Model.label('luster', l); }).join(', '))) +
      factRow('Transparency', esc(e.tr.map(function (l) { return Model.label('trans', l); }).join(', '))) +
      factRow('Streak', esc(e.st || '')) +
      factRow('Cleavage', esc(e.cl || '')) +
      factRow('Magnetism', e.mg ? (e.mg === 2 ? 'Strongly magnetic' : 'Weakly magnetic') : '') +
      factRow('Fluorescence', esc(e.uv || '')) +
      '</dl><div class="cy-tags">' + colors + '</div>' +
      '<div class="cy-acts"><button type="button" class="cy-btn primary" data-act="add-own">＋ Collection' + (owned ? ' (' + owned + ')' : '') + '</button>' +
      '<button type="button" class="cy-btn' + (wished ? ' on' : '') + '" data-act="add-wish">' + (wished ? '♥ On wishlist' : '♡ Wishlist') + '</button></div>' +
      '</div></div>' +
      '<div class="cy-photo" hidden></div>' +
      '<nav class="cy-jump" aria-label="Sections">' + [['id', 'Identify'], ['fm', 'Formation'], ['loc', 'Where found'], ['hi', 'History'], ['mi', 'Meaning'], ['ca', 'Care'], ['fk', 'Fakes']].map(function (x) { return '<button type="button" class="cy-chip" data-jump="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</nav>';
    var identify = p(e.raw ? 'Raw: ' + e.raw : '') + p(e.pol ? 'Polished: ' + e.pol : '') +
      (e.hb.length ? '<p><b>Typical forms:</b> ' + esc(e.hb.map(function (x) { return Model.label('habit', x).toLowerCase(); }).join(', ')) + '</p>' : '') +
      (e.pt.length ? '<p><b>Patterns & effects:</b> ' + esc(e.pt.map(function (x) { return Model.label('pattern', x).toLowerCase(); }).join(', ')) + '</p>' : '') +
      (looks.length ? '<div class="cy-lk"><b>Lookalikes — how to tell:</b>' + looks.map(function (o) { return '<details><summary>' + esc(o.n) + '</summary><ul>' + Model.distinguish(D, e, o).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul><p>' + link(o, ' →') + '</p></details>'; }).join('') + '</div>' : '');
    h += section('Identify', identify, 'id');
    h += section('Formation', (e.fm.length ? '<div class="cy-tags">' + e.fm.map(function (x) { return '<span class="cy-tag">' + esc(Model.label('formation', x)) + '</span>'; }).join('') + '</div>' : '') + p(e.fx), 'fm');
    h += section('Where found', e.loc ? '<ul class="cy-loc">' + e.loc.split(';').map(function (x) { return '<li>' + esc(x.trim()) + '</li>'; }).join('') + '</ul>' : '', 'loc');
    h += section('History', p(e.hi), 'hi');
    var meaning = '';
    if (e.ch.length || e.mi || e.zo.length) {
      meaning = '<p class="cy-note">Traditional and New Age beliefs, shared as folklore — not scientific or medical claims.</p>' +
        (e.ch.length ? '<div class="cy-tags">' + e.ch.map(function (c) { var ck = Model.MAP.chakra[c]; return '<span class="cy-tag"><i class="cy-dot sm" style="background:' + ck.hex + '"></i>' + esc(ck.label) + ' chakra</span>'; }).join('') + '</div>' : '') +
        (e.mi ? '<p><b>Associated with:</b> ' + esc(e.mi) + '</p>' : '') +
        (e.zo.length ? '<p><b>Zodiac:</b> ' + esc(e.zo.map(function (z) { return Model.ZODIAC[z]; }).join(', ')) + '</p>' : '');
    } else meaning = '<p class="cy-note">No widely held traditional meaning — this is mostly a collector’s or scientific specimen.</p>';
    h += section('Meaning', meaning, 'mi');
    var care = e.cf.map(function (c) { return Model.CARE[c]; }).filter(Boolean);
    if (e.ca) care.push(e.ca);
    if (!care.length) care.push('Durable for everyday handling. Clean with lukewarm water and mild soap; dry well.');
    h += section('Care', '<ul>' + care.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>', 'ca');
    h += section('Fakes & treatments', p(e.fk || 'No common imitations are known.'), 'fk');
    if (lin.length || kids.length) {
      h += section('Family', (lin.length ? '<p><b>Belongs to:</b> ' + lin.map(function (x) { return link(x); }).join(' › ') + '</p>' : '') +
        (kids.length ? '<p><b>Varieties & members:</b></p><div class="cy-kids">' + kids.map(function (k) { return '<button type="button" class="cy-kid" data-open="' + k.id + '"><span class="cy-sw">' + swatch(k, 'pol', 28) + '</span>' + esc(k.n) + '</button>'; }).join('') + '</div>' : ''));
    }
    if (e.a) h += section('Also called', '<p class="cy-faint">' + esc(e.a.split(',').map(function (s) { return s.trim(); }).filter(Boolean).join(' · ')) + '</p>');
    openSheet(h, 'cy-detail');
    loadPhoto(e);
  }
  function hardBar(h) {
    return '<span class="cy-hbar" aria-hidden="true"><i style="left:' + ((h[0] - 1) / 9 * 100) + '%;width:' + Math.max(3, (h[1] - h[0]) / 9 * 100) + '%"></i></span>';
  }
  // Wikipedia thumbnail: best-effort, lazy, cached, offline-silent.
  function loadPhoto(e) {
    if (!window.fetch) return;
    try { if (Cade.net && Cade.net.online === false) return; } catch (x) {}
    var id = e.id, cache = wikiCache();
    function show(info) {
      if (!P || P.detail !== id || !info || !info.src) return;
      var box = P.sheet.querySelector('.cy-photo'); if (!box) return;
      var img = new Image();
      img.onload = function () {
        if (!P || P.detail !== id) return;
        box.innerHTML = '<img alt="' + esc(e.n) + ' (photo)" src="' + esc(info.src) + '"><div class="cy-cap">Photo: Wikipedia — ' + esc(info.title) + '</div>';
        box.hidden = false;
      };
      img.src = info.src;
    }
    if (wikiMem[id] !== undefined) { show(wikiMem[id]); return; }
    if (cache[id]) { wikiMem[id] = cache[id]; show(cache[id]); return; }
    var titles = [WIKI_TITLE[id] || e.wk || e.n];
    var par = e.p && D.byId[e.p];
    if (par) titles.push(WIKI_TITLE[par.id] || par.wk || par.n);
    (function tryNext(i) {
      if (i >= titles.length) { wikiMem[id] = null; return; }
      var ctl = window.AbortController ? new AbortController() : null, to = setTimeout(function () { if (ctl) ctl.abort(); }, 6000);
      fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(titles[i].replace(/ /g, '_')), ctl ? { signal: ctl.signal } : undefined)
        .then(function (r) { clearTimeout(to); return r.ok ? r.json() : null; })
        .then(function (j) {
          if (j && j.type !== 'disambiguation' && j.thumbnail && j.thumbnail.source) {
            var info = { src: j.thumbnail.source, title: j.title || titles[i] };
            wikiMem[id] = info; saveWiki(id, info); show(info);
          } else tryNext(i + 1);
        }, function () { clearTimeout(to); wikiMem[id] = null; });
    })(0);
  }
  function wikiCache() { try { return JSON.parse(sget(WIKI_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function saveWiki(id, info) {
    var c = wikiCache(), keys = Object.keys(c);
    if (keys.length > 250) delete c[keys[0]];
    c[id] = info; sset(WIKI_KEY, JSON.stringify(c));
  }

  // =========================================================================
  // Identification wizard
  // =========================================================================
  var ICON = {
    raw: '<svg viewBox="0 0 40 40"><polygon points="8,32 12,18 20,10 30,14 34,28 22,34" class="i-f"/><path d="M12 18l8 6 10-10M20 24l2 10" class="i-l"/></svg>',
    tumbled: '<svg viewBox="0 0 40 40"><ellipse cx="20" cy="21" rx="14" ry="11" class="i-f"/><ellipse cx="15" cy="16" rx="5" ry="2.4" class="i-h"/></svg>',
    cut: '<svg viewBox="0 0 40 40"><polygon points="8,15 14,8 26,8 32,15 20,33" class="i-f"/><path d="M8 15h24M14 8l-2 7 8 18 8-18-2-7M20 15v18" class="i-l"/></svg>',
    carved: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="13" class="i-f"/><ellipse cx="15" cy="14" rx="5" ry="3" class="i-h"/></svg>',
    t: '<svg viewBox="0 0 40 40"><rect x="6" y="14" width="28" height="3" class="i-l2"/><polygon points="12,8 28,8 32,30 8,30" class="i-f" opacity="0.35"/><rect x="6" y="22" width="28" height="3" class="i-l2"/></svg>',
    tl: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="12" class="i-f" opacity="0.6"/><circle cx="20" cy="20" r="15" class="i-glow"/></svg>',
    o: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="12" class="i-f"/></svg>'
  };
  function lusterIcon(id) {
    var g = { vit: '<ellipse cx="15" cy="14" rx="6" ry="3" class="i-h"/><circle cx="25" cy="25" r="1.5" class="i-h"/>', ada: '<path d="M20 6v8M20 26v8M6 20h8M26 20h8M10 10l5 5M25 25l5 5M30 10l-5 5M10 30l5-5" class="i-l"/>', wax: '<ellipse cx="16" cy="15" rx="8" ry="4" class="i-h" opacity="0.4"/>', grs: '<ellipse cx="16" cy="15" rx="9" ry="5" class="i-h" opacity="0.3"/>', res: '<ellipse cx="16" cy="15" rx="7" ry="3.5" class="i-h" opacity="0.5"/>', met: '<rect x="10" y="10" width="20" height="20" class="i-met"/><path d="M10 14l20 0" class="i-h2"/>', sbm: '<rect x="10" y="10" width="20" height="20" class="i-met" opacity="0.6"/>', sil: '<path d="M8 14h24M8 18h24M8 22h24M8 26h24" class="i-l"/>', prl: '<circle cx="20" cy="20" r="11" class="i-prl"/>', dul: '<circle cx="14" cy="16" r="1" class="i-l"/><circle cx="24" cy="22" r="1" class="i-l"/><circle cx="18" cy="26" r="1" class="i-l"/>' }[id] || '';
    return '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="13" class="i-f"/>' + g + '</svg>';
  }
  function patIcon(id) {
    var fake = { id: 'icon-' + id, c: ['gry'], pt: [id], hb: ['msv'], lu: ['vit'], tr: ['o'], t: 'min', sw: id === 'lab' ? ['#3a4048', '#2a8ad0', '#d0a030'] : id === 'poc' ? ['#e8eef4', '#3ab0e0', '#e05aa0'] : id === 'adu' ? ['#dfe6ee', '#bcd0e6', '#fff'] : id === 'chat' ? ['#9a6a22', '#d8a83c', '#5b3a16'] : id === 'iri' ? ['#555', '#888', '#333'] : ['#8a8f96', '#e8e4dc', '#2e3238'] };
    return Model.svgPolished(Model.swatchParams(fake), 40);
  }
  function shapeIcon(id) {
    var fake = { id: 'shape-' + id, c: ['gry'], pt: ['sol'], hb: [id], lu: ['vit'], tr: ['tl'], t: 'min', sw: ['#8fa6bd', '#c8d6e2', '#5a6f84'] };
    return Model.svgRaw(Model.swatchParams(fake), 40);
  }
  var STEPS = [
    { k: 'form', q: 'What does your stone look like right now?', tip: 'Raw means natural and rough, as dug up or broken. Tumbled stones are smooth pebbles; faceted stones have flat, mirror-like cut faces.',
      opts: [['raw', 'Raw / rough', 'Natural surfaces or broken edges'], ['tumbled', 'Tumbled or polished', 'Smooth and shiny all over'], ['cut', 'Faceted', 'Cut with flat sparkling faces'], ['carved', 'Carved / sphere / tower', 'Shaped and polished']], icon: function (o) { return ICON[o]; } },
    { k: 'color', multi: 3, q: 'What are its main colors?', tip: 'Look at it in daylight next to white paper, not under a yellow lamp. Pick the body color — ignore tiny specks. Choose up to 3 if it’s mixed.', opts: 'colors' },
    { k: 'tr', q: 'Hold it up to a bright light. What do you see?', tip: 'Use a phone flashlight behind the stone in a dim room. Look at the thinnest edge.',
      opts: [['t', 'See-through', 'You could read text through it'], ['tl', 'Glows at the edges', 'Light passes but no clear view'], ['o', 'Blocks the light', 'Completely opaque, even at edges']], icon: function (o) { return ICON[o]; } },
    { k: 'lu', q: 'How does the surface reflect light?', tip: 'Look at a fresh, unpolished surface if you can (polishing makes most stones look glassy). Tilt it under one light and watch the reflection.',
      opts: [['vit', 'Glassy', 'Like a window or bottle'], ['ada', 'Brilliant', 'Fiery, diamond-like sparkle'], ['wax', 'Waxy', 'Like a candle'], ['grs', 'Greasy / oily', 'Looks slightly oiled'], ['res', 'Resinous', 'Like dried tree sap or plastic'], ['met', 'Metallic', 'Like metal or a mirror'], ['sil', 'Silky', 'Fine moving sheen, like silk'], ['prl', 'Pearly', 'Soft glow like a pearl or shell'], ['dul', 'Dull / earthy', 'No shine, like dry clay']], icon: lusterIcon },
    { k: 'pat', multi: 2, q: 'Any pattern or special effect?', tip: 'Turn the stone slowly under a single light (a phone flashlight is ideal). Effects like flashes and glows only appear at certain angles. Pick up to 2.',
      opts: [['sol', 'Even color', 'No real pattern'], ['bnd', 'Bands or stripes', 'Layers, rings, lines'], ['spk', 'Spots or speckles', 'Dots, flecks, freckles'], ['vei', 'Veins / web', 'Thin lines through it'], ['poc', 'Rainbow patches', 'Moving spots of spectral color (opal)'], ['lab', 'Color flash', 'Blue / green / gold flash at one angle'], ['adu', 'Floating glow', 'Soft blue-white glow (moonstone)'], ['chat', 'Moving silky band', 'Light line that rolls (tiger’s eye)'], ['avn', 'Glitter inside', 'Tiny sparkling flakes'], ['den', 'Moss or trees', 'Branching shapes inside'], ['ndl', 'Needles or hairs', 'Fine threads inside'], ['zon', 'Two-tone zones', 'Separate color areas'], ['orb', 'Eyes or circles', 'Round ringed spots'], ['iri', 'Rainbow surface film', 'Oily rainbow tarnish'], ['drz', 'Crust of tiny crystals', 'Sugary sparkling surface'], ['ast', 'Star', 'A star of light lines']], icon: patIcon },
    { k: 'shape', rawOnly: true, q: 'What shape are its crystals?', tip: 'Look for flat faces with straight edges. Ignore broken surfaces. A magnifier helps with small crystals.',
      opts: [['hex', 'Six-sided points', 'Columns ending in a point'], ['cub', 'Cubes', 'Square boxes'], ['oct', 'Double pyramids', 'Two pyramids base to base'], ['dod', 'Little balls', '12–24 faces, garnet-like'], ['pri', 'Long striated prisms', 'Grooved columns'], ['tab', 'Flat plates', 'Tablets or blades'], ['shs', 'Peeling sheets', 'Thin flakes peel off'], ['ndl', 'Needles or sprays', 'Hair-like or radiating'], ['bot', 'Bubbly', 'Grape-like rounded bumps'], ['rho', 'Leaning boxes', 'Rhombs; breaks into them'], ['dru', 'Sparkly crust', 'Tiny crystals coating rock'], ['geo', 'Hollow inside', 'Cavity lined with crystals'], ['nod', 'Rounded pebble', 'Nodule, no faces'], ['msv', 'Lumpy mass', 'No clear shape'], ['nug', 'Nugget or wire', 'Metal lump or branches']], icon: shapeIcon },
    { k: 'hard', q: 'Scratch test — what happened?', tip: 'Test in this order and stop at the first thing that leaves a scratch (wipe it — a real scratch is a groove, not a powder line): 1) fingernail, 2) copper coin, 3) steel nail or knife blade, 4) try to scratch a glass bottle with the stone.',
      warn: 'Scratch tests leave marks. On a tumbled, polished, cut or valuable stone, test only on a hidden spot — or skip this step. Always scratch away from your hands, and never test jewelry you care about.',
      opts: [['a', 'Fingernail scratches it', 'Very soft (under 2.5)'], ['b', 'Coin scratches it', 'Nail doesn’t (about 3)'], ['c', 'Steel scratches it', 'Coin doesn’t (3.5–5.5)'], ['d', 'It scratches glass', 'Steel can’t mark it (over 5.5)'], ['e', 'It scratches quartz', 'Harder than 7 (if you have a quartz point)']], icon: function (o) { return '<span class="cy-hico">' + { a: '💅', b: '🪙', c: '🔩', d: '🍶', e: '💎' }[o] + '</span>'; } },
    { k: 'heft', q: 'How heavy does it feel for its size?', tip: 'Compare with an ordinary pebble or a piece of glass of the same size. Bounce it gently in your palm.',
      opts: [['vlight', 'Feather-light', 'Like plastic, amber or pumice'], ['light', 'Surprisingly light', 'Lighter than a pebble'], ['normal', 'Normal stone', 'Like a beach pebble'], ['heavy', 'Noticeably heavy', 'Heavier than you’d guess'], ['vheavy', 'Very heavy', 'Like a lump of metal']], icon: function (o) { return '<span class="cy-hico">' + { vlight: '🎈', light: '🪶', normal: '🪨', heavy: '🏋️', vheavy: '⚓' }[o] + '</span>'; } },
    { k: 'mag', q: 'Does it react to a magnet?', tip: 'Use a fridge magnet. For a weak pull, hang the magnet on a thread and bring the stone close — it swings toward weakly magnetic stones.',
      opts: [['strong', 'Sticks firmly', 'Clearly attracted'], ['weak', 'Slight tug', 'Only a hanging magnet moves'], ['no', 'No reaction', 'Nothing happens']], icon: function (o) { return '<span class="cy-hico">' + { strong: '🧲', weak: '〰️', no: '⭕' }[o] + '</span>'; } },
    { k: 'streak', q: 'What color is its powder streak?', tip: 'Rub a rough, hidden corner firmly across the unglazed back of a ceramic tile (or the bottom ring of a mug). Wipe the line with a finger to see the powder color. Stones harder than about 7 leave no streak — pick “white / none”.',
      warn: 'This leaves a tiny scuff. Skip it for polished or valuable stones.',
      opts: [['wht', 'White / none', 'Colorless or no mark'], ['red', 'Red / red-brown', 'Like rust or brick'], ['brn', 'Brown / yellow-brown', 'Like coffee or mustard'], ['yel', 'Yellow', ''], ['blk', 'Black / dark gray', 'Like pencil lead'], ['grn', 'Green', ''], ['blu', 'Blue', ''], ['org', 'Orange', ''], ['pnk', 'Pink / lilac', '']], icon: function (o) { var c = { wht: '#f2f2f2', red: '#9a2a1a', brn: '#9a6a2a', yel: '#e8c840', blk: '#333', grn: '#4a9a5a', blu: '#3a6ac0', org: '#e07a2a', pnk: '#d890b0' }[o]; return '<svg viewBox="0 0 40 40"><rect x="5" y="12" width="30" height="16" rx="2" class="i-tile"/><path d="M9 22c6-5 14-5 22-2" stroke="' + c + '" stroke-width="4" fill="none" stroke-linecap="round"/></svg>'; } },
    { k: 'fizz', q: 'Does a drop of vinegar make it fizz?', tip: 'Put one drop of plain white vinegar on a rough, unpolished spot and watch closely (a magnifier helps) for tiny bubbles. Rinse with water afterward.',
      warn: 'Acid etches soft stones. Never use this on pearls, coral, polished calcite or marble, or anything you care about — skip instead.',
      opts: [['yes', 'Yes, it fizzes', 'Tiny bubbles form'], ['no', 'No fizz', 'Nothing happens']], icon: function (o) { return '<span class="cy-hico">' + (o === 'yes' ? '🫧' : '💧') + '</span>'; } },
    { k: 'region', q: 'Where was it found or bought?', tip: 'If it came from a shop, choose “Not sure” — shop stones come from everywhere. This is only a light hint.',
      opts: [['na', 'North America', ''], ['sa', 'Central & South America', ''], ['eu', 'Europe', ''], ['af', 'Africa', ''], ['as', 'Asia & Middle East', ''], ['oc', 'Australia & Oceania', '']], icon: function (o) { return '<span class="cy-hico">' + { na: '🌎', sa: '🌎', eu: '🌍', af: '🌍', as: '🌏', oc: '🌏' }[o] + '</span>'; } }
  ];
  function wizState() {
    if (!P.wz) {
      var s = null; try { s = JSON.parse(sget(WIZ_KEY) || 'null'); } catch (e) {}
      P.wz = s && s.A ? { A: s.A, step: Math.max(0, Math.min(STEPS.length, s.step | 0)), started: !!s.started } : { A: {}, step: 0, started: false };
    }
    return P.wz;
  }
  function saveWiz() { sset(WIZ_KEY, JSON.stringify(P.wz)); }
  function stepVisible(i) { var st = STEPS[i]; return !(st.rawOnly && P.wz.A.form && P.wz.A.form !== 'raw'); }
  function nextStep(i, dir) { do { i += dir; } while (i >= 0 && i < STEPS.length && !stepVisible(i)); return i; }
  function answerLabel(st, v) {
    if (v == null) return 'Not sure';
    if (st.opts === 'colors') return v.map(function (c) { return Model.label('color', c); }).join(', ');
    var vals = Array.isArray(v) ? v : [v];
    return vals.map(function (x) { var o = st.opts.filter(function (o2) { return o2[0] === x; })[0]; return o ? o[1] : x; }).join(', ');
  }
  function renderWiz() {
    var W = wizState(), box = P.vwiz;
    if (!W.started) {
      box.innerHTML = '<div class="cy-wintro"><div class="cy-wart">' + swatch(D.byId.amethyst, 'raw', 96) + swatch(D.byId['tigers-eye'], 'pol', 96) + swatch(D.byId.pyrite, 'raw', 96) + '</div>' +
        '<h2>What’s this stone?</h2><p>Answer up to 12 quick questions — one at a time. Each one tells you exactly how to check. Tap <b>Not sure</b> whenever you can’t tell; skipping never hurts.</p>' +
        '<ul class="cy-wneed"><li>Helpful: daylight, a phone flashlight, a copper coin, a steel nail, a glass bottle, a fridge magnet, an unglazed tile.</li><li>Every result shows its confidence and why — and how to tell it from lookalikes.</li></ul>' +
        '<button type="button" class="cy-btn primary cy-bigbtn" data-act="wstart">Start identifying</button></div>';
      return;
    }
    if (W.step >= STEPS.length) { renderResults(); return; }
    if (!stepVisible(W.step)) W.step = nextStep(W.step, 1);
    if (W.step >= STEPS.length) { renderResults(); return; }
    var st = STEPS[W.step], cur = W.A[st.k];
    var idx = 0, total = 0;
    for (var i = 0; i < STEPS.length; i++) if (stepVisible(i)) { total++; if (i <= W.step) idx = total; }
    var live = Model.identify(D, W.A, { limit: 3 });
    var lead = live.answered ? live.ranked[0] : null;
    var opts = st.opts === 'colors' ? Model.COLORS.map(function (c) { return [c.id, c.label, '']; }) : st.opts;
    var chips = opts.map(function (o) {
      var on = st.multi ? (cur || []).indexOf(o[0]) >= 0 : cur === o[0];
      var ic = st.opts === 'colors' ? '<i class="cy-csw" style="background:' + (o[0] === 'mul' ? 'conic-gradient(#e33,#fd3,#3c6,#39f,#a3f,#e33)' : Model.MAP.color[o[0]].hex) + '"></i>' : (st.icon ? '<span class="cy-oico">' + st.icon(o[0]) + '</span>' : '');
      return '<button type="button" class="cy-opt' + (on ? ' on' : '') + (st.opts === 'colors' ? ' cy-copt' : '') + '" data-ans="' + o[0] + '" aria-pressed="' + on + '">' + ic + '<span class="cy-otx"><b>' + esc(o[1]) + '</b>' + (o[2] ? '<small>' + esc(o[2]) + '</small>' : '') + '</span></button>';
    }).join('');
    box.innerHTML = '<div class="cy-wq">' +
      '<div class="cy-wprog"><span class="cy-ml">Step ' + idx + ' of ' + total + '</span><span class="cy-wbar"><i style="width:' + (idx / total * 100) + '%"></i></span></div>' +
      '<div class="cy-wlive">' + (lead ? '<b>' + live.candidates + '</b> still possible · leading: <button type="button" class="cy-ilink" data-wlead="1">' + esc(lead.e.n) + '</button> <span class="cy-num">' + Math.round(lead.p * 100) + '%</span>' : '<b>' + live.total + '</b> stones possible') + '</div>' +
      '<h2 class="cy-wqt">' + esc(st.q) + '</h2>' +
      '<div class="cy-tip"><b>How to check:</b> ' + esc(st.tip) + '</div>' +
      (st.warn ? '<div class="cy-warn">⚠ ' + esc(st.warn) + '</div>' : '') +
      (st.multi ? '<div class="cy-faint cy-wmulti">Choose up to ' + st.multi + '</div>' : '') +
      '<div class="cy-opts' + (st.opts === 'colors' ? ' cy-colors' : '') + '">' + chips + '</div>' +
      '<div class="cy-wnav"><button type="button" class="cy-btn" data-act="wback"' + (nextStep(W.step, -1) < 0 ? ' disabled' : '') + '>‹ Back</button>' +
      '<button type="button" class="cy-btn" data-act="wskip">Not sure / skip</button>' +
      (st.multi ? '<button type="button" class="cy-btn primary" data-act="wnext"' + (cur && cur.length ? '' : ' disabled') + '>Next ›</button>' : '') +
      '</div>' +
      (Model.answered(W.A) >= 2 ? '<button type="button" class="cy-link cy-wnow" data-act="wresults">See results now →</button>' : '') +
      '</div>';
    if (P.wzLast !== W.step) { box.scrollTop = 0; P.wzLast = W.step; }
  }
  function wizAnswer(v) {
    var W = P.wz, st = STEPS[W.step];
    if (st.multi) {
      var a = (W.A[st.k] || []).slice(), i = a.indexOf(v);
      if (i >= 0) a.splice(i, 1); else { if (v === 'sol' && st.k === 'pat') a = []; else a = a.filter(function (x) { return !(st.k === 'pat' && x === 'sol'); }); a.push(v); if (a.length > st.multi) a.shift(); }
      W.A[st.k] = a; saveWiz(); haptic(6); renderWiz(); return;
    }
    W.A[st.k] = v;
    if (st.k === 'form' && v !== 'raw') delete W.A.shape;
    W.step = nextStep(W.step, 1); saveWiz(); haptic(8); renderWiz();
  }
  function renderResults() {
    var W = P.wz, R = Model.identify(D, W.A, { limit: 8 });
    var top = R.ranked[0], h = '<div class="cy-wres">';
    if (!R.answered) { W.step = 0; renderWiz(); return; }
    h += '<div class="cy-rhead"><h2>Best matches</h2><span class="cy-faint">' + R.candidates + ' stones fit without contradictions · ' + R.answered + ' answers</span></div>';
    if (R.answered < 4) h += '<div class="cy-tip">Only ' + R.answered + ' answers so far — confidence will rise as you add more (hardness, luster and shape are the most telling).</div>';
    R.ranked.slice(0, 6).forEach(function (r, i) {
      var e = r.e, pct = Math.round(r.p * 100);
      var good = r.why.filter(function (w) { return w.v > 0.3; }), bad = r.why.filter(function (w) { return w.v < -0.3; });
      var rel = e.kids.map(function (k) { return D.byId[k]; }).filter(function (k) { return k.nw; });
      h += '<div class="cy-rcard' + (i === 0 ? ' top' : '') + '">' +
        '<div class="cy-rc1"><span class="cy-rank">' + (i + 1) + '</span><span class="cy-sw">' + swatch(e, W.A.form === 'raw' ? 'raw' : 'pol', 56) + '</span>' +
        '<span class="cy-rmain"><span class="cy-rn">' + esc(e.n) + '</span><span class="cy-rs">' + esc(typeLine(e)) + ' · ' + esc(Model.RARITY[e.r]) + '</span>' +
        '<span class="cy-conf"><span class="cy-cbar"><i style="width:' + Math.max(2, pct) + '%"></i></span><b class="cy-num">' + (pct < 1 ? '<1' : pct) + '%</b></span></span></div>' +
        '<details' + (i === 0 ? ' open' : '') + '><summary>Why</summary><ul class="cy-why">' +
        good.map(function (w) { return '<li class="ok">✓ ' + esc(w.t) + '</li>'; }).join('') +
        bad.map(function (w) { return '<li class="' + (w.v <= -2.5 ? 'no' : 'meh') + '">' + (w.v <= -2.5 ? '✗ ' : '~ ') + esc(w.t) + '</li>'; }).join('') +
        '<li class="cy-faint">Rarity prior: ' + esc(Model.RARITY[e.r].toLowerCase()) + '</li></ul>' +
        (rel.length ? '<p class="cy-faint">Also sold as: ' + rel.map(function (k) { return link(k); }).join(', ') + '</p>' : '') + '</details>' +
        '<div class="cy-racts"><button type="button" class="cy-btn" data-open="' + e.id + '">Details</button><button type="button" class="cy-btn primary" data-addid="' + e.id + '">＋ Add to collection</button></div></div>';
    });
    if (top && R.ranked[1]) {
      var tell = '';
      [R.ranked[1], R.ranked[2]].filter(Boolean).forEach(function (o) {
        if (o.p < 0.02 && o !== R.ranked[1]) return;
        tell += '<div class="cy-tell"><b>' + esc(top.e.n) + ' or ' + esc(o.e.n) + '?</b><ul>' + Model.distinguish(D, top.e, o.e).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>';
      });
      h += section('How to tell the top matches apart', tell);
    }
    if (top && top.e.fk) h += section('Fakes to watch for: ' + top.e.n, '<p>' + esc(top.e.fk) + '</p>');
    h += section('Your answers', '<div class="cy-alist">' + STEPS.map(function (st, i) {
      if (!stepVisible(i)) return '';
      return '<button type="button" class="cy-arow" data-wgo="' + i + '"><span>' + esc(st.q) + '</span><b>' + esc(answerLabel(st, W.A[st.k] && (!Array.isArray(W.A[st.k]) || W.A[st.k].length) ? W.A[st.k] : null)) + '</b></button>';
    }).join('') + '</div>');
    h += '<div class="cy-wnav"><button type="button" class="cy-btn" data-act="wback">‹ Back</button><button type="button" class="cy-btn" data-act="wreset">Start over</button></div></div>';
    P.vwiz.innerHTML = h;
    if (P.wzLast !== 'res') { P.vwiz.scrollTop = 0; P.wzLast = 'res'; }
  }

  // =========================================================================
  // Collection
  // =========================================================================
  function curCol() {
    var c = coll.cols.filter(function (x) { return x.id === prefs.col; })[0];
    return c || coll.cols[0];
  }
  function renderCol() {
    if (!P) return;
    var col = curCol(), items = coll.items.filter(function (it) { return it.c === col.id; });
    var st = Model.collStats(D, coll, col.id);
    var h = '<div class="cy-cbar1"><select class="cy-select cy-colsel" aria-label="Collection">' + coll.cols.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.name) + (c.kind === 'wish' ? ' ♡' : '') + ' (' + coll.items.filter(function (it) { return it.c === c.id; }).length + ')</option>'; }).join('') + '</select>' +
      '<button type="button" class="cy-btn" data-act="col-new">＋ New list</button><button type="button" class="cy-ib" data-act="col-menu" aria-label="More"><svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg></button></div>';
    h += '<div class="cy-cmenu" hidden><button type="button" class="cy-btn" data-act="col-rename">Rename</button><button type="button" class="cy-btn" data-act="col-export">Export JSON</button><button type="button" class="cy-btn" data-act="col-import">Import JSON</button>' + (col.id !== 'main' ? '<button type="button" class="cy-btn danger" data-act="col-delete">Delete list</button>' : '') + '</div>';
    if (items.length) {
      var colors = Object.keys(st.byColor).sort(function (a, b) { return st.byColor[b] - st.byColor[a]; });
      var maxC = colors.length ? st.byColor[colors[0]] : 1;
      h += '<div class="cy-stats"><div class="cy-stat"><b class="cy-num">' + st.count + '</b><span>' + (col.kind === 'wish' ? 'wanted' : 'stones') + '</span></div><div class="cy-stat"><b class="cy-num">' + st.species + '</b><span>kinds</span></div>' +
        '<div class="cy-stat"><b class="cy-num">' + (st.priced ? money(st.value) : '–') + '</b><span>' + (col.kind === 'wish' ? 'budget' : 'total value') + '</span></div>' +
        (st.rarest ? '<div class="cy-stat"><b>' + link(st.rarest) + '</b><span>rarest (' + esc(Model.RARITY[st.rarest.r].toLowerCase()) + ')</span></div>' : '') + '</div>';
      h += '<div class="cy-bars"><div class="cy-ml">By color</div>' + colors.slice(0, 8).map(function (c) { return '<div class="cy-barr"><span><i class="cy-dot sm" style="background:' + (c === 'mul' ? 'conic-gradient(#e33,#fd3,#3c6,#39f,#a3f,#e33)' : Model.MAP.color[c].hex) + '"></i>' + esc(Model.label('color', c)) + '</span><span class="cy-bt"><i style="width:' + (st.byColor[c] / maxC * 100) + '%"></i></span><b class="cy-num">' + st.byColor[c] + '</b></div>'; }).join('') + '</div>';
      var chs = Model.CHAKRAS.filter(function (c) { return st.byChakra[c.id]; });
      if (chs.length) h += '<div class="cy-bars"><div class="cy-ml">By chakra <span class="cy-faint">(traditional)</span></div><div class="cy-chk">' + chs.map(function (c) { return '<span class="cy-tag"><i class="cy-dot sm" style="background:' + c.hex + '"></i>' + esc(c.label) + ' <b class="cy-num">' + st.byChakra[c.id] + '</b></span>'; }).join('') + '</div></div>';
    }
    h += '<div class="cy-chead"><span class="cy-ml">' + esc(col.name) + '</span><button type="button" class="cy-btn primary" data-act="item-new">＋ Add stone</button></div>';
    if (!items.length) h += '<div class="cy-empty">' + (col.kind === 'wish' ? 'Your wishlist is empty. Tap ♡ Wishlist on any stone in the catalog.' : 'Nothing here yet. Add stones from the catalog, from an identification result, or with “＋ Add stone”.') + '</div>';
    h += '<div class="cy-list">' + items.slice().reverse().map(function (it) {
      var e = D.byId[it.s]; if (!e) return '';
      var form = Model.FORMS.filter(function (f2) { return f2.id === it.fm; })[0];
      return '<button type="button" class="cy-row" data-item="' + it.id + '"><span class="cy-sw">' + swatch(e, it.fm === 'raw' || it.fm === 'cluster' || it.fm === 'specimen' || it.fm === 'geode' ? 'raw' : 'pol', 44) + '</span>' +
        '<span class="cy-rmain"><span class="cy-rn">' + esc(it.nk || e.n) + '</span><span class="cy-rs">' + esc([it.nk ? e.n : '', form ? form.label : '', it.sz, it.wt, it.src].filter(Boolean).join(' · ')) + '</span></span>' +
        '<span class="cy-rmeta">' + (it.pr != null ? '<span class="cy-num">' + money(it.pr) + '</span>' : '') + (it.dt ? '<span class="cy-faint cy-num">' + esc(it.dt) + '</span>' : '') + '</span></button>';
    }).join('') + '</div>';
    P.vcol.innerHTML = h;
    P.vcol.querySelector('.cy-colsel').value = col.id;
  }
  function editItem(itemId, stoneId, colId) {
    var it = itemId ? coll.items.filter(function (x) { return x.id === itemId; })[0] : null;
    var e = it ? D.byId[it.s] : stoneId ? D.byId[stoneId] : null;
    P.edit = { id: it ? it.id : null, s: e ? e.id : null, fm: it ? it.fm : '' };
    var c = it ? it.c : colId || (curCol().id);
    var h = '<div class="cy-shead"><button type="button" class="cy-ib" data-act="back" aria-label="Back"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button><div class="cy-stitle"><div class="cy-sname">' + (it ? 'Edit stone' : 'Add a stone') + '</div></div></div>' +
      '<div class="cy-form">' +
      '<div class="cy-ml">Stone</div><div class="cy-pick">' + (e ? pickedHtml(e) : '') + '</div>' +
      '<div class="cy-psearch"' + (e ? ' hidden' : '') + '><input type="search" class="cy-pin" placeholder="Type a name, e.g. rose quartz" autocomplete="off" spellcheck="false" aria-label="Find stone"><div class="cy-pres"></div></div>' +
      '<label><span class="cy-ml">List</span><select class="cy-select" name="c">' + coll.cols.map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.name) + '</option>'; }).join('') + '</select></label>' +
      '<label><span class="cy-ml">Nickname</span><input type="text" name="nk" maxlength="80" placeholder="optional"></label>' +
      '<div class="cy-ml">Form</div><div class="cy-fw cy-forms">' + Model.FORMS.map(function (f2) { return '<button type="button" class="cy-chip' + (P.edit.fm === f2.id ? ' on' : '') + '" data-form="' + f2.id + '">' + esc(f2.label) + '</button>'; }).join('') + '</div>' +
      '<div class="cy-2"><label><span class="cy-ml">Size</span><input type="text" name="sz" maxlength="40" placeholder="e.g. 4 cm"></label><label><span class="cy-ml">Weight</span><input type="text" name="wt" maxlength="40" placeholder="e.g. 52 g"></label></div>' +
      '<div class="cy-2"><label><span class="cy-ml">Price ($)</span><input type="text" inputmode="decimal" name="pr" maxlength="12" placeholder="0.00"></label><label><span class="cy-ml">Date</span><input type="date" name="dt"></label></div>' +
      '<label><span class="cy-ml">Where acquired</span><input type="text" name="src" maxlength="120" placeholder="shop, show, found on a beach…"></label>' +
      '<label><span class="cy-ml">Notes</span><textarea name="nt" rows="3" maxlength="2000"></textarea></label>' +
      '<div class="cy-frow">' + (it ? '<button type="button" class="cy-btn danger" data-act="item-del">Delete</button>' : '<span></span>') + '<button type="button" class="cy-btn primary" data-act="item-save">Save</button></div></div>';
    openSheet(h, 'cy-editor');
    var F = P.sheet;
    F.querySelector('[name="c"]').value = c;
    if (it) { ['nk', 'sz', 'wt', 'src', 'nt', 'dt'].forEach(function (k) { F.querySelector('[name="' + k + '"]').value = it[k] || ''; }); F.querySelector('[name="pr"]').value = it.pr != null ? String(it.pr) : ''; }
    else F.querySelector('[name="dt"]').value = new Date().toISOString().slice(0, 10);
  }
  function pickedHtml(e) { return '<span class="cy-sw">' + swatch(e, 'pol', 32) + '</span><b>' + esc(e.n) + '</b><button type="button" class="cy-link" data-act="repick">Change</button>'; }
  function saveItem() {
    var F = P.sheet, E = P.edit;
    if (!E.s) { toast('Choose which stone it is first', 'error'); var pin = F.querySelector('.cy-pin'); if (pin) pin.focus(); return; }
    var v = function (k) { return F.querySelector('[name="' + k + '"]').value.trim(); };
    var pr = parseFloat(v('pr').replace(/[^0-9.]/g, ''));
    var item = { id: E.id || uid(), c: v('c'), s: E.s, nk: v('nk'), fm: E.fm || '', sz: v('sz'), wt: v('wt'), src: v('src'), pr: isFinite(pr) ? pr : null, dt: v('dt'), nt: v('nt'), t: Date.now() };
    coll.items = coll.items.filter(function (x) { return x.id !== item.id; }).concat([item]);
    coll = Model.normalizeColl(coll); persist();
    prefs.col = item.c; savePrefs();
    toast('Saved ' + (item.nk || D.byId[item.s].n), 'success'); haptic(10);
    if (P.tab !== 'col') { closeSheet(); return; }
    closeSheet();
  }
  function quickAdd(id, kind) {
    var col = coll.cols.filter(function (c) { return c.kind === kind; })[0];
    if (kind === 'wish') {
      var ex = coll.items.filter(function (it) { return it.s === id && it.c === col.id; })[0];
      if (ex) { coll.items = coll.items.filter(function (it) { return it !== ex; }); coll.del[ex.id] = Date.now(); toast('Removed from ' + col.name); }
      else { coll.items.push({ id: uid(), c: col.id, s: id, nk: '', fm: '', sz: '', wt: '', src: '', pr: null, dt: '', nt: '', t: Date.now() }); toast('Added to ' + col.name, 'success'); }
      coll = Model.normalizeColl(coll); persist(); haptic(8);
      if (P.detail === id) openDetail(id, false);
      return;
    }
    var target = curCol().kind === 'own' ? curCol().id : 'main';
    editItem(null, id, target);
  }
  function exportJson() {
    var data = JSON.stringify(Model.exportColl(coll), null, 1);
    try {
      var b = new Blob([data], { type: 'application/json' }), a = document.createElement('a');
      a.href = URL.createObjectURL(b); a.download = 'crystals-collection-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      toast('Exported ' + coll.items.length + ' stones', 'success');
    } catch (e) { toast('Export failed', 'error'); }
  }
  function importJson(file) {
    var rd = new FileReader();
    rd.onload = function () {
      try { var before = coll.items.length; coll = Model.importColl(coll, rd.result); persist(); toast('Imported — ' + (coll.items.length - before) + ' new stones', 'success'); renderCol(); }
      catch (e) { toast('That file isn’t a Crystals export', 'error'); }
    };
    rd.readAsText(file);
  }
  function ask(opts, cb) {
    if (window.CadeDialog && CadeDialog.prompt) { Promise.resolve(CadeDialog.prompt(opts)).then(function (v) { if (v != null && String(v).trim()) cb(String(v).trim()); }); return; }
    var v = window.prompt(opts.title, opts.value || ''); if (v && v.trim()) cb(v.trim());
  }
  function confirmDo(msg, cb) {
    if (window.CadeDialog && CadeDialog.confirm) { Promise.resolve(CadeDialog.confirm({ title: msg })).then(function (ok) { if (ok) cb(); }); return; }
    if (window.confirm(msg)) cb();
  }

  // =========================================================================
  // Events
  // =========================================================================
  function onClick(ev) {
    if (!P) return;
    var t = ev.target.closest('button, summary, [data-open]');
    if (!t || !P.root.contains(t)) return;
    var a = t.getAttribute('data-act');
    if (t.hasAttribute('data-tab')) { P.tab = prefs.tab = t.getAttribute('data-tab'); savePrefs(); if (!P.sheet.hidden) closeSheet(); renderTab(); return; }
    if (t.hasAttribute('data-open')) { P.dview = null; openDetail(t.getAttribute('data-open')); return; }
    if (t.hasAttribute('data-item')) { editItem(t.getAttribute('data-item')); return; }
    if (t.hasAttribute('data-fk')) { toggleFilter(t.getAttribute('data-fk'), t.getAttribute('data-fv')); t.classList.toggle('on'); t.setAttribute('aria-pressed', t.classList.contains('on')); renderList(); return; }
    if (t.hasAttribute('data-rk')) {
      var k = t.getAttribute('data-rk'), F = f();
      if (k === 'country' || k === 'owned') delete F[k];
      else if (k === 'hard') { delete F.hMin; delete F.hMax; }
      else toggleFilter(k, t.getAttribute('data-rv'));
      savePrefs(); renderFilterPanel(); renderList(); return;
    }
    if (t.hasAttribute('data-view')) { prefs.view = t.getAttribute('data-view'); savePrefs(); renderList(true); return; }
    if (t.hasAttribute('data-dview')) { P.dview = t.getAttribute('data-dview'); prefs.view = P.dview; savePrefs(); openDetail(P.detail, false); return; }
    if (t.hasAttribute('data-jump')) { var sec = P.sheet.querySelector('[data-sec="' + t.getAttribute('data-jump') + '"]'); if (sec) { var hd = P.sheet.querySelector('.cy-shead'); P.sheet.scrollTo({ top: sec.offsetTop - (hd ? hd.offsetHeight : 0) - 4, behavior: 'smooth' }); } return; }
    if (t.hasAttribute('data-ans')) { wizAnswer(t.getAttribute('data-ans')); return; }
    if (t.hasAttribute('data-wgo')) { P.wz.step = +t.getAttribute('data-wgo'); saveWiz(); renderWiz(); P.vwiz.scrollTop = 0; return; }
    if (t.hasAttribute('data-wlead')) { P.wz.step = STEPS.length; saveWiz(); renderWiz(); return; }
    if (t.hasAttribute('data-addid')) { quickAdd(t.getAttribute('data-addid'), 'own'); return; }
    if (t.hasAttribute('data-form')) { P.edit.fm = P.edit.fm === t.getAttribute('data-form') ? '' : t.getAttribute('data-form'); [].forEach.call(P.sheet.querySelectorAll('[data-form]'), function (b) { b.classList.toggle('on', b.getAttribute('data-form') === P.edit.fm); }); return; }
    if (t.hasAttribute('data-pick')) {
      var pe = D.byId[t.getAttribute('data-pick')]; P.edit.s = pe.id;
      P.sheet.querySelector('.cy-pick').innerHTML = pickedHtml(pe); P.sheet.querySelector('.cy-psearch').hidden = true;
      try { document.activeElement.blur(); } catch (x) {}
      return;
    }
    switch (a) {
      case 'filters': var fp = P.vcat.querySelector('.cy-fpanel'); fp.hidden = !fp.hidden; t.classList.toggle('on', !fp.hidden); P.vcat.querySelector('.cy-fbtn').classList.toggle('on', !fp.hidden); return;
      case 'fclear': prefs.f = {}; savePrefs(); renderFilterPanel(); renderList(); return;
      case 'owned': f().owned = !f().owned; savePrefs(); t.classList.toggle('on', !!f().owned); renderList(); return;
      case 'more': P.shown += 80; renderList(true); return;
      case 'back': if (P.hist && P.hist.length && P.sheet.classList.contains('cy-detail')) { openDetail(P.hist.pop(), false); } else closeSheet(); return;
      case 'add-own': quickAdd(P.detail, 'own'); return;
      case 'add-wish': quickAdd(P.detail, 'wish'); return;
      case 'wstart': P.wz.started = true; P.wz.step = 0; saveWiz(); renderWiz(); return;
      case 'wskip': var st = STEPS[P.wz.step]; delete P.wz.A[st.k]; P.wz.step = nextStep(P.wz.step, 1); saveWiz(); renderWiz(); return;
      case 'wnext': P.wz.step = nextStep(P.wz.step, 1); saveWiz(); renderWiz(); return;
      case 'wback': var b = nextStep(Math.min(P.wz.step, STEPS.length), -1); if (b >= 0) { P.wz.step = b; saveWiz(); renderWiz(); } return;
      case 'wresults': P.wz.step = STEPS.length; saveWiz(); renderWiz(); P.vwiz.scrollTop = 0; return;
      case 'wreset': P.wz = { A: {}, step: 0, started: true }; saveWiz(); renderWiz(); return;
      case 'col-new': ask({ title: 'New list', label: 'Name', value: '' }, function (name) {
        var id = 'c' + uid(); coll.cols.push({ id: id, name: name.slice(0, 60), kind: /wish/i.test(name) ? 'wish' : 'own', t: Date.now() });
        coll = Model.normalizeColl(coll); persist(); prefs.col = id; savePrefs(); renderCol();
      }); return;
      case 'col-menu': var m = P.vcol.querySelector('.cy-cmenu'); m.hidden = !m.hidden; return;
      case 'col-rename': ask({ title: 'Rename list', label: 'Name', value: curCol().name }, function (name) { var c = curCol(); c.name = name.slice(0, 60); c.t = Date.now(); coll = Model.normalizeColl(coll); persist(); renderCol(); }); return;
      case 'col-delete': var cd = curCol(); confirmDo('Delete “' + cd.name + '” and its ' + coll.items.filter(function (it) { return it.c === cd.id; }).length + ' stones?', function () {
        var now = Date.now(); coll.del['c:' + cd.id] = now;
        coll.items.forEach(function (it) { if (it.c === cd.id) coll.del[it.id] = now; });
        coll = Model.normalizeColl(coll); persist(); prefs.col = 'main'; savePrefs(); renderCol();
      }); return;
      case 'col-export': exportJson(); return;
      case 'col-import': P.root.querySelector('.cy-file').click(); return;
      case 'item-new': editItem(null, null, curCol().id); return;
      case 'item-save': saveItem(); return;
      case 'item-del': var id = P.edit.id; confirmDo('Delete this stone from your list?', function () { coll.items = coll.items.filter(function (x) { return x.id !== id; }); coll.del[id] = Date.now(); coll = Model.normalizeColl(coll); persist(); closeSheet(); }); return;
      case 'repick': P.edit.s = null; P.sheet.querySelector('.cy-pick').innerHTML = ''; P.sheet.querySelector('.cy-psearch').hidden = false; P.sheet.querySelector('.cy-pin').focus(); return;
    }
  }
  var searchT = 0;
  function onInput(ev) {
    var t = ev.target;
    if (t.classList.contains('cy-sin')) { clearTimeout(searchT); searchT = setTimeout(function () { if (!P) return; P.q = t.value; renderList(); }, 90); return; }
    if (t.classList.contains('cy-pin')) {
      var res = t.value.trim() ? Model.search(D, t.value, null, 'rel').slice(0, 8) : [];
      P.sheet.querySelector('.cy-pres').innerHTML = res.map(function (r) { return '<button type="button" class="cy-row sm" data-pick="' + r.e.id + '"><span class="cy-sw">' + swatch(r.e, 'pol', 28) + '</span><span class="cy-rmain"><span class="cy-rn">' + esc(r.e.n) + '</span><span class="cy-rs">' + esc(typeLine(r.e)) + '</span></span></button>'; }).join('');
    }
  }
  function onChange(ev) {
    var t = ev.target;
    if (t.classList.contains('cy-sort')) { prefs.sort = t.value; savePrefs(); renderList(); }
    else if (t.hasAttribute('data-h')) { var v = t.value === '' ? null : Number(t.value); if (v == null) delete f()[t.getAttribute('data-h')]; else f()[t.getAttribute('data-h')] = v; savePrefs(); renderList(); }
    else if (t.classList.contains('cy-country')) { if (t.value) f().country = t.value; else delete f().country; savePrefs(); renderList(); }
    else if (t.classList.contains('cy-colsel')) { prefs.col = t.value; savePrefs(); renderCol(); }
    else if (t.classList.contains('cy-file')) { if (t.files && t.files[0]) importJson(t.files[0]); t.value = ''; }
  }
  function onKey(ev) {
    if (!P) return;
    if (ev.key === 'Escape' && !P.sheet.hidden) { ev.preventDefault(); ev.stopPropagation(); closeSheet(); return; }
    if (ev.key === 'Enter' && ev.target.classList && ev.target.classList.contains('cy-sin')) { ev.preventDefault(); try { ev.target.blur(); } catch (x) {} var first = P.res && P.res[0]; if (first && P.res.length === 1) openDetail(first.e.id); }
  }

  function cleanup() {
    if (persistT) persistNow();
    clearTimeout(searchT);
    P = null;
  }
  function close() {
    var p = document.getElementById(PANEL_ID);
    if (!p) { cleanup(); return; }
    var x = p.querySelector('.cade-panel-x');
    if (x) x.click(); else { p.remove(); cleanup(); }
  }
  function open() {
    try { Cade.closeAllMenus(); } catch (e) {}
    var ex = document.getElementById(PANEL_ID);
    if (ex) {
      if (Cade.isMinimized && Cade.isMinimized(ex) && Cade.restorePanel) { Cade.restorePanel(ex); return; }
      close(); return;
    }
    loadPrefs();
    var panel = Cade.mkPanel(PANEL_ID, TITLE, '<div class="cy-loading">Loading the crystal catalog…</div>');
    panel._onClose = cleanup;
    P = { el: panel, loading: true };
    loadData().then(function () {
      if (!P || P.el !== panel || !panel.isConnected) return;
      loadColl();
      build(panel);
    }, function () {
      if (!P || P.el !== panel) return;
      var b = panel.querySelector('.cade-panel-body');
      if (b) b.innerHTML = '<div class="cy-loading">Couldn’t load the catalog. Check your connection and open Crystals again.</div>';
    });
  }
  function build(panel) {
    var body = panel.querySelector('.cade-panel-body');
    body.innerHTML = shellHtml();
    var root = body.querySelector('.cy-root');
    P = { el: panel, root: root, tab: prefs.tab, vcat: root.querySelector('.cy-vcat'), vwiz: root.querySelector('.cy-vwiz'), vcol: root.querySelector('.cy-vcol'), sheet: root.querySelector('.cy-sheet'), q: '', shown: 60, catBuilt: false, detail: null, hist: [] };
    wizState();
    panel.addEventListener('click', onClick);
    panel.addEventListener('input', onInput);
    panel.addEventListener('change', onChange);
    panel.addEventListener('keydown', onKey);
    renderTab();
  }

  // Open straight to a stone (used by other widgets / deep links): Cade crystals API.
  window.__cadeCrystals = { open: open, close: close, show: function (id) { var ex = document.getElementById(PANEL_ID); if (!ex) open(); else if (Cade.isMinimized && Cade.isMinimized(ex) && Cade.restorePanel) Cade.restorePanel(ex); var t0 = Date.now(); (function wait() { if (P && P.root && D) { openDetail(id); } else if (Date.now() - t0 < 4000) setTimeout(wait, 60); })(); } };

  Cade.registerWidget({
    name: 'Crystals',
    description: 'Field guide to 400+ rocks, minerals & gems — fuzzy search, raw/polished looks, an identification wizard & your collection',
    icon: '💎',
    tags: 'crystals,crystal,rocks,rock,minerals,mineral,gems,gemstone,gemstones,stones,geology,identify,identification,rockhounding,collection,healing crystals,chakra,birthstone,quartz,amethyst,agate,jasper,field guide,catalog',
    open: open,
    close: close
  });
})();
