/* Crystals art — procedural, deterministic stone illustrations for the Crystals widget.
 *
 *   window.__cadeCrystalArt = { render(entry, mode, sizePx, dpr) -> HTMLCanvasElement,
 *                               renderTo(canvas, entry, mode), clearCache() }
 *
 * entry: a resolved catalog entry (inherited fields merged); uses id n p t c pt hb lu tr sw vz fo h.
 *        Fields may be arrays or space-separated strings.
 * mode:  'pol' (tumbled / cabochon / faceted, chosen per material) or 'raw' (natural habit).
 *
 * Everything is drawn with Canvas 2D: heightfield "shaders" (per-pixel ImageData with layered
 * gradient noise, fBm, domain warping and Worley cells, lit by a studio environment) for
 * organic shapes, and a small flat-shaded 3D mesh renderer for crystal habits, plus crisp
 * vector overlays (glitter, needles, dendrites, stars, highlights). Deterministic per id.
 * Transparent background, square canvas, rendered at devicePixelRatio, cached by id|mode|size.
 */
(function (root) {
  'use strict';
  var PI = Math.PI, TAU = PI * 2;

  // ---- small utilities ---------------------------------------------------------------------
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function sstep(a, b, x) { var t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
  function hashStr(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function ihash(x, y, s) { var h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ s; h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; }
  function arr(v) { return Array.isArray(v) ? v : String(v == null ? '' : v).split(/[\s,]+/).filter(Boolean); }
  function has(a, x) { return a.indexOf(x) >= 0; }

  // colors: linear floats (gamma 2 approximation, fast and good enough for shading)
  function hexLin(h) { h = String(h).replace('#', ''); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; var n = parseInt(h, 16) || 0; var r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255; return [r * r, g * g, b * b]; }
  function linCss(c, a) { var f = function (v) { return Math.round(Math.sqrt(clamp(v, 0, 1)) * 255); }; return 'rgba(' + f(c[0]) + ',' + f(c[1]) + ',' + f(c[2]) + ',' + (a == null ? 1 : Math.round(a * 1000) / 1000) + ')'; }
  function lmix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function lmul(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function lum(c) { return c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722; }
  function sat(c) { var mx = Math.max(c[0], c[1], c[2]), mn = Math.min(c[0], c[1], c[2]); return mx <= 0 ? 0 : (mx - mn) / mx; }
  function satBoost(c, k) { var l = lum(c); return [Math.max(0, l + (c[0] - l) * k), Math.max(0, l + (c[1] - l) * k), Math.max(0, l + (c[2] - l) * k)]; }
  var WHITE = [1, 1, 1], BLACK = [0, 0, 0];

  // output LUT: linear HDR (0..4) -> tone-mapped sRGB-ish byte
  var LUT = new Uint8ClampedArray(4096);
  (function () { for (var i = 0; i < 4096; i++) { var x = i / 1024, y = x < 0.72 ? x : 0.72 + 0.28 * (1 - Math.exp(-(x - 0.72) / 0.28)); LUT[i] = Math.round(Math.sqrt(y) * 255); } })();

  // spectral ramps (linear)
  function ramp(hexes) { return hexes.map(hexLin); }
  function sampleRamp(rp, t, cyc, out) {
    var n = rp.length;
    if (cyc) { t = t - Math.floor(t); t *= n; } else { t = clamp(t, 0, 0.9999) * (n - 1); }
    var i = Math.floor(t), f = t - i, a = rp[i % n], b = rp[(i + 1) % n];
    f = f * f * (3 - 2 * f);
    out[0] = a[0] + (b[0] - a[0]) * f; out[1] = a[1] + (b[1] - a[1]) * f; out[2] = a[2] + (b[2] - a[2]) * f;
    return out;
  }
  var RAINBOW = ramp(['#ff2a4a', '#ff8a1a', '#ffe02a', '#3ae05a', '#1ad8d0', '#2a6aff', '#8a3aff']);
  var PEACOCK = ramp(['#e8b83a', '#e0509a', '#7a3ad8', '#2a68e8', '#20c0c8', '#58d060']);
  var LABRA = ramp(['#1a3cc0', '#1e7ae8', '#18b8b0', '#60c840', '#e8c030', '#f08028']);
  var TMP3 = [0, 0, 0], TMP3b = [0, 0, 0];

  // ---- noise -------------------------------------------------------------------------------
  var PERM = new Uint8Array(512), GX = new Float32Array(256), GY = new Float32Array(256);
  (function () {
    var r = rng(0x5eed1), p = [], i, j, t;
    for (i = 0; i < 256; i++) p[i] = i;
    for (i = 255; i > 0; i--) { j = Math.floor(r() * (i + 1)); t = p[i]; p[i] = p[j]; p[j] = t; }
    for (i = 0; i < 512; i++) PERM[i] = p[i & 255];
    for (i = 0; i < 256; i++) { var a = r() * TAU; GX[i] = Math.cos(a); GY[i] = Math.sin(a); }
  })();
  function noise(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    xi &= 255; yi &= 255;
    var u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    var pa = PERM[xi], pb = PERM[xi + 1];
    var aa = PERM[pa + yi], ab = PERM[pa + yi + 1], ba = PERM[pb + yi], bb = PERM[pb + yi + 1];
    var n00 = GX[aa] * xf + GY[aa] * yf, n10 = GX[ba] * (xf - 1) + GY[ba] * yf;
    var n01 = GX[ab] * xf + GY[ab] * (yf - 1), n11 = GX[bb] * (xf - 1) + GY[bb] * (yf - 1);
    var a = n00 + u * (n10 - n00), b = n01 + u * (n11 - n01);
    return (a + v * (b - a)) * 1.45;
  }
  function fbm(x, y, o) {
    var s = 0, a = 0.5, t;
    for (var i = 0; i < o; i++) { s += a * noise(x, y); t = x; x = (0.8 * t - 0.6 * y) * 2.03 + 17.1; y = (0.6 * t + 0.8 * y) * 2.03 + 3.7; a *= 0.5; }
    return s;
  }
  function ridged(x, y, o) {
    var s = 0, a = 0.5, t, n;
    for (var i = 0; i < o; i++) { n = 1 - Math.abs(noise(x, y)); s += a * n * n; t = x; x = (0.8 * t - 0.6 * y) * 2.07 + 7.3; y = (0.6 * t + 0.8 * y) * 2.07 + 11.9; a *= 0.5; }
    return s;
  }
  var W1 = 0, W2 = 0, WID = 0, WX = 0, WY = 0;
  function worley(x, y, seed) {
    var xi = Math.floor(x), yi = Math.floor(y), d1 = 9, d2 = 9;
    for (var j = -1; j <= 1; j++) for (var i = -1; i <= 1; i++) {
      var cx = xi + i, cy = yi + j, h = ihash(cx, cy, seed);
      var dx = x - (cx + 0.1 + (h & 1023) / 1279), dy = y - (cy + 0.1 + ((h >>> 10) & 1023) / 1279), d = dx * dx + dy * dy;
      if (d < d1) { d2 = d1; d1 = d; WID = h; WX = dx; WY = dy; } else if (d < d2) d2 = d;
    }
    W1 = Math.sqrt(d1); W2 = Math.sqrt(d2);
  }

  // ---- studio environment (screen coords: x right, y down, z toward the viewer) -------------
  function norm3(a) { var l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  var LD = norm3([-0.55, -0.68, 0.62]), LX = LD[0], LY = LD[1], LZ = LD[2];       // key light
  var KD = norm3([-0.5, -0.62, 0.6]), KX = KD[0], KY = KD[1], KZ = KD[2];         // key softbox
  var T1 = norm3([KY, -KX, 0]), T1X = T1[0], T1Y = T1[1], T1Z = T1[2];
  var T2 = norm3([KY * T1Z - KZ * T1Y, KZ * T1X - KX * T1Z, KX * T1Y - KY * T1X]), T2X = T2[0], T2Y = T2[1], T2Z = T2[2];
  var L2X = -0.63, L2Y = -0.78;                                                      // key direction in the image plane
  function env(rx, ry, rz, soft) {
    var e, up = -ry;
    e = up > 0 ? 0.16 + 0.42 * up * up : 0.16 + up * 0.13;
    var kd = rx * KX + ry * KY + rz * KZ;
    if (kd > 0.25) {
      var s = rx * T1X + ry * T1Y + rz * T1Z, t = rx * T2X + ry * T2Y + rz * T2Z;
      if (s < 0) s = -s; if (t < 0) t = -t;
      var w = (1 - sstep(0.24 - soft, 0.24 + soft, s)) * (1 - sstep(0.15 - soft, 0.15 + soft, t));
      // window mullion for realism
      if (soft < 0.05) w *= 1 - 0.55 * (1 - sstep(0.008, 0.02 + soft, s));
      e += w * 5.2 / (1 + soft * 9);
    }
    if (rx > 0.5) { var ay = ry < 0 ? -ry : ry; e += sstep(0.5, 0.82, rx) * (1 - sstep(0.12, 0.5, ay)) * 1.25 / (1 + soft * 5); }
    return e;
  }

  // ---- entry analysis ----------------------------------------------------------------------
  var CHEX = { clr: '#e6eef3', wht: '#f3f1ea', gry: '#9aa0a6', blk: '#232326', red: '#b3261e', pnk: '#e9a0b4', org: '#e2782c', yel: '#e8c640', brn: '#8a5a36', grn: '#3f8f5a', tea: '#2aa198', blu: '#2f5fb3', pur: '#7b4bb0', gld: '#c9a43a', slv: '#a9adb3', cop: '#b8693d' };
  // [regex on "id parent name", preset]. First match wins for each property.
  var RULES = [
    [/desert-rose|barite-rose|selenite-rose|gypsum-rose/, { raw: 'rosette' }],
    [/watermelon/, { style: 'wmelon', pol: 'slice', raw: 'trig' }],
    [/bismuth/, { style: 'iri', metal: 1, pol: 'hopper', raw: 'hopper' }],
    [/geode|thunderegg/, { style: 'agate', pol: 'geode', raw: 'geode' }],
    [/ammolite/, { style: 'ammolite', pol: 'slab', raw: 'slab' }],
    [/ammonite|nautilus/, { style: 'spiral', pol: 'fossil', raw: 'fossil' }],
    [/petoskey|agatized-coral|favosites/, { style: 'hexcoral' }],
    [/petrified-wood|agatized-wood|opalized-wood/, { style: 'wood', raw: 'log' }],
    [/mother-of-pearl|abalone|paua/, { style: 'nacre', lus: 'prl', pol: 'slab', raw: 'shell' }],
    [/(^|\s)pearl/, { style: 'pearl', pol: 'pearl', raw: 'pearl', lus: 'prl' }],
    [/black-opal/, { style: 'opal', dark: 1, pol: 'cab' }],
    [/boulder-opal/, { style: 'opalveins', pol: 'cab' }],
    [/fire-opal/, { style: 'solid', trv: 0.75 }],
    [/opalite|sea-opal/, { style: 'opalite', trv: 0.8 }],
    [/common-opal|hyalite|pink-opal|blue-opal|dendritic-opal/, { style: 'cloud' }],
    [/opal/, { style: 'opal', pol: 'cab' }],
    [/larvikite/, { style: 'lab', grain: 1 }],
    [/labradorite|spectrolite/, { style: 'lab' }],
    [/rainbow-moonstone/, { style: 'moon', rainbow: 1, pol: 'cab' }],
    [/moonstone/, { style: 'moon', pol: 'cab' }],
    [/pietersite/, { style: 'tiger', swirl: 1 }],
    [/tigers-eye|hawks-eye|tiger-iron|tiger-eye|tiger/, { style: 'tiger', raw: 'chunk' }],
    [/cats-eye/, { style: 'catseye', pol: 'cab' }],
    [/star-/, { star: 1, pol: 'cab' }],
    [/malachite|azurmalachite/, { style: 'eyes' }],
    [/rhodochrosite/, { style: 'rhodo', raw: 'chunk' }],
    [/crazy-lace|mexican-lace/, { style: 'wavy' }],
    [/blue-lace/, { style: 'lace' }],
    [/chrysocolla-chalcedony|gem-silica/, { style: 'solid' }],
    [/chrysocolla/, { style: 'web', raw: 'chunk' }],
    [/turquoise|variscite|chrysocolla|gaspeite|eilat|magnesite-turq|howlite-turq/, { style: 'web' }],
    [/lapis/, { style: 'lapis' }],
    [/sodalite|hackmanite/, { style: 'sodalite' }],
    [/snowflake/, { style: 'snow' }],
    [/mahogany/, { style: 'flame' }],
    [/rainbow-obsidian|velvet-obsidian/, { style: 'sheen', rainbow: 1 }],
    [/sheen-obsidian|gold-sheen|silver-sheen/, { style: 'sheen' }],
    [/apache/, { style: 'glassblack', trv: 0.35, raw: 'nugget' }],
    [/obsidian/, { style: 'glassblack', raw: 'glass' }],
    [/dalmatian/, { style: 'spots', dens: 0.5, spotc: 2 }],
    [/leopard|cheetah|jaguar/, { style: 'leopard' }],
    [/ocean-jasper|kambaba|poppy|rainforest|orbicular|stromatolite|crocodile/, { style: 'orbs' }],
    [/picture-jasper|owyhee|biggs|deschutes|landscape/, { style: 'landscape' }],
    [/zebra|bumblebee|banded-iron|tiger-iron/, { style: 'straight' }],
    [/brecciated|breccia/, { style: 'brecc' }],
    [/moss|tree-agate|dendrit|merlinite/, { style: 'moss' }],
    [/chevron/, { style: 'chevron' }],
    [/ametrine/, { style: 'ametrine' }],
    [/blue-john|fluorite/, { style: 'fluor' }],
    [/amethyst|vera-cruz|super-seven|auralite/, { style: 'zone' }],
    [/rutilated|tourmalinated|lodolite|dumortierite-q|angel-hair|epidote-q/, { style: 'needles' }],
    [/goldstone/, { style: 'goldstone' }],
    [/aventurine|fuchsite-q|strawberry-quartz/, { style: 'aventurine' }],
    [/sunstone|oregon/, { style: 'sunstone' }],
    [/bornite|rainbow-hematite|titanium|aura|peacock|chalcopyrite-iri|iridescent/, { style: 'iri', metal: 1 }],
    [/unakite/, { style: 'unakite' }],
    [/mookaite|polychrome|tiffany|ruby-zoisite|ruby-fuchsite|ruby-in|bustamite|rhodonite|thulite|kambaba/, { style: 'mottle' }],
    [/granite|diorite|gabbro|pegmatite|syenite|porphyry|basalt|andesite|rhyolite|dacite|kimberlite|peridotite|anorthosite|norite|monzonite/, { style: 'grain' }],
    [/schist|gneiss|slate|shale|phyllite|seraphinite/, { style: 'foliate' }],
    [/septarian/, { style: 'septarian' }],
    [/larimar|pectolite/, { style: 'turtle' }],
    [/charoite/, { style: 'swirl' }],
    [/selenite|satin-spar|satin|ulexite/, { style: 'silk' }],
    [/marble|howlite|magnesite|alabaster|travertine|dolomite/, { style: 'marble' }],
    [/bloodstone|heliotrope/, { style: 'blood' }],
    [/amber|copal/, { style: 'amber', lus: 'res', raw: 'amber' }],
    [/carnelian|chrysoprase|(^|\s)sard(\s|$)|chalcedony(\s|$)|prase/, { style: 'solid', cloudy: 1 }],
    [/crazy|botswana|lake-superior|laguna|condor|fire-agate|montana|agate|onyx|sardonyx|sard(\s|$)|carnelian|chalcedony|enhydro-agate|mozarkite/, { style: 'agate' }],
    [/jasper|chert|flint/, { style: 'cloud' }],
    [/pumice|scoria|lava|tuff/, { style: 'vesicle' }],
    [/sandstone|limestone|chalk|conglomerate|coquina|quartzite|shungite|coal|jet/, { style: 'grain' }],
    [/clear-quartz|herkimer|quartz|citrine|smoky|morion|prasiolite|lemurian|phantom|spirit|elestial|enhydro/, { style: 'quartz' }],
    [/pyrite|marcasite|chalcopyrite|galena|hematite|hematine|magnetite|lodestone|meteorite|pallasite|gold|silver|copper|platinum|stibnite|molybdenite|arsenopyrite|pyrrhotite|psilomelane|iron/, { style: 'metal' }]
  ];
  var GEM_RE = /diamond|ruby|sapphire|padparadscha|emerald|topaz|spinel|tanzanite|peridot|zircon|aquamarine|morganite|heliodor|goshenite|red-beryl|alexandrite|tsavorite|demantoid|rhodolite|almandine|pyrope|spessartine|malaya|grossular|hessonite|kunzite|hiddenite|iolite|rubellite|indicolite|paraiba|verdelite|elbaite|cubic-zirconia|moissanite|benitoite|painite|taaffeite|chrysoberyl|danburite|phenakite|euclase|jeremejevite|musgravite|poudretteite|grandidierite|sinhalite|scapolite|kornerupine|andalusite|apatite|sphene|titanite|white-sapphire|yellow-sapphire|pink-sapphire|garnet|tourmaline|beryl|corundum|clinohumite|brazilianite|petalite|pollucite|enstatite|diopside|morganite/;
  var COLORLESS_RE = /diamond|cubic-zirconia|moissanite|white-sapphire|goshenite|danburite|phenakite|herkimer|clear|petalite|pollucite|zircon/;

  function analyze(e) {
    var id = String(e.id || 'x'), key = (id + ' ' + (e.p || '') + ' ' + String(e.n || '').toLowerCase().replace(/[^a-z0-9]+/g, '-'));
    var c = arr(e.c), pt = arr(e.pt), hb = arr(e.hb), lu = arr(e.lu), tr = arr(e.tr), vz = arr(e.vz), fo = arr(e.fo), t = e.t || 'min';
    var M = { id: id, seed: hashStr(id), key: key, pt: pt, vz: vz, hb: hb, fo: fo, t: t };
    var P = {};
    // the entry's own id decides first; parent and name only fill what is still open
    var keys2 = [id, key];
    for (var pass = 0; pass < 2; pass++) for (var i = 0; i < RULES.length; i++) if (RULES[i][0].test(keys2[pass])) { var r = RULES[i][1]; for (var k in r) if (!(k in P)) P[k] = r[k]; }
    // palette
    var hx = Array.isArray(e.sw) ? e.sw.slice(0, 5) : arr(e.sw).slice(0, 5);
    if (!hx.length) { c.forEach(function (cc) { if (CHEX[cc]) hx.push(CHEX[cc]); }); if (!hx.length) hx = ['#8a8a8a']; }
    var pal = hx.map(hexLin);
    if (pal.length < 2) pal.push(lmix(pal[0], WHITE, 0.4));
    if (pal.length < 3) pal.push(lmul(pal[0], 0.45));
    if (pal.length < 4) pal.push(lmix(pal[1], pal[2], 0.5));
    if (pal.length < 5) pal.push(lmul(pal[0], 0.6));
    M.pal = pal; M.hex = hx;
    var sorted = pal.slice(0, 3).sort(function (a, b) { return lum(a) - lum(b); });
    M.dark = sorted[0]; M.light = sorted[2];
    // luster
    var lus = P.lus || lu[0] || 'vit';
    M.metal = P.metal ? 1 : (lus === 'met' ? 1 : lus === 'sbm' ? 0.6 : 0);
    if (P.style === 'metal' && !M.metal && has(lu, 'met')) M.metal = 1;
    M.lus = lus;
    // transparency 0..1
    var tv = { t: 0.85, tl: 0.5, o: 0 }[tr[0]];
    if (tv == null) tv = 0.2;
    if (P.trv != null) tv = P.trv;
    if (M.metal) tv = 0;
    M.tr = tv;
    // pattern style: rule > vz > pt
    var style = P.style;
    var vzs = { 'bands-concentric': 'agate', 'bands-wavy': 'wavy', 'bands-straight': 'straight', moss: 'moss', dendrite: 'moss', eye: 'orbs', orb: 'orbs', brecciated: 'brecc', veined: 'web', speckled: 'grain', 'spots-dense': 'spots', 'spots-sparse': 'spots', 'flash-blue': 'lab', 'flash-gold': 'lab', 'flash-multi': 'lab', 'sheen-silk': 'silk', 'glitter-gold': 'aventurine', 'glitter-green': 'aventurine', 'glitter-silver': 'aventurine' };
    if (!style || style === 'cloud' || style === 'quartz' || style === 'agate') for (i = 0; i < vz.length; i++) if (vzs[vz[i]]) { style = vzs[vz[i]]; break; }
    if (!style) {
      var showy = ['poc', 'lab', 'adu', 'chat', 'avn', 'iri', 'orb', 'den', 'brc', 'bnd', 'spk', 'vei', 'ndl', 'zon'];
      var pick = null;
      for (i = 0; i < showy.length; i++) if (has(pt, showy[i])) { pick = showy[i]; break; }
      var map = { poc: 'opal', lab: 'lab', adu: 'moon', chat: (sat(pal[0]) > 0.35 && lum(pal[0]) < 0.4 ? 'tiger' : 'silk'), avn: 'aventurine', iri: 'iri', orb: 'orbs', den: 'moss', brc: 'brecc', bnd: (has(hb, 'bla') || has(hb, 'fib')) ? 'foliate' : tv > 0.3 ? 'agate' : 'straight', spk: (t === 'rck' ? 'grain' : 'spots'), vei: 'marble', ndl: 'needles', zon: 'zone' };
      style = pick ? map[pick] : (M.metal ? 'metal' : t === 'rck' ? 'grain' : tv > 0.6 ? 'quartz' : 'solid');
      if (pick === 'vei' && (has(c, 'tea') || has(c, 'blu') || has(c, 'grn'))) style = 'web';
    }
    if (M.metal && style !== 'iri') style = 'metal';
    M.style = style;
    M.dens = P.dens; M.spotc = P.spotc; M.dark2 = P.dark; M.rainbow = P.rainbow; M.swirl = P.swirl; M.grainy = P.grain; M.cloudy = P.cloudy;
    M.flash = has(vz, 'flash-gold') ? 'gold' : has(vz, 'flash-blue') ? 'blue' : 'multi';
    M.glitter = style === 'aventurine' || style === 'goldstone' || style === 'sunstone' || has(pt, 'avn') || /glitter/.test(vz.join(' ')) || style === 'lapis';
    M.glitterCol = has(vz, 'glitter-gold') ? 'gold' : has(vz, 'glitter-silver') ? 'silver' : null;
    M.druzy = has(pt, 'drz') || has(vz, 'druzy') || /druzy|drusy/.test(key);
    M.star = P.star || has(pt, 'ast') && (has(vz, 'sheen-star') || /star/.test(key)) || has(vz, 'sheen-star');
    M.cat = style === 'catseye' || has(vz, 'sheen-cat');
    M.dendrites = style === 'moss' && /dendrit|tree|merlinite/.test(key) || has(vz, 'dendrite');
    M.needles = style === 'needles' || (has(pt, 'ndl') && tv > 0.4);
    M.needleCol = /tourmalinated|black|lodolite/.test(key) ? 'dark' : 'gold';
    M.frosted = has(vz, 'frosted'); M.matte = has(vz, 'matte');
    var hard = Array.isArray(e.h) ? e.h[1] || e.h[0] : parseFloat(e.h) || 5;
    // ---- polished presentation
    var pol = P.pol;
    var colorful = sat(pal[0]) > 0.25;
    if (!pol) {
      if (has(vz, 'fac')) pol = 'fac';
      else if (has(vz, 'cab') || M.star || M.cat) pol = 'cab';
      else if (has(vz, 'slb')) pol = 'slab';
      else if (has(vz, 'sph')) pol = 'sphere';
      else if (has(vz, 'tum')) pol = 'tum';
      else if (fo.length && (fo[0] === 'fac' || (fo[0] === 'jw' && has(fo, 'fac')))) pol = 'fac';
      else if (fo.length && fo[0] === 'cab' && tv < 0.7) pol = 'cab';
      else if (fo.length && (fo[0] === 'tum' || fo[0] === 'rw' || fo[0] === 'bd' || fo[0] === 'crv' || fo[0] === 'sph')) pol = 'tum';
      else if (GEM_RE.test(key) && tv >= 0.5 && !/black-tourmaline|schorl|dravite|liddicoatite|quartz|star-|cats-eye|zoisite|fuchsite|emery/.test(key) && (style === 'solid' || style === 'quartz' || style === 'needles' || style === 'zone')) pol = 'fac';
      else if (tv >= 0.8 && hard >= 6.5 && t !== 'rck' && t !== 'org' && t !== 'gls' && (style === 'solid') && !/quartz|citrine|amethyst|obsidian|glass/.test(key)) pol = 'fac';
      else pol = 'tum';
    }
    M.pol = pol;
    M.colorless = COLORLESS_RE.test(key) && !colorful || (lum(pal[0]) > 0.75 && sat(pal[0]) < 0.12 && tv > 0.6);
    M.fire = /diamond|zircon|demantoid|cubic-zirconia|moissanite|sphene|titanite|benitoite/.test(key) ? 1 : M.colorless ? 0.4 : 0.15;
    M.cut = /emerald|aquamarine|morganite|heliodor|goshenite|beryl|tourmaline|rubellite|indicolite|verdelite|paraiba|kunzite|hiddenite|topaz|citrine|ametrine/.test(key) ? 'step' :
      /sapphire|ruby|tanzanite|peridot|iolite|spinel|alexandrite|chrysoberyl|morganite|padparadscha|garnet|rhodolite/.test(key) ? 'oval' : 'round';
    if (M.cut === 'round' && (M.seed & 7) === 3 && !/diamond|zirconia|moissanite/.test(key)) M.cut = 'oval';
    // ---- raw presentation
    var raw = P.raw;
    if (!raw) {
      var vzRaw = { cl: 'cluster', pt: 'point', gd: 'geode', nug: 'nugget', cub: 'cube', oct: 'octa', bot: 'bot', fib: 'fibers', msv: 'chunk', bla: 'blades', tab: 'plates', ndl: 'needles', rho: 'rhomb', dod: 'dodeca', dru: 'druzy' };
      for (i = 0; i < vz.length && !raw; i++) if (vzRaw[vz[i]]) raw = vzRaw[vz[i]];
      if (raw === 'cluster' && (hb[0] === 'tab' || hb[0] === 'shs')) raw = 'plates';
      if (raw === 'cluster' && hb[0] === 'bla') raw = 'blades';
      if (raw === 'cluster' && (hb[0] === 'ndl' || hb[0] === 'fib')) raw = 'needles';
    }
    var cs = e.cs || '';
    if (!raw) {
      var quartzy = /quartz|amethyst|citrine|smoky|morion|prasiolite|herkimer|lemurian|ametrine|aura|elestial|spirit|phantom|auralite|super-seven/.test(key);
      if (t === 'rck' || t === 'gls') raw = /obsidian|tektite|moldavite|glass|fulgurite|trinitite|darwin|libyan/.test(key) ? 'glass' : 'chunk';
      else if (t === 'org') raw = /amber|copal/.test(key) ? 'amber' : /coral/.test(key) ? 'chunk' : 'chunk';
      else if (t === 'syn') raw = M.metal ? 'chunk' : (style === 'opalite' || /glass|goldstone/.test(key)) ? 'glass' : 'chunk';
      else {
        for (i = 0; i < hb.length && !raw; i++) {
          var h = hb[i];
          if (h === 'hex' || h === 'pri') {
            if (quartzy || (cs === 'trg' && /quartz/.test(key))) raw = (/herkimer/.test(key) ? 'dt' : fo[0] === 'pt' ? 'point' : 'cluster');
            else if (/tourmaline|rubellite|indicolite|verdelite|paraiba|schorl|dravite|elbaite|liddicoatite/.test(key)) raw = 'trig';
            else if (/ruby|sapphire|corundum|padparadscha/.test(key)) raw = 'barrel';
            else if (cs === 'tet') raw = 'tetra';
            else if (cs === 'ort' || cs === 'mon' || cs === 'tri') raw = 'ortho';
            else raw = 'prism';
          }
          else if (h === 'cub') raw = 'cube';
          else if (h === 'oct' || h === 'pyr') raw = 'octa';
          else if (h === 'dod') raw = 'dodeca';
          else if (h === 'rho') raw = 'rhomb';
          else if (h === 'bla') raw = 'blades';
          else if (h === 'tab' || h === 'shs') raw = /rose|desert/.test(key) ? 'rosette' : 'plates';
          else if (h === 'ndl') raw = 'needles';
          else if (h === 'fib') raw = 'fibers';
          else if (h === 'bot' || h === 'sta') raw = 'bot';
          else if (h === 'geo') raw = M.t === 'min' && quartzy ? 'cluster' : 'geode';
          else if (h === 'dru') raw = quartzy ? 'cluster' : 'druzy';
          else if (h === 'nug' || h === 'den') raw = M.metal ? 'nugget' : 'chunk';
          else if (h === 'nod') raw = 'chunk';
          else if (h === 'msv' || h === 'gra') raw = 'chunk';
        }
        if (!raw) raw = 'chunk';
      }
    }
    if (raw === 'chunk' && M.metal && /gold|silver|copper|platinum|meteorite|nugget/.test(key)) raw = 'nugget';
    if (raw === 'bot' && !M.metal && style === 'solid') style = M.style = 'solid';
    M.raw = raw;
    M.cs = cs;
    M.quartzy = /quartz|amethyst|citrine|smoky|morion|prasiolite|herkimer|lemurian|ametrine|aura|auralite|super-seven/.test(key);
    return M;
  }

  // ---- material lighting parameters -------------------------------------------------------
  function material(M, mode) {
    var L = M.lus, pol = mode === 'pol';
    var m = { kd: 0.92, ks: 1, soft: 0.02, F0: 0.045, metal: M.metal, tr: M.tr, sss: 1, pearl: 0, rimDark: 0.35 };
    if (L === 'ada') { m.ks = 1.25; m.soft = 0.012; m.F0 = 0.12; }
    else if (L === 'wax' || L === 'grs') { m.ks = 0.6; m.soft = 0.1; m.sss = 1.2; }
    else if (L === 'res') { m.ks = 0.75; m.soft = 0.06; m.sss = 1.3; }
    else if (L === 'sil') { m.ks = 0.55; m.soft = 0.09; }
    else if (L === 'prl') { m.ks = 0.7; m.soft = 0.08; m.pearl = 1; }
    else if (L === 'dul') { m.ks = 0.14; m.soft = 0.3; m.kd = 1; }
    if (M.metal) { m.ks = 1; m.soft = 0.035; m.F0 = 0.6; m.kd = 0.25; }
    if (pol) {
      if (m.ks < 0.8 && !M.metal) { m.ks = Math.max(m.ks, L === 'dul' ? 0.8 : 0.85); m.soft = Math.min(m.soft, 0.05); }
    } else {
      if (M.matte) { m.ks *= 0.3; m.soft = 0.3; }
      if (M.frosted) { m.ks *= 0.5; m.soft = Math.max(m.soft, 0.16); }
    }
    return m;
  }

  // ---- band lookup tables ------------------------------------------------------------------
  // Builds a 1024-entry color table of bands with random widths drawn from `cols` (weights optional).
  function bandLUT(R, cols, minW, maxW, opts) {
    opts = opts || {};
    var N = 1024, L = new Float32Array(N * 3), pos = 0, prev = -1, k;
    while (pos < N) {
      var w = Math.max(1, Math.round(minW + (maxW - minW) * Math.pow(R(), opts.pow || 1.6)));
      do { k = Math.floor(R() * cols.length); } while (cols.length > 1 && k === prev && R() < 0.85);
      prev = k;
      var c = cols[k], v = 0.85 + R() * 0.3;
      if (opts.thinWhite && R() < opts.thinWhite) { c = opts.white; v = 1; w = Math.max(1, Math.round(minW * 0.5)); }
      for (var i = 0; i < w && pos < N; i++, pos++) { L[pos * 3] = c[0] * v; L[pos * 3 + 1] = c[1] * v; L[pos * 3 + 2] = c[2] * v; }
    }
    // soften band edges
    var B = opts.blur == null ? 1 : opts.blur;
    for (var pass = 0; pass < B; pass++) {
      var O = new Float32Array(N * 3);
      for (i = 0; i < N; i++) for (var ch = 0; ch < 3; ch++) {
        var a = L[Math.max(0, i - 1) * 3 + ch], b = L[i * 3 + ch], d = L[Math.min(N - 1, i + 1) * 3 + ch];
        O[i * 3 + ch] = (a + 2 * b + d) / 4;
      }
      L = O;
    }
    return L;
  }
  var AR = 0, AG = 0, AB = 0, ER = 0, EG = 0, EB = 0, SPK = 1, MET = 0, TRL = 1, BUMPX = 0, BUMPY = 0;
  function lutAt(L, x) {
    x = x - Math.floor(x); x *= 1023;
    var i = x | 0, f = x - i, j = i < 1023 ? i + 1 : i; i *= 3; j *= 3;
    AR = L[i] + (L[j] - L[i]) * f; AG = L[i + 1] + (L[j + 1] - L[i + 1]) * f; AB = L[i + 2] + (L[j + 2] - L[i + 2]) * f;
  }
  function toward(c, t) { AR += (c[0] - AR) * t; AG += (c[1] - AG) * t; AB += (c[2] - AB) * t; }
  function setc(c) { AR = c[0]; AG = c[1]; AB = c[2]; }
  function setmix(a, b, t) { AR = a[0] + (b[0] - a[0]) * t; AG = a[1] + (b[1] - a[1]) * t; AB = a[2] + (b[2] - a[2]) * t; }

  // ---- albedo / pattern "shaders" ----------------------------------------------------------
  // Returns fn(u, v, nx, ny, nz, thick) writing AR..AB, ER..EB, SPK, MET, TRL.
  // u, v: stone-space coordinates, roughly -1..1 across the stone.
  function makeAlbedo(M, R, det, mode) {
    var p = M.pal, C0 = p[0], C1 = p[1], C2 = p[2], C3 = p[3], C4 = p[4];
    var O = det >= 2 ? 5 : det === 1 ? 4 : 3;
    var ox = R() * 50, oy = R() * 50, ox2 = R() * 50, oy2 = R() * 50, ws = M.seed;
    var ang = R() * PI, ca = Math.cos(ang), sa = Math.sin(ang);
    var tmp = [0, 0, 0];
    var L, L2, i;
    // coarser, softer bands for thumbnails so fine banding does not alias into noise
    function BL(R2, cols, minW, maxW, opts) {
      opts = opts || {};
      if (det === 0) { opts.blur = (opts.blur || 1) + 3; minW = Math.max(minW * 4, 14); maxW = Math.max(maxW * 2.2, minW * 2); if (opts.thinWhite) opts.thinWhite *= 0.5; }
      else if (det === 1) { opts.blur = (opts.blur || 1) + 1; minW = minW * 1.3; }
      return bandLUT(R2, cols, minW, maxW, opts);
    }
    function mottle(u, v, a, b, amt, sc) { var m = fbm(u * sc + ox, v * sc + oy, O); setmix(a, b, sstep(-0.55, 0.75, m) * amt); return m; }
    switch (M.style) {
      case 'quartz': {
        // clear to milky quartz with veils, wisps and the odd inclusion cloud
        var milky = sat(C0) < 0.15 && lum(C0) > 0.6;
        return function (u, v, nx, ny, nz, t) {
          var m = fbm(u * 1.4 + ox, v * 1.4 + oy, O);
          setmix(C0, C1, sstep(-0.4, 0.8, m) * 0.5);
          var w = ridged(u * 1.8 + ox2, v * 1.2 + oy2, O - 1);
          var veil = sstep(0.55, 0.85, w) * (milky ? 0.55 : 0.3);
          toward(WHITE, veil * 0.6); TRL = 1 - veil * 0.7;
          if (C2 && lum(C2) < lum(C0) * 0.6) { var z = sstep(0.25, 0.6, fbm(u * 2.4 + 9, v * 2.4, 2)); toward(C2, z * 0.25); }
        };
      }
      case 'zone': {
        // amethyst: angular colour zoning, darker tips, pale/white zones
        L = BL(R, [C0, C0, lmix(C0, C2, 0.5), lmix(C0, C1, 0.45), lmix(C0, C1, 0.75)], 50, 200, { pow: 1.2, blur: 6 });
        return function (u, v, nx, ny, nz, t) {
          var a = u * ca + v * sa, b = -u * sa + v * ca;
          var z = Math.abs(a * 0.9 + 0.2) + b * 0.35 + 0.08 * fbm(u * 2 + ox, v * 2 + oy, O);
          lutAt(L, z * 0.55 + 0.3);
          var m = fbm(u * 2.2 + ox2, v * 2.2 + oy2, O);
          toward(lmix(C1, WHITE, 0.5), sstep(0.3, 0.8, m) * 0.45); TRL = 1 - sstep(0.35, 0.8, m) * 0.5;
          toward(C2, sstep(0.2, 0.7, fbm(u * 1.2 + oy, v * 1.2 + ox, 3)) * 0.35);
        };
      }
      case 'ametrine': {
        return function (u, v) {
          var a = u * ca + v * sa + 0.12 * fbm(u * 2 + ox, v * 2 + oy, O);
          var k = sstep(-0.12, 0.12, a + 0.25 * Math.abs(-u * sa + v * ca));
          setmix(C0, C1, k);
          toward(WHITE, sstep(0.3, 0.8, fbm(u * 2 + ox2, v * 2 + oy2, O)) * 0.25);
        };
      }
      case 'fluor': {
        L = BL(R, [C0, C1, C2, lmix(C0, WHITE, 0.4), lmix(C1, WHITE, 0.5)], 40, 220, { pow: 1.2, blur: 4 });
        return function (u, v) {
          var b = (u * ca + v * sa) + 0.06 * fbm(u * 1.5 + ox, v * 1.5 + oy, O);
          var z = b + 0.12 * Math.abs(-u * sa + v * ca);
          lutAt(L, z * 0.45 + 0.5);
          var m = fbm(u * 3 + ox2, v * 3 + oy2, O);
          toward(WHITE, sstep(0.45, 0.9, m) * 0.25);
        };
      }
      case 'agate': {
        var cols = [C0, C1, C2, lmix(C0, C1, 0.5), lmix(C0, WHITE, 0.55)];
        L = BL(R, cols, 3, 26, { thinWhite: 0.18, white: lmix(C1, WHITE, 0.7), blur: det ? 1 : 2 });
        var cx = (R() - 0.5) * 0.5, cy = (R() - 0.5) * 0.5, a2 = 0.12 + R() * 0.12, p2 = R() * TAU, a3 = 0.06 + R() * 0.08, p3 = R() * TAU, a5 = 0.04 + R() * 0.05, p5 = R() * TAU;
        var freq = 0.55 + R() * 0.35, core = 0.12 + R() * 0.18, carn = /carnelian|sard(\s|$)|chalcedony|chrysoprase/.test(M.key);
        if (carn) { freq = 0.18; core = -1; }
        return function (u, v, nx, ny, nz, t) {
          var dx = u - cx, dy = v - cy, rr = Math.sqrt(dx * dx + dy * dy) + 1e-6, an = Math.atan2(dy, dx);
          var sh = 1 + a2 * Math.cos(2 * an + p2) + a3 * Math.cos(3 * an + p3) + a5 * Math.abs(Math.cos(4.5 * an + p5)) * 2;
          var d = rr / sh + 0.07 * fbm(u * 2.3 + ox, v * 2.3 + oy, O) + 0.02 * noise(u * 9 + ox2, v * 9);
          if (d < core) {
            // crystalline quartz core: pale, translucent, glinting
            worley(u * 14, v * 14, ws); setmix(lmix(C1, WHITE, 0.6), WHITE, W1 * 0.6); TRL = 1.5; SPK = 1.6;
            toward(lmix(C0, WHITE, 0.4), sstep(core * 0.7, core, d));
            return;
          }
          lutAt(L, d * freq + 0.1);
          if (carn) { var m = fbm(u * 1.8 + ox2, v * 1.8 + oy2, O); toward(C1, sstep(-0.3, 0.8, m) * 0.5); TRL = 1; }
          else TRL = 0.6 + lum([AR, AG, AB]) * 0.2;
        };
      }
      case 'rhodo': {
        L = BL(R, [C0, C0, C1, lmix(C0, C2, 0.5)], 4, 30, { thinWhite: 0.3, white: lmix(WHITE, C0, 0.15), blur: 1 });
        var rcx = (R() - 0.5) * 1.6, rcy = 1.2 + R() * 0.6;
        return function (u, v) {
          var dx = u - rcx, dy = v - rcy, d = Math.sqrt(dx * dx + dy * dy) + 0.16 * fbm(u * 1.6 + ox, v * 1.6 + oy, O) + 0.05 * noise(u * 6, v * 6 + ox2);
          lutAt(L, d * 0.7);
        };
      }
      case 'wavy': case 'lace': {
        var lace = M.style === 'lace';
        L = BL(R, lace ? [C0, C1, lmix(C0, WHITE, 0.5), C2] : [C0, C1, C2, C3, lmix(C1, WHITE, 0.5)], lace ? 4 : 3, lace ? 14 : 18, { thinWhite: lace ? 0.35 : 0.15, white: lmix(C1, WHITE, 0.75), blur: 1 });
        return function (u, v) {
          var a = u * ca + v * sa, b = -u * sa + v * ca;
          var wv = lace ? 0.08 * Math.sin(a * 7 + ox) + 0.12 * fbm(a * 1.2 + ox, b * 3 + oy, O) : 0.45 * fbm(a * 1.6 + ox, b * 1.6 + oy, O) + 0.12 * Math.sin(a * 5);
          lutAt(L, (b + wv) * (lace ? 0.9 : 0.75) + 0.5);
          if (lace) TRL = 0.8;
        };
      }
      case 'straight': {
        var zeb = /zebra|bumblebee/.test(M.key);
        L = BL(R, [C0, C1, C2, C3], zeb ? 6 : 8, zeb ? 30 : 60, { blur: 1, pow: 1.3 });
        return function (u, v) {
          var a = u * ca + v * sa, b = -u * sa + v * ca;
          lutAt(L, (b + 0.1 * fbm(a * 1.4 + ox, b * 2 + oy, O) + (zeb ? 0.06 * Math.sin(a * 4 + ox2) : 0)) * 0.55 + 0.5);
          var m = noise(u * 7 + ox2, v * 7 + oy2); toward(C3, sstep(0.4, 0.9, m) * 0.2);
        };
      }
      case 'chevron': {
        L = BL(R, [C0, lmix(C1, WHITE, 0.6), C0, C2, WHITE], 6, 40, { blur: 2 });
        return function (u, v) {
          var a = u * ca + v * sa, b = -u * sa + v * ca;
          lutAt(L, (b + Math.abs(a + 0.1) * 0.9 + 0.05 * fbm(u * 2 + ox, v * 2 + oy, O)) * 0.5 + 0.5);
        };
      }
      case 'eyes': {
        var dk = lmul(C2, 0.6);
        L = BL(R, [C0, C1, dk, C2, lmix(C1, WHITE, 0.2)], 3, 18, { blur: 0 });
        var cs2 = [], n = 3 + Math.floor(R() * 3);
        for (i = 0; i < n; i++) cs2.push([(R() - 0.5) * 1.8, (R() - 0.5) * 1.8, 0.8 + R() * 0.6]);
        return function (u, v, nx, ny, nz) {
          var w = 0.06 * fbm(u * 3 + ox, v * 3 + oy, O), d = 9;
          for (var k = 0; k < cs2.length; k++) { var dx = u - cs2[k][0], dy = v - cs2[k][1], dd = Math.sqrt(dx * dx + dy * dy) * cs2[k][2]; if (dd < d) d = dd; }
          lutAt(L, (d + w) * 0.85);
          // silky fibrous sheen
          var s = noise(u * 30 + ox2, v * 30 + oy2) * 0.06; AR *= 1 + s; AG *= 1 + s; AB *= 1 + s; SPK = 0.85;
        };
      }
      case 'spots': case 'snow': case 'leopard': case 'blood': {
        var snow = M.style === 'snow', leo = M.style === 'leopard', blood = M.style === 'blood';
        var dens = M.dens || (has(M.vz, 'spots-dense') ? 0.8 : has(M.vz, 'spots-sparse') ? 0.35 : snow ? 0.55 : blood ? 0.5 : 0.6);
        var sc = snow ? 3.2 : leo ? 4 : blood ? 6 : 5.5, spot = M.spotc === 2 ? C2 : C1, spot2 = C2;
        if (snow) { spot = lum(C1) > lum(C0) ? C1 : C2; }
        if (blood) { spot = C2; spot2 = C3; }
        if (/dalmatian/.test(M.key)) { spot = M.dark; spot2 = C4; }
        return function (u, v) {
          if (blood) mottle(u, v, C0, C1, 0.7, 1.8); else mottle(u, v, C0, lmix(C0, C1, snow ? 0.08 : 0.3), 1, 2);
          var wu = u + 0.08 * noise(u * 4 + ox2, v * 4), wv = v + 0.08 * noise(u * 4, v * 4 + oy2);
          worley(wu * sc, wv * sc, ws);
          var pr = (WID >>> 8 & 255) / 255;
          if (pr > dens) return;
          var rad = 0.12 + ((WID >>> 16) & 255) / 255 * (snow ? 0.33 : 0.3);
          var e = W1;
          if (snow) {
            var an = Math.atan2(WY, WX);
            e = W1 * (1 + 0.28 * Math.cos(5 * an + (WID & 7)) + 0.18 * noise(u * 20, v * 20));
            var s = 1 - sstep(rad * 0.4, rad * 1.1, e);
            toward(spot, s * 0.95); SPK = 1 - s * 0.3; TRL = 1 - s;
            return;
          }
          e += 0.06 * noise(u * 16 + ox, v * 16 + oy);
          var sp = 1 - sstep(rad - 0.05, rad + 0.02, e);
          if (leo) {
            var ring = 1 - sstep(0.03, 0.07, Math.abs(e - rad));
            toward(C1, sp * 0.7); toward(spot2, ring * 0.85);
          } else toward((WID & 1) ? spot : spot2, sp);
        };
      }
      case 'orbs': {
        var oc = [C1, C2, C3, C4, lmix(C1, WHITE, 0.5)];
        L = BL(R, oc, 18, 70, { blur: 2 });
        var osc = 3.6 + R() * 1.5;
        return function (u, v) {
          mottle(u, v, C0, lmix(C0, C3, 0.5), 0.6, 1.8);
          var wu = u + 0.05 * noise(u * 5 + ox2, v * 5), wv = v + 0.05 * noise(u * 5, v * 5 + oy2);
          worley(wu * osc, wv * osc, ws);
          if ((WID >>> 8 & 255) > 190) return;
          var rad = 0.2 + ((WID >>> 16) & 255) / 255 * 0.22, e = W1;
          if (e > rad + 0.03) return;
          var k = 1 - sstep(rad - 0.03, rad + 0.02, e);
          var save0 = AR, save1 = AG, save2 = AB;
          lutAt(L, e * 2.4 + (WID & 255) / 255);
          var inner = 1 - sstep(rad * 0.25, rad * 0.35, e);
          AR = save0 + (AR - save0) * k; AG = save1 + (AG - save1) * k; AB = save2 + (AB - save2) * k;
          toward(lmix(C1, WHITE, 0.3), inner * 0.5);
          var rim = 1 - sstep(0.0, 0.025, Math.abs(e - rad)); toward(M.dark, rim * 0.45);
        };
      }
      case 'brecc': {
        var vein = lum(C2) > lum(C0) ? C2 : lmix(WHITE, C1, 0.3);
        return function (u, v) {
          var wu = u + 0.15 * fbm(u * 2 + ox, v * 2, 2), wv = v + 0.15 * fbm(u * 2, v * 2 + oy, 2);
          worley(wu * 3, wv * 3, ws);
          var k = (WID & 255) / 255;
          setmix(C0, k < 0.5 ? C1 : C3, (k < 0.5 ? k * 2 : (k - 0.5) * 2) * 0.8);
          var m = fbm(u * 4 + ox2, v * 4 + oy2, O); toward(M.dark, sstep(0.2, 0.7, m) * 0.3);
          var e = W2 - W1, w = 0.05 + 0.04 * noise(u * 5, v * 5 + 3);
          toward(vein, 1 - sstep(w * 0.4, w, e));
        };
      }
      case 'moss': {
        var den = M.dendrites, mc = C1, mdk = lum(C2) < lum(C1) ? C2 : lmul(C1, 0.4);
        var base = lum(C0) > lum(C1) ? C0 : lmix(C0, WHITE, 0.5);
        return function (u, v) {
          var wu = u + 0.3 * fbm(u * 1.3 + ox2, v * 1.3, 3), wv = v + 0.3 * fbm(u * 1.3, v * 1.3 + oy2, 3);
          setc(base); toward(WHITE, sstep(0.2, 0.7, noise(u * 2 + ox, v * 2)) * 0.2);
          var m = fbm(wu * (den ? 1.6 : 2.4) + ox, wv * (den ? 1.6 : 2.4) + oy, O);
          var f = ridged(wu * 6 + ox, wv * 6 + oy, O - 1);
          var amt = den ? sstep(0.25, 0.45, m) * 0.6 : sstep(-0.05, 0.3, m);
          var mm = amt * (0.55 + 0.6 * f);
          if (mm > 0) { tmp[0] = mc[0] + (mdk[0] - mc[0]) * f; tmp[1] = mc[1] + (mdk[1] - mc[1]) * f; tmp[2] = mc[2] + (mdk[2] - mc[2]) * f; toward(tmp, Math.min(1, mm)); }
          TRL = 1 - Math.min(1, mm) * 0.6;
        };
      }
      case 'web': {
        var mat = C2, isTq = /turquoise|variscite/.test(M.key), csc = isTq ? 3.2 : 2.4;
        return function (u, v) {
          var m = mottle(u, v, C0, C1, 0.85, 1.6);
          toward(lmix(C0, mat, 0.3), sstep(0.3, 0.8, fbm(u * 5 + ox2, v * 5 + oy2, O)) * 0.35);
          var wu = u + 0.12 * fbm(u * 2.2 + ox, v * 2.2, 3), wv = v + 0.12 * fbm(u * 2.2, v * 2.2 + oy, 3);
          worley(wu * csc, wv * csc, ws);
          var e = W2 - W1, w = 0.035 + 0.035 * (noise(u * 3 + 5, v * 3) + 0.6);
          if (w < 0.01) w = 0.01;
          var vv = 1 - sstep(w * 0.45, w, e);
          toward(mat, vv * 0.95); SPK = 1 - vv * 0.6;
          if (!isTq) { var p2v = fbm(u * 3 + oy, v * 3 + ox, O); toward(C3, sstep(0.35, 0.7, p2v) * 0.5); }
        };
      }
      case 'marble': case 'sodalite': {
        var sod = M.style === 'sodalite', vcol = sod ? (lum(C1) > lum(C0) ? C1 : WHITE) : C2;
        if (!sod && lum(C2) > lum(C0)) vcol = lmul(C0, 0.4);
        var howl = /howlite|magnesite/.test(M.key);
        return function (u, v) {
          mottle(u, v, C0, C1, sod ? 0.4 : 0.35, 1.5);
          var wu = u + 0.4 * fbm(u * 1.2 + ox, v * 1.2, 3), wv = v + 0.4 * fbm(u * 1.2, v * 1.2 + oy, 3);
          var r1 = 1 - Math.abs(fbm(wu * 1.6 + ox2, wv * 1.6 + oy2, O)), r2 = r1 * r1; r2 *= r2; r2 *= r2;
          if (howl) { worley(wu * 3, wv * 3, ws); var e = W2 - W1; toward(vcol, (1 - sstep(0.02, 0.06, e)) * 0.85); }
          toward(vcol, Math.min(1, r2 * (sod ? 0.8 : 1.1)));
          if (sod) { var cl = sstep(0.25, 0.65, fbm(u * 1.8 + oy, v * 1.8 + ox, O)); toward(WHITE, cl * 0.55); toward(M.dark, sstep(0.3, 0.7, fbm(u * 3 + 1, v * 3 + 2, 3)) * 0.25); }
        };
      }
      case 'lapis': {
        var blue = C0, lb = lum(C2) < lum(C0) ? C2 : lmul(C0, 0.6), gold = C1;
        return function (u, v) {
          var m = fbm(u * 2 + ox, v * 2 + oy, O); setmix(blue, lb, sstep(-0.4, 0.6, m));
          toward(lmix(blue, WHITE, 0.3), sstep(0.3, 0.7, noise(u * 4 + ox2, v * 4)) * 0.3);
          var cal = fbm(u * 1.6 + oy, v * 1.6 + ox2, O); toward(lmix(WHITE, blue, 0.15), sstep(0.32, 0.62, cal) * 0.8);
          worley(u * 9, v * 9, ws);
          if ((WID & 255) < 70) { var f = 1 - sstep(0.06, 0.14 + (WID >>> 8 & 63) / 400, W1); if (f > 0) { toward(gold, f); MET = f; SPK = 1 + f; } }
        };
      }
      case 'grain': {
        var rock = M.t === 'rck' || /granite|diorite|gabbro|pegmatite|basalt|sandstone|limestone|quartzite|kimberlite/.test(M.key);
        var gsc = /sandstone|quartzite|limestone|chalk|basalt|andesite|rhyolite|shungite|coal|jet/.test(M.key) ? 16 : /pegmatite/.test(M.key) ? 3.5 : 7;
        var gcols = [C0, C0, C1, C2, C3];
        return function (u, v) {
          var wu = u + 0.04 * noise(u * 9 + ox, v * 9), wv = v + 0.04 * noise(u * 9, v * 9 + oy);
          worley(wu * gsc, wv * gsc, ws);
          var k = WID % 5, c = gcols[k];
          setc(c);
          var j = ((WID >>> 8) & 255) / 255 - 0.5; AR *= 1 + j * 0.25; AG *= 1 + j * 0.25; AB *= 1 + j * 0.2;
          toward(lmul(c, 0.7), sstep(0.7, 1, W1 / W2) * 0.35);
          if (k === 2) { TRL = 1.2; SPK = 1.2; } else if (k === 3) { SPK = 1.6; TRL = 0; } else TRL = 0.3;
          var m = fbm(u * 1.4 + ox2, v * 1.4 + oy2, 3); toward(C0, sstep(0.2, 0.8, m) * 0.25);
          if (!rock) toward(C0, 0.3);
        };
      }
      case 'unakite': {
        return function (u, v) {
          var wu = u + 0.25 * fbm(u * 1.6 + ox, v * 1.6, 3), wv = v + 0.25 * fbm(u * 1.6, v * 1.6 + oy, 3);
          worley(wu * 3.2, wv * 3.2, ws);
          var k = WID % 3; setc(k === 0 ? C0 : k === 1 ? C1 : lmix(C0, C1, 0.5));
          var m = fbm(u * 5 + ox2, v * 5 + oy2, O); toward(k ? C2 : C3, sstep(0.1, 0.7, m) * 0.35);
          toward(lmix(WHITE, C2, 0.5), (1 - sstep(0.02, 0.06, W2 - W1)) * 0.4);
        };
      }
      case 'mottle': case 'cloud': {
        var mcols = [C0, C1, C2, C3];
        var strong = M.style === 'mottle';
        return function (u, v) {
          var wu = u + 0.5 * fbm(u * 1.2 + ox2, v * 1.2, 3), wv = v + 0.5 * fbm(u * 1.2, v * 1.2 + oy2, 3);
          var m = fbm(wu * 1.6 + ox, wv * 1.6 + oy, O);
          setmix(C0, C1, sstep(-0.3, strong ? 0.1 : 0.6, m) * (strong ? 1 : 0.6));
          var m2 = fbm(wu * 2.4 + oy, wv * 2.4 + ox, O);
          toward(strong ? C2 : M.dark, sstep(strong ? 0.12 : 0.3, strong ? 0.3 : 0.7, m2) * (strong ? 0.9 : 0.35));
          if (strong) { var m3 = fbm(wu * 3 + 7, wv * 3 + 3, 3); toward(C3, sstep(0.25, 0.4, m3) * 0.8); }
          // fine quartz veinlets, typical of jasper
          var r1 = 1 - Math.abs(noise(wu * 3 + ox, wv * 3 + oy)); r1 *= r1; r1 *= r1; r1 *= r1; r1 *= r1;
          toward(lmix(WHITE, C0, 0.55), r1 * 0.3 * sstep(0.1, 0.5, noise(u * 1.3 + oy2, v * 1.3)));
          var sp = noise(u * 24 + ox, v * 24 + oy); toward(M.dark, sstep(0.55, 0.8, sp) * 0.3);
        };
      }
      case 'foliate': {
        L = BL(R, [C0, C1, C2, lmix(C0, C1, 0.5)], 6, 40, { blur: 2 });
        return function (u, v) {
          var a = u * ca + v * sa, b = -u * sa + v * ca;
          var z = b * 1.4 + 0.35 * fbm(a * 0.8 + ox, b * 2.5 + oy, O) + 0.1 * Math.sin(a * 3 + ox2);
          lutAt(L, z * 0.5 + 0.5);
          var g = noise(a * 10 + ox2, b * 40 + oy2); SPK = 1 + sstep(0.3, 0.7, g) * 1.2;
        };
      }
      case 'landscape': {
        L = BL(R, [C0, C1, C2, C3, lmix(C0, WHITE, 0.4)], 20, 110, { blur: 3, pow: 1.2 });
        return function (u, v) {
          var b = v + 0.32 * fbm(u * 0.9 + ox, v * 0.6 + oy, O) + 0.1 * Math.sin(u * 2.2 + ox2);
          lutAt(L, b * 0.45 + 0.5);
          var d = ridged(u * 2.5 + ox2, v * 5 + oy2, O - 1); toward(M.dark, sstep(0.7, 0.92, d) * 0.6);
          toward(C1, sstep(0.3, 0.8, fbm(u * 6 + 3, v * 6 + 9, 3)) * 0.2);
        };
      }
      case 'tiger': {
        L = BL(R, [C0, C1, C2, lmix(C1, C0, 0.5), lmul(C2, 0.7)], 10, 70, { blur: 2 });
        var hawk = /hawk|blue/.test(M.key), swirl = M.swirl;
        return function (u, v, nx, ny, nz) {
          var a = u * ca + v * sa, b = -u * sa + v * ca;
          if (swirl) { var q = fbm(u * 1.5 + ox, v * 1.5 + oy, 3); a += q * 1.2; b += fbm(u * 1.5 + oy, v * 1.5 + ox, 3) * 1.2; }
          var bc = b + 0.18 * Math.sin(a * 2.4 + ox2) + 0.12 * fbm(a * 1.5 + ox, b * 1.5, 3);
          lutAt(L, bc * 0.55 + 0.5);
          var par = Math.floor((bc * 0.55 + 0.5) * 9) & 1 ? 1 : -1;
          // fibres run across the bands; their sheen flips between neighbouring bands
          var nb = -nx * sa + ny * ca, s = par * nb * 2.2 + 0.25;
          var sh = Math.exp(-(s - 0.35) * (s - 0.35) * 4.5);
          var f = 0.82 + 0.18 * noise(a * 2 + ox, b * 38 + oy);
          var k = (0.55 + 1.05 * sh) * f;
          AR *= k; AG *= k; AB *= k;
          var em = sh * 0.22; ER = C1[0] * em; EG = C1[1] * em; EB = C1[2] * em;
          SPK = 0.85;
        };
      }
      case 'catseye': {
        return function (u, v, nx, ny, nz) {
          mottle(u, v, C0, C1, 0.4, 1.5);
          var f = noise(u * 2 + ox, v * 40) * 0.05; AR *= 1 + f; AG *= 1 + f; AB *= 1 + f;
          var nb = nx * 0.9 + u * 0.12, eye = Math.exp(-nb * nb * 90) * 0.9 + Math.exp(-nb * nb * 12) * 0.25;
          ER = (AR * 1.2 + 0.25) * eye; EG = (AG * 1.2 + 0.25) * eye; EB = (AB * 1.2 + 0.2) * eye;
        };
      }
      case 'silk': case 'swirl': {
        var sw = M.style === 'swirl';
        return function (u, v, nx, ny, nz) {
          var a = u * ca + v * sa, b = -u * sa + v * ca;
          if (sw) { var q = fbm(u * 1.2 + ox, v * 1.2 + oy, 3); a += 1.3 * q; b += 1.3 * fbm(u * 1.2 + oy, v * 1.2 + ox, 3); }
          var fib = noise(a * (sw ? 3 : 1.5) + ox2, b * (sw ? 26 : 34) + oy2) * 0.5 + noise(a * 3, b * 70) * 0.25;
          setmix(C0, C1, sstep(-0.5, 0.6, fib) * (sw ? 0.8 : 0.35));
          if (sw) toward(M.dark, sstep(0.45, 0.75, fbm(u * 2.5 + 3, v * 2.5 + 1, 3)) * 0.6);
          var nb = nx * ca + ny * sa, s = nb * 2 + 0.15 * fib;
          var band = Math.exp(-s * s * 6);
          var em = band * (sw ? 0.3 : 0.9);
          ER = AR * em + 0.05 * em; EG = AG * em + 0.05 * em; EB = AB * em + 0.06 * em; SPK = 0.7;
          TRL = 0.9;
        };
      }
      case 'turtle': {
        return function (u, v) {
          mottle(u, v, C0, C1, 0.6, 1.6);
          var wu = u + 0.1 * fbm(u * 3 + ox, v * 3, 2), wv = v + 0.1 * fbm(u * 3, v * 3 + oy, 2);
          worley(wu * 4.2, wv * 4.2, ws);
          var e = W2 - W1; toward(lmix(WHITE, C1, 0.25), (1 - sstep(0.02, 0.18, e)) * 0.75);
          toward(lmix(C0, M.dark, 0.5), sstep(0.25, 0.6, W1) * 0.25);
        };
      }
      case 'lab': {
        var fl = M.flash, rampL = LABRA, base = lum(C0) < 0.25 ? C0 : lmul(C0, 0.55), gr = M.grainy;
        var fo = fl === 'gold' ? 0.75 : fl === 'blue' ? 0.15 : 0.35, frng = fl === 'multi' ? 0.9 : 0.35;
        return function (u, v, nx, ny, nz) {
          var a = u * ca + v * sa, b = -u * sa + v * ca;
          setc(base);
          var lam = noise(a * 2 + ox, b * 26 + oy) * 0.5 + noise(a * 1, b * 60) * 0.3;
          AR *= 0.85 + lam * 0.3; AG *= 0.85 + lam * 0.3; AB *= 0.85 + lam * 0.3;
          var m = fbm(u * 1.5 + ox2, v * 1.5 + oy2, O);
          toward(lmix(base, WHITE, 0.25), sstep(0.3, 0.8, noise(u * 3, v * 3 + 7)) * 0.2);
          if (gr) { worley(u * 6, v * 6, ws); toward(lmul(base, 0.6), sstep(0.8, 1, W1 / W2) * 0.6); }
          // labradorescence: lamellar patches that light up when tilted the right way
          var tilt = nx * 0.55 - ny * 0.75 + 0.25;
          var ang2 = sstep(-0.35, 0.55, tilt + m * 0.6);
          var patch = sstep(-0.1, 0.35, m + 0.25 * fbm(u * 3.5 + 4, v * 3.5 + 1, 3));
          var str = 0.7 + 0.3 * (lam + 0.5);
          var hue = fo + frng * (0.5 * fbm(u * 0.9 + oy2, v * 0.9 + ox2, 3) + 0.35 * (nx - ny) * 0.6);
          sampleRamp(rampL, hue, false, TMP3);
          var I = patch * ang2 * str * (gr ? 0.6 : 1.5);
          ER = TMP3[0] * I; EG = TMP3[1] * I; EB = TMP3[2] * I;
          SPK = 1.1;
        };
      }
      case 'moon': {
        var rb = M.rainbow, glowC = rb ? hexLin('#5a8cff') : hexLin('#6f9dff');
        var mb = lmix(C0, hexLin(rb ? '#b8bec6' : '#9aa4b0'), sat(C0) > 0.2 ? 0.2 : 0.5);
        var gx0 = (R() - 0.5) * 0.3, gy0 = -0.15 + (R() - 0.5) * 0.2;
        return function (u, v, nx, ny, nz, t) {
          mottle(u, v, mb, lmix(mb, WHITE, 0.35), 0.6, 1.6);
          var st = noise(u * 2 + ox, v * 18 + oy) * 0.06; AR *= 1 + st; AG *= 1 + st; AB *= 1 + st;
          // a billowy sheen floating under the surface; it slides with the viewing angle
          var c = fbm(u * 1.4 + ox2, v * 1.4 + oy2, O);
          var gu = u - gx0 + nx * 0.5, gv = v - gy0 + ny * 0.5, g = Math.exp(-(gu * gu * 1.6 + gv * gv * 2.6));
          var I = g * (0.45 + 0.75 * sstep(-0.4, 0.6, c)) * (rb ? 1.5 : 1.15);
          if (rb) { sampleRamp(RAINBOW, 0.55 + c * 0.6 + nx * 0.4, true, TMP3); var mixk = 0.35 * sstep(0.2, 0.9, Math.abs(c)); glowC = lmix(hexLin('#6aa0ff'), TMP3, mixk); }
          ER = glowC[0] * I; EG = glowC[1] * I; EB = glowC[2] * I;
          AR *= 1 - I * 0.3; AG *= 1 - I * 0.2; TRL = 1.3;
        };
      }
      case 'opal': case 'opalveins': {
        var dark = M.dark2 || lum(C0) < 0.1, veins = M.style === 'opalveins';
        var obase = dark ? lmul(C0, 0.8) : lmix(C0, WHITE, 0.2);
        var osc1 = 3.2 + R() * 1.5, osc2 = 9 + R() * 4;
        var iron = hexLin('#6a3e22');
        return function (u, v, nx, ny, nz) {
          setc(obase);
          var m = fbm(u * 1.5 + ox, v * 1.5 + oy, O);
          if (!dark) toward(lmix(C1, WHITE, 0.6), sstep(0.1, 0.7, m) * 0.25);
          var vmask = 1;
          if (veins) {
            var r1 = 1 - Math.abs(fbm(u * 1.3 + ox2, v * 1.3 + oy2, O)); r1 = sstep(0.7, 0.9, r1);
            setmix(iron, lmul(iron, 0.6), sstep(-0.4, 0.6, m)); vmask = r1;
            if (r1 <= 0.01) return;
            toward(lmul(C1, 0.3), r1);
          }
          var wu = u + 0.08 * noise(u * 4 + 3, v * 4), wv = v + 0.08 * noise(u * 4, v * 4 + 3);
          worley(wu * osc1, wv * osc1, ws);
          var h0 = (WID & 1023) / 1023, ph = ((WID >>> 10) & 1023) / 1023;
          var cell = 1 - sstep(0.55, 1.0, W1 / W2) * 0.6;
          var tilt = Math.cos(TAU * (ph + nx * 0.9 - ny * 0.7));
          var vis = sstep(-0.1, 0.8, tilt) * cell;
          var hue = h0 + nx * 0.18 + ny * 0.12;
          sampleRamp(RAINBOW, hue, true, TMP3);
          var I = vis * (dark ? 1.25 : 0.85) * sstep(-0.6, 0.2, m + 0.2) * vmask;
          // pinfire
          worley(wu * osc2, wv * osc2, ws ^ 77);
          var pin = (WID & 3) === 0 ? (1 - sstep(0.15, 0.4, W1)) * sstep(0.2, 0.9, Math.cos(TAU * (((WID >>> 4) & 255) / 255 + nx - ny))) : 0;
          sampleRamp(RAINBOW, ((WID >>> 12) & 255) / 255 + nx * 0.2, true, TMP3b);
          var Ip = pin * (dark ? 1.4 : 1) * vmask;
          ER = TMP3[0] * I + TMP3b[0] * Ip; EG = TMP3[1] * I + TMP3b[1] * Ip; EB = TMP3[2] * I + TMP3b[2] * Ip;
          if (!dark) { AR *= 1 - I * 0.25; AG *= 1 - I * 0.25; AB *= 1 - I * 0.25; }
          TRL = dark ? 0.2 : 0.8;
        };
      }
      case 'opalite': {
        return function (u, v, nx, ny, nz) {
          setc(lmix(C0, WHITE, 0.25));
          var g = sstep(0.7, 1, nz * 0.8 + 0.2 + nx * 0.1);
          var bl = hexLin('#8ab4ff'), orng = hexLin('#ffb070');
          var I = 0.35;
          var side = sstep(-0.3, 0.5, u * 0.6 + v * 0.8);
          ER = (bl[0] * (1 - side) + orng[0] * side) * I * (1 - g * 0.5); EG = (bl[1] * (1 - side) + orng[1] * side) * I * (1 - g * 0.5); EB = (bl[2] * (1 - side) + orng[2] * side) * I * (1 - g * 0.5);
          TRL = 1.3;
        };
      }
      case 'iri': {
        var bmet = M.metal;
        return function (u, v, nx, ny, nz) {
          var m = fbm(u * 1.4 + ox, v * 1.4 + oy, O);
          var h = 0.55 * m + 0.4 * fbm(u * 3 + ox2, v * 3 + oy2, 3) + nx * 0.25 - ny * 0.2;
          sampleRamp(PEACOCK, h + 0.3, true, TMP3);
          var cov = sstep(-0.5, 0.2, m);
          setmix(C0, TMP3, cov * 0.85);
          MET = bmet ? 1 : 0.7; SPK = 1.1;
        };
      }
      case 'aventurine': case 'goldstone': case 'sunstone': {
        var gs = M.style === 'goldstone', ss = M.style === 'sunstone';
        return function (u, v) {
          mottle(u, v, C0, C1, gs ? 0.2 : 0.55, 1.5);
          if (!gs) toward(M.dark, sstep(0.3, 0.8, fbm(u * 3 + 4, v * 3 + 8, 3)) * 0.25);
          worley(u * (gs ? 34 : 22), v * (gs ? 34 : 22), ws);
          var f = (WID & 7) < (gs ? 5 : ss ? 3 : 2) ? 1 - sstep(0.12, 0.3, W1) : 0;
          if (f > 0) { toward(gs ? hexLin('#f0a860') : ss ? hexLin('#f8b070') : lmix(C2, WHITE, 0.3), f * 0.75); SPK = 1 + f * 1.5; MET = gs ? f * 0.6 : f * 0.3; }
          TRL = gs ? 0.6 : 1;
        };
      }
      case 'needles': {
        return function (u, v) {
          var m = fbm(u * 1.4 + ox, v * 1.4 + oy, O); setmix(C0, lmix(C0, WHITE, 0.4), sstep(0, 0.8, m) * 0.5);
          var w = ridged(u * 1.6 + ox2, v * 1.6 + oy2, O - 1); toward(WHITE, sstep(0.6, 0.9, w) * 0.25);
        };
      }
      case 'wood': {
        L = BL(R, [C0, C1, C2, lmix(C0, C1, 0.5), C3], 3, 16, { blur: 1 });
        var pcx = (R() - 0.5) * 0.6, pcy = (R() - 0.5) * 0.6;
        return function (u, v) {
          var dx = u - pcx, dy = v - pcy, d = Math.sqrt(dx * dx + dy * dy);
          d += 0.08 * fbm(u * 2 + ox, v * 2 + oy, O) + 0.015 * noise(u * 18, v * 18);
          lutAt(L, d * 0.9);
          var ray = noise(Math.atan2(dy, dx) * 12 + ox2, d * 3); toward(M.dark, sstep(0.55, 0.85, ray) * 0.25);
          toward(lmix(M.dark, C2, 0.5), sstep(0.88, 0.98, d) * 0.9);
        };
      }
      case 'spiral': case 'ammolite': {
        var amm = M.style === 'ammolite', b = 0.19, scx = (R() - 0.5) * 0.2, scy = (R() - 0.5) * 0.2;
        return function (u, v, nx, ny, nz) {
          var dx = u - scx, dy = v - scy, r = Math.sqrt(dx * dx + dy * dy) + 1e-4, th = Math.atan2(dy, dx);
          var s = Math.log(r / 0.95) / (b * TAU) - th / TAU;
          var whorl = s - Math.floor(s);
          var ch = th / TAU * 14 + s * 3;
          var sept = Math.abs(Math.sin(PI * (ch + 0.12 * Math.sin(whorl * 18 + th * 3))));
          if (amm) {
            var m = fbm(u * 2 + ox, v * 2 + oy, O);
            sampleRamp(RAINBOW, 0.02 + clamp(0.32 + m * 0.45 + nx * 0.15 - ny * 0.1, 0, 0.62), false, TMP3);
            setc(lmul(C0, 0.25));
            worley(u * 5 + m * 0.4, v * 5, ws);
            var I = 0.5 + 0.2 * sstep(0.0, 0.3, Math.abs(noise(u * 6, v * 6)));
            var crack = 1 - sstep(0.02, 0.07, W2 - W1);
            I *= 1 - crack * 0.8;
            ER = TMP3[0] * I; EG = TMP3[1] * I; EB = TMP3[2] * I; return;
          }
          setmix(C0, C1, sstep(0.0, 0.9, whorl));
          toward(M.dark, (1 - sstep(0.0, 0.06, whorl)) * 0.8 + (1 - sstep(0.94, 1, whorl)) * 0.0);
          toward(lmix(C2, M.dark, 0.3), (1 - sstep(0.0, 0.12, sept)) * 0.7 * sstep(0.1, 0.3, r));
          toward(lmix(C1, WHITE, 0.3), sstep(0.5, 0.95, whorl) * 0.3);
          if (r > 0.9) toward(M.dark, sstep(0.9, 1.0, r) * 0.5);
        };
      }
      case 'hexcoral': {
        return function (u, v) {
          var wu = u + 0.05 * noise(u * 6 + ox, v * 6), wv = v + 0.05 * noise(u * 6, v * 6 + oy);
          worley(wu * 5.5, wv * 5.5, ws);
          setmix(C0, C1, sstep(0.05, 0.45, W1));
          toward(M.dark, (1 - sstep(0.02, 0.07, W2 - W1)) * 0.85);
          toward(M.dark, (1 - sstep(0.04, 0.12, W1)) * 0.8);
          var an = Math.atan2(WY, WX); var ray = Math.abs(Math.sin(an * 7)); toward(lmul(C1, 0.7), (1 - sstep(0, 0.3, ray)) * sstep(0.1, 0.3, W1) * 0.3);
        };
      }
      case 'flame': {
        return function (u, v) {
          setc(C0);
          var wu = u + 0.4 * fbm(u * 1.4 + ox, v * 1.4, 3), wv = v + 0.4 * fbm(u * 1.4, v * 1.4 + oy, 3);
          var m = fbm(wu * 1.7 + ox2, wv * 2.8 + oy2, O);
          var k = sstep(0.0, 0.25, m); var ch = lum(C1) > lum(C2) ? C1 : C2;
          toward(ch, k * 0.95); toward(lmul(ch, 0.6), sstep(0.25, 0.6, m) * 0.5);
          TRL = 0.3;
        };
      }
      case 'glassblack': case 'sheen': {
        var sheenC = M.rainbow ? null : (M.vz.indexOf('sheen-silk') >= 0 || /silver/.test(M.key) ? hexLin('#c8ccd4') : hexLin('#e0b050'));
        var isSheen = M.style === 'sheen';
        return function (u, v, nx, ny, nz) {
          setc(C0);
          var m = fbm(u * 1.5 + ox, v * 1.5 + oy, O); toward(C2, sstep(0.3, 0.8, m) * 0.25);
          if (!isSheen) { TRL = 0.5; return; }
          var a = u * ca + v * sa, b = -u * sa + v * ca;
          var nb = nx * ca + ny * sa;
          if (M.rainbow) {
            var d = Math.sqrt(a * a * 0.6 + (b + 0.8) * (b + 0.8)) + 0.1 * fbm(u * 2, v * 2, 3);
            sampleRamp(RAINBOW, d * 2.4 + nb * 0.6, true, TMP3);
            var I = sstep(-0.2, 0.6, nz - 0.3 + nb * 0.6) * 0.55 * (0.6 + 0.4 * Math.sin(d * 40));
            ER = TMP3[0] * I; EG = TMP3[1] * I; EB = TMP3[2] * I;
          } else {
            var s = nb * 2.2 + 0.3 * noise(a * 2, b * 20);
            var band = Math.exp(-s * s * 3) * (0.7 + 0.3 * noise(a * 3 + 5, b * 40));
            ER = sheenC[0] * band * 0.6; EG = sheenC[1] * band * 0.6; EB = sheenC[2] * band * 0.6;
          }
          TRL = 0.4;
        };
      }
      case 'amber': {
        return function (u, v) {
          var m = fbm(u * 1.3 + ox, v * 1.3 + oy, O); setmix(C0, C1, sstep(-0.5, 0.7, m) * 0.7);
          toward(C2, sstep(0.3, 0.8, fbm(u * 2.5 + ox2, v * 2.5 + oy2, 3)) * 0.4);
          var fl = ridged(u * 1.5 + 3, v * 4 + 1, 3); toward(lmix(C1, WHITE, 0.3), sstep(0.75, 0.95, fl) * 0.3);
          worley(u * 9, v * 9, ws);
          if ((WID & 15) === 0) { var bub = 1 - sstep(0.06, 0.1, W1); toward(lmix(C1, WHITE, 0.6), bub * 0.6); SPK = 1 + bub; }
          TRL = 1.3;
        };
      }
      case 'nacre': case 'pearl': {
        var pr = M.style === 'pearl';
        return function (u, v, nx, ny, nz) {
          var m = fbm(u * (pr ? 1.2 : 2.2) + ox, v * (pr ? 1.2 : 1.4) + oy, O);
          setmix(C0, C1, sstep(-0.5, 0.6, m) * 0.5);
          var h = m * 0.8 + nx * 0.6 + ny * 0.4 + (pr ? 0 : noise(u * 1, v * 8) * 0.5);
          sampleRamp(pr ? ramp(['#ffd8e8', '#d8f0e8', '#e8e0ff', '#fff0d0']) : PEACOCK, h, true, TMP3);
          var I = pr ? 0.12 * (1 - nz * 0.5) : 0.6;
          if (pr) { ER = TMP3[0] * I; EG = TMP3[1] * I; EB = TMP3[2] * I; }
          else { setmix([AR, AG, AB], TMP3, 0.65); var ln = noise(u * 3 + ox2, v * 30); AR *= 0.85 + ln * 0.3; AG *= 0.85 + ln * 0.3; AB *= 0.85 + ln * 0.3; }
          TRL = 1;
        };
      }
      case 'septarian': {
        var yel = hexLin('#d8a030'), brn = hexLin('#6a4a2a');
        return function (u, v) {
          mottle(u, v, C0, lmix(C0, M.dark, 0.3), 0.6, 2);
          var wu = u + 0.1 * fbm(u * 3 + ox, v * 3, 2), wv = v + 0.1 * fbm(u * 3, v * 3 + oy, 2);
          worley(wu * 2.6, wv * 2.6, ws);
          var e = W2 - W1, w = 0.05 + 0.05 * (WID & 255) / 255;
          var k = 1 - sstep(w * 0.7, w, e), edge = 1 - sstep(w, w * 1.6, e);
          toward(brn, edge * 0.8); toward(yel, k);
          if (k > 0.5) { SPK = 1.4; TRL = 0.8; }
        };
      }
      case 'wmelon': {
        var pink = C0, green = C1, white = lmix(WHITE, C1, 0.25);
        return function (u, v) {
          var r = Math.sqrt(u * u + v * v), an = Math.atan2(v, u);
          var tri = r * (1 + 0.13 * Math.cos(3 * an + 0.4));
          tri += 0.03 * fbm(u * 3 + ox, v * 3 + oy, 3);
          if (tri < 0.5) setc(pink);
          else if (tri < 0.6) setmix(pink, white, sstep(0.5, 0.6, tri));
          else setmix(white, green, sstep(0.6, 0.72, tri));
          if (tri > 0.88) toward(lmul(green, 0.5), sstep(0.88, 0.98, tri));
          var st = noise(an * 8, r * 30) * 0.06; AR *= 1 + st; AG *= 1 + st; AB *= 1 + st;
          TRL = 1;
        };
      }
      case 'vesicle': {
        return function (u, v) {
          mottle(u, v, C0, C1, 0.5, 2);
          worley(u * 9, v * 9, ws);
          var hole = 1 - sstep(0.15, 0.32, W1 * (1 + 0.3 * ((WID & 255) / 255)));
          toward(lmul(M.dark, 0.5), hole * 0.85);
          SPK = 1 - hole;
        };
      }
      case 'metal': {
        var pyr = /pyrite|marcasite|chalcopyrite|gold|brass/.test(M.key);
        return function (u, v) {
          var m = fbm(u * 1.6 + ox, v * 1.6 + oy, O);
          setmix(C0, C1, sstep(-0.4, 0.8, m) * 0.5);
          toward(C2, sstep(0.3, 0.8, fbm(u * 3 + ox2, v * 3 + oy2, 3)) * 0.35);
          var br = noise(u * 2 + ox2, v * 60) * 0.04; AR *= 1 + br; AG *= 1 + br; AB *= 1 + br;
          MET = 1;
          if (pyr) { var tar = sstep(0.45, 0.8, fbm(u * 2 + 9, v * 2 + 4, 3)); sampleRamp(PEACOCK, m + 0.3, true, TMP3); toward(TMP3, tar * 0.25); }
        };
      }
      default: { // 'solid'
        var trans = M.tr > 0.4;
        if (M.cloudy) {
          var ccx = (R() - 0.5), ccy = (R() - 0.5);
          return function (u, v) {
            var m = fbm(u * 1.3 + ox, v * 1.3 + oy, O);
            setmix(C0, C1, sstep(-0.5, 0.8, m) * 0.55);
            var dx = u - ccx, dy = v - ccy, d = Math.sqrt(dx * dx + dy * dy) + 0.12 * fbm(u * 2 + ox2, v * 2 + oy2, 3);
            var b = 0.5 + 0.5 * Math.sin(d * 16); toward(C2, b * b * 0.12);
            toward(lmix(C0, WHITE, 0.45), sstep(0.35, 0.8, fbm(u * 2.4 + oy, v * 2.4 + ox, O)) * 0.25);
          };
        }
        return function (u, v) {
          var m = fbm(u * 1.5 + ox, v * 1.5 + oy, O);
          setmix(C0, C1, sstep(-0.5, 0.8, m) * (trans ? 0.35 : 0.45));
          toward(C2, sstep(0.25, 0.75, fbm(u * 2.6 + ox2, v * 2.6 + oy2, O)) * (trans ? 0.2 : 0.3));
          if (trans) { var w = ridged(u * 1.8 + ox2, v * 1.8 + oy, Math.max(2, O - 1)); toward(lmix(C0, WHITE, 0.5), sstep(0.6, 0.9, w) * 0.3); }
          else { var sp = noise(u * 18 + ox, v * 18 + oy); toward(M.dark, sstep(0.5, 0.8, sp) * 0.18); }
        };
      }
    }
  }

  // ---- heightfield fields ------------------------------------------------------------------
  // A field sets F_* for a point (x, y) in object space (-1..1 across the canvas).
  var FA = 0, FNX = 0, FNY = 0, FNZ = 1, FT = 0, FU = 0, FV = 0, FAO = 1, FID = 0;

  // Tumbled pebble / cabochon / sphere / slab: radial profile with irregular outline.
  function makePebble(R, o) {
    var N = 256, rt = new Float32Array(N + 1), dt = new Float32Array(N + 1);
    var asp = o.aspect, rot = o.rot, S = o.size, H = o.height, k;
    var harm = [];
    for (k = 2; k <= 5; k++) harm.push([k, (o.irr || 0) * (0.9 / k) * (0.5 + R()), R() * TAU]);
    for (var i = 0; i <= N; i++) {
      var th = i / N * TAU - PI, c = Math.cos(th - rot), s = Math.sin(th - rot);
      var r = 1 / Math.sqrt(c * c + (s / asp) * (s / asp));
      if (o.pear) r *= 1 + o.pear * Math.cos(th - rot - PI / 2);
      for (k = 0; k < harm.length; k++) r *= 1 + harm[k][1] * Math.cos(harm[k][0] * th + harm[k][2]);
      rt[i] = r * S;
    }
    for (i = 0; i <= N; i++) dt[i] = (rt[Math.min(N, i + 1)] - rt[Math.max(0, i - 1)]) / ((Math.min(N, i + 1) - Math.max(0, i - 1)) / N * TAU);
    var cr = Math.cos(rot), sr = Math.sin(rot), flat = o.flat || 0.45, bump = o.bump || 0, bumpF = o.bumpF || 2.5, bseed = R() * 40;
    var tr = o.tr || 0, ppu = 0;
    var f = function (x, y) {
      var d = Math.sqrt(x * x + y * y) + 1e-5, th = Math.atan2(y, x);
      var fi = (th + PI) / TAU * N, ii = fi | 0, ft = fi - ii;
      var r = rt[ii] + (rt[ii + 1] - rt[ii]) * ft;
      if (d > r + 2 / ppu) { FA = 0; return; }
      var rp = dt[ii] + (dt[ii + 1] - dt[ii]) * ft;
      FA = clamp((r - d) * ppu + 0.5, 0, 1);
      var q = d / r; if (q > 0.998) q = 0.998;
      var q2 = q * q, s1 = Math.sqrt(1 - q2), s2 = Math.sqrt(1 - q2 * q2);
      var z = H * ((1 - flat) * s1 + flat * s2);
      var dzdq = H * ((1 - flat) * (-q / s1) + flat * (-2 * q * q2 / s2));
      var dqx = x / (d * r) + rp * y / (r * r * d), dqy = y / (d * r) - rp * x / (r * r * d);
      var gx = dzdq * dqx, gy = dzdq * dqy;
      if (bump) { gx += bump * fbm(x * bumpF + bseed, y * bumpF, 2); gy += bump * fbm(x * bumpF, y * bumpF + bseed, 2); }
      if (BUMPX || BUMPY) { gx += BUMPX; gy += BUMPY; }
      var l = 1 / Math.sqrt(gx * gx + gy * gy + 1);
      FNX = -gx * l; FNY = -gy * l; FNZ = l;
      FT = z / H;
      var u = (x * cr + y * sr) / S, v = (-x * sr + y * cr) / S;
      FU = u + FNX * 0.22 * tr; FV = v + FNY * 0.22 * tr;
      FAO = 1;
    };
    f.setPPU = function (p) { ppu = p; };
    f.radiusAt = function (th) { var fi = (th + PI) / TAU * N, ii = clamp(fi | 0, 0, N - 1); return rt[ii]; };
    return f;
  }

  // Rough chunk: smooth intersection of random half-spaces (fracture faces) + ripples / grain.
  function makeChunk(R, o) {
    var n = o.planes || 9, PX = [], PY = [], PZ = [], PC = [], OXs = [], OYs = [], FQ = [];
    var S = o.size, asp = o.aspect || 0.85, rot = R() * PI;
    for (var i = 0; i < n; i++) {
      var a = i / n * TAU + (R() - 0.5) * 0.6, side = i < n - (o.tops || 3);
      var tilt = side ? 0.95 + R() * 0.45 : 0.15 + R() * 0.5;
      var ax = Math.cos(a), ay = Math.sin(a) * (1 / asp);
      var la = Math.sqrt(ax * ax + ay * ay); ax /= la; ay /= la;
      var rx = ax * Math.cos(rot) - ay * Math.sin(rot), ry = ax * Math.sin(rot) + ay * Math.cos(rot);
      var nx = Math.sin(tilt) * rx, ny = Math.sin(tilt) * ry, nz = Math.cos(tilt);
      var dist = side ? S * (0.75 + R() * 0.3) * Math.sin(tilt) + 0.0 : S * (0.42 + R() * 0.25) * (o.hscale || 1);
      if (!side) dist = (o.height || 0.5) * S * (0.75 + R() * 0.25) * nz + S * 0.25 * Math.sin(tilt) * (R() - 0.3);
      PX.push(nx); PY.push(ny); PZ.push(nz); PC.push(dist);
      OXs.push((R() - 0.5) * S); OYs.push((R() - 0.5) * S); FQ.push(14 + R() * 20);
    }
    var k = o.smooth || 0.025, rip = o.ripple || 0, grain = o.grain || 0, gs = R() * 30, ppu = 0, druzy = o.druzy || 0, ds = o.dseed || 1;
    var zmax = 0.001, ZI = new Float64Array(n);
    for (i = 0; i < n; i++) { var zc = PC[i] / PZ[i]; if (zc > zmax) zmax = zc; }
    zmax = Math.min(zmax, (o.height || 0.5) * S * 1.1);
    var f = function (x, y) {
      var zmin = 1e9, best = 0, i, zi = ZI;
      for (i = 0; i < n; i++) { var z = (PC[i] - PX[i] * x - PY[i] * y) / PZ[i]; zi[i] = z; if (z < zmin) { zmin = z; best = i; } }
      if (zmin < -4 / ppu) { FA = 0; return; }
      var sw = 0, gx = 0, gy = 0, zs = 0;
      for (i = 0; i < n; i++) { var w = Math.exp(-(zi[i] - zmin) / k); sw += w; gx += w * (-PX[i] / PZ[i]); gy += w * (-PY[i] / PZ[i]); }
      gx /= sw; gy /= sw; zs = zmin - k * Math.log(sw);
      if (zs > zmax) { gx *= 0.2; gy *= 0.2; zs = zmax; }
      var gl = Math.sqrt(gx * gx + gy * gy) + 0.3;
      FA = clamp(zs / gl * ppu + 0.5, 0, 1);
      if (FA <= 0) return;
      FID = best;
      if (rip) {
        var dx = x - OXs[best], dy = y - OYs[best], dd = Math.sqrt(dx * dx + dy * dy) + 1e-4;
        var rr = Math.sin(dd * FQ[best] * (1 + 0.15 * noise(x * 3, y * 3))) * rip * Math.exp(-dd * 1.5);
        gx += rr * dx / dd; gy += rr * dy / dd;
      }
      if (grain) { gx += grain * noise(x * 40 + gs, y * 40); gy += grain * noise(x * 40, y * 40 + gs); }
      if (druzy) {
        worley(x * druzy, y * druzy, ds);
        var an = Math.atan2(WY, WX), q = Math.round(an / (PI / 3)) * (PI / 3) + (WID & 15) * 0.05, s = 0.9 * sstep(0.0, 0.25, W1);
        gx += -Math.cos(q) * s; gy += -Math.sin(q) * s;
        FAO = 0.75 + 0.25 * (1 - sstep(0.2, 0.6, W1));
      } else FAO = 1;
      var l = 1 / Math.sqrt(gx * gx + gy * gy + 1);
      FNX = -gx * l; FNY = -gy * l; FNZ = l;
      FT = clamp(zs / zmax, 0, 1);
      FU = x / S; FV = y / S;
    };
    f.setPPU = function (p) { ppu = p; };
    return f;
  }

  // Botryoidal: smooth union of spheres.
  function makeBot(R, o) {
    var n = o.count || 22, SX = [], SY = [], SR = [], SH = [], S = o.size;
    for (var i = 0; i < n; i++) {
      var a = R() * TAU, rr = Math.sqrt(R()) * S * 0.78;
      var x = Math.cos(a) * rr, y = Math.sin(a) * rr * 0.8 + S * 0.05;
      var r = S * (0.16 + R() * 0.2) * (1 - rr / S * 0.35);
      SX.push(x); SY.push(y); SR.push(r); SH.push(S * 0.35 * (1 - (rr / S) * (rr / S)) - r * 0.35);
    }
    var k = o.smooth || 0.03, ppu = 0;
    var f = function (x, y) {
      var sw = 0, gx = 0, gy = 0, zmx = -1e9, z2 = -1e9, any = false;
      var zs = [], ws = [];
      for (var i = 0; i < n; i++) {
        var dx = x - SX[i], dy = y - SY[i], d2 = dx * dx + dy * dy, r2 = SR[i] * SR[i];
        if (d2 >= r2) continue;
        any = true;
        var s = Math.sqrt(r2 - d2), z = SH[i] + s;
        if (z > zmx) { z2 = zmx; zmx = z; FID = i; } else if (z > z2) z2 = z;
        zs.push([z, -dx / Math.max(s, 0.02), -dy / Math.max(s, 0.02), Math.sqrt(d2) / SR[i]]);
      }
      if (!any) { FA = 0; return; }
      var edge = 0;
      for (i = 0; i < zs.length; i++) { var w = Math.exp((zs[i][0] - zmx) / k); sw += w; gx += w * zs[i][1]; gy += w * zs[i][2]; edge += w * zs[i][3]; }
      gx /= sw; gy /= sw; edge /= sw;
      // coverage from the outermost sphere edge
      var cov = 0;
      for (i = 0; i < n; i++) { var dx2 = x - SX[i], dy2 = y - SY[i], dd = SR[i] - Math.sqrt(dx2 * dx2 + dy2 * dy2); if (dd > cov) cov = dd; }
      FA = clamp(cov * ppu + 0.5, 0, 1);
      var l = 1 / Math.sqrt(gx * gx + gy * gy + 1);
      FNX = -gx * l; FNY = -gy * l; FNZ = l;
      FAO = z2 > -1e8 ? 1 - 0.5 * Math.exp(-((zmx - z2) * (zmx - z2)) / (0.0015)) : 1;
      FT = clamp((zmx + S * 0.2) / (S * 0.6), 0, 1);
      FU = x / S; FV = y / S;
    };
    f.setPPU = function (p) { ppu = p; };
    return f;
  }

  // ---- the per-pixel shader ---------------------------------------------------------------
  function shade(W, field, alb, mat, detail) {
    var cv = document.createElement('canvas'); cv.width = W; cv.height = W;
    var ctx = cv.getContext('2d'), img = ctx.createImageData(W, W), d = img.data;
    var inv = 2 / W, ppu = W / 2;
    if (field.setPPU) field.setPPU(ppu);
    var kd = mat.kd, ks = mat.ks, soft = mat.soft, F0 = mat.F0, metalM = mat.metal, trM = mat.tr, sss = mat.sss, pearl = mat.pearl, rimDark = mat.rimDark;
    var hiX = 0, hiY = 0, hiV = -1;
    for (var y = 0; y < W; y++) {
      var py = (y + 0.5) * inv - 1;
      for (var x = 0; x < W; x++) {
        var px = (x + 0.5) * inv - 1;
        field(px, py);
        if (FA <= 0) continue;
        var nx = FNX, ny = FNY, nz = FNZ, th = FT, ao = FAO;
        ER = 0; EG = 0; EB = 0; SPK = 1; MET = metalM; TRL = 1;
        alb(FU, FV, nx, ny, nz, th);
        var ndl = nx * LX + ny * LY + nz * LZ;
        var dif = ndl > -0.25 ? (ndl + 0.25) / 1.25 : 0;
        var amb = 0.2 + 0.1 * (-ny);
        var rx = 2 * nz * nx, ry = 2 * nz * ny, rz = 2 * nz * nz - 1;
        var en = env(rx, ry, rz, soft);
        var f1 = 1 - nz, f5 = f1 * f1; f5 = f5 * f5 * f1;
        var F = F0 + (1 - F0) * f5;
        var tr = trM * TRL; if (tr > 1) tr = 1;
        var kb = dif * kd * (1 - tr * 0.45) + amb;
        var cr = AR * kb, cg = AG * kb, cb = AB * kb;
        if (tr > 0) {
          // light that entered at the upper left glows out of the far side; thick centre is richer
          var g = sstep(-0.75, 0.9, (px * -L2X + py * -L2Y) * 1.15) * (0.35 + 0.65 * Math.sqrt(th)) * tr * sss;
          var l0 = (AR + AG + AB) / 3;
          var sr = AR + (AR - l0) * 0.6, sg = AG + (AG - l0) * 0.6, sb = AB + (AB - l0) * 0.6;
          cr += (sr > 0 ? sr : 0) * g * 0.95; cg += (sg > 0 ? sg : 0) * g * 0.95; cb += (sb > 0 ? sb : 0) * g * 0.95;
          var rim = 1 - th; rim = rim * rim * rimDark * tr;
          cr *= 1 - rim; cg *= 1 - rim * 0.95; cb *= 1 - rim * 0.9;
        }
        cr *= ao; cg *= ao; cb *= ao;
        var spec = en * F * ks * SPK;
        if (MET > 0) {
          var mspec = en * (0.55 + 0.45 * f5) * SPK;
          var mk = mspec * 1.55 + dif * 0.5 + 0.1;
          var mr = AR * mk, mg = AG * mk, mb = AB * mk;
          cr += (mr - cr) * MET; cg += (mg - cg) * MET; cb += (mb - cb) * MET;
          spec *= 1 - MET * 0.85;
        }
        if (pearl) { var pk = 0.25 * (1 - nz); cr += pk * 0.9; cg += pk * 0.8; cb += pk * 0.85; }
        var ksh = 1 - F * ks * 0.5;
        cr = cr * ksh + spec + ER; cg = cg * ksh + spec + EG; cb = cb * ksh + spec * 0.98 + EB;
        if (en > hiV && FA >= 1) { hiV = en; hiX = px; hiY = py; }
        var o = (y * W + x) * 4, ir = (cr * 1024) | 0, ig = (cg * 1024) | 0, ib = (cb * 1024) | 0;
        d[o] = LUT[ir < 0 ? 0 : ir > 4095 ? 4095 : ir]; d[o + 1] = LUT[ig < 0 ? 0 : ig > 4095 ? 4095 : ig]; d[o + 2] = LUT[ib < 0 ? 0 : ib > 4095 ? 4095 : ib];
        d[o + 3] = FA * 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    cv._hi = [hiX, hiY, hiV];
    return cv;
  }

  // ---- canvas helpers ----------------------------------------------------------------------
  function mkCanvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; }
  function groundShadow(ctx, D, cx, cy, rx, ry, a) {
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(1, ry / rx);
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, 'rgba(20,16,12,' + a + ')'); g.addColorStop(0.55, 'rgba(20,16,12,' + a * 0.45 + ')'); g.addColorStop(1, 'rgba(20,16,12,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // soft cast + contact shadow from an image's alpha
  function castShadow(ctx, img, x, y, w, h, D, k, tint) {
    // blurred shadows are rendered at a quarter resolution (cheap) and scaled up
    var q = D > 160 ? 3 : D > 80 ? 2 : 1, S = Math.ceil(D / q), sc = mkCanvas(S), c = sc.getContext('2d'), off = S * 4;
    c.shadowColor = 'rgba(25,18,12,' + (0.3 * k) + ')'; c.shadowBlur = S * 0.05; c.shadowOffsetX = off + S * 0.025; c.shadowOffsetY = S * 0.045;
    c.drawImage(img, x / q - off, y / q, w / q, h / q);
    c.shadowColor = 'rgba(25,18,12,' + (0.35 * k) + ')'; c.shadowBlur = S * 0.012; c.shadowOffsetX = off + S * 0.004; c.shadowOffsetY = S * 0.012;
    c.drawImage(img, x / q - off, y / q, w / q, h / q);
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(sc, 0, 0, D, D); ctx.restore();
    if (tint) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      var g = ctx.createRadialGradient(x + w * 0.62, y + h * 0.74, 0, x + w * 0.62, y + h * 0.74, w * 0.35);
      g.addColorStop(0, linCss(tint[0], tint[1])); g.addColorStop(1, linCss(tint[0], 0));
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      ctx.restore();
    }
  }
  function sparkle(ctx, x, y, s, a, col) {
    if (s < 0.6) { ctx.fillStyle = 'rgba(255,255,255,' + a + ')'; ctx.fillRect(x - 0.5, y - 0.5, 1, 1); return; }
    var g = ctx.createRadialGradient(x, y, 0, x, y, s);
    g.addColorStop(0, 'rgba(255,255,255,' + a + ')'); g.addColorStop(0.25, col ? col.replace('A', a * 0.7) : 'rgba(255,250,240,' + a * 0.5 + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill();
    if (s > 2) {
      ctx.strokeStyle = 'rgba(255,255,255,' + a * 0.55 + ')'; ctx.lineWidth = Math.max(0.5, s * 0.08);
      ctx.beginPath(); ctx.moveTo(x - s * 1.8, y); ctx.lineTo(x + s * 1.8, y); ctx.moveTo(x, y - s * 1.8); ctx.lineTo(x, y + s * 1.8); ctx.stroke();
    }
  }

  // ---- polished renderers ------------------------------------------------------------------
  function detailFor(css) { return css <= 72 ? 0 : css <= 150 ? 1 : 2; }
  function internalRes(D, det) { return det === 2 ? Math.min(D, 300) : det === 1 ? Math.min(D, 220) : Math.min(D, 120); }

  function drawShaded(ctx, D, det, field, alb, mat, M, opts) {
    var W = internalRes(D, det);
    var sh = shade(W, field, alb, mat, det);
    var pad = 0;
    ctx.imageSmoothingEnabled = true; if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
    if (!opts || !opts.noShadow) castShadow(ctx, sh, pad, pad, D, D, D, opts && opts.shadowK || 1, mat.tr > 0.3 && !mat.metal ? [lmix(M.pal[0], WHITE, 0.1), 0.22 * mat.tr] : null);
    ctx.drawImage(sh, 0, 0, D, D);
    return sh;
  }

  // crisp extra highlight where the softbox reflects (for glossy stones)
  function crispHighlight(ctx, D, sh, M, mat, field) {
    var h = sh._hi; if (!h || h[2] < 1.2 || mat.ks < 0.5) return;
    var x = (h[0] + 1) / 2 * D, y = (h[1] + 1) / 2 * D, s = D * (mat.soft > 0.06 ? 0.06 : 0.035);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var g = ctx.createRadialGradient(x, y, 0, x, y, s * 2.2);
    var a = mat.metal ? 0.35 : 0.42 * Math.min(1, mat.ks);
    g.addColorStop(0, 'rgba(255,255,255,' + a + ')'); g.addColorStop(0.35, 'rgba(255,255,255,' + a * 0.35 + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, s * 2.2, s * 1.4, -0.65, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // overlay effects drawn at device resolution, clipped to the stone's alpha
  function overlays(ctx, D, det, M, R, sh, mode) {
    var need = M.glitter || M.druzy || M.needles || M.dendrites || M.star || (M.rainbow && M.style === 'moon');
    if (!need) return;
    var lay = mkCanvas(D), lc = lay.getContext('2d');
    var inside = function (x, y) { var W = sh.width, ix = Math.floor(x / D * W), iy = Math.floor(y / D * W); return ix >= 0 && iy >= 0 && ix < W && iy < W; };
    var shc = sh.getContext('2d'), sd = shc.getImageData(0, 0, sh.width, sh.height).data, SW = sh.width;
    var alphaAt = function (x, y) { var ix = Math.floor(x / D * SW), iy = Math.floor(y / D * SW); if (ix < 0 || iy < 0 || ix >= SW || iy >= SW) return 0; return sd[(iy * SW + ix) * 4 + 3] / 255; };
    var lumAt = function (x, y) { var ix = Math.floor(x / D * SW), iy = Math.floor(y / D * SW); if (ix < 0 || iy < 0 || ix >= SW || iy >= SW) return 0; var o = (iy * SW + ix) * 4; return (sd[o] + sd[o + 1] + sd[o + 2]) / 765; };
    var i, n, x, y;
    if (M.needles) {
      n = det === 2 ? 46 : det ? 22 : 9;
      var gold = M.needleCol === 'gold';
      for (i = 0; i < n; i++) {
        var cx = R() * D, cy = R() * D, an = (R() < 0.6 ? 0.8 : 0) + R() * PI, len = D * (0.15 + R() * 0.55), depth = R();
        var w = Math.max(0.6, D * (gold ? 0.0035 : 0.007) * (0.6 + R()));
        lc.strokeStyle = gold ? 'rgba(' + (200 + R() * 40 | 0) + ',' + (140 + R() * 50 | 0) + ',50,' + (0.35 + 0.5 * (1 - depth)) + ')' : 'rgba(15,15,18,' + (0.45 + 0.4 * (1 - depth)) + ')';
        lc.lineWidth = w * (1 - depth * 0.4); lc.lineCap = 'round';
        lc.beginPath(); lc.moveTo(cx - Math.cos(an) * len / 2, cy - Math.sin(an) * len / 2);
        lc.quadraticCurveTo(cx + (R() - 0.5) * D * 0.03, cy + (R() - 0.5) * D * 0.03, cx + Math.cos(an) * len / 2, cy + Math.sin(an) * len / 2); lc.stroke();
        if (gold && det && R() < 0.5) { lc.strokeStyle = 'rgba(255,240,190,0.5)'; lc.lineWidth = w * 0.35; lc.stroke(); }
      }
    }
    if (M.dendrites) {
      var col = linCss(lmul(M.pal[2], 0.6), 0.75);
      var br = function (x0, y0, a, L, dep) {
        if (dep <= 0 || L < 1) return;
        var x1 = x0 + Math.cos(a) * L, y1 = y0 + Math.sin(a) * L;
        lc.lineWidth = Math.max(0.5, dep * D * 0.0016); lc.beginPath(); lc.moveTo(x0, y0); lc.lineTo(x1, y1); lc.stroke();
        br(x1, y1, a + (R() - 0.5) * 0.5, L * 0.82, dep - 1);
        if (R() < 0.75) br(x1, y1, a + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.5), L * 0.55, dep - 2);
      };
      lc.strokeStyle = col; lc.lineCap = 'round';
      n = det === 2 ? 6 : det ? 4 : 2;
      for (i = 0; i < n; i++) br(D * (0.2 + R() * 0.6), D * (0.72 + R() * 0.15), -PI / 2 + (R() - 0.5) * 0.9, D * (0.05 + R() * 0.04), det === 2 ? 9 : det ? 7 : 5);
    }
    if (M.rainbow && M.style === 'moon') {
      n = det === 2 ? 14 : 5;
      for (i = 0; i < n; i++) { var x0 = R() * D, y0 = R() * D, an2 = R() * PI; lc.strokeStyle = 'rgba(20,20,24,' + (0.3 + R() * 0.4) + ')'; lc.lineWidth = Math.max(0.6, D * 0.004); lc.beginPath(); lc.moveTo(x0, y0); lc.lineTo(x0 + Math.cos(an2) * D * 0.12, y0 + Math.sin(an2) * D * 0.12); lc.stroke(); }
    }
    // clip what we've drawn to the stone
    lc.globalCompositeOperation = 'destination-in'; lc.drawImage(sh, 0, 0, D, D); lc.globalCompositeOperation = 'source-over';
    ctx.drawImage(lay, 0, 0);
    // glitter / druzy sparkles
    if (M.glitter || M.druzy) {
      n = M.druzy ? (det === 2 ? 900 : det ? 260 : 70) : (det === 2 ? 320 : det ? 110 : 36);
      if (M.style === 'goldstone') n *= 2.2;
      if (M.style === 'lapis') n *= 0.5;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var gc = M.style === 'goldstone' || M.style === 'sunstone' ? '255,190,110' : M.style === 'lapis' || M.glitterCol === 'gold' ? '255,215,120' : M.glitterCol === 'silver' ? '235,240,255' : null;
      for (i = 0; i < n; i++) {
        x = R() * D; y = R() * D;
        var a = alphaAt(x, y); if (a < 0.9) continue;
        var facing = R(); facing = Math.pow(facing, M.druzy ? 6 : 4);
        var bright = facing * (0.5 + lumAt(x, y));
        if (bright < 0.05) continue;
        var s = D * (0.002 + R() * 0.004) * (det ? 1 : 1.6);
        var c = gc || (M.druzy ? '255,255,255' : '235,255,235');
        ctx.fillStyle = 'rgba(' + c + ',' + Math.min(1, bright) + ')';
        if (bright > 0.55 && det) sparkle(ctx, x, y, s * 3, Math.min(1, bright), 'rgba(' + c + ',A)');
        else { ctx.beginPath(); ctx.arc(x, y, Math.max(0.5, s), 0, TAU); ctx.fill(); }
      }
      ctx.restore();
    }
    if (M.star) {
      var h = sh._hi, sx = (h[0] + 1) / 2 * D, sy = (h[1] + 1) / 2 * D;
      sx = sx * 0.6 + D * 0.5 * 0.4; sy = sy * 0.6 + D * 0.47 * 0.4;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < 3; i++) {
        var a2 = i * PI / 3 + 0.2, Lr = D * 0.36;
        var g = ctx.createLinearGradient(sx - Math.cos(a2) * Lr, sy - Math.sin(a2) * Lr, sx + Math.cos(a2) * Lr, sy + Math.sin(a2) * Lr);
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.75)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = g; ctx.lineWidth = Math.max(1, D * 0.008); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(sx - Math.cos(a2) * Lr, sy - Math.sin(a2) * Lr); ctx.lineTo(sx + Math.cos(a2) * Lr, sy + Math.sin(a2) * Lr); ctx.stroke();
      }
      var gg = ctx.createRadialGradient(sx, sy, 0, sx, sy, D * 0.07); gg.addColorStop(0, 'rgba(255,255,255,0.7)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(sx, sy, D * 0.07, 0, TAU); ctx.fill();
      ctx.restore();
      // re-clip: erase star outside the stone
    }
  }

  function renderPolishedField(ctx, D, det, M, R) {
    var mat = material(M, 'pol');
    var shapeK = M.pol, o;
    var rot = (R() - 0.5) * 1.2;
    if (shapeK === 'cab') o = { aspect: 0.78, rot: PI / 2 + (R() - 0.5) * 0.2, size: 0.64, height: 0.72, flat: 0.1, irr: 0, tr: M.tr };
    else if (shapeK === 'pearl' || shapeK === 'sphere') o = { aspect: 1, rot: 0, size: 0.6, height: 1, flat: 0, irr: shapeK === 'pearl' ? 0.02 : 0, tr: M.tr };
    else if (shapeK === 'slab' || shapeK === 'slice') o = { aspect: 0.8 + R() * 0.15, rot: rot, size: 0.74, height: 0.18, flat: 0.92, irr: shapeK === 'slice' ? 0.02 : 0.14, tr: M.tr };
    else if (shapeK === 'fossil') o = { aspect: 0.9, rot: rot, size: 0.7, height: 0.4, flat: 0.75, irr: 0.03, tr: 0 };
    else o = { aspect: 0.68 + R() * 0.2, rot: rot, size: 0.66, height: 0.5, flat: 0.5, irr: 0.09 + R() * 0.07, bump: 0.05, tr: M.tr };
    if (M.style === 'wmelon') { o.aspect = 1; o.irr = 0.03; }
    var field = makePebble(R, o);
    var alb = makeAlbedo(M, R, det, 'pol');
    if (M.style === 'spiral' || M.style === 'wmelon') { var a0 = alb; alb = function (u, v, nx, ny, nz, t) { a0(u * (1 / 1.0), v, nx, ny, nz, t); }; }
    var sh = drawShaded(ctx, D, det, field, alb, mat, M);
    if (M.style === 'wmelon' || shapeK === 'slab' || shapeK === 'slice') edgeBevel(ctx, D, sh);
    overlays(ctx, D, det, M, R, sh, 'pol');
    crispHighlight(ctx, D, sh, M, mat, field);
  }
  function edgeBevel(ctx, D, sh) {
    // a thin bright polished bevel along the top-left rim of flat slabs
    var c = mkCanvas(D), x = c.getContext('2d');
    x.drawImage(sh, 0, 0, D, D); x.globalCompositeOperation = 'destination-out'; x.drawImage(sh, D * 0.006, D * 0.008, D, D);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = 'rgba(255,255,255,0.55)'; x.fillRect(0, 0, D, D);
    ctx.drawImage(c, 0, 0);
  }

  // Geode half: rind, chalcedony layers, inward-pointing crystal lining, dark cavity.
  function renderGeode(ctx, D, det, M, R, mode) {
    var p = M.pal, rind = lum(p[0]) < 0.35 && sat(p[0]) < 0.3 ? p[0] : hexLin('#7a7068');
    var crystal = p.slice(1).sort(function (a, b) { return sat(b) - sat(a); })[0];
    if (sat(crystal) < 0.15) crystal = lmix(p[1], WHITE, 0.3);
    if (/amethyst/.test(M.key)) crystal = p[0];
    var band = lmix(lmix(p[1], WHITE, 0.6), hexLin('#a8b4c8'), 0.4);
    var field = makePebble(R, { aspect: 0.86 + R() * 0.1, rot: R() * PI, size: 0.74, height: 0.25, flat: 0.95, irr: 0.12, tr: 0 });
    var ws = M.seed, scale = det ? 13 : 9, ox = R() * 40;
    var cav = 0.38 + R() * 0.12;
    var mat = { kd: 0.9, ks: 1, soft: 0.03, F0: 0.05, metal: 0, tr: 0, sss: 0, pearl: 0, rimDark: 0 };
    var g = function (x, y) {
      field(x, y); if (FA <= 0) return;
      var d = Math.sqrt(x * x + y * y), th = Math.atan2(y, x), r = field.radiusAt(th), q = d / r;
      FU = q; FV = th;
      if (q > 0.84) { FID = 0; FNX *= 2.5; FNY *= 2.5; var l = Math.sqrt(FNX * FNX + FNY * FNY + FNZ * FNZ); FNX /= l; FNY /= l; FNZ /= l; FAO = 1; return; }
      if (q > 0.72) { FID = 1; FNX = 0; FNY = 0; FNZ = 1; FAO = 1; return; }
      FID = 2;
      var sc = scale * (1 + (0.72 - q) * 0.9);
      var wx = x + 0.03 * noise(x * 6 + ox, y * 6);
      worley(wx * sc, y * sc, ws);
      var an = Math.atan2(WY, WX), sec = Math.round(an / (PI / 3)) * (PI / 3) + (WID & 7) * 0.08;
      var tip = sstep(0.0, 0.55, W1);
      var tl = 0.85 * tip + 0.2;
      // crystals lean toward the cavity centre
      var nx = Math.cos(sec) * tl - x / d * 0.25, ny = Math.sin(sec) * tl - y / d * 0.25;
      var l2 = Math.sqrt(nx * nx + ny * ny + 1); FNX = nx / l2; FNY = ny / l2; FNZ = 1 / l2;
      var depth = sstep(cav, 0.0, q);
      FAO = (1 - depth * 0.75) * (0.7 + 0.3 * (1 - sstep(0.25, 0.7, W1 / W2)));
      FT = 1 - depth;
    };
    g.setPPU = field.setPPU;
    var bl = bandLUT(R, [band, lmix(band, rind, 0.4), lmix(band, WHITE, 0.5), lmix(band, crystal, 0.3)], 40, 160, { blur: 2 });
    var alb = function (u, v, nx, ny, nz) {
      if (FID === 0) {
        var m = fbm(Math.cos(v) * 3 + ox, Math.sin(v) * 3 + u * 2, 3); setmix(rind, lmul(rind, 0.6), sstep(-0.5, 0.6, m)); SPK = mode === 'pol' ? 0.8 : 0.1;
        var gr = noise(Math.cos(v) * 30, Math.sin(v) * 30); AR *= 0.9 + gr * 0.15; AG *= 0.9 + gr * 0.15; AB *= 0.9 + gr * 0.15;
        return;
      }
      if (FID === 1) { lutAt(bl, (u - 0.72) / 0.12 * 0.3 + 0.02 * noise(Math.cos(v) * 4, Math.sin(v) * 4)); SPK = 0.7; return; }
      setmix(lmix(crystal, WHITE, 0.35), crystal, sstep(0.75, 0.25, u));
      if (/amethyst|purple/.test(M.key) || sat(crystal) > 0.3) toward(lmul(crystal, 0.75), sstep(0.5, 0.2, u) * 0.6);
      SPK = 1.3;
    };
    if (det === 0) mat.soft = 0.05;
    var sh = drawShaded(ctx, D, det, g, alb, mat, M);
    // sparkles on crystal tips
    var n = det === 2 ? 220 : det ? 70 : 18;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < n; i++) {
      var a = R() * TAU, rr = (0.1 + R() * 0.6) * D * 0.37, x = D / 2 + Math.cos(a) * rr, y = D / 2 + Math.sin(a) * rr;
      var b = Math.pow(R(), 3);
      if (det) sparkle(ctx, x, y, D * (0.006 + b * 0.012), 0.35 + b * 0.6); else { ctx.fillStyle = 'rgba(255,255,255,' + (0.3 + b * 0.6) + ')'; ctx.fillRect(x, y, 1, 1); }
    }
    ctx.restore();
  }

  // ---- faceted gems (vector) ---------------------------------------------------------------
  function renderGem(ctx, D, det, M, R) {
    var body = M.pal[0], light = lmix(body, WHITE, 0.45), dark = lmul(body, 0.25);
    var colorless = M.colorless;
    if (colorless) { body = hexLin('#e8eef4'); light = WHITE; dark = hexLin('#3a4048'); }
    else { body = satBoost(body, 1.15); dark = lmul(satBoost(body, 1.3), 0.22); light = lmix(satBoost(body, 1.2), WHITE, 0.35); }
    var cx = D / 2, cy = D * 0.47, rad = D * 0.36, cut = M.cut;
    var sxk = cut === 'oval' ? 0.78 : cut === 'step' ? 0.74 : 1;
    var lw = Math.max(0.5, D * 0.0025);
    // shadow + caustic
    groundShadow(ctx, D, cx + D * 0.03, cy + rad * 1.02, rad * 0.95 * (cut === 'round' ? 1 : 0.85), rad * 0.2, 0.3);
    ctx.save();
    var cg = ctx.createRadialGradient(cx + D * 0.08, cy + rad * 1.05, 0, cx + D * 0.08, cy + rad * 1.05, rad * 0.7);
    cg.addColorStop(0, linCss(lmix(body, WHITE, colorless ? 0.5 : 0.15), colorless ? 0.35 : 0.5)); cg.addColorStop(1, linCss(body, 0));
    ctx.fillStyle = cg; ctx.beginPath(); ctx.ellipse(cx + D * 0.08, cy + rad * 1.05, rad * 0.7, rad * 0.22, 0, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(sxk * rad, rad);
    var ulw = lw / rad;
    function poly(pts) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); }
    function shadeFacet(tilt, az, base) {
      // reflection of the studio + internal return light
      var nx = Math.sin(tilt) * Math.cos(az), ny = Math.sin(tilt) * Math.sin(az), nz = Math.cos(tilt);
      var rx = 2 * nz * nx, ry = 2 * nz * ny, rz = 2 * nz * nz - 1;
      var e = env(rx, ry, rz, 0.04);
      return e;
    }
    var fireCols = ['#ff3040', '#ffa020', '#ffee40', '#40ff70', '#30c8ff', '#6a50ff'];
    var outline;
    if (cut === 'step') {
      // emerald cut: octagon rings
      var w = 1, h = 1, ccut = 0.22;
      var ring = function (s) { var a = w * s, b = h * s, c = ccut * s; return [[-a + c, -b], [a - c, -b], [a, -b + c], [a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c]]; };
      outline = ring(1);
      // girdle thickness
      ctx.save(); ctx.translate(0, 0.045); poly(outline); ctx.fillStyle = linCss(lmul(dark, 0.7), 1); ctx.fill(); ctx.restore();
      poly(outline); ctx.fillStyle = linCss(dark, 1); ctx.fill();
      // pavilion steps seen through the table: hall of mirrors
      var steps = det ? 7 : 4;
      // pavilion steps reflected through the table: each side of each step is a trapezoid
      // whose brightness depends on which way it faces (the "hall of mirrors" look)
      var mid = lmul(body, colorless ? 0.8 : 0.75);
      poly(ring(0.64)); ctx.fillStyle = linCss(mid, 1); ctx.fill();
      for (var s = 0; s < steps; s++) {
        var k0 = 0.64 * (1 - s / steps), k1 = 0.64 * (1 - (s + 1) / steps), A0 = ring(k0), B0 = ring(Math.max(0.001, k1));
        for (var q8 = 0; q8 < 8; q8++) {
          var q9 = (q8 + 1) % 8, faz = Math.atan2((A0[q8][1] + A0[q9][1]) / 2, (A0[q8][0] + A0[q9][0]) / 2);
          // reflections invert: the lower-right steps catch the key light
          var lit = 0.5 + 0.42 * Math.cos(faz - 0.9) * (s % 2 ? 0.55 : 1) + (R() - 0.5) * 0.15;
          poly([A0[q8], A0[q9], B0[q9], B0[q8]]);
          ctx.fillStyle = linCss(lmix(dark, light, clamp(lit, 0, 1)), 0.92); ctx.fill();
        }
      }
      // crown steps
      var rings = [1, 0.86, 0.74, 0.62];
      for (var ri = 0; ri < 3; ri++) {
        var A = ring(rings[ri]), B = ring(rings[ri + 1]);
        for (var i = 0; i < 8; i++) {
          var j = (i + 1) % 8, az = Math.atan2((A[i][1] + A[j][1]) / 2, (A[i][0] + A[j][0]) / 2);
          var e = shadeFacet(0.45 - ri * 0.1, az, body);
          var t2 = clamp(0.35 + 0.3 * Math.cos(az + 2.2) + e * 0.12, 0, 1);
          poly([A[i], A[j], B[j], B[i]]);
          var col = lmix(lmul(body, 0.55), light, t2);
          ctx.fillStyle = linCss(col, 0.85); ctx.fill();
          if (e > 1.5) { ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.6, (e - 1.5) * 0.25) + ')'; ctx.fill(); }
        }
      }
      // table reflection
      var T = ring(0.62); poly(T); ctx.fillStyle = linCss(WHITE, 0.06); ctx.fill();
      ctx.save(); poly(T); ctx.clip(); ctx.beginPath(); ctx.moveTo(-0.7, -0.5); ctx.lineTo(-0.1, -0.7); ctx.lineTo(-0.4, 0.2); ctx.lineTo(-0.75, 0.1); ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill(); ctx.restore();
      // facet edges
      ctx.lineWidth = ulw; ctx.strokeStyle = linCss(lmix(light, WHITE, 0.5), 0.55);
      for (ri = 0; ri < 4; ri++) { poly(ring(rings[ri])); ctx.stroke(); }
      var o1 = ring(1), o4 = ring(0.62); ctx.beginPath(); for (i = 0; i < 8; i++) { ctx.moveTo(o1[i][0], o1[i][1]); ctx.lineTo(o4[i][0], o4[i][1]); } ctx.stroke();
    } else {
      // round / oval brilliant
      var G = [], Tb = [], St = [], Gm = [], n = 8;
      for (i = 0; i < 16; i++) { var a = i / 16 * TAU - PI / 2; G.push([Math.cos(a), Math.sin(a)]); }
      for (i = 0; i < 8; i++) { a = i / 8 * TAU - PI / 2; Tb.push([Math.cos(a) * 0.56, Math.sin(a) * 0.56]); a += TAU / 16; St.push([Math.cos(a) * 0.79, Math.sin(a) * 0.79]); }
      outline = []; for (i = 0; i < 64; i++) { a = i / 64 * TAU; outline.push([Math.cos(a), Math.sin(a)]); }
      ctx.save(); ctx.translate(0, 0.05); poly(outline); ctx.fillStyle = linCss(lmul(dark, 0.6), 1); ctx.fill(); ctx.restore();
      poly(outline); ctx.fillStyle = linCss(dark, 1); ctx.fill();
      // pavilion mains & halves seen through the crown: arrows of light and dark
      for (i = 0; i < 16; i++) {
        var a0 = i / 16 * TAU - PI / 2 + TAU / 32, a1 = a0 + TAU / 16;
        poly([[0, 0], [Math.cos(a0) * 0.98, Math.sin(a0) * 0.98], [Math.cos(a1) * 0.98, Math.sin(a1) * 0.98]]);
        var lit = (i % 2 === 0) ? 0.85 + R() * 0.15 : 0.15 + R() * 0.25;
        if ((i + 3) % 8 === 0) lit *= 0.5;
        var g2 = ctx.createLinearGradient(0, 0, Math.cos(a0 + TAU / 32), Math.sin(a0 + TAU / 32));
        g2.addColorStop(0, linCss(lmix(dark, light, lit * 0.6), 1)); g2.addColorStop(0.55, linCss(lmix(dark, light, lit), 1)); g2.addColorStop(1, linCss(lmix(dark, body, lit * 0.8), 1));
        ctx.fillStyle = g2; ctx.fill();
      }
      // dark head-reflection ring in the table (very characteristic)
      var hg = ctx.createRadialGradient(0, 0, 0.05, 0, 0, 0.5);
      hg.addColorStop(0, linCss(dark, 0.0)); hg.addColorStop(0.6, linCss(dark, colorless ? 0.25 : 0.15)); hg.addColorStop(1, linCss(dark, 0));
      ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, 0, 0.5, 0, TAU); ctx.fill();
      // crown facets: stars, bezels (kites), upper girdles
      var facets = [];
      for (i = 0; i < 8; i++) {
        var j = (i + 1) % 8;
        facets.push({ p: [Tb[i], Tb[j], St[i]], tilt: 0.25, az: Math.atan2(St[i][1], St[i][0]) });
        facets.push({ p: [Tb[i], St[(i + 7) % 8], G[i * 2], St[i]], tilt: 0.6, az: Math.atan2(G[i * 2][1], G[i * 2][0]) });
        facets.push({ p: [St[i], G[i * 2], G[i * 2 + 1]], tilt: 0.73, az: Math.atan2(G[i * 2][1] + G[i * 2 + 1][1], G[i * 2][0] + G[i * 2 + 1][0]) - 0.1 });
        facets.push({ p: [St[i], G[i * 2 + 1], G[(i * 2 + 2) % 16]], tilt: 0.73, az: Math.atan2(G[i * 2 + 1][1] + G[(i * 2 + 2) % 16][1], G[i * 2 + 1][0] + G[(i * 2 + 2) % 16][0]) + 0.1 });
      }
      facets.forEach(function (f, fi) {
        var e = shadeFacet(f.tilt, f.az, body);
        poly(f.p);
        var t3 = clamp(e * 0.22 + R() * 0.35, 0, 1);
        ctx.fillStyle = linCss(lmix(lmul(body, colorless ? 0.7 : 0.55), light, t3), 0.38);
        ctx.fill();
        if (e > 1.4) { ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.7, (e - 1.4) * 0.3) + ')'; ctx.fill(); }
        if (M.fire > 0.3 && f.tilt > 0.7 && R() < 0.25 * M.fire) { ctx.fillStyle = fireCols[Math.floor(R() * 6)]; ctx.globalAlpha = 0.18 + R() * 0.22; ctx.fill(); ctx.globalAlpha = 1; }
      });
      // table
      poly(Tb); ctx.fillStyle = linCss(lmix(body, WHITE, 0.3), 0.12); ctx.fill();
      ctx.save(); poly(Tb); ctx.clip();
      var tg = ctx.createLinearGradient(-0.5, -0.5, 0.3, 0.3); tg.addColorStop(0, 'rgba(255,255,255,0.28)'); tg.addColorStop(0.45, 'rgba(255,255,255,0.05)'); tg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = tg; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
      // edges
      ctx.lineWidth = ulw; ctx.strokeStyle = linCss(lmix(light, WHITE, 0.6), colorless ? 0.7 : 0.5); ctx.lineJoin = 'round';
      facets.forEach(function (f) { poly(f.p); ctx.stroke(); });
      poly(Tb); ctx.stroke();
    }
    // girdle rim
    poly(outline); ctx.lineWidth = ulw * 1.6; ctx.strokeStyle = linCss(lmix(dark, WHITE, 0.25), 0.8); ctx.stroke();
    ctx.restore();
    // fire flecks and glints in device space
    var nF = Math.round((det === 2 ? 14 : det ? 7 : 3) * (0.3 + M.fire));
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var q = 0; q < nF; q++) {
      var aa = R() * TAU, rr2 = Math.sqrt(R()) * rad * 0.88, x = cx + Math.cos(aa) * rr2 * sxk, y = cy + Math.sin(aa) * rr2;
      var fc = hexLin(fireCols[Math.floor(R() * 6)]);
      if (M.fire > 0.3) { ctx.fillStyle = linCss(fc, 0.55); ctx.beginPath(); ctx.arc(x, y, Math.max(0.7, D * 0.006 * R()), 0, TAU); ctx.fill(); }
    }
    var glints = det === 2 ? 4 : det ? 2 : 1;
    for (q = 0; q < glints; q++) { var ga = -2.2 + R() * 1.2, gr = rad * (0.3 + R() * 0.6); sparkle(ctx, cx + Math.cos(ga) * gr * sxk, cy + Math.sin(ga) * gr, D * (0.02 + R() * 0.02) * (det ? 1 : 1.5), 0.85); }
    ctx.restore();
  }

  // ---- 3D crystal meshes (vector) ---------------------------------------------------------
  // rings: [[y, r], ...] (r = 0 -> apex); sides; per-vertex radius modulation; sx/sz scale.
  function meshRings(sides, rings, o) {
    o = o || {};
    var V = [], F = [], idx = [], a0 = o.a0 || 0, jit = o.jit || 0, R = o.R;
    var rj = []; for (var k = 0; k < sides; k++) rj.push(1 + (R ? (R() - 0.5) * jit : 0));
    for (var i = 0; i < rings.length; i++) {
      var y = rings[i][0], r = rings[i][1], row = [];
      if (r === 0) { V.push([o.apx || 0, y, o.apz || 0]); row = [V.length - 1]; }
      else for (k = 0; k < sides; k++) {
        var a = a0 + k / sides * TAU, rr = r * rj[k] * (o.mod ? o.mod(a) : 1);
        V.push([Math.cos(a) * rr * (o.sx || 1), y, Math.sin(a) * rr * (o.sz || 1)]); row.push(V.length - 1);
      }
      idx.push(row);
    }
    for (i = 0; i < rings.length - 1; i++) {
      var A = idx[i], B = idx[i + 1], kind = (rings[i][1] === rings[i + 1][1]) ? 's' : 't';
      for (k = 0; k < sides; k++) {
        var k1 = (k + 1) % sides;
        if (A.length === 1) F.push({ i: [A[0], B[k1], B[k]], k: kind });
        else if (B.length === 1) F.push({ i: [A[k], A[k1], B[0]], k: kind });
        else F.push({ i: [A[k], A[k1], B[k1], B[k]], k: kind });
      }
    }
    if (idx[0].length > 1) F.push({ i: idx[0].slice().reverse(), k: 'c0' });
    var last = idx[idx.length - 1]; if (last.length > 1) F.push({ i: last.slice(), k: 'c1' });
    return orient({ v: V, f: F });
  }
  function orient(m) {
    var c = [0, 0, 0]; m.v.forEach(function (p) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; });
    c = [c[0] / m.v.length, c[1] / m.v.length, c[2] / m.v.length];
    m.f.forEach(function (f) {
      var a = m.v[f.i[0]], b = m.v[f.i[1]], d = m.v[f.i[2]];
      var u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
      var n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      var fc = [0, 0, 0]; f.i.forEach(function (ii) { fc[0] += m.v[ii][0]; fc[1] += m.v[ii][1]; fc[2] += m.v[ii][2]; });
      fc = [fc[0] / f.i.length - c[0], fc[1] / f.i.length - c[1], fc[2] / f.i.length - c[2]];
      if (n[0] * fc[0] + n[1] * fc[1] + n[2] * fc[2] < 0) f.i.reverse();
    });
    return m;
  }
  function meshBox(w, h, d) {
    var V = [], s = [-1, 1];
    for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) for (var k = 0; k < 2; k++) V.push([s[i] * w, s[j] * h, s[k] * d]);
    var F = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]].map(function (q, i) { return { i: q, k: 'b' + (i >> 1) }; });
    return orient({ v: V, f: F });
  }
  function meshOcta(s) {
    var V = [[s, 0, 0], [-s, 0, 0], [0, s, 0], [0, -s, 0], [0, 0, s], [0, 0, -s]], F = [];
    [[0, 2, 4], [0, 4, 3], [0, 3, 5], [0, 5, 2], [1, 4, 2], [1, 3, 4], [1, 5, 3], [1, 2, 5]].forEach(function (q) { F.push({ i: q, k: 'o' }); });
    return orient({ v: V, f: F });
  }
  function meshDodeca(s) {
    var V = [], F = [], ax = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], i, j;
    var axv = {}, cv = {};
    for (i = 0; i < 3; i++) for (var sg = -1; sg <= 1; sg += 2) { var p = [0, 0, 0]; p[i] = 2 * sg * s; V.push(p); axv[i + ':' + sg] = V.length - 1; }
    for (var a = -1; a <= 1; a += 2) for (var b = -1; b <= 1; b += 2) for (var c = -1; c <= 1; c += 2) { V.push([a * s, b * s, c * s]); cv[a + ',' + b + ',' + c] = V.length - 1; }
    for (i = 0; i < 3; i++) for (j = i + 1; j < 3; j++) for (var si = -1; si <= 1; si += 2) for (var sj = -1; sj <= 1; sj += 2) {
      var kk = 3 - i - j, c1 = [0, 0, 0], c2 = [0, 0, 0];
      c1[i] = si; c1[j] = sj; c1[kk] = 1; c2[i] = si; c2[j] = sj; c2[kk] = -1;
      F.push({ i: [axv[i + ':' + si], cv[c1.join(',')], axv[j + ':' + sj], cv[c2.join(',')]], k: 'd' });
    }
    return orient({ v: V, f: F });
  }
  function meshRhomb(s, ang) {
    var a = [1, 0, 0], b = [Math.cos(ang), Math.sin(ang), 0], cz = Math.cos(ang), cy = (Math.cos(ang) - Math.cos(ang) * Math.cos(ang)) / Math.sin(ang);
    var c = [cz, cy, Math.sqrt(Math.max(0.01, 1 - cz * cz - cy * cy))];
    var V = [];
    for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) for (var k = 0; k < 2; k++) V.push([(a[0] * i + b[0] * j + c[0] * k - 0.5 * (a[0] + b[0] + c[0])) * s, (a[1] * i + b[1] * j + c[1] * k - 0.5 * (a[1] + b[1] + c[1])) * s, (a[2] * i + b[2] * j + c[2] * k - 0.5 * (a[2] + b[2] + c[2])) * s]);
    var F = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]].map(function (q) { return { i: q, k: 'r' }; });
    return orient({ v: V, f: F });
  }
  function rotMat(ax, ay, az) {
    var cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay), cz = Math.cos(az), sz = Math.sin(az);
    // M = Rz * Rx * Ry
    var Ry = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]], Rx = [[1, 0, 0], [0, cx, -sx], [0, sx, cx]], Rz = [[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]];
    function mm(A, B) { var C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) C[i][j] = A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j]; return C; }
    return mm(Rz, mm(Rx, Ry));
  }
  function xf(Mx, p) { return [Mx[0][0] * p[0] + Mx[0][1] * p[1] + Mx[0][2] * p[2], Mx[1][0] * p[0] + Mx[1][1] * p[1] + Mx[1][2] * p[2], Mx[2][0] * p[0] + Mx[2][1] * p[1] + Mx[2][2] * p[2]]; }

  // place a mesh: rotation, scale, position (object space, y up) -> screen-space verts (y down), z toward viewer
  function place(mesh, rot, s, pos) {
    var Mx = rotMat(rot[0], rot[1], rot[2]);
    var P = mesh.v.map(function (v) { var q = xf(Mx, v); return [pos[0] + q[0] * s, -(pos[1] + q[1] * s), pos[2] + q[2] * s]; });
    return { P: P, f: mesh.f, axis: (function () { var a = xf(Mx, [0, 1, 0]); return [a[0], -a[1], a[2]]; })(), pos: pos, s: s };
  }
  function faceNormal(P, f) {
    var a = P[f.i[0]], b = P[f.i[1]], c = P[f.i[2]];
    var u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    // screen space is left-handed after the y flip; flip the cross product accordingly
    var n = [-(u[1] * w[2] - u[2] * w[1]), -(u[2] * w[0] - u[0] * w[2]), -(u[0] * w[1] - u[1] * w[0])];
    return norm3(n);
  }

  // Draw placed crystals. `objs` = [{pl, mat, opt}], coordinates in object space (-1..1) -> device via T.
  function drawCrystal(ctx, D, det, ob, M, R, T) {
    var pl = ob.pl, mat = ob.mat, o = ob.opt || {}, P = pl.P.map(function (p) { return [T.x + p[0] * T.s, T.y + p[1] * T.s, p[2]]; });
    var body = o.color || M.pal[0], tr = mat.tr, lw = Math.max(0.5, D * 0.0022);
    var faces = pl.f.map(function (f) { var n = faceNormal(P, f); return { f: f, n: n }; });
    function path(f) { ctx.beginPath(); ctx.moveTo(P[f.i[0]][0], P[f.i[0]][1]); for (var i = 1; i < f.i.length; i++) ctx.lineTo(P[f.i[i]][0], P[f.i[i]][1]); ctx.closePath(); }
    function faceCol(n, f) {
      var ndl = n[0] * LX + n[1] * LY + n[2] * LZ, dif = Math.max(0, (ndl + 0.2) / 1.2);
      var rx = 2 * n[2] * n[0], ry = 2 * n[2] * n[1], rz = 2 * n[2] * n[2] - 1;
      var e = env(rx, ry, rz, mat.soft), f1 = 1 - Math.abs(n[2]), f5 = f1 * f1 * f1 * f1 * f1, F = mat.F0 + (1 - mat.F0) * f5;
      var b = o.faceTint ? o.faceTint(f, n) : body;
      var c;
      if (mat.metal) { var k = 0.06 + dif * dif * 1.5 + e * 0.8; c = lmul(b, k); }
      else {
        var kb = dif * 1.05 * mat.kd * (1 - tr * 0.35) + 0.1 + tr * 0.22;
        c = lmul(b, kb);
        var sp = e * F * mat.ks; c = [c[0] + sp, c[1] + sp, c[2] + sp];
      }
      return { c: c, e: e };
    }
    // back faces first for see-through crystals
    if (tr > 0.25) {
      faces.forEach(function (fc) {
        if (fc.n[2] >= 0) return;
        path(fc.f);
        var b = o.faceTint ? o.faceTint(fc.f, fc.n) : body;
        ctx.fillStyle = linCss(lmix(lmul(satBoost(b, 1.2), 0.75), WHITE, 0.08), 0.55 + 0.3 * (1 - tr)); ctx.fill();
        ctx.lineWidth = lw * 0.8; ctx.strokeStyle = linCss(lmix(b, WHITE, 0.6), 0.25); ctx.stroke();
      });
      if (o.inner) o.inner(ctx, P);
    }
    var lx2 = -0.63, ly2 = -0.78;
    faces.forEach(function (fc) {
      if (fc.n[2] < 0) return;
      var f = fc.f, sc = faceCol(fc.n, f), c = sc.c;
      // gradient across the face: lit edge -> far edge (translucent bodies glow at the far side)
      var mn = 1e9, mx = -1e9, pmn = null, pmx = null;
      f.i.forEach(function (ii) { var d = P[ii][0] * lx2 + P[ii][1] * ly2; if (d < mn) { mn = d; pmn = P[ii]; } if (d > mx) { mx = d; pmx = P[ii]; } });
      path(f);
      var g = ctx.createLinearGradient(pmx[0], pmx[1], pmn[0], pmn[1]);
      var a = 1 - tr * 0.42;
      var b = o.faceTint ? o.faceTint(f, fc.n) : body;
      var far = tr > 0.25 ? lmix(c, lmul(satBoost(b, 1.25), 0.6 + tr * 0.5), 0.45 * tr) : lmul(c, mat.metal ? 0.6 : 0.82);
      g.addColorStop(0, linCss(far, a)); g.addColorStop(0.55, linCss(c, a)); g.addColorStop(1, linCss(lmix(c, WHITE, mat.metal ? 0.3 : 0.12), a));
      ctx.fillStyle = g; ctx.fill();
      // striations
      if (o.stria && det && f.i.length === 4 && (o.striaKinds ? o.striaKinds.indexOf(f.k) >= 0 : f.k === 's')) {
        var A = P[f.i[0]], B = P[f.i[1]], C = P[f.i[2]], Dd = P[f.i[3]];
        var along = o.stria === 'along' || (o.stria === 'cube' && (f.k.charCodeAt(1) & 1));
        var ns = det === 2 ? 14 : 5;
        ctx.save(); path(f); ctx.clip();
        for (var s = 0; s < ns; s++) {
          var t = R(), p1, p2;
          if (along) { p1 = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]; p2 = [Dd[0] + (C[0] - Dd[0]) * t, Dd[1] + (C[1] - Dd[1]) * t]; }
          else { p1 = [A[0] + (Dd[0] - A[0]) * t, A[1] + (Dd[1] - A[1]) * t]; p2 = [B[0] + (C[0] - B[0]) * t, B[1] + (C[1] - B[1]) * t]; }
          ctx.strokeStyle = R() < 0.5 ? 'rgba(255,255,255,' + (0.08 + R() * 0.14) + ')' : 'rgba(0,0,0,' + (0.05 + R() * 0.1) + ')';
          ctx.lineWidth = lw * (0.5 + R());
          ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke();
        }
        ctx.restore();
      }
      if (sc.e > 1.6 && !mat.metal) { path(f); ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.45, (sc.e - 1.6) * 0.18 * mat.ks) + ')'; ctx.fill(); }
      // edges catch light
      ctx.lineWidth = lw; ctx.lineJoin = 'round';
      ctx.strokeStyle = mat.metal ? linCss(lmix(c, WHITE, 0.4), 0.5) : linCss(lmix(c, WHITE, 0.55), 0.35 + tr * 0.25);
      path(f); ctx.stroke();
    });
    if (o.post) o.post(ctx, P, faces, path);
  }

  // Generic rough matrix base (shaded) used under clusters and crystals in matrix.
  function drawMatrix(ctx, D, det, M, R, opts) {
    var mm = { pal: opts.pal, dark: lmul(opts.pal[0], 0.5), light: opts.pal[1], style: opts.style || 'cloud', key: 'matrix', vz: [], seed: M.seed ^ 99, t: 'rck', tr: 0 };
    var field0 = makePebble(R, { aspect: opts.aspect || 0.5, rot: (R() - 0.5) * 0.15, size: opts.size || 0.55, height: opts.height || 0.35, flat: 0.3, irr: 0.22, bump: opts.druzy ? 0.3 : 0.9, bumpF: 7, tr: 0 });
    var dz = opts.druzy ? (det ? 60 : 34) : 0, ds = M.seed;
    var field = function (x, y) {
      field0(x, y); if (FA <= 0 || !dz) return;
      worley(x * dz, y * dz, ds);
      var an = Math.atan2(WY, WX), q = Math.round(an / (PI / 3)) * (PI / 3) + (WID & 15) * 0.05, s = 0.9 * sstep(0.0, 0.25, W1);
      var gx = -FNX / FNZ - Math.cos(q) * s, gy = -FNY / FNZ - Math.sin(q) * s, l = 1 / Math.sqrt(gx * gx + gy * gy + 1);
      FNX = -gx * l; FNY = -gy * l; FNZ = l; FAO = 0.75 + 0.25 * (1 - sstep(0.2, 0.6, W1));
    };
    field.setPPU = field0.setPPU;
    var alb = makeAlbedo(mm, R, det, 'raw');
    var mat = { kd: 1, ks: opts.druzy ? 0.9 : 0.15, soft: opts.druzy ? 0.04 : 0.3, F0: 0.05, metal: 0, tr: 0, sss: 0, pearl: 0, rimDark: 0 };
    var W = internalRes(D, det);
    var wf = function (x, y) { field(x - opts.cx, y - opts.cy); }; wf.setPPU = field.setPPU;
    var sh = shade(W, wf, alb, mat, det);
    return sh;
  }

  function renderCrystals(ctx, D, det, M, R) {
    var mat = material(M, 'raw'), p = M.pal, kind = M.raw, objs = [], i;
    if (mat.tr > 0.6 && M.quartzy) mat.tr = 0.7;
    var base = null, baseOpts = null;
    var quartzBody = p[0];
    var stria = M.quartzy ? 'across' : /tourmaline|kyanite|stibnite|rubellite|indicolite|verdelite|elbaite|schorl/.test(M.key) ? 'along' : null;
    var amethyst = /amethyst|super-seven|auralite/.test(M.key);
    var tintTip = function (f, n) { return body; };
    var body = p[0];
    if (M.colorless || (lum(p[0]) > 0.6 && sat(p[0]) < 0.15)) body = lmix(p[0], hexLin('#93a2b4'), 0.4);
    function crystalOpts(extra) {
      var o = { stria: stria, color: body };
      if (M.quartzy) {
        o.post = function (ctx2, P, faces, path) {
          // milky base fading up toward a clear tip (or darker amethyst tips)
          if (det === 0) return;
          var a = P[0], top = P[P.length - 1];
          ctx2.save();
          ctx2.beginPath(); faces.forEach(function (fc) { if (fc.n[2] >= 0) { var f = fc.f; ctx2.moveTo(P[f.i[0]][0], P[f.i[0]][1]); for (var k = 1; k < f.i.length; k++) ctx2.lineTo(P[f.i[k]][0], P[f.i[k]][1]); ctx2.closePath(); } }); ctx2.clip();
          var g = ctx2.createLinearGradient(a[0], a[1], top[0], top[1]);
          if (amethyst) { g.addColorStop(0, linCss(lmix(p[1], WHITE, 0.5), 0.45)); g.addColorStop(0.5, linCss(p[1], 0)); g.addColorStop(0.85, linCss(lmul(satBoost(p[0], 1.3), 0.7), 0.35)); g.addColorStop(1, linCss(lmul(satBoost(p[0], 1.3), 0.6), 0.5)); }
          else { g.addColorStop(0, 'rgba(250,250,250,0.55)'); g.addColorStop(0.45, 'rgba(250,250,250,0.0)'); g.addColorStop(1, 'rgba(255,255,255,0)'); }
          ctx2.fillStyle = g; ctx2.fillRect(0, 0, D, D);
          ctx2.restore();
        };
        o.inner = function (ctx2, P) {
          if (det < 2 || R() < 0.4) return;
          // an internal fracture veil with a hint of rainbow
          var c = P[Math.floor(R() * P.length)], q = P[Math.floor(R() * P.length)];
          var mx2 = (c[0] + q[0]) / 2, my2 = (c[1] + q[1]) / 2, rr = D * 0.03;
          var g = ctx2.createRadialGradient(mx2, my2, 0, mx2, my2, rr);
          g.addColorStop(0, 'rgba(255,255,255,0.35)'); g.addColorStop(0.5, 'rgba(255,200,240,0.15)'); g.addColorStop(1, 'rgba(160,220,255,0)');
          ctx2.fillStyle = g; ctx2.beginPath(); ctx2.ellipse(mx2, my2, rr * 1.6, rr * 0.6, R() * PI, 0, TAU); ctx2.fill();
        };
      }
      for (var k in extra) o[k] = extra[k];
      return o;
    }
    var nC;
    if (kind === 'cluster' || kind === 'point' || kind === 'dt') {
      if (kind === 'cluster') {
        nC = det === 2 ? 9 + Math.floor(R() * 4) : det ? 7 : 5;
        var items = [];
        for (i = 0; i < nC; i++) {
          var x = (i / (nC - 1) - 0.5) * 0.85 + (R() - 0.5) * 0.12, lean = x * 0.9 + (R() - 0.5) * 0.35;
          var central = 1 - Math.abs(x) * 1.6;
          var len = 0.28 + central * 0.45 + R() * 0.2, r = 0.06 + R() * 0.05 + central * 0.03;
          items.push({ x: x, y: -0.2 + Math.abs(x) * 0.15, lean: -lean, tilt: (R() - 0.5) * 0.9, len: len, r: r, spin: R() * PI });
        }
        items.sort(function (a, b) { return a.tilt - b.tilt; });
        items.forEach(function (it) {
          // quartz family: six-sided points; other minerals: flat or low terminations by system
          var mesh = M.quartzy ? meshRings(6, [[-0.1, it.r], [it.len, it.r * 1.02], [it.len + it.r * 1.15, 0]], { R: R, jit: 0.25, apx: (R() - 0.5) * it.r * 0.4, apz: (R() - 0.5) * it.r * 0.4 })
            : M.cs === 'tet' ? meshRings(4, [[-0.1, it.r], [it.len, it.r], [it.len + it.r * 0.9, 0]], { a0: PI / 4 })
            : (M.cs === 'mon' || M.cs === 'tri' || M.cs === 'ort') ? meshRings(4, [[-0.1, it.r], [it.len, it.r], [it.len + it.r * 0.5, it.r * 0.3]], { a0: PI / 4, sx: 1.3, sz: 0.7 })
            : meshRings(6, [[-0.1, it.r], [it.len, it.r], [it.len + it.r * 0.08, it.r * 0.85]], { R: R, jit: 0.1 });
          objs.push({ pl: place(mesh, [it.tilt, it.spin, it.lean], 1, [it.x, it.y, it.tilt * 0.3]), mat: mat, opt: crystalOpts() });
        });
        baseOpts = { pal: [lmix(lmix(p[0], WHITE, 0.5), hexLin('#8a8278'), 0.45), lmix(p[0], WHITE, 0.7), lmul(p[0], 0.5)], cx: 0, cy: 0.3, size: 0.62, aspect: 0.42, druzy: true, height: 0.3 };
        if (amethyst) baseOpts.pal = [lmix(p[0], hexLin('#6a6060'), 0.35), lmix(p[0], WHITE, 0.3), lmul(p[0], 0.4)];
      } else {
        var r0 = 0.2, len0 = 0.9;
        var dt = kind === 'dt';
        var mesh2 = dt ? meshRings(6, [[-r0 * 1.1, 0], [0, r0], [len0 * 0.75, r0], [len0 * 0.75 + r0 * 1.1, 0]], { R: R, jit: 0.15 })
          : meshRings(6, [[0, r0 * 1.05], [len0, r0], [len0 + r0 * 1.2, 0]], { R: R, jit: 0.3, apx: 0.03, apz: -0.02 });
        objs.push({ pl: place(mesh2, [0.35, 0.4 + R(), dt ? 1.1 : -0.35], 1, [0, dt ? -0.3 : -0.45, 0]), mat: mat, opt: crystalOpts({ stria: dt ? null : stria }) });
      }
    } else if (kind === 'prism' || kind === 'trig' || kind === 'barrel' || kind === 'tetra' || kind === 'ortho') {
      var cr = kind === 'barrel' ? 0.2 : 0.16, cl = kind === 'barrel' ? 0.5 : 0.75;
      var main = kind === 'trig' ? meshRings(9, [[0, cr], [cl, cr], [cl + cr * 0.45, cr * 0.4], [cl + cr * 0.55, 0]], { mod: function (a) { return 1 + 0.16 * Math.cos(3 * a); }, a0: 0.2 })
        : kind === 'barrel' ? meshRings(6, [[-cl * 0.1, cr * 0.55], [cl * 0.15, cr], [cl * 0.75, cr * 0.95], [cl, cr * 0.5], [cl * 1.02, 0]], { R: R, jit: 0.1 })
        : kind === 'tetra' ? meshRings(4, [[0, cr], [cl, cr], [cl + cr * 1.1, 0]], { a0: PI / 4 })
        : kind === 'ortho' ? meshRings(4, [[0, cr], [cl, cr], [cl + cr * 0.6, cr * 0.3]], { a0: PI / 4, sx: 1.25, sz: 0.8 })
        : meshRings(6, [[0, cr], [cl, cr], [cl + cr * 0.12, cr * 0.82]], { R: R, jit: 0.08 });
      if (kind === 'barrel' && /ruby|sapphire/.test(M.key)) { mat.tr = Math.min(mat.tr, 0.4); }
      var inMatrix = kind !== 'ortho' && kind !== 'tetra';
      if (inMatrix) {
        var mp = /emerald|beryl|aquamarine|morganite|ruby|sapphire|tourmaline|rubellite/.test(M.key) ? [hexLin('#9a948a'), hexLin('#d8d2c6'), hexLin('#4a463e')] : [hexLin('#a8a096'), hexLin('#e6e0d4'), hexLin('#5a544c')];
        if (/ruby/.test(M.key)) mp = [hexLin('#5aa878'), hexLin('#a8d0b0'), hexLin('#2a5a3a')];
        baseOpts = { pal: mp, cx: 0, cy: 0.32, size: 0.6, aspect: 0.45, druzy: false, height: 0.3 };
        objs.push({ pl: place(main, [0.25, R() * PI, -0.25], 1, [0.02, -0.12, 0]), mat: mat, opt: crystalOpts({ stria: kind === 'trig' ? 'along' : kind === 'barrel' ? 'across' : null }) });
        if (det && kind !== 'barrel') {
          var small = kind === 'trig' ? meshRings(9, [[0, cr * 0.5], [cl * 0.55, cr * 0.5], [cl * 0.55 + cr * 0.3, 0]], { mod: function (a) { return 1 + 0.16 * Math.cos(3 * a); } }) : meshRings(6, [[0, cr * 0.5], [cl * 0.5, cr * 0.5], [cl * 0.5 + 0.01, cr * 0.42]], {});
          objs.unshift({ pl: place(small, [-0.3, 1, 0.6], 1, [-0.3, -0.15, -0.2]), mat: mat, opt: crystalOpts({ stria: kind === 'trig' ? 'along' : null }) });
        }
      } else {
        objs.push({ pl: place(main, [0.4, 0.5 + R(), -0.5], 1.1, [0, -0.38, 0]), mat: mat, opt: crystalOpts({ stria: 'along' }) });
      }
      if (kind === 'trig' && /watermelon/.test(M.key)) {
        objs[objs.length - 1].opt.faceTint = function (f, n) { return f.k === 'c1' ? p[0] : lmix(p[1], p[0], 0.15); };
      }
    } else if (kind === 'cube') {
      var metalCube = !!mat.metal, fluo = /fluorite/.test(M.key), hal = /halite/.test(M.key);
      var cubes = det ? [[0, 0, 0, 0.3], [0.32, -0.12, -0.15, 0.2], [-0.3, 0.12, -0.2, 0.17], [0.12, 0.28, 0.2, 0.12]] : [[0, 0, 0, 0.32], [0.3, -0.12, -0.15, 0.2], [-0.28, 0.12, -0.2, 0.17]];
      var rotC = [0.62, 0.72, 0.02];
      cubes.sort(function (a, b) { return a[2] - b[2]; });
      cubes.forEach(function (c, ci) {
        var mesh = meshBox(c[3], c[3], c[3]);
        var jr = [rotC[0] + (R() - 0.5) * 0.15, rotC[1] + (R() - 0.5) * (metalCube ? 0.15 : 0.6), rotC[2] + (R() - 0.5) * 0.15];
        var o2 = { stria: metalCube ? 'cube' : null, striaKinds: ['b0', 'b1', 'b2'], color: body };
        if (fluo || hal) {
          o2.inner = function (ctx2, P) {
            // colour-zoned inner cube (fluorite)
            var cxx = 0, cyy = 0; P.forEach(function (q) { cxx += q[0]; cyy += q[1]; }); cxx /= P.length; cyy /= P.length;
            ctx2.save(); ctx2.strokeStyle = linCss(lmix(p[1], WHITE, 0.2), 0.45); ctx2.lineWidth = D * 0.004;
            ctx2.beginPath(); for (var k = 0; k < P.length; k++) { var q = P[k]; var x2 = cxx + (q[0] - cxx) * 0.6, y2 = cyy + (q[1] - cyy) * 0.6; if (k === 0) ctx2.moveTo(x2, y2); else ctx2.lineTo(x2, y2); } ctx2.stroke(); ctx2.restore();
          };
          o2.faceTint = function (f, n) { return lmix(p[0], p[1], 0.25 * (1 - n[2])); };
        }
        if (metalCube) o2.faceTint = function (f, n) { return lmix(p[0], p[1], clamp(-n[1], 0, 1) * 0.4); };
        objs.push({ pl: place(mesh, jr, 1, [c[0], -c[1], c[2]]), mat: mat, opt: o2 });
      });
      if (metalCube) baseOpts = null;
      else baseOpts = { pal: [hexLin('#8a8278'), hexLin('#c8c0b4'), hexLin('#4a443e')], cx: 0, cy: 0.38, size: 0.55, aspect: 0.4, height: 0.25 };
    } else if (kind === 'octa' || kind === 'dodeca' || kind === 'rhomb') {
      var mesh3 = kind === 'octa' ? meshOcta(0.42) : kind === 'dodeca' ? meshDodeca(0.19) : meshRhomb(0.5, 1.33);
      var rr3 = kind === 'octa' ? [0.5 + R() * 0.2, 0.6 + R() * 0.3, 0.12] : kind === 'dodeca' ? [0.4, 0.5 + R() * 0.3, 0.1] : [0.5, 0.4 + R() * 0.3, 0.4];
      if (kind === 'octa' && /diamond/.test(M.key)) { mat.ks = 0.7; mat.soft = 0.1; }
      objs.push({ pl: place(mesh3, rr3, 1, [0, 0, 0]), mat: mat, opt: { color: body, stria: null } });
      if (kind === 'dodeca' && det) {
        objs.unshift({ pl: place(meshDodeca(0.09), [0.2, 1.1, 0.3], 1, [0.36, -0.22, -0.3]), mat: mat, opt: { color: lmul(body, 0.9) } });
        baseOpts = { pal: [hexLin('#7a7a80'), hexLin('#c4c4c8'), hexLin('#3a3a40')], cx: 0, cy: 0.38, size: 0.55, aspect: 0.38, height: 0.22 };
      }
    } else if (kind === 'blades' || kind === 'plates' || kind === 'rosette' || kind === 'needles' || kind === 'fibers' || kind === 'hopper') {
      if (kind === 'hopper') return renderHopper(ctx, D, det, M, R);
      var nb = kind === 'needles' ? (det === 2 ? 34 : det ? 18 : 10) : kind === 'fibers' ? 1 : kind === 'rosette' ? (det ? 9 : 6) : (det ? 6 : 4);
      var list = [];
      for (i = 0; i < nb; i++) {
        var m4, rot4, pos4;
        if (kind === 'blades') { var bl = 0.75 + R() * 0.35; m4 = meshRings(4, [[0, 0.1], [bl, 0.1], [bl + 0.05, 0.06]], { a0: PI / 4, sx: 1.1, sz: 0.18 }); rot4 = [(R() - 0.5) * 0.6, R() * 0.4, -0.9 + i / nb * 0.8 + (R() - 0.5) * 0.2]; pos4 = [-0.35 + R() * 0.2, -0.35 + R() * 0.1, (R() - 0.5) * 0.3]; }
        else if (kind === 'plates') { var pr = 0.22 + R() * 0.14; m4 = meshRings(6, [[0, pr], [0.05 + R() * 0.04, pr]], { R: R, jit: 0.15 }); rot4 = [0.9 + (R() - 0.5) * 0.5, R() * PI, (R() - 0.5) * 0.6]; pos4 = [(R() - 0.5) * 0.4, -0.25 + i * 0.12, (R() - 0.5) * 0.3]; }
        else if (kind === 'rosette') { var rp = 0.26 + R() * 0.08; m4 = meshRings(12, [[0, rp], [0.03, rp]], { mod: function (a) { return 1 - 0.25 * Math.abs(Math.sin(a)); } }); rot4 = [PI / 2 * (0.3 + R() * 0.7), R() * PI, i / nb * PI]; pos4 = [(R() - 0.5) * 0.2, (R() - 0.5) * 0.2, (R() - 0.5) * 0.2]; }
        else if (kind === 'needles') { var nl = 0.5 + R() * 0.45; m4 = meshRings(4, [[0, 0.018], [nl, 0.016], [nl + 0.03, 0]], { a0: PI / 4 }); rot4 = [(R() - 0.5) * 1.2, R(), (R() - 0.5) * 2.4]; pos4 = [0, -0.3, (R() - 0.5) * 0.05]; }
        else { m4 = meshRings(4, [[0, 0.17], [1.2, 0.17]], { a0: PI / 4, sx: 1.3, sz: 0.75 }); rot4 = [0.5, 0.35, -1.0]; pos4 = [-0.45, -0.2, 0]; }
        list.push({ m: m4, r: rot4, p: pos4 });
      }
      list.sort(function (a, b) { return a.p[2] - b.p[2]; });
      list.forEach(function (it) {
        var o5 = { color: body, stria: kind === 'plates' || kind === 'rosette' ? null : 'along', striaKinds: ['s'] };
        if (kind === 'fibers') o5.post = function (ctx2, P, faces, path) {
          // silky fibres and a chatoyant band
          faces.forEach(function (fc) {
            if (fc.n[2] < 0 || fc.f.i.length !== 4 || fc.f.k !== 's') return;
            ctx2.save(); path(fc.f); ctx2.clip();
            var A = P[fc.f.i[0]], B = P[fc.f.i[1]], C = P[fc.f.i[2]], Dd = P[fc.f.i[3]];
            var nf = det === 2 ? 60 : 20;
            for (var k = 0; k < nf; k++) { var t = k / nf + R() * 0.01; ctx2.strokeStyle = R() < 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(120,110,100,0.1)'; ctx2.lineWidth = Math.max(0.5, D * 0.0015); ctx2.beginPath(); ctx2.moveTo(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t); ctx2.lineTo(Dd[0] + (C[0] - Dd[0]) * t, Dd[1] + (C[1] - Dd[1]) * t); ctx2.stroke(); }
            var mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2, mx2 = (Dd[0] + C[0]) / 2, my2 = (Dd[1] + C[1]) / 2;
            var g = ctx2.createLinearGradient(A[0], A[1], B[0], B[1]); g.addColorStop(0.3, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.45)'); g.addColorStop(0.7, 'rgba(255,255,255,0)');
            ctx2.fillStyle = g; ctx2.fillRect(0, 0, D, D);
            ctx2.restore();
          });
        };
        objs.push({ pl: place(it.m, it.r, 1, it.p), mat: mat, opt: o5 });
      });
      if (kind === 'needles' || kind === 'blades') baseOpts = { pal: [hexLin('#8a8278'), hexLin('#c0b8ac'), hexLin('#4a443e')], cx: 0, cy: 0.36, size: 0.5, aspect: 0.4, height: 0.25 };
    }
    // fit to canvas
    var mnx = 1e9, mny = 1e9, mxx = -1e9, mxy = -1e9;
    objs.forEach(function (ob) { ob.pl.P.forEach(function (q) { if (q[0] < mnx) mnx = q[0]; if (q[0] > mxx) mxx = q[0]; if (q[1] < mny) mny = q[1]; if (q[1] > mxy) mxy = q[1]; }); });
    var baseImg = null;
    if (baseOpts) {
      baseImg = drawMatrix(null, D, det, M, R, baseOpts);
      // true extent of the matrix from its alpha
      var bw = baseImg.width, bd = baseImg.getContext('2d').getImageData(0, 0, bw, bw).data, b0x = bw, b1x = -1, b0y = bw, b1y = -1;
      for (var yy = 0; yy < bw; yy += 2) for (var xx = 0; xx < bw; xx += 2) if (bd[(yy * bw + xx) * 4 + 3] > 40) { if (xx < b0x) b0x = xx; if (xx > b1x) b1x = xx; if (yy < b0y) b0y = yy; if (yy > b1y) b1y = yy; }
      if (b1x > 0) { mnx = Math.min(mnx, b0x / bw * 2 - 1); mxx = Math.max(mxx, b1x / bw * 2 - 1); mny = Math.min(mny, b0y / bw * 2 - 1); mxy = Math.max(mxy, b1y / bw * 2 - 1); }
    }
    var span = Math.max(mxx - mnx, mxy - mny), sc = D * 0.84 / span;
    var T = { s: sc, x: D / 2 - (mnx + mxx) / 2 * sc, y: D * 0.5 - (mny + mxy) / 2 * sc };
    // shadow
    var botY = T.y + mxy * sc;
    groundShadow(ctx, D, D / 2 + D * 0.02, Math.min(D * 0.95, botY - D * 0.02), (mxx - mnx) * sc * 0.5, D * 0.06, 0.32);
    var lay = mkCanvas(D), lc = lay.getContext('2d');
    var bx = 0, by = 0, bs = 0;
    if (baseImg) {
      // the matrix image covers object space -1..1 -> map through T
      bs = 2 * sc; bx = T.x - sc; by = T.y - sc;
      lc.imageSmoothingEnabled = true;
      lc.drawImage(baseImg, bx, by, bs, bs);
    }
    objs.forEach(function (ob) { drawCrystal(lc, D, det, ob, M, R, T); });
    if (baseImg && (kind === 'cluster' || kind === 'prism' || kind === 'trig' || kind === 'barrel' || kind === 'needles' || kind === 'blades')) {
      // front lip of the matrix hides crystal roots
      lc.save();
      lc.beginPath();
      var lipY = T.y + (baseOpts.cy - baseOpts.size * baseOpts.aspect * 0.15) * sc;
      lc.moveTo(0, D); lc.lineTo(0, lipY);
      for (i = 0; i <= 12; i++) lc.lineTo(i / 12 * D, lipY + (R() - 0.3) * D * 0.03 + Math.abs(i / 12 - 0.5) * D * 0.04);
      lc.lineTo(D, D); lc.closePath(); lc.clip();
      lc.drawImage(baseImg, bx, by, bs, bs);
      lc.restore();
    }
    castShadow(ctx, lay, 0, 0, D, D, D, 0.8, null);
    ctx.drawImage(lay, 0, 0);
    // sparkle on crystal edges / tips
    var ns = det === 2 ? 6 : det ? 3 : 1;
    if (!mat.metal || true) for (i = 0; i < ns; i++) {
      var ob = objs[Math.floor(R() * objs.length)]; if (!ob) break;
      var q = ob.pl.P[Math.floor(R() * ob.pl.P.length)];
      var sx = T.x + q[0] * sc, sy = T.y + q[1] * sc;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; sparkle(ctx, sx, sy, D * (0.012 + R() * 0.015), 0.5 + R() * 0.4); ctx.restore();
    }
  }

  // Bismuth hopper crystal: nested stepped square frames with iridescent oxide.
  function renderHopper(ctx, D, det, M, R) {
    var lay = mkCanvas(D), c = lay.getContext('2d');
    var Mx = rotMat(0.7, 0.62, 0.05);
    var sc = D * 0.25, cx = D * 0.5, cy = D * 0.58;
    function pr(p) { var q = xf(Mx, p); return [cx + q[0] * sc, cy - q[1] * sc, q[2]]; }
    var hop = [[-1.15, -0.25, -0.9, 0.42], [0, 0, 0, 1], [0.75, -0.3, 1.1, 0.38]];
    var steps = det ? 6 : 4;
    var quads = [];
    hop.forEach(function (hp, hi) {
    var ox = hp[0], oy = hp[1], oz = hp[2], hs = hp[3];
    for (var s = 0; s < steps; s++) {
      var o = 1 - s / steps * 0.9, in_ = o - 0.85 / steps, y = 0.35 - s * 0.11;
      var yb = y - (s === 0 ? 0.55 : 0.16);
      // top rim (frame between o and in_) + outer wall
      var ring = function (r, yy) { r *= hs; yy = yy * hs + oy; return [[ox - r, yy, oz - r], [ox + r, yy, oz - r], [ox + r, yy, oz + r], [ox - r, yy, oz + r]]; };
      var A = ring(o, y), B = ring(in_, y), Cw = ring(o, yb);
      for (var k = 0; k < 4; k++) {
        var k1 = (k + 1) % 4;
        quads.push({ p: [A[k], A[k1], B[k1], B[k]], top: 1, s: s, k: k });
        quads.push({ p: [A[k], A[k1], Cw[k1], Cw[k]], top: 0, s: s + hi * 2, k: k });
      }
    }
    });
    quads.forEach(function (q) {
      var P = q.p.map(pr);
      var z = (P[0][2] + P[1][2] + P[2][2] + P[3][2]) / 4; q.z = z; q.P = P;
      var a = q.p[0], b = q.p[1], d = q.p[3];
      var u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
      var n = xf(Mx, norm3([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]));
      q.n = n;
    });
    quads.sort(function (a, b) { return a.z - b.z; });
    var lw = Math.max(0.5, D * 0.002);
    quads.forEach(function (q) {
      var n = q.n; if (Math.abs(n[2]) < 0.02) return;
      var h = (q.s * 0.17 + q.k * 0.11 + (q.top ? 0.05 : 0.4) + R() * 0.08);
      sampleRamp(PEACOCK, h, true, TMP3);
      var sn = [n[0], -n[1], n[2]]; if (sn[2] < 0) sn = [-sn[0], -sn[1], -sn[2]];
      var e = env(2 * sn[2] * sn[0], 2 * sn[2] * sn[1], 2 * sn[2] * sn[2] - 1, 0.05);
      var col = lmul(TMP3, 0.35 + e * 0.55);
      c.beginPath(); c.moveTo(q.P[0][0], q.P[0][1]); for (var i = 1; i < 4; i++) c.lineTo(q.P[i][0], q.P[i][1]); c.closePath();
      var g = c.createLinearGradient(q.P[0][0], q.P[0][1], q.P[2][0], q.P[2][1]);
      sampleRamp(PEACOCK, h + 0.15, true, TMP3b);
      g.addColorStop(0, linCss(col, 1)); g.addColorStop(1, linCss(lmul(TMP3b, 0.35 + e * 0.5), 1));
      c.fillStyle = g; c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = lw; c.stroke();
    });
    castShadow(ctx, lay, 0, 0, D, D, D, 0.9, null);
    ctx.drawImage(lay, 0, 0);
  }

  // ---- raw shaded renderers ---------------------------------------------------------------
  function renderRawField(ctx, D, det, M, R) {
    var mat = material(M, 'raw'), kind = M.raw, field, alb, o;
    var key = M.key;
    if (kind === 'bot') {
      field = makeBot(R, { size: 0.78, count: det ? 26 : 18, smooth: 0.02 });
      if (M.style === 'eyes') { mat.ks = 0.5; mat.soft = 0.1; }
    } else if (kind === 'nugget') {
      field = makePebble(R, { aspect: 0.75 + R() * 0.15, rot: R() * PI, size: 0.62, height: 0.55, flat: 0.35, irr: 0.28, bump: M.metal ? 0.7 : 0.45, bumpF: 4.5, tr: M.tr });
    } else if (kind === 'amber') {
      field = makePebble(R, { aspect: 0.7 + R() * 0.2, rot: R() * PI, size: 0.66, height: 0.55, flat: 0.4, irr: 0.25, bump: 0.35, bumpF: 3, tr: M.tr });
      mat.ks = 0.45; mat.soft = 0.12; mat.tr = 0.7; mat.sss = 1.4;
    } else if (kind === 'pearl') {
      field = makePebble(R, { aspect: 0.95, rot: 0, size: 0.58, height: 1, flat: 0, irr: 0.03, tr: 0 });
    } else if (kind === 'glass') {
      field = makeChunk(R, { size: 0.64, aspect: 0.8, planes: 8, tops: 3, height: 0.55, smooth: 0.012, ripple: 0.45 });
      mat.ks = Math.max(mat.ks, 1); mat.soft = 0.015;
    } else if (kind === 'druzy') {
      field = makeChunk(R, { size: 0.72, aspect: 0.75, planes: 9, tops: 3, height: 0.45, smooth: 0.05, druzy: det ? 70 : 40, dseed: M.seed });
      mat.ks = 1; mat.soft = 0.03;
    } else if (kind === 'fossil' || kind === 'shell' || kind === 'slab' || kind === 'log') {
      field = makePebble(R, { aspect: kind === 'log' ? 0.6 : 0.88, rot: R() * PI, size: 0.7, height: kind === 'slab' ? 0.2 : 0.42, flat: 0.8, irr: kind === 'log' ? 0.1 : 0.05, bump: 0.15, bumpF: 6, tr: 0 });
      mat.ks = Math.min(mat.ks, 0.5); mat.soft = 0.1;
    } else {
      var dull = M.lus === 'dul' || M.t === 'rck';
      var glassy = !dull && (M.lus === 'vit' || M.lus === 'ada') && M.tr > 0.3;
      field = makeChunk(R, { size: 0.58, aspect: 0.72 + R() * 0.2, planes: 9 + Math.floor(R() * 3), tops: 3, height: 0.5, smooth: dull ? 0.04 : 0.02, ripple: glassy ? 0.22 : (M.lus === 'vit' ? 0.1 : 0), grain: dull ? 0.35 : M.lus === 'wax' ? 0.12 : 0.05 });
      if (dull) { mat.ks = 0.12; mat.soft = 0.3; }
    }
    alb = makeAlbedo(M, R, det, 'raw');
    var sh = drawShaded(ctx, D, det, field, alb, mat, M);
    if (M.glitter || M.druzy || M.needles) overlays(ctx, D, det, M, R, sh, 'raw');
    if (mat.ks >= 0.9 && !M.metal) crispHighlight(ctx, D, sh, M, mat, field);
  }

  // ---- dispatch -----------------------------------------------------------------------------
  var VECTOR_RAW = { cluster: 1, point: 1, dt: 1, prism: 1, trig: 1, barrel: 1, tetra: 1, ortho: 1, cube: 1, octa: 1, dodeca: 1, rhomb: 1, blades: 1, plates: 1, rosette: 1, needles: 1, fibers: 1, hopper: 1 };
  function draw(entry, mode, D, css) {
    var cv = mkCanvas(D), ctx = cv.getContext('2d');
    var M = analyze(entry), det = detailFor(css);
    var R = rng(M.seed ^ (mode === 'raw' ? 0x9e3779b9 : 0x51ed27));
    try {
      if (mode === 'raw') {
        if (M.raw === 'geode') renderGeode(ctx, D, det, M, R, 'raw');
        else if (VECTOR_RAW[M.raw]) renderCrystals(ctx, D, det, M, R);
        else renderRawField(ctx, D, det, M, R);
      } else {
        if (M.pol === 'fac') renderGem(ctx, D, det, M, R);
        else if (M.pol === 'geode') renderGeode(ctx, D, det, M, R, 'pol');
        else if (M.pol === 'hopper') renderHopper(ctx, D, det, M, R);
        else renderPolishedField(ctx, D, det, M, R);
      }
    } catch (err) {
      if (root.console) console.warn('crystal art failed for', entry && entry.id, err);
    }
    return cv;
  }

  // ---- public API --------------------------------------------------------------------------
  var cache = {}, order = [], MAX = 600;
  function getMaster(entry, mode, css, dpr) {
    mode = mode === 'raw' ? 'raw' : 'pol';
    css = Math.max(8, Math.round(css || 56));
    dpr = clamp(Math.round((dpr || root.devicePixelRatio || 1) * 4) / 4, 1, 3);
    var key = (entry && entry.id) + '|' + mode + '|' + css + '|' + dpr;
    var c = cache[key];
    if (!c) {
      c = draw(entry || {}, mode, Math.round(css * dpr), css);
      cache[key] = c; order.push(key);
      if (order.length > MAX) delete cache[order.shift()];
    }
    return c;
  }
  function render(entry, mode, sizePx, dpr) {
    var m = getMaster(entry, mode, sizePx, dpr), css = Math.max(8, Math.round(sizePx || 56));
    var c = mkCanvas(m.width, m.height);
    c.style.width = css + 'px'; c.style.height = css + 'px';
    c.setAttribute('aria-hidden', 'true');
    c.getContext('2d').drawImage(m, 0, 0);
    return c;
  }
  function renderTo(canvas, entry, mode) {
    var dpr = root.devicePixelRatio || 1;
    var css = canvas.clientWidth || parseFloat(canvas.style.width) || Math.round(canvas.width / dpr) || 56;
    var m = getMaster(entry, mode, css, dpr);
    if (canvas.width !== m.width) canvas.width = m.width;
    if (canvas.height !== m.height) canvas.height = m.height;
    var x = canvas.getContext('2d'); x.clearRect(0, 0, canvas.width, canvas.height); x.drawImage(m, 0, 0);
    return canvas;
  }
  function clearCache() { cache = {}; order = []; }

  var API = { render: render, renderTo: renderTo, clearCache: clearCache, _analyze: analyze };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (typeof window !== 'undefined') window.__cadeCrystalArt = API;
})(typeof window !== 'undefined' ? window : this);
