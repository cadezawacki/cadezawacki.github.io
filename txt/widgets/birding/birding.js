/* Birding for Cade.txt — a field-guide catalog of ~900 birds (thorough for North
 * America, good for Europe, notable species worldwide), a life / year / trip list,
 * a step-by-step identification wizard with a transparent confidence score, live
 * "what's around" from eBird (your own free API key) or iNaturalist (no key), and
 * stats. A region filter (or GPS) narrows the catalog, the wizard and the stats.
 *
 * DATA: birding-data.js (~200 KB, precached) is loaded on first open; its header
 * documents every column and code.
 *
 * PICTURES: img/<id>-m.webp and img/<id>-f.webp are studio illustrations of the male and
 * female of every species (256 px, lazy-loaded, not precached). List rows show the male;
 * the detail sheet toggles Male / Female / Photo (a Wikipedia photo fetched on demand).
 * When an image can't load, the plumage-color swatches show instead.
 *
 * SIGHTINGS live in Cade.syncedBlob('birding') (whole-blob last-write-wins, so the
 * model merges: newest edit per sighting/trip by `u`, deletions as tombstones) plus a
 * local shadow copy that restores edits a remote copy overwrote. Compact shape:
 *   { v: 1, s: [{ id, sp, d: 'YYYY-MM-DD', n, pl, no, lat, lon, tr, u, x }],
 *           t: [{ id, nm, d1, d2, no, u, x }], at: activeTripId }
 *
 * IDENTIFY: each answer is a likelihood factor P(answer | species) — a match is 1,
 * a near miss a fraction, a contradiction a small number — multiplied with a prior
 * from rarity, range and season (and recent nearby reports, when cached). Confidence
 * is the normalized posterior over the whole catalog, so it is honest: few answers →
 * spread-out confidence. "Candidates" counts species with no hard contradiction.
 *
 * NEARBY: eBird API 2.0 (data/obs/geo/recent, …/recent/notable, ref/hotspot/geo;
 * header X-eBirdApiToken — CORS allows it) with the user's key, stored on this device
 * only; otherwise iNaturalist v1 observations/species_counts + observations (no key,
 * CORS *). Results are cached with a timestamp for offline use.
 *
 * The Model below is DOM-free and unit-tested by birding.test.js.
 */
