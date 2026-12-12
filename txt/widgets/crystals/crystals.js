/* Crystals for Cade.txt — a field guide to rocks, minerals, gems and gem-like organics.
 *
 * CATALOG: crystals-data.js (schema v2, precached) is loaded on first open: hundreds of entries
 * from common rocks to collector rarities, with named varieties (Red Jasper, Blue Lace Agate…)
 * linked to their species. Search is fuzzy (typos, aliases, trade and fraud names, color words,
 * countries, meanings) and filterable by color, hardness, rarity group and 0–100 score, value
 * tier, type, crystal system, chakra, formation, effect and country.
 *
 * ART & PHOTOS: crystals-art.js (window.__cadeCrystalArt, precached) paints the raw / polished
 * illustrations; until it loads (or if it fails) the small built-in SVG swatches stand in.
 * img/<id>-raw.webp and img/<id>-pol.webp are studio photos of every entry (lazy-loaded, not
 * precached); the generated art is the fallback when a photo is missing or offline.
 *
 * DETAIL: also-called names (trade / fake names flagged), rarity score and value badges, photos,
 * Identify · Meaning (major / minor associations, chakra, element, zodiac, planet badges and an
 * energy quadrant chart) · Formation (depth cross-section and timeline) · Where found (flags) ·
 * History bullets · Care · Fakes · Family.
 *
 * CHART: every stone on the energy quadrant (sunflower-packed per cell, colored by stone, chakra,
 * element, rarity or value), with chakra bars, an element donut, a zodiac wheel and an association
 * cloud. Tapping a bar, segment, sign or word filters the chart; tapping a dot opens a tooltip that
 * links to the stone's detail sheet.
 *
 * IDENTIFY: two adaptive wizards. Quick ID uses only what you can see and feel (no scratching,
 * streaks, acid or tools beyond a fridge magnet; UV only if you happen to have one). Lab ID adds a
 * scratch kit, streak plate, vinegar, kitchen-scale specific gravity, a strong magnet, doubling and
 * cleavage. The engine is Bayesian: prior = shop prevalence (sh) lightly adjusted by rarity (rs);
 * every answer is a soft likelihood (color distance to the entry's palette, slider kernels…) mixed
 * with a small error rate, so contradictions weigh heavily but never zero a stone. The next
 * question is the one with the highest expected information gain over the current candidates;
 * the wizard stops when one stone is clearly ahead. Results are grouped by family, explain every
 * answer and show how to tell the leaders apart and which fakes to watch for.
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
    function arr(s) { return Array.isArray(s) ? s.slice() : s ? String(s).split(/\s+/).filter(Boolean) : []; }
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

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
      { id: 'R', label: 'Root', hex: '#d32f2f' }, { id: 'S', label: 'Sacral', hex: '#f57c00' },
      { id: 'P', label: 'Solar plexus', hex: '#f9a825' }, { id: 'H', label: 'Heart', hex: '#2e7d32' },
      { id: 'T', label: 'Throat', hex: '#0288d1' }, { id: 'E', label: 'Third eye', hex: '#3949ab' },
      { id: 'C', label: 'Crown', hex: '#8e24aa' }
    ];
    var ELEMENTS = [
      { id: 'ear', label: 'Earth', icon: '⛰️', hex: '#8d6e3f' }, { id: 'wat', label: 'Water', icon: '💧', hex: '#1e88e5' },
      { id: 'fir', label: 'Fire', icon: '🔥', hex: '#e64a19' }, { id: 'air', label: 'Air', icon: '🌬️', hex: '#6fa8c8' },
      { id: 'spi', label: 'Spirit', icon: '✨', hex: '#9c6ade' }
    ];
    var ZODIAC = { ari: 'Aries', tau: 'Taurus', gem: 'Gemini', can: 'Cancer', leo: 'Leo', vir: 'Virgo', lib: 'Libra', sco: 'Scorpio', sag: 'Sagittarius', cap: 'Capricorn', aqu: 'Aquarius', pis: 'Pisces' };
    var ZODIAC_SYM = { ari: '♈', tau: '♉', gem: '♊', can: '♋', leo: '♌', vir: '♍', lib: '♎', sco: '♏', sag: '♐', cap: '♑', aqu: '♒', pis: '♓' };
    var PLANETS = { sun: ['Sun', '☉'], moon: ['Moon', '☽'], mercury: ['Mercury', '☿'], venus: ['Venus', '♀'], earth: ['Earth', '⊕'], mars: ['Mars', '♂'], jupiter: ['Jupiter', '♃'], saturn: ['Saturn', '♄'], uranus: ['Uranus', '♅'], neptune: ['Neptune', '♆'], pluto: ['Pluto', '♇'] };
    var RARITY = [null, 'Very common', 'Common', 'Uncommon', 'Rare', 'Very rare'];
    var VALUE = [null, 'Pocket change', 'Inexpensive', 'Moderate', 'Pricey', 'Precious'];
    var VALUE_HINT = [null, 'tumbled under ~$5', 'typical piece ~$5–30', 'typical piece ~$30–150', 'typical piece ~$150–1,000', 'over $1,000 for gem quality'];
    var FORMS_SOLD = [
      { id: 'tum', label: 'Tumbled' }, { id: 'rw', label: 'Rough' }, { id: 'pt', label: 'Points' }, { id: 'cl', label: 'Clusters' },
      { id: 'gd', label: 'Geodes / druzy' }, { id: 'cab', label: 'Cabochons' }, { id: 'fac', label: 'Faceted' }, { id: 'bd', label: 'Beads' },
      { id: 'sph', label: 'Spheres' }, { id: 'slb', label: 'Slabs' }, { id: 'crv', label: 'Carvings' }, { id: 'spc', label: 'Specimens' }, { id: 'jw', label: 'Jewelry' }
    ];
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
      ['formation', FORMATIONS], ['system', SYSTEMS], ['chakra', CHAKRAS], ['element', ELEMENTS], ['fo', FORMS_SOLD]].forEach(function (p) {
      var m = {}; p[1].forEach(function (x) { m[x.id] = x; }); MAP[p[0]] = m;
    });
    function label(kind, id) { var m = MAP[kind]; return m && m[id] ? m[id].label : id; }

    // ---- geography: ISO 3166-1 alpha-2 → name, region ---------------------------------------
    var REGIONS = [
      { id: 'na', label: 'North America' }, { id: 'sa', label: 'Central & South America' }, { id: 'eu', label: 'Europe' },
      { id: 'af', label: 'Africa' }, { id: 'as', label: 'Asia & Middle East' }, { id: 'oc', label: 'Australia & Oceania' }
    ];
    var ISO_SRC = {
      na: 'US United States|CA Canada|MX Mexico|GL Greenland|BM Bermuda|PM St. Pierre & Miquelon',
      sa: 'AG Antigua & Barbuda|AI Anguilla|AR Argentina|AW Aruba|BB Barbados|BL St. Barthélemy|BO Bolivia|BQ Caribbean Netherlands|BR Brazil|BS Bahamas|BZ Belize|CL Chile|CO Colombia|CR Costa Rica|CU Cuba|CW Curaçao|DM Dominica|DO Dominican Republic|EC Ecuador|FK Falkland Islands|GD Grenada|GF French Guiana|GP Guadeloupe|GS South Georgia|GT Guatemala|GY Guyana|HN Honduras|HT Haiti|JM Jamaica|KN St. Kitts & Nevis|KY Cayman Islands|LC St. Lucia|MF St. Martin|MQ Martinique|MS Montserrat|NI Nicaragua|PA Panama|PE Peru|PR Puerto Rico|PY Paraguay|SR Suriname|SV El Salvador|SX Sint Maarten|TC Turks & Caicos|TT Trinidad & Tobago|UY Uruguay|VC St. Vincent & Grenadines|VE Venezuela|VG British Virgin Islands|VI U.S. Virgin Islands',
      eu: 'AD Andorra|AL Albania|AT Austria|AX Åland Islands|BA Bosnia & Herzegovina|BE Belgium|BG Bulgaria|BY Belarus|CH Switzerland|CY Cyprus|CZ Czech Republic|DE Germany|DK Denmark|EE Estonia|ES Spain|FI Finland|FO Faroe Islands|FR France|GB United Kingdom|GG Guernsey|GI Gibraltar|GR Greece|HR Croatia|HU Hungary|IE Ireland|IM Isle of Man|IS Iceland|IT Italy|JE Jersey|LI Liechtenstein|LT Lithuania|LU Luxembourg|LV Latvia|MC Monaco|MD Moldova|ME Montenegro|MK North Macedonia|MT Malta|NL Netherlands|NO Norway|PL Poland|PT Portugal|RO Romania|RS Serbia|RU Russia|SE Sweden|SI Slovenia|SJ Svalbard|SK Slovakia|SM San Marino|UA Ukraine|VA Vatican City|XK Kosovo',
      af: 'AO Angola|BF Burkina Faso|BI Burundi|BJ Benin|BW Botswana|CD DR Congo|CF Central African Republic|CG Republic of the Congo|CI Côte d’Ivoire|CM Cameroon|CV Cape Verde|DJ Djibouti|DZ Algeria|EG Egypt|EH Western Sahara|ER Eritrea|ET Ethiopia|GA Gabon|GH Ghana|GM Gambia|GN Guinea|GQ Equatorial Guinea|GW Guinea-Bissau|KE Kenya|KM Comoros|LR Liberia|LS Lesotho|LY Libya|MA Morocco|MG Madagascar|ML Mali|MR Mauritania|MU Mauritius|MW Malawi|MZ Mozambique|NA Namibia|NE Niger|NG Nigeria|RE Réunion|RW Rwanda|SC Seychelles|SD Sudan|SH St. Helena|SL Sierra Leone|SN Senegal|SO Somalia|SS South Sudan|ST São Tomé & Príncipe|SZ Eswatini|TD Chad|TG Togo|TN Tunisia|TZ Tanzania|UG Uganda|YT Mayotte|ZA South Africa|ZM Zambia|ZW Zimbabwe',
      as: 'AE United Arab Emirates|AF Afghanistan|AM Armenia|AZ Azerbaijan|BD Bangladesh|BH Bahrain|BN Brunei|BT Bhutan|CN China|GE Georgia|HK Hong Kong|ID Indonesia|IL Israel|IN India|IO British Indian Ocean Territory|IQ Iraq|IR Iran|JO Jordan|JP Japan|KG Kyrgyzstan|KH Cambodia|KP North Korea|KR South Korea|KW Kuwait|KZ Kazakhstan|LA Laos|LB Lebanon|LK Sri Lanka|MM Myanmar|MN Mongolia|MO Macao|MV Maldives|MY Malaysia|NP Nepal|OM Oman|PH Philippines|PK Pakistan|PS Palestine|QA Qatar|SA Saudi Arabia|SG Singapore|SY Syria|TH Thailand|TJ Tajikistan|TL Timor-Leste|TM Turkmenistan|TR Turkey|TW Taiwan|UZ Uzbekistan|VN Vietnam|YE Yemen',
      oc: 'AQ Antarctica|AS American Samoa|AU Australia|BV Bouvet Island|CC Cocos Islands|CK Cook Islands|CX Christmas Island|FJ Fiji|FM Micronesia|GU Guam|HM Heard & McDonald Islands|KI Kiribati|MH Marshall Islands|MP Northern Mariana Islands|NC New Caledonia|NF Norfolk Island|NR Nauru|NU Niue|NZ New Zealand|PF French Polynesia|PG Papua New Guinea|PN Pitcairn Islands|PW Palau|SB Solomon Islands|TF French Southern Territories|TK Tokelau|TO Tonga|TV Tuvalu|UM U.S. Outlying Islands|VU Vanuatu|WF Wallis & Futuna|WS Samoa'
    };
    var ISO = {};   // code → { name, reg: [region ids] }
    Object.keys(ISO_SRC).forEach(function (r) {
      ISO_SRC[r].split('|').forEach(function (s) { ISO[s.slice(0, 2)] = { code: s.slice(0, 2), name: s.slice(3), reg: [r] }; });
    });
    ISO.RU.reg.push('as'); ISO.TR.reg.push('eu'); ISO.EG.reg.push('as'); ISO.KZ.reg.push('eu');
    var NAME_ISO = {};
    Object.keys(ISO).forEach(function (k) { NAME_ISO[ISO[k].name.toLowerCase()] = k; });
    var NAME_ALIAS = {
      usa: 'US', 'u s a': 'US', 'united states of america': 'US', america: 'US', uk: 'GB', britain: 'GB', 'great britain': 'GB', england: 'GB', scotland: 'GB', wales: 'GB',
      'northern ireland': 'GB', cornwall: 'GB', 'czechia': 'CZ', 'czech republic': 'CZ', 'bohemia': 'CZ', 'democratic republic of the congo': 'CD', 'dr congo': 'CD', congo: 'CD', zaire: 'CD',
      'south korea': 'KR', korea: 'KR', burma: 'MM', tibet: 'CN', kashmir: 'IN', sicily: 'IT', sardinia: 'IT', 'ivory coast': 'CI', 'cote divoire': 'CI', turkiye: 'TR', 'türkiye': 'TR',
      persia: 'IR', ceylon: 'LK', siam: 'TH', 'baltic coast': 'PL', 'baltic sea': 'PL', 'baltic region': 'PL', 'egypt / libya': 'EG', 'morocco/algeria': 'MA', sahara: 'MA', 'swaziland': 'SZ',
      'macedonia': 'MK', 'russian federation': 'RU', 'siberia': 'RU', 'ural mountains': 'RU', 'urals': 'RU', 'hawaii': 'US', 'alaska': 'US', 'tasmania': 'AU', 'new guinea': 'PG', 'bosnia': 'BA',
      'holland': 'NL', 'the netherlands': 'NL', 'uae': 'AE', 'brasil': 'BR', 'méxico': 'MX', 'vatican': 'VA', 'gabon': 'GA', 'east timor': 'TL', 'palestine': 'PS', 'andes': 'PE'
    };
    function isoOfName(name) {
      var k = String(name || '').toLowerCase().replace(/\s+/g, ' ').trim();
      if (!k) return '';
      if (/^(worldwide|global|everywhere|many places|widespread)/.test(k)) return '**';
      return NAME_ISO[k] || NAME_ALIAS[k] || NAME_ALIAS[k.replace(/[^a-z ]/g, '').trim()] || '';
    }
    function countryName(code) { return code === '**' ? 'Worldwide' : ISO[code] ? ISO[code].name : code || ''; }
    // ISO2 → flag emoji from regional indicator symbols; '**' (worldwide) → 🌍
    function flag(code) {
      if (code === '**') return '🌍';
      if (!/^[A-Za-z]{2}$/.test(code || '')) return '🏳️';
      var c = code.toUpperCase();
      return String.fromCodePoint(0x1F1E6 + c.charCodeAt(0) - 65, 0x1F1E6 + c.charCodeAt(1) - 65);
    }
    // v1 "Brazil (Minas Gerais); USA (Arizona)" or v2 [['BR','Minas Gerais'], …] → [[iso, area, name]]
    function parseLoc(loc) {
      var out = [];
      if (Array.isArray(loc)) {
        loc.forEach(function (l) {
          if (!Array.isArray(l)) return;
          var code = String(l[0] || '').toUpperCase();
          out.push([code === '**' ? '**' : code, String(l[1] || ''), countryName(code)]);
        });
        return out;
      }
      var parts = [], depth = 0, cur = '';
      String(loc || '').split('').forEach(function (ch) {
        if (ch === '(') depth++; else if (ch === ')') depth = Math.max(0, depth - 1);
        if ((ch === ';' || ch === ',') && !depth) { parts.push(cur); cur = ''; } else cur += ch;
      });
      parts.push(cur);
      parts.forEach(function (part) {
        part = part.trim(); if (!part) return;
        var m = part.match(/^([^(]*?)\s*(?:\((.*)\))?\s*$/), nm = (m ? m[1] : part).trim(), area = m && m[2] ? m[2].trim() : '';
        var code = isoOfName(nm);
        if (code === '**') out.push(['**', area || 'Worldwide', 'Worldwide']);
        else if (code) out.push([code, area, countryName(code)]);
        else out.push(['', area ? nm + ' (' + area + ')' : nm, '']);
      });
      return out;
    }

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
    function splitSentences(s) {
      s = String(s || '').trim();
      if (!s) return [];
      var out = s.replace(/([.!?])\s+(?=[A-Z0-9“"(])/g, '$1\u0001').split('\u0001').map(function (x) { return x.trim(); }).filter(Boolean);
      return out.length ? out : [s];
    }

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
    var INHERIT = ['f', 'cs', 'h', 'sg', 'lu', 'tr', 'cl', 'st', 'hb', 'fm', 'fx', 'loc', 'cf', 'ca', 'mg', 'uv', 'fk', 'tf', 'fl', 'dp', 'tc', 'fs', 'fo', 'ag', 'vz'];
    // v1 data has no rs / sh: derive them from the rarity group until the v2 numbers land
    var RS_FALLBACK = [50, 10, 30, 50, 70, 90];
    var SH_FALLBACK = [5, 45, 18, 5, 1.2, 0.3];
    function range(v) {
      if (v == null || v === '') return null;
      if (Array.isArray(v)) return [Number(v[0]), Number(v[v.length - 1])];
      return [Number(v), Number(v)];
    }
    function streakCodes(st) {
      var s = String(st || '').toLowerCase(), out = {};
      if (/none|white|colorless|colourless/.test(s)) out.wht = 1;
      if (/red|scarlet|cherry/.test(s)) out.red = 1;
      if (/brown/.test(s)) out.brn = 1;
      if (/yellow|gold/.test(s)) out.yel = 1;
      if (/black|gray|grey|dark/.test(s)) out.blk = 1;
      if (/green/.test(s)) out.grn = 1;
      if (/blue/.test(s)) out.blu = 1;
      if (/orange/.test(s)) out.org = 1;
      if (/pink|lilac|purple|violet/.test(s)) out.pnk = 1;
      if (!Object.keys(out).length && s) out.wht = 1;
      return out;
    }
    var STRONG_FIZZ = { calcite: 1, aragonite: 1, limestone: 1, marble: 1, chalk: 1, travertine: 1, coral: 1, pearl: 1, 'onyx-marble': 1, orthoceras: 1, 'petoskey-stone': 1, 'septarian-nodule': 1, abalone: 1, 'mother-of-pearl': 1, cerussite: 1, azurite: 1, malachite: 1, azurmalachite: 1, 'ammonite': 1, 'fossil-coral': 1, shell: 1 };
    var WEAK_FIZZ = { dolomite: 1, rhodochrosite: 1, siderite: 1, smithsonite: 1, magnesite: 1 };
    // strongly birefringent: a line seen through the stone (or its back facets) looks doubled
    var DOUBLING = { calcite: 2, peridot: 1, zircon: 1, titanite: 1, sphene: 1, rhodochrosite: 1, cerussite: 1, siderite: 1, 'synthetic-moissanite': 1, moissanite: 1, rutile: 1, sinhalite: 1 };
    // feel: plastic, resin, amber, jet and wood warm up fast in the hand
    var WARM_IDS = /amber|copal|jet|plastic|resin|acrylic|bakelite|celluloid|lucite|polymer|ivory|bone|tagua|wood(?!.*petrified)/;

    function regionsOfLoc(locs) {
      var r = {};
      locs.forEach(function (l) {
        if (l[0] === '**') REGIONS.forEach(function (x) { r[x.id] = 1; });
        else if (ISO[l[0]]) ISO[l[0]].reg.forEach(function (x) { r[x] = 1; });
      });
      return r;
    }
    function deriveFo(e) {
      var pol = String(e.pol || '').toLowerCase(), out = {};
      var noPolish = /^(not|rarely|seldom|almost never)\b/.test(pol) || /too soft|too fragile|not cut|not polished|not tumbled/.test(pol);
      if (e.t !== 'syn' || /quartz|aura|bismuth/.test(e.id)) out.rw = 1;
      if (/tumbl/.test(pol)) out.tum = 1;
      if (/bead/.test(pol)) out.bd = 1;
      if (/facet|brilliant|step.cut/.test(pol) && !/rarely facet|seldom facet|not facet|too soft to facet/.test(pol)) out.fac = 1;
      if (/cabochon|\bcab/.test(pol)) out.cab = 1;
      if (/sphere/.test(pol)) out.sph = 1;
      if (/carv|palm|figur|egg/.test(pol)) out.crv = 1;
      if (/slab|slice/.test(pol)) out.slb = 1;
      if (/jewel|ring|pendant/.test(pol)) out.jw = 1;
      if (e.hb.indexOf('hex') >= 0 || e.hb.indexOf('pri') >= 0 || /point|tower|wand/.test(pol)) out.pt = 1;
      if (e.hb.indexOf('dru') >= 0 || e.hb.indexOf('geo') >= 0) { out.gd = 1; out.cl = 1; }
      if (e.hb.some(function (h) { return /cub|oct|dod|tab|bla|ndl|fib|rho|pyr/.test(h); })) out.cl = 1;
      if (noPolish) { out = { rw: 1, spc: 1 }; if (e.hb.indexOf('geo') >= 0 || e.hb.indexOf('dru') >= 0) out.cl = 1; }
      else if (e.t !== 'syn' && !out.tum && !out.fac && e.h && e.h[0] >= 3) out.tum = 1;
      if (!Object.keys(out).length) out.rw = 1;
      return Object.keys(out);
    }
    function uvCodes(e) {
      if (e.fl) return arr(e.fl);
      var s = String(e.uv || '').toLowerCase();
      if (!s) return null;
      var out = [];
      if (/red|pink/.test(s)) out.push('red');
      if (/orange|yellow|cream/.test(s)) out.push('yel');
      if (/green/.test(s)) out.push('grn');
      if (/blue|white|bluish/.test(s)) out.push('blu');
      if (/purple|violet|lilac/.test(s)) out.push('pur');
      if (!out.length && /none|inert|no fluor|not fluor/.test(s)) out.push('none');
      if (/usually none|often none|mostly none|weak|variable|sometimes/.test(s) && out.indexOf('none') < 0) out.push('none');
      return out.length ? out : null;
    }
    function cleaveKind(cl, hb) {
      var s = String(cl || '').toLowerCase(), out = {};
      if (/micaceous|sheet|one direction|1 direction|perfect basal|basal cleavage|peel|flakes|platy/.test(s) || hb.indexOf('shs') >= 0) out.sht = 1;
      if (/three directions|3 directions|cubic|rhombohedral|rhomb|octahedral|four directions|4 directions/.test(s)) out.blk = 1;
      if (/two directions|2 directions|prismatic/.test(s)) out.blk = out.blk || 0.6;
      if (/conchoidal|shell/.test(s)) out.shl = 1;
      if (/splinter|fibrous|hackly/.test(s)) out.spl = 1;
      if (/uneven|granular|earthy|crumbl|none|no cleavage/.test(s) && !out.shl) out.unv = 1;
      if (/no cleavage/.test(s) && !out.shl) out.shl = 0.4;
      if (!Object.keys(out).length) out.unv = 1;
      return out;
    }

    function build(raw) {
      var src = (raw && raw.entries) || [], byId = {}, list = [];
      src.forEach(function (r) { if (r && r.id && !byId[r.id]) byId[r.id] = r; });
      function chainGet(r, k) {
        var guard = 0, cur = r;
        while (cur && guard++ < 8) {
          if (own(cur, k) && cur[k] != null && cur[k] !== '') return cur[k];
          cur = cur.p ? byId[cur.p] : null;
        }
        return null;
      }
      var out = {};
      Object.keys(byId).forEach(function (id) {
        var r = byId[id], e = {}, rec = {}, k;
        for (k in r) if (own(r, k)) { e[k] = r[k]; rec[k] = r[k]; }
        INHERIT.forEach(function (k2) { if (e[k2] == null || e[k2] === '') { var v = chainGet(r, k2); if (v != null) { e[k2] = v; rec[k2] = v; } } });
        if (!rec.sw && r.p) { var psw = chainGet(r, 'sw'); if (psw) rec.sw = psw; }
        e.rec = rec;                 // merged record in data format (strings) — what the art renderer gets
        e.h = range(e.h); e.sg = range(e.sg);
        e.lu = arr(e.lu); e.tr = arr(e.tr); e.c = arr(e.c); e.pt = arr(e.pt); e.hb = arr(e.hb); e.fm = arr(e.fm);
        e.cf = arr(e.cf); e.lk = arr(e.lk); e.zo = arr(e.zo); e.vz = arr(e.vz); e.el = arr(e.el); e.pl = arr(e.pl); e.tf = arr(e.tf);
        e.ch = String(e.ch || '').split('').filter(function (x) { return /[RSPHTEC]/.test(x); });
        e.mg = Number(e.mg || 0); e.r = clamp(Number(e.r || 3) || 3, 1, 5); e.mc = !!e.mc; e.nw = !!e.nw;
        e.rsc = isFinite(e.rs) && e.rs !== null && e.rs !== '' ? clamp(Number(e.rs), 0, 100) : RS_FALLBACK[e.r];
        e.shp = isFinite(e.sh) && e.sh !== null && e.sh !== '' ? clamp(Number(e.sh), 0, 100) : SH_FALLBACK[e.r];
        e.v = e.v != null && isFinite(e.v) ? clamp(Math.round(Number(e.v)), 1, 5) : null;
        e.stc = streakCodes(e.st);
        e.locs = parseLoc(e.loc);
        e.places = e.locs.map(function (l) { return l[2] || l[1]; }).filter(Boolean);
        e.reg = regionsOfLoc(e.locs);
        e.isos = {}; e.locs.forEach(function (l) { if (l[0]) e.isos[l[0]] = 1; });
        e.fizz = STRONG_FIZZ[e.id] || STRONG_FIZZ[e.p] ? 2 : (WEAK_FIZZ[e.id] || WEAK_FIZZ[e.p] || /CO₃|CO3/.test(e.f || '')) ? 1 : 0;
        e.hist = Array.isArray(e.hi) ? e.hi.filter(Boolean).map(String) : splitSentences(e.hi);
        if (Array.isArray(e.mj)) { e.maj = e.mj.slice(); e.min = Array.isArray(e.mn) ? e.mn.slice() : []; }
        else {
          var mi = String(e.mi || '').split(/,|;/).map(function (s) { return s.trim(); }).filter(Boolean);
          e.maj = mi.slice(0, Math.min(3, mi.length)); e.min = mi.slice(3);
        }
        e.fos = e.fo ? arr(e.fo) : null;
        e.uvc = uvCodes(e);
        e.clv = cleaveKind(e.cl, e.hb);
        e.warm = e.tf.indexOf('wrm') >= 0 || WARM_IDS.test(e.id) || (e.sg && e.sg[1] < 1.85);
        out[e.id] = e; list.push(e);
      });
      list.forEach(function (e) { if (!e.fos) e.fos = deriveFo(e); e.foSet = {}; e.fos.forEach(function (x) { e.foSet[x] = 1; }); if (!e.rec.fo) e.rec.fo = e.fos.join(' '); });
      // children, root lineage, search keys
      var kids = {};
      list.forEach(function (e) {
        if (e.p && out[e.p]) (kids[e.p] = kids[e.p] || []).push(e.id);
      });
      list.forEach(function (e) {
        e.kids = kids[e.id] || [];
        var aliases = String(e.a || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
        var fkn = norm(e.fk);
        // trade / fake names: aliases that the fakes text also names, plus “quoted” names in it
        e.aliases = aliases.map(function (a) { var n = norm(a); return { n: a, fake: !!(n.length > 3 && fkn && (' ' + fkn + ' ').indexOf(' ' + n + ' ') >= 0) }; });
        e.trade = [];
        String(e.fk || '').replace(/[“"]([^”"]{3,32})[”"]/g, function (m, q) { if (!/[.!?]/.test(q) && q.split(' ').length <= 4) e.trade.push(q.trim()); return m; });
        var names = [e.n].concat(aliases).concat(e.trade).map(norm).filter(Boolean);
        var fakeN = {}; e.aliases.forEach(function (a) { if (a.fake) fakeN[norm(a.n)] = 1; }); e.trade.forEach(function (t) { fakeN[norm(t)] = 1; });
        e.keyFake = names.map(function (x, i) { return i > 0 && !!fakeN[x]; });
        e.sn = norm(e.n); e.keys = names; e.keysNs = names.map(function (x) { return x.replace(/ /g, ''); });
        e.toks = {}; names.forEach(function (n) { n.split(' ').forEach(function (t) { if (t.length > 1) e.toks[t] = 1; }); });
        var pn = e.p && out[e.p] ? norm(out[e.p].n) : '';
        e.weak = norm([pn, e.locs.map(function (l) { return l[2] + ' ' + l[1]; }).join(' '), e.maj.join(' '), e.min.join(' '), label('type', e.t),
          e.fm.map(function (f) { return label('formation', f); }).join(' '),
          e.ch.map(function (c) { return label('chakra', c) + ' chakra'; }).join(' '), e.zo.map(function (z) { return ZODIAC[z] || ''; }).join(' '),
          e.el.map(function (x) { return label('element', x); }).join(' ')].join(' '));
        e.wtoks = {}; e.weak.split(' ').forEach(function (t) { if (t.length > 2) e.wtoks[t] = 1; });
      });
      // wizard eligibility: not hidden, groups only when no eligible child species
      list.forEach(function (e) {
        e.wz = !e.nw;
        if (e.t === 'grp') e.wz = !e.kids.some(function (k) { return !out[k].nw; });
      });
      list.forEach(function (e) { e.wkids = e.kids.filter(function (k) { return out[k].wz; }).length; });
      list.forEach(function (e, i) { e.ix = i; });
      var diffs = {};
      ((raw && raw.diffs) || []).forEach(function (d) { if (d && d.length >= 3) diffs[pairKey(d[0], d[1])] = d[2]; });
      var countries = {};
      list.forEach(function (e) { Object.keys(e.isos).forEach(function (c) { if (c !== '**') countries[c] = (countries[c] || 0) + 1; }); });
      var clist = Object.keys(countries).sort(function (a, b) { return countryName(a).localeCompare(countryName(b)); }).map(function (c) { return { code: c, name: countryName(c), n: countries[c] }; });
      var D = { list: list, byId: out, diffs: diffs, countries: clist, v: (raw && raw.v) || 1 };
      prepColors(D);
      return D;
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
      // "heart chakra", "third eye chakra" … match the chakra list exactly
      var chm = qn.match(/^(.+?) chakra$/);
      if (chm) {
        var chk = CHAKRAS.filter(function (c) { return norm(c.label) === chm[1]; })[0];
        if (chk) return e.ch.indexOf(chk.id) >= 0 ? 60 + (e.ch.length === 1 ? 4 : 0) + (100 - e.rsc) * 0.015 + Math.log(1 + (e.shp || 0)) * 1.1 : 0;
      }
      // whole-phrase against names and aliases
      for (var i = 0; i < e.keys.length; i++) {
        var k = e.keys[i], kn = e.keysNs[i];
        var fk = e.keyFake[i] ? 14 : 0;   // trade/fraud names rank below the real stone
        if (k === qn || kn === qs) { s = Math.max(s, (i === 0 ? 120 : 105) - fk); continue; }
        if (k.indexOf(qn) === 0) s = Math.max(s, (i === 0 ? 92 : 80) - fk);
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
        if (two && e.weak.indexOf(two) >= 0 && two.length > 6) { sum += 0.6; j++; used++; continue; }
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
      if (s > 0) s += (100 - e.rsc) * 0.015 + Math.log(1 + (e.shp || 0)) * 1.1;   // gentle nudge toward familiar, common stones on ties
      return s;
    }
    function matchesFilters(e, f) {
      if (!f) return true;
      if (f.colors && f.colors.length && !f.colors.some(function (c) { return e.c.indexOf(c) >= 0; })) return false;
      if (f.types && f.types.length && f.types.indexOf(e.t) < 0) return false;
      if (f.rarity && f.rarity.length && f.rarity.indexOf(e.r) < 0) return false;
      if (f.value && f.value.length && f.value.indexOf(e.v) < 0) return false;
      if (f.rsMin != null && e.rsc < f.rsMin) return false;
      if (f.rsMax != null && e.rsc > f.rsMax) return false;
      if (f.systems && f.systems.length && f.systems.indexOf(e.cs) < 0) return false;
      if (f.chakras && f.chakras.length && !f.chakras.some(function (c) { return e.ch.indexOf(c) >= 0; })) return false;
      if (f.forms && f.forms.length && !f.forms.some(function (c) { return e.fm.indexOf(c) >= 0; })) return false;
      if (f.effects && f.effects.length && !f.effects.some(function (c) { return e.pt.indexOf(c) >= 0; })) return false;
      if (f.country && !e.isos[f.country] && !e.places.some(function (p) { return p === f.country; })) return false;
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
      { id: 'common', label: 'Most common first' }, { id: 'value', label: 'Most valuable first' }, { id: 'hard', label: 'Hardest first' },
      { id: 'soft', label: 'Softest first' }, { id: 'heavy', label: 'Heaviest first' }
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
        rare: function (a, b) { return b.e.rsc - a.e.rsc || b.e.r - a.e.r || a.e.n.localeCompare(b.e.n); },
        common: function (a, b) { return a.e.rsc - b.e.rsc || a.e.r - b.e.r || a.e.n.localeCompare(b.e.n); },
        value: function (a, b) { return (b.e.v || 0) - (a.e.v || 0) || b.e.rsc - a.e.rsc || a.e.n.localeCompare(b.e.n); },
        hard: function (a, b) { return hv(b.e, 1) - hv(a.e, 1) || a.e.n.localeCompare(b.e.n); },
        soft: function (a, b) { return hv(a.e, 0) - hv(b.e, 0) || a.e.n.localeCompare(b.e.n); },
        heavy: function (a, b) { return sv(b.e) - sv(a.e) || a.e.n.localeCompare(b.e.n); },
        rel: function (a, b) { return b.s - a.s || a.e.rsc - b.e.rsc || a.e.n.localeCompare(b.e.n); }
      };
      var cmp = by[sort] || by.rel;
      if ((!sort || sort === 'rel') && !qn) cmp = by.az;
      res.sort(cmp);
      return res;
    }
    function hv(e, i) { return e.h ? e.h[i] : (i ? -1 : 99); }
    function sv(e) { return e.sg ? e.sg[1] : 0; }

    // ---- detail helpers (pure) ---------------------------------------------------------------
    // Energy coordinates for the quadrant chart: the data's `en`, or a rough estimate from the
    // chakras and colors while the v2 numbers are missing (flagged `est`).
    var CH_Y = { R: -2, S: -1, P: -0.5, H: 0, T: 0.6, E: 1.5, C: 2 };
    var COL_X = { red: 1.6, org: 1.6, yel: 1.2, gld: 1.2, pnk: -0.4, grn: -0.6, tea: -1, blu: -1.4, pur: -1, wht: -0.6, clr: 0.2, blk: -0.4, gry: -0.6, brn: 0, slv: 0, cop: 1, mul: 0.5 };
    function energy(e) {
      if (Array.isArray(e.en) && e.en.length === 2 && isFinite(e.en[0]) && isFinite(e.en[1])) return { x: clamp(+e.en[0], -2, 2), y: clamp(+e.en[1], -2, 2), est: false };
      if (!e.ch.length && !e.maj.length) return null;
      var y = 0, x = 0;
      if (e.ch.length) y = e.ch.reduce(function (s, c) { return s + CH_Y[c]; }, 0) / e.ch.length;
      var cs = e.c.filter(function (c) { return COL_X[c] != null; });
      if (cs.length) x = cs.slice(0, 3).reduce(function (s, c) { return s + COL_X[c]; }, 0) / Math.min(3, cs.length);
      return { x: clamp(Math.round(x * 2) / 2, -2, 2), y: clamp(Math.round(y * 2) / 2, -2, 2), est: true };
    }
    function quadrantLabel(en) {
      if (!en) return '';
      var xs = en.x > 0.4 ? 'Energizing' : en.x < -0.4 ? 'Calming' : 'Balanced', ys = en.y > 0.4 ? 'uplifting' : en.y < -0.4 ? 'grounding' : 'centering';
      return xs + ' · ' + ys;
    }
    // Typical depth / temperature by formation type, used only when `dp` / `tc` are missing.
    var FM_DEPTH = { sed: [0, 0.5], eva: [0, 0.2], bio: [0, 0.1], oxi: [0, 0.3], plc: [0, 0.05], vol: [0, 2], hyd: [0.5, 5], peg: [2, 10], ign: [3, 25], met: [5, 30], imp: [0, 1] };
    var FM_TEMP = { sed: [10, 60], eva: [15, 50], bio: [5, 35], oxi: [10, 50], plc: [5, 30], vol: [700, 1200], hyd: [100, 450], peg: [400, 700], ign: [650, 1000], met: [300, 750], imp: [1000, 2500] };
    function depthInfo(e) {
      var dp = range(e.dp), tc = range(e.tc), approx = false;
      if (!dp || !tc) {
        var main = e.fm.filter(function (f) { return FM_DEPTH[f]; })[0];
        if (!main) return dp ? { dp: dp, tc: tc, approx: false } : null;
        if (!dp) { dp = FM_DEPTH[main].slice(); approx = true; }
        if (!tc) { tc = FM_TEMP[main].slice(); approx = true; }
      }
      return { dp: dp, tc: tc, approx: approx };
    }
    function steps(e) {
      if (Array.isArray(e.fs) && e.fs.length) return e.fs.map(function (s) {
        var m = String(s).match(/^([^:]{1,28}):\s*(.*)$/);
        return m ? { k: m[1].trim(), t: m[2].trim() } : { k: '', t: String(s) };
      });
      return null;
    }
    function fmtAge(ag) {
      var r = range(ag); if (!r) return '';
      function one(m) { return m >= 1000 ? (Math.round(m / 100) / 10) + ' billion' : m >= 1 ? Math.round(m) + ' million' : Math.round(m * 1000) + ' thousand'; }
      if (r[0] === r[1]) return one(r[0]) + ' years';
      var a = one(r[0]), b = one(r[1]), ua = a.split(' ')[1], ub = b.split(' ')[1];
      return (ua === ub ? a.split(' ')[0] : a) + '–' + b + ' years';
    }
    function valueText(v) { return v ? new Array(v + 1).join('$') : ''; }
    function rarityOf(score) { return score <= 20 ? 1 : score <= 40 ? 2 : score <= 60 ? 3 : score <= 80 ? 4 : 5; }


    // ---- identification wizard: color science ------------------------------------------------
    function hexRgb0(h) { h = String(h).replace('#', ''); if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join(''); var n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
    function hexLab(hex) {
      var c = hexRgb0(hex).map(function (v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
      var x = (c[0] * 0.4124 + c[1] * 0.3576 + c[2] * 0.1805) / 0.95047, y = c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722, z = (c[0] * 0.0193 + c[1] * 0.1192 + c[2] * 0.9505) / 1.08883;
      function f(t) { return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; }
      var fx = f(x), fy = f(y), fz = f(z);
      return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
    }
    // lightness counts less than hue: the same stone looks lighter or darker with the light
    function dLab(a, b) { var dl = (a[0] - b[0]) / 1.7, da = a[1] - b[1], db = a[2] - b[2]; return Math.sqrt(dl * dl + da * da + db * db); }
    // The wizard's color grid: shades people can match by eye, each tied to a color code.
    var SHADES = [
      { id: 'clear', label: 'Water-clear', hex: '#eaf2f6', c: 'clr' }, { id: 'white', label: 'Milky white', hex: '#f2f0ea', c: 'wht' },
      { id: 'cream', label: 'Cream', hex: '#ece0c4', c: 'wht' }, { id: 'lgray', label: 'Light gray', hex: '#c3c6ca', c: 'gry' },
      { id: 'dgray', label: 'Dark gray', hex: '#5c6066', c: 'gry' }, { id: 'black', label: 'Black', hex: '#1c1d20', c: 'blk' },
      { id: 'ppink', label: 'Pale pink', hex: '#f1c6d2', c: 'pnk' }, { id: 'pink', label: 'Hot pink', hex: '#dc4b84', c: 'pnk' },
      { id: 'peach', label: 'Peach', hex: '#f1b28e', c: 'org' }, { id: 'red', label: 'Red', hex: '#c42a20', c: 'red' },
      { id: 'brick', label: 'Brick red', hex: '#9a3123', c: 'red' }, { id: 'wine', label: 'Wine', hex: '#6c1626', c: 'red' },
      { id: 'orange', label: 'Orange', hex: '#e8741f', c: 'org' }, { id: 'honey', label: 'Honey', hex: '#cf8f1e', c: 'org' },
      { id: 'yellow', label: 'Yellow', hex: '#ebc832', c: 'yel' }, { id: 'lemon', label: 'Lemon', hex: '#efe46c', c: 'yel' },
      { id: 'tan', label: 'Tan', hex: '#c8aa82', c: 'brn' }, { id: 'brown', label: 'Brown', hex: '#7e502d', c: 'brn' },
      { id: 'dbrown', label: 'Dark brown', hex: '#47291a', c: 'brn' }, { id: 'olive', label: 'Olive', hex: '#7a7e2c', c: 'grn' },
      { id: 'lime', label: 'Apple green', hex: '#90c04c', c: 'grn' }, { id: 'mint', label: 'Mint', hex: '#b4dec2', c: 'grn' },
      { id: 'green', label: 'Green', hex: '#2f8b4f', c: 'grn' }, { id: 'forest', label: 'Forest green', hex: '#1e5836', c: 'grn' },
      { id: 'teal', label: 'Teal', hex: '#1d9790', c: 'tea' }, { id: 'aqua', label: 'Turquoise', hex: '#46c2c0', c: 'tea' },
      { id: 'sky', label: 'Sky blue', hex: '#a7cae9', c: 'blu' }, { id: 'blue', label: 'Blue', hex: '#2f62bf', c: 'blu' },
      { id: 'navy', label: 'Deep blue', hex: '#1a2c6a', c: 'blu' }, { id: 'lav', label: 'Lavender', hex: '#c2a6dc', c: 'pur' },
      { id: 'purple', label: 'Purple', hex: '#7743ad', c: 'pur' }, { id: 'violet', label: 'Deep violet', hex: '#43205e', c: 'pur' },
      { id: 'gold', label: 'Gold / brass', hex: '#c9a43a', c: 'gld' }, { id: 'silver', label: 'Silver / steel', hex: '#aab0b7', c: 'slv' },
      { id: 'copper', label: 'Copper', hex: '#b8693d', c: 'cop' }, { id: 'multi', label: 'Rainbow / many', hex: '', c: 'mul' }
    ];
    var SHADE = {}; SHADES.forEach(function (s, i) { s.ix = i; if (s.hex) s.lab = hexLab(s.hex); SHADE[s.id] = s; });
    var CODE_LAB = {}; COLORS.forEach(function (c) { if (c.id !== 'mul') CODE_LAB[c.id] = hexLab(c.hex); });
    var SWW = [0.4, 0.25, 0.12, 0.08, 0.05];
    function prepColors(D) {
      D.list.forEach(function (e) {
        var sw = (e.rec && e.rec.sw) || e.sw || [], codes = e.c.filter(function (c) { return CODE_LAB[c]; }), cols = [], i;
        var swOk = Array.isArray(sw) ? sw.filter(function (h) { return /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(h); }).slice(0, 5) : [];
        var swTot = 0; for (i = 0; i < swOk.length; i++) swTot += SWW[i];
        var wSw = swOk.length ? (codes.length ? 0.55 : 1) : 0, wC = codes.length ? 1 - wSw : 0;
        swOk.forEach(function (h, j) { cols.push({ lab: hexLab(h), w: wSw * SWW[j] / swTot }); });
        codes.forEach(function (c) { cols.push({ lab: CODE_LAB[c], w: wC / codes.length }); });
        e.cols = cols;
        e.multi = e.c.indexOf('mul') >= 0 || e.pt.indexOf('poc') >= 0 ? 1 : (e.pt.indexOf('iri') >= 0 || e.pt.indexOf('lab') >= 0 ? 0.4 : 0);
      });
    }
    function colorRaw(e, s) {
      if (s.c === 'mul') return e.multi ? 0.55 * e.multi + 0.02 : (e.c.length >= 5 && !e.wkids ? 0.04 : 0.01);
      var t = 0.002;
      for (var i = 0; i < e.cols.length; i++) { var d = dLab(s.lab, e.cols[i].lab) / 19; t += e.cols[i].w * Math.exp(-d * d); }
      return t;
    }
    function nearCode(e, code) {
      var lab = CODE_LAB[code]; if (!lab) return false;
      for (var i = 0; i < e.cols.length; i++) if (dLab(lab, e.cols[i].lab) < 24) return true;
      return false;
    }

    // ---- identification wizard: questions --------------------------------------------------
    var POLISHED = { tum: 1, slb: 1, bd: 1, fac: 1, jw: 1, crv: 1 };
    var RAWFORM = { rw: 1, pt: 1, cl: 1, gd: 1 };
    var LU_GROUP = { vit: 'g', ada: 'g', wax: 'w', grs: 'w', res: 'w', met: 'm', sbm: 'm', sil: 's', prl: 'p', dul: 'd' };
    var HARD_BINS = {
      a: { lo: 1, hi: 2.5, label: 'Fingernail scratches it' },
      b: { lo: 2.5, hi: 3.5, label: 'A copper coin scratches it' },
      c: { lo: 3.5, hi: 5.5, label: 'Steel scratches it' },
      d: { lo: 5.5, hi: 7, label: 'It scratches glass' },
      e: { lo: 7, hi: 10, label: 'It scratches quartz' }
    };
    function ctxOf(A) { return A && A.form && POLISHED[A.form] ? 'p' : 'r'; }
    function fmtNum(n) { return (Math.round(n * 100) / 100).toString(); }
    function fmtRange(r) { return !r ? '–' : r[0] === r[1] ? fmtNum(r[0]) : fmtNum(r[0]) + '–' + fmtNum(r[1]); }
    function lc(s) { return String(s).toLowerCase(); }
    function colorNames(e) { return e.c.map(function (c) { return lc(label('color', c)); }).join(', '); }
    function sgOfHeft(x) { return Math.exp(x / 100 * Math.log(8)); }
    function heftOfSg(sg) { return clamp(100 * Math.log(sg) / Math.log(8), 0, 100); }
    function priceOf(x) { return Math.pow(10, x / 100 * Math.log10(5000)); }
    var PRICE_T = [[1, 1], [5, 1.5], [30, 2.5], [150, 3.5], [1000, 4.5], [5000, 5.3]];
    function tierOfPrice(p) {
      var l = Math.log(Math.max(1, p));
      for (var i = 1; i < PRICE_T.length; i++) {
        var a = PRICE_T[i - 1], b = PRICE_T[i];
        if (p <= b[0] || i === PRICE_T.length - 1) { var t = (l - Math.log(a[0])) / (Math.log(b[0]) - Math.log(a[0])); return a[1] + clamp(t, 0, 1.3) * (b[1] - a[1]); }
      }
      return 5.3;
    }
    function fmtMoney(p) { return p >= 1000 ? '$' + (Math.round(p / 100) / 10).toString().replace(/\.0$/, '') + 'k' : '$' + (p >= 100 ? Math.round(p / 10) * 10 : p >= 20 ? Math.round(p) : Math.round(p * 2) / 2); }
    function patSet(e) {
      var s = {};
      e.pt.forEach(function (p, i) { s[p] = Math.max(s[p] || 0, 1 - 0.12 * i); });
      e.vz.forEach(function (v) {
        if (/^bands/.test(v)) s.bnd = Math.max(s.bnd || 0, 0.9);
        if (/^spots|speckled|^orb|^eye/.test(v)) s.spk = Math.max(s.spk || 0, 0.9);
        if (v === 'veined') s.vei = Math.max(s.vei || 0, 0.9);
        if (v === 'brecciated') s.brc = Math.max(s.brc || 0, 0.9);
        if (v === 'moss' || v === 'dendrite') s.den = Math.max(s.den || 0, 0.9);
        if (/^flash/.test(v)) s.lab = Math.max(s.lab || 0, 0.9);
        if (v === 'sheen-cat' || v === 'sheen-silk') s.chat = Math.max(s.chat || 0, 0.9);
        if (v === 'sheen-star') s.ast = Math.max(s.ast || 0, 0.9);
        if (/^glitter/.test(v)) s.avn = Math.max(s.avn || 0, 0.9);
        if (v === 'druzy') s.drz = Math.max(s.drz || 0, 0.9);
      });
      if (s.orb) s.spk = Math.max(s.spk || 0, s.orb);
      return s;
    }
    function texOf(e) {
      var t = {};
      e.tf.forEach(function (x) { if (x === 'sop') t.soapy = 1; if (x === 'rgh') t.gritty = 1; if (x === 'pwd') t.powdery = 1; if (x === 'cld') t.smooth = 1; if (x === 'wrm') t.waxy = 0.6; });
      if (Object.keys(t).length) return t;
      var h0 = e.h ? e.h[0] : 5;
      if (e.lu.indexOf('grs') >= 0 && h0 <= 3) t.soapy = 1;
      if (e.lu.indexOf('dul') >= 0 && h0 <= 2.5) t.powdery = 1;
      if (e.t === 'rck' || e.cs === 'agg' || e.hb.indexOf('gra') >= 0) { t.gritty = Math.max(t.gritty || 0, 0.8); t.smooth = Math.max(t.smooth || 0, 0.35); }
      if (e.lu.some(function (l) { return l === 'wax' || l === 'sil' || l === 'prl' || l === 'res'; })) t.waxy = Math.max(t.waxy || 0, 0.9);
      if (!Object.keys(t).length || e.lu.indexOf('vit') >= 0 || e.lu.indexOf('ada') >= 0 || e.lu.indexOf('met') >= 0) t.smooth = Math.max(t.smooth || 0, 1);
      return t;
    }
    var TEX_NEAR = { soapy: { waxy: 0.35 }, waxy: { soapy: 0.35, smooth: 0.3 }, smooth: { waxy: 0.3 }, gritty: { powdery: 0.3 }, powdery: { gritty: 0.3 } };
    function doublingOf(e, D) {
      var cur = e, g = 0;
      while (cur && g++ < 6) { if (DOUBLING[cur.id]) return DOUBLING[cur.id]; cur = cur.p && D ? D.byId[cur.p] : null; }
      return 0;
    }

    // Every question: kind single | multi | color | slider | sg | region. `raw(e, out, ctx, D)` is
    // an unnormalized likelihood of each outcome; the engine normalizes over `outs` and mixes in
    // `eps` (the chance the answer is simply wrong), so nothing ever drops to zero.
    function opt(id, l, s) { return { id: id, label: l, sub: s || '' }; }
    var Q = [
      { id: 'form', kind: 'single', modes: 'quick lab', eps: 0.04, title: 'What kind of piece is it?',
        tip: 'Pick what you are holding right now — it decides which questions make sense next.',
        opts: [opt('tum', 'Tumbled / polished', 'Smooth, shiny pebble'), opt('rw', 'Raw chunk', 'Rough, natural or broken'), opt('pt', 'Crystal point', 'Natural point or polished tower'),
          opt('cl', 'Cluster', 'Many crystals on a base'), opt('gd', 'Geode / druzy', 'Hollow, lined with crystals'), opt('slb', 'Slice / slab', 'Flat, cut and polished'),
          opt('bd', 'Bead', 'Drilled, round'), opt('fac', 'Faceted gem', 'Flat sparkling cut faces'), opt('jw', 'Jewelry', 'Set in a ring or pendant'), opt('crv', 'Sphere / carving', 'Palm stone, egg, figure')],
        map: { tum: 'tum cab', rw: 'rw spc', pt: 'pt', cl: 'cl spc', gd: 'gd', slb: 'slb', bd: 'bd', fac: 'fac', jw: 'jw fac cab bd', crv: 'sph crv' },
        raw: function (e, o) { var m = this.map[o].split(' '); for (var i = 0; i < m.length; i++) if (e.foSet[m[i]]) return 1; return 0.1; },
        why: function (e, a, v) { var l = lc(this.optLabel(a)); return v > 0 ? 'Commonly sold as ' + l : 'Rarely seen as ' + l; } },
      { id: 'color', kind: 'color', modes: 'quick lab', eps: 0.04, title: 'What is its main color?',
        tip: 'Look in daylight, next to white paper — not under a warm lamp. Pick the body color and ignore tiny specks.',
        outs: SHADES.map(function (s) { return s.id; }),
        raw: function (e, o) { return colorRaw(e, SHADE[o]); },
        why: function (e, a, v) { return v > 0.3 ? 'Color fits (' + colorNames(e) + ')' : 'Usually ' + colorNames(e); } },
      { id: 'color2', kind: 'multi', modes: 'quick lab', eps: 0.05, title: 'Any second or accent colors?', max: 3,
        tip: 'Bands, spots, veins or flashes in another color. Choose up to 3, or “Just one color”.',
        applies: function (A) { return A.color != null; },
        opts: ['wht', 'gry', 'blk', 'red', 'pnk', 'org', 'yel', 'brn', 'grn', 'blu', 'pur', 'gld'].map(function (c) { return opt(c, label('color', c).replace(' / brass', '')); }).concat([opt('none', 'Just one color')]),
        q: function (e, c) { return e.c.indexOf(c) >= 0 ? 0.42 : nearCode(e, c) ? 0.2 : 0.03; },
        pNone: function (e) { var n = e.c.filter(function (c) { return c !== 'mul'; }).length; return e.mc ? 0.06 : n <= 1 && !e.multi ? 0.6 : n <= 2 ? 0.35 : 0.2; },
        raw: function (e, o) { return o === 'none' ? this.pNone(e) : this.q(e, o); },
        set: function (e, S, A) {
          if (!S.length || S[0] === 'none') return this.pNone(e);
          var prim = A.color && SHADE[A.color] ? SHADE[A.color].c : '', L = 1, self = this;
          S.forEach(function (c) { if (c !== prim) L *= self.q(e, c); });
          e.c.forEach(function (c) { if (c !== prim && S.indexOf(c) < 0 && self.opts.some(function (o) { return o.id === c; })) L *= 0.8; });
          return L * (1 - this.pNone(e));
        },
        why: function (e, a, v) { return v > 0 ? 'Shows ' + colorNames(e) : 'Usually just ' + colorNames(e); } },
      { id: 'dist', kind: 'single', modes: 'quick lab', eps: 0.06, title: 'How is the color spread?',
        tip: 'Look at the whole stone. Bands are layers or rings; spots include eyes and freckles; zones are separate patches of color.',
        opts: [opt('sol', 'Solid / even', 'One even color'), opt('bnd', 'Bands or layers', 'Stripes, rings, lines'), opt('spk', 'Spots or speckles', 'Dots, eyes, flecks'),
          opt('vei', 'Veins or web', 'Thin lines through it'), opt('zon', 'Zones / patches', 'Separate areas of color'), opt('den', 'Moss or trees', 'Branching shapes'), opt('brc', 'Broken pieces', 'Angular fragments, mosaic')],
        raw: function (e, o) {
          var s = patSet(e), plain = ['bnd', 'spk', 'vei', 'zon', 'den', 'brc'].filter(function (p) { return s[p]; });
          if (o === 'sol') return s.sol ? Math.max(0.6, s.sol) : !plain.length ? 1 : 0.12;
          if (o === 'zon' && e.mc) return 0.9;
          return s[o] ? Math.max(0.5, s[o]) : 0.04;
        },
        why: function (e, a, v) { var p = e.pt.filter(function (x) { return !SPECIAL[x]; }); return v > 0 ? (a === 'sol' ? 'Usually evenly colored' : label('pattern', a) + ' are typical') : 'Usually ' + (p.length ? p.map(function (x) { return lc(label('pattern', x)); }).join(', ') : 'even'); } },
      { id: 'fx', kind: 'multi', modes: 'quick lab', eps: 0.02, title: 'Any light effects when you tilt it?', max: 3,
        tip: 'Turn it slowly under one light — a phone flashlight is ideal. Flashes and glows show at certain angles only.',
        opts: [opt('lab', 'Color flash', 'Blue/green/gold flash'), opt('poc', 'Rainbow fire', 'Moving spectral patches'), opt('adu', 'Floating glow', 'Soft bluish sheen'),
          opt('chat', 'Silky moving band', 'Cat’s-eye shimmer'), opt('ast', 'Star', 'Light rays cross'), opt('avn', 'Glitter inside', 'Tiny sparkling flakes'),
          opt('iri', 'Rainbow film', 'Oily surface rainbow'), opt('drz', 'Sugary sparkle', 'Crust of tiny crystals'), opt('cc', 'Changes color', 'In daylight vs lamp'),
          opt('ndl', 'Needles or hairs', 'Fine threads inside'), opt('inc', 'Inner shapes', 'Phantoms, clouds, bits'), opt('none', 'None of these')],
        QH: { lab: 0.8, poc: 0.85, adu: 0.7, chat: 0.75, ast: 0.5, avn: 0.65, iri: 0.6, drz: 0.5, cc: 0.35, ndl: 0.5, inc: 0.35 },
        QN: { lab: 0.01, poc: 0.008, adu: 0.015, chat: 0.02, ast: 0.005, avn: 0.03, iri: 0.02, drz: 0.03, cc: 0.01, ndl: 0.03, inc: 0.07 },
        q: function (e, p, ctx) { var s = patSet(e); if (!s[p]) return this.QN[p]; var h = this.QH[p] * Math.max(0.6, s[p]); return p === 'drz' && ctx === 'p' ? 0.15 : h; },
        raw: function (e, o, ctx) {
          if (o === 'none') { var L = 1, self = this; this.opts.forEach(function (x) { if (x.id !== 'none') L *= 1 - self.q(e, x.id, ctx); }); return L; }
          return this.q(e, o, ctx);
        },
        set: function (e, S, A) {
          var ctx = ctxOf(A), L = 1, self = this;
          this.opts.forEach(function (x) { if (x.id === 'none') return; var q = self.q(e, x.id, ctx); L *= S.indexOf(x.id) >= 0 ? q : 1 - q; });
          return L;
        },
        why: function (e, a, v) {
          var sp = e.pt.filter(function (x) { return SPECIAL[x]; });
          if (a[0] === 'none' || !a.length) return v > 0 ? 'No special light effect expected' : 'Usually shows ' + sp.map(function (x) { return lc(label('pattern', x)); }).join(', ');
          return v > 0 ? 'Known for ' + a.map(function (x) { return lc(label('pattern', x)); }).join(', ') : 'Doesn’t usually show ' + a.map(function (x) { return lc(label('pattern', x)); }).join(', ');
        } },
      { id: 'tr', kind: 'slider', modes: 'quick lab', eps: 0.05, title: 'How much light gets through?',
        tip: 'In a dim room, hold a phone flashlight right behind the stone and look at its thinnest edge.',
        min: 0, max: 100, step: 1, def: 50, bins: [0, 25, 50, 75, 100], ticks: ['Opaque', 'Edges glow', 'Translucent', 'Mostly clear', 'Clear'],
        A: { o: 3, tl: 50, t: 97 },
        raw: function (e, x) { if (!e.tr.length) return 1; var b = 0.01, self = this; e.tr.forEach(function (t) { var a = self.A[t]; if (a != null) { var d = (x - a) / 24; b = Math.max(b, Math.exp(-d * d)); } }); return b; },
        fmt: function (x) { return this.ticks[Math.round(x / 25)]; },
        why: function (e, a, v) { return 'Usually ' + e.tr.map(function (t) { return lc(label('trans', t)); }).join(' or '); } },
      { id: 'lu', kind: 'single', modes: 'quick lab', eps: 0.06, title: 'How does the surface shine?',
        tip: 'Tilt it under one light and watch the reflection. On a raw stone, look at a fresh broken face.',
        opts: [opt('vit', 'Glassy', 'Like a window'), opt('ada', 'Brilliant', 'Fiery, diamond-like'), opt('wax', 'Waxy / greasy', 'Like a candle or oiled'),
          opt('res', 'Resin / plastic', 'Like dried sap'), opt('met', 'Metallic', 'Like metal or a mirror'), opt('sil', 'Silky', 'Fine moving sheen'),
          opt('prl', 'Pearly', 'Soft shell-like glow'), opt('dul', 'Dull / earthy', 'No shine, like clay')],
        set0: { vit: ['vit'], ada: ['ada'], wax: ['wax', 'grs'], res: ['res'], met: ['met', 'sbm'], sil: ['sil'], prl: ['prl'], dul: ['dul'] },
        raw: function (e, o, ctx) {
          if (!e.lu.length) return 1;
          var S = this.set0[o], gs = e.lu.map(function (l) { return LU_GROUP[l]; }), metalE = gs.indexOf('m') >= 0, metalOnly = gs.every(function (g) { return g === 'm'; });
          var r;
          if (e.lu.some(function (l) { return S.indexOf(l) >= 0; })) r = o === 'met' && e.lu.indexOf('met') < 0 ? 0.7 : 1;
          else if (o === 'met' ? !metalE : metalOnly) r = 0.008;
          else if (gs.indexOf(LU_GROUP[S[0]]) >= 0) r = 0.3;
          else r = 0.05;
          if (ctx === 'p') { if (o === 'vit' && !metalOnly) r = Math.max(r, 0.6); if (o === 'dul') r *= 0.3; }
          return r;
        },
        why: function (e) { return 'Luster: ' + e.lu.map(function (l) { return lc(label('luster', l)); }).join(', '); } },
      { id: 'heft', kind: 'slider', modes: 'quick lab', eps: 0.08, title: 'How heavy does it feel for its size?',
        tip: 'Compare with a glass marble or a beach pebble of the same size. Bounce it gently in your palm.',
        min: 0, max: 100, step: 1, def: 47, bins: [0, 20, 35, 47, 60, 72, 85, 100], ticks: ['Feather-light', 'Light', 'Normal', 'Heavy', 'Like metal'], tickAt: [0, 30, 47, 67, 90],
        raw: function (e, x) {
          if (!e.sg) return 1;
          var lo = Math.log(e.sg[0]), hi = Math.log(e.sg[1]), t = Math.log(sgOfHeft(x)), d;
          if (x >= 97) d = Math.max(0, Math.log(7) - hi); else d = t < lo ? lo - t : t > hi ? t - hi : 0;
          d /= 0.21; return Math.exp(-d * d) + 0.01;
        },
        fmt: function (x) { var sg = sgOfHeft(x); return (x < 15 ? 'Feather-light' : x < 38 ? 'Light' : x < 57 ? 'Normal' : x < 78 ? 'Heavy' : 'Like metal') + ' · SG ≈ ' + (x >= 97 ? '7+' : (Math.round(sg * 10) / 10)); },
        why: function (e) { return 'Specific gravity ' + fmtRange(e.sg); } },
      { id: 'temp', kind: 'single', modes: 'quick lab', eps: 0.04, cost: 0.02, title: 'Touch it to your lip or cheek. How does it feel?',
        tip: 'Stone, glass and metal feel cold and stay cool for a moment. Amber, jet, plastic and resin feel warm almost at once.',
        opts: [opt('cold', 'Cold', 'Stays cool, like glass'), opt('warm', 'Warm', 'Warms fast, like plastic')],
        raw: function (e, o) { return e.warm ? (o === 'warm' ? 1 : 0.12) : (o === 'cold' ? 1 : 0.05); },
        why: function (e) { return e.warm ? 'Feels warm and light in the hand' : 'Feels cold like stone or glass'; } },
      { id: 'tex', kind: 'single', modes: 'quick lab', eps: 0.1, cost: 0.02, title: 'Run a finger over an unpolished part. It feels…',
        tip: 'Use a natural or broken surface, not a polished face.',
        applies: function (A) { return !!A.form && !POLISHED[A.form]; },
        opts: [opt('smooth', 'Smooth / glassy', 'Hard and slick'), opt('waxy', 'Waxy or silky', 'Soft sheen'), opt('soapy', 'Soapy / greasy', 'Slippery'), opt('gritty', 'Gritty / sandy', 'Like sandpaper'), opt('powdery', 'Powdery / chalky', 'Leaves dust')],
        raw: function (e, o) { var t = texOf(e), b = t[o] || 0; for (var k in t) if (TEX_NEAR[k] && TEX_NEAR[k][o]) b = Math.max(b, t[k] * TEX_NEAR[k][o]); return Math.max(b, 0.05); },
        why: function (e) { return 'Feels ' + Object.keys(texOf(e)).join(' or '); } },
      { id: 'shape', kind: 'single', modes: 'quick lab', eps: 0.06, title: 'Does it show natural crystal faces?',
        tip: 'Flat faces with straight edges that were not cut. Ignore broken surfaces. A magnifier helps.',
        applies: function (A) { return !!A.form && !!RAWFORM[A.form]; },
        opts: [opt('hex', 'Six-sided points', 'Columns ending in a point'), opt('cub', 'Cubes', 'Square boxes'), opt('oct', 'Double pyramids', 'Two pyramids base to base'),
          opt('dod', 'Little balls', '12–24 faces'), opt('pri', 'Long striated prisms', 'Grooved columns'), opt('tab', 'Plates or blades', 'Flat tablets'),
          opt('shs', 'Peeling sheets', 'Flakes peel off'), opt('ndl', 'Needles / fibers', 'Hair-like sprays'), opt('bot', 'Bubbly', 'Grape-like bumps'),
          opt('rho', 'Leaning boxes', 'Rhombs'), opt('dru', 'Sparkly crust', 'Tiny crystals on rock'), opt('geo', 'Hollow inside', 'Crystal-lined cavity'),
          opt('nod', 'Rounded nodule', 'No faces'), opt('msv', 'Lumpy mass', 'No clear shape'), opt('nug', 'Nugget or wire', 'Metal lump or branches')],
        set0: { tab: ['tab', 'bla'], ndl: ['ndl', 'fib'], msv: ['msv', 'gra', 'sta'], nug: ['nug', 'den'] },
        raw: function (e, o) {
          if (!e.hb.length) return 1;
          var S = this.set0[o] || [o];
          if (e.hb.some(function (h) { return S.indexOf(h) >= 0; })) return 1;
          if (o === 'msv') return 0.25;
          if (o === 'nod' && (e.t === 'rck' || e.hb.indexOf('msv') >= 0)) return 0.15;
          return 0.03;
        },
        why: function (e) { return 'Typical forms: ' + e.hb.map(function (x) { return lc(label('habit', x)); }).join(', '); } },
      { id: 'grain', kind: 'single', modes: 'quick lab', eps: 0.1, cost: 0.03, title: 'Up close, can you see separate grains?',
        tip: 'Use a magnifier or your phone camera zoomed in. Granite-like rocks show different grains; sandstone and marble look sugary.',
        applies: function (A) { return A.form !== 'fac' && !(A.tr != null && A.tr > 70); },
        opts: [opt('coarse', 'Yes, coarse grains', 'Different minerals, like granite'), opt('fine', 'Fine and sugary', 'Tiny sparkly grains'), opt('none', 'No, smooth and even', 'One uniform material')],
        raw: function (e, o) {
          var p;
          if (e.t === 'rck' || e.cs === 'agg') p = { coarse: 0.5, fine: 0.4, none: 0.1 };
          else if (e.hb.indexOf('gra') >= 0 || e.pt.indexOf('avn') >= 0) p = { coarse: 0.1, fine: 0.6, none: 0.3 };
          else if (e.cs === 'amo' || e.hb.indexOf('bot') >= 0) p = { coarse: 0.03, fine: 0.07, none: 0.9 };
          else if (e.hb.indexOf('msv') >= 0) p = { coarse: 0.12, fine: 0.3, none: 0.58 };
          else p = { coarse: 0.08, fine: 0.12, none: 0.8 };
          return p[o];
        },
        why: function (e) { return e.t === 'rck' || e.cs === 'agg' ? 'A rock: a mix of grains' : 'One uniform material'; } },
      { id: 'size', kind: 'single', modes: 'quick lab', eps: 0.1, cost: 0.12, title: 'About how big is it?',
        opts: [opt('xs', 'Under 2 cm', 'Fingertip'), opt('s', '2–5 cm', 'Coin to egg'), opt('m', '5–10 cm', 'Palm-sized'), opt('l', 'Over 10 cm', 'Bigger than a hand')],
        raw: function (e, o) {
          var p = { xs: 0.7, s: 1, m: 0.8, l: 0.4 };
          if (e.v >= 4 && e.foSet.fac) p = { xs: 1, s: 0.6, m: 0.2, l: 0.08 };
          else if (e.rsc >= 75) p = { xs: 1, s: 0.8, m: 0.4, l: 0.15 };
          else if (e.foSet.gd || e.foSet.cl) p = { xs: 0.4, s: 0.8, m: 1, l: 0.8 };
          return p[o];
        },
        why: function (e, a, v) { return v >= 0 ? 'Size fits' : 'Seldom found that size'; } },
      { id: 'src', kind: 'single', modes: 'quick lab', eps: 0.02, unnorm: true, title: 'Where did it come from?',
        tip: 'Shops sell a predictable mix of stones; things found outdoors are mostly common local rocks.',
        opts: [opt('shop', 'Crystal or gift shop', 'Bins, metaphysical store'), opt('online', 'Online', 'Marketplace, social media'), opt('show', 'Rock & gem show', 'Dealer, collector'),
          opt('jewelry', 'Jewelry store', 'Or a piece of jewelry'), opt('outdoors', 'Found it outdoors', 'Beach, creek, trail'), opt('gift', 'Gift / not sure', '')],
        raw: function (e, o) {
          var spcOnly = e.foSet.spc && !e.foSet.tum && !e.foSet.fac && !e.foSet.cab;
          switch (o) {
            case 'shop': return spcOnly ? 0.3 : 1;
            case 'online': return 1;
            case 'show': return 0.6 + 0.6 * e.rsc / 100;
            case 'jewelry': return e.foSet.jw || e.foSet.fac || e.foSet.cab || e.foSet.bd ? 1 : 0.12;
            case 'outdoors': return e.t === 'syn' || e.fm.indexOf('syn') >= 0 ? 0.004 : (Math.pow(1 - e.rsc / 100, 1.5) + 0.02) / (0.25 + e.shp / 100);
          }
          return 1;
        },
        why: function (e, a, v) {
          if (a === 'outdoors') return v > 0 ? 'Common in nature' : e.t === 'syn' ? 'Man-made — not found outdoors' : 'Rarely found in the wild';
          if (a === 'jewelry') return v > 0 ? 'Used in jewelry' : 'Seldom used in jewelry';
          if (a === 'show') return v > 0 ? 'A collector’s stone' : 'More of a shop stone';
          return v >= 0 ? 'Common in shops' : 'Seldom sold in shops';
        } },
      { id: 'region', kind: 'region', modes: 'quick lab', eps: 0.05, title: 'Where did you find it?',
        tip: 'Pick the area, or choose a country below for a closer match.',
        applies: function (A) { return A.src === 'outdoors'; },
        opts: REGIONS.map(function (r) { return opt(r.id, r.label); }),
        raw: function (e, o) {
          if (!e.locs.length) return 0.3;
          if (/^ISO:/.test(o)) { var c = o.slice(4); return e.isos[c] ? 1 : e.isos['**'] ? 0.5 : ISO[c] && ISO[c].reg.some(function (r) { return e.reg[r]; }) ? 0.3 : 0.04; }
          return e.reg[o] ? 1 : 0.05;
        },
        why: function (e, a, v) { var w = /^ISO:/.test(a) ? countryName(a.slice(4)) : regionLabel(a); return v > 0 ? 'Found in ' + w : 'Not known from ' + w; } },
      { id: 'price', kind: 'slider', modes: 'quick lab', eps: 0.08, cost: 0.05, title: 'About what did it cost?',
        tip: 'For this piece. Skip if it was a gift or you don’t remember.',
        applies: function (A) { return A.src !== 'outdoors'; },
        min: 0, max: 100, step: 1, def: 30, bins: [0, 20, 40, 60, 80, 100], ticks: ['$1', '$5', '$30', '$150', '$1k', '$5k+'], tickAt: [0, 19, 40, 59, 81, 100],
        raw: function (e, x, ctx, D, A) {
          if (!e.v) return 1;
          var d = tierOfPrice(priceOf(x)) - e.v, big = A && (A.form === 'cl' || A.form === 'gd' || A.form === 'crv' || A.size === 'l');
          var sg = d < 0 ? 1.0 : big ? 2 : 1.5;
          return Math.exp(-d * d / (2 * sg * sg)) + 0.02;
        },
        fmt: function (x) { return fmtMoney(priceOf(x)) + (x >= 99 ? '+' : ''); },
        why: function (e) { return e.v ? 'Typical value ' + valueText(e.v) + (e.vp ? ' — ' + e.vp : '') : 'Price varies'; } },
      { id: 'mag', kind: 'single', modes: 'quick', eps: 0.02, title: 'Does a fridge magnet stick to it?',
        tip: 'Hold an ordinary fridge magnet against it. For a faint pull, hang the magnet on a thread and bring the stone close.',
        opts: [opt('strong', 'Sticks firmly', 'Clearly attracted'), opt('weak', 'Slight tug', 'Only a hanging magnet moves'), opt('none', 'Nothing', 'No pull at all')],
        raw: function (e, o) { return { 2: { strong: 0.9, weak: 0.09, none: 0.01 }, 1: { strong: 0.06, weak: 0.4, none: 0.54 }, 0: { strong: 0.004, weak: 0.03, none: 0.966 } }[e.mg][o]; },
        why: function (e) { return e.mg === 2 ? 'Strongly magnetic' : e.mg === 1 ? 'Weakly magnetic' : 'Not magnetic'; } },
      { id: 'magS', kind: 'single', modes: 'lab', eps: 0.02, title: 'Strong magnet test',
        tip: 'Use a small neodymium (rare-earth) magnet. Float a light stone on a bottle cap in water and bring the magnet close: weakly magnetic stones drift toward it.',
        opts: [opt('strong', 'Strong pull', 'It jumps to the magnet'), opt('weak', 'Weak pull', 'Drifts or drags toward it'), opt('none', 'Nothing', 'No reaction')],
        raw: function (e, o) { return { 2: { strong: 0.9, weak: 0.09, none: 0.01 }, 1: { strong: 0.15, weak: 0.75, none: 0.1 }, 0: { strong: 0.004, weak: 0.05, none: 0.946 } }[e.mg][o]; },
        why: function (e) { return e.mg === 2 ? 'Strongly magnetic' : e.mg === 1 ? 'Weakly magnetic (rare-earth magnet)' : 'Not magnetic'; } },
      { id: 'uv', kind: 'single', modes: 'quick lab', eps: 0.06, cost: 0.06, costQuick: 0.35, optional: true, title: 'Under a UV flashlight, does it glow?',
        tip: 'Use a longwave (365 nm) UV light in a dark room. Skip if you don’t have one — it’s optional.',
        opts: [opt('none', 'No glow', 'Stays dark'), opt('red', 'Red / pink', ''), opt('yel', 'Orange / yellow', ''), opt('grn', 'Green', ''), opt('blu', 'Blue / white', ''), opt('pur', 'Purple / violet', '')],
        raw: function (e, o) { if (!e.uvc) return 1; return e.uvc.indexOf(o) >= 0 ? 1 : 0.04; },
        why: function (e) { return 'Fluorescence: ' + (e.uv || 'variable'); } },
      { id: 'hard', kind: 'single', modes: 'lab', eps: 0.025, cost: 0.04, destructive: true, title: 'Scratch test — what happened?',
        tip: 'Test in this order and stop at the first thing that scratches it (wipe: a real scratch is a groove, not a powder line): fingernail → copper coin → steel knife → then try to scratch glass with the stone.',
        warn: 'Leaves a mark. Use a hidden spot or skip on polished, cut or valuable stones; scratch away from your hands.',
        opts: [opt('a', 'Fingernail scratches it', 'Under 2.5'), opt('b', 'Coin scratches it', 'Fingernail doesn’t (≈3)'), opt('c', 'Steel scratches it', 'Coin doesn’t (3.5–5.5)'), opt('d', 'It scratches glass', 'Steel can’t (5.5–7)'), opt('e', 'It scratches quartz', 'Harder than 7')],
        raw: function (e, o) {
          if (!e.h) return 1;
          var b = HARD_BINS[o], gap = Math.max(0, b.lo - e.h[1], e.h[0] - b.hi);
          return gap === 0 ? 1 : gap <= 0.5 ? 0.4 : gap <= 1 ? 0.08 : 0.006;
        },
        why: function (e) { return 'Hardness ' + fmtRange(e.h); } },
      { id: 'streak', kind: 'single', modes: 'lab', eps: 0.03, cost: 0.08, destructive: true, title: 'What color is its streak?',
        tip: 'Rub a hidden corner firmly across the unglazed back of a ceramic tile (or a mug’s bottom ring) and wipe the line with a finger. Stones harder than ~7 leave no streak: pick “White / none”.',
        warn: 'Leaves a tiny scuff. Skip on polished or valuable stones.',
        opts: [opt('wht', 'White / none', 'Colorless or no mark'), opt('red', 'Red / red-brown', 'Rust or brick'), opt('brn', 'Brown / yellow-brown', 'Coffee, mustard'), opt('yel', 'Yellow', ''),
          opt('blk', 'Black / dark gray', 'Pencil-lead'), opt('grn', 'Green', ''), opt('blu', 'Blue', ''), opt('org', 'Orange', ''), opt('pnk', 'Pink / lilac', '')],
        raw: function (e, o) { if (!e.st) return 1; return e.stc[o] ? 1 : 0.02; },
        why: function (e) { return 'Streak: ' + (e.st || 'unknown'); } },
      { id: 'fizz', kind: 'single', modes: 'lab', eps: 0.02, cost: 0.06, destructive: true, title: 'Does a drop of acid make it fizz?',
        tip: 'One drop of white vinegar (or dilute hydrochloric acid, with gloves) on a rough hidden spot. Watch with a magnifier for bubbles, then rinse.',
        warn: 'Acid etches soft stones. Never on pearls, coral, polished calcite or marble.',
        opts: [opt('strong', 'Fizzes right away', 'Lots of bubbles'), opt('weak', 'Only a little', 'Slow bubbles, or only on powder'), opt('none', 'No fizz', 'Nothing happens')],
        raw: function (e, o) { return [{ strong: 0.01, weak: 0.03, none: 0.96 }, { strong: 0.15, weak: 0.6, none: 0.25 }, { strong: 0.85, weak: 0.12, none: 0.03 }][e.fizz][o]; },
        why: function (e) { return e.fizz === 2 ? 'A carbonate — fizzes in acid' : e.fizz === 1 ? 'Fizzes weakly (or only as powder)' : 'Not a carbonate — no fizz'; } },
      { id: 'sgm', kind: 'sg', modes: 'lab', eps: 0.03, cost: 0.55, title: 'Measure its specific gravity',
        tip: 'Kitchen scale: 1) weigh the stone dry (A). 2) Put a cup of water on the scale and tare it. 3) Hang the stone on a thread fully under water, touching nothing — the reading is B. SG = A ÷ B. Works best for stones over ~20 g.',
        bins: [1.05, 1.3, 1.6, 1.9, 2.2, 2.45, 2.6, 2.7, 2.85, 3.0, 3.2, 3.5, 3.8, 4.1, 4.5, 5.0, 5.6, 6.5, 7.5, 9, 12, 16, 19],
        raw: function (e, x) { if (!e.sg) return 1; var d = x < e.sg[0] ? e.sg[0] - x : x > e.sg[1] ? x - e.sg[1] : 0, s = Math.max(0.07, 0.045 * x); return Math.exp(-(d / s) * (d / s) / 2) + 0.005; },
        fmt: function (x) { return 'SG ' + (Math.round(x * 100) / 100); },
        why: function (e) { return 'Specific gravity ' + fmtRange(e.sg); } },
      { id: 'dbl', kind: 'single', modes: 'lab', eps: 0.05, cost: 0.02, title: 'Look through it at a line on paper. Is the line doubled?',
        tip: 'Put the stone on a printed word or a pen line and look straight down; turn the stone slowly. Strong double refraction shows two copies (calcite). A loupe shows doubled back facets in some gems.',
        applies: function (A) { return A.tr != null && A.tr >= 60; },
        opts: [opt('yes', 'Yes, I see two', 'Doubled line or facets'), opt('no', 'No, just one', '')],
        raw: function (e, o, ctx, D) { var d = doublingOf(e, D), p = d === 2 ? 0.8 : d === 1 ? 0.45 : 0.03; return o === 'yes' ? p : 1 - p; },
        why: function (e, a, v) { return v > 0 && a === 'yes' ? 'Strong double refraction' : a === 'yes' ? 'Shouldn’t show doubling' : 'No obvious doubling expected'; } },
      { id: 'cleave', kind: 'single', modes: 'lab', eps: 0.08, cost: 0.06, title: 'How do its broken edges look?',
        tip: 'Look at an existing chip or broken face (don’t break it on purpose).',
        applies: function (A) { return !A.form || !!RAWFORM[A.form]; },
        opts: [opt('sht', 'Peels in thin sheets', 'Like mica or a book'), opt('blk', 'Flat steps / blocks', 'Breaks into boxes or rhombs'), opt('shl', 'Curved, shell-like', 'Smooth like broken glass'), opt('spl', 'Splintery / fibrous', 'Like wood'), opt('unv', 'Rough and uneven', 'Grainy, crumbly')],
        raw: function (e, o) { return Math.max(e.clv[o] || 0, 0.06); },
        why: function (e) { return e.cl ? 'Breaks: ' + e.cl : 'Breaks unevenly'; } }
    ];
    var QBY = {};
    Q.forEach(function (q, i) {
      q.ix = i; QBY[q.id] = q;
      if (!q.outs) q.outs = q.opts ? q.opts.map(function (o) { return o.id; }) : q.bins;
      q.oix = {}; q.outs.forEach(function (o, j) { q.oix[o] = j; });
      q.optLabel = function (a) { var o = (this.opts || []).filter(function (x) { return x.id === a; })[0]; return o ? o.label : String(a); };
      q.inMode = {}; q.modes.split(' ').forEach(function (m) { q.inMode[m] = 1; });
    });
    var PINNED = ['form', 'color', 'src'];
    var DESTRUCTIVE = { hard: 1, streak: 1, fizz: 1 };
    var LAB_ONLY = Q.filter(function (q) { return !q.inMode.quick; }).map(function (q) { return q.id; });

    function applies(q, A) { return !q.applies || q.applies(A); }
    function hasAns(v) { return v != null && v !== '' && !(Array.isArray(v) && !v.length); }
    // P(outcome | e) over q.outs, normalized and mixed with eps; cached per entry, question, context
    function qdist(q, e, ctx, D, A) {
      var key = q.id + ctx + (q.id === 'price' ? (A && (A.form === 'cl' || A.form === 'gd' || A.form === 'crv' || A.size === 'l') ? 'b' : 's') : '');
      var c = e._qd || (e._qd = {});
      if (c[key]) return c[key];
      var n = q.outs.length, v = new Float64Array(n), s = 0, i;
      for (i = 0; i < n; i++) { v[i] = Math.max(1e-9, q.raw(e, q.outs[i], ctx, D, A)); s += v[i]; }
      for (i = 0; i < n; i++) v[i] = (1 - q.eps) * v[i] / s + q.eps / n;
      c[key] = v;
      return v;
    }
    // likelihood of the given answer for entry e
    function like(q, e, a, A, D) {
      var ctx = ctxOf(A);
      if (q.kind === 'multi') {
        var S = (Array.isArray(a) ? a : [a]).filter(Boolean);
        return Math.max(1e-6, q.set(e, S, A)) * (1 - q.eps) + q.eps * 0.05;
      }
      if (q.kind === 'slider' || q.kind === 'sg') {
        var x = Number(a), vals = q.bins, s = 0;
        for (var i = 0; i < vals.length; i++) s += q.raw(e, vals[i], ctx, D, A);
        return (1 - q.eps) * q.raw(e, x, ctx, D, A) / s + q.eps / vals.length;
      }
      if (q.unnorm) return q.raw(e, a, ctx, D, A) + q.eps;
      if (q.kind === 'region' && /^ISO:/.test(a)) {
        var t = 0; for (var j = 0; j < q.outs.length; j++) t += q.raw(e, q.outs[j], ctx, D, A);
        return (1 - q.eps) * q.raw(e, a, ctx, D, A) / Math.max(1e-6, t) + q.eps / q.outs.length;
      }
      var d = qdist(q, e, ctx, D, A), k = q.oix[a];
      return k == null ? 1 : d[k];
    }
    function nOuts(q) { return q.kind === 'multi' ? q.opts.length : q.outs.length; }

    // prior: how often people hold this stone (sh), lightly adjusted by rarity (rs);
    // a generic parent with named varieties only wins when answers can’t split them
    function prior(e) { return (e.shp + 0.3) * Math.exp(-0.012 * e.rsc) * (e.wkids ? 0.45 : 1); }
    function regionLabel(id) { for (var i = 0; i < REGIONS.length; i++) if (REGIONS[i].id === id) return REGIONS[i].label; return id; }

    function answeredList(A) {
      var out = [];
      Q.forEach(function (q) { if (hasAns(A[q.id]) && applies(q, A)) out.push(q); });
      return out;
    }
    function answered(A) { return answeredList(A || {}).length; }
    function familyKey(D, e) { if (e.wkids) return e.id; var p = e.p && D.byId[e.p]; return p && p.wz && (e.t === 'var' || p.t !== 'grp') ? p.id : e.id; }

    function posterior(D, A) {
      A = A || {};
      var qs = answeredList(A), res = [], max = -Infinity;
      D.list.forEach(function (e) {
        if (!e.wz) return;
        var lp = Math.log(prior(e));
        for (var i = 0; i < qs.length; i++) lp += Math.log(like(qs[i], e, A[qs[i].id], A, D));
        res.push({ e: e, lp: lp });
        if (lp > max) max = lp;
      });
      var z = 0;
      res.forEach(function (r) { r.w = Math.exp(r.lp - max); z += r.w; });
      res.forEach(function (r) { r.p = r.w / z; });
      res.sort(function (a, b) { return b.p - a.p || a.e.rsc - b.e.rsc; });
      return { res: res, qs: qs };
    }
    function entropy(ps) { var h = 0; for (var i = 0; i < ps.length; i++) if (ps[i] > 0) h -= ps[i] * Math.log2(ps[i]); return h; }
    // Expected information gain (bits) of asking q over the current candidates.
    function eig(q, cand, A, D) {
      var ctx = ctxOf(A), n = q.outs.length, P = new Float64Array(n), H = 0, i, j, k;
      var dists = cand.map(function (c) { return qdist(q, c.e, ctx, D, A); });
      var H0 = entropy(cand.map(function (c) { return c.p; }));
      for (j = 0; j < n; j++) for (i = 0; i < cand.length; i++) P[j] += cand[i].p * dists[i][j];
      for (j = 0; j < n; j++) {
        if (P[j] <= 0) continue;
        var h = 0;
        for (i = 0; i < cand.length; i++) { k = cand[i].p * dists[i][j] / P[j]; if (k > 0) h -= k * Math.log2(k); }
        H += P[j] * h;
      }
      return H0 - H;
    }
    function candidatesOf(post) {
      var out = [], cum = 0;
      for (var i = 0; i < post.res.length && out.length < 150; i++) { var r = post.res[i]; out.push(r); cum += r.p; if (cum > 0.999 && out.length >= 8) break; }
      var s = out.reduce(function (t, r) { return t + r.p; }, 0);
      return out.map(function (r) { return { e: r.e, p: r.p / s }; });
    }
    // Which question to ask next (null = done). `skip` holds questions the user passed on.
    function nextQuestion(D, A, mode, skip, post) {
      mode = mode === 'lab' ? 'lab' : 'quick'; skip = skip || {}; A = A || {};
      var open = Q.filter(function (q) { return q.inMode[mode] && !hasAns(A[q.id]) && !skip[q.id] && applies(q, A); });
      if (!open.length) return null;
      for (var i = 0; i < PINNED.length; i++) { var pq = QBY[PINNED[i]]; if (open.indexOf(pq) >= 0) return { q: pq, gain: 1, pinned: true }; }
      post = post || posterior(D, A);
      var cand = candidatesOf(post), top = cand[0] ? cand[0].p : 0, n = answered(A);
      if ((n >= 5 && top >= (mode === 'lab' ? 0.92 : 0.88)) || (n >= 3 && top >= 0.97)) return null;
      var best = null;
      open.forEach(function (q) {
        var g = eig(q, cand, A, D), cost = mode === 'quick' && q.costQuick != null ? q.costQuick : (q.cost || 0);
        var s = g - cost;
        if (!best || s > best.s) best = { q: q, gain: g, s: s };
      });
      if (!best || best.s < 0.02) return null;
      return best;
    }

    function explain(q, e, a, D, A, lk) {
      var v = Math.log(lk * nOuts(q));
      if (q.unnorm) v = Math.log(lk / (q.id === 'src' && a === 'outdoors' ? 1 : 0.6));
      return { q: q.id, v: v, t: q.why(e, a, v, D, A) };
    }
    function scoreEntry(D, e, A) {
      A = A || {};
      var lp = Math.log(prior(e)), why = [], hard = 0;
      answeredList(A).forEach(function (q) {
        var lk = like(q, e, A[q.id], A, D);
        lp += Math.log(lk);
        var w = explain(q, e, A[q.id], D, A, lk);
        if (w.v <= -2.3) hard++;
        why.push(w);
      });
      return { e: e, s: lp, why: why, hard: hard };
    }
    function identify(D, A, opts) {
      A = A || {}; opts = opts || {};
      var post = posterior(D, A), res = post.res, lim = opts.limit || 12;
      var ranked = res.slice(0, lim).map(function (r) { var s = scoreEntry(D, r.e, A); s.p = r.p; return s; });
      var candidates = 0;
      res.forEach(function (r) { if (r.p > 1e-5) { var bad = 0; post.qs.forEach(function (q) { if (Math.log(like(q, r.e, A[q.id], A, D) * nOuts(q)) <= -2.3 && !q.unnorm) bad++; }); if (!bad) candidates++; } });
      // families: group the leaders by their parent species / group
      var fam = {}, order = [];
      res.slice(0, 80).forEach(function (r) {
        var k = familyKey(D, r.e);
        if (!fam[k]) { fam[k] = { key: k, head: D.byId[k], p: 0, members: [] }; order.push(fam[k]); }
        fam[k].p += r.p; fam[k].members.push({ e: r.e, p: r.p });
      });
      order.sort(function (a, b) { return b.p - a.p; });
      var families = order.slice(0, opts.families || 6);
      var leader = null;
      if (families.length) {
        var F = families[0], m0 = F.members[0];
        // the generic parent leads only when the answers can't tell its varieties apart
        if (F.head && F.head.wkids && F.members.length >= 3 && m0.p / F.p < 0.42 && F.p > 0.3) leader = { e: F.head, p: F.p, generic: true, best: m0 };
        else leader = { e: m0.e, p: m0.p, generic: false };
      }
      var nq = opts.mode ? nextQuestion(D, A, opts.mode, opts.skip, post) : null;
      return { ranked: ranked, families: families, leader: leader, candidates: candidates, total: res.length, answered: post.qs.length,
        next: nq ? nq.q.id : null, gain: nq ? nq.gain : 0, done: !!opts.mode && !nq };
    }
    // Which unanswered test would best separate the given stones (for "how to tell apart").
    function bestTest(D, list, A, mode) {
      var cand = list.map(function (x) { return { e: x.e || x, p: x.p || 1 / list.length }; }), s = cand.reduce(function (t, c) { return t + c.p; }, 0);
      cand.forEach(function (c) { c.p /= s; });
      var best = null;
      Q.forEach(function (q) {
        if (!q.inMode[mode || 'lab'] || hasAns((A || {})[q.id]) || q.kind === 'multi' || q.unnorm || PINNED.indexOf(q.id) >= 0) return;
        var g = eig(q, cand, A || {}, D);
        if (!best || g > best.g) best = { q: q, g: g };
      });
      return best && best.g > 0.15 ? best.q : null;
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
      var sameFam = a.p === b.id || b.p === a.id || (a.p && a.p === b.p);
      if (sameFam && !note) {
        var ca = a.c.filter(function (c) { return b.c.indexOf(c) < 0; }), cb = b.c.filter(function (c) { return a.c.indexOf(c) < 0; });
        if (ca.length || cb.length) out.push('Color: ' + a.n + ' is ' + colorNames(a) + '; ' + b.n + ' is ' + colorNames(b) + '.');
        var pa = a.pt.filter(function (p) { return b.pt.indexOf(p) < 0; }), pb = b.pt.filter(function (p) { return a.pt.indexOf(p) < 0; });
        if (pa.length) out.push('Pattern: ' + a.n + ' shows ' + pa.map(function (p) { return lc(label('pattern', p)); }).join(', ') + '.');
        if (pb.length) out.push('Pattern: ' + b.n + ' shows ' + pb.map(function (p) { return lc(label('pattern', p)); }).join(', ') + '.');
      }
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
      if (a.mg !== b.mg && Math.max(a.mg, b.mg) >= 1) out.push('Magnet: ' + (a.mg > b.mg ? a.n : b.n) + (Math.max(a.mg, b.mg) === 2 ? ' sticks to a magnet; ' : ' is pulled by a strong magnet; ') + (a.mg > b.mg ? b.n : a.n) + ' isn’t.');
      var sk = Object.keys(a.stc).join(), sk2 = Object.keys(b.stc).join();
      if (a.st && b.st && sk !== sk2 && !(a.stc.wht && b.stc.wht)) out.push('Streak: ' + a.n + ' leaves ' + a.st + '; ' + b.n + ' leaves ' + b.st + '.');
      if ((a.fizz === 2) !== (b.fizz === 2)) out.push('Vinegar: ' + (a.fizz === 2 ? a.n : b.n) + ' fizzes in a drop of vinegar; ' + (a.fizz === 2 ? b.n : a.n) + ' doesn’t.');
      if (a.warm !== b.warm) out.push('Touch: ' + (a.warm ? a.n : b.n) + ' feels warm and light; ' + (a.warm ? b.n : a.n) + ' feels cold.');
      var spa = a.pt.filter(function (p) { return SPECIAL[p] && b.pt.indexOf(p) < 0; }), spb = b.pt.filter(function (p) { return SPECIAL[p] && a.pt.indexOf(p) < 0; });
      if (!sameFam && spa.length) out.push('Look: ' + a.n + ' can show ' + spa.map(function (p) { return lc(label('pattern', p)); }).join(', ') + '.');
      if (!sameFam && spb.length) out.push('Look: ' + b.n + ' can show ' + spb.map(function (p) { return lc(label('pattern', p)); }).join(', ') + '.');
      if (!out.length) out.push(sameFam ? 'Same material — the difference is the name and look in the trade; compare color and pattern with photos.' : 'They are very similar by eye; a gemologist’s refractive index or specific gravity test is the reliable way to tell them apart.');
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
        if (!st.rarest || e.rsc > st.rarest.rsc || (e.rsc === st.rarest.rsc && e.n < st.rarest.n)) st.rarest = e;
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
      SYSTEMS: SYSTEMS, CHAKRAS: CHAKRAS, ELEMENTS: ELEMENTS, ZODIAC: ZODIAC, ZODIAC_SYM: ZODIAC_SYM, PLANETS: PLANETS, RARITY: RARITY,
      VALUE: VALUE, VALUE_HINT: VALUE_HINT, FORMS_SOLD: FORMS_SOLD, CARE: CARE, REGIONS: REGIONS, SORTS: SORTS, FORMS: FORMS, ISO: ISO,
      HARD_BINS: HARD_BINS, MAP: MAP, SPECIAL: SPECIAL, SHADES: SHADES, SHADE: SHADE, QUESTIONS: Q, Q: QBY, PINNED: PINNED,
      DESTRUCTIVE: DESTRUCTIVE, LAB_ONLY: LAB_ONLY,
      label: label, norm: norm, lev: lev, build: build, lineage: lineage, search: search, searchScore: searchScore, matchesFilters: matchesFilters,
      flag: flag, countryName: countryName, parseLoc: parseLoc, isoOfName: isoOfName, splitSentences: splitSentences,
      energy: energy, quadrantLabel: quadrantLabel, depthInfo: depthInfo, steps: steps, fmtAge: fmtAge, valueText: valueText, rarityOf: rarityOf,
      identify: identify, posterior: posterior, nextQuestion: nextQuestion, scoreEntry: scoreEntry, like: like, prior: prior, applies: applies,
      bestTest: bestTest, familyKey: familyKey, distinguish: distinguish, fmtRange: fmtRange, regionLabel: regionLabel, answered: answered,
      sgOfHeft: sgOfHeft, heftOfSg: heftOfSg, priceOf: priceOf, tierOfPrice: tierOfPrice, fmtMoney: fmtMoney, hexLab: hexLab,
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
  var DATA_URL = Cade.asset('crystals-data.js'), ART_URL = Cade.asset('crystals-art.js'), IMG_BASE = Cade.asset('img/');
  var PANEL_ID = 'crystals-panel';
  var TITLE = '💎 Crystals';
  var PREFS_KEY = 'cade-crystals-prefs', SHADOW_KEY = 'cade-crystals-shadow', WIZ_KEY = 'cade-crystals-wizard2';
  var RAINBOW = 'conic-gradient(#e33,#fd3,#3c6,#39f,#a3f,#e33)';
  var MAJ_HUES = ['#7c3aed', '#0d9488', '#db2777', '#d97706', '#2563eb', '#16a34a'];

  var D = null, dataLoading = null, blob = null, coll = null, P = null;
  var prefs = { tab: 'cat', sort: 'rel', view: 'pol', f: {}, col: 'main' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 1800); } catch (e) {} }
  function haptic(ms) { try { if (Cade.haptic) Cade.haptic(ms); } catch (e) {} }
  function sget(k) { try { return Cade.store.get(k); } catch (e) { return null; } }
  function sset(k, v) { try { Cade.store.set(k, v); } catch (e) {} }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function money(n) { return n == null ? '' : '$' + (Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); }
  function colorBg(c) { return c === 'mul' ? RAINBOW : Model.MAP.color[c] ? Model.MAP.color[c].hex : '#888'; }

  function loadPrefs() {
    try {
      var p = JSON.parse(sget(PREFS_KEY) || 'null');
      if (!p) return;
      if (/^(cat|wiz|col|chart)$/.test(p.tab)) prefs.tab = p.tab;
      if (Model.SORTS.some(function (s) { return s.id === p.sort; })) prefs.sort = p.sort;
      if (p.view === 'raw' || p.view === 'pol') prefs.view = p.view;
      if (p.f && typeof p.f === 'object') prefs.f = p.f;
      if (typeof p.col === 'string') prefs.col = p.col;
      if (p.cf && typeof p.cf === 'object') prefs.cf = p.cf;
    } catch (e) {}
  }
  function savePrefs() { sset(PREFS_KEY, JSON.stringify(prefs)); }

  // ---- data, art and photo scripts ----------------------------------------------------------
  function loadScript(url, onload, onerror) {
    var s = document.createElement('script');
    s.src = url; s.async = true;
    s.onload = onload; s.onerror = onerror || function () {};
    document.head.appendChild(s);
  }
  var extrasAsked = false;
  function loadExtras() {
    if (extrasAsked) return; extrasAsked = true;
    if (!window.__cadeCrystalArt) loadScript(ART_URL, function () { try { if (art() && art().clearCache) art().clearCache(); } catch (e) {} repaintArt(); });
  }
  function loadData() {
    loadExtras();
    if (D) return Promise.resolve();
    if (window.__cadeCrystalsData) { D = Model.build(window.__cadeCrystalsData); return Promise.resolve(); }
    if (dataLoading) return dataLoading;
    dataLoading = new Promise(function (resolve, reject) {
      loadScript(DATA_URL, function () { try { D = Model.build(window.__cadeCrystalsData); resolve(); } catch (e) { dataLoading = null; reject(e); } },
        function () { dataLoading = null; reject(new Error('load failed')); });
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

  // ---- stone art: crystals-art.js canvases, SVG swatches until it loads ----------------------
  function art() { var a = window.__cadeCrystalArt; return a && typeof a.render === 'function' ? a : null; }
  var svgCache = {};
  function swatch(e, kind, size) {
    var k = e.id + '|' + kind + '|' + size;
    if (!svgCache[k]) { var sp = Model.swatchParams(e); svgCache[k] = kind === 'raw' ? Model.svgRaw(sp, size) : Model.svgPolished(sp, size); }
    return svgCache[k];
  }
  // A placeholder that paints itself when it scrolls into view.
  function artBox(e, mode, size, cls) {
    return '<span class="cy-sw' + (cls ? ' ' + cls : '') + '" data-art="' + e.id + '" data-am="' + (mode === 'raw' ? 'raw' : 'pol') + '" data-as="' + size + '"></span>';
  }
  function paintOne(el) {
    var e = D && D.byId[el.getAttribute('data-art')]; if (!e) return;
    var mode = el.getAttribute('data-am'), size = +el.getAttribute('data-as') || 48, A = art();
    // Studio photo first (img/<id>-raw|pol.webp); the generated art is the fallback.
    if (!el.hasAttribute('data-nophoto')) {
      el.setAttribute('data-painted', 'photo');
      var im = new Image();
      im.className = 'cy-img'; im.alt = ''; im.decoding = 'async'; im.draggable = false;
      im.width = size; im.height = size; im.setAttribute('aria-hidden', 'true');
      im.onerror = function () { if (!el.isConnected) return; el.setAttribute('data-nophoto', '1'); paintOne(el); };
      im.src = IMG_BASE + e.id + '-' + (mode === 'raw' ? 'raw' : 'pol') + '.webp';
      el.innerHTML = ''; el.appendChild(im);
      return;
    }
    el.setAttribute('data-painted', A ? 'art' : 'svg');
    if (A) {
      try {
        var dpr = Math.min(2, window.devicePixelRatio || 1), src = A.render(e.rec, mode, size, dpr);
        if (src && src.width) {
          var cv = document.createElement('canvas');
          cv.width = src.width; cv.height = src.height;
          cv.style.width = size + 'px'; cv.style.height = size + 'px';
          cv.getContext('2d').drawImage(src, 0, 0);
          cv.setAttribute('aria-hidden', 'true');
          el.innerHTML = ''; el.appendChild(cv);
          return;
        }
      } catch (x) { /* fall back to the swatch */ }
    }
    el.innerHTML = swatch(e, mode, size);
  }
  function paintArt(root) {
    if (!root) return;
    var els = root.querySelectorAll('[data-art]:not([data-painted])');
    if (!els.length) return;
    if (!P.io && window.IntersectionObserver) {
      P.io = new IntersectionObserver(function (ents) {
        ents.forEach(function (en) { if (en.isIntersecting) { P.io.unobserve(en.target); paintOne(en.target); } });
      }, { rootMargin: '240px 0px' });
    }
    [].forEach.call(els, function (el) { if (P.io) P.io.observe(el); else paintOne(el); });
  }
  function repaintArt() {
    if (!P || !P.root) return;
    [].forEach.call(P.root.querySelectorAll('[data-painted]'), function (el) { el.removeAttribute('data-painted'); });
    paintArt(P.root);
  }

  // ---- small shared renderers ----------------------------------------------------------------
  function rarityPill(e, long) {
    return '<span class="cy-rpill r' + e.r + '" title="' + esc(Model.RARITY[e.r] + ' · rarity score ' + e.rsc + ' of 100') + '"><i style="width:' + Math.max(6, e.rsc) + '%"></i><b class="cy-num">' + (long ? esc(Model.RARITY[e.r]) + ' · ' : '') + e.rsc + '</b></span>';
  }
  function valueTag(e, long) {
    if (!e.v) return '';
    return '<span class="cy-val" title="' + esc(Model.VALUE[e.v] + (e.vp ? ' — ' + e.vp : ' — ' + Model.VALUE_HINT[e.v])) + '"><b>' + Model.valueText(e.v) + '</b><s>' + Model.valueText(5 - e.v) + '</s>' + (long ? ' <span>' + esc(Model.VALUE[e.v]) + '</span>' : '') + '</span>';
  }
  function typeLine(e) {
    var t = Model.label('type', e.t), p = e.p && D.byId[e.p];
    if (!p) return t;
    if (e.t === 'var') return 'Variety of ' + p.n;
    if (p.t === 'grp' && e.t === 'min') return p.n + ' group';
    return t + ' · ' + p.n;
  }
  function link(e, extra) { return '<button type="button" class="cy-ilink" data-open="' + e.id + '">' + esc(e.n) + (extra || '') + '</button>'; }
  function dots(e, n) { return e.c.slice(0, n || 4).map(function (c) { return '<i class="cy-dot sm" style="background:' + colorBg(c) + '"></i>'; }).join(''); }

  // =========================================================================
  // Shell
  // =========================================================================
  function shellHtml() {
    return '<div class="cy-root" tabindex="-1">' +
      '<div class="cy-top"><div class="cy-tabs" role="tablist">' +
      '<button type="button" class="cy-tab" data-tab="cat" role="tab">Catalog</button>' +
      '<button type="button" class="cy-tab" data-tab="wiz" role="tab">Identify</button>' +
      '<button type="button" class="cy-tab" data-tab="chart" role="tab">Chart</button>' +
      '<button type="button" class="cy-tab" data-tab="col" role="tab">Collection</button>' +
      '</div></div>' +
      '<div class="cy-view cy-vcat"></div><div class="cy-view cy-vwiz"></div><div class="cy-view cy-vchart"></div><div class="cy-view cy-vcol"></div>' +
      '<div class="cy-sheet" tabindex="-1" hidden></div>' +
      '<div class="cy-lb" hidden></div>' +
      '<input type="file" class="cy-file" accept="application/json,.json" hidden>' +
      '</div>';
  }
  function renderTab() {
    P.root.setAttribute('data-tab', P.tab);
    [].forEach.call(P.root.querySelectorAll('.cy-tab'), function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === P.tab); b.setAttribute('aria-selected', b.getAttribute('data-tab') === P.tab); });
    P.vcat.hidden = P.tab !== 'cat'; P.vwiz.hidden = P.tab !== 'wiz'; P.vcol.hidden = P.tab !== 'col'; P.vchart.hidden = P.tab !== 'chart';
    if (P.tab === 'cat') { if (!P.catBuilt) buildCat(); else renderList(); }
    else if (P.tab === 'wiz') renderWiz();
    else if (P.tab === 'chart') { if (!P.chartBuilt) buildChart(); else renderChart(); }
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
    ['colors', 'types', 'rarity', 'value', 'systems', 'chakras', 'forms', 'effects'].forEach(function (k) { if (F[k] && F[k].length) n += F[k].length; });
    if (F.country) n++; if (F.hMin != null || F.hMax != null) n++; if (F.owned) n++; if (F.rsMin != null || F.rsMax != null) n++;
    return n;
  }
  function chipGroup(key, items, fn) {
    var sel = f()[key] || [];
    return items.map(function (x) {
      var on = sel.indexOf(x.id) >= 0;
      return '<button type="button" class="cy-chip' + (on ? ' on' : '') + '" data-fk="' + key + '" data-fv="' + esc(x.id) + '" aria-pressed="' + on + '">' + (fn ? fn(x) : '') + esc(x.label) + '</button>';
    }).join('');
  }
  function rsLabel() { var F = f(); return (F.rsMin != null ? F.rsMin : 0) + '–' + (F.rsMax != null ? F.rsMax : 100); }
  function renderFilterPanel() {
    var box = P.vcat.querySelector('.cy-fpanel'), F = f();
    var hopts = '<option value="">any</option>' + [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10].map(function (v) { return '<option value="' + v + '">' + v + '</option>'; }).join('');
    box.innerHTML =
      '<div class="cy-fg"><div class="cy-ml">Color</div><div class="cy-fw">' + chipGroup('colors', Model.COLORS, function (c) { return '<i class="cy-dot" style="background:' + colorBg(c.id) + '"></i>'; }) + '</div></div>' +
      '<div class="cy-fg"><div class="cy-ml">Value</div><div class="cy-fw">' + chipGroup('value', [1, 2, 3, 4, 5].map(function (v) { return { id: v, label: Model.valueText(v) }; })) + '</div></div>' +
      '<div class="cy-fg"><div class="cy-ml">Rarity group</div><div class="cy-fw">' + chipGroup('rarity', [1, 2, 3, 4, 5].map(function (r) { return { id: r, label: Model.RARITY[r] }; })) + '</div></div>' +
      '<div class="cy-fg"><div class="cy-ml">Rarity score <b class="cy-rsl cy-num">' + rsLabel() + '</b></div><div class="cy-dual">' +
      '<input type="range" min="0" max="100" step="5" class="cy-range" data-rs="rsMin" aria-label="Minimum rarity score" value="' + (F.rsMin != null ? F.rsMin : 0) + '">' +
      '<input type="range" min="0" max="100" step="5" class="cy-range" data-rs="rsMax" aria-label="Maximum rarity score" value="' + (F.rsMax != null ? F.rsMax : 100) + '"></div>' +
      '<div class="cy-dualx"><span>common</span><span>very rare</span></div></div>' +
      '<div class="cy-fg"><div class="cy-ml">Hardness (Mohs)</div><div class="cy-fw cy-hrow">from <select class="cy-select" data-h="hMin">' + hopts + '</select> to <select class="cy-select" data-h="hMax">' + hopts + '</select></div></div>' +
      '<div class="cy-fg"><div class="cy-ml">Type</div><div class="cy-fw">' + chipGroup('types', Model.TYPES) + '</div></div>' +
      '<div class="cy-fg"><div class="cy-ml">Optical effect & pattern</div><div class="cy-fw">' + chipGroup('effects', Model.PATTERNS.filter(function (p) { return p.id !== 'sol'; })) + '</div></div>' +
      '<div class="cy-fg"><div class="cy-ml">Chakra</div><div class="cy-fw">' + chipGroup('chakras', Model.CHAKRAS, function (c) { return '<i class="cy-dot" style="background:' + c.hex + '"></i>'; }) + '</div></div>' +
      '<div class="cy-fg"><div class="cy-ml">How it formed</div><div class="cy-fw">' + chipGroup('forms', Model.FORMATIONS) + '</div></div>' +
      '<div class="cy-fg"><div class="cy-ml">Crystal system</div><div class="cy-fw">' + chipGroup('systems', Model.SYSTEMS) + '</div></div>' +
      '<div class="cy-fg"><div class="cy-ml">Where found</div><div class="cy-fw"><select class="cy-select cy-country" aria-label="Country"><option value="">Anywhere</option>' +
      D.countries.map(function (c) { return '<option value="' + esc(c.code) + '">' + Model.flag(c.code) + ' ' + esc(c.name) + ' (' + c.n + ')</option>'; }).join('') + '</select>' +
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
    (F.value || []).forEach(function (c) { chip(Model.valueText(c), 'value', c); });
    (F.types || []).forEach(function (c) { chip(Model.label('type', c), 'types', c); });
    (F.rarity || []).forEach(function (c) { chip(Model.RARITY[c], 'rarity', c); });
    if (F.rsMin != null || F.rsMax != null) chip('Rarity ' + rsLabel(), 'rs');
    (F.effects || []).forEach(function (c) { chip(Model.label('pattern', c), 'effects', c); });
    (F.chakras || []).forEach(function (c) { chip(Model.label('chakra', c) + ' chakra', 'chakras', c); });
    (F.forms || []).forEach(function (c) { chip(Model.label('formation', c), 'forms', c); });
    (F.systems || []).forEach(function (c) { chip(Model.label('system', c), 'systems', c); });
    if (F.country) chip(Model.flag(F.country) + ' ' + Model.countryName(F.country), 'country');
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
    if (F.country && !Model.ISO[F.country] && F.country !== '**') delete F.country;   // stale v1 country name
    return F;
  }
  function rowHtml(e, owned, wish, mode) {
    return '<button type="button" class="cy-row" role="listitem" data-open="' + e.id + '">' + artBox(e, mode, 48) +
      '<span class="cy-rmain"><span class="cy-rn">' + esc(e.n) + (owned[e.id] ? ' <span class="cy-own" title="In your collection">●</span>' : '') + (wish[e.id] ? ' <span class="cy-wish" title="On your wishlist">♡</span>' : '') + '</span>' +
      '<span class="cy-rs">' + esc(typeLine(e)) + ' · ' + dots(e) + '</span></span>' +
      '<span class="cy-rmeta">' + (valueTag(e) || '<span class="cy-val"></span>') + rarityPill(e) + '</span></button>';
  }
  function renderList(more) {
    if (!P || !P.catBuilt) return;
    renderChips();
    var res = Model.search(D, P.q || '', currentFilters(), prefs.sort);
    P.res = res;
    if (!more) P.shown = 60;
    var owned = Model.ownedMap(coll, 'own'), wish = Model.ownedMap(coll, 'wish'), mode = prefs.view === 'raw' ? 'raw' : 'pol';
    var h = '';
    res.slice(0, P.shown).forEach(function (r) { h += rowHtml(r.e, owned, wish, mode); });
    if (!res.length) h = '<div class="cy-empty">No stones match. Try fewer filters or a different spelling.</div>';
    if (res.length > P.shown) h += '<button type="button" class="cy-btn cy-more" data-act="more">Show more (' + (res.length - P.shown) + ' left)</button>';
    var list = P.vcat.querySelector('.cy-list');
    list.innerHTML = h;
    paintArt(list);
    P.vcat.querySelector('.cy-cn').textContent = res.length === D.list.length ? res.length + ' stones' : res.length + ' of ' + D.list.length;
    [].forEach.call(P.vcat.querySelectorAll('[data-view]'), function (b) { b.classList.toggle('on', b.getAttribute('data-view') === mode); });
  }
  function toggleFilter(key, val) {
    var F = f(); if (key === 'rarity' || key === 'value') val = Number(val);
    var a = (F[key] || []).slice(), i = a.indexOf(val);
    if (i >= 0) a.splice(i, 1); else a.push(val);
    F[key] = a; savePrefs();
  }

  // =========================================================================
  // Detail sheet
  // =========================================================================
  function openSheet(html, cls, keepScroll) {
    var top = P.sheet.scrollTop;
    P.sheet.className = 'cy-sheet ' + (cls || '');
    P.sheet.innerHTML = html; P.sheet.hidden = false; P.sheet.scrollTop = keepScroll ? top : 0;
    P.root.classList.add('cy-sheet-open');
    paintArt(P.sheet);
    try { P.sheet.focus({ preventScroll: true }); } catch (e) {}
  }
  function closeSheet() {
    if (!P) return;
    closeLightbox();
    P.sheet.hidden = true; P.sheet.innerHTML = ''; P.detail = null; P.root.classList.remove('cy-sheet-open');
    if (P.tab === 'cat') renderList(true); else if (P.tab === 'col') renderCol(); else if (P.tab === 'wiz') renderWiz(); else if (P.tab === 'chart') renderChart();
    try { P.root.focus({ preventScroll: true }); } catch (e) {}
  }
  function factRow(k, v) { return v ? '<div class="cy-fact"><dt>' + esc(k) + '</dt><dd>' + v + '</dd></div>' : ''; }
  function section(title, body, id, icon) { return body ? '<section class="cy-sec"' + (id ? ' data-sec="' + id + '"' : '') + '><h3 class="cy-sh">' + (icon ? '<span aria-hidden="true">' + icon + '</span>' : '') + esc(title) + '</h3>' + body + '</section>' : ''; }
  function p(text) { return text ? '<p>' + esc(text) + '</p>' : ''; }
  // The studio photos now paint the hero itself (paintOne), so there is no separate photo strip.
  function photosOf() { return []; }
  function creditHtml(ph) {
    var url = 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(String(ph.file).replace(/ /g, '_'));
    return '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(ph.author || 'Wikimedia Commons') + (ph.lic ? ' · ' + esc(ph.lic) : '') + '</a>';
  }
  function heroHtml(e, view) {
    var photos = photosOf(e);
    var h = '<div class="cy-hero' + (photos.length ? '' : ' solo') + '"><div class="cy-dart"><div class="cy-big" data-raw="' + (view === 'raw') + '">' + artBox(e, view, 200, 'cy-bigart') + '</div>' +
      '<div class="cy-seg"><button type="button" data-dview="raw" class="' + (view === 'raw' ? 'on' : '') + '">Raw</button><button type="button" data-dview="pol" class="' + (view !== 'raw' ? 'on' : '') + '">Polished</button></div>' +
      '<div class="cy-cap">' + esc(view === 'raw' ? (e.raw || '') : (e.pol || '')) + '</div></div>';
    if (photos.length) {
      h += '<div class="cy-photos">' + photos.map(function (ph, i) {
        return '<figure class="cy-ph"><button type="button" class="cy-phb" data-photo="' + i + '" aria-label="Enlarge ' + esc(ph.label.toLowerCase()) + ' photo"><img loading="lazy" decoding="async" alt="' + esc(e.n + ' — ' + ph.label.toLowerCase()) + '" src="' + esc(ph.src) + '"></button>' +
          '<figcaption><b>' + esc(ph.label) + '</b> ' + creditHtml(ph) + '</figcaption></figure>';
      }).join('') + '</div>';
    }
    return h + '</div>';
  }
  function alsoHtml(e) {
    if (!e.aliases.length && !e.trade.length) return '';
    var seen = {}, items = [];
    // hide misspellings (kept for search) and "<name> geode"-style form names
    var nm = e.sn, nk = nm.replace(/ /g, '');
    function typo(k) { var kk = k.replace(/ /g, ''); return kk === nk || (kk.length >= 5 && Model.lev(kk, nk, 3) <= (kk.length >= 7 ? 3 : 2)) || (k.indexOf(nm + ' ') === 0) || /\b(stone|crystal|rock|gem)$/.test(k) && k.indexOf(nm) >= 0; }
    e.aliases.forEach(function (a) { var k = Model.norm(a.n); if (!seen[k] && (a.fake || !typo(k))) { seen[k] = 1; items.push(a); } });
    e.trade.forEach(function (t) { var k = Model.norm(t); if (!seen[k] && k !== e.sn) { seen[k] = 1; items.push({ n: t, fake: true }); } });
    items.sort(function (a, b) { return (a.fake ? 1 : 0) - (b.fake ? 1 : 0); });
    return '<div class="cy-also"><span class="cy-ml">Also called</span>' + items.slice(0, 14).map(function (a) {
      return a.fake ? '<span class="cy-aka fake" title="Trade or imitation name — see Fakes & treatments">⚠ ' + esc(a.n) + '</span>' : '<span class="cy-aka">' + esc(a.n) + '</span>';
    }).join('') + '</div>';
  }
  function badgesHtml(e) {
    var par = e.p && D.byId[e.p];
    var h = '<div class="cy-badges">' + rarityPill(e, true) + (e.v ? '<span class="cy-badge cy-bval" title="' + esc(e.vp || Model.VALUE_HINT[e.v]) + '">' + valueTag(e, true) + '</span>' : '') +
      (e.h ? '<span class="cy-badge cy-bh" title="Mohs hardness">H <b class="cy-num">' + Model.fmtRange(e.h) + '</b></span>' : '') +
      '<span class="cy-badge">' + esc(Model.label('type', e.t)) + '</span>' +
      (par ? '<button type="button" class="cy-badge cy-bfam" data-open="' + par.id + '">' + esc(par.n) + ' family ›</button>' : '') +
      (e.cf.indexOf('tox') >= 0 ? '<span class="cy-badge warn">Toxic</span>' : '') + (e.cf.indexOf('rad') >= 0 ? '<span class="cy-badge warn">Radioactive</span>' : '') + '</div>';
    if (e.vp) h += '<div class="cy-vp"><b>Typical prices</b> ' + esc(e.vp) + '</div>';
    return h;
  }
  function factsHtml(e) {
    return '<dl class="cy-facts">' +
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
      factRow('Colors', '<span class="cy-tags">' + e.c.map(function (c) { return '<span class="cy-tag"><i class="cy-dot sm" style="background:' + colorBg(c) + '"></i>' + esc(Model.label('color', c)) + '</span>'; }).join('') + '</span>') +
      '</dl>';
  }
  function hardBar(h) {
    return '<span class="cy-hbar" aria-hidden="true"><i style="left:' + ((h[0] - 1) / 9 * 100) + '%;width:' + Math.max(3, (h[1] - h[0]) / 9 * 100) + '%"></i></span>';
  }
  function openDetail(id, push, keepScroll) {
    var e = D.byId[id]; if (!e) return;
    if (push !== false && P.detail && P.detail !== id) (P.hist = P.hist || []).push(P.detail);
    if (push === undefined && !P.detail) P.hist = [];
    P.detail = id;
    var view = P.dview || prefs.view;
    var lin = Model.lineage(D, e);
    var owned = Model.ownedMap(coll, 'own')[id] || 0, wished = Model.ownedMap(coll, 'wish')[id] || 0;
    var kids = e.kids.map(function (k) { return D.byId[k]; }).sort(function (a, b) { return a.n.localeCompare(b.n); });
    var looks = e.lk.map(function (k) { return D.byId[k]; }).filter(Boolean);
    var h = '<div class="cy-shead"><button type="button" class="cy-ib" data-act="back" aria-label="Back"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button>' +
      '<div class="cy-stitle"><div class="cy-sname">' + esc(e.n) + '</div><div class="cy-ssub">' + esc(typeLine(e)) + '</div></div></div>';
    h += heroHtml(e, view);
    h += '<div class="cy-dinfo">' + alsoHtml(e) + badgesHtml(e) +
      '<div class="cy-acts"><button type="button" class="cy-btn primary" data-act="add-own">＋ Collection' + (owned ? ' (' + owned + ')' : '') + '</button>' +
      '<button type="button" class="cy-btn' + (wished ? ' on' : '') + '" data-act="add-wish">' + (wished ? '♥ On wishlist' : '♡ Wishlist') + '</button></div>' +
      factsHtml(e) + '</div>';
    var secs = [['id', 'Identify'], ['mi', 'Meaning'], ['fm', 'Formation'], ['loc', 'Where found'], ['hi', 'History'], ['ca', 'Care'], ['fk', 'Fakes']];
    h += '<nav class="cy-jump" aria-label="Sections">' + secs.map(function (x) { return '<button type="button" class="cy-chip" data-jump="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</nav>';
    // Identify
    var identify = (e.raw ? '<p><b>Raw:</b> ' + esc(e.raw) + '</p>' : '') + (e.pol ? '<p><b>Polished:</b> ' + esc(e.pol) + '</p>' : '') +
      (e.fos.length ? '<div class="cy-kv"><span>Sold as</span><span class="cy-tags">' + e.fos.map(function (x) { return '<span class="cy-tag">' + esc(Model.label('fo', x)) + '</span>'; }).join('') + '</span></div>' : '') +
      (e.hb.length ? '<div class="cy-kv"><span>Crystal forms</span><span>' + esc(e.hb.map(function (x) { return Model.label('habit', x).toLowerCase(); }).join(', ')) + '</span></div>' : '') +
      (e.pt.length ? '<div class="cy-kv"><span>Patterns & effects</span><span>' + esc(e.pt.map(function (x) { return Model.label('pattern', x).toLowerCase(); }).join(', ')) + '</span></div>' : '') +
      (looks.length ? '<div class="cy-lk"><b>Lookalikes — how to tell</b>' + looks.map(function (o) { return '<details><summary>' + artBox(o, 'pol', 24, 'cy-lksw') + esc(o.n) + '</summary><ul>' + Model.distinguish(D, e, o).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul><p>' + link(o, ' →') + '</p></details>'; }).join('') + '</div>' : '');
    h += section('Identify', identify, 'id', '🔍');
    h += section('Meaning', meaningHtml(e), 'mi', '✨');
    h += section('Formation', formationHtml(e), 'fm', '🌋');
    h += section('Where found', e.locs.length ? '<ul class="cy-loc">' + e.locs.map(function (l) {
      return '<li><span class="cy-flag" aria-hidden="true">' + (l[0] ? Model.flag(l[0]) : '📍') + '</span><span><b>' + esc(l[2] || l[1]) + '</b>' + (l[2] && l[1] && l[1] !== l[2] ? '<small>' + esc(l[1]) + '</small>' : '') + '</span></li>';
    }).join('') + '</ul>' : '', 'loc', '🗺️');
    h += section('History', e.hist.length ? '<ul class="cy-bul">' + e.hist.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '', 'hi', '📜');
    var CARE_KW = { wat: /water|wet|dissolv/, sun: /sun|fade/, hea: /heat|hot/, aci: /acid|vinegar|lemon/, por: /porous|dye|oil/, sft: /soft|scratch/, dry: /dry/, ult: /ultrason/ };
    var caN = String(e.ca || '').toLowerCase();
    var care = e.cf.filter(function (c) { return !(CARE_KW[c] && CARE_KW[c].test(caN)); }).map(function (c) { return Model.CARE[c]; }).filter(Boolean);
    if (e.ca) care.push(e.ca);
    if (!care.length) care.push('Durable for everyday handling. Clean with lukewarm water and mild soap; dry well.');
    h += section('Care', '<ul class="cy-bul">' + care.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>', 'ca', '🧼');
    var fakeNames = e.aliases.filter(function (a) { return a.fake; }).map(function (a) { return a.n; }).concat(e.trade.filter(function (t) { return Model.norm(t) !== e.sn; }));
    h += section('Fakes & treatments', (fakeNames.length ? '<div class="cy-tags cy-fknames">' + fakeNames.slice(0, 8).map(function (n) { return '<span class="cy-aka fake">⚠ ' + esc(n) + '</span>'; }).join('') + '</div>' : '') +
      (e.fk ? Model.splitSentences(e.fk).length > 2 ? '<ul class="cy-bul">' + Model.splitSentences(e.fk).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>' : p(e.fk) : '<p class="cy-faint">No imitation notes yet.</p>'), 'fk', '🕵️');
    if (lin.length || kids.length) {
      h += section('Family', (lin.length ? '<p><b>Belongs to:</b> ' + lin.map(function (x) { return link(x); }).join(' › ') + '</p>' : '') +
        (kids.length ? '<p><b>Varieties & members</b> <span class="cy-faint">(' + kids.length + ')</span></p><div class="cy-kids">' + kids.map(function (k) { return '<button type="button" class="cy-kid" data-open="' + k.id + '">' + artBox(k, 'pol', 28) + esc(k.n) + '</button>'; }).join('') + '</div>' : ''), 'fam', '🌳');
    }
    openSheet(h, 'cy-detail', keepScroll);
  }

  // ---- meaning: association badges, energy quadrant, chakra column ---------------------------
  function meaningHtml(e) {
    var en = Model.energy(e), h = '';
    if (!e.maj.length && !e.ch.length && !e.zo.length && !e.el.length) return '<p class="cy-faint">No widely held traditional meaning — this is mostly a collector’s or scientific specimen.</p>';
    if (e.maj.length) h += '<div class="cy-assoc"><span class="cy-ml">Major associations</span><div class="cy-tags">' + e.maj.map(function (m, i) { return '<span class="cy-maj" style="--h:' + MAJ_HUES[i % MAJ_HUES.length] + '">' + esc(m) + '</span>'; }).join('') + '</div></div>';
    if (e.min.length) h += '<div class="cy-assoc"><span class="cy-ml">Minor associations</span><div class="cy-tags">' + e.min.map(function (m) { return '<span class="cy-min">' + esc(m) + '</span>'; }).join('') + '</div></div>';
    var sym = '';
    e.ch.forEach(function (c) { var ck = Model.MAP.chakra[c]; sym += '<span class="cy-chk1" style="--h:' + ck.hex + '">' + esc(ck.label) + '</span>'; });
    e.el.forEach(function (x) { var el = Model.MAP.element[x]; if (el) sym += '<span class="cy-sym" style="--h:' + el.hex + '">' + el.icon + ' ' + esc(el.label) + '</span>'; });
    e.zo.forEach(function (z) { if (Model.ZODIAC[z]) sym += '<span class="cy-sym zod">' + Model.ZODIAC_SYM[z] + ' ' + esc(Model.ZODIAC[z]) + '</span>'; });
    e.pl.forEach(function (x) { var pl = Model.PLANETS[String(x).toLowerCase()]; if (pl) sym += '<span class="cy-sym pla">' + pl[1] + ' ' + esc(pl[0]) + '</span>'; });
    if (sym) h += '<div class="cy-tags cy-syms">' + sym + '</div>';
    if (en || e.ch.length) h += '<div class="cy-spirit">' + (en ? quadrantSvg(e, en) : '') + chakraColumn(e) + '</div>';
    return h;
  }
  function quadrantSvg(e, en) {
    var S = 200, c = S / 2, sc = (S / 2 - 32) / 2;
    function X(x) { return c + x * sc; } function Y(y) { return c - y * sc; }
    var col = (e.rec.sw && e.rec.sw[0]) || colorBg(e.c[0] || 'gry');
    var others = '';
    try {
      var seen = {};
      coll.items.forEach(function (it) {
        var o = D.byId[it.s]; if (!o || o.id === e.id || seen[o.id]) return; seen[o.id] = 1;
        var oe = Model.energy(o); if (!oe) return;
        var j = (Model.hash(o.id) % 100) / 100 - 0.5;
        others += '<circle cx="' + X(oe.x + j * 0.3).toFixed(1) + '" cy="' + Y(oe.y - j * 0.3).toFixed(1) + '" r="3.2" class="q-o"><title>' + esc(o.n) + '</title></circle>';
      });
    } catch (x) {}
    var q = '<svg class="cy-quad" viewBox="0 0 ' + S + ' ' + S + '" role="img" aria-label="Energy chart: ' + esc(Model.quadrantLabel(en)) + '">' +
      '<rect x="' + c + '" y="10" width="' + (c - 10) + '" height="' + (c - 10) + '" class="q1"/><rect x="10" y="10" width="' + (c - 10) + '" height="' + (c - 10) + '" class="q2"/>' +
      '<rect x="10" y="' + c + '" width="' + (c - 10) + '" height="' + (c - 10) + '" class="q3"/><rect x="' + c + '" y="' + c + '" width="' + (c - 10) + '" height="' + (c - 10) + '" class="q4"/>' +
      [-1, 1].map(function (t) { return '<line x1="' + X(t) + '" y1="10" x2="' + X(t) + '" y2="' + (S - 10) + '" class="q-g"/><line x1="10" y1="' + Y(t) + '" x2="' + (S - 10) + '" y2="' + Y(t) + '" class="q-g"/>'; }).join('') +
      '<line x1="10" y1="' + c + '" x2="' + (S - 10) + '" y2="' + c + '" class="q-a"/><line x1="' + c + '" y1="10" x2="' + c + '" y2="' + (S - 10) + '" class="q-a"/>' +
      '<text x="' + c + '" y="22" class="q-t">uplifting</text><text x="' + c + '" y="' + (S - 14) + '" class="q-t">grounding</text>' +
      '<text x="16" y="' + (c - 5) + '" class="q-t q-l">calming</text><text x="' + (S - 16) + '" y="' + (c - 5) + '" class="q-t q-r">energizing</text>' +
      others +
      '<circle cx="' + X(en.x) + '" cy="' + Y(en.y) + '" r="16" class="q-halo" style="fill:' + esc(col) + '"/>' +
      '<circle cx="' + X(en.x) + '" cy="' + Y(en.y) + '" r="8.5" class="q-dot" style="fill:' + esc(col) + '"/></svg>';
    return '<figure class="cy-quadw">' + q + '<figcaption><b>' + esc(Model.quadrantLabel(en)) + '</b>' + (en.est ? ' <span class="cy-faint">(estimated)</span>' : '') + (others ? '<br><span class="cy-faint">faint dots: your collection</span>' : '') + '</figcaption></figure>';
  }
  function chakraColumn(e) {
    if (!e.ch.length) return '';
    return '<div class="cy-chcol" aria-label="Chakras">' + Model.CHAKRAS.slice().reverse().map(function (c) {
      var on = e.ch.indexOf(c.id) >= 0;
      return '<div class="cy-chrow' + (on ? ' on' : '') + '" style="--h:' + c.hex + '"><i></i><span>' + esc(c.label) + '</span></div>';
    }).join('') + '</div>';
  }

  // ---- formation: depth cross-section + timeline ---------------------------------------------
  function depthY(d) { return Math.log10(1 + Math.max(0, d)) / Math.log10(301); }
  function formationHtml(e) {
    var h = '';
    if (e.fm.length) h += '<div class="cy-tags">' + e.fm.map(function (x) { return '<span class="cy-tag">' + esc(Model.label('formation', x)) + '</span>'; }).join('') + '</div>';
    var di = Model.depthInfo(e), st = Model.steps(e), age = e.ag != null ? Model.fmtAge(e.ag) : '';
    if (di && e.fm.indexOf('syn') < 0) h += depthSvg(e, di);
    if (st) {
      h += '<ol class="cy-tl">' + (age ? '<li class="cy-tlage"><b>' + esc(age) + ' ago</b><span>age of notable deposits</span></li>' : '') +
        st.map(function (s) { return '<li>' + (s.k ? '<b>' + esc(s.k) + '</b>' : '') + '<span>' + esc(s.t) + '</span></li>'; }).join('') + '</ol>';
    } else if (age) h += '<p><b>Age of notable deposits:</b> ' + esc(age) + '</p>';
    h += p(e.fx);
    return h;
  }
  function fmtKm(d) { return d >= 1 ? (Math.round(d * 10) / 10) + ' km' : Math.round(d * 1000) + ' m'; }
  function depthSvg(e, di) {
    var W = 300, H = 190, top = 26, bot = H - 10, x0 = 46, x1 = 196, Hh = bot - top;
    function Y(d) { return top + depthY(d) * Hh; }
    var layers = [[0, 0.5, 'd-sed', 'sediments'], [0.5, 15, 'd-up', 'upper crust'], [15, 35, 'd-lo', 'lower crust'], [35, 300, 'd-man', 'mantle']];
    var g = '<svg class="cy-depth" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Forms ' + esc(fmtKm(di.dp[0]) + ' to ' + fmtKm(di.dp[1])) + ' below the surface">';
    g += '<rect x="' + x0 + '" y="2" width="' + (x1 - x0) + '" height="' + (top - 2) + '" class="d-sky"/>';
    g += '<path d="M' + x0 + ' ' + top + ' q 20 -7 38 -2 t 40 -4 t 36 3 t 36 -3 V ' + top + ' Z" class="d-hill"/>';
    layers.forEach(function (l) { g += '<rect x="' + x0 + '" y="' + Y(l[0]).toFixed(1) + '" width="' + (x1 - x0) + '" height="' + (Y(l[1]) - Y(l[0])).toFixed(1) + '" class="' + l[2] + '"/>'; });
    layers.forEach(function (l) { g += '<text x="' + (x0 + 6) + '" y="' + Math.min(bot - 4, (Y(l[0]) + Y(l[1])) / 2 + 3).toFixed(1) + '" class="d-ll">' + l[3] + '</text>'; });
    [0, 1, 10, 35, 100, 300].forEach(function (d) { g += '<line x1="' + (x0 - 4) + '" x2="' + x0 + '" y1="' + Y(d).toFixed(1) + '" y2="' + Y(d).toFixed(1) + '" class="d-tk"/><text x="' + (x0 - 6) + '" y="' + (Y(d) + 3).toFixed(1) + '" class="d-tl">' + (d ? d + ' km' : '0') + '</text>'; });
    var y0 = Y(di.dp[0]), y1 = Math.max(Y(di.dp[1]), y0 + 5), col = (e.rec.sw && e.rec.sw[0]) || '#c0a060';
    g += '<rect x="' + x0 + '" y="' + y0.toFixed(1) + '" width="' + (x1 - x0) + '" height="' + (y1 - y0).toFixed(1) + '" class="d-zone" style="fill:' + esc(col) + '"/>';
    g += '<rect x="' + x0 + '" y="' + y0.toFixed(1) + '" width="' + (x1 - x0) + '" height="' + (y1 - y0).toFixed(1) + '" class="d-zonel"/>';
    var gy = (y0 + y1) / 2;
    g += '<circle cx="' + ((x0 + x1) / 2 + 30) + '" cy="' + gy.toFixed(1) + '" r="6" class="d-gem" style="fill:' + esc(col) + '"/>';
    // label + thermometer on the right
    var tx = x1 + 12;
    g += '<text x="' + tx + '" y="' + Math.max(top + 10, gy - 6).toFixed(1) + '" class="d-lab">' + esc(di.dp[0] === di.dp[1] ? fmtKm(di.dp[0]) : fmtKm(di.dp[0]) + '–' + fmtKm(di.dp[1])) + '</text>';
    if (di.tc) g += '<text x="' + tx + '" y="' + (Math.max(top + 10, gy - 6) + 14).toFixed(1) + '" class="d-lab t">' + esc(Math.round(di.tc[0]) + '–' + Math.round(di.tc[1])) + ' °C</text>';
    g += '<line x1="' + x1 + '" x2="' + (tx - 3) + '" y1="' + gy.toFixed(1) + '" y2="' + Math.max(top + 6, gy - 10).toFixed(1) + '" class="d-ld"/>';
    g += '<text x="' + ((x0 + x1) / 2) + '" y="14" class="d-surf">surface</text>';
    g += '</svg>';
    return '<figure class="cy-depthw">' + g + (di.approx ? '<figcaption class="cy-faint">Typical depth and temperature for how it forms.</figcaption>' : '') + '</figure>';
  }

  // ---- photo lightbox ---------------------------------------------------------------------------
  function openLightbox(i) {
    var e = D.byId[P.detail], ph = e && photosOf(e)[i]; if (!ph) return;
    var lb = P.root.querySelector('.cy-lb');
    lb.innerHTML = '<div class="cy-lbin" role="dialog" aria-label="' + esc(e.n + ' photo') + '"><img alt="' + esc(e.n + ' — ' + ph.label.toLowerCase()) + '" src="' + esc(ph.src) + '">' +
      '<div class="cy-lbcap"><b>' + esc(e.n) + ' · ' + esc(ph.label) + '</b><span>Photo: ' + creditHtml(ph) + '</span></div>' +
      '<button type="button" class="cy-ib cy-lbx" data-act="lbclose" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>';
    lb.hidden = false;
  }
  function closeLightbox() { if (!P) return; var lb = P.root.querySelector('.cy-lb'); if (lb && !lb.hidden) { lb.hidden = true; lb.innerHTML = ''; return true; } return false; }


  // =========================================================================
  // Identification wizards
  // =========================================================================
  var FORM_ICON = {
    tum: '<ellipse cx="20" cy="22" rx="14" ry="10" class="i-f"/><ellipse cx="15" cy="17" rx="5" ry="2.2" class="i-h"/>',
    rw: '<polygon points="7,31 11,17 20,9 31,13 34,27 22,34" class="i-f"/><path d="M11 17l9 6 11-10M20 23l2 11" class="i-l"/>',
    pt: '<polygon points="14,35 14,15 20,5 26,15 26,35" class="i-f"/><path d="M20 5v30M14 15h12" class="i-l"/>',
    cl: '<polygon points="8,34 10,18 14,12 17,18 16,34" class="i-f"/><polygon points="15,34 17,13 21,5 25,13 24,34" class="i-f"/><polygon points="23,34 25,19 29,14 32,20 31,34" class="i-f"/><rect x="5" y="33" width="30" height="3" rx="1.5" class="i-l2"/>',
    gd: '<circle cx="20" cy="20" r="15" class="i-f"/><circle cx="20" cy="20" r="9" class="i-cav"/><path d="M14 20l3-4 2 4 3-5 2 5 2-3" class="i-h2"/>',
    slb: '<path d="M6 26c2-9 9-15 18-15 6 0 10 3 10 7 0 8-10 12-19 12-6 0-9-1-9-4z" class="i-f"/><path d="M10 25c4-6 10-9 16-9M12 28c5-4 12-6 18-5" class="i-l"/>',
    bd: '<circle cx="20" cy="20" r="12" class="i-f"/><path d="M4 20h9M27 20h9" class="i-l" stroke-width="2"/><ellipse cx="16" cy="15" rx="4" ry="2" class="i-h"/>',
    fac: '<polygon points="8,15 14,8 26,8 32,15 20,33" class="i-f"/><path d="M8 15h24M14 8l-2 7 8 18 8-18-2-7M20 15v18" class="i-l"/>',
    jw: '<circle cx="20" cy="25" r="10" class="i-ring"/><polygon points="15,13 18,8 22,8 25,13 20,17" class="i-f"/>',
    crv: '<circle cx="20" cy="20" r="13" class="i-f"/><ellipse cx="15" cy="14" rx="5" ry="3" class="i-h"/>'
  };
  function svgI(inner) { return '<svg viewBox="0 0 40 40">' + inner + '</svg>'; }
  function lusterIcon(id) {
    var g = { vit: '<ellipse cx="15" cy="14" rx="6" ry="3" class="i-h"/><circle cx="25" cy="25" r="1.5" class="i-h"/>', ada: '<path d="M20 6v8M20 26v8M6 20h8M26 20h8M10 10l5 5M25 25l5 5M30 10l-5 5M10 30l5-5" class="i-l"/>', wax: '<ellipse cx="16" cy="15" rx="8" ry="4" class="i-h" opacity="0.4"/>', res: '<ellipse cx="16" cy="15" rx="7" ry="3.5" class="i-h" opacity="0.5"/>', met: '<rect x="10" y="10" width="20" height="20" class="i-met"/><path d="M10 14l20 0" class="i-h2"/>', sil: '<path d="M8 14h24M8 18h24M8 22h24M8 26h24" class="i-l"/>', prl: '<circle cx="20" cy="20" r="11" class="i-prl"/>', dul: '<circle cx="14" cy="16" r="1" class="i-l"/><circle cx="24" cy="22" r="1" class="i-l"/><circle cx="18" cy="26" r="1" class="i-l"/>' }[id] || '';
    return svgI('<circle cx="20" cy="20" r="13" class="i-f"/>' + g);
  }
  var iconCache = {};
  function patIcon(id) {
    if (iconCache['p' + id]) return iconCache['p' + id];
    var fake = { id: 'icon-' + id, c: ['gry'], pt: [id], hb: ['msv'], lu: ['vit'], tr: ['o'], t: 'min', sw: id === 'lab' ? ['#3a4048', '#2a8ad0', '#d0a030'] : id === 'poc' ? ['#e8eef4', '#3ab0e0', '#e05aa0'] : id === 'adu' ? ['#dfe6ee', '#bcd0e6', '#fff'] : id === 'chat' ? ['#9a6a22', '#d8a83c', '#5b3a16'] : id === 'iri' ? ['#555', '#888', '#333'] : id === 'avn' ? ['#3f8f5a', '#d8f0dc', '#2a6a40'] : ['#8a8f96', '#e8e4dc', '#2e3238'] };
    return (iconCache['p' + id] = Model.svgPolished(Model.swatchParams(fake), 40));
  }
  function shapeIcon(id) {
    if (iconCache['s' + id]) return iconCache['s' + id];
    var hb = { tab: 'tab', ndl: 'ndl', msv: 'msv', nug: 'nug' }[id] || id;
    var fake = { id: 'shape-' + id, c: ['gry'], pt: ['sol'], hb: [hb], lu: [id === 'nug' ? 'met' : 'vit'], tr: ['tl'], t: 'min', sw: ['#8fa6bd', '#c8d6e2', '#5a6f84'] };
    return (iconCache['s' + id] = Model.svgRaw(Model.swatchParams(fake), 40));
  }
  var EMO = {
    temp: { cold: '🧊', warm: '🔥' }, tex: { smooth: '🪞', waxy: '🕯️', soapy: '🧼', gritty: '🏖️', powdery: '🧂' },
    grain: { coarse: '🧱', fine: '🍚', none: '🫧' }, size: { xs: '🫘', s: '🥚', m: '✋', l: '🧱' },
    src: { shop: '🛍️', online: '📦', show: '🎪', jewelry: '💍', outdoors: '🏞️', gift: '🎁' },
    mag: { strong: '🧲', weak: '〰️', none: '⭕' }, magS: { strong: '🧲', weak: '〰️', none: '⭕' },
    uv: { none: '🌑' }, hard: { a: '💅', b: '🪙', c: '🔪', d: '🍶', e: '💎' },
    fizz: { strong: '🫧', weak: '💭', none: '💧' }, dbl: { yes: '👯', no: '☝️' },
    cleave: { sht: '📄', blk: '🧊', shl: '🐚', spl: '🪵', unv: '🪨' }, region: { na: '🌎', sa: '🌎', eu: '🌍', af: '🌍', as: '🌏', oc: '🌏' }
  };
  var UVC = { red: '#ff5470', yel: '#ffc233', grn: '#4dff7a', blu: '#7fd3ff', pur: '#c48bff' };
  var STREAKC = { wht: '#f2f2f2', red: '#9a2a1a', brn: '#9a6a2a', yel: '#e8c840', blk: '#333', grn: '#4a9a5a', blu: '#3a6ac0', org: '#e07a2a', pnk: '#d890b0' };
  function optIcon(q, o) {
    if (q.id === 'form') return svgI(FORM_ICON[o] || '');
    if (q.id === 'lu') return lusterIcon(o);
    if (q.id === 'fx' && o !== 'none') return patIcon(o);
    if (q.id === 'dist') return patIcon(o === 'zon' ? 'zon' : o);
    if (q.id === 'shape') return shapeIcon(o);
    if (q.id === 'color2' && o !== 'none') return '<i class="cy-csw" style="background:' + colorBg(o) + '"></i>';
    if (q.id === 'uv' && UVC[o]) return '<i class="cy-csw uv" style="--g:' + UVC[o] + '"></i>';
    if (q.id === 'streak') return svgI('<rect x="5" y="12" width="30" height="16" rx="2" class="i-tile"/><path d="M9 22c6-5 14-5 22-2" stroke="' + STREAKC[o] + '" stroke-width="4" fill="none" stroke-linecap="round"/>');
    var em = EMO[q.id] && EMO[q.id][o];
    return em ? '<span class="cy-hico">' + em + '</span>' : '';
  }

  function wizState() {
    if (!P.wz) {
      var s = null; try { s = JSON.parse(sget(WIZ_KEY) || 'null'); } catch (e) {}
      if (s && s.A && typeof s.A === 'object' && (s.mode === 'quick' || s.mode === 'lab')) {
        P.wz = { mode: s.mode, A: s.A, skip: s.skip && typeof s.skip === 'object' ? s.skip : {}, seq: Array.isArray(s.seq) ? s.seq.filter(function (k) { return Model.Q[k]; }) : [], cur: Model.Q[s.cur] ? s.cur : null, view: /^(intro|q|res)$/.test(s.view) ? s.view : 'intro' };
        Object.keys(P.wz.A).forEach(function (k) { if (!Model.Q[k]) delete P.wz.A[k]; });
        if (P.wz.view === 'q' && !P.wz.cur) P.wz.view = 'intro';
      } else P.wz = { mode: null, A: {}, skip: {}, seq: [], cur: null, view: 'intro' };
    }
    return P.wz;
  }
  function saveWiz() { sset(WIZ_KEY, JSON.stringify(P.wz)); }
  function wizTop() { P.vwiz.scrollTop = 0; }
  function wizAdvance() {
    var W = P.wz, n = Model.nextQuestion(D, W.A, W.mode, W.skip);
    if (n) { W.cur = n.q.id; W.view = 'q'; } else { W.cur = null; W.view = 'res'; }
    P.wzSel = null;
    saveWiz(); renderWiz(); wizTop();
  }
  function wizStart(mode, keep) {
    var W = wizState();
    if (keep && W.mode) { W.mode = mode; W.skip = {}; }
    else P.wz = { mode: mode, A: {}, skip: {}, seq: [], cur: null, view: 'q' };
    wizAdvance();
  }
  function wizAnswer(qid, val) {
    var W = P.wz;
    W.A[qid] = val; delete W.skip[qid];
    if (W.seq.indexOf(qid) < 0) W.seq.push(qid);
    haptic(8); wizAdvance();
  }
  function wizSkip() {
    var W = P.wz; if (!W.cur) return;
    W.skip[W.cur] = 1; delete W.A[W.cur];
    if (W.seq.indexOf(W.cur) < 0) W.seq.push(W.cur);
    wizAdvance();
  }
  function wizBack() {
    var W = P.wz;
    if (W.view === 'res') { if (W.seq.length) { W.cur = W.seq[W.seq.length - 1]; W.view = 'q'; } else W.view = 'intro'; }
    else {
      var i = W.seq.indexOf(W.cur), prev = i > 0 ? W.seq[i - 1] : i < 0 ? W.seq[W.seq.length - 1] : null;
      if (prev) { W.cur = prev; W.view = 'q'; } else W.view = 'intro';
    }
    P.wzSel = null; saveWiz(); renderWiz(); wizTop();
  }
  function fmtAnswer(q, v) {
    if (v == null) return 'Skipped';
    if (q.kind === 'color') return Model.SHADE[v] ? Model.SHADE[v].label : String(v);
    if (q.kind === 'multi') return (Array.isArray(v) ? v : [v]).map(function (x) { return q.optLabel(x); }).join(', ');
    if (q.kind === 'slider' || q.kind === 'sg') return q.fmt(Number(v));
    if (q.kind === 'region' && /^ISO:/.test(v)) { var c = v.slice(4); return Model.flag(c) + ' ' + Model.countryName(c); }
    return q.optLabel(v);
  }
  function pct(p) { var n = Math.round(p * 100); return p > 0 && n < 1 ? '<1' : String(n); }
  function modeName(m) { return m === 'lab' ? 'Lab ID' : 'Quick ID'; }

  function renderWiz() {
    var W = wizState();
    if (W.view === 'q' && W.cur && Model.Q[W.cur]) renderQ();
    else if (W.view === 'res' && W.mode) renderResults();
    else renderIntro();
    paintArt(P.vwiz);
  }
  function renderIntro() {
    var W = P.wz, n = Model.answered(W.A);
    var art = ['amethyst', 'tigers-eye', 'pyrite'].filter(function (id) { return D.byId[id]; }).map(function (id, i) { return artBox(D.byId[id], i === 2 ? 'raw' : 'pol', 84); }).join('');
    P.vwiz.innerHTML = '<div class="cy-wintro"><div class="cy-wart">' + art + '</div>' +
      '<h2>What’s this stone?</h2><p>Answer a few questions and watch the matches narrow down. Each question is picked to split the remaining candidates best, and you can skip, go back or change any answer.</p>' +
      (n && W.mode ? '<button type="button" class="cy-resume" data-act="wresume"><b>Continue your ' + esc(modeName(W.mode)) + '</b><span>' + n + ' answer' + (n === 1 ? '' : 's') + ' so far</span></button>' : '') +
      '<div class="cy-modes">' +
      '<button type="button" class="cy-mode" data-wstart="quick"><span class="cy-mi">👀</span><b>Quick ID</b><span>Look and feel only — nothing that marks the stone. A fridge magnet if handy.</span><em>about 1–2 minutes</em></button>' +
      '<button type="button" class="cy-mode lab" data-wstart="lab"><span class="cy-mi">🧪</span><b>Lab ID</b><span>Adds a scratch kit, streak tile, vinegar, kitchen-scale density, a strong magnet and UV.</span><em>most accurate</em></button>' +
      '</div><p class="cy-faint cy-wnote">Never taste-test stones — many minerals are toxic.</p></div>';
  }
  function liveStrip(R) {
    var top = R.ranked.slice(0, 3);
    if (!R.answered) return '<div class="cy-live cy-faint">' + R.total + ' stones possible</div>';
    if (!top.length || top[0].p < 0.04) return '<div class="cy-live cy-faint">' + (R.candidates || R.total) + ' stones still possible — a few more answers will narrow it down</div>';
    return '<div class="cy-live">' + top.map(function (r) {
      return '<button type="button" class="cy-lv" data-act="wres">' + artBox(r.e, P.wz.A.form && !/^(tum|slb|bd|fac|jw|crv)$/.test(P.wz.A.form) ? 'raw' : 'pol', 30) + '<span><b>' + esc(r.e.n) + '</b><i class="cy-num">' + pct(r.p) + '%</i></span></button>';
    }).join('') + '</div>';
  }
  function renderQ() {
    var W = P.wz, q = Model.Q[W.cur], cur = W.A[q.id];
    var R = Model.identify(D, W.A, { limit: 3, mode: W.mode }), conf = R.answered ? R.ranked[0].p : 0;
    var qn = W.seq.indexOf(q.id); qn = qn < 0 ? W.seq.length + 1 : qn + 1;
    var h = '<div class="cy-wq" data-qid="' + q.id + '">' +
      '<div class="cy-wprog"><span class="cy-wmode' + (W.mode === 'lab' ? ' lab' : '') + '">' + esc(modeName(W.mode)) + '</span><span class="cy-ml">Question ' + qn + '</span>' +
      '<span class="cy-wbar" title="Confidence in the leading match"><i style="width:' + Math.round(conf * 100) + '%"></i></span><span class="cy-num cy-wpc">' + pct(conf) + '%</span></div>' +
      liveStrip(R) +
      '<h2 class="cy-wqt">' + esc(q.title) + '</h2>' +
      (q.tip ? '<div class="cy-tip"><b>How to check:</b> ' + esc(q.tip) + '</div>' : '') +
      (q.warn ? '<div class="cy-warn">⚠ ' + esc(q.warn) + '</div>' : '');
    h += inputHtml(q, cur);
    h += '<div class="cy-wnav"><button type="button" class="cy-btn" data-act="wback">‹ Back</button>' +
      '<button type="button" class="cy-btn" data-act="wskip">' + (q.optional ? 'Skip — no UV light' : 'Not sure / skip') + '</button>' +
      (R.answered >= 2 ? '<button type="button" class="cy-btn" data-act="wres">Results</button>' : '') + '</div></div>';
    P.vwiz.innerHTML = h;
  }
  function inputHtml(q, cur) {
    if (q.kind === 'color') {
      return '<div class="cy-shades">' + Model.SHADES.map(function (s) {
        var on = cur === s.id;
        return '<button type="button" class="cy-shade' + (on ? ' on' : '') + '" data-ans="' + s.id + '" aria-pressed="' + on + '"><i style="background:' + (s.hex ? 'radial-gradient(circle at 35% 30%, ' + Model.mix(s.hex, '#ffffff', 0.35) + ', ' + s.hex + ' 55%, ' + Model.mix(s.hex, '#000000', 0.25) + ')' : RAINBOW) + '"></i><span>' + esc(s.label) + '</span></button>';
      }).join('') + '</div>';
    }
    if (q.kind === 'multi') {
      var sel = P.wzSel || (Array.isArray(cur) ? cur.slice() : []); P.wzSel = sel;
      return '<div class="cy-faint cy-wmulti">Choose up to ' + q.max + '</div><div class="cy-opts cy-mopts">' + q.opts.map(function (o) {
        var on = sel.indexOf(o.id) >= 0;
        return '<button type="button" class="cy-opt' + (on ? ' on' : '') + '" data-mans="' + o.id + '" aria-pressed="' + on + '">' + (optIcon(q, o.id) ? '<span class="cy-oico">' + optIcon(q, o.id) + '</span>' : '') + '<span class="cy-otx"><b>' + esc(o.label) + '</b>' + (o.sub ? '<small>' + esc(o.sub) + '</small>' : '') + '</span></button>';
      }).join('') + '</div><button type="button" class="cy-btn primary cy-wgo" data-act="wmnext"' + (sel.length ? '' : ' disabled') + '>Next ›</button>';
    }
    if (q.kind === 'slider') {
      var v = cur != null ? Number(cur) : q.def;
      var at = q.tickAt || q.ticks.map(function (t, i) { return i / (q.ticks.length - 1) * 100; });
      return '<div class="cy-slider" data-q="' + q.id + '"><div class="cy-sval"><span class="cy-sprev" aria-hidden="true"></span><b class="cy-wval">' + esc(q.fmt(v)) + '</b></div>' +
        '<input type="range" class="cy-wrange" data-wr="' + q.id + '" min="' + q.min + '" max="' + q.max + '" step="' + q.step + '" value="' + v + '" aria-label="' + esc(q.title) + '">' +
        '<div class="cy-ticks">' + q.ticks.map(function (t, i) { return '<span style="left:' + at[i] + '%">' + esc(t) + '</span>'; }).join('') + '</div>' +
        '<button type="button" class="cy-btn primary cy-wgo" data-act="wslide">Use this answer ›</button></div>';
    }
    if (q.kind === 'sg') {
      var sg = cur != null ? Number(cur) : null;
      return '<div class="cy-sg"><div class="cy-2"><label><span class="cy-ml">A · dry weight (g)</span><input type="text" inputmode="decimal" class="cy-sgA" placeholder="e.g. 26.5"></label>' +
        '<label><span class="cy-ml">B · reading in water (g)</span><input type="text" inputmode="decimal" class="cy-sgB" placeholder="e.g. 10.0"></label></div>' +
        '<label class="cy-sgd"><span class="cy-ml">…or type the SG directly</span><input type="text" inputmode="decimal" class="cy-sgD" placeholder="e.g. 2.65" value="' + (sg ? sg : '') + '"></label>' +
        '<div class="cy-sgout"><span>Specific gravity</span><b class="cy-num cy-sgv">' + (sg ? sg.toFixed(2) : '–') + '</b><span class="cy-sghint cy-faint">' + (sg ? sgHint(sg) : 'quartz 2.65 · garnet ~4 · pyrite 5') + '</span></div>' +
        '<button type="button" class="cy-btn primary cy-wgo" data-act="wsg"' + (sg ? '' : ' disabled') + '>Use this SG ›</button></div>';
    }
    var opts = q.opts, grid = '<div class="cy-opts' + (opts.length > 8 ? ' many' : '') + '">' + opts.map(function (o) {
      var on = cur === o.id, ic = optIcon(q, o.id);
      return '<button type="button" class="cy-opt' + (on ? ' on' : '') + '" data-ans="' + o.id + '" aria-pressed="' + on + '">' + (ic ? '<span class="cy-oico">' + ic + '</span>' : '') + '<span class="cy-otx"><b>' + esc(o.label) + '</b>' + (o.sub ? '<small>' + esc(o.sub) + '</small>' : '') + '</span></button>';
    }).join('') + '</div>';
    if (q.kind === 'region') {
      var cc = /^ISO:/.test(cur || '') ? cur.slice(4) : '';
      grid += '<label class="cy-wcl"><span class="cy-ml">Or pick a country</span><select class="cy-select cy-wcountry"><option value="">—</option>' + D.countries.map(function (c) { return '<option value="' + c.code + '"' + (c.code === cc ? ' selected' : '') + '>' + Model.flag(c.code) + ' ' + esc(c.name) + '</option>'; }).join('') + '</select></label>';
    }
    return grid;
  }
  function sgHint(sg) {
    var near = [[1.1, 'amber, plastic'], [2.0, 'opal, jet'], [2.3, 'gypsum, obsidian'], [2.65, 'quartz, agate'], [2.71, 'calcite'], [3.0, 'tourmaline, jade'], [3.2, 'fluorite, apatite'], [3.5, 'topaz, diamond'], [4.0, 'garnet, sapphire, malachite'], [4.5, 'barite'], [5.0, 'pyrite, hematite'], [7.5, 'galena'], [19, 'gold']];
    var best = near[0]; near.forEach(function (n) { if (Math.abs(Math.log(n[0] / sg)) < Math.abs(Math.log(best[0] / sg))) best = n; });
    return 'close to ' + best[1];
  }
  function sliderPreview(q, v) {
    var box = P.vwiz.querySelector('.cy-sprev'); if (!box) return;
    if (q.id === 'tr') box.style.cssText = '--o:' + (1 - v / 115).toFixed(2);
    else if (q.id === 'heft') box.textContent = v < 15 ? '🪶' : v < 38 ? '🍂' : v < 57 ? '🪨' : v < 78 ? '🏋️' : '⚓';
    else if (q.id === 'price') box.textContent = v < 25 ? '🪙' : v < 50 ? '💵' : v < 75 ? '💳' : '💎';
    box.setAttribute('data-k', q.id);
  }

  function whyList(r) {
    var good = r.why.filter(function (w) { return w.v > 0.25; }).sort(function (a, b) { return b.v - a.v; }), bad = r.why.filter(function (w) { return w.v < -0.25; }).sort(function (a, b) { return a.v - b.v; });
    return '<ul class="cy-why">' + good.map(function (w) { return '<li class="ok">✓ ' + esc(w.t) + '</li>'; }).join('') +
      bad.map(function (w) { return '<li class="' + (w.v <= -2.3 ? 'no' : 'meh') + '">' + (w.v <= -2.3 ? '✗ ' : '~ ') + esc(w.t) + '</li>'; }).join('') +
      '<li class="cy-faint">Starting odds: ' + (r.e.shp >= 40 ? 'very common in shops' : r.e.shp >= 10 ? 'common in shops' : r.e.shp >= 2 ? 'sometimes sold' : 'seldom seen') + ' · rarity ' + r.e.rsc + '/100</li></ul>';
  }
  function renderResults() {
    var W = P.wz, R = Model.identify(D, W.A, { limit: 10, mode: W.mode, skip: W.skip });
    if (!R.answered) { W.view = 'intro'; renderIntro(); return; }
    var L = R.leader, mode = W.A.form && !/^(tum|slb|bd|fac|jw|crv)$/.test(W.A.form) ? 'raw' : 'pol';
    var h = '<div class="cy-wres"><div class="cy-rhead"><h2>' + (L && L.p >= 0.6 ? 'Most likely' : 'Best matches') + '</h2><span class="cy-faint">' + esc(modeName(W.mode)) + ' · ' + R.answered + ' answers · ' + R.candidates + ' stones fit without contradictions</span></div>';
    if (!R.done && R.next) h += '<button type="button" class="cy-more2" data-act="wmore"><b>Keep going</b><span>Next: ' + esc(Model.Q[R.next].title) + '</span></button>';
    if (L) {
      var e = L.e, best = L.generic ? L.best : null;
      if (best && best.e.id === e.id) best = R.families[0] && R.families[0].members.filter(function (m) { return m.e.id !== e.id; })[0] || null;
      h += '<div class="cy-lead">' + artBox(e, mode, 92, 'cy-leadart') + '<div class="cy-leadm"><span class="cy-ml">' + (L.generic ? 'Family — variety unclear' : esc(typeLine(e))) + '</span>' +
        '<b class="cy-leadn">' + esc(e.n) + '</b>' +
        '<span class="cy-conf"><span class="cy-cbar"><i style="width:' + Math.max(2, Math.round(L.p * 100)) + '%"></i></span><b class="cy-num">' + pct(L.p) + '%</b></span>' +
        (best ? '<span class="cy-faint">Leading variety: ' + link(best.e) + ' ' + pct(best.p) + '%</span>' : '') +
        '<span class="cy-leadb">' + rarityPill(e) + valueTag(e) + '</span></div></div>' +
        '<div class="cy-racts"><button type="button" class="cy-btn" data-open="' + e.id + '">Details</button><button type="button" class="cy-btn primary" data-addid="' + e.id + '">＋ Add to collection</button></div>';
    }
    // families
    h += '<div class="cy-fams">' + R.families.slice(0, 5).filter(function (F, i) { return i < 2 || F.p >= 0.01; }).map(function (F, i) {
      var head = F.head, multi = F.members.length > 1, name = head ? (multi || head.wkids ? head.n + ' family' : head.n) : F.members[0].e.n;
      return '<div class="cy-fam' + (i === 0 ? ' top' : '') + '"><div class="cy-famh"><span>' + esc(name) + '</span><b class="cy-num">' + pct(F.p) + '%</b></div><div class="cy-fammem">' +
        (function () {
          var shown = F.members.filter(function (m, j) { return j < 2 || m.p >= 0.005; }).slice(0, 6), more = F.members.length - shown.length;
          return shown.map(function (m) {
            return '<button type="button" class="cy-mem" data-open="' + m.e.id + '">' + artBox(m.e, mode, 26) + '<span>' + esc(m.e.id === F.key && multi ? m.e.n.replace(/\s*\(.*\)/, '') + ' (other)' : m.e.n) + '</span><i class="cy-num">' + pct(m.p) + '%</i></button>';
          }).join('') + (more > 0 ? '<span class="cy-memx cy-faint">+' + more + ' less likely</span>' : '');
        })() + '</div></div>';
    }).join('') + '</div>';
    // why, per top candidate
    h += '<div class="cy-sec0"><h3 class="cy-sh"><span aria-hidden="true">🧾</span>Why these match</h3>' + R.ranked.slice(0, 4).map(function (r, i) {
      var rel = r.e.kids.map(function (k) { return D.byId[k]; }).filter(function (k) { return k && k.nw; });
      return '<details class="cy-wd"' + (i === 0 ? ' open' : '') + '><summary>' + artBox(r.e, mode, 24, 'cy-lksw') + '<b>' + esc(r.e.n) + '</b><i class="cy-num">' + pct(r.p) + '%</i></summary>' + whyList(r) +
        (rel.length ? '<p class="cy-faint">Also sold as: ' + rel.map(function (k) { return link(k); }).join(', ') + '</p>' : '') +
        '<div class="cy-racts"><button type="button" class="cy-btn" data-open="' + r.e.id + '">Details</button><button type="button" class="cy-btn" data-addid="' + r.e.id + '">＋ Add</button></div></details>';
    }).join('') + '</div>';
    // how to tell apart
    var top = R.ranked[0], others = R.ranked.slice(1, 4).filter(function (r) { return r.p >= 0.03; }).slice(0, 2);
    if (top && others.length) {
      var tell = others.map(function (o) {
        return '<div class="cy-tell"><b>' + esc(top.e.n) + ' or ' + esc(o.e.n) + '?</b><ul>' + Model.distinguish(D, top.e, o.e).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>';
      }).join('');
      var bt = Model.bestTest(D, [top].concat(others), W.A, 'lab');
      if (bt) tell += '<div class="cy-tip"><b>Best next check:</b> ' + esc(bt.title) + (bt.inMode.quick ? '' : W.mode === 'quick' ? ' — part of Lab ID.' : '') + '</div>';
      h += section('How to tell them apart', tell, null, '⚖️');
    }
    if (top && top.e.fk) {
      var fk = top.e.fk, names = top.e.aliases.filter(function (a) { return a.fake; }).map(function (a) { return a.n; });
      h += section('Common fakes of ' + top.e.n, (names.length ? '<div class="cy-tags cy-fknames">' + names.map(function (n) { return '<span class="cy-aka fake">⚠ ' + esc(n) + '</span>'; }).join('') + '</div>' : '') + '<p>' + esc(fk) + '</p>', null, '🕵️');
    }
    // answers
    var asked = W.seq.slice(); Object.keys(W.A).forEach(function (k) { if (asked.indexOf(k) < 0) asked.push(k); });
    h += section('Your answers', '<div class="cy-alist">' + asked.filter(function (k) { return Model.Q[k] && Model.applies(Model.Q[k], W.A); }).map(function (k) {
      var q = Model.Q[k], v = W.A[k];
      return '<button type="button" class="cy-arow" data-wedit="' + k + '"><span>' + esc(q.title) + '</span><b>' + esc(fmtAnswer(q, v != null && !(Array.isArray(v) && !v.length) ? v : null)) + '</b></button>';
    }).join('') + '</div><p class="cy-faint">Tap an answer to change it.</p>', null, '📝');
    h += '<div class="cy-wnav"><button type="button" class="cy-btn" data-act="wback">‹ Back</button><button type="button" class="cy-btn" data-act="wreset">Start over</button>' +
      (W.mode === 'quick' ? '<button type="button" class="cy-btn primary" data-act="wlab">🧪 Continue in Lab ID</button>' : '') + '</div></div>';
    P.vwiz.innerHTML = h;
  }


  // =========================================================================
  // Chart tab: every stone on the energy quadrant, plus chakra / element / zodiac / association
  // charts. Chart filters (chakra, element, zodiac, association, search, collection) dim the stones
  // that don't match; tapping a dot shows a tooltip that opens the detail sheet.
  // =========================================================================
  var CH_SIZE = 400, CH_PAD = 46, CH_SC = (CH_SIZE / 2 - CH_PAD) / 2;
  var CBY = [{ id: 'stone', label: 'Stone color' }, { id: 'chakra', label: 'Chakra' }, { id: 'element', label: 'Element' }, { id: 'rarity', label: 'Rarity' }, { id: 'value', label: 'Value' }];
  var RAR_HEX = [null, '#94a3b8', '#22c55e', '#0ea5e9', '#8b5cf6', '#ec4899'];
  var VAL_HEX = [null, '#d9f99d', '#86efac', '#34d399', '#059669', '#065f46'];
  var ZOD_ORDER = ['ari', 'tau', 'gem', 'can', 'leo', 'vir', 'lib', 'sco', 'sag', 'cap', 'aqu', 'pis'];
  var ZOD_HEX = { ari: '#ef4444', tau: '#16a34a', gem: '#eab308', can: '#94a3b8', leo: '#f97316', vir: '#84cc16', lib: '#ec4899', sco: '#7f1d1d', sag: '#8b5cf6', cap: '#57534e', aqu: '#0ea5e9', pis: '#14b8a6' };

  function cfState() {
    var c = prefs.cf;
    if (!c || typeof c !== 'object') c = prefs.cf = {};
    ['ch', 'el', 'zo', 'as'].forEach(function (k) { if (!Array.isArray(c[k])) c[k] = []; });
    if (!CBY.some(function (b) { return b.id === c.by; })) c.by = 'stone';
    return c;
  }
  function hexHue(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '')); if (!m) return 400;
    var n = parseInt(m[1], 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (d < 0.08) return 360 + (1 - mx) * 40;            // greys / whites / blacks last, light to dark
    var h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (h * 60 + 360) % 360;
  }
  function stoneHex(e) { var s = e.rec.sw && e.rec.sw[0]; if (s) return s; var c = Model.MAP.color[e.c[0]]; return c && c.id !== 'mul' ? c.hex : '#a3a3a3'; }
  // Sunflower-pack the stones that share an energy cell, sorted by hue so each cluster reads as a gradient.
  function chartPoints() {
    if (P.chPts && P.chPts.D === D) return P.chPts;
    var cells = {}, none = 0;
    D.list.forEach(function (e) {
      var en = Model.energy(e); if (!en) { none++; return; }
      var k = en.x + ',' + en.y; (cells[k] = cells[k] || { x: en.x, y: en.y, m: [] }).m.push(e);
    });
    var pts = [], GOLD = Math.PI * (3 - Math.sqrt(5)), step = 4.4;
    Object.keys(cells).forEach(function (k) {
      var cl = cells[k], cx = CH_SIZE / 2 + cl.x * CH_SC, cy = CH_SIZE / 2 - cl.y * CH_SC;
      cl.m.sort(function (a, b) { return hexHue(stoneHex(a)) - hexHue(stoneHex(b)) || a.n.localeCompare(b.n); });
      cl.m.forEach(function (e, i) {
        var r = step * Math.sqrt(i + (cl.m.length > 1 ? 0.5 : 0)), a = i * GOLD;
        pts.push({ e: e, x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), cell: k });
      });
    });
    P.chPts = { D: D, pts: pts, none: none };
    return P.chPts;
  }
  function chartMatch(e, c, owned) {
    if (c.ch.length && !c.ch.some(function (x) { return e.ch.indexOf(x) >= 0; })) return false;
    if (c.el.length && !c.el.some(function (x) { return e.el.indexOf(x) >= 0; })) return false;
    if (c.zo.length && !c.zo.some(function (x) { return e.zo.indexOf(x) >= 0; })) return false;
    if (c.as.length && !c.as.every(function (x) { return e.maj.indexOf(x) >= 0 || e.min.indexOf(x) >= 0; })) return false;
    if (c.owned && !owned[e.id]) return false;
    if (c.cat && !Model.matchesFilters(e, currentFilters())) return false;
    if (P.cq && Model.searchScore(e, P.cq) < 30) return false;
    return true;
  }
  function dotHex(e, by) {
    if (by === 'chakra') { var ck = e.ch[0] && Model.MAP.chakra[e.ch[0]]; return ck ? ck.hex : null; }
    if (by === 'element') { var el = e.el[0] && Model.MAP.element[e.el[0]]; return el ? el.hex : null; }
    if (by === 'rarity') return RAR_HEX[e.r] || null;
    if (by === 'value') return VAL_HEX[e.v] || null;
    return stoneHex(e);
  }
  function chartActive(c) { return c.ch.length + c.el.length + c.zo.length + c.as.length + (c.owned ? 1 : 0) + (c.cat ? 1 : 0) + (P.cq ? 1 : 0); }

  function buildChart() {
    P.chartBuilt = true;
    var c = cfState();
    P.vchart.innerHTML =
      '<div class="cy-sbar"><div class="cy-search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>' +
      '<input type="search" class="cy-cq" placeholder="Highlight… e.g. “protection”, “rose”" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" aria-label="Highlight stones on the chart"></div></div>' +
      '<div class="cy-cbyrow"><span class="cy-ml">Color by</span><div class="cy-cby">' + CBY.map(function (b) { return '<button type="button" class="cy-chip sm" data-cby="' + b.id + '">' + esc(b.label) + '</button>'; }).join('') + '</div></div>' +
      '<div class="cy-cchips"></div>' +
      '<div class="cy-chartw"><svg class="cy-chartsvg" viewBox="0 0 ' + CH_SIZE + ' ' + CH_SIZE + '" role="img" aria-label="Energy chart of every stone"></svg><div class="cy-ctip" hidden></div>' +
      '<div class="cy-zbtns"><button type="button" class="cy-ib" data-act="czin" aria-label="Zoom in">＋</button><button type="button" class="cy-ib" data-act="czout" aria-label="Zoom out">−</button><button type="button" class="cy-ib" data-act="czreset" aria-label="Reset zoom" hidden>⟲</button></div></div>' +
      '<div class="cy-clegend"></div><div class="cy-cnote cy-faint"></div>' +
      '<div class="cy-cmatch"></div>' +
      '<section class="cy-csec cy-isec"><h3 class="cy-sh">Find stones by intention</h3>' +
      '<p class="cy-faint cy-ihint">Slide up what you want more of — the best-matching stones update as you go' + '.</p>' +
      '<div class="cy-ipre">' + IPRESETS.map(function (p, i) { return '<button type="button" class="cy-chip sm" data-ip="' + i + '">' + p.icon + ' ' + esc(p.label) + '</button>'; }).join('') +
      '<button type="button" class="cy-link" data-act="ireset">Reset</button></div>' +
      '<div class="cy-isl">' + INTENTS.map(function (d) {
        var v = iwState()[d.id] || 0;
        return '<label class="cy-iw" style="--h:' + d.hex + '"><span class="cy-iwl">' + d.icon + ' ' + esc(d.label) + '<b class="cy-iwv cy-num">' + (v ? v : '–') + '</b></span>' +
          '<input type="range" min="0" max="100" step="5" value="' + v + '" data-iw="' + d.id + '" aria-label="' + esc(d.label) + '" style="--p:' + v + '%"></label>';
      }).join('') + '</div><div class="cy-ires"></div></section>' +
      '<section class="cy-csec"><h3 class="cy-sh">Chakras</h3><div class="cy-cchak"></div></section>' +
      '<section class="cy-csec"><h3 class="cy-sh">Elements</h3><div class="cy-celem"></div></section>' +
      '<section class="cy-csec"><h3 class="cy-sh">Zodiac</h3><div class="cy-czod"></div></section>' +
      '<section class="cy-csec"><h3 class="cy-sh">Most common associations</h3><div class="cy-cassoc"></div></section>';
    P.vchart.querySelector('.cy-cq').value = P.cq || '';
    P.cview = { x: 0, y: 0, w: CH_SIZE };
    bindZoom(P.vchart.querySelector('.cy-chartsvg'));
    renderChart();
  }
  function renderChart() {
    if (!P || !P.chartBuilt) return;
    var c = cfState(), owned = Model.ownedMap(coll, 'own'), CP = chartPoints(), by = c.by, act = chartActive(c);
    var match = {}, nMatch = 0, pool = [];
    D.list.forEach(function (e) { if (chartMatch(e, c, owned)) { match[e.id] = 1; nMatch++; pool.push(e); } });
    P.chMatch = match;
    // ---- quadrant scatter ----
    var S = CH_SIZE, m = S / 2, lo = CH_PAD - 34, hi = S - lo;
    function X(x) { return m + x * CH_SC; } function Y(y) { return m - y * CH_SC; }
    var g = '<defs><radialGradient id="cy-cglow"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>' +
      '<rect x="' + m + '" y="' + lo + '" width="' + (hi - m) + '" height="' + (m - lo) + '" class="q1"/><rect x="' + lo + '" y="' + lo + '" width="' + (m - lo) + '" height="' + (m - lo) + '" class="q2"/>' +
      '<rect x="' + lo + '" y="' + m + '" width="' + (m - lo) + '" height="' + (hi - m) + '" class="q3"/><rect x="' + m + '" y="' + m + '" width="' + (hi - m) + '" height="' + (hi - m) + '" class="q4"/>' +
      [-2, -1, 1, 2].map(function (t) { return '<line x1="' + X(t) + '" y1="' + lo + '" x2="' + X(t) + '" y2="' + hi + '" class="q-g"/><line x1="' + lo + '" y1="' + Y(t) + '" x2="' + hi + '" y2="' + Y(t) + '" class="q-g"/>'; }).join('') +
      '<line x1="' + lo + '" y1="' + m + '" x2="' + hi + '" y2="' + m + '" class="q-a"/><line x1="' + m + '" y1="' + lo + '" x2="' + m + '" y2="' + hi + '" class="q-a"/>' +
      '<text x="' + m + '" y="' + (lo - 3) + '" class="q-t">▲ uplifting</text><text x="' + m + '" y="' + (hi + 11) + '" class="q-t">grounding ▼</text>' +
      '<text x="' + (lo - 3) + '" y="' + m + '" class="q-t" transform="rotate(-90 ' + (lo - 3) + ' ' + m + ')">◀ calming</text><text x="' + (hi + 3) + '" y="' + m + '" class="q-t" transform="rotate(90 ' + (hi + 3) + ' ' + m + ')">energizing ▶</text>' +
      '<text x="' + (lo + 6) + '" y="' + (lo + 13) + '" class="q-c q-cl">Serene</text><text x="' + (hi - 6) + '" y="' + (lo + 13) + '" class="q-c q-cr">Inspiring</text>' +
      '<text x="' + (lo + 6) + '" y="' + (hi - 6) + '" class="q-c q-cl">Soothing</text><text x="' + (hi - 6) + '" y="' + (hi - 6) + '" class="q-c q-cr">Empowering</text>';
    var dimmed = '', lit = '';
    CP.pts.forEach(function (p, i) {
      var on = !!match[p.e.id], col = dotHex(p.e, by);
      var circ = '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + (on && act ? 3.6 : 3.1) + '" data-i="' + i + '" class="' + (on ? (act ? 'q-p hi' : 'q-p') : 'q-p off') + (col ? '' : ' q-none') + '"' + (col ? ' style="fill:' + col + '"' : '') + '/>';
      if (on) lit += circ; else dimmed += circ;
    });
    g += '<g>' + dimmed + '</g><g>' + lit + '</g><g class="q-selg"></g>';
    var svg = P.vchart.querySelector('.cy-chartsvg'); svg.innerHTML = g;
    // ---- controls / chips / legend ----
    [].forEach.call(P.vchart.querySelectorAll('[data-cby]'), function (b) { var on = b.getAttribute('data-cby') === by; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    var chips = '';
    function chip(label, k, v) { chips += '<button type="button" class="cy-achip" data-crk="' + k + '" data-crv="' + esc(v == null ? '' : v) + '">' + esc(label) + ' <span aria-hidden="true">×</span></button>'; }
    c.ch.forEach(function (x) { chip(Model.label('chakra', x) + ' chakra', 'ch', x); });
    c.el.forEach(function (x) { chip(Model.label('element', x), 'el', x); });
    c.zo.forEach(function (x) { chip(Model.ZODIAC_SYM[x] + '\uFE0E ' + Model.ZODIAC[x], 'zo', x); });
    c.as.forEach(function (x) { chip(x, 'as', x); });
    if (c.owned) chip('My collection', 'owned');
    if (c.cat) chip('Catalog filters', 'cat');
    var catOn = filterCount() > 0;
    P.vchart.querySelector('.cy-cchips').innerHTML = chips +
      '<button type="button" class="cy-chip' + (c.owned ? ' on' : '') + '" data-act="cowned">In my collection</button>' +
      (catOn ? '<button type="button" class="cy-chip' + (c.cat ? ' on' : '') + '" data-act="ccat">Use catalog filters (' + filterCount() + ')</button>' : '') +
      (act ? '<button type="button" class="cy-link" data-act="cclear">Clear</button>' : '');
    P.vchart.querySelector('.cy-clegend').innerHTML = legendHtml(by);
    var plotted = CP.pts.filter(function (p) { return match[p.e.id]; }).length;
    P.vchart.querySelector('.cy-cnote').textContent = (act ? nMatch + ' of ' + D.list.length + ' stones match · ' + plotted + ' on the chart. ' : CP.pts.length + ' stones plotted. ') +
      'Tap a dot to see what it is · pinch or ＋ to zoom.' + (CP.none ? ' ' + CP.none + ' have no traditional meaning and aren’t plotted.' : '');
    // ---- matching stones (only when narrowed) ----
    var mbox = P.vchart.querySelector('.cy-cmatch');
    if (act && nMatch) {
      pool.sort(function (a, b) { return a.rsc - b.rsc || a.n.localeCompare(b.n); });
      var shown = pool.slice(0, P.cmore ? 400 : 36);
      mbox.innerHTML = '<div class="cy-ml">Matching stones</div><div class="cy-cml">' + shown.map(function (e) { return '<button type="button" class="cy-kid" data-open="' + e.id + '">' + artBox(e, 'pol', 28) + '<span>' + esc(e.n) + '</span></button>'; }).join('') +
        (pool.length > shown.length ? '<button type="button" class="cy-link" data-act="cmore">+' + (pool.length - shown.length) + ' more</button>' : '') + '</div>';
      paintArt(mbox);
    } else mbox.innerHTML = act ? '<div class="cy-empty">No stones match these filters.</div>' : '';
    // ---- side charts (counts over the matching pool; bars show the share of all stones) ----
    P.vchart.querySelector('.cy-cchak').innerHTML = chakraBars(pool, c);
    P.vchart.querySelector('.cy-celem').innerHTML = elementDonut(pool, c);
    P.vchart.querySelector('.cy-czod').innerHTML = zodiacWheel(pool, c);
    P.vchart.querySelector('.cy-cassoc').innerHTML = assocCloud(pool, c);
    renderIntent();
    if (P.ctip != null) showTip(P.ctip, true); else hideTip();
  }
  function legendHtml(by) {
    var items = [];
    if (by === 'stone') return '<span class="cy-faint">Each dot is painted in its stone’s own color; clusters run through the rainbow.</span>';
    if (by === 'chakra') items = Model.CHAKRAS.map(function (c) { return [c.hex, c.label]; });
    if (by === 'element') items = Model.ELEMENTS.map(function (c) { return [c.hex, c.icon + ' ' + c.label]; });
    if (by === 'rarity') items = [1, 2, 3, 4, 5].map(function (r) { return [RAR_HEX[r], Model.RARITY[r]]; });
    if (by === 'value') items = [1, 2, 3, 4, 5].map(function (v) { return [VAL_HEX[v], Model.valueText(v) + ' ' + Model.VALUE[v]]; });
    return items.map(function (x) { return '<span class="cy-lg"><i style="background:' + x[0] + '"></i>' + esc(x[1]) + '</span>'; }).join('') + '<span class="cy-lg"><i class="none"></i>none</span>';
  }
  function chakraBars(pool, c) {
    var cnt = {}, max = 1;
    Model.CHAKRAS.forEach(function (k) { cnt[k.id] = 0; });
    pool.forEach(function (e) { e.ch.forEach(function (x) { if (cnt[x] != null) cnt[x]++; }); });
    Model.CHAKRAS.forEach(function (k) { max = Math.max(max, cnt[k.id]); });
    return '<div class="cy-cbars">' + Model.CHAKRAS.slice().reverse().map(function (k) {
      var on = c.ch.indexOf(k.id) >= 0, n = cnt[k.id];
      var top = pool.filter(function (e) { return e.ch.indexOf(k.id) >= 0; }).sort(function (a, b) { return a.rsc - b.rsc; }).slice(0, 8);
      return '<button type="button" class="cy-cbr' + (on ? ' on' : '') + '" data-cf="ch" data-cv="' + k.id + '" aria-pressed="' + on + '" style="--h:' + k.hex + '">' +
        '<span class="cy-cbl"><i></i>' + esc(k.label) + '</span><span class="cy-cbt"><b style="width:' + (n ? Math.max(2, n / max * 100) : 0).toFixed(1) + '%"></b></span><span class="cy-cbn cy-num">' + n + '</span>' +
        '<span class="cy-cbd">' + top.map(function (e) { return '<i style="background:' + stoneHex(e) + '" title="' + esc(e.n) + '"></i>'; }).join('') + '</span></button>';
    }).join('') + '</div>';
  }
  function arcPath(cx, cy, r0, r1, a0, a1) {
    function pt(r, a) { return (cx + r * Math.cos(a)).toFixed(2) + ' ' + (cy + r * Math.sin(a)).toFixed(2); }
    var big = a1 - a0 > Math.PI ? 1 : 0;
    return 'M' + pt(r1, a0) + 'A' + r1 + ' ' + r1 + ' 0 ' + big + ' 1 ' + pt(r1, a1) + 'L' + pt(r0, a1) + 'A' + r0 + ' ' + r0 + ' 0 ' + big + ' 0 ' + pt(r0, a0) + 'Z';
  }
  function elementDonut(pool, c) {
    var cnt = {}, tot = 0;
    Model.ELEMENTS.forEach(function (k) { cnt[k.id] = 0; });
    pool.forEach(function (e) { e.el.forEach(function (x) { if (cnt[x] != null) { cnt[x]++; tot++; } }); });
    var a = -Math.PI / 2, svg = '<svg class="cy-donut" viewBox="0 0 160 160" role="img" aria-label="Elements">';
    if (!tot) svg += '<circle cx="80" cy="80" r="56" class="cy-dempty"/>';
    Model.ELEMENTS.forEach(function (k) {
      var n = cnt[k.id]; if (!n) return;
      var span = n / tot * Math.PI * 2, on = c.el.indexOf(k.id) >= 0, gap = Math.min(0.03, span / 4);
      svg += '<path d="' + arcPath(80, 80, on ? 40 : 44, on ? 76 : 72, a + gap, a + span - gap) + '" style="fill:' + k.hex + '" class="cy-dseg' + (on ? ' on' : '') + '"><title>' + esc(k.label + ': ' + n) + '</title></path>';
      a += span;
    });
    svg += '<text x="80" y="78" class="cy-dn">' + pool.filter(function (e) { return e.el.length; }).length + '</text><text x="80" y="94" class="cy-dl">stones</text></svg>';
    return '<div class="cy-donutw">' + svg + '<div class="cy-dleg">' + Model.ELEMENTS.map(function (k) {
      var on = c.el.indexOf(k.id) >= 0;
      return '<button type="button" class="cy-dlb' + (on ? ' on' : '') + '" data-cf="el" data-cv="' + k.id + '" aria-pressed="' + on + '" style="--h:' + k.hex + '"><i></i>' + k.icon + ' ' + esc(k.label) + '<b class="cy-num">' + cnt[k.id] + '</b></button>';
    }).join('') + '</div></div>';
  }
  function zodiacWheel(pool, c) {
    var cnt = {}, max = 1;
    ZOD_ORDER.forEach(function (z) { cnt[z] = 0; });
    pool.forEach(function (e) { e.zo.forEach(function (z) { if (cnt[z] != null) cnt[z]++; }); });
    ZOD_ORDER.forEach(function (z) { max = Math.max(max, cnt[z]); });
    var svg = '<svg class="cy-zod" viewBox="0 0 240 240" role="img" aria-label="Zodiac wheel"><circle cx="120" cy="120" r="34" class="cy-zc"/>';
    ZOD_ORDER.forEach(function (z, i) {
      var a0 = -Math.PI / 2 + i * Math.PI / 6, a1 = a0 + Math.PI / 6, n = cnt[z], on = c.zo.indexOf(z) >= 0;
      var r1 = 48 + (n / max) * 62, mid = (a0 + a1) / 2;
      svg += '<path d="' + arcPath(120, 120, 38, 112, a0 + 0.02, a1 - 0.02) + '" class="cy-zbg"/>';
      svg += '<path d="' + arcPath(120, 120, 38, n ? r1 : 40, a0 + 0.02, a1 - 0.02) + '" style="fill:' + ZOD_HEX[z] + '" class="cy-zseg' + (on ? ' on' : '') + '"/>';
      svg += '<g class="cy-zhit' + (on ? ' on' : '') + '" data-zo="' + z + '"><path d="' + arcPath(120, 120, 34, 118, a0, a1) + '" fill="transparent"/>' +
        '<text x="' + (120 + 100 * Math.cos(mid)).toFixed(1) + '" y="' + (120 + 100 * Math.sin(mid) + 4).toFixed(1) + '" class="cy-zs">' + Model.ZODIAC_SYM[z] + '\uFE0E</text>' +
        '<title>' + esc(Model.ZODIAC[z] + ': ' + n + ' stones') + '</title></g>';
    });
    svg += '<text x="120" y="118" class="cy-dn">' + pool.filter(function (e) { return e.zo.length; }).length + '</text><text x="120" y="133" class="cy-dl">with signs</text></svg>';
    var sel = c.zo.length ? '' : '<p class="cy-faint cy-zhint">Tap a sign to see its stones.</p>';
    return '<div class="cy-zodw">' + svg + sel + '<div class="cy-zleg">' + ZOD_ORDER.map(function (z) {
      var on = c.zo.indexOf(z) >= 0;
      return '<button type="button" class="cy-chip sm' + (on ? ' on' : '') + '" data-cf="zo" data-cv="' + z + '" aria-pressed="' + on + '">' + Model.ZODIAC_SYM[z] + '\uFE0E ' + esc(Model.ZODIAC[z]) + ' <b class="cy-num">' + cnt[z] + '</b></button>';
    }).join('') + '</div></div>';
  }
  function assocCloud(pool, c) {
    var cnt = {};
    pool.forEach(function (e) { e.maj.forEach(function (m) { cnt[m] = (cnt[m] || 0) + 2; }); e.min.forEach(function (m) { cnt[m] = (cnt[m] || 0) + 1; }); });
    c.as.forEach(function (a) { if (!cnt[a]) cnt[a] = 0; });
    var top = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a] || a.localeCompare(b); }).slice(0, 36);
    if (!top.length) return '<p class="cy-faint">No associations among these stones.</p>';
    var mx = cnt[top[0]] || 1;
    return '<div class="cy-cloud">' + top.map(function (a, i) {
      var on = c.as.indexOf(a) >= 0, w = 0.78 + 0.62 * Math.sqrt(cnt[a] / mx);
      return '<button type="button" class="cy-cw' + (on ? ' on' : '') + '" data-cf="as" data-cv="' + esc(a) + '" aria-pressed="' + on + '" style="--h:' + MAJ_HUES[i % MAJ_HUES.length] + ';font-size:' + (w * 13).toFixed(1) + 'px">' + esc(a) + '</button>';
    }).join('') + '</div><p class="cy-faint">Tap to show stones with that meaning (major counts double).</p>';
  }
  // ---- tooltip ---------------------------------------------------------------------------------
  function chartPick(ev) {
    var svg = P.vchart.querySelector('.cy-chartsvg'), r = svg.getBoundingClientRect(); if (!r.width) return;
    var V = P.cview, k = V.w / r.width, x = V.x + (ev.clientX - r.left) * k, y = V.y + (ev.clientY - r.top) * k;
    var pts = chartPoints().pts, best = -1, bd = (k * 22) * (k * 22), bestOn = -1, bdOn = bd;
    pts.forEach(function (p, i) {
      var d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (d < bd) { bd = d; best = i; }
      if (P.chMatch[p.e.id] && d < bdOn) { bdOn = d; bestOn = i; }
    });
    var pick = bestOn >= 0 ? bestOn : best;     // prefer highlighted stones near the tap
    if (pick < 0) { hideTip(); return; }
    haptic(5); showTip(pick);
  }
  function showTip(i, quiet) {
    var p = chartPoints().pts[i]; if (!p) { hideTip(); return; }
    P.ctip = i;
    var e = p.e, en = Model.energy(e), w = P.vchart.querySelector('.cy-chartw'), tip = w.querySelector('.cy-ctip'), svg = w.querySelector('.cy-chartsvg');
    var col = stoneHex(e);
    w.querySelector('.q-selg').innerHTML = '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="11" class="q-ring" style="stroke:' + col + '"/><circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="5" class="q-sel" style="fill:' + col + '"/>';
    tip.innerHTML = '<div class="cy-ctop">' + artBox(e, prefs.view === 'raw' ? 'raw' : 'pol', 52) + '<div class="cy-ctx"><b>' + esc(e.n) + '</b><span>' + esc(Model.quadrantLabel(en)) + '</span>' +
      '<span class="cy-ctm">' + rarityPill(e) + ' ' + valueTag(e) + '</span></div>' +
      '<button type="button" class="cy-ib cy-ctx-x" data-act="ctipx" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
      (e.maj.length ? '<div class="cy-tags">' + e.maj.slice(0, 4).map(function (m, j) { return '<span class="cy-maj" style="--h:' + MAJ_HUES[j % MAJ_HUES.length] + '">' + esc(m) + '</span>'; }).join('') + '</div>' : '') +
      (e.ch.length ? '<div class="cy-cchk">' + e.ch.map(function (x) { var ck = Model.MAP.chakra[x]; return '<span style="--h:' + ck.hex + '"><i></i>' + esc(ck.label) + '</span>'; }).join('') + '</div>' : '') +
      '<button type="button" class="cy-btn primary cy-cgo" data-open="' + e.id + '">View details ›</button>';
    tip.hidden = false;
    paintArt(tip);
    var V = P.cview, wr = w.getBoundingClientRect(), sr = svg.getBoundingClientRect(), k = sr.width / V.w;
    var px = sr.left - wr.left + (p.x - V.x) * k, py = sr.top - wr.top + (p.y - V.y) * k;
    if (px < 0 || py < 0 || px > sr.width + (sr.left - wr.left) || py > sr.height + (sr.top - wr.top)) { hideTip(); return; }
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    var left = Math.max(4, Math.min(wr.width - tw - 4, px - tw / 2));
    var top = py - th - 16; if (top < 4) top = py + 16;
    tip.style.left = left + 'px'; tip.style.top = Math.max(4, Math.min(top, wr.height - th - 4)) + 'px';
    if (!quiet) { try { tip.querySelector('.cy-cgo').focus({ preventScroll: true }); } catch (x) {} }
  }
  function hideTip() {
    if (!P || !P.vchart) return;
    P.ctip = null;
    var tip = P.vchart.querySelector('.cy-ctip'); if (tip) { tip.hidden = true; tip.innerHTML = ''; }
    var sg = P.vchart.querySelector('.q-selg'); if (sg) sg.innerHTML = '';
  }
  function toggleCf(k, v) {
    var c = cfState(), a = c[k], i = a.indexOf(v);
    if (i >= 0) a.splice(i, 1); else a.push(v);
    P.cmore = false; savePrefs(); haptic(5); renderChart();
  }
  // Returns true when the click was handled by the chart.
  function chartClick(ev) {
    if (!P || P.tab !== 'chart' || !P.vchart || !P.vchart.contains(ev.target)) return false;
    var c = cfState(), t = ev.target;
    if (t.closest('.cy-chartsvg')) { if (P.cdrag) { P.cdrag = false; return true; } chartPick(ev); return true; }
    if (P.ctip != null && !t.closest('.cy-ctip')) hideTip();
    var z = t.closest('[data-zo]'); if (z) { toggleCf('zo', z.getAttribute('data-zo')); return true; }
    var b = t.closest('button'); if (!b) return false;
    if (b.hasAttribute('data-ip')) { intentPreset(+b.getAttribute('data-ip')); return true; }
    if (b.hasAttribute('data-cby')) { c.by = b.getAttribute('data-cby'); savePrefs(); renderChart(); return true; }
    if (b.hasAttribute('data-cf')) { toggleCf(b.getAttribute('data-cf'), b.getAttribute('data-cv')); return true; }
    if (b.hasAttribute('data-crk')) {
      var k = b.getAttribute('data-crk');
      if (k === 'owned' || k === 'cat') c[k] = false; else toggleCf(k, b.getAttribute('data-crv'));
      savePrefs(); renderChart(); return true;
    }
    switch (b.getAttribute('data-act')) {
      case 'cowned': c.owned = !c.owned; savePrefs(); renderChart(); return true;
      case 'ccat': c.cat = !c.cat; savePrefs(); renderChart(); return true;
      case 'cclear': c.ch = []; c.el = []; c.zo = []; c.as = []; c.owned = false; c.cat = false; P.cq = ''; var qi = P.vchart.querySelector('.cy-cq'); if (qi) qi.value = ''; savePrefs(); renderChart(); return true;
      case 'cmore': P.cmore = true; renderChart(); return true;
      case 'ctipx': hideTip(); return true;
      case 'ireset': cfState().iw = {}; savePrefs(); renderIntent(); return true;
      case 'czin': zoomBy(1 / 1.6); return true;
      case 'czout': zoomBy(1.6); return true;
      case 'czreset': setView(0, 0, CH_SIZE); return true;
    }
    return false;
  }

  // ---- zoom & pan (pinch, ctrl/⌘ + wheel or trackpad pinch, double-tap, ＋ / − buttons) -------------
  var CZ_MIN = CH_SIZE / 6;
  function setView(x, y, w) {
    if (!P || !P.cview) return;
    w = Math.max(CZ_MIN, Math.min(CH_SIZE, w));
    x = Math.max(0, Math.min(CH_SIZE - w, x)); y = Math.max(0, Math.min(CH_SIZE - w, y));
    P.cview = { x: x, y: y, w: w };
    var svg = P.vchart && P.vchart.querySelector('.cy-chartsvg'); if (!svg) return;
    svg.setAttribute('viewBox', x.toFixed(2) + ' ' + y.toFixed(2) + ' ' + w.toFixed(2) + ' ' + w.toFixed(2));
    var zoomed = w < CH_SIZE - 0.5;
    svg.style.touchAction = zoomed ? 'none' : 'pan-x pan-y';
    svg.classList.toggle('zoomed', zoomed);
    svg.style.setProperty('--cz', (CH_SIZE / w).toFixed(3));
    var rb = P.vchart.querySelector('[data-act="czreset"]'); if (rb) rb.hidden = !zoomed;
    if (P.ctip != null) showTip(P.ctip, true);
  }
  // Zoom by factor f (<1 zooms in) around a client point (default: the center).
  function zoomBy(f, cx, cy) {
    var svg = P.vchart.querySelector('.cy-chartsvg'), r = svg.getBoundingClientRect(), V = P.cview; if (!r.width) return;
    var fx = cx == null ? 0.5 : (cx - r.left) / r.width, fy = cy == null ? 0.5 : (cy - r.top) / r.height;
    var ax = V.x + fx * V.w, ay = V.y + fy * V.w, w = Math.max(CZ_MIN, Math.min(CH_SIZE, V.w * f));
    setView(ax - fx * w, ay - fy * w, w);
  }
  function bindZoom(svg) {
    var pts = {}, start = null, lastTap = 0;
    function list() { return Object.keys(pts).map(function (k) { return pts[k]; }); }
    function snap() {
      var a = list(), r = svg.getBoundingClientRect(), V = P.cview;
      if (!a.length || !r.width) return null;
      var mx = 0, my = 0; a.forEach(function (p) { mx += p.x; my += p.y; }); mx /= a.length; my /= a.length;
      var d = a.length > 1 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0;
      return { mx: mx, my: my, d: d, n: a.length, V: { x: V.x, y: V.y, w: V.w }, r: r, moved: false };
    }
    svg.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      start = snap();
      if (start && start.n > 1) { P.cdrag = true; hideTip(); }
    });
    svg.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId] || !start) return;
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      var a = list(), r = start.r, k = start.V.w / r.width;
      var mx = 0, my = 0; a.forEach(function (p) { mx += p.x; my += p.y; }); mx /= a.length; my /= a.length;
      if (a.length > 1 && start.n > 1 && start.d > 10) {
        var d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), w = Math.max(CZ_MIN, Math.min(CH_SIZE, start.V.w * start.d / Math.max(10, d)));
        var ax = start.V.x + (start.mx - r.left) * k, ay = start.V.y + (start.my - r.top) * k;   // anchor under the original midpoint
        setView(ax - (mx - r.left) / r.width * w, ay - (my - r.top) / r.height * w, w);
        e.preventDefault();
      } else if (a.length === 1 && start.V.w < CH_SIZE - 0.5) {
        var dx = mx - start.mx, dy = my - start.my;
        if (!start.moved && Math.hypot(dx, dy) > 6) { start.moved = true; P.cdrag = true; hideTip(); }
        if (start.moved) { setView(start.V.x - dx * k, start.V.y - dy * k, start.V.w); e.preventDefault(); }
      }
    });
    function up(e) {
      if (!pts[e.pointerId]) return;
      delete pts[e.pointerId];
      start = snap();   // re-anchor the remaining finger so the view doesn't jump
      if (!start && e.type === 'pointerup' && !P.cdrag) {
        var now = Date.now();
        if (now - lastTap < 300) { P.cdrag = true; if (P.cview.w < CH_SIZE - 0.5) setView(0, 0, CH_SIZE); else zoomBy(1 / 2.5, e.clientX, e.clientY); lastTap = 0; }
        else lastTap = now;
      }
      if (!start && P.cdrag) setTimeout(function () { if (P) P.cdrag = false; }, 350);
    }
    svg.addEventListener('pointerup', up);
    svg.addEventListener('pointercancel', up);
    svg.addEventListener('wheel', function (e) {
      if (!e.ctrlKey && !e.metaKey) return;   // trackpad pinch arrives as ctrl + wheel
      e.preventDefault();
      zoomBy(Math.exp(e.deltaY * 0.01), e.clientX, e.clientY);
    }, { passive: false });
    ['gesturestart', 'gesturechange'].forEach(function (n) { svg.addEventListener(n, function (e) { e.preventDefault(); }); });
    setView(0, 0, CH_SIZE);
  }

  // ---- intentions: sliders → best-matching stones ----------------------------------------------------
  var INTENTS = [
    { id: 'luck', label: 'Luck', icon: '🍀', hex: '#16a34a', re: /luck|fortune|prosper|abundan|wealth|money|success|opportunit|wish|manifest|merchant|good fortune/ },
    { id: 'mot', label: 'Motivation', icon: '🔥', hex: '#ea580c', re: /motivat|vitality|^energy|energy renewal|drive|ambition|willpower|^will$|stamina|endurance|persever|persist|determin|resolve|discipline|empower|personal power|inner power|inner fire|purpose|courage|^power/, en: 1 },
    { id: 'conf', label: 'Confidence', icon: '🦁', hex: '#d97706', re: /confiden|self-worth|self-esteem|self-assur|leadership|courage|personal power|authority|independence|dignity|self-respect|public speaking/ },
    { id: 'calm', label: 'Calm', icon: '🌊', hex: '#0ea5e9', re: /calm|peace|stress|anxiety|sooth|tranquil|seren|relax|panic|worry|comfort|gentle|patience|^rest$|steadiness/, en: -1 },
    { id: 'love', label: 'Love', icon: '💗', hex: '#db2777', re: /love|heart|compassion|romance|relationship|marriage|fidelity|kindness|forgiv|friendship|attraction|sensual|seduct|nurtur|family|reconcil|self-compassion/, ch: 'H' },
    { id: 'prot', label: 'Protection', icon: '🛡️', hex: '#475569', re: /protect|shield|ward|grounding|stabil|boundar|negativ|envy|jealous|ill will|ill-wish|survival|safe travel|dispelling fear/, ch: 'R' },
    { id: 'focus', label: 'Focus', icon: '🎯', hex: '#2563eb', re: /focus|clarity|clear thinking|study|learning|memory|mental|concentrat|logic|intellect|decision|order|organiz|problem|rational|discipline/ },
    { id: 'intu', label: 'Intuition', icon: '🔮', hex: '#7c3aed', re: /intuition|psychic|spiritual|meditat|cosmic|insight|vision|angelic|awaken|higher|divine|prayer|channel|telepath|scry|prophe|magic|mystery|astral|journey|guidance/, ch: 'E' },
    { id: 'crea', label: 'Creativity', icon: '🎨', hex: '#f59e0b', re: /creativ|inspiration|imagination|expression|playful|joy|spontane|laughter|humor|happiness|optimism|positivity|adventure|blossoming/, ch: 'S' },
    { id: 'heal', label: 'Healing', icon: '🌱', hex: '#059669', re: /heal|renew|cleans|purif|detox|transformation|rebirth|regenerat|recovery|letting go|releas|new beginnings|change|transition|grief|emotional first aid/ },
    { id: 'sleep', label: 'Sleep', icon: '🌙', hex: '#4f46e5', re: /sleep|dream|nightmare|relaxation|^rest$|calming children/ },
    { id: 'bal', label: 'Balance', icon: '⚖️', hex: '#0d9488', re: /balance|harmony|alignment|centering|wholeness|unity|integration|neutrality|union of opposites|seeing both sides/ }
  ];
  var IPRESETS = [
    { label: 'Job interview', icon: '💼', v: { conf: 90, mot: 60, focus: 60, calm: 50 } },
    { label: 'Better sleep', icon: '😴', v: { sleep: 100, calm: 80 } },
    { label: 'Money & luck', icon: '💰', v: { luck: 100, mot: 40 } },
    { label: 'Heartbreak', icon: '💔', v: { love: 70, heal: 100, calm: 50 } },
    { label: 'Study session', icon: '📚', v: { focus: 100, calm: 40, mot: 40 } },
    { label: 'New chapter', icon: '🌅', v: { heal: 80, conf: 60, luck: 50 } },
    { label: 'Safe travels', icon: '🧳', v: { prot: 100, calm: 40 } },
    { label: 'Creative block', icon: '✏️', v: { crea: 100, mot: 60, intu: 30 } }
  ];
  function iwState() { var c = cfState(); if (!c.iw || typeof c.iw !== 'object') c.iw = {}; return c.iw; }
  // Per stone, per intention: 0–1 strength and the association words that earned it (cached).
  function intentVec(e) {
    if (e._iv && e._iv.D === D) return e._iv;
    var v = { D: D, s: {}, w: {} }, en = Model.energy(e);
    INTENTS.forEach(function (d) {
      var sc = 0, words = [];
      // A major association is a strong signal; each extra matching word adds a little (diminishing).
      var nM = 0, nm = 0;
      e.maj.forEach(function (m) { if (d.re.test(m.toLowerCase())) { nM++; words.push(m); } });
      e.min.forEach(function (m) { if (d.re.test(m.toLowerCase())) { nm++; words.push(m); } });
      if (nM) sc = Math.min(1, 0.8 + 0.1 * Math.min(2, nM - 1) + 0.05 * Math.min(2, nm));
      else if (nm) sc = 0.45 + 0.1 * Math.min(2, nm - 1);
      if (d.en && en && !en.est && en.x * d.en > 0) sc = Math.min(1, sc + 0.12 * Math.abs(en.x));
      if (d.ch && e.ch.indexOf(d.ch) >= 0) sc = Math.min(1, sc + (sc ? 0.08 : 0.15));
      v.s[d.id] = sc; v.w[d.id] = words;
    });
    v.raw = 0; INTENTS.forEach(function (d) { v.raw += v.s[d.id]; });
    e._iv = v;
    return v;
  }
  function intentRank(pool) {
    var iw = iwState(), dims = INTENTS.filter(function (d) { return (iw[d.id] || 0) > 0; }), tot = 0;
    dims.forEach(function (d) { tot += iw[d.id]; });
    if (!tot) return null;
    var out = [];
    pool.forEach(function (e) {
      if (!e.maj.length && !e.min.length) return;
      var v = intentVec(e), s = 0, hits = 0;
      dims.forEach(function (d) { var x = v.s[d.id]; s += iw[d.id] * x; if (x >= 0.5) hits++; });
      s /= tot;
      if (e.t === 'syn') s *= 0.85;   // man-made / treated stones rank below natural ones
      if (s <= 0.05) return;
      out.push({ e: e, s: s, hits: hits, v: v });
    });
    out.sort(function (a, b) { return b.s - a.s || b.hits - a.hits || (b.v.raw - a.v.raw) || a.e.rsc - b.e.rsc || a.e.n.localeCompare(b.e.n); });
    return { list: out, dims: dims };
  }
  function renderIntent() {
    if (!P || !P.vchart) return;
    var box = P.vchart.querySelector('.cy-ires'); if (!box) return;
    var iw = iwState();
    [].forEach.call(P.vchart.querySelectorAll('[data-iw]'), function (r) {
      var v = iw[r.getAttribute('data-iw')] || 0;
      if (+r.value !== v) r.value = v;
      r.style.setProperty('--p', v + '%');
      var b = r.parentNode.querySelector('.cy-iwv'); if (b) b.textContent = v ? v : '–';
    });
    var pool = D.list.filter(function (e) { return !P.chMatch || P.chMatch[e.id]; });
    var R = intentRank(pool);
    if (!R) { box.innerHTML = '<div class="cy-empty">Move a slider (or pick a preset) to see your best stones.</div>'; return; }
    if (!R.list.length) { box.innerHTML = '<div class="cy-empty">No stones carry those meanings' + (chartActive(cfState()) ? ' within the current filters' : '') + '.</div>'; return; }
    var top = R.list.slice(0, 10), best = top[0].s;
    box.innerHTML = (chartActive(cfState()) ? '<p class="cy-faint cy-inote">Within the chart filters above.</p>' : '') + '<ol class="cy-ilist">' + top.map(function (r, i) {
      var pctv = Math.round(r.s * 100), dimsHit = R.dims.filter(function (d) { return r.v.s[d.id] > 0; }).sort(function (a, b) { return iw[b.id] * r.v.s[b.id] - iw[a.id] * r.v.s[a.id]; });
      return '<li><button type="button" class="cy-irow" data-open="' + r.e.id + '">' +
        '<span class="cy-irk cy-num">' + (i + 1) + '</span>' + artBox(r.e, 'pol', 44) +
        '<span class="cy-irm"><b>' + esc(r.e.n) + '</b><span class="cy-irw">' + dimsHit.slice(0, 3).map(function (d) {
          var w = r.v.w[d.id].slice(0, 2).join(', ');
          return '<span class="cy-irt" style="--h:' + d.hex + '">' + d.icon + ' ' + esc(w || d.label.toLowerCase()) + '</span>';
        }).join('') + '</span></span>' +
        '<span class="cy-irs"><b class="cy-num">' + pctv + '%</b><i><em style="width:' + Math.round(r.s / best * 100) + '%"></em></i></span></button></li>';
    }).join('') + '</ol>' + (R.list.length > 10 ? '<p class="cy-faint cy-inote">' + (R.list.length - 10) + ' more stones match partly.</p>' : '');
    paintArt(box);
  }
  var iwT = 0;
  function intentInput(t) {
    var iw = iwState(), k = t.getAttribute('data-iw'), v = Number(t.value);
    if (v > 0) iw[k] = v; else delete iw[k];
    t.style.setProperty('--p', v + '%');
    var b = t.parentNode.querySelector('.cy-iwv'); if (b) b.textContent = v ? v : '–';
    clearTimeout(iwT); iwT = setTimeout(function () { if (!P) return; savePrefs(); renderIntent(); }, 60);
  }
  function intentPreset(i) {
    var p = IPRESETS[i]; if (!p) return;
    var c = cfState(); c.iw = {}; Object.keys(p.v).forEach(function (k) { c.iw[k] = p.v[k]; });
    savePrefs(); haptic(8); renderIntent();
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
        (st.rarest ? '<div class="cy-stat"><b>' + link(st.rarest) + '</b><span>rarest (' + st.rarest.rsc + '/100)</span></div>' : '') + '</div>';
      h += '<div class="cy-bars"><div class="cy-ml">By color</div>' + colors.slice(0, 8).map(function (c) { return '<div class="cy-barr"><span><i class="cy-dot sm" style="background:' + (c === 'mul' ? 'conic-gradient(#e33,#fd3,#3c6,#39f,#a3f,#e33)' : Model.MAP.color[c].hex) + '"></i>' + esc(Model.label('color', c)) + '</span><span class="cy-bt"><i style="width:' + (st.byColor[c] / maxC * 100) + '%"></i></span><b class="cy-num">' + st.byColor[c] + '</b></div>'; }).join('') + '</div>';
      var chs = Model.CHAKRAS.filter(function (c) { return st.byChakra[c.id]; });
      if (chs.length) h += '<div class="cy-bars"><div class="cy-ml">By chakra</div><div class="cy-chk">' + chs.map(function (c) { return '<span class="cy-tag"><i class="cy-dot sm" style="background:' + c.hex + '"></i>' + esc(c.label) + ' <b class="cy-num">' + st.byChakra[c.id] + '</b></span>'; }).join('') + '</div></div>';
    }
    h += '<div class="cy-chead"><span class="cy-ml">' + esc(col.name) + '</span><button type="button" class="cy-btn primary" data-act="item-new">＋ Add stone</button></div>';
    if (!items.length) h += '<div class="cy-empty">' + (col.kind === 'wish' ? 'Your wishlist is empty. Tap ♡ Wishlist on any stone in the catalog.' : 'Nothing here yet. Add stones from the catalog, from an identification result, or with “＋ Add stone”.') + '</div>';
    h += '<div class="cy-list">' + items.slice().reverse().map(function (it) {
      var e = D.byId[it.s]; if (!e) return '';
      var form = Model.FORMS.filter(function (f2) { return f2.id === it.fm; })[0];
      return '<button type="button" class="cy-row" data-item="' + it.id + '">' + artBox(e, it.fm === 'raw' || it.fm === 'cluster' || it.fm === 'specimen' || it.fm === 'geode' ? 'raw' : 'pol', 48) +
        '<span class="cy-rmain"><span class="cy-rn">' + esc(it.nk || e.n) + '</span><span class="cy-rs">' + esc([it.nk ? e.n : '', form ? form.label : '', it.sz, it.wt, it.src].filter(Boolean).join(' · ')) + '</span></span>' +
        '<span class="cy-rmeta">' + (it.pr != null ? '<span class="cy-num">' + money(it.pr) + '</span>' : '') + (it.dt ? '<span class="cy-faint cy-num">' + esc(it.dt) + '</span>' : '') + '</span></button>';
    }).join('') + '</div>';
    P.vcol.innerHTML = h;
    P.vcol.querySelector('.cy-colsel').value = col.id;
    paintArt(P.vcol);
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
  function pickedHtml(e) { return artBox(e, 'pol', 32) + '<b>' + esc(e.n) + '</b><button type="button" class="cy-link" data-act="repick">Change</button>'; }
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
    var lb = ev.target.closest('.cy-lb');
    if (lb) { if (!ev.target.closest('a')) { ev.preventDefault(); closeLightbox(); } return; }
    if (chartClick(ev)) return;
    var t = ev.target.closest('button, summary, [data-open]');
    if (!t || !P.root.contains(t)) return;
    var a = t.getAttribute('data-act');
    if (t.hasAttribute('data-tab')) { P.tab = prefs.tab = t.getAttribute('data-tab'); savePrefs(); if (!P.sheet.hidden) closeSheet(); renderTab(); return; }
    if (t.hasAttribute('data-open')) { P.dview = null; openDetail(t.getAttribute('data-open')); return; }
    if (t.hasAttribute('data-item')) { editItem(t.getAttribute('data-item')); return; }
    if (t.hasAttribute('data-photo')) { openLightbox(+t.getAttribute('data-photo')); return; }
    if (t.hasAttribute('data-fk')) { toggleFilter(t.getAttribute('data-fk'), t.getAttribute('data-fv')); t.classList.toggle('on'); t.setAttribute('aria-pressed', t.classList.contains('on')); renderList(); return; }
    if (t.hasAttribute('data-rk')) {
      var k = t.getAttribute('data-rk'), F = f();
      if (k === 'country' || k === 'owned') delete F[k];
      else if (k === 'hard') { delete F.hMin; delete F.hMax; }
      else if (k === 'rs') { delete F.rsMin; delete F.rsMax; }
      else toggleFilter(k, t.getAttribute('data-rv'));
      savePrefs(); renderFilterPanel(); renderList(); return;
    }
    if (t.hasAttribute('data-view')) { prefs.view = t.getAttribute('data-view'); savePrefs(); renderList(true); return; }
    if (t.hasAttribute('data-dview')) { P.dview = t.getAttribute('data-dview'); prefs.view = P.dview; savePrefs(); openDetail(P.detail, false, true); return; }
    if (t.hasAttribute('data-jump')) { var sec = P.sheet.querySelector('[data-sec="' + t.getAttribute('data-jump') + '"]'); if (sec) { var hd = P.sheet.querySelector('.cy-shead'); P.sheet.scrollTo({ top: sec.offsetTop - (hd ? hd.offsetHeight : 0) - 4, behavior: 'smooth' }); } return; }
    // wizard
    if (t.hasAttribute('data-wstart')) { wizStart(t.getAttribute('data-wstart')); return; }
    if (t.hasAttribute('data-ans')) { wizAnswer(P.wz.cur, t.getAttribute('data-ans')); return; }
    if (t.hasAttribute('data-mans')) {
      var q = Model.Q[P.wz.cur], v = t.getAttribute('data-mans'), sel = (P.wzSel || []).slice(), i = sel.indexOf(v);
      if (i >= 0) sel.splice(i, 1);
      else if (v === 'none') sel = ['none'];
      else { sel = sel.filter(function (x) { return x !== 'none'; }); sel.push(v); if (sel.length > q.max) sel.shift(); }
      P.wzSel = sel; haptic(5);
      [].forEach.call(P.vwiz.querySelectorAll('[data-mans]'), function (b) { var on = sel.indexOf(b.getAttribute('data-mans')) >= 0; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      var go = P.vwiz.querySelector('[data-act="wmnext"]'); if (go) go.disabled = !sel.length;
      return;
    }
    if (t.hasAttribute('data-wedit')) { P.wz.cur = t.getAttribute('data-wedit'); P.wz.view = 'q'; P.wzSel = null; saveWiz(); renderWiz(); wizTop(); return; }
    if (t.hasAttribute('data-addid')) { quickAdd(t.getAttribute('data-addid'), 'own'); return; }
    if (t.hasAttribute('data-form')) { P.edit.fm = P.edit.fm === t.getAttribute('data-form') ? '' : t.getAttribute('data-form'); [].forEach.call(P.sheet.querySelectorAll('[data-form]'), function (b) { b.classList.toggle('on', b.getAttribute('data-form') === P.edit.fm); }); return; }
    if (t.hasAttribute('data-pick')) {
      var pe = D.byId[t.getAttribute('data-pick')]; P.edit.s = pe.id;
      P.sheet.querySelector('.cy-pick').innerHTML = pickedHtml(pe); P.sheet.querySelector('.cy-psearch').hidden = true;
      paintArt(P.sheet);
      try { document.activeElement.blur(); } catch (x) {}
      return;
    }
    switch (a) {
      case 'filters': var fp = P.vcat.querySelector('.cy-fpanel'); fp.hidden = !fp.hidden; P.vcat.querySelector('.cy-fbtn').classList.toggle('on', !fp.hidden); return;
      case 'fclear': prefs.f = {}; savePrefs(); renderFilterPanel(); renderList(); return;
      case 'owned': f().owned = !f().owned; savePrefs(); t.classList.toggle('on', !!f().owned); renderList(); return;
      case 'more': P.shown += 80; renderList(true); return;
      case 'back': if (P.hist && P.hist.length && P.sheet.classList.contains('cy-detail')) { openDetail(P.hist.pop(), false); } else closeSheet(); return;
      case 'lbclose': closeLightbox(); return;
      case 'add-own': quickAdd(P.detail, 'own'); return;
      case 'add-wish': quickAdd(P.detail, 'wish'); return;
      case 'wresume': P.wz.view = P.wz.cur ? 'q' : 'res'; saveWiz(); renderWiz(); return;
      case 'wskip': wizSkip(); return;
      case 'wback': wizBack(); return;
      case 'wres': P.wz.view = 'res'; saveWiz(); renderWiz(); wizTop(); return;
      case 'wmore': wizAdvance(); return;
      case 'wlab': wizStart('lab', true); return;
      case 'wreset': P.wz = { mode: P.wz.mode, A: {}, skip: {}, seq: [], cur: null, view: 'intro' }; saveWiz(); renderWiz(); wizTop(); return;
      case 'wmnext': if (P.wzSel && P.wzSel.length) wizAnswer(P.wz.cur, P.wzSel.slice()); return;
      case 'wslide': var r = P.vwiz.querySelector('.cy-wrange'); if (r) wizAnswer(P.wz.cur, Number(r.value)); return;
      case 'wsg': var sg = readSg(); if (sg) wizAnswer(P.wz.cur, sg); return;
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
  function num(s) { var n = parseFloat(String(s || '').replace(',', '.').replace(/[^0-9.]/g, '')); return isFinite(n) ? n : null; }
  function readSg() {
    var box = P.vwiz.querySelector('.cy-sg'); if (!box) return null;
    var a = num(box.querySelector('.cy-sgA').value), b = num(box.querySelector('.cy-sgB').value), d = num(box.querySelector('.cy-sgD').value);
    var sg = a && b && b > 0 ? a / b : d;
    return sg && sg > 0.5 && sg < 25 ? Math.round(sg * 100) / 100 : null;
  }
  var searchT = 0;
  function onInput(ev) {
    var t = ev.target;
    if (t.hasAttribute('data-iw')) { intentInput(t); return; }
    if (t.classList.contains('cy-cq')) { clearTimeout(searchT); searchT = setTimeout(function () { if (!P) return; P.cq = t.value.trim(); P.cmore = false; renderChart(); }, 120); return; }
    if (t.classList.contains('cy-sin')) { clearTimeout(searchT); searchT = setTimeout(function () { if (!P) return; P.q = t.value; renderList(); }, 90); return; }
    if (t.classList.contains('cy-wrange')) {
      var q = Model.Q[t.getAttribute('data-wr')], v = Number(t.value), out = P.vwiz.querySelector('.cy-wval');
      if (out) out.textContent = q.fmt(v);
      sliderPreview(q, v); return;
    }
    if (t.hasAttribute('data-rs')) {
      var F = f(), k = t.getAttribute('data-rs'), val = Number(t.value);
      if (k === 'rsMin') { if (val <= 0) delete F.rsMin; else F.rsMin = val; if (F.rsMax != null && F.rsMax < val) F.rsMax = val; }
      else { if (val >= 100) delete F.rsMax; else F.rsMax = val; if (F.rsMin != null && F.rsMin > val) F.rsMin = val; }
      var lab = P.vcat.querySelector('.cy-rsl'); if (lab) lab.textContent = rsLabel();
      clearTimeout(searchT); searchT = setTimeout(function () { if (!P) return; savePrefs(); renderList(); }, 120); return;
    }
    if (t.closest && t.closest('.cy-sg')) {
      var sg = readSg(), box = P.vwiz.querySelector('.cy-sg');
      box.querySelector('.cy-sgv').textContent = sg ? sg.toFixed(2) : '–';
      box.querySelector('.cy-sghint').textContent = sg ? sgHint(sg) : 'quartz 2.65 · garnet ~4 · pyrite 5';
      box.querySelector('[data-act="wsg"]').disabled = !sg; return;
    }
    if (t.classList.contains('cy-pin')) {
      var res = t.value.trim() ? Model.search(D, t.value, null, 'rel').slice(0, 8) : [];
      P.sheet.querySelector('.cy-pres').innerHTML = res.map(function (r) { return '<button type="button" class="cy-row sm" data-pick="' + r.e.id + '">' + artBox(r.e, 'pol', 28) + '<span class="cy-rmain"><span class="cy-rn">' + esc(r.e.n) + '</span><span class="cy-rs">' + esc(typeLine(r.e)) + '</span></span></button>'; }).join('');
      paintArt(P.sheet);
    }
  }
  function onChange(ev) {
    var t = ev.target;
    if (t.classList.contains('cy-sort')) { prefs.sort = t.value; savePrefs(); renderList(); }
    else if (t.hasAttribute('data-h')) { var v = t.value === '' ? null : Number(t.value); if (v == null) delete f()[t.getAttribute('data-h')]; else f()[t.getAttribute('data-h')] = v; savePrefs(); renderList(); }
    else if (t.classList.contains('cy-country')) { if (t.value) f().country = t.value; else delete f().country; savePrefs(); renderList(); }
    else if (t.classList.contains('cy-wcountry')) { if (t.value) wizAnswer(P.wz.cur, 'ISO:' + t.value); }
    else if (t.hasAttribute('data-rs')) { savePrefs(); renderChips(); }
    else if (t.classList.contains('cy-colsel')) { prefs.col = t.value; savePrefs(); renderCol(); }
    else if (t.classList.contains('cy-file')) { if (t.files && t.files[0]) importJson(t.files[0]); t.value = ''; }
  }
  function onKey(ev) {
    if (!P) return;
    if (ev.key === 'Escape') {
      if (closeLightbox()) { ev.preventDefault(); ev.stopPropagation(); return; }
      if (!P.sheet.hidden) { ev.preventDefault(); ev.stopPropagation(); closeSheet(); return; }
    }
    if (ev.key === 'Enter' && ev.target.classList && ev.target.classList.contains('cy-sin')) { ev.preventDefault(); try { ev.target.blur(); } catch (x) {} var first = P.res && P.res[0]; if (first && P.res.length === 1) openDetail(first.e.id); }
  }

  function cleanup() {
    if (persistT) persistNow();
    clearTimeout(searchT);
    if (P && P.io) { try { P.io.disconnect(); } catch (e) {} }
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
    P = { el: panel, root: root, tab: prefs.tab, vcat: root.querySelector('.cy-vcat'), vwiz: root.querySelector('.cy-vwiz'), vcol: root.querySelector('.cy-vcol'), vchart: root.querySelector('.cy-vchart'), chartBuilt: false, cq: '', sheet: root.querySelector('.cy-sheet'), q: '', shown: 60, catBuilt: false, detail: null, hist: [], io: null };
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
    description: 'Field guide to hundreds of rocks, minerals & gems — photos, rarity & value, fuzzy search, Quick and Lab identification wizards, spiritual charts & your collection',
    icon: '💎',
    tags: 'crystals,crystal,rocks,rock,minerals,mineral,gems,gemstone,gemstones,stones,geology,identify,identification,rockhounding,collection,healing crystals,chakra,birthstone,quartz,amethyst,agate,jasper,field guide,catalog',
    open: open,
    close: close
  });
})();