(function () {
  'use strict';

  // =========================================================================
  // Pure model — no DOM, no Cade.
  // =========================================================================
  var Model = (function () {
    var hasOwn = Object.prototype.hasOwnProperty;
    function own(o, k) { return hasOwn.call(o, k); }
    function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }

    // ---- enums ------------------------------------------------------------------
    function table(list) { var m = {}; list.forEach(function (x) { m[x.id] = x; }); return m; }
    var GROUPS = [
      ['duck', 'Ducks, geese & swans'], ['fowl', 'Quail, grouse & pheasants'], ['grebe', 'Grebes'],
      ['pigeon', 'Pigeons & doves'], ['cuckoo', 'Cuckoos & roadrunners'], ['nightjar', 'Nightjars'],
      ['swift', 'Swifts'], ['hummer', 'Hummingbirds'], ['rail', 'Rails, gallinules & coots'],
      ['crane', 'Cranes & Limpkin'], ['shore', 'Shorebirds'], ['skua', 'Skuas & jaegers'],
      ['auk', 'Auks, murres & puffins'], ['gull', 'Gulls, terns & skimmers'], ['loon', 'Loons'],
      ['tubenose', 'Albatrosses, petrels & shearwaters'], ['stork', 'Storks'],
      ['cormorant', 'Cormorants, gannets & frigatebirds'], ['pelican', 'Pelicans'],
      ['heron', 'Herons, egrets & ibises'], ['vulture', 'Vultures & condors'],
      ['raptor', 'Hawks, eagles & kites'], ['owl', 'Owls'], ['kingfisher', 'Kingfishers'],
      ['wood', 'Woodpeckers'], ['falcon', 'Falcons & caracaras'], ['parrot', 'Parrots'],
      ['tyrant', 'Flycatchers'], ['shrike', 'Shrikes'], ['vireo', 'Vireos'],
      ['corvid', 'Jays, crows & magpies'], ['lark', 'Larks'], ['swallow', 'Swallows & martins'],
      ['tit', 'Chickadees & tits'], ['nuthatch', 'Nuthatches & creepers'], ['wren', 'Wrens'],
      ['kinglet', 'Kinglets & gnatcatchers'], ['owwarbler', 'Old World warblers'],
      ['thrush', 'Thrushes & chats'], ['mimid', 'Mockingbirds & thrashers'],
      ['starling', 'Starlings & mynas'], ['waxwing', 'Waxwings'], ['passer', 'Old World sparrows'],
      ['pipit', 'Pipits & wagtails'], ['finch', 'Finches'], ['sparrow', 'Sparrows & buntings'],
      ['icterid', 'Blackbirds & orioles'], ['warbler', 'Wood-warblers'],
      ['cardinal', 'Cardinals, grosbeaks & tanagers'], ['other', 'Other birds']
    ].map(function (g, i) { return { id: g[0], label: g[1], ord: i }; });
    var GROUP = table(GROUPS);

    var COLORS = [
      { id: 'k', label: 'Black', hex: '#1f1f1f' }, { id: 'w', label: 'White', hex: '#fafafa' },
      { id: 'g', label: 'Gray', hex: '#8f969c' }, { id: 'b', label: 'Brown', hex: '#7a5434' },
      { id: 'f', label: 'Buff / tan', hex: '#d9bf8c' }, { id: 'r', label: 'Red', hex: '#d0312d' },
      { id: 'o', label: 'Orange', hex: '#ee8a24' }, { id: 'y', label: 'Yellow', hex: '#f2d230' },
      { id: 'n', label: 'Green / olive', hex: '#5f8a3a' }, { id: 'u', label: 'Blue', hex: '#3f74c9' },
      { id: 'p', label: 'Pink', hex: '#ec8fb1' }, { id: 'v', label: 'Purple', hex: '#7b4ea3' }
    ];
    var COLOR = table(COLORS);
    var MARKS = [
      ['wb', 'Wing bars', 'wing bars'], ['er', 'Eye ring', 'an eye ring'], ['cr', 'Crest', 'a crest'],
      ['st', 'Streaked breast', 'a streaked breast'], ['sp', 'Spots / speckles', 'spots'],
      ['ms', 'Mask / eye stripe', 'a mask or eye stripe'], ['cp', 'Contrasting cap', 'a contrasting cap'],
      ['eb', 'Eyebrow stripe', 'an eyebrow stripe'], ['th', 'Throat patch / bib', 'a throat patch'],
      ['bd', 'Breast band', 'a breast band'], ['cl', 'Collar / neck ring', 'a collar'],
      ['wp', 'Wing patch', 'a wing patch'], ['rp', 'Rump patch', 'a rump patch'],
      ['lt', 'Long tail', 'a long tail'], ['ft', 'Forked tail', 'a forked tail'],
      ['ot', 'White outer tail', 'white outer tail feathers'], ['tb', 'Tail band', 'a tail band'],
      ['ba', 'Barring', 'barring'], ['ir', 'Iridescent sheen', 'an iridescent sheen'],
      ['pl', 'Plumes / ear tufts', 'plumes or tufts'], ['ll', 'Long legs', 'long legs'],
      ['ln', 'Long neck', 'a long neck']
    ].map(function (m) { return { id: m[0], label: m[1], phrase: m[2] }; });
    var MARK = table(MARKS);
    var BILLS = [
      ['co', 'Short & conical', 'seed-cracker: sparrow, finch, cardinal'],
      ['th', 'Thin & pointed', 'warbler, wren, thrush'],
      ['hk', 'Hooked', 'hawk, owl, shrike'],
      ['lg', 'Long & straight', 'snipe, hummingbird'],
      ['dc', 'Curved down', 'curlew, ibis, thrasher'],
      ['dg', 'Dagger', 'heron, kingfisher, loon'],
      ['fl', 'Flat (duck bill)', 'ducks, geese'],
      ['ch', 'Chisel', 'woodpeckers'],
      ['sh', 'Tiny, wide gape', 'swallow, swift, flycatcher'],
      ['od', 'Unusual', 'spoon, pouch, crossed, upturned']
    ].map(function (b) { return { id: b[0], label: b[1], hint: b[2] }; });
    var BILL = table(BILLS);
    var BILL_NEAR = { 'co-th': 0.3, 'lg-dg': 0.4, 'dg-th': 0.3, 'dc-lg': 0.3, 'sh-th': 0.3, 'ch-dg': 0.3, 'hk-co': 0.15, 'od-fl': 0.2, 'od-lg': 0.15, 'dc-th': 0.25 };
    var HABITATS = [
      ['fo', 'Forest'], ['sc', 'Shrubs & edges'], ['gr', 'Fields & grassland'], ['ur', 'Yard, park & town'],
      ['mr', 'Marsh'], ['fw', 'Lake & river'], ['co', 'Coast & beach'], ['oc', 'Open ocean'],
      ['de', 'Desert & dry scrub'], ['mt', 'Mountains'], ['tu', 'Tundra'], ['tr', 'Tropical forest']
    ].map(function (h) { return { id: h[0], label: h[1] }; });
    var HABITAT = table(HABITATS);
    var BEHAVIORS = [
      ['fd', 'At a feeder'], ['gr', 'Walking / hopping on the ground'], ['tr', 'Climbing a tree trunk'],
      ['fo', 'Flitting in leaves'], ['pe', 'Perched in the open'], ['fc', 'Sallying after insects'],
      ['hv', 'Hovering'], ['so', 'Soaring overhead'], ['ae', 'Swooping in the air'],
      ['sw', 'Swimming'], ['dv', 'Diving underwater'], ['wa', 'Wading'], ['sk', 'Skulking low in cover'],
      ['fk', 'In a flock'], ['nc', 'Active at night']
    ].map(function (b) { return { id: b[0], label: b[1] }; });
    var BEHAVIOR = table(BEHAVIORS);
    var REGIONS = [
      ['ena', 'Eastern N. America', 'Eastern US & Canada'], ['wna', 'Western N. America', 'Rockies to the Pacific'],
      ['sw', 'Southwest & Texas', 'Deserts and the border'], ['nna', 'Boreal & Arctic', 'Northern Canada & Alaska'],
      ['mca', 'Mexico & Central America', ''], ['car', 'Caribbean', ''], ['sam', 'South America', ''],
      ['eur', 'Europe', ''], ['afr', 'Africa', ''], ['asi', 'Asia', ''], ['aus', 'Australasia', 'Australia, NZ, New Guinea'],
      ['haw', 'Hawaii', ''], ['oce', 'Open ocean', 'Pelagic'], ['ant', 'Antarctica', 'and the Southern Ocean']
    ].map(function (r) { return { id: r[0], label: r[1], hint: r[2] }; });
    var REGION = table(REGIONS);
    var SEASON_LABEL = { r: 'all year', s: 'summer (Apr–Sep)', w: 'winter (Oct–Mar)', m: 'on migration', v: 'rare visitor' };
    var SIZES = [
      { id: 1, label: 'Tiny', cmp: 'smaller than a sparrow', max: 12 },
      { id: 2, label: 'Sparrow', cmp: 'sparrow-sized', max: 17 },
      { id: 3, label: 'Robin', cmp: 'robin-sized', max: 28 },
      { id: 4, label: 'Crow', cmp: 'crow-sized', max: 50 },
      { id: 5, label: 'Goose', cmp: 'goose-sized', max: 90 },
      { id: 6, label: 'Huge', cmp: 'bigger than a goose', max: 1e9 }
    ];
    function sizeClass(L) { for (var i = 0; i < SIZES.length; i++) if (L <= SIZES[i].max) return SIZES[i].id; return 6; }
    var IUCN = { LC: 'Least Concern', NT: 'Near Threatened', VU: 'Vulnerable', EN: 'Endangered', CR: 'Critically Endangered' };
    var RARITY = { 1: 'Common', 2: 'Fairly common', 3: 'Uncommon', 4: 'Scarce', 5: 'Rare' };
    var RARITY_PRIOR = { 1: 1, 2: 0.6, 3: 0.3, 4: 0.12, 5: 0.04 };
    var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    // ---- text normalization + ids -------------------------------------------------
    function norm(s) {
      s = String(s == null ? '' : s).toLowerCase();
      if (s.normalize) s = s.normalize('NFD').replace(/[̀-ͯ]/g, '');
      return s.replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    }
    function slug(name) { return norm(name).replace(/ /g, '-'); }
    // 4-letter banding-style code ("Northern Cardinal" → NOCA); a search convenience only.
    function alphaCode(name) {
      var w = norm(name).split(' ').filter(Boolean);
      if (!w.length) return '';
      if (w.length === 1) return w[0].slice(0, 4);
      if (w.length === 2) return w[0].slice(0, 2) + w[1].slice(0, 2);
      if (w.length === 3) return w[0][0] + w[1][0] + w[2].slice(0, 2);
      return w[0][0] + w[1][0] + w[2][0] + w[3][0];
    }

    // ---- build -------------------------------------------------------------------
    function build(raw) {
      if (!raw || !Array.isArray(raw.rows)) throw new Error('birding: bad data');
      var list = [], byId = {}, byName = {}, bySci = {};
      raw.rows.forEach(function (row, i) {
        var f = String(row).split('|');
        var sp = {
          i: i, id: slug(f[0]), n: f[0], s: f[1], g: f[2], L: +f[3], z: sizeClass(+f[3]),
          c: (f[4] || '').split(''), m: f[5] ? f[5].split(',') : [], b: (f[6] || '').split(','),
          h: (f[7] || '').split(','), a: (f[8] || '').split(','), r: {}, regions: [],
          q: +f[10] || 3, k: f[11] || 'LC', t: f[12] || '', v: f[13] || '', d: f[14] || '',
          lnames: f[15] ? f[15].split(';') : [], l: []
        };
        (f[9] || '').split(',').forEach(function (c) {
          if (!c) return;
          var p = c.split('.');
          sp.r[p[0]] = p[1] || 'r';
          sp.regions.push(p[0]);
        });
        sp.nn = norm(sp.n); sp.ns = norm(sp.s); sp.code = alphaCode(sp.n);
        sp.tok = sp.nn.split(' ').concat(sp.ns.split(' '));
        var nw = sp.nn.split(' ');
        for (var w = 0; w + 1 < nw.length; w++) sp.tok.push(nw[w] + nw[w + 1]); // "bluejay", "greatblue"
        sp.nc = sp.nn.replace(/ /g, '');
        sp.gord = GROUP[sp.g] ? GROUP[sp.g].ord : 99;
        list.push(sp);
        byId[sp.id] = sp; byName[sp.nn] = sp; bySci[sp.ns] = sp;
      });
      list.forEach(function (sp) {
        sp.l = sp.lnames.map(function (n) { var o = byName[norm(n)]; return o ? o.id : null; }).filter(Boolean);
      });
      return { list: list, byId: byId, byName: byName, bySci: bySci };
    }
    // Match a reported species to the catalog: scientific name first, then the English name.
    function match(D, sci, name) {
      var s = norm(sci);
      if (s && D.bySci[s]) return D.bySci[s];
      if (s) { // subspecies "genus species ssp" → species
        var p = s.split(' ');
        if (p.length > 2 && D.bySci[p[0] + ' ' + p[1]]) return D.bySci[p[0] + ' ' + p[1]];
      }
      var n = norm(name);
      return (n && D.byName[n]) || null;
    }

    // ---- fuzzy search -----------------------------------------------------------------
    // Optimal-string-alignment distance, stopping early past `max`.
    function editDist(a, b, max) {
      var la = a.length, lb = b.length;
      if (Math.abs(la - lb) > max) return max + 1;
      var prev2 = null, prev = [], cur, i, j;
      for (j = 0; j <= lb; j++) prev[j] = j;
      for (i = 1; i <= la; i++) {
        cur = [i];
        var rowMin = i;
        for (j = 1; j <= lb; j++) {
          var cost = a[i - 1] === b[j - 1] ? 0 : 1;
          var v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
          if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
          cur[j] = v;
          if (v < rowMin) rowMin = v;
        }
        if (rowMin > max) return max + 1;
        prev2 = prev; prev = cur;
      }
      return prev[lb];
    }
    function tokenScore(q, tok) {
      if (tok === q) return 100;
      if (tok.indexOf(q) === 0) return 82 - Math.min(12, tok.length - q.length);
      if (q.length >= 3 && tok.indexOf(q) > 0) return 50;
      var max = q.length >= 7 ? 2 : q.length >= 4 ? 1 : 0;
      if (!max) return 0;
      var d = editDist(q, tok, max);
      if (d <= max) return 64 - 14 * d;
      if (tok.length > q.length) { // typo inside a prefix: "cardn" ~ "cardinal"
        d = editDist(q, tok.slice(0, q.length), max);
        if (d <= max) return 52 - 14 * d;
      }
      return 0;
    }
    function scoreSpecies(sp, qn, qt) {
      if (sp.nn === qn || sp.ns === qn) return 1000;
      if (qn.length === 4 && qn.indexOf(' ') < 0 && sp.code === qn) return 760;
      if (sp.nn.indexOf(qn) === 0) return 820 - sp.nn.length;
      if (sp.ns.indexOf(qn) === 0) return 700;
      var sum = 0;
      for (var i = 0; i < qt.length; i++) {
        var best = 0;
        for (var j = 0; j < sp.tok.length; j++) { var s = tokenScore(qt[i], sp.tok[j]); if (s > best) best = s; }
        if (!best) {
          var g = GROUP[sp.g] ? norm(GROUP[sp.g].label).split(' ') : [];
          for (j = 0; j < g.length; j++) if (qt[i].length >= 3 && g[j].indexOf(qt[i]) === 0) best = 30;
        }
        if (!best) return 0;
        sum += best;
      }
      return sum / qt.length + (sp.nn.indexOf(qn) >= 0 ? 60 : 0) + (qt.length > 1 && sp.nc.indexOf(qn.replace(/ /g, '')) === 0 ? 40 : 0);
    }
    // → [{ sp, score }] best first; empty query → [] (callers list everything).
    function search(list, q, limit) {
      var qn = norm(q);
      if (!qn) return [];
      var qt = qn.split(' '), out = [];
      list.forEach(function (sp) {
        var s = scoreSpecies(sp, qn, qt);
        if (s > 0) out.push({ sp: sp, score: s + (6 - sp.q) * 0.6 });
      });
      out.sort(function (a, b) { return b.score - a.score || a.sp.i - b.sp.i; });
      return limit ? out.slice(0, limit) : out;
    }

    // ---- regions, seasons --------------------------------------------------------------
    // Coarse region(s) for a coordinate, most specific first.
    function regionsAt(lat, lon) {
      var r = [];
      if (!isFinite(lat) || !isFinite(lon)) return r;
      if (lat < -60) return ['ant'];
      if (lat > 18 && lat < 23 && lon > -161 && lon < -154) return ['haw'];
      if (lon >= -170 && lon <= -50 && lat >= 14.5) {
        if (lat >= 55 || (lon < -130 && lat >= 54)) { r.push('nna'); if (lat < 62) r.push(lon < -100 ? 'wna' : 'ena'); return r; }
        if (lat < 26 && lon > -98 && lon < -79 && !(lat > 24.3 && lon > -82)) return lat < 24 && lon > -88 ? ['car'] : ['mca'];
        if (lat < 32.7 && lon < -114.5 && lat < 30) return ['mca'];
        if (lat < 25.8) return lon > -87 ? ['car'] : ['mca'];
        var sw = lat < 37.5 && lon < -97 && lon > -120;
        if (lon < -101.5) { if (sw) r.push('sw'); r.push('wna'); }
        else { if (sw) r.push('sw'); r.push('ena'); }
        if (lat > 50 && r.indexOf('nna') < 0) r.push('nna');
        return r;
      }
      if (lon > -90 && lon < -58 && lat > 10 && lat < 27) return ['car'];
      if (lon >= -120 && lon < -34 && lat < 14.5 && lat > -57) return lat > 7 && lon < -77 ? ['mca'] : ['sam'];
      if (lat >= 35 && lat <= 72 && lon >= -25 && lon <= 45) return ['eur'];
      if (lat > 27 && lat < 35 && lon > -18 && lon < 37) return lon > 33 ? ['asi'] : ['afr', 'eur'];
      if (lat <= 37 && lat > -36 && lon >= -18 && lon <= 52) return lat > 12 && lon > 34 ? ['asi'] : ['afr'];
      if (lat < 0 && lon > 110 && lon < 180) return ['aus'];
      if (lat < -30 && lon < -150) return ['aus'];
      if (lon > 45 || (lat > 0 && lon > 25 && lat > 37)) return ['asi'];
      return ['oce'];
    }
    // P(present) for a season code in a month (1–12); month null → present.
    function seasonFactor(code, month) {
      if (!code) return 0;
      if (code === 'v') return 0.05;
      if (!month || code === 'r') return 1;
      if (code === 's') return month >= 5 && month <= 8 ? 1 : month === 4 || month === 9 ? 0.6 : 0.05;
      if (code === 'w') return month >= 11 || month <= 2 ? 1 : month === 10 || month === 3 ? 0.6 : 0.05;
      if (code === 'm') return (month >= 3 && month <= 5) || (month >= 8 && month <= 10) ? 1 : 0.15;
      return 1;
    }
    function presence(sp, region, month) {
      if (!region) return 1;
      return own(sp.r, region) ? seasonFactor(sp.r[region], month) : 0;
    }
    function inRegion(sp, region) { return !region || own(sp.r, region); }

    // ---- catalog filter + sort -------------------------------------------------------------
    // f: { q, region, group, colors[], size, habitat, seen: 'all'|'seen'|'unseen', season, month, sort }
    function filterCatalog(D, f, seenIds) {
      f = f || {};
      var pool = f.q ? search(D.list, f.q).map(function (r) { return r.sp; }) : D.list.slice();
      var out = pool.filter(function (sp) {
        if (f.region && !inRegion(sp, f.region)) return false;
        if (f.group && sp.g !== f.group) return false;
        if (f.size && sp.z !== f.size) return false;
        if (f.habitat && sp.h.indexOf(f.habitat) < 0) return false;
        if (f.colors && f.colors.length) for (var i = 0; i < f.colors.length; i++) if (sp.c.indexOf(f.colors[i]) < 0) return false;
        if (f.seen === 'seen' && !(seenIds && seenIds[sp.id])) return false;
        if (f.seen === 'unseen' && seenIds && seenIds[sp.id]) return false;
        if (f.season && f.region && presence(sp, f.region, f.month) < 0.5) return false;
        return true;
      });
      if (!f.q || f.sort !== 'match') sortSpecies(out, f.sort || 'tax', seenIds);
      return out;
    }
    function sortSpecies(arr, sort, seenIds) {
      var cmp = {
        name: function (a, b) { return a.n < b.n ? -1 : a.n > b.n ? 1 : 0; },
        tax: function (a, b) { return a.gord - b.gord || a.i - b.i; },
        size: function (a, b) { return a.L - b.L || a.i - b.i; },
        sizedesc: function (a, b) { return b.L - a.L || a.i - b.i; },
        rare: function (a, b) { return b.q - a.q || a.gord - b.gord || a.i - b.i; },
        common: function (a, b) { return a.q - b.q || a.gord - b.gord || a.i - b.i; },
        seen: function (a, b) {
          var x = seenIds && seenIds[a.id] || '', y = seenIds && seenIds[b.id] || '';
          return x === y ? a.gord - b.gord || a.i - b.i : x > y ? -1 : 1;
        }
      }[sort] || null;
      if (cmp) arr.sort(cmp);
      return arr;
    }

    // ---- identification wizard -----------------------------------------------------------------
    var STEPS = ['region', 'habitat', 'size', 'colors', 'marks', 'bill', 'behavior', 'month'];
    var HARD = 0.1; // a factor below this is a contradiction
    function emptyAnswers() { return { region: null, habitat: null, size: null, colors: [], marks: [], bill: null, behavior: null, month: null }; }
    function normAnswers(a) {
      var o = emptyAnswers();
      if (!isObj(a)) return o;
      if (REGION[a.region]) o.region = a.region;
      if (HABITAT[a.habitat]) o.habitat = a.habitat;
      if (a.size >= 1 && a.size <= 6) o.size = Math.round(a.size);
      if (Array.isArray(a.colors)) o.colors = a.colors.filter(function (c) { return COLOR[c]; }).slice(0, 4);
      if (Array.isArray(a.marks)) o.marks = a.marks.filter(function (m) { return MARK[m]; }).slice(0, 5);
      if (BILL[a.bill]) o.bill = a.bill;
      if (BEHAVIOR[a.behavior]) o.behavior = a.behavior;
      if (a.month >= 1 && a.month <= 12) o.month = Math.round(a.month);
      return o;
    }
    function answeredCount(a) {
      var n = 0;
      STEPS.forEach(function (k) { var v = a[k]; if (Array.isArray(v) ? v.length : v != null) n++; });
      return n;
    }
    function billFactor(sb, ans) {
      if (sb.indexOf(ans) >= 0) return 1;
      var best = 0.06;
      sb.forEach(function (b) { var k = b < ans ? b + '-' + ans : ans + '-' + b; if (BILL_NEAR[k] > best) best = BILL_NEAR[k]; });
      return best;
    }
    // One species against the answers → { w, hard, reasons }
    function scoreOne(sp, a, ctx) {
      var w = RARITY_PRIOR[sp.q] || 0.3, hard = 0, reasons = [];
      function f(x, ok, text) { w *= x; if (x < HARD) hard++; reasons.push({ ok: ok, text: text, f: x }); }
      if (a.region) {
        var code = sp.r[a.region], reg = REGION[a.region].label;
        if (!code) f(0.004, false, 'Not found in ' + reg);
        else {
          var sf = seasonFactor(code, a.month);
          var mo = a.month ? MONTHS[a.month - 1] : '';
          if (code === 'v') f(sf, false, 'Only a rare visitor to ' + reg);
          else if (sf >= 1) f(1, true, 'In ' + reg + ' ' + (code === 'r' ? 'all year' : mo ? 'in ' + mo : SEASON_LABEL[code]));
          else if (sf >= 0.5) f(sf, null, 'Edge of its season in ' + reg + ' (' + SEASON_LABEL[code] + ')');
          else f(sf, false, 'Out of season in ' + reg + ' — ' + SEASON_LABEL[code]);
        }
      } else if (a.month && ctx && ctx.region) {
        // month without region: use the filter region if any
        var c2 = sp.r[ctx.region];
        if (c2) { var s2 = seasonFactor(c2, a.month); if (s2 < 0.5) f(s2, false, 'Usually absent in ' + MONTHS[a.month - 1]); }
      }
      if (a.habitat) {
        if (sp.h.indexOf(a.habitat) >= 0) f(1, true, 'Uses ' + HABITAT[a.habitat].label.toLowerCase());
        else f(0.2, false, 'Rarely in ' + HABITAT[a.habitat].label.toLowerCase());
      }
      if (a.size) {
        var dz = Math.abs(sp.z - a.size);
        var sl = SIZES[sp.z - 1].cmp + ' (' + sp.L + ' cm)';
        if (!dz) f(1, true, 'Size: ' + sl);
        else if (dz === 1) f(0.3, null, 'A bit ' + (sp.z > a.size ? 'larger' : 'smaller') + ': ' + sl);
        else f(0.02, false, 'Size: ' + sl);
      }
      a.colors.forEach(function (c) {
        var i = sp.c.indexOf(c);
        if (i >= 0) f(i === 0 ? 1.3 : 1, true, COLOR[c].label + (i === 0 ? ' is its main color' : ' in plumage'));
        else f(0.08, false, 'No ' + COLOR[c].label.toLowerCase());
      });
      if (a.colors.length && sp.c.length && a.colors.indexOf(sp.c[0]) < 0 && sp.c[0] !== 'w' && sp.c[0] !== 'k') {
        f(0.7, null, 'Mostly ' + COLOR[sp.c[0]].label.toLowerCase() + ', which you didn’t pick');
      }
      a.marks.forEach(function (m) {
        if (sp.m.indexOf(m) >= 0) f(1.2, true, 'Has ' + MARK[m].phrase);
        else f(0.15, false, 'Lacks ' + MARK[m].phrase);
      });
      if (a.bill) {
        var bf = billFactor(sp.b, a.bill);
        if (bf >= 1) f(1, true, BILL[a.bill].label + ' bill');
        else f(bf, bf >= HARD ? null : false, 'Bill is ' + sp.b.map(function (b) { return BILL[b] ? BILL[b].label.toLowerCase() : b; }).join(' / '));
      }
      if (a.behavior) {
        if (sp.a.indexOf(a.behavior) >= 0) f(1, true, BEHAVIOR[a.behavior].label);
        else f(0.25, false, 'Not usually ' + BEHAVIOR[a.behavior].label.toLowerCase());
      }
      if (ctx && ctx.nearby && ctx.nearbyCount) {
        if (ctx.nearby[sp.id]) f(2.5, true, 'Reported nearby recently');
        else w *= 0.6;
      }
      return { w: w, hard: hard, reasons: reasons };
    }
    // → { ranked: [{ sp, p, w, hard, reasons }], candidates, total }
    function identify(D, answers, ctx) {
      var a = normAnswers(answers), sum = 0, rows = [], candidates = 0;
      D.list.forEach(function (sp) {
        var r = scoreOne(sp, a, ctx || {});
        r.sp = sp;
        sum += r.w;
        if (!r.hard) candidates++;
        rows.push(r);
      });
      rows.forEach(function (r) { r.p = sum > 0 ? r.w / sum : 0; });
      rows.sort(function (x, y) { return y.w - x.w || x.sp.i - y.sp.i; });
      return { ranked: rows, candidates: candidates, total: rows.length, answered: answeredCount(a) };
    }
    // Key differences between a species and a lookalike, from the traits.
    function diffTraits(a, b) {
      var out = [];
      if (Math.abs(a.L - b.L) >= Math.max(3, a.L * 0.15)) out.push(b.n + ' is ' + (b.L > a.L ? 'larger' : 'smaller') + ' (' + b.L + ' vs ' + a.L + ' cm)');
      var mOnly = a.m.filter(function (m) { return b.m.indexOf(m) < 0; });
      var mOther = b.m.filter(function (m) { return a.m.indexOf(m) < 0; });
      if (mOnly.length) out.push(a.n + ' has ' + mOnly.map(function (m) { return MARK[m].phrase; }).join(', '));
      if (mOther.length) out.push(b.n + ' has ' + mOther.map(function (m) { return MARK[m].phrase; }).join(', '));
      var cOther = b.c.filter(function (c) { return a.c.indexOf(c) < 0; });
      if (cOther.length) out.push(b.n + ' shows ' + cOther.map(function (c) { return COLOR[c].label.toLowerCase(); }).join(', '));
      if (a.b.join() !== b.b.join()) out.push('Bill: ' + b.b.map(function (x) { return BILL[x] ? BILL[x].label.toLowerCase() : x; }).join(' / ') + ' vs ' + a.b.map(function (x) { return BILL[x] ? BILL[x].label.toLowerCase() : x; }).join(' / '));
      var rOnly = b.regions.filter(function (r) { return a.regions.indexOf(r) < 0 && REGION[r]; });
      if (rOnly.length && rOnly.length <= 4) out.push(b.n + ' also in ' + rOnly.map(function (r) { return REGION[r].label; }).join(', '));
      return out;
    }

    // ---- sightings log -----------------------------------------------------------------------
    var DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
    function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
    function emptyLog() { return { v: 1, s: [], t: [], at: null }; }
    function clip(s, n) { return s == null ? '' : String(s).slice(0, n); }
    function normSighting(o) {
      if (!isObj(o) || typeof o.sp !== 'string' || !o.sp || !DATE_RE.test(o.d || '')) return null;
      var s = { id: clip(o.id, 32) || uid(), sp: clip(o.sp, 80), d: o.d, n: Math.max(1, Math.min(99999, Math.round(+o.n) || 1)), u: +o.u || 0 };
      if (o.pl) s.pl = clip(o.pl, 120);
      if (o.no) s.no = clip(o.no, 500);
      if (isFinite(+o.lat) && isFinite(+o.lon) && o.lat !== null && o.lat !== '' && Math.abs(+o.lat) <= 90 && Math.abs(+o.lon) <= 180) { s.lat = Math.round(+o.lat * 1e4) / 1e4; s.lon = Math.round(+o.lon * 1e4) / 1e4; }
      if (o.tr) s.tr = clip(o.tr, 32);
      if (o.x) s.x = 1;
      return s;
    }
    function normTrip(o) {
      if (!isObj(o) || !o.id) return null;
      var t = { id: clip(o.id, 32), nm: clip(o.nm, 80) || 'Trip', u: +o.u || 0 };
      if (DATE_RE.test(o.d1 || '')) t.d1 = o.d1;
      if (DATE_RE.test(o.d2 || '')) t.d2 = o.d2;
      if (o.no) t.no = clip(o.no, 300);
      if (o.x) t.x = 1;
      return t;
    }
    function normalize(data) {
      var L = emptyLog();
      if (!isObj(data)) return L;
      var seen = {};
      (Array.isArray(data.s) ? data.s : []).forEach(function (o) { var s = normSighting(o); if (s && !seen[s.id]) { seen[s.id] = 1; L.s.push(s); } });
      seen = {};
      (Array.isArray(data.t) ? data.t : []).forEach(function (o) { var t = normTrip(o); if (t && !seen[t.id]) { seen[t.id] = 1; L.t.push(t); } });
      L.at = typeof data.at === 'string' ? data.at : null;
      return L;
    }
    function mergeList(a, b) {
      var map = {}, order = [];
      a.concat(b).forEach(function (x) {
        if (!map[x.id]) { map[x.id] = x; order.push(x.id); }
        else if ((x.u || 0) > (map[x.id].u || 0)) map[x.id] = x;
      });
      return order.map(function (id) { return map[id]; });
    }
    // Union by id, newest `u` wins (tombstones included).
    function merge(a, b) {
      a = normalize(a); b = normalize(b);
      return { v: 1, s: mergeList(a.s, b.s), t: mergeList(a.t, b.t), at: b.at || a.at };
    }
    function same(a, b) { return JSON.stringify(serialize(a)) === JSON.stringify(serialize(b)); }
    // Sorted, with tombstones older than 120 days dropped.
    function serialize(L, now) {
      var cut = (now || Date.now()) - 120 * 864e5;
      function keep(x) { return !x.x || (x.u || 0) > cut; }
      var s = L.s.filter(keep).slice().sort(function (x, y) { return x.d < y.d ? -1 : x.d > y.d ? 1 : x.id < y.id ? -1 : 1; });
      var t = L.t.filter(keep).slice().sort(function (x, y) { return x.id < y.id ? -1 : 1; });
      return { v: 1, s: s, t: t, at: L.at || null };
    }
    function live(arr) { return arr.filter(function (x) { return !x.x; }); }
    function addSighting(L, o, now) {
      var s = normSighting(Object.assign({}, o, { u: now || Date.now() }));
      if (!s) return null;
      L.s = L.s.filter(function (x) { return x.id !== s.id; });
      L.s.push(s);
      return s;
    }
    function removeSighting(L, id, now) {
      L.s.forEach(function (x) { if (x.id === id) { x.x = 1; x.u = now || Date.now(); } });
    }
    function addTrip(L, o, now) {
      var t = normTrip(Object.assign({ id: uid() }, o, { u: now || Date.now() }));
      if (!t) return null;
      L.t = L.t.filter(function (x) { return x.id !== t.id; });
      L.t.push(t);
      return t;
    }
    function removeTrip(L, id, now) {
      var u = now || Date.now();
      L.t.forEach(function (x) { if (x.id === id) { x.x = 1; x.u = u; } });
      L.s.forEach(function (s) { if (s.tr === id && !s.x) { delete s.tr; s.u = u; } });
      if (L.at === id) L.at = null;
    }

    // filter: { year, trip, region, D } → list of species entries
    //   [{ id, sp, first, last, count (birds), n (sightings), firstPlace, life (first ever in log) }]
    function speciesList(L, D, filter) {
      filter = filter || {};
      var all = live(L.s).filter(function (s) { return D.byId[s.sp]; }).sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : (a.u || 0) - (b.u || 0); });
      var lifeFirst = {};
      all.forEach(function (s) { if (!lifeFirst[s.sp]) lifeFirst[s.sp] = s.id; });
      var map = {}, out = [];
      all.forEach(function (s) {
        if (filter.year && s.d.slice(0, 4) !== String(filter.year)) return;
        if (filter.trip && s.tr !== filter.trip) return;
        if (filter.region && !inRegion(D.byId[s.sp], filter.region)) return;
        var e = map[s.sp];
        if (!e) { e = map[s.sp] = { id: s.sp, sp: D.byId[s.sp], first: s.d, last: s.d, count: 0, n: 0, firstPlace: s.pl || '', life: lifeFirst[s.sp] === s.id, firstId: s.id }; out.push(e); }
        e.last = s.d; e.count += s.n; e.n++;
      });
      return out;
    }
    function lifeFirstIds(L, D) {
      var ids = {};
      speciesList(L, D).forEach(function (e) { ids[e.firstId] = 1; });
      return ids;
    }
    function seenMap(L, D) { var m = {}; speciesList(L, D).forEach(function (e) { m[e.id] = e.last; }); return m; }
    function years(L) {
      var y = {};
      live(L.s).forEach(function (s) { y[s.d.slice(0, 4)] = 1; });
      return Object.keys(y).sort().reverse();
    }
    function stats(L, D, opts) {
      opts = opts || {};
      var life = speciesList(L, D, { region: opts.region });
      var year = opts.year || String(new Date().getFullYear());
      var yl = speciesList(L, D, { year: year, region: opts.region });
      var sights = live(L.s).filter(function (s) { return D.byId[s.sp] && (!opts.region || inRegion(D.byId[s.sp], opts.region)); });
      var fam = {}, months = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], mset = [{}, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}];
      life.forEach(function (e) { fam[e.sp.g] = (fam[e.sp.g] || 0) + 1; });
      sights.forEach(function (s) { var m = +s.d.slice(5, 7) - 1; if (!mset[m][s.sp]) { mset[m][s.sp] = 1; months[m]++; } });
      var byFamily = Object.keys(fam).map(function (g) { return { g: g, label: GROUP[g] ? GROUP[g].label : g, n: fam[g], of: D.list.filter(function (sp) { return sp.g === g && inRegion(sp, opts.region); }).length }; })
        .sort(function (a, b) { return b.n - a.n || (GROUP[a.g] ? GROUP[a.g].ord : 99) - (GROUP[b.g] ? GROUP[b.g].ord : 99); });
      var rarest = life.slice().sort(function (a, b) { return b.sp.q - a.sp.q || (b.sp.k > a.sp.k ? 1 : -1) || (a.first < b.first ? 1 : -1); }).slice(0, 8);
      var recent = life.slice().sort(function (a, b) { return a.first < b.first ? 1 : a.first > b.first ? -1 : 0; }).slice(0, 10);
      var trips = live(L.t).map(function (t) { return { t: t, n: speciesList(L, D, { trip: t.id }).length }; });
      var birds = sights.reduce(function (a, s) { return a + s.n; }, 0);
      var universe = opts.region ? D.list.filter(function (sp) { return inRegion(sp, opts.region); }).length : D.list.length;
      return { life: life.length, year: yl.length, yearLabel: year, sightings: sights.length, birds: birds, trips: trips, byFamily: byFamily, months: months, rarest: rarest, recent: recent, universe: universe };
    }
    function tripStats(L, D, id) {
      var list = speciesList(L, D, { trip: id });
      var sights = live(L.s).filter(function (s) { return s.tr === id && D.byId[s.sp]; });
      var days = {};
      sights.forEach(function (s) { days[s.d] = 1; });
      return { species: list.length, lifers: list.filter(function (e) { return e.life; }).length, sightings: sights.length, birds: sights.reduce(function (a, s) { return a + s.n; }, 0), days: Object.keys(days).length, list: list };
    }

    // ---- CSV ---------------------------------------------------------------------------------------
    var CSV_COLS = ['date', 'common_name', 'scientific_name', 'count', 'place', 'latitude', 'longitude', 'trip', 'notes'];
    function csvCell(v) {
      v = v == null ? '' : String(v);
      if (/^[=+\-@]/.test(v)) v = "'" + v;  // no formula injection in spreadsheets
      return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    }
    function toCSV(L, D) {
      var trips = {};
      L.t.forEach(function (t) { trips[t.id] = t.nm; });
      var rows = [CSV_COLS.join(',')];
      serialize(L).s.filter(function (s) { return !s.x; }).forEach(function (s) {
        var sp = D.byId[s.sp];
        rows.push([s.d, sp ? sp.n : s.sp, sp ? sp.s : '', s.n, s.pl || '', s.lat == null ? '' : s.lat, s.lon == null ? '' : s.lon, s.tr ? trips[s.tr] || '' : '', s.no || ''].map(csvCell).join(','));
      });
      return rows.join('\r\n') + '\r\n';
    }
    function parseCSV(text) {
      var rows = [], row = [], cell = '', q = false, i = 0, c;
      text = String(text || '').replace(/^﻿/, '');
      for (; i < text.length; i++) {
        c = text[i];
        if (q) {
          if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
          else cell += c;
        } else if (c === '"') q = true;
        else if (c === ',') { row.push(cell); cell = ''; }
        else if (c === '\n' || c === '\r') {
          if (c === '\r' && text[i + 1] === '\n') i++;
          row.push(cell); cell = '';
          if (row.length > 1 || row[0] !== '') rows.push(row);
          row = [];
        } else cell += c;
      }
      if (cell !== '' || row.length) { row.push(cell); if (row.length > 1 || row[0] !== '') rows.push(row); }
      return rows;
    }
    // CSV (ours, or eBird's "My eBird Data" export) → { sightings, trips (by name), skipped }
    function fromCSV(text, D) {
      var rows = parseCSV(text);
      if (!rows.length) return { sightings: [], trips: [], skipped: 0 };
      var h = rows[0].map(function (x) { return norm(x).replace(/ /g, '_'); });
      function col() { for (var i = 0; i < arguments.length; i++) { var k = h.indexOf(arguments[i]); if (k >= 0) return k; } return -1; }
      var cD = col('date'), cN = col('common_name'), cS = col('scientific_name'), cC = col('count'), cP = col('place', 'location'),
        cLa = col('latitude'), cLo = col('longitude'), cT = col('trip'), cNo = col('notes', 'observation_details', 'checklist_comments');
      var out = [], tripNames = {}, skipped = 0;
      rows.slice(1).forEach(function (r) {
        var sp = match(D, cS >= 0 ? r[cS] : '', cN >= 0 ? r[cN] : '');
        var d = cD >= 0 ? String(r[cD] || '').trim() : '';
        var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(d) || null;
        if (!m) { var us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(d); if (us) m = [0, us[3], us[1], us[2]]; }
        if (!sp || !m) { skipped++; return; }
        var date = m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
        var s = normSighting({
          id: uid(), sp: sp.id, d: date, n: cC >= 0 && /^\d+$/.test(r[cC]) ? +r[cC] : 1,
          pl: cP >= 0 ? r[cP] : '', no: cNo >= 0 ? String(r[cNo] || '').replace(/^'/, '') : '',
          lat: cLa >= 0 && r[cLa] !== '' ? +r[cLa] : null, lon: cLo >= 0 && r[cLo] !== '' ? +r[cLo] : null
        });
        if (!s) { skipped++; return; }
        if (cT >= 0 && r[cT]) { s._trip = String(r[cT]).slice(0, 80); tripNames[s._trip] = 1; }
        out.push(s);
      });
      return { sightings: out, trips: Object.keys(tripNames), skipped: skipped };
    }
    // Import a parsed CSV/JSON into the log, skipping exact duplicates (species + date + place + count).
    function importInto(L, incoming, now) {
      var key = function (s) { return [s.sp, s.d, s.pl || '', s.n].join('|'); };
      var have = {};
      live(L.s).forEach(function (s) { have[key(s)] = 1; });
      var tripByName = {};
      live(L.t).forEach(function (t) { tripByName[t.nm] = t.id; });
      var added = 0, dup = 0;
      (incoming.trips || []).forEach(function (nm) { if (!tripByName[nm]) tripByName[nm] = addTrip(L, { nm: nm }, now).id; });
      incoming.sightings.forEach(function (s) {
        if (have[key(s)]) { dup++; return; }
        have[key(s)] = 1;
        var o = Object.assign({}, s);
        if (o._trip) { o.tr = tripByName[o._trip]; delete o._trip; }
        if (addSighting(L, o, now)) added++;
      });
      return { added: added, dup: dup };
    }

    // ---- nearby (eBird / iNaturalist) ------------------------------------------------------------
    function ebirdURL(kind, p) {
      var base = 'https://api.ebird.org/v2/';
      var lat = (+p.lat).toFixed(2), lng = (+p.lon).toFixed(2);
      var dist = Math.max(1, Math.min(50, Math.round(p.radius || 25)));
      var back = Math.max(1, Math.min(30, Math.round(p.days || 7)));
      if (kind === 'recent') return base + 'data/obs/geo/recent?lat=' + lat + '&lng=' + lng + '&dist=' + dist + '&back=' + back;
      if (kind === 'notable') return base + 'data/obs/geo/recent/notable?lat=' + lat + '&lng=' + lng + '&dist=' + dist + '&back=' + back + '&detail=simple';
      if (kind === 'hotspots') return base + 'ref/hotspot/geo?lat=' + lat + '&lng=' + lng + '&dist=' + dist + '&back=' + back + '&fmt=json';
      return '';
    }
    function isoDay(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
    function inatURL(kind, p, now) {
      var base = 'https://api.inaturalist.org/v1/';
      var d1 = isoDay(new Date((now || Date.now()) - Math.max(1, Math.min(30, p.days || 7)) * 864e5));
      var q = 'taxon_id=3&lat=' + (+p.lat).toFixed(3) + '&lng=' + (+p.lon).toFixed(3) + '&radius=' + Math.max(1, Math.min(50, Math.round(p.radius || 25))) + '&d1=' + d1 + '&verifiable=true';
      if (kind === 'counts') return base + 'observations/species_counts?' + q + '&per_page=200';
      return base + 'observations?' + q + '&order_by=observed_on&order=desc&per_page=200';
    }
    // eBird obs → items [{ id?, name, sci, count, date, loc, lat, lng, notable }]
    function parseEbird(arr, D, notable) {
      if (!Array.isArray(arr)) return [];
      var seen = {}, out = [];
      arr.forEach(function (o) {
        if (!o || !o.sciName) return;
        if (/ sp\.|\/| x |\(|Domestic/.test(o.sciName + ' ' + (o.comName || ''))) return; // spuhs, slashes, hybrids, domestics
        var k = o.speciesCode || o.sciName;
        var sp = match(D, o.sciName, o.comName);
        var item = {
          id: sp ? sp.id : null, name: sp ? sp.n : String(o.comName || o.sciName), sci: String(o.sciName),
          count: typeof o.howMany === 'number' ? o.howMany : null, date: String(o.obsDt || '').slice(0, 16),
          loc: String(o.locName || ''), lat: +o.lat, lng: +o.lng, notable: !!notable, reviewed: !!o.obsReviewed
        };
        if (seen[k]) { // notable lists repeat one species per report — keep the newest, total the reports
          var e = seen[k]; e.reports = (e.reports || 1) + 1;
          if (item.date > e.date) { e.date = item.date; e.loc = item.loc; }
          return;
        }
        seen[k] = item; out.push(item);
      });
      return out;
    }
    function parseInatCounts(json, D) {
      var res = json && Array.isArray(json.results) ? json.results : [];
      return res.map(function (r) {
        var t = r && r.taxon;
        if (!t || t.rank !== 'species') return null;
        var sp = match(D, t.name, t.preferred_common_name);
        return { id: sp ? sp.id : null, name: sp ? sp.n : String(t.preferred_common_name || t.name), sci: String(t.name), count: null, obs: +r.count || 0, date: '', loc: '', notable: false, photo: t.default_photo && t.default_photo.square_url || '' };
      }).filter(Boolean);
    }
    // Latest observation per species (date + place) from the observations endpoint.
    function parseInatObs(json, D) {
      var res = json && Array.isArray(json.results) ? json.results : [], by = {};
      res.forEach(function (o) {
        var t = o && o.taxon;
        if (!t || !t.name) return;
        var key = norm(t.rank === 'species' ? t.name : t.name.split(' ').slice(0, 2).join(' '));
        if (by[key]) return; // newest first
        var ll = String(o.location || '').split(',');
        by[key] = { date: String(o.time_observed_at || o.observed_on || '').replace('T', ' ').slice(0, 16), loc: String(o.place_guess || ''), lat: +ll[0], lng: +ll[1], url: o.uri || '' };
      });
      return by;
    }
    function combineInat(counts, obs, D, region) {
      counts.forEach(function (it) {
        var o = obs[norm(it.sci)];
        if (o) { it.date = o.date; it.loc = o.loc; it.lat = o.lat; it.lng = o.lng; it.url = o.url; }
        var sp = it.id && D.byId[it.id];
        // "notable" without eBird: scarce in the catalog, or out of range for the region
        if (sp && (sp.q >= 4 || (region && !own(sp.r, region)) || (region && sp.r[region] === 'v'))) it.notable = true;
      });
      return counts;
    }
    // Both sources on: one row per species, eBird fields first, iNaturalist adds observation counts/photos.
    function mergeSources(eb, inat) {
      var by = {}, out = [];
      (eb || []).forEach(function (it) { var k = norm(it.sci); by[k] = it; it.srcs = ['ebird']; out.push(it); });
      (inat || []).forEach(function (it) {
        var k = norm(it.sci), e = by[k];
        if (!e) { it.srcs = ['inat']; by[k] = it; out.push(it); return; }
        e.srcs.push('inat');
        if (it.obs) e.obs = it.obs;
        if (it.photo && !e.photo) e.photo = it.photo;
        if (it.date && (!e.date || it.date > e.date)) { e.date = it.date; if (it.loc) e.loc = it.loc; }
      });
      return out;
    }
    // Which Nearby sources to use: eBird only with a key; never both off (iNaturalist takes over).
    function nearbySources(hasKey, wantE, wantI) {
      var e = !!hasKey && wantE !== false, i = wantI === true || !e;
      return { ebird: e, inat: i };
    }
    function validEbirdKey(k) { return /^[A-Za-z0-9][A-Za-z0-9-]{4,62}[A-Za-z0-9]$/.test(String(k || '').trim()); }
    function parseHotspots(arr) {
      if (!Array.isArray(arr)) return [];
      return arr.map(function (h) {
        if (!h || !h.locName) return null;
        return { id: String(h.locId || ''), name: String(h.locName), lat: +h.lat, lng: +h.lng, all: +h.numSpeciesAllTime || 0, latest: String(h.latestObsDt || '').slice(0, 10) };
      }).filter(Boolean).sort(function (a, b) { return b.all - a.all; });
    }
    function distKm(a1, o1, a2, o2) {
      var R = 6371, toR = Math.PI / 180;
      var dA = (a2 - a1) * toR, dO = (o2 - o1) * toR;
      var x = Math.sin(dA / 2) * Math.sin(dA / 2) + Math.cos(a1 * toR) * Math.cos(a2 * toR) * Math.sin(dO / 2) * Math.sin(dO / 2);
      return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
    }
    // Ids reported in a cached nearby result (for the wizard), if fresh (≤ 14 days) and close (≤ 80 km).
    function nearbyIds(cache, lat, lon, now) {
      if (!cache || !Array.isArray(cache.items) || !cache.at) return null;
      if ((now || Date.now()) - cache.at > 14 * 864e5) return null;
      if (isFinite(lat) && isFinite(lon) && isFinite(cache.lat) && distKm(lat, lon, cache.lat, cache.lon) > 80) return null;
      var m = {}, n = 0;
      cache.items.forEach(function (it) { if (it.id && !m[it.id]) { m[it.id] = 1; n++; } });
      return n ? { ids: m, n: n } : null;
    }

    function dayStr(d) { return isoDay(d || new Date()); }

    return {
      GROUPS: GROUPS, GROUP: GROUP, COLORS: COLORS, COLOR: COLOR, MARKS: MARKS, MARK: MARK, BILLS: BILLS, BILL: BILL,
      HABITATS: HABITATS, HABITAT: HABITAT, BEHAVIORS: BEHAVIORS, BEHAVIOR: BEHAVIOR, REGIONS: REGIONS, REGION: REGION,
      SIZES: SIZES, IUCN: IUCN, RARITY: RARITY, SEASON_LABEL: SEASON_LABEL, MONTHS: MONTHS, STEPS: STEPS, HARD: HARD,
      norm: norm, slug: slug, alphaCode: alphaCode, sizeClass: sizeClass, build: build, match: match,
      editDist: editDist, search: search, regionsAt: regionsAt, seasonFactor: seasonFactor, presence: presence, inRegion: inRegion,
      filterCatalog: filterCatalog, sortSpecies: sortSpecies,
      emptyAnswers: emptyAnswers, normAnswers: normAnswers, answeredCount: answeredCount, scoreOne: scoreOne, identify: identify, diffTraits: diffTraits,
      uid: uid, emptyLog: emptyLog, normSighting: normSighting, normTrip: normTrip, normalize: normalize, merge: merge, same: same, serialize: serialize,
      live: live, addSighting: addSighting, removeSighting: removeSighting, addTrip: addTrip, removeTrip: removeTrip,
      speciesList: speciesList, lifeFirstIds: lifeFirstIds, seenMap: seenMap, years: years, stats: stats, tripStats: tripStats,
      toCSV: toCSV, parseCSV: parseCSV, fromCSV: fromCSV, importInto: importInto,
      ebirdURL: ebirdURL, inatURL: inatURL, parseEbird: parseEbird, parseInatCounts: parseInatCounts, parseInatObs: parseInatObs,
      combineInat: combineInat, mergeSources: mergeSources, nearbySources: nearbySources, validEbirdKey: validEbirdKey, parseHotspots: parseHotspots, distKm: distKm, nearbyIds: nearbyIds, dayStr: dayStr
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =========================================================================
  // Panel UI
  // =========================================================================
  var Cade = window.Cade;
  Cade.loadCSS('birding.css');
  Cade.loadCSS('../weather/geo.css');
  var DATA_URL = Cade.asset('birding-data.js'); // resolve now, while the loader context is ours
  var GEO_URL = Cade.asset('../weather/geo.js');
  var IMG_BASE = Cade.asset('img/');

  var PANEL_ID = 'birding-panel';
  var TITLE = '🐦 Birding';
  var PREFS_KEY = 'cade-birding-prefs';
  var SHADOW_KEY = 'cade-birding-shadow';
  var KEY_KEY = 'cade-birding-ebird-key';
  var NEARBY_KEY = 'cade-birding-nearby';
  var WIKI_KEY = 'cade-birding-wiki';
  var PAGE = 80;
  var TABS = [['catalog', 'Catalog'], ['id', 'Identify'], ['lists', 'Lists'], ['nearby', 'Nearby'], ['stats', 'Stats']];

  var D = null, dataLoading = null, blob = null, LOG = null, P = null;
  var prefs = {
    tab: 'catalog', region: '', sort: 'tax', group: '', colors: [], size: 0, hab: '', seen: 'all', season: false,
    lmode: 'life', lyear: '', lsort: 'tax', radius: 25, days: 7, srcE: true, srcI: false, loc: null, ans: null, step: 0
  };

  // ---- small utils ---------------------------------------------------------------------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 1800); } catch (e) {} }
  function haptic(ms) { try { if (Cade.haptic) Cade.haptic(ms); } catch (e) {} }
  function coarse() { return !!(window.matchMedia && matchMedia('(pointer: coarse)').matches); }
  function isMin() { return !!(P && Cade.isMinimized && Cade.isMinimized(P.el)); }
  function readJSON(k, d) { try { var v = JSON.parse(Cade.store.get(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function writeJSON(k, v) { try { Cade.store.set(k, JSON.stringify(v)); } catch (e) {} }
  function today() { return Model.dayStr(new Date()); }
  function offline() { return (Cade.net && Cade.net.online === false) || navigator.onLine === false; }
  function regionLabel(r) { return r && Model.REGION[r] ? Model.REGION[r].label : 'All regions'; }
  function fmtDate(d) {
    if (!d) return '';
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d);
    if (!m) return d;
    return Model.MONTHS[+m[2] - 1] + ' ' + (+m[3]) + ', ' + m[1];
  }
  function ago(ts) {
    var s = Math.max(0, (Date.now() - ts) / 1000);
    if (s < 90) return 'just now';
    if (s < 5400) return Math.round(s / 60) + ' min ago';
    if (s < 129600) return Math.round(s / 3600) + ' h ago';
    return Math.round(s / 86400) + ' days ago';
  }
  function swatches(sp, n) {
    return '<span class="bd-sws" aria-hidden="true">' + sp.c.slice(0, n || 4).map(function (c) {
      return '<i style="background:' + Model.COLOR[c].hex + '"></i>';
    }).join('') + '</span>';
  }
  // Studio picture over the color swatches; the swatches show through if the image fails.
  function thumb(sp, cls) {
    return '<span class="bd-thumb' + (cls ? ' ' + cls : '') + '" aria-hidden="true">' +
      '<img alt="" loading="lazy" decoding="async" draggable="false" src="' + IMG_BASE + sp.id + '-m.webp">' + swatches(sp) + '</span>';
  }
  function pips(q) { var s = ''; for (var i = 1; i <= 5; i++) s += '<i' + (i <= q ? ' class="on"' : '') + '></i>'; return '<span class="bd-pips" title="' + Model.RARITY[q] + '">' + s + '</span>'; }
  function iucnBadge(k) { return '<span class="bd-iucn bd-iucn-' + k + '" title="' + esc(Model.IUCN[k] || k) + '">' + k + '</span>'; }

  function loadPrefs() {
    var p = readJSON(PREFS_KEY, null);
    if (!p || typeof p !== 'object') return;
    if (TABS.some(function (t) { return t[0] === p.tab; })) prefs.tab = p.tab;
    if (p.region === '' || Model.REGION[p.region]) prefs.region = p.region;
    ['sort', 'lsort'].forEach(function (k) { if (typeof p[k] === 'string') prefs[k] = p[k]; });
    if (Model.GROUP[p.group]) prefs.group = p.group;
    if (Array.isArray(p.colors)) prefs.colors = p.colors.filter(function (c) { return Model.COLOR[c]; });
    if (p.size >= 0 && p.size <= 6) prefs.size = p.size | 0;
    if (Model.HABITAT[p.hab]) prefs.hab = p.hab;
    if (/^[mfw]$/.test(p.sex)) prefs.sex = p.sex;
    if (['all', 'seen', 'unseen'].indexOf(p.seen) >= 0) prefs.seen = p.seen;
    prefs.season = !!p.season;
    if (['life', 'year', 'trips', 'log'].indexOf(p.lmode) >= 0) prefs.lmode = p.lmode;
    if (/^\d{4}$/.test(p.lyear || '')) prefs.lyear = p.lyear;
    if ([5, 10, 25, 50].indexOf(p.radius) >= 0) prefs.radius = p.radius;
    if ([1, 3, 7, 14, 30].indexOf(p.days) >= 0) prefs.days = p.days;
    if (typeof p.srcE === 'boolean') prefs.srcE = p.srcE;
    if (typeof p.srcI === 'boolean') prefs.srcI = p.srcI;
    if (p.loc && isFinite(p.loc.lat) && isFinite(p.loc.lon)) prefs.loc = { lat: +p.loc.lat, lon: +p.loc.lon, name: String(p.loc.name || '').slice(0, 80), src: p.loc.src === 'gps' ? 'gps' : 'search' };
    if (p.ans) prefs.ans = Model.normAnswers(p.ans);
    if (p.step >= 0 && p.step <= Model.STEPS.length) prefs.step = p.step | 0;
  }
  var prefsT = 0;
  function savePrefs() { clearTimeout(prefsT); prefsT = setTimeout(function () { writeJSON(PREFS_KEY, prefs); }, 250); }

  // ---- data ---------------------------------------------------------------------------------
  function loadScript(url, check) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = url;
      s.onload = function () { if (check()) resolve(); else reject(new Error('load')); };
      s.onerror = function () { reject(new Error('load failed')); };
      document.head.appendChild(s);
    });
  }
  function loadData() {
    if (D) return Promise.resolve();
    if (window.__cadeBirdingData) { D = Model.build(window.__cadeBirdingData); return Promise.resolve(); }
    if (dataLoading) return dataLoading;
    dataLoading = loadScript(DATA_URL, function () { return !!window.__cadeBirdingData; }).then(function () {
      D = Model.build(window.__cadeBirdingData);
    }, function (e) { dataLoading = null; throw e; });
    return dataLoading;
  }
  var geoLoading = null;
  function loadGeo() {
    if (window.__cadeGeo) return Promise.resolve(window.__cadeGeo);
    if (!geoLoading) geoLoading = loadScript(GEO_URL, function () { return !!window.__cadeGeo; }).then(function () { return window.__cadeGeo; }, function (e) { geoLoading = null; throw e; });
    return geoLoading;
  }

  // ---- sightings: synced blob + local shadow --------------------------------------------------
  function loadLog() {
    if (LOG) return;
    try { if (Cade.syncedBlob) blob = Cade.syncedBlob('birding', { onChange: onRemote }); } catch (e) { blob = null; }
    var cur = Model.normalize(blob ? blob.get() : null);
    var shadow = readJSON(SHADOW_KEY, null);
    LOG = shadow ? Model.merge(Model.normalize(shadow), cur) : cur;
    if (shadow && !Model.same(LOG, cur)) persistNow();
  }
  var persistT = 0;
  function persist() { clearTimeout(persistT); persistT = setTimeout(persistNow, 700); seenCache = null; }
  function persistNow() {
    clearTimeout(persistT); persistT = 0;
    if (!LOG) return;
    var ser = Model.serialize(LOG);
    try { if (blob) blob.set(ser); } catch (e) {}
    writeJSON(SHADOW_KEY, ser);
  }
  function flush() { if (persistT) persistNow(); }
  function onRemote(data) {
    var remote = Model.normalize(data);
    LOG = Model.merge(LOG || Model.emptyLog(), remote);
    seenCache = null;
    if (!Model.same(LOG, remote)) persist(); else writeJSON(SHADOW_KEY, Model.serialize(LOG));
    if (P && !P.sheetOpen && (P.tab === 'lists' || P.tab === 'stats' || P.tab === 'catalog')) renderTab();
  }
  window.addEventListener('pagehide', flush);
  var seenCache = null;
  function seen() { if (!seenCache) seenCache = Model.seenMap(LOG, D); return seenCache; }
  function tripById(id) { for (var i = 0; i < LOG.t.length; i++) if (LOG.t[i].id === id && !LOG.t[i].x) return LOG.t[i]; return null; }

  // =========================================================================
  // Shell
  // =========================================================================
  function shellHtml() {
    var tabs = TABS.map(function (t) { return '<button type="button" class="bd-tab" role="tab" data-tab="' + t[0] + '">' + t[1] + '</button>'; }).join('');
    var regs = '<option value="">All regions</option>' + Model.REGIONS.map(function (r) { return '<option value="' + r.id + '">' + esc(r.label) + '</option>'; }).join('');
    return '<div class="bd-root" tabindex="-1">' +
      '<div class="bd-top"><div class="bd-tabs" role="tablist">' + tabs + '</div></div>' +
      '<div class="bd-rbar"><span class="bd-pin" aria-hidden="true">⌖</span>' +
      '<select class="bd-select bd-region" data-ch="region" aria-label="Region">' + regs + '</select>' +
      '<button type="button" class="bd-ib" data-act="gps" title="Set region from my location" aria-label="Set region from my location">◎</button>' +
      '<span class="bd-rnote"></span></div>' +
      '<div class="bd-view" data-v="catalog"></div><div class="bd-view" data-v="id" hidden></div>' +
      '<div class="bd-view" data-v="lists" hidden></div><div class="bd-view" data-v="nearby" hidden></div>' +
      '<div class="bd-view" data-v="stats" hidden></div>' +
      '<div class="bd-scrim" hidden></div><div class="bd-sheet" role="dialog" aria-modal="true" hidden></div>' +
      '</div>';
  }
  function setTab(t) {
    if (!P) return;
    P.tab = prefs.tab = t; savePrefs();
    [].forEach.call(P.root.querySelectorAll('.bd-tab'), function (b) { var on = b.getAttribute('data-tab') === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    [].forEach.call(P.root.querySelectorAll('.bd-view'), function (v) { v.hidden = v.getAttribute('data-v') !== t; });
    renderTab();
  }
  function view(t) { return P.root.querySelector('.bd-view[data-v="' + t + '"]'); }
  function renderTab() {
    if (!P) return;
    if (P.tab === 'catalog') renderCatalog();
    else if (P.tab === 'id') renderWizard();
    else if (P.tab === 'lists') renderLists();
    else if (P.tab === 'nearby') renderNearby();
    else renderStats();
  }
  function renderRegionBar() {
    var sel = P.root.querySelector('.bd-region');
    sel.value = prefs.region;
    var n = prefs.region ? D.list.filter(function (sp) { return Model.inRegion(sp, prefs.region); }).length : D.list.length;
    P.root.querySelector('.bd-rnote').textContent = n + ' species' + (prefs.loc && prefs.loc.src === 'gps' && prefs.region ? ' · from GPS' : '');
  }
  function setRegion(r) {
    prefs.region = r || ''; savePrefs();
    P.limit = PAGE;
    renderRegionBar();
    if (!P.sheetOpen) renderTab();
  }

  // ---- location ----------------------------------------------------------------------------------
  function locate() {
    return loadGeo().then(function (g) { return g.locate(); }, function () {
      return new Promise(function (resolve, reject) {
        if (!navigator.geolocation) { reject(new Error('Location isn’t available in this browser')); return; }
        navigator.geolocation.getCurrentPosition(function (pos) {
          resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude, name: 'My location', source: 'gps' });
        }, function (err) { reject(new Error(err && err.code === 1 ? 'Location permission denied' : 'Couldn’t get your location')); }, { timeout: 15000, maximumAge: 600000 });
      });
    });
  }
  function useLoc(loc) {
    prefs.loc = { lat: +loc.lat, lon: +loc.lon, name: loc.name || (loc.lat.toFixed(2) + ', ' + loc.lon.toFixed(2)), src: loc.source === 'gps' ? 'gps' : 'search' };
    var regs = Model.regionsAt(prefs.loc.lat, prefs.loc.lon);
    if (regs.length) prefs.region = regs[0];
    savePrefs();
  }
  function gpsRegion() {
    var btn = P.root.querySelector('[data-act="gps"]');
    btn.classList.add('busy'); btn.disabled = true;
    locate().then(function (loc) {
      if (!P) return;
      useLoc(loc);
      toast('Region: ' + regionLabel(prefs.region) + (loc.name ? ' (' + loc.name + ')' : ''), 'success', 2200);
      renderRegionBar();
      if (!P.sheetOpen) renderTab();
    }, function (e) { toast(e.message || 'Couldn’t get your location', 'error', 3000); }).then(function () {
      if (!P) return;
      btn.classList.remove('busy'); btn.disabled = false;
    });
  }

  // =========================================================================
  // Catalog
  // =========================================================================
  function catalogFilter() {
    return { q: P.q, region: prefs.region, group: prefs.group, colors: prefs.colors, size: prefs.size, habitat: prefs.hab, seen: prefs.seen, season: prefs.season, month: new Date().getMonth() + 1, sort: P.q ? 'match' : prefs.sort };
  }
  function filterCount() { return (prefs.group ? 1 : 0) + prefs.colors.length + (prefs.size ? 1 : 0) + (prefs.hab ? 1 : 0) + (prefs.seen !== 'all' ? 1 : 0) + (prefs.season ? 1 : 0); }
  function catalogShell() {
    var v = view('catalog');
    var groups = '<option value="">All groups</option>' + Model.GROUPS.map(function (g) { return '<option value="' + g.id + '">' + esc(g.label) + '</option>'; }).join('');
    var habs = '<option value="">Any habitat</option>' + Model.HABITATS.map(function (h) { return '<option value="' + h.id + '">' + esc(h.label) + '</option>'; }).join('');
    var sorts = [['tax', 'Taxonomic'], ['name', 'A–Z'], ['common', 'Most common'], ['rare', 'Rarest first'], ['size', 'Smallest first'], ['sizedesc', 'Largest first'], ['seen', 'Recently seen']]
      .map(function (s) { return '<option value="' + s[0] + '">' + s[1] + '</option>'; }).join('');
    v.innerHTML =
      '<div class="bd-cbar"><div class="bd-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
      '<input class="bd-q" type="search" placeholder="Search ' + D.list.length + ' birds — name, typo, Latin, NOCA" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" aria-label="Search birds"></div>' +
      '<button type="button" class="bd-btn bd-fbtn" data-act="filters" aria-expanded="false">Filters</button></div>' +
      '<div class="bd-filters" hidden>' +
      '<div class="bd-frow"><select class="bd-select" data-ch="group" aria-label="Group">' + groups + '</select>' +
      '<select class="bd-select" data-ch="hab" aria-label="Habitat">' + habs + '</select>' +
      '<select class="bd-select" data-ch="sort" aria-label="Sort">' + sorts + '</select></div>' +
      '<div class="bd-frow"><span class="bd-ml">Color</span><div class="bd-chips">' + Model.COLORS.map(function (c) {
        return '<button type="button" class="bd-chip bd-cchip" data-fcolor="' + c.id + '" aria-pressed="false"><i style="background:' + c.hex + '"></i>' + esc(c.label) + '</button>';
      }).join('') + '</div></div>' +
      '<div class="bd-frow"><span class="bd-ml">Size</span><div class="bd-chips">' + Model.SIZES.map(function (s) {
        return '<button type="button" class="bd-chip" data-fsize="' + s.id + '" aria-pressed="false" title="' + esc(s.cmp) + '">' + esc(s.label) + '</button>';
      }).join('') + '</div></div>' +
      '<div class="bd-frow"><div class="bd-seg" role="group" aria-label="Seen">' +
      '<button type="button" data-fseen="all">All</button><button type="button" data-fseen="seen">Seen</button><button type="button" data-fseen="unseen">Not seen</button></div>' +
      '<button type="button" class="bd-chip" data-act="season" aria-pressed="false" title="Needs a region">In season now</button>' +
      '<span class="bd-sp"></span><button type="button" class="bd-link" data-act="clear-filters">Clear</button></div>' +
      '</div>' +
      '<div class="bd-count" aria-live="polite"></div><div class="bd-list" role="list"></div>';
    P.qIn = v.querySelector('.bd-q');
    P.qIn.value = P.q || '';
    P.catBuilt = true;
  }
  function syncFilterUi() {
    var v = view('catalog');
    v.querySelector('[data-ch="group"]').value = prefs.group;
    v.querySelector('[data-ch="hab"]').value = prefs.hab;
    v.querySelector('[data-ch="sort"]').value = prefs.sort;
    [].forEach.call(v.querySelectorAll('[data-fcolor]'), function (b) { var on = prefs.colors.indexOf(b.getAttribute('data-fcolor')) >= 0; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    [].forEach.call(v.querySelectorAll('[data-fsize]'), function (b) { var on = +b.getAttribute('data-fsize') === prefs.size; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    [].forEach.call(v.querySelectorAll('[data-fseen]'), function (b) { b.classList.toggle('on', b.getAttribute('data-fseen') === prefs.seen); });
    var s = v.querySelector('[data-act="season"]'); s.classList.toggle('on', prefs.season); s.setAttribute('aria-pressed', prefs.season);
    var n = filterCount(), fb = v.querySelector('.bd-fbtn');
    fb.textContent = n ? 'Filters · ' + n : 'Filters';
    fb.classList.toggle('on', n > 0);
  }
  function renderCatalog() {
    if (!P.catBuilt) catalogShell();
    syncFilterUi();
    var v = view('catalog');
    var res = Model.filterCatalog(D, catalogFilter(), seen());
    P.catRes = res;
    var sm = seen();
    var cnt = res.length + ' of ' + D.list.length + ' species' + (prefs.region ? ' · ' + regionLabel(prefs.region) : '');
    if (prefs.season && !prefs.region) cnt += ' · pick a region for “in season”';
    v.querySelector('.bd-count').textContent = cnt;
    var lim = P.limit || PAGE;
    var h = res.slice(0, lim).map(function (sp) { return rowHtml(sp, sm[sp.id]); }).join('');
    if (!res.length) h = '<div class="bd-empty">No birds match. ' + (P.q ? 'Try fewer letters, or ' : '') + (filterCount() ? '<button type="button" class="bd-link" data-act="clear-filters">clear the filters</button>' : '') + '</div>';
    if (res.length > lim) h += '<button type="button" class="bd-btn bd-more" data-act="more">Show ' + Math.min(PAGE, res.length - lim) + ' more (' + (res.length - lim) + ' left)</button>';
    v.querySelector('.bd-list').innerHTML = h;
  }
  function rowHtml(sp, seenDate, extra) {
    var g = Model.GROUP[sp.g];
    return '<button type="button" class="bd-row" role="listitem" data-sp="' + sp.id + '">' + thumb(sp) +
      '<span class="bd-rt"><span class="bd-rn">' + esc(sp.n) + (seenDate ? ' <span class="bd-seen" title="Seen ' + esc(fmtDate(seenDate)) + '">✓</span>' : '') + '</span>' +
      '<span class="bd-rs"><i>' + esc(sp.s) + '</i> · ' + esc(g ? g.label : '') + '</span>' + (extra ? '<span class="bd-rx">' + extra + '</span>' : '') + '</span>' +
      '<span class="bd-rm"><span class="bd-sz">' + Model.SIZES[sp.z - 1].label + '</span>' + pips(sp.q) + '</span></button>';
  }

  // =========================================================================
  // Sheet (detail, forms)
  // =========================================================================
  function openSheet(html, push) {
    var sh = P.root.querySelector('.bd-sheet');
    if (!push) P.stack = [];
    P.stack.push(html);
    sh.innerHTML = html;
    sh.hidden = false; P.root.querySelector('.bd-scrim').hidden = false;
    sh.scrollTop = 0;
    P.sheetOpen = true;
    try { sh.focus({ preventScroll: true }); } catch (e) {}
    return sh;
  }
  function closeSheet(all) {
    if (!P || !P.sheetOpen) return;
    if (P.picker) { try { P.picker.destroy(); } catch (e) {} P.picker = null; }
    var sh = P.root.querySelector('.bd-sheet');
    if (!all && P.stack.length > 1 && P.stackFns && P.stackFns.length > 1) {
      P.stackFns.pop();
      P.stack.pop();
      var fn = P.stackFns[P.stackFns.length - 1];
      P.stack.pop();
      fn(true);
      return;
    }
    P.stack = []; P.stackFns = [];
    sh.hidden = true; sh.innerHTML = '';
    P.root.querySelector('.bd-scrim').hidden = true;
    P.sheetOpen = false;
    renderTab();
    try { P.root.focus({ preventScroll: true }); } catch (e) {}
  }
  // Show a sheet view built by fn(push) — remembered so "Back" can rebuild it.
  function sheetView(fn, push) {
    if (!push) P.stackFns = [];
    P.stackFns = P.stackFns || [];
    P.stackFns.push(fn);
    fn(push && P.sheetOpen);
  }
  function sheetHead(title, right) {
    var back = P.stackFns && P.stackFns.length > 1 ? '‹ Back' : '✕ Close';
    return '<div class="bd-sh-h"><button type="button" class="bd-link" data-act="sheet-back">' + back + '</button>' +
      '<span class="bd-sh-t">' + esc(title || '') + '</span>' + (right || '') + '</div>';
  }

  // ---- species detail ---------------------------------------------------------------------------
  function showDetail(id, push) {
    var sp = D.byId[id];
    if (!sp) return;
    sheetView(function (asPush) { renderDetail(sp, asPush); }, push);
  }
  function renderDetail(sp, push) {
    var g = Model.GROUP[sp.g];
    var mine = Model.live(LOG.s).filter(function (s) { return s.sp === sp.id; }).sort(function (a, b) { return a.d < b.d ? 1 : -1; });
    var sizeTxt = Model.SIZES[sp.z - 1].cmp + ' · ' + sp.L + ' cm (' + Math.round(sp.L / 2.54) + ' in)';
    var range = sp.regions.map(function (r) {
      var cur = r === prefs.region;
      return '<li' + (cur ? ' class="cur"' : '') + '><span>' + esc(Model.REGION[r] ? Model.REGION[r].label : r) + '</span><span class="bd-faint">' + Model.SEASON_LABEL[sp.r[r]] + '</span></li>';
    }).join('');
    var look = sp.l.map(function (lid) {
      var o = D.byId[lid];
      var diffs = Model.diffTraits(sp, o).slice(0, 3);
      return '<div class="bd-look"><button type="button" class="bd-row bd-row-s" data-sp="' + o.id + '" data-push="1">' + thumb(o) +
        '<span class="bd-rt"><span class="bd-rn">' + esc(o.n) + '</span><span class="bd-rs">' + esc(o.t) + '</span></span></button>' +
        (diffs.length ? '<ul class="bd-diff">' + diffs.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ul>' : '') + '</div>';
    }).join('');
    var mineH = mine.length ? '<ul class="bd-mine">' + mine.slice(0, 12).map(function (s) {
      var t = s.tr && tripById(s.tr);
      return '<li><button type="button" class="bd-link" data-edit="' + s.id + '">' + esc(fmtDate(s.d)) + '</button> · ' + s.n + (s.pl ? ' · ' + esc(s.pl) : '') + (t ? ' · <span class="bd-faint">' + esc(t.nm) + '</span>' : '') + '</li>';
    }).join('') + '</ul>' + (mine.length > 12 ? '<div class="bd-faint">…and ' + (mine.length - 12) + ' more in Lists › Log</div>' : '') : '<div class="bd-faint">Not on your list yet.</div>';
    var wikiTitle = encodeURIComponent(sp.n.replace(/ /g, '_'));
    var html = sheetHead('', '<button type="button" class="bd-btn primary" data-act="log" data-sp="' + sp.id + '">＋ Log sighting</button>') +
      '<div class="bd-dt">' +
      '<div class="bd-dhead"><div class="bd-pcol"><div class="bd-photo" data-photo="' + sp.id + '" aria-hidden="true">' + heroInner(sp) + '</div>' +
      '<div class="bd-seg bd-sexseg" role="group" aria-label="Picture">' + [['m', '♂ Male'], ['f', '♀ Female'], ['w', 'Photo']].map(function (x) {
        return '<button type="button" data-act="sex" data-sx="' + x[0] + '" class="' + (P.sex === x[0] ? 'on' : '') + '" aria-pressed="' + (P.sex === x[0]) + '">' + x[1] + '</button>';
      }).join('') + '</div></div>' +
      '<div class="bd-dname"><h3>' + esc(sp.n) + (mine.length ? ' <span class="bd-seen">✓</span>' : '') + '</h3><div class="bd-sci"><i>' + esc(sp.s) + '</i></div>' +
      '<div class="bd-tags"><span class="bd-tag">' + esc(g ? g.label : '') + '</span><span class="bd-tag">' + esc(Model.RARITY[sp.q]) + ' ' + pips(sp.q) + '</span>' + iucnBadge(sp.k) + '</div></div></div>' +
      '<div class="bd-credit" data-credit="' + sp.id + '"></div>' +
      sec('Identification', esc(sp.t)) +
      '<div class="bd-kv">' +
      kv('Size', esc(sizeTxt)) +
      kv('Colors', sp.c.map(function (c) { return '<span class="bd-cdot"><i style="background:' + Model.COLOR[c].hex + '"></i>' + esc(Model.COLOR[c].label) + '</span>'; }).join(' ')) +
      (sp.m.length ? kv('Marks', esc(sp.m.map(function (m) { return Model.MARK[m].label; }).join(', '))) : '') +
      kv('Bill', esc(sp.b.map(function (b) { return Model.BILL[b].label; }).join(' / '))) +
      kv('Habitat', esc(sp.h.map(function (h) { return Model.HABITAT[h].label; }).join(', '))) +
      kv('Behavior', esc(sp.a.map(function (a) { return Model.BEHAVIOR[a].label; }).join(', '))) +
      kv('Voice', esc(sp.v)) +
      kv('Notes', esc(sp.d)) +
      kv('Status', esc(Model.IUCN[sp.k] || sp.k) + ' (IUCN)') +
      '</div>' +
      sec('Range', '<ul class="bd-range">' + range + '</ul>') +
      (look ? sec('Lookalikes', look) : '') +
      sec('Your sightings' + (mine.length ? ' · ' + mine.length : ''), mineH) +
      '<div class="bd-links"><a href="https://en.wikipedia.org/wiki/' + wikiTitle + '" target="_blank" rel="noopener">Wikipedia ↗</a>' +
      '<a href="https://xeno-canto.org/explore?query=' + encodeURIComponent(sp.s) + '" target="_blank" rel="noopener">Sounds (xeno-canto) ↗</a>' +
      '<a href="https://www.inaturalist.org/taxa/search?q=' + encodeURIComponent(sp.s) + '" target="_blank" rel="noopener">iNaturalist ↗</a></div>' +
      '</div>';
    openSheet(html, push);
    if (P.sex === 'w') loadPhoto(sp);
  }
  function heroInner(sp) {
    if (P.sex === 'w') return swatches(sp, 6);
    return '<img class="bd-studio" alt="' + esc(sp.n + (P.sex === 'f' ? ' (female)' : ' (male)')) + '" decoding="async" draggable="false" src="' + IMG_BASE + sp.id + '-' + (P.sex === 'f' ? 'f' : 'm') + '.webp">' + swatches(sp, 6);
  }
  function setSex(sx, el) {
    P.sex = sx; prefs.sex = sx; savePrefs();
    var sh = P.root.querySelector('.bd-sheet'), box = sh && sh.querySelector('.bd-photo[data-photo]');
    if (!box) return;
    var sp = D.byId[box.getAttribute('data-photo')]; if (!sp) return;
    [].forEach.call(sh.querySelectorAll('[data-sx]'), function (b) { var on = b.getAttribute('data-sx') === sx; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    box.classList.remove('has'); box.innerHTML = heroInner(sp);
    var cr = sh.querySelector('[data-credit="' + sp.id + '"]'); if (cr) cr.innerHTML = '';
    if (sx === 'w') loadPhoto(sp);
  }
  function sec(title, body) { return '<section class="bd-sec"><h4 class="bd-ml">' + esc(title) + '</h4><div>' + body + '</div></section>'; }
  function kv(k, v) { return '<div class="bd-kr"><span class="bd-k">' + esc(k) + '</span><span class="bd-v">' + v + '</span></div>'; }

  // ---- Wikipedia photo (lazy, never blocks) -------------------------------------------------------
  var wikiMem = {};
  function wikiCache() { var m = readJSON(WIKI_KEY, {}); return m && typeof m === 'object' ? m : {}; }
  function showPhoto(sp, info) {
    if (!P || !info || !info.img || P.sex !== 'w') return;
    var box = P.root.querySelector('.bd-photo[data-photo="' + sp.id + '"]');
    if (!box) return;
    var img = new Image();
    img.alt = sp.n; img.decoding = 'async'; img.referrerPolicy = 'no-referrer';
    img.onload = function () { if (!box.isConnected) return; box.innerHTML = ''; box.appendChild(img); box.classList.add('has'); var c = P && P.root.querySelector('[data-credit="' + sp.id + '"]'); if (c) c.innerHTML = 'Photo: <a href="' + esc(info.url) + '" target="_blank" rel="noopener">Wikipedia</a>'; };
    img.src = info.img;
  }
  function loadPhoto(sp) {
    if (wikiMem[sp.id]) { showPhoto(sp, wikiMem[sp.id]); return; }
    var c = wikiCache()[sp.id];
    if (c && c.img) { wikiMem[sp.id] = c; showPhoto(sp, c); return; }
    if (c && c.none && Date.now() - c.at < 7 * 864e5) return;
    if (offline() || typeof fetch === 'undefined') return;
    function get(title) {
      return fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title.replace(/ /g, '_')), { credentials: 'omit' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (j) {
          if (!j || j.type === 'disambiguation' || !j.thumbnail || !j.thumbnail.source) throw new Error('no image');
          return { img: j.thumbnail.source, url: j.content_urls && j.content_urls.desktop && j.content_urls.desktop.page || ('https://en.wikipedia.org/wiki/' + encodeURIComponent(title)), at: Date.now() };
        });
    }
    get(sp.n).catch(function () { return get(sp.s); }).then(function (info) {
      wikiMem[sp.id] = info;
      var m = wikiCache(); m[sp.id] = info;
      var keys = Object.keys(m);
      if (keys.length > 300) keys.sort(function (a, b) { return (m[a].at || 0) - (m[b].at || 0); }).slice(0, keys.length - 300).forEach(function (k) { delete m[k]; });
      writeJSON(WIKI_KEY, m);
      showPhoto(sp, info);
    }, function () {
      var m = wikiCache(); m[sp.id] = { none: 1, at: Date.now() }; writeJSON(WIKI_KEY, m);
    });
  }

  // ---- log / edit a sighting ----------------------------------------------------------------------
  function openLogForm(opts, push) {
    opts = opts || {};
    var ed = opts.edit ? LOG.s.filter(function (s) { return s.id === opts.edit; })[0] : null;
    var activeTrip = LOG.at && tripById(LOG.at) ? LOG.at : '';
    P.form = ed ? JSON.parse(JSON.stringify(ed)) : {
      id: null, sp: opts.sp || '', d: today(), n: 1, pl: (prefs.loc && prefs.loc.name) || '', no: '', tr: opts.trip || activeTrip
    };
    sheetView(function (asPush) { renderLogForm(asPush); }, push);
  }
  function renderLogForm(push) {
    var f = P.form, sp = f.sp && D.byId[f.sp];
    var trips = Model.live(LOG.t);
    var lifer = sp && !f.id && !seen()[sp.id];
    var html = sheetHead(f.id ? 'Edit sighting' : 'Log a sighting') +
      '<div class="bd-form">' +
      '<div class="bd-fl"><span class="bd-ml">Species</span>' +
      (sp ? '<div class="bd-pick">' + rowHtml(sp, seen()[sp.id]).replace('data-sp="', 'data-push="1" data-sp="') + '<button type="button" class="bd-link" data-act="change-sp">Change</button></div>' + (lifer ? '<div class="bd-lifer">★ New for your life list!</div>' : '')
        : '<div class="bd-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input class="bd-fq" type="search" placeholder="Type a bird name…" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-label="Species"></div><div class="bd-fres"></div>') +
      '</div>' +
      '<div class="bd-frow2"><label class="bd-fl"><span class="bd-ml">Date</span><input type="date" class="bd-in" data-fld="d" value="' + esc(f.d) + '" max="' + today() + '"></label>' +
      '<div class="bd-fl"><span class="bd-ml">Count</span><div class="bd-step"><button type="button" data-act="cnt" data-d="-1" aria-label="Fewer">−</button><span class="bd-cnt">' + f.n + '</span><button type="button" data-act="cnt" data-d="1" aria-label="More">＋</button><button type="button" data-act="cnt" data-d="10" class="bd-faint" aria-label="Ten more">+10</button></div></div></div>' +
      '<label class="bd-fl"><span class="bd-ml">Place</span><input type="text" class="bd-in" data-fld="pl" value="' + esc(f.pl || '') + '" placeholder="Where (optional)" maxlength="120" autocomplete="off"></label>' +
      '<div class="bd-fl"><span class="bd-ml">Location</span><div class="bd-frow">' +
      (isFinite(f.lat) && f.lat !== null && f.lat !== undefined ? '<span class="bd-mono">' + (+f.lat).toFixed(4) + ', ' + (+f.lon).toFixed(4) + '</span><button type="button" class="bd-link" data-act="clear-gps">Remove</button>'
        : '<button type="button" class="bd-btn" data-act="form-gps">◎ Add my GPS location</button>') + '</div></div>' +
      (trips.length ? '<label class="bd-fl"><span class="bd-ml">Trip</span><select class="bd-select" data-fld="tr"><option value="">No trip</option>' + trips.map(function (t) { return '<option value="' + esc(t.id) + '"' + (t.id === f.tr ? ' selected' : '') + '>' + esc(t.nm) + '</option>'; }).join('') + '</select></label>' : '') +
      '<label class="bd-fl"><span class="bd-ml">Notes</span><textarea class="bd-in" data-fld="no" rows="2" maxlength="500" placeholder="Behavior, plumage, who you were with… (optional)">' + esc(f.no || '') + '</textarea></label>' +
      '<div class="bd-factions">' + (f.id ? '<button type="button" class="bd-btn danger" data-act="del-sighting">Delete</button>' : '') + '<span class="bd-sp"></span>' +
      '<button type="button" class="bd-btn" data-act="sheet-back">Cancel</button><button type="button" class="bd-btn primary" data-act="save-sighting"' + (sp ? '' : ' disabled') + '>Save</button></div>' +
      '</div>';
    var sh = openSheet(html, push);
    var fq = sh.querySelector('.bd-fq');
    if (fq && !coarse()) { try { fq.focus({ preventScroll: true }); } catch (e) {} }
  }
  function readForm() {
    var sh = P.root.querySelector('.bd-sheet');
    [].forEach.call(sh.querySelectorAll('[data-fld]'), function (el) { P.form[el.getAttribute('data-fld')] = el.value; });
  }
  function formSearch(q) {
    var box = P.root.querySelector('.bd-fres');
    if (!box) return;
    var res = q.trim() ? Model.search(D.list, q, 8).map(function (r) { return r.sp; }) : [];
    if (prefs.region) res.sort(function (a, b) { return (Model.inRegion(b, prefs.region) ? 1 : 0) - (Model.inRegion(a, prefs.region) ? 1 : 0); });
    box.innerHTML = res.map(function (sp) { return rowHtml(sp, seen()[sp.id]).replace('data-sp=', 'data-pick='); }).join('') || (q.trim() ? '<div class="bd-empty">No match</div>' : '');
  }
  function saveSighting() {
    readForm();
    var f = P.form;
    if (!f.sp || !D.byId[f.sp]) { toast('Pick a species first', 'error'); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.d || '')) { toast('Pick a date', 'error'); return; }
    var wasNew = !seen()[f.sp];
    var s = Model.addSighting(LOG, { id: f.id || Model.uid(), sp: f.sp, d: f.d, n: f.n, pl: f.pl, no: f.no, lat: f.lat, lon: f.lon, tr: f.tr || '' });
    if (!s) { toast('Couldn’t save that sighting', 'error'); return; }
    persist();
    haptic(15);
    toast(wasNew && !f.id ? '★ Lifer! ' + D.byId[f.sp].n + ' is #' + Object.keys(seen()).length + ' on your life list' : 'Saved ' + D.byId[f.sp].n, 'success', 2600);
    closeSheet(true);
  }

  // =========================================================================
  // Identify
  // =========================================================================
  var STEP_INFO = {
    region: { q: 'Where are you?', hint: 'Narrows the field to birds found there.' },
    habitat: { q: 'What kind of place?', hint: 'Where the bird was, not just where you stood.' },
    size: { q: 'How big was it?', hint: 'Compared with familiar birds.' },
    colors: { q: 'Main colors?', hint: 'Pick up to four — the most obvious first.', multi: 4 },
    marks: { q: 'Anything that stood out?', hint: 'Pick any that apply.', multi: 5 },
    bill: { q: 'Bill shape?', hint: 'Skip if you didn’t get a look.' },
    behavior: { q: 'What was it doing?', hint: '' },
    month: { q: 'When?', hint: 'Many birds are only around in some seasons.' }
  };
  function wizAns() {
    if (!prefs.ans) { prefs.ans = Model.emptyAnswers(); prefs.ans.region = prefs.region || null; prefs.ans.month = new Date().getMonth() + 1; }
    return prefs.ans;
  }
  function nearbyCtx() {
    var cache = readJSON(NEARBY_KEY, null), loc = prefs.loc;
    var nb = Model.nearbyIds(cache, loc ? loc.lat : NaN, loc ? loc.lon : NaN);
    return nb ? { nearby: nb.ids, nearbyCount: nb.n } : {};
  }
  function optsFor(step) {
    if (step === 'region') return Model.REGIONS.map(function (r) { return { v: r.id, label: r.label, hint: r.hint }; });
    if (step === 'habitat') return Model.HABITATS.map(function (h) { return { v: h.id, label: h.label }; });
    if (step === 'size') return Model.SIZES.map(function (s) { return { v: s.id, label: s.label, hint: s.cmp }; });
    if (step === 'colors') return Model.COLORS.map(function (c) { return { v: c.id, label: c.label, sw: c.hex }; });
    if (step === 'marks') return Model.MARKS.map(function (m) { return { v: m.id, label: m.label }; });
    if (step === 'bill') return Model.BILLS.map(function (b) { return { v: b.id, label: b.label, hint: b.hint }; });
    if (step === 'behavior') return Model.BEHAVIORS.map(function (b) { return { v: b.id, label: b.label }; });
    return Model.MONTHS.map(function (m, i) { return { v: i + 1, label: m }; });
  }
  function ansLabel(step, val) {
    var o = optsFor(step).filter(function (x) { return x.v === val; })[0];
    return o ? o.label : '';
  }
  function renderWizard() {
    var v = view('id'), a = wizAns(), steps = Model.STEPS;
    var res = Model.identify(D, a, nearbyCtx());
    var step = prefs.step;
    if (P.wizStep !== step) { P.wizStep = step; v.scrollTop = 0; }
    if (step >= steps.length) { renderResults(v, a, res); return; }
    var key = steps[step], info = STEP_INFO[key], val = a[key];
    var multi = !!info.multi;
    var top = res.ranked[0];
    var dots = steps.map(function (s, i) {
      var done = Array.isArray(a[s]) ? a[s].length : a[s] != null;
      return '<button type="button" class="bd-dot' + (i === step ? ' cur' : '') + (done ? ' done' : '') + '" data-step="' + i + '" aria-label="Step ' + (i + 1) + ': ' + esc(STEP_INFO[s].q) + '"></button>';
    }).join('');
    var chips = optsFor(key).map(function (o) {
      var on = multi ? val.indexOf(o.v) >= 0 : val === o.v;
      return '<button type="button" class="bd-ans' + (on ? ' on' : '') + '" data-ans="' + o.v + '" aria-pressed="' + on + '">' +
        (o.sw ? '<i class="bd-answ" style="background:' + o.sw + '"></i>' : '') +
        '<span class="bd-al">' + esc(o.label) + '</span>' + (o.hint ? '<span class="bd-ah">' + esc(o.hint) + '</span>' : '') + '</button>';
    }).join('');
    var extra = '';
    if (key === 'region') extra = '<button type="button" class="bd-ans bd-ans-gps" data-act="wiz-gps"><span class="bd-al">◎ Use my location</span></button>';
    if (key === 'month') extra = '<button type="button" class="bd-ans" data-ans="' + (new Date().getMonth() + 1) + '"><span class="bd-al">Today</span></button>';
    v.innerHTML =
      '<div class="bd-wiz">' +
      '<div class="bd-wtop"><div class="bd-dots">' + dots + '</div><div class="bd-wmeta"><span>Step ' + (step + 1) + ' of ' + steps.length + '</span>' +
      '<span class="bd-cands"><b>' + res.candidates + '</b> possible</span></div></div>' +
      '<h3 class="bd-wq">' + esc(info.q) + '</h3>' + (info.hint ? '<div class="bd-whint">' + esc(info.hint) + '</div>' : '') +
      '<div class="bd-answers' + (key === 'month' ? ' bd-months' : '') + (key === 'colors' ? ' bd-colors' : '') + '">' + chips + extra + '</div>' +
      (res.answered ? '<button type="button" class="bd-lead" data-act="results"><span class="bd-ml">Leading</span> ' + esc(top.sp.n) + ' <b>' + pct(top.p) + '</b> ›</button>' : '') +
      '<div class="bd-wnav"><button type="button" class="bd-btn" data-act="wiz-back"' + (step ? '' : ' disabled') + '>‹ Back</button>' +
      '<button type="button" class="bd-btn" data-act="wiz-skip">' + ((multi ? val.length : val != null) ? 'Clear' : 'Not sure / skip') + '</button>' +
      '<span class="bd-sp"></span>' +
      (multi || step === steps.length - 1 || val != null ? '<button type="button" class="bd-btn primary" data-act="wiz-next">' + (step === steps.length - 1 ? 'See results' : 'Next ›') + '</button>' : '<button type="button" class="bd-btn" data-act="results">Results</button>') +
      '</div></div>';
  }
  function pct(p) { var x = p * 100; return (x >= 99.5 ? '>99' : x < 1 ? '<1' : Math.round(x)) + '%'; }
  function confLabel(p) { return p >= 0.8 ? 'Very likely' : p >= 0.5 ? 'Likely' : p >= 0.2 ? 'Possible' : 'Long shot'; }
  function renderResults(v, a, res) {
    var steps = Model.STEPS;
    var summary = steps.map(function (s, i) {
      var val = a[s], txt;
      if (Array.isArray(val)) txt = val.map(function (x) { return ansLabel(s, x); }).join(', ');
      else txt = val != null ? ansLabel(s, val) : '';
      return '<button type="button" class="bd-chip' + (txt ? ' on' : '') + '" data-step="' + i + '">' + esc(txt || STEP_INFO[s].q.replace('?', '') + ' —') + '</button>';
    }).join('');
    var nb = nearbyCtx();
    var rows = res.ranked.slice(0, 15).filter(function (r, i) { return i < 3 || r.p >= 0.002; });
    var list = rows.map(function (r, i) {
      var sp = r.sp, open = P.openRes === sp.id;
      var why = r.reasons.map(function (x) { return '<li class="' + (x.ok === true ? 'ok' : x.ok === false ? 'no' : 'meh') + '">' + esc(x.text) + '</li>'; }).join('');
      var look = sp.l.slice(0, 3).map(function (lid) {
        var o = D.byId[lid], d = Model.diffTraits(sp, o).slice(0, 2);
        return '<li><button type="button" class="bd-link" data-sp="' + o.id + '">' + esc(o.n) + '</button>' + (d.length ? ': ' + esc(d.join('; ')) : '') + '</li>';
      }).join('');
      return '<div class="bd-res' + (open ? ' open' : '') + '">' +
        '<button type="button" class="bd-resh" data-res="' + sp.id + '" aria-expanded="' + open + '"><span class="bd-rank">' + (i + 1) + '</span>' + thumb(sp) +
        '<span class="bd-rt"><span class="bd-rn">' + esc(sp.n) + (seen()[sp.id] ? ' <span class="bd-seen">✓</span>' : '') + '</span>' +
        '<span class="bd-bar"><i style="width:' + Math.max(1, Math.round(r.p * 100)) + '%"></i></span></span>' +
        '<span class="bd-pct"><b>' + pct(r.p) + '</b><span>' + confLabel(r.p) + '</span></span></button>' +
        (open ? '<div class="bd-resb"><div class="bd-rs2">' + esc(sp.t) + '</div>' +
          (why ? '<ul class="bd-why">' + why + '</ul>' : '') +
          (look ? '<div class="bd-ml">Rule out</div><ul class="bd-diff">' + look + '</ul>' : '') +
          '<div class="bd-resa"><button type="button" class="bd-btn" data-sp="' + sp.id + '">Details</button><button type="button" class="bd-btn primary" data-act="log" data-sp="' + sp.id + '">＋ Log it</button></div></div>' : '') +
        '</div>';
    }).join('');
    v.innerHTML = '<div class="bd-wiz">' +
      '<div class="bd-wtop"><h3 class="bd-wq">Best matches</h3><div class="bd-wmeta"><span>' + res.answered + ' of ' + steps.length + ' answered</span><span class="bd-cands"><b>' + res.candidates + '</b> possible</span></div></div>' +
      '<div class="bd-sum">' + summary + '</div>' +
      (nb.nearbyCount ? '<div class="bd-note">Boosted by ' + nb.nearbyCount + ' species reported nearby recently.</div>' : '') +
      (res.answered < 3 ? '<div class="bd-note">Answer a few more questions for a confident match.</div>' : '') +
      '<div class="bd-reslist">' + list + '</div>' +
      '<div class="bd-note bd-faint">Confidence = how well each bird fits your answers, weighted by how common it is there and then, shared across all ' + res.total + ' birds in the catalog.</div>' +
      '<div class="bd-wnav"><button type="button" class="bd-btn" data-act="wiz-back">‹ Change answers</button><span class="bd-sp"></span><button type="button" class="bd-btn" data-act="wiz-reset">Start over</button></div>' +
      '</div>';
  }
  function wizAnswer(val) {
    var a = wizAns(), key = Model.STEPS[prefs.step], info = STEP_INFO[key];
    if (info.multi) {
      var arr = a[key], i = arr.indexOf(val);
      if (i >= 0) arr.splice(i, 1); else if (arr.length < info.multi) arr.push(val); else { toast('Up to ' + info.multi + ' — tap one to remove it', 'info'); return; }
      savePrefs(); renderWizard(); return;
    }
    if (a[key] === val) { a[key] = null; savePrefs(); renderWizard(); return; }
    a[key] = val;
    prefs.step = Math.min(Model.STEPS.length, prefs.step + 1);
    savePrefs(); haptic(8); renderWizard();
    focusFirst();
  }
  function focusFirst() {
    if (coarse()) return;
    var b = view('id').querySelector('.bd-ans.on, .bd-ans, .bd-resh');
    if (b) try { b.focus({ preventScroll: true }); } catch (e) {}
  }

  // =========================================================================
  // Lists
  // =========================================================================
  function renderLists() {
    var v = view('lists'), mode = prefs.lmode;
    var years = Model.years(LOG), cy = String(new Date().getFullYear());
    if (years.indexOf(cy) < 0) years.unshift(cy);
    var yr = prefs.lyear && years.indexOf(prefs.lyear) >= 0 ? prefs.lyear : cy;
    var seg = [['life', 'Life'], ['year', 'Year'], ['trips', 'Trips'], ['log', 'Log']].map(function (m) {
      return '<button type="button" data-lmode="' + m[0] + '" class="' + (m[0] === mode ? 'on' : '') + '">' + m[1] + '</button>';
    }).join('');
    var tools = '';
    if (mode === 'life' || mode === 'year') {
      tools = (mode === 'year' ? '<select class="bd-select" data-ch="lyear" aria-label="Year">' + years.map(function (y) { return '<option' + (y === yr ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select>' : '') +
        '<select class="bd-select" data-ch="lsort" aria-label="Sort">' + [['tax', 'Taxonomic'], ['new', 'Newest first'], ['old', 'Oldest first'], ['name', 'A–Z'], ['rare', 'Rarest first']].map(function (s) {
          return '<option value="' + s[0] + '"' + (s[0] === prefs.lsort ? ' selected' : '') + '>' + s[1] + '</option>';
        }).join('') + '</select>';
    }
    var body = '';
    if (mode === 'life' || mode === 'year') body = speciesListHtml(mode === 'year' ? { year: yr } : {}, mode, yr);
    else if (mode === 'trips') body = tripsHtml();
    else body = logHtml();
    v.innerHTML =
      '<div class="bd-lbar"><div class="bd-seg" role="group" aria-label="List">' + seg + '</div><span class="bd-sp"></span>' + tools + '</div>' +
      '<div class="bd-lbody">' + body + '</div>' +
      '<div class="bd-io"><button type="button" class="bd-btn primary" data-act="log">＋ Log sighting</button><span class="bd-sp"></span>' +
      '<button type="button" class="bd-link" data-act="export-csv">Export CSV</button><button type="button" class="bd-link" data-act="export-json">JSON</button>' +
      '<button type="button" class="bd-link" data-act="import">Import…</button><input type="file" class="bd-file" accept=".csv,.json,text/csv,application/json" hidden></div>';
  }
  function sortEntries(arr) {
    var s = prefs.lsort;
    arr.sort(function (a, b) {
      if (s === 'new') return a.first < b.first ? 1 : a.first > b.first ? -1 : 0;
      if (s === 'old') return a.first < b.first ? -1 : a.first > b.first ? 1 : 0;
      if (s === 'name') return a.sp.n < b.sp.n ? -1 : 1;
      if (s === 'rare') return b.sp.q - a.sp.q || a.sp.gord - b.sp.gord;
      return a.sp.gord - b.sp.gord || a.sp.i - b.sp.i;
    });
    return arr;
  }
  function speciesListHtml(filter, mode, yr) {
    filter.region = prefs.region || '';
    var arr = sortEntries(Model.speciesList(LOG, D, filter));
    var head = '<div class="bd-count">' + (mode === 'year' ? yr + ' list' : 'Life list') + ': <b>' + arr.length + '</b> species' + (prefs.region ? ' in ' + esc(regionLabel(prefs.region)) : '') + '</div>';
    if (!arr.length) return head + '<div class="bd-empty">' + (Model.live(LOG.s).length ? 'Nothing here for this filter.' : 'No sightings yet. Log your first bird — or identify one in the Identify tab.') + '</div>';
    return head + '<div class="bd-list">' + arr.map(function (e) {
      var badge = mode === 'year' && e.life ? '<span class="bd-badge">Lifer</span> ' : '';
      return rowHtml(e.sp, null, badge + esc(fmtDate(e.first)) + (e.firstPlace ? ' · ' + esc(e.firstPlace) : '') + ' · ' + e.n + (e.n === 1 ? ' sighting' : ' sightings'));
    }).join('') + '</div>';
  }
  function tripsHtml() {
    var trips = Model.live(LOG.t).slice().sort(function (a, b) { return (b.d1 || '') < (a.d1 || '') ? -1 : (b.d1 || '') > (a.d1 || '') ? 1 : b.u - a.u; });
    var h = '<div class="bd-frow"><button type="button" class="bd-btn" data-act="new-trip">＋ New trip</button>' + (LOG.at && tripById(LOG.at) ? '<span class="bd-faint">New sightings go to <b>' + esc(tripById(LOG.at).nm) + '</b></span>' : '') + '</div>';
    if (!trips.length) return h + '<div class="bd-empty">Trips keep their own list and stats — a weekend at the coast, a Big Day, a vacation.</div>';
    return h + '<div class="bd-list">' + trips.map(function (t) {
      var st = Model.tripStats(LOG, D, t.id);
      return '<button type="button" class="bd-row bd-trip" data-trip="' + esc(t.id) + '"><span class="bd-tnum"><b>' + st.species + '</b><span>species</span></span>' +
        '<span class="bd-rt"><span class="bd-rn">' + esc(t.nm) + (t.id === LOG.at ? ' <span class="bd-badge">Active</span>' : '') + '</span>' +
        '<span class="bd-rs">' + esc(tripDates(t)) + (st.lifers ? ' · ' + st.lifers + ' lifers' : '') + '</span></span><span class="bd-chev">›</span></button>';
    }).join('') + '</div>';
  }
  function tripDates(t) { return t.d1 ? fmtDate(t.d1) + (t.d2 && t.d2 !== t.d1 ? ' – ' + fmtDate(t.d2) : '') : 'No dates'; }
  function logHtml() {
    var arr = Model.live(LOG.s).filter(function (s) { return D.byId[s.sp]; }).sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : (b.u || 0) - (a.u || 0); });
    if (!arr.length) return '<div class="bd-empty">No sightings yet.</div>';
    var firsts = Model.lifeFirstIds(LOG, D), h = '', day = '';
    arr.slice(0, P.logLimit || 200).forEach(function (s) {
      if (s.d !== day) { day = s.d; h += '<div class="bd-day">' + esc(fmtDate(s.d)) + '</div>'; }
      var sp = D.byId[s.sp], t = s.tr && tripById(s.tr);
      h += '<button type="button" class="bd-row bd-row-s" data-edit="' + s.id + '">' + thumb(sp) + '<span class="bd-rt"><span class="bd-rn">' + esc(sp.n) + (firsts[s.id] ? ' <span class="bd-badge">Lifer</span>' : '') + '</span>' +
        '<span class="bd-rs">' + s.n + (s.pl ? ' · ' + esc(s.pl) : '') + (t ? ' · ' + esc(t.nm) : '') + (s.no ? ' · ' + esc(s.no) : '') + '</span></span><span class="bd-chev">✎</span></button>';
    });
    if (arr.length > (P.logLimit || 200)) h += '<button type="button" class="bd-btn bd-more" data-act="more-log">Show more</button>';
    return '<div class="bd-count"><b>' + arr.length + '</b> sightings</div><div class="bd-list">' + h + '</div>';
  }
  function openTrip(id, push) {
    sheetView(function (asPush) {
      var t = tripById(id);
      if (!t) { closeSheet(true); return; }
      var st = Model.tripStats(LOG, D, id);
      var list = sortEntries(st.list.slice());
      var html = sheetHead(t.nm, '<button type="button" class="bd-btn primary" data-act="log" data-trip="' + esc(id) + '">＋ Log</button>') +
        '<div class="bd-dt"><div class="bd-faint">' + esc(tripDates(t)) + (t.no ? ' · ' + esc(t.no) : '') + '</div>' +
        '<div class="bd-tiles">' + tile(st.species, 'species') + tile(st.lifers, 'lifers') + tile(st.birds, 'birds counted') + tile(st.days, st.days === 1 ? 'day' : 'days') + '</div>' +
        '<div class="bd-frow"><button type="button" class="bd-btn' + (LOG.at === id ? ' on' : '') + '" data-act="trip-active" data-trip="' + esc(id) + '">' + (LOG.at === id ? '✓ Active trip' : 'Make active') + '</button>' +
        '<button type="button" class="bd-link" data-act="trip-edit" data-trip="' + esc(id) + '">Edit</button><span class="bd-sp"></span><button type="button" class="bd-link danger" data-act="trip-del" data-trip="' + esc(id) + '">Delete trip</button></div>' +
        (list.length ? '<div class="bd-list">' + list.map(function (e) { return rowHtml(e.sp, null, (e.life ? '<span class="bd-badge">Lifer</span> ' : '') + esc(fmtDate(e.first)) + ' · ' + e.count); }).join('').replace(/data-sp="/g, 'data-push="1" data-sp="') + '</div>'
          : '<div class="bd-empty">No sightings on this trip yet. While it’s active, new sightings are added to it.</div>') +
        '</div>';
      openSheet(html, asPush);
    }, push);
  }
  function tile(n, label) { return '<div class="bd-tile"><b>' + n + '</b><span>' + esc(label) + '</span></div>'; }
  function openTripForm(id) {
    var t = id ? tripById(id) : null;
    P.tform = t ? { id: t.id, nm: t.nm, d1: t.d1 || '', d2: t.d2 || '', no: t.no || '' } : { id: null, nm: '', d1: today(), d2: '', no: '' };
    sheetView(function (asPush) {
      var f = P.tform;
      openSheet(sheetHead(f.id ? 'Edit trip' : 'New trip') +
        '<div class="bd-form"><label class="bd-fl"><span class="bd-ml">Name</span><input type="text" class="bd-in" data-tfld="nm" maxlength="80" value="' + esc(f.nm) + '" placeholder="e.g. Cape May, fall migration" autocomplete="off"></label>' +
        '<div class="bd-frow2"><label class="bd-fl"><span class="bd-ml">Start</span><input type="date" class="bd-in" data-tfld="d1" value="' + esc(f.d1) + '"></label>' +
        '<label class="bd-fl"><span class="bd-ml">End</span><input type="date" class="bd-in" data-tfld="d2" value="' + esc(f.d2) + '"></label></div>' +
        '<label class="bd-fl"><span class="bd-ml">Notes</span><input type="text" class="bd-in" data-tfld="no" maxlength="300" value="' + esc(f.no) + '" autocomplete="off"></label>' +
        '<div class="bd-factions"><span class="bd-sp"></span><button type="button" class="bd-btn" data-act="sheet-back">Cancel</button><button type="button" class="bd-btn primary" data-act="save-trip">' + (f.id ? 'Save' : 'Create & make active') + '</button></div></div>', asPush);
    }, !!id);
  }
  function saveTrip() {
    var sh = P.root.querySelector('.bd-sheet'), f = P.tform;
    [].forEach.call(sh.querySelectorAll('[data-tfld]'), function (el) { f[el.getAttribute('data-tfld')] = el.value.trim(); });
    if (!f.nm) { toast('Give the trip a name', 'error'); return; }
    var t = Model.addTrip(LOG, { id: f.id || Model.uid(), nm: f.nm, d1: f.d1, d2: f.d2, no: f.no });
    if (!f.id) LOG.at = t.id;
    persist();
    toast(f.id ? 'Trip saved' : 'Trip created — new sightings go to it', 'success', 2200);
    prefs.lmode = 'trips'; savePrefs();
    closeSheet(true);
  }

  // ---- import / export ------------------------------------------------------------------------------
  function download(name, text, type) {
    try {
      var b = new Blob([text], { type: type }), url = URL.createObjectURL(b), a = document.createElement('a');
      a.href = url; a.download = name; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
    } catch (e) { toast('Export failed', 'error'); }
  }
  function doImport(file) {
    if (!file) return;
    var rd = new FileReader();
    rd.onload = function () {
      var text = String(rd.result || ''), inc;
      try {
        if (/^\s*[{[]/.test(text)) {
          var j = JSON.parse(text), L2 = Model.normalize(j);
          var tn = {};
          L2.t.forEach(function (t) { if (!t.x) tn[t.id] = t.nm; });
          inc = { sightings: Model.live(L2.s).filter(function (s) { return D.byId[s.sp]; }).map(function (s) { var o = Object.assign({}, s); delete o.u; o.id = Model.uid(); if (s.tr && tn[s.tr]) o._trip = tn[s.tr]; delete o.tr; return o; }), trips: Object.keys(tn).map(function (k) { return tn[k]; }), skipped: 0 };
          inc.trips = inc.trips.filter(function (v, i, a) { return a.indexOf(v) === i; });
        } else inc = Model.fromCSV(text, D);
      } catch (e) { toast('Couldn’t read that file', 'error', 2600); return; }
      var r = Model.importInto(LOG, inc);
      persist();
      toast('Imported ' + r.added + ' sightings' + (r.dup ? ', ' + r.dup + ' already there' : '') + (inc.skipped ? ', ' + inc.skipped + ' rows not matched' : ''), r.added ? 'success' : 'info', 3500);
      renderTab();
    };
    rd.readAsText(file);
  }

  // =========================================================================
  // Nearby
  // =========================================================================
  function ebirdKey() { try { return String(Cade.store.get(KEY_KEY) || '').trim(); } catch (e) { return ''; } }
  function srcs() { return Model.nearbySources(!!ebirdKey(), prefs.srcE, prefs.srcI); }
  function srcLabel(src) { return src === 'both' ? 'eBird + iNaturalist' : src === 'ebird' ? 'eBird' : 'iNaturalist'; }
  function nearLoc() {
    if (prefs.loc) return prefs.loc;
    var g = window.__cadeGeo && window.__cadeGeo.get && window.__cadeGeo.get();
    return g ? { lat: g.lat, lon: g.lon, name: g.name, src: g.source } : null;
  }
  function renderNearby() {
    var v = view('nearby'), loc = nearLoc(), key = ebirdKey();
    if (!window.__cadeGeo) loadGeo().then(function () { if (P && P.tab === 'nearby' && !prefs.loc && window.__cadeGeo.get()) renderNearby(); }, function () {});
    var cache = readJSON(NEARBY_KEY, null);
    var rad = [5, 10, 25, 50].map(function (r) { return '<option value="' + r + '"' + (r === prefs.radius ? ' selected' : '') + '>' + r + ' km</option>'; }).join('');
    var days = [1, 3, 7, 14, 30].map(function (d) { return '<option value="' + d + '"' + (d === prefs.days ? ' selected' : '') + '>' + (d === 1 ? 'Today' : 'Last ' + d + ' days') + '</option>'; }).join('');
    var h = '<div class="bd-nbar"><div class="bd-nloc"><span class="bd-pin">⌖</span><span class="bd-nname">' + (loc ? esc(loc.name || (loc.lat.toFixed(2) + ', ' + loc.lon.toFixed(2))) : 'No location yet') + '</span></div>' +
      '<button type="button" class="bd-btn" data-act="near-gps">◎ GPS</button><button type="button" class="bd-btn" data-act="near-place">Place…</button></div>' +
      '<div class="bd-nbar"><select class="bd-select" data-ch="radius" aria-label="Radius">' + rad + '</select><select class="bd-select" data-ch="days" aria-label="Days back">' + days + '</select>' +
      '<span class="bd-sp"></span><button type="button" class="bd-btn primary" data-act="near-go"' + (loc ? '' : ' disabled') + '>' + (P.nbBusy ? 'Loading…' : 'Refresh') + '</button></div>' +
      (key ? (function () {
        var sc = srcs();
        return '<div class="bd-src"><span>Sources</span><span class="bd-seg bd-srcseg" role="group" aria-label="Nearby sources">' +
          '<button type="button" class="' + (sc.ebird ? 'on' : '') + '" data-act="src-toggle" data-src="ebird" aria-pressed="' + sc.ebird + '">eBird</button>' +
          '<button type="button" class="' + (sc.inat ? 'on' : '') + '" data-act="src-toggle" data-src="inat" aria-pressed="' + sc.inat + '">iNaturalist</button></span>' +
          '<button type="button" class="bd-link" data-act="ebird-settings">eBird key ✓</button></div>';
      })() : '<div class="bd-src">Source: <b>iNaturalist</b> (no key needed) · <button type="button" class="bd-link" data-act="ebird-settings">Use eBird…</button></div>');
    if (P.nbErr) h += '<div class="bd-warn">' + esc(P.nbErr) + '</div>';
    if (!loc) h += '<div class="bd-empty">Use GPS or pick a place to see what birders have reported nearby recently.</div>';
    else if (cache && cache.items) h += nearbyResultsHtml(cache, loc);
    else if (!P.nbBusy) h += '<div class="bd-empty">Tap Refresh to load recent reports within ' + prefs.radius + ' km.</div>';
    v.innerHTML = h;
  }
  function nearbyResultsHtml(c, loc) {
    var far = loc && isFinite(c.lat) && Model.distKm(loc.lat, loc.lon, c.lat, c.lon) > 5;
    var items = c.items.slice();
    var notable = items.filter(function (it) { return it.notable; });
    var sm = seen();
    var matched = items.filter(function (it) { return it.id; }).length;
    var needed = items.filter(function (it) { return it.id && !sm[it.id]; }).length;
    var h = '<div class="bd-count"><b>' + items.length + '</b> species · ' + notable.length + ' notable · <b>' + needed + '</b> you haven’t seen · ' + srcLabel(c.src) + ' · updated ' + ago(c.at) +
      (far ? ' · <span class="bd-warnt">for ' + esc(c.name || 'another place') + '</span>' : '') + '</div>';
    if (offline()) h += '<div class="bd-note">You’re offline — showing results from ' + esc(new Date(c.at).toLocaleString()) + '.</div>';
    function row(it) {
      var sp = it.id && D.byId[it.id];
      var meta = [];
      if (it.count != null) meta.push('×' + it.count);
      if (it.obs) meta.push(it.obs + (it.obs === 1 ? ' observation' : ' observations'));
      if (it.reports > 1) meta.push(it.reports + ' reports');
      if (it.date) meta.push(fmtDate(it.date.slice(0, 10)) + (it.date.length > 11 ? ' ' + it.date.slice(11, 16) : ''));
      if (it.loc) meta.push(it.loc);
      var mark = sp && !sm[sp.id] ? '<span class="bd-badge">Need</span> ' : sp && sm[sp.id] ? '<span class="bd-seen">✓</span> ' : '';
      if (sp) return rowHtml(sp, null, mark + esc(meta.join(' · ')));
      return '<div class="bd-row bd-row-x" role="listitem"><span class="bd-sws"></span><span class="bd-rt"><span class="bd-rn">' + esc(it.name) + '</span><span class="bd-rs"><i>' + esc(it.sci) + '</i> · not in the catalog</span><span class="bd-rx">' + esc(meta.join(' · ')) + '</span></span></div>';
    }
    if (notable.length) h += '<h4 class="bd-ml bd-sech">Notable / rare</h4><div class="bd-list">' + notable.map(row).join('') + '</div>';
    var rest = items.filter(function (it) { return !it.notable; }).sort(function (a, b) { return (b.date || '') < (a.date || '') ? -1 : (b.date || '') > (a.date || '') ? 1 : (b.obs || 0) - (a.obs || 0); });
    h += '<h4 class="bd-ml bd-sech">Recently reported</h4><div class="bd-list">' + rest.map(row).join('') + '</div>';
    if (c.hotspots && c.hotspots.length) {
      h += '<h4 class="bd-ml bd-sech">Hotspots nearby</h4><div class="bd-list">' + c.hotspots.slice(0, 8).map(function (s) {
        var km = loc ? Model.distKm(loc.lat, loc.lon, s.lat, s.lng) : 0;
        return '<a class="bd-row bd-row-x" href="https://ebird.org/hotspot/' + encodeURIComponent(s.id) + '" target="_blank" rel="noopener"><span class="bd-tnum"><b>' + s.all + '</b><span>species</span></span><span class="bd-rt"><span class="bd-rn">' + esc(s.name) + '</span><span class="bd-rs">' + km.toFixed(1) + ' km' + (s.latest ? ' · last visit ' + esc(fmtDate(s.latest)) : '') + '</span></span><span class="bd-chev">↗</span></a>';
      }).join('') + '</div>';
    }
    h += '<div class="bd-note bd-faint">Data © ' + (c.src === 'both' ? 'eBird / Cornell Lab of Ornithology and iNaturalist contributors' : c.src === 'ebird' ? 'eBird / Cornell Lab of Ornithology' : 'iNaturalist contributors') + '. Reports are unreviewed until confirmed.</div>';
    return h;
  }
  function fetchJSON(url, headers) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var t = setTimeout(function () { if (ctrl) ctrl.abort(); }, 20000);
    var o = { cache: 'no-store', credentials: 'omit' };
    if (headers) o.headers = headers;
    if (ctrl) o.signal = ctrl.signal;
    return fetch(url, o).then(function (r) {
      clearTimeout(t);
      if (!r.ok) { var e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
      return r.json();
    }, function (e) { clearTimeout(t); throw e; });
  }
  function loadNearby() {
    var loc = nearLoc();
    if (!loc || P.nbBusy) return;
    if (offline()) { P.nbErr = 'You’re offline. Showing the last results, if any.'; renderNearby(); return; }
    P.nbBusy = true; P.nbErr = ''; renderNearby();
    var key = ebirdKey(), p = { lat: loc.lat, lon: loc.lon, radius: prefs.radius, days: prefs.days };
    var region = Model.regionsAt(loc.lat, loc.lon)[0] || prefs.region;
    var sc = Model.nearbySources(!!key, prefs.srcE, prefs.srcI), jobs = [];
    if (sc.ebird) {
      var hd = { 'X-eBirdApiToken': key };
      jobs.push(Promise.all([
        fetchJSON(Model.ebirdURL('recent', p), hd),
        fetchJSON(Model.ebirdURL('notable', p), hd).catch(function () { return []; }),
        fetchJSON(Model.ebirdURL('hotspots', p), hd).catch(function () { return []; })
      ]).then(function (r) {
        var recent = Model.parseEbird(r[0], D, false), notable = Model.parseEbird(r[1], D, true);
        var nmap = {};
        notable.forEach(function (n) { nmap[n.sci] = n; });
        recent.forEach(function (it) { if (nmap[it.sci]) { it.notable = true; it.reports = nmap[it.sci].reports; delete nmap[it.sci]; } });
        Object.keys(nmap).forEach(function (k) { recent.push(nmap[k]); });
        return { src: 'ebird', items: recent, hotspots: Model.parseHotspots(r[2]) };
      }));
    }
    if (sc.inat) {
      jobs.push(Promise.all([fetchJSON(Model.inatURL('counts', p)), fetchJSON(Model.inatURL('obs', p)).catch(function () { return { results: [] }; })]).then(function (r) {
        return { src: 'inat', items: Model.combineInat(Model.parseInatCounts(r[0], D), Model.parseInatObs(r[1], D), D, region), hotspots: [] };
      }));
    }
    var failed = [];
    var job = Promise.all(jobs.map(function (j) { return j.then(null, function (e) { failed.push(e); return null; }); })).then(function (rs) {
      rs = rs.filter(Boolean);
      if (!rs.length) throw failed[0] || new Error('failed');
      if (failed.length) P.nbErr = (failed[0] && (failed[0].status === 401 || failed[0].status === 403)) ? 'eBird didn’t accept the API key. Check it in “eBird key”. Showing iNaturalist only.' : 'One source didn’t respond; showing ' + srcLabel(rs[0].src) + ' only.';
      if (rs.length === 1) return rs[0];
      var eb = rs[0].src === 'ebird' ? rs[0] : rs[1], na = rs[0].src === 'ebird' ? rs[1] : rs[0];
      return { src: 'both', items: Model.mergeSources(eb.items, na.items), hotspots: eb.hotspots };
    });
    job.then(function (res) {
      var c = { at: Date.now(), src: res.src, lat: loc.lat, lon: loc.lon, name: loc.name || '', radius: prefs.radius, days: prefs.days, items: res.items, hotspots: res.hotspots };
      writeJSON(NEARBY_KEY, c);
      try { if (window.__cadeGeo && window.__cadeGeo.sweep) window.__cadeGeo.sweep(['https://api.ebird.org/v2/data/obs/geo/recent', 'https://api.inaturalist.org/v1/observations']); } catch (e) {}
      if (!res.items.length && !P.nbErr) P.nbErr = 'No reports in this area and time span — try a wider radius or more days.';
    }, function (e) {
      P.nbErr = e && (e.status === 401 || e.status === 403) ? 'eBird didn’t accept the API key. Check it in “eBird key”.'
        : e && e.status === 429 ? 'The service is busy (rate limit). Try again in a minute.'
        : 'Couldn’t reach ' + srcLabel(sc.ebird && sc.inat ? 'both' : sc.ebird ? 'ebird' : 'inat') + ' — showing the last results, if any.';
    }).then(function () {
      if (!P) return;
      P.nbBusy = false;
      if (P.tab === 'nearby' && !P.sheetOpen) renderNearby();
    });
  }
  function openEbirdSettings() {
    sheetView(function (asPush) {
      var key = ebirdKey();
      openSheet(sheetHead('eBird API key') +
        '<div class="bd-form"><p class="bd-p">eBird’s API is free but needs a personal key. Get one at <a href="https://ebird.org/api/keygen" target="_blank" rel="noopener">ebird.org/api/keygen</a> (sign in, then copy the key). It’s stored on this device only and sent only to api.ebird.org.</p>' +
        '<label class="bd-fl"><span class="bd-ml">Key</span><input type="text" class="bd-in bd-mono" data-key value="' + esc(key) + '" placeholder="Paste your key" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></label>' +
        '<p class="bd-p bd-faint">Without a key, Nearby uses iNaturalist observations (no account needed).</p>' +
        '<div class="bd-factions">' + (key ? '<button type="button" class="bd-btn danger" data-act="key-clear">Remove key</button>' : '') + '<span class="bd-sp"></span><button type="button" class="bd-btn" data-act="sheet-back">Cancel</button><button type="button" class="bd-btn primary" data-act="key-save">Save</button></div></div>', asPush);
    }, false);
  }
  function openPlacePicker() {
    loadGeo().then(function (g) {
      if (!P) return;
      sheetView(function (asPush) {
        var sh = openSheet(sheetHead('Choose a place') + '<div class="bd-form bd-geo"></div>', asPush);
        if (P.picker) { try { P.picker.destroy(); } catch (e) {} }
        P.picker = g.picker({ current: nearLoc(), onPick: function (loc) { useLoc(loc); try { g.addPlace(g.norm(loc)); } catch (e) {} closeSheet(true); renderRegionBar(); toast('Location: ' + (loc.name || 'set'), 'success'); } });
        sh.querySelector('.bd-geo').appendChild(P.picker.el);
      }, false);
    }, function () { toast('Couldn’t load the place search', 'error'); });
  }

  // =========================================================================
  // Stats
  // =========================================================================
  function renderStats() {
    var v = view('stats');
    var st = Model.stats(LOG, D, { region: prefs.region });
    var maxM = Math.max.apply(null, st.months.concat([1]));
    var months = '<div class="bd-months-chart">' + st.months.map(function (n, i) {
      return '<div class="bd-mcol" title="' + Model.MONTHS[i] + ': ' + n + ' species"><span class="bd-mv">' + (n || '') + '</span><i style="height:' + Math.round(n / maxM * 100) + '%"></i><span class="bd-mm">' + Model.MONTHS[i][0] + '</span></div>';
    }).join('') + '</div>';
    var fam = st.byFamily.slice(0, 14).map(function (f) {
      return '<div class="bd-fam"><span class="bd-fl2">' + esc(f.label) + '</span><span class="bd-bar"><i style="width:' + Math.max(2, Math.round(f.n / Math.max(1, f.of) * 100)) + '%"></i></span><span class="bd-mono">' + f.n + '/' + f.of + '</span></div>';
    }).join('');
    var trips = st.trips.sort(function (a, b) { return b.n - a.n; }).slice(0, 5).map(function (t) {
      return '<button type="button" class="bd-row bd-row-s" data-trip="' + esc(t.t.id) + '"><span class="bd-tnum"><b>' + t.n + '</b><span>species</span></span><span class="bd-rt"><span class="bd-rn">' + esc(t.t.nm) + '</span><span class="bd-rs">' + esc(tripDates(t.t)) + '</span></span></button>';
    }).join('');
    var h = '<div class="bd-stats">' +
      (prefs.region ? '<div class="bd-note">Counting birds of ' + esc(regionLabel(prefs.region)) + ' — choose “All regions” for everything.</div>' : '') +
      '<div class="bd-tiles">' + tile(st.life, 'life list') + tile(st.year, st.yearLabel) + tile(st.trips.length, st.trips.length === 1 ? 'trip' : 'trips') + tile(st.sightings, 'sightings') + '</div>' +
      '<div class="bd-prog"><span class="bd-bar"><i style="width:' + Math.min(100, st.life / Math.max(1, st.universe) * 100).toFixed(1) + '%"></i></span><span class="bd-faint">' + st.life + ' of ' + st.universe + ' catalog species' + (prefs.region ? ' in this region' : '') + ' · ' + st.birds + ' birds counted</span></div>';
    if (!st.sightings) h += '<div class="bd-empty">Stats fill in as you log sightings.</div>';
    else {
      h += sec('Species by month (all years)', months) +
        sec('By group', fam || '<div class="bd-faint">—</div>') +
        sec('Rarest seen', '<div class="bd-list">' + st.rarest.map(function (e) { return rowHtml(e.sp, null, esc(Model.RARITY[e.sp.q]) + ' · ' + esc(fmtDate(e.first))); }).join('') + '</div>') +
        sec('Recent lifers', '<div class="bd-list">' + st.recent.map(function (e) { return rowHtml(e.sp, null, esc(fmtDate(e.first)) + (e.firstPlace ? ' · ' + esc(e.firstPlace) : '')); }).join('') + '</div>') +
        (trips ? sec('Trips', '<div class="bd-list">' + trips + '</div>') : '');
    }
    v.innerHTML = h + '</div>';
  }

  // =========================================================================
  // Events
  // =========================================================================
  function onClick(e) {
    if (!P) return;
    var t = e.target;
    var tab = t.closest('[data-tab]');
    if (tab) { if (P.sheetOpen) closeSheet(true); setTab(tab.getAttribute('data-tab')); return; }
    if (t.closest('.bd-scrim')) { closeSheet(true); return; }
    var act = t.closest('[data-act]');
    if (act && !act.disabled) { onAct(act.getAttribute('data-act'), act, e); return; }
    var pick = t.closest('[data-pick]');
    if (pick) { readForm(); P.form.sp = pick.getAttribute('data-pick'); P.stack.pop(); renderLogForm(true); return; }
    var ed = t.closest('[data-edit]');
    if (ed) { openLogForm({ edit: ed.getAttribute('data-edit') }, P.sheetOpen); return; }
    var trip = t.closest('[data-trip]');
    if (trip) { openTrip(trip.getAttribute('data-trip'), P.sheetOpen); return; }
    var res = t.closest('[data-res]');
    if (res) { var id = res.getAttribute('data-res'); P.openRes = P.openRes === id ? null : id; renderWizard(); return; }
    var sp = t.closest('[data-sp]');
    if (sp) { showDetail(sp.getAttribute('data-sp'), P.sheetOpen && !!sp.getAttribute('data-push')); return; }
    var ans = t.closest('[data-ans]');
    if (ans) { var raw = ans.getAttribute('data-ans'); wizAnswer(/^\d+$/.test(raw) ? +raw : raw); return; }
    var st = t.closest('[data-step]');
    if (st) { prefs.step = +st.getAttribute('data-step'); savePrefs(); renderWizard(); return; }
    var fc = t.closest('[data-fcolor]');
    if (fc) { var c = fc.getAttribute('data-fcolor'), i = prefs.colors.indexOf(c); if (i >= 0) prefs.colors.splice(i, 1); else prefs.colors.push(c); P.limit = PAGE; savePrefs(); renderCatalog(); return; }
    var fs = t.closest('[data-fsize]');
    if (fs) { var z = +fs.getAttribute('data-fsize'); prefs.size = prefs.size === z ? 0 : z; P.limit = PAGE; savePrefs(); renderCatalog(); return; }
    var fse = t.closest('[data-fseen]');
    if (fse) { prefs.seen = fse.getAttribute('data-fseen'); P.limit = PAGE; savePrefs(); renderCatalog(); return; }
    var lm = t.closest('[data-lmode]');
    if (lm) { prefs.lmode = lm.getAttribute('data-lmode'); savePrefs(); renderLists(); return; }
  }
  function onAct(a, el) {
    switch (a) {
      case 'sex': setSex(el.getAttribute('data-sx'), el); break;
      case 'gps': gpsRegion(); break;
      case 'filters':
        var f = view('catalog').querySelector('.bd-filters');
        f.hidden = !f.hidden; el.setAttribute('aria-expanded', !f.hidden); P.filtersOpen = !f.hidden; break;
      case 'clear-filters': prefs.group = ''; prefs.colors = []; prefs.size = 0; prefs.hab = ''; prefs.seen = 'all'; prefs.season = false; P.limit = PAGE; savePrefs(); renderCatalog(); break;
      case 'season': prefs.season = !prefs.season; P.limit = PAGE; savePrefs(); renderCatalog(); break;
      case 'more': P.limit = (P.limit || PAGE) + PAGE; renderCatalog(); break;
      case 'more-log': P.logLimit = (P.logLimit || 200) + 200; renderLists(); break;
      case 'sheet-back': closeSheet(false); break;
      case 'log': openLogForm({ sp: el.getAttribute('data-sp') || '', trip: el.getAttribute('data-trip') || '' }, P.sheetOpen); break;
      case 'change-sp': readForm(); P.form.sp = ''; P.stack.pop(); renderLogForm(true); break;
      case 'cnt': readForm(); P.form.n = Math.max(1, Math.min(99999, (+P.form.n || 1) + (+el.getAttribute('data-d')))); P.root.querySelector('.bd-cnt').textContent = P.form.n; break;
      case 'form-gps':
        el.disabled = true; el.textContent = 'Locating…';
        locate().then(function (loc) { if (!P || !P.form) return; readForm(); P.form.lat = loc.lat; P.form.lon = loc.lon; if (!P.form.pl && loc.name && loc.name !== 'My location') P.form.pl = loc.name; P.stack.pop(); renderLogForm(true); },
          function (e) { toast(e.message, 'error', 3000); if (el.isConnected) { el.disabled = false; el.textContent = '◎ Add my GPS location'; } });
        break;
      case 'clear-gps': readForm(); P.form.lat = P.form.lon = null; P.stack.pop(); renderLogForm(true); break;
      case 'save-sighting': saveSighting(); break;
      case 'del-sighting':
        var sid = P.form.id; Model.removeSighting(LOG, sid); persist();
        toast('Sighting deleted', 'info', 4000, 'undo'); closeSheet(true); break;
      case 'wiz-back': prefs.step = Math.max(0, prefs.step - 1); savePrefs(); renderWizard(); break;
      case 'wiz-skip':
        var k = Model.STEPS[prefs.step], an = wizAns();
        if (Array.isArray(an[k]) ? an[k].length : an[k] != null) { an[k] = Array.isArray(an[k]) ? [] : null; }
        else prefs.step = Math.min(Model.STEPS.length, prefs.step + 1);
        savePrefs(); renderWizard(); break;
      case 'wiz-next': prefs.step = Math.min(Model.STEPS.length, prefs.step + 1); savePrefs(); renderWizard(); focusFirst(); break;
      case 'results': prefs.step = Model.STEPS.length; savePrefs(); renderWizard(); break;
      case 'wiz-reset': prefs.ans = null; prefs.step = 0; P.openRes = null; savePrefs(); renderWizard(); break;
      case 'wiz-gps':
        locate().then(function (loc) { if (!P) return; useLoc(loc); wizAns().region = prefs.region || null; prefs.step = 1; savePrefs(); renderRegionBar(); renderWizard(); }, function (e) { toast(e.message, 'error', 3000); });
        break;
      case 'new-trip': openTripForm(null); break;
      case 'save-trip': saveTrip(); break;
      case 'trip-active': var tid = el.getAttribute('data-trip'); LOG.at = LOG.at === tid ? null : tid; persist(); P.stack.pop(); P.stackFns[P.stackFns.length - 1](true); break;
      case 'trip-edit': openTripForm(el.getAttribute('data-trip')); break;
      case 'trip-del':
        var dt = tripById(el.getAttribute('data-trip'));
        if (!dt) break;
        if (!window.confirm('Delete the trip “' + dt.nm + '”? Its sightings stay on your lists.')) break;
        Model.removeTrip(LOG, dt.id); persist(); closeSheet(true); break;
      case 'export-csv': download('birding-sightings-' + today() + '.csv', Model.toCSV(LOG, D), 'text/csv'); break;
      case 'export-json': download('birding-' + today() + '.json', JSON.stringify(Model.serialize(LOG), null, 1), 'application/json'); break;
      case 'import': var fi = view('lists').querySelector('.bd-file'); if (fi) fi.click(); break;
      case 'near-gps':
        el.disabled = true; el.textContent = 'Locating…';
        locate().then(function (loc) { if (!P) return; useLoc(loc); renderRegionBar(); loadNearby(); }, function (e) { toast(e.message, 'error', 3000); if (P) renderNearby(); });
        break;
      case 'near-place': openPlacePicker(); break;
      case 'near-go': loadNearby(); break;
      case 'ebird-settings': openEbirdSettings(); break;
      case 'src-toggle':
        var which = el.getAttribute('data-src'), cur = srcs();
        if (which === 'ebird') prefs.srcE = !cur.ebird; else prefs.srcI = !cur.inat;
        var nx = Model.nearbySources(!!ebirdKey(), prefs.srcE, prefs.srcI);
        if (!nx.ebird && !nx.inat) { prefs.srcI = true; }
        if (!prefs.srcE) prefs.srcI = true;   // both off → iNaturalist takes over
        savePrefs(); renderNearby(); if (nearLoc()) loadNearby(); break;
      case 'key-save':
        var kin = P.root.querySelector('[data-key]'), kv2 = kin ? kin.value.trim() : '';
        if (kv2 && !Model.validEbirdKey(kv2)) { toast('That doesn’t look like an eBird key (letters, digits and dashes)', 'error'); break; }
        if (kv2) { prefs.srcE = true; savePrefs(); }
        try { if (kv2) Cade.store.set(KEY_KEY, kv2); else Cade.store.remove(KEY_KEY); } catch (e2) {}
        toast(kv2 ? 'eBird key saved on this device' : 'Key removed', 'success'); closeSheet(true); break;
      case 'key-clear': try { Cade.store.remove(KEY_KEY); } catch (e3) {} toast('Key removed — using iNaturalist', 'info'); closeSheet(true); break;
    }
  }
  function onChange(e) {
    var t = e.target, ch = t.getAttribute && t.getAttribute('data-ch');
    if (t.classList && t.classList.contains('bd-file')) { doImport(t.files && t.files[0]); t.value = ''; return; }
    if (!ch) return;
    if (ch === 'region') { setRegion(t.value); return; }
    if (ch === 'group' || ch === 'hab' || ch === 'sort') { prefs[ch] = t.value; P.limit = PAGE; savePrefs(); renderCatalog(); return; }
    if (ch === 'lyear' || ch === 'lsort') { prefs[ch] = t.value; savePrefs(); renderLists(); return; }
    if (ch === 'radius' || ch === 'days') { prefs[ch] = +t.value; savePrefs(); return; }
  }
  var qT = 0;
  function onInput(e) {
    var t = e.target;
    if (t.classList.contains('bd-q')) {
      clearTimeout(qT);
      qT = setTimeout(function () { if (!P) return; P.q = t.value; P.limit = PAGE; renderCatalog(); view('catalog').scrollTop = 0; }, 120);
    } else if (t.classList.contains('bd-fq')) formSearch(t.value);
  }
  function onKey(e) {
    if (!P || isMin()) return;
    var tag = e.target && e.target.tagName;
    var typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (e.key === 'Escape') {
      if (P.sheetOpen) { e.preventDefault(); e.stopPropagation(); closeSheet(false); return; }
      if (typing && e.target.classList.contains('bd-q') && e.target.value) { e.preventDefault(); e.stopPropagation(); e.target.value = ''; P.q = ''; renderCatalog(); }
      return;
    }
    if (e.key === 'Enter' && typing && e.target.classList.contains('bd-q')) {
      var first = P.catRes && P.catRes[0];
      if (first) { e.preventDefault(); showDetail(first.id); }
      return;
    }
    if (e.key === 'Enter' && typing && e.target.classList.contains('bd-fq')) {
      var fr = P.root.querySelector('.bd-fres [data-pick]');
      if (fr) { e.preventDefault(); fr.click(); }
      return;
    }
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === '/' && P.tab === 'catalog' && !P.sheetOpen && P.qIn) { e.preventDefault(); P.qIn.focus(); }
  }

  // =========================================================================
  // Open / close
  // =========================================================================
  function cleanup() {
    flush();
    if (P) {
      if (P.picker) { try { P.picker.destroy(); } catch (e) {} }
      if (P.offNet) { try { P.offNet(); } catch (e) {} }
    }
    clearTimeout(qT);
    clearTimeout(prefsT); writeJSON(PREFS_KEY, prefs);
    P = null;
  }
  function close() {
    var p = document.getElementById(PANEL_ID);
    if (!p) { cleanup(); return; }
    var x = p.querySelector('.cade-panel-x');
    if (x) x.click(); else { p.remove(); cleanup(); }
  }
  function open() {
    Cade.closeAllMenus();
    var ex = document.getElementById(PANEL_ID);
    if (ex) {
      if (Cade.isMinimized && Cade.isMinimized(ex) && Cade.restorePanel) { Cade.restorePanel(ex); return; }
      close(); return;
    }
    loadPrefs();
    var panel = Cade.mkPanel(PANEL_ID, TITLE, '<div class="bd-loading">Loading the field guide…</div>');
    panel._onClose = cleanup;
    P = { el: panel, loading: true };
    loadData().then(function () {
      if (!P || P.el !== panel || !panel.isConnected) return;
      loadLog();
      build(panel);
    }, function () {
      if (!P || P.el !== panel) return;
      var b = panel.querySelector('.cade-panel-body');
      if (b) b.innerHTML = '<div class="bd-loading">Couldn’t load the bird catalog. Check your connection and open Birding again.</div>';
    });
  }
  function build(panel) {
    var body = panel.querySelector('.cade-panel-body');
    body.innerHTML = shellHtml();
    var root = body.querySelector('.bd-root');
    P = { el: panel, root: root, tab: prefs.tab, sex: prefs.sex || 'm', q: '', limit: PAGE, stack: [], stackFns: [], sheetOpen: false, catBuilt: false, nbBusy: false, nbErr: '' };
    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange);
    root.addEventListener('input', onInput);
    root.addEventListener('keydown', onKey);
    root.addEventListener('error', function (e) { var t = e.target; if (t && t.tagName === 'IMG' && t.parentNode && /bd-thumb|bd-photo/.test(t.parentNode.className)) t.classList.add('bd-noimg'); }, true);
    if (Cade.net && Cade.net.on) P.offNet = Cade.net.on(function () { if (P && P.tab === 'nearby' && !P.sheetOpen) renderNearby(); });
    renderRegionBar();
    setTab(prefs.tab);
    try { root.focus({ preventScroll: true }); } catch (e) {}
  }

  Cade.registerWidget({
    name: 'Birding',
    description: 'Field guide to 900+ birds with male & female pictures, life / year / trip lists, an ID wizard with confidence scores, and live sightings nearby (eBird / iNaturalist)',
    icon: '🐦',
    tags: 'birding,birds,bird,birdwatching,field guide,ornithology,ebird,inaturalist,life list,year list,checklist,identify,identification,wildlife,nature,species,sightings,hotspots,rare birds,audubon,outdoors',
    open: open,
    close: close
  });
})();
