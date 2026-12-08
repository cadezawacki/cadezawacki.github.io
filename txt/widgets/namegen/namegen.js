/* Name Generator for Cade.txt — names for people, places, taverns, ships, bands,
 * companies, pets, guilds, spells and artifacts, project code names and handles,
 * in many styles. Favorites live in collections synced across the account's
 * devices, and a collection goes into the note as a list or a table.
 *
 * Engines (all seeded, so a seed reproduces a batch exactly):
 *   - syllable grammars: weighted onsets / nuclei / codas and endings per style;
 *   - character Markov chains (order 2–3 with back-off) over original seed sets —
 *     every seed name below was invented for this widget (no lists from games or books);
 *   - word-bank templates for compounds ("The Gilded Ferret", "Ashford-on-Wend").
 * Filters: a phonotactic pronounceability check (onset / coda clusters, vowel runs,
 * doubled letters), no repeats in a batch, a blocklist of offensive words (stored
 * ROT13 so the source stays clean), and an avoid-list of famous fictional names,
 * real band names and trademarks.
 *
 * Real-world names load lazily from namegen-data.txt (built by namegen-build.js) the
 * first time the People generator runs:
 *   - given names: US Social Security Administration national baby-name data,
 *     1880–2017 (via the CC0 "babynames" package) — public domain (US government work);
 *   - surnames: US Census Bureau, 2010 Census surname file — public domain.
 * Offline without the file, a short built-in list of common names stands in.
 *
 * Storage: favorites in Cade.syncedBlob('namegen') — the core is whole-blob
 * last-write-wins, so this module merges: union by id, the newer edit wins, and a
 * deletion leaves a tombstone. Blob shape (v1):
 *   { v: 1, cols: [ { id, n, o, u } ], favs: [ { id, t, g, h, n, c, a, u } ], gone: { <id>: secs } }
 * (t text, g type label, h pronunciation hint, n notes, c collection id, a added, u edited).
 * Recent batches (history) and preferences stay on the device (Cade.store).
 *
 * The Engine and Favorites model below are DOM-free and unit-tested by namegen.test.js.
 */
(function () {
  'use strict';

  // =========================================================================
  // Engine — no DOM, no Cade.
  // =========================================================================
  var Engine = (function () {
    var hasOwn = Object.prototype.hasOwnProperty;
    function own(o, k) { return hasOwn.call(o, k); }
    function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
    function L(s) { return s.split(/\s+/).filter(Boolean).map(function (w) { return w.replace(/_/g, ' '); }); }
    function set(s) { var o = {}; L(s).forEach(function (w) { o[w] = 1; }); return o; }
    function merged(a, b) { var o = {}, k; for (k in a) o[k] = 1; for (k in b || {}) o[k] = 1; return o; }

    // ---- seeded random (xmur3 → sfc32) -----------------------------------------
    function xmur3(str) {
      var h = 1779033703 ^ str.length;
      for (var i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
      return function () {
        h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
        return (h ^= h >>> 16) >>> 0;
      };
    }
    function Rng(seed) {
      var s = xmur3(String(seed)), a = s(), b = s(), c = s(), d = s();
      function next() {
        a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
        var t = (a + b) | 0;
        a = b ^ (b >>> 9); b = (c + (c << 3)) | 0; c = (c << 21) | (c >>> 11); d = (d + 1) | 0; t = (t + d) | 0; c = (c + t) | 0;
        return (t >>> 0) / 4294967296;
      }
      for (var i = 0; i < 12; i++) next();
      return {
        next: next,
        int: function (n) { return Math.floor(next() * n); },
        pick: function (arr) { return arr[Math.floor(next() * arr.length)]; },
        chance: function (p) { return next() < p; },
        range: function (lo, hi) { return lo + Math.floor(next() * (hi - lo + 1)); },
      };
    }
    function hash36(s) {
      var h = xmur3(String(s)); return (h() >>> 0).toString(36) + (h() >>> 0).toString(36).slice(0, 3);
    }
    function randomSeed() {
      var c = 'abcdefghjkmnpqrstuvwxyz23456789', s = '';
      for (var i = 0; i < 6; i++) s += c.charAt(Math.floor(Math.random() * c.length));
      return s;
    }
    // "dragon/3" → { base: 'dragon', page: 3 }
    function parseSeed(s) {
      s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, 40);
      var m = /^(.*\S)\s*\/\s*(\d{1,5})$/.exec(s);
      if (m) return { base: m[1], page: Math.max(1, +m[2]) };
      return { base: s, page: 1 };
    }
    function seedStr(base, page) { return page > 1 ? base + '/' + page : base; }

    // ---- weighted tables: 'a:5 e:5 _:2' (underscore = empty) ----------------------
    function T(spec) {
      var v = [], c = [], t = 0;
      spec.split(/\s+/).filter(Boolean).forEach(function (tok) {
        var i = tok.lastIndexOf(':'), w = i > 0 ? +tok.slice(i + 1) : 1, s = i > 0 ? tok.slice(0, i) : tok;
        if (!(w > 0)) return;
        t += w; v.push(s === '_' ? '' : s.replace(/_/g, ' ')); c.push(t);
      });
      return { v: v, c: c, t: t };
    }
    function pickT(rng, tb) {
      var x = rng.next() * tb.t, lo = 0, hi = tb.c.length - 1;
      while (lo < hi) { var mid = (lo + hi) >> 1; if (tb.c[mid] > x) hi = mid; else lo = mid + 1; }
      return tb.v[lo];
    }
    // cumulative table over numeric weights (real-name data)
    function cumTable(items, weights) {
      var c = new Float64Array(items.length), t = 0;
      for (var i = 0; i < items.length; i++) { t += weights[i] > 0 ? weights[i] : 0; c[i] = t; }
      return { v: items, c: c, t: t };
    }

    // ---- letters, vowels, tokens ---------------------------------------------------
    var VOW = 'aeiou';
    function isV(ch) { return VOW.indexOf(ch) >= 0; }
    function letters(s) { return String(s).toLowerCase().replace(/[^a-z]/g, ''); }
    function fold(s) { // accent-fold + lower, keep spaces / apostrophes
      s = String(s);
      if (s.normalize) s = s.normalize('NFD').replace(/[̀-ͯ]/g, '');
      return s.toLowerCase().replace(/[’‘`]/g, "'");
    }
    // 'y' is a consonant at a segment start before a vowel and between vowels, else a vowel.
    function types(seg) {
      var t = [];
      for (var i = 0; i < seg.length; i++) {
        var ch = seg.charAt(i);
        if (isV(ch)) t.push('V');
        else if (ch === 'y') {
          var nx = seg.charAt(i + 1), pv = seg.charAt(i - 1);
          t.push((i === 0 && isV(nx)) || (isV(nx) && isV(pv)) ? 'C' : 'V');
        } else t.push('C');
      }
      return t;
    }

    // ---- phonotactics ---------------------------------------------------------------
    var ONS = set('b c d f g h j k l m n p r s t v w y z ch sh th ph kh zh wh bl br cl cr dr fl fr gl gr pl pr tr thr sc sk sl sm sn sp st sw str spr scr kw tw dw kr kl gw ts');
    var COD = set('b c d f g k l m n p r s t v x z ch ck ct ft ld lf lk lm ln lp ls lt lv mb mp ms nd ng nk ns nt nth nx ph pt rb rc rd rf rg rk rl rm rn rp rs rt rth rv rz sh sk sp ss st th ts ll nn rr tt ff zz kh gh ks lth rst');
    // clusters that start a syllable inside a word (everything else splits after its first letter)
    var ONS_MED = set('th sh ch ph kh zh gh dh wh kw bl br cl cr dr fl fr gl gr pl pr tr thr');
    var DIGR = set('th sh ch ph kh zh gh dh wh ck');
    var DIPH = set('ae ai au ay ee ei ey oo ou oy oa eu');
    var VPAIRS = merged(DIPH, set('ea ia ie io iu ua ue uo eo ao oe ui ya ye yo yu'));
    var DOUBLE_OK = 'blnrstfmdgkpz';

    // Does a word (a name part) sound like it could be said aloud?
    function pronounceable(word, st) {
      st = st || {};
      var w = fold(word).replace(/[’']/g, "'");
      var segs = w.split(/['\- ]+/), any = false;
      for (var s = 0; s < segs.length; s++) {
        var seg = segs[s];
        if (!seg) continue;
        if (!/^[a-z]+$/.test(seg)) return false;
        if (seg.length === 1) { if (isV(seg) || st.single) continue; return false; }
        seg = seg.replace(/qu(?=[aeiouy])/g, 'kw');
        if (/(.)\1\1/.test(seg)) return false;
        var m, dre = /([a-z])\1/g;
        while ((m = dre.exec(seg))) {
          var ch = m[1];
          if (m.index === 0 && !(st.dblStart && st.dblStart.indexOf(ch) >= 0)) return false;
          if (isV(ch) || ch === 'y') continue;      // vowel pairs are checked with the runs
          if (DOUBLE_OK.indexOf(ch) < 0 && !(st.dbl && st.dbl.indexOf(ch) >= 0)) return false;
        }
        var ty = types(seg), i = 0, hasV = false;
        while (i < seg.length) {
          var j = i;
          while (j < seg.length && ty[j] === ty[i]) j++;
          var run = seg.slice(i, j);
          if (ty[i] === 'V') {
            hasV = true;
            if (run.length > 2 && !(st.v3 && run.length === 3)) return false;
            if (run.length === 2 && !VPAIRS[run] && !(st.vp && st.vp[run])) return false;
          } else {
            var ons = st.ons || ONS, cod = st.cod || COD;
            if (run.length > (st.maxC || 4)) return false;
            if (i === 0 && j === seg.length) return false;            // no vowel at all
            if (i === 0) { if (!ons[run]) return false; }
            else if (j === seg.length) { if (!cod[run]) return false; }
            else {
              var ok = false;
              for (var k = 0; k <= run.length && !ok; k++) {
                var a = run.slice(0, k), b = run.slice(k);
                if ((a === '' || cod[a]) && (b === '' || ons[b])) ok = true;
              }
              if (!ok) return false;
            }
          }
          i = j;
        }
        if (!hasV) return false;
        any = true;
      }
      return any;
    }

    // ---- syllables & pronunciation hints -----------------------------------------------
    // One segment (no spaces / apostrophes) → [{ on, nu, co }]
    function syllabify(seg, st) {
      st = st || {};
      var diph = st.diph || DIPH;
      var w = seg.toLowerCase(), ty = types(w), nuc = [], i = 0;
      while (i < w.length) {
        if (ty[i] !== 'V') { i++; continue; }
        var j = i;
        while (j < w.length && ty[j] === 'V') j++;
        var k = i;
        while (k < j) {
          if (k + 1 < j && diph[w.slice(k, k + 2)]) { nuc.push([k, k + 2]); k += 2; }
          else { nuc.push([k, k + 1]); k += 1; }
        }
        i = j;
      }
      if (!nuc.length) return [{ on: w, nu: '', co: '' }];
      // silent final e ("Ashcombe") for English-like words
      if (st.silentE && nuc.length > 1) {
        var last = nuc[nuc.length - 1];
        if (last[1] === w.length && last[1] - last[0] === 1 && w.charAt(last[0]) === 'e' && ty[last[0] - 1] === 'C' && !/[^aeiou]le$/.test(w)) nuc.pop();
      }
      var bounds = [0];
      for (var n = 1; n < nuc.length; n++) {
        var a = nuc[n - 1][1], b = nuc[n][0], cons = w.slice(a, b), cut;
        if (!cons.length) cut = b;
        else if (cons.length === 1) cut = cons === 'x' ? b : a;
        else if (ONS_MED[cons]) cut = a;
        else {
          cut = a + 1;
          for (var q = 1; q < cons.length; q++) {
            if (DIGR[cons.slice(q - 1, q + 1)]) continue;          // never split th, sh, ch…
            var rest = cons.slice(q);
            if (rest.length === 1 || ONS_MED[rest]) { cut = a + q; break; }
          }
        }
        bounds.push(cut);
      }
      bounds.push(w.length);
      var out = [];
      for (var s2 = 0; s2 < nuc.length; s2++) {
        var syl = w.slice(bounds[s2], bounds[s2 + 1]), ns = nuc[s2][0] - bounds[s2], ne = nuc[s2][1] - bounds[s2];
        out.push({ on: syl.slice(0, ns), nu: syl.slice(ns, ne), co: syl.slice(ne) });
      }
      return out;
    }
    function countSyl(word, st) {
      var n = 0;
      fold(word).replace(/[’']/g, "'").split(/['\- ]+/).forEach(function (seg) {
        if (seg && /[aeiouy]/.test(seg)) n += syllabify(seg, st).length;
      });
      return n;
    }
    var NU_OPEN = { a: 'ah', e: 'eh', i: 'ee', o: 'oh', u: 'oo', y: 'ee', ae: 'ay', ai: 'eye', au: 'ow', ay: 'ay', ee: 'ee', ei: 'ay', eu: 'yoo', ey: 'ay', oa: 'oh', oo: 'oo', ou: 'oo', oy: 'oy', aa: 'ah', ii: 'ee', uu: 'oo' };
    var NU_CLOSED = { a: 'a', e: 'e', i: 'i', o: 'o', u: 'u', y: 'i', aa: 'ah', ii: 'ee', uu: 'oo' };
    function rsOn(on, nu, first) {
      var s = on.replace(/qu$/, 'kw').replace(/ph/g, 'f').replace(/wh/g, 'w').replace(/gh/g, 'g').replace(/dh/g, 'th')
        .replace(/q/g, 'k').replace(/^x/, first ? 'z' : 'ks').replace(/x/g, 'ks');
      s = s.replace(/c$/, /^[eiy]/.test(nu) ? 's' : 'k').replace(/c(?!h)/g, 'k');
      return s.replace(/(.)\1/g, '$1');
    }
    function rsCo(co) {
      return co.replace(/ck/g, 'k').replace(/ph/g, 'f').replace(/x/g, 'ks').replace(/q/g, 'k').replace(/c(?!h)/g, 'k')
        .replace(/dh/g, 'th').replace(/gh$/, 'g').replace(/(.)\1/g, '$1');
    }
    function respellSeg(seg, st) {
      st = st || {};
      if (seg.length === 1 && !isV(seg)) return seg + '’';
      var syl = syllabify(seg, st), n = syl.length;
      var stress = st.stress === 'first' ? 0 : st.stress === 'last' ? n - 1 : Math.max(0, n - 2);
      var parts = syl.map(function (s, i) {
        if (!s.nu) return s.on;
        var open = !s.co, nu = (open ? NU_OPEN[s.nu] : (NU_CLOSED[s.nu] || NU_OPEN[s.nu])) || s.nu;
        var co = rsCo(s.co);
        if (nu === 'eye' && (s.on || s.co)) {
          nu = 'y';                                                  // "ty"; closed: "gyle", not "gyl"
          if (/^(?:[bdfgklmnprstvz]|th|sh|ch)$/.test(co)) co += 'e';
        }
        return rsOn(s.on, s.nu, i === 0) + nu + co;
      });
      // geminate across a boundary: thal-lan → thal-an
      for (var i = 1; i < parts.length; i++) {
        var a = parts[i - 1], b = parts[i];
        if (a && b && a.charAt(a.length - 1) === b.charAt(0) && !isV(b.charAt(0)) && b.length > 1 && isV(b.charAt(1))) parts[i] = b.slice(1);
      }
      if (n > 1) parts[stress] = parts[stress].toUpperCase();
      else parts[0] = parts[0].toUpperCase();
      return parts.join('-');
    }
    function respell(word, st) {
      return fold(word).replace(/[’']/g, "'").split(/\s+/).map(function (w) {
        return w.split(/(['\-])/).map(function (x) { return x === "'" ? '’' : x === '-' ? '-' : x ? respellSeg(x, st) : ''; }).join('').replace(/’’/g, '’');
      }).join(' ');
    }

    // ---- blocklist (ROT13 so this file reads clean) -------------------------------------
    function rot13(s) { return s.replace(/[a-z]/g, function (c) { return String.fromCharCode((c.charCodeAt(0) - 97 + 13) % 26 + 97); }); }
    // A: anywhere, in any name · B: a whole word (plural too); an invented word also may not start or end with one
    // C: the start of any word; anywhere in an invented word
    var BLOCK_A = L(rot13('shpx fuvg phag avtt snttbg xvxr xlxr jrgonpx genaal ergneq juber gjng ovgpu fyhg encvfg qvyqb wvmm cravf intvan cbea obbo gvgf pbpxfhpx qvpxurnq nffubyr onfgneq chffl uvgyre zbyrfg vaprfg xxx ornare gbjryurnq enturnq erqfxva fdhnj furznyr fxnax fhvpvqr cuhpx zbgures'));
    var BLOCK_B = L(rot13('fcvp puvax pbba tbbx qlxr snt ubzb wnc cnxv jbc arteb ubaxl phz nany nahf penc qvpx ohgg nff nefr obare ubeal frkl frk ahqr anmv fynir frzra wvunq'));
    var BLOCK_C = L(rot13('cvff cbbc gheq jnax pbpx crqb encr xhag shx shp'));
    var LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's', '!': 'i', '+': 't' };
    function deleet(s) { return String(s).replace(/[013457@$!+]/g, function (c) { return LEET[c]; }); }
    // words: split on non-letters and camelCase humps ("BigRedFox" → big red fox)
    function tokens(s) {
      return deleet(String(s)).replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z]+/).filter(Boolean);
    }
    function blockedWord(tok, invented) {
      var i, b;
      for (i = 0; i < BLOCK_B.length; i++) {
        b = BLOCK_B[i];
        if (tok === b || tok === b + 's' || tok === b + 'es') return true;
        if (invented && tok.length > b.length && (tok.indexOf(b) === 0 || tok.slice(-b.length) === b)) return true;
      }
      for (i = 0; i < BLOCK_C.length; i++) {
        b = BLOCK_C[i];
        if (invented ? tok.indexOf(b) >= 0 : tok.indexOf(b) === 0) return true;
      }
      return false;
    }
    // invented: the extra strictness for made-up words (no word boundaries to lean on)
    // real words that only look rude to a substring match (kept for real-world data, never for invented words)
    var SAFE = set('atwater fuchs fuchsia');
    function deacc(s) { s = String(s); return s.normalize ? s.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : s; }
    function isBlocked(text, invented) {
      var tk = tokens(deacc(text));                                   // humps split before case folds away
      if (!invented) tk = tk.filter(function (t) { return !SAFE[t]; });
      var flat = tk.join('');
      for (var i = 0; i < BLOCK_A.length; i++) if (flat.indexOf(BLOCK_A[i]) >= 0) return true;
      for (var j = 0; j < tk.length; j++) if (blockedWord(tk[j], invented)) return true;
      return false;
    }

    // ---- avoid-list: famous fictional names, real bands, trademarks ------------------------
    var AVOID_TOK = set('kitkat legolas gandalf galadriel elrond arwen aragorn frodo bilbo gimli thorin smaug sauron saruman boromir faramir eowyn feanor luthien beren thranduil celebrimbor gollum smeagol balrog drizzt elminster raistlin tasslehoff geralt yennefer ciri kvothe daenerys tyrion targaryen lannister stark hodor atreides harkonnen muaddib skywalker kenobi vader yoda chewbacca palpatine anakin ahsoka grogu spock picard worf klingon romulan ferengi vulcan zelda hyrule ganondorf sephiroth aerith tifa kerrigan arthas thrall jaina illidan sylvanas azeroth tamriel skyrim morrowind thedas ferelden faerun waterdeep neverwinter krynn eberron greyhawk mordor gondor rohan rivendell lothlorien mirkwood moria erebor hogwarts hermione dumbledore voldemort hagrid westeros winterfell arrakis tatooine coruscant alderaan naboo dagobah kashyyyk gallifrey dalek krypton wakanda narnia aslan excalibur mjolnir stormbringer glamdring orcrist anduril narsil frostmourne ashbringer longclaw oathkeeper arkenstone silmaril palantir horcrux triforce keyblade necronomicon cthulhu zhentarim mordenkainen bigby otiluke tenser leomund drawmij nystul melf');
    var AVOID_PHRASE = L(('prancing_pony green_dragon leaky_cauldron three_broomsticks hogs_head waystone_inn yawning_portal elfsong_tavern bannered_mare sleeping_giant winking_skeever drunken_clam moes_tavern slaughtered_lamb mos_eisley ' +
      'event_horizon red_dwarf millennium_falcon serenity enterprise black_pearl flying_dutchman nostromo rocinante normandy galactica ' +
      'so_much_for_subtlety of_course_i_still_love_you just_read_the_instructions a_shortfall_of_gravitas ' +
      'dark_brotherhood thieves_guild brotherhood_of_steel nights_watch order_of_the_phoenix jedi_order sith first_order rebel_alliance galactic_empire starfleet ' +
      'weyland_yutani tyrell_corporation umbrella_corporation cyberdyne aperture_science black_mesa shinra abstergo arasaka militech initech acme ' +
      'magic_missile avada_kedavra expelliarmus wingardium_leviosa eldritch_blast power_word_kill kamehameha hadouken fus_ro_dah ' +
      'one_ring infinity_gauntlet elder_wand resurrection_stone sorcerers_stone master_sword buster_sword ' +
      'the_beatles rolling_stones the_who the_doors the_killers the_strokes the_national the_smiths arctic_monkeys radiohead coldplay pearl_jam nirvana metallica megadeth slayer iron_maiden black_sabbath judas_priest led_zeppelin deep_purple pink_floyd queen muse oasis blur pulp gorillaz daft_punk massive_attack portishead talking_heads the_clash sex_pistols ramones green_day the_cure joy_division new_order depeche_mode the_police pixies foo_fighters imagine_dragons fleet_foxes vampire_weekend the_shins modest_mouse arcade_fire bon_iver beach_house tame_impala the_black_keys the_white_stripes kings_of_leon interpol grizzly_bear the_xx mumford_and_sons the_lumineers the_decemberists neutral_milk_hotel wilco sonic_youth velvet_underground steely_dan fleetwood_mac eagles abba genesis toto journey kiss heart styx dead_kennedys black_flag bad_religion iron_butterfly the_band ' +
      'focal_fossa jammy_jellyfish noble_numbat bionic_beaver xenial_xerus trusty_tahr precise_pangolin lucid_lynx hardy_heron gutsy_gibbon feisty_fawn edgy_eft dapper_drake breezy_badger hoary_hedgehog warty_warthog karmic_koala maverick_meerkat natty_narwhal oneiric_ocelot quantal_quetzal raring_ringtail saucy_salamander utopic_unicorn vivid_vervet wily_werewolf yakkety_yak zesty_zapus artful_aardvark cosmic_cuttlefish disco_dingo eoan_ermine groovy_gorilla hirsute_hippo impish_indri kinetic_kudu lunar_lobster mantic_minotaur oracular_oriole plucky_puffin'));
    // company / startup names only: real brands (whole name, or the first word for coined ones)
    var TM = set('google alphabet amazon microsoft apple meta facebook instagram whatsapp twitter tiktok snapchat netflix spotify uber lyft airbnb tesla nike adidas adobe oracle intel nvidia amd ibm cisco samsung sony nintendo sega atari xbox playstation shopify stripe paypal venmo coinbase robinhood slack zoom dropbox reddit pinterest tumblr flickr yahoo bing salesforce atlassian trello notion figma canva asana zillow etsy ebay duolingo hulu roku fitbit peloton gatorade starbucks mcdonalds disney pixar marvel lego kodak polaroid xerox toyota honda nissan subaru porsche ferrari lamborghini volvo ikea walmart target costco pepsi cocacola nestle kelloggs mattel hasbro verizon comcast boeing airbus fedex dhl lufthansa visa mastercard amex hermes gucci prada chanel rolex patagonia rei');
    function avoidHit(text, gen) {
      var f = fold(text).replace(/[’']/g, '').replace(/&/g, 'and'), tk = f.split(/[^a-z]+/).filter(Boolean);
      for (var i = 0; i < tk.length; i++) if (AVOID_TOK[tk[i]]) return true;
      var flat = ' ' + tk.join(' ') + ' ', flatNoThe = ' ' + tk.filter(function (t, i) { return !(i === 0 && t === 'the'); }).join(' ') + ' ';
      for (var j = 0; j < AVOID_PHRASE.length; j++) {
        var p = AVOID_PHRASE[j], pp = ' ' + p + ' ';
        if (p.indexOf(' ') < 0) { if (flatNoThe === pp) return true; continue; }   // "Queen" alone, not "Queen of Moths"
        if (flat.indexOf(pp) >= 0 || (' the ' + flatNoThe.slice(1)) === pp || flatNoThe === pp) return true;
      }
      if (gen === 'company' || gen === 'band') {
        var core = tk.filter(function (t) { return !/^(the|inc|co|labs?|llc|ltd|group|studios?|and)$/.test(t); });
        if (core.length && (TM[core.join('')] || TM[core[0]])) return true;
      }
      return false;
    }

    // ---- Markov chains (character level, back-off) ---------------------------------------
    function Markov(words, order) {
      this.K = order;
      var counts = [], k;
      for (k = 0; k <= order; k++) counts.push({});
      var pad = new Array(order + 1).join('^');
      this.seeds = {};
      var self = this;
      words.forEach(function (w0) {
        var w = pad + fold(w0).replace(/[’']/g, "'") + '$';
        self.seeds[w.slice(order, -1)] = 1;
        for (var i = order; i < w.length; i++) {
          for (var kk = 1; kk <= order; kk++) {
            var ctx = w.slice(i - kk, i), tb = counts[kk][ctx] || (counts[kk][ctx] = {});
            tb[w.charAt(i)] = (tb[w.charAt(i)] || 0) + 1;
          }
        }
      });
      this.t = counts.map(function (lvl) {
        var o = {};
        for (var ctx in lvl) {
          var v = [], c = [], t = 0, ks = Object.keys(lvl[ctx]).sort();
          ks.forEach(function (ch) { t += lvl[ctx][ch]; v.push(ch); c.push(t); });
          o[ctx] = { v: v, c: c, t: t };
        }
        return o;
      });
    }
    // prefix: start the word with these letters · jump: chance of backing off to a lower order (variety)
    Markov.prototype.gen = function (rng, prefix, maxLen, jump) {
      var K = this.K, pad = new Array(K + 1).join('^'), s = pad + (prefix || ''), nx = '';
      maxLen = maxLen || 14;
      while (s.length - K < maxLen + 1) {
        nx = null;
        for (var k = K; k >= 1; k--) {
          if (k === K && K > 1 && jump && rng.next() < jump) continue;
          var tb = this.t[k][s.slice(-k)];
          if (tb) { nx = pickT(rng, tb); break; }
        }
        if (nx == null) return null;
        if (nx === '$') return s.slice(K);
        s += nx;
      }
      return null;
    };

    // ---- styles: syllable grammars + seed sets (all invented for this widget) -------------
    function style(o) {
      ['on0', 'on', 'nu', 'co', 'coF'].forEach(function (k) { if (typeof o[k] === 'string') o[k] = T(o[k]); });
      if (o.end) for (var g in o.end) if (typeof o.end[g] === 'string') o.end[g] = T(o.end[g]);
      // endings that read feminine or masculine in this style (in one gender's list, not the other's)
      if (o.end && o.end.f && o.end.m) {
        o.feel = { f: o.end.f.v.filter(function (e) { return o.end.m.v.indexOf(e) < 0; }), m: o.end.m.v.filter(function (e) { return o.end.f.v.indexOf(e) < 0; }) };
      }
      if (typeof o.syl === 'string') o.syl = T(o.syl);
      o.ons = o.onsX ? merged(ONS, set(o.onsX)) : ONS;
      o.cod = o.codX ? merged(COD, set(o.codX)) : COD;
      if (o.vpX) o.vp = set(o.vpX);
      if (o.diphX) o.diph = merged(DIPH, set(o.diphX));
      if (o.seeds) { o.seedList = L(o.seeds); o.mk = new Markov(o.seedList, o.order || 3); }
      return o;
    }
    var ST = {
      elvish: style({
        label: 'Elvish', stress: 'pen', order: 3, jump: 0.18, endP: 0.6, syl: '2:4 3:5 4:1',
        on0: '_:4 l:3 s:3 th:3 n:2 v:3 f:2 m:2 c:2 g:1 r:1 sh:1 y:1 gl:1 fl:1',
        on: 'l:5 r:4 n:4 th:3 s:3 v:3 d:2 m:2 f:1 c:1 g:1 sh:1 dr:1 thr:1 _:1',
        nu: 'a:5 e:5 i:5 ae:2 ai:1 y:1 o:1',
        co: '_:10 n:3 l:3 r:2 s:1 th:1',
        coF: '_:3 n:3 l:3 r:2 s:2 th:2 ss:1',
        end: { f: 'iel:4 ira:3 ara:3 ith:2 essa:2 ia:2 ael:2 ien:2 ys:1 ethe:1 ine:1', m: 'iel:2 ion:3 ael:3 ir:2 as:2 en:2 ith:2 ar:2 aran:2 is:1 or:1', n: 'iel:2 ith:2 ae:1 ar:2 ys:2 en:2 is:1' },
        onsX: 'gl fl thr', codX: 'ss nn',
        seeds: 'Aelith Ithrael Saelira Thaliel Elyndra Lirathiel Naerith Ilvessa Vaelira Seraniel Aerelis Mirethil Talaessa Ylandriel Elisar Nithandel Sylith Faelith Lirien Calathine Veyraniel Aelvaren Nuelis Elarith Saervian Thaloren Imrielle Lithariel Aeloria Fenrael Serethil Ilaethe Miravael Caelith Aeralis Vessariel Thiluen Ylvaren Elaniel Shaerith Lyssandre Ithalen Aesilvar Liraveth Nimeryl Sorathiel Evaris Thessarin',
      }),
      dwarvish: style({
        label: 'Dwarvish', stress: 'first', order: 3, jump: 0.15, endP: 0.55, syl: '1:1 2:6 3:2',
        on0: 'b:3 d:3 g:3 k:2 t:2 th:2 br:2 dr:2 gr:3 kr:1 thr:2 h:2 m:1 n:1 r:1 v:1 gl:1 _:1',
        on: 'r:3 d:3 g:3 k:2 b:1 m:1 n:1 th:1 gr:1 dr:1 v:1 z:1',
        nu: 'a:4 o:4 u:4 i:2 e:2 au:1',
        co: '_:4 r:4 n:3 m:2 k:2 g:2 l:2 rn:1 rk:1 rd:1 nd:1 lk:1 ld:1',
        coF: 'r:3 k:3 n:3 m:2 g:2 d:2 rk:2 rn:1 nd:1 ld:1 lm:1 rg:1 _:1',
        end: { m: 'grim:3 rek:3 dur:3 mok:2 rik:2 ar:2 um:2 gar:3 bek:2 dok:2 run:1 rak:2 mund:1', f: 'a:4 ra:3 hild:2 da:2 na:2 ka:2 dra:2 ri:1 ga:1 gret:1 una:1', n: 'ar:2 ek:2 um:2 ok:2' },
        onsX: 'vr', codX: 'rn rk rd rg nd lk ld lm kk',
        seeds: 'Thrandok Gormund Durgrak Hulmar Krondar Belgrum Torvek Odrak Grimbur Duvrek Murdak Halgrim Brannoc Korvald Thurgan Barek Doragh Ulbrek Grondel Vorgun Kazmok Bodrik Hagrik Druvar Morgrim Thadrum Gundrek Brakka Hildra Dagna Kelda Morra Thyrna Bruna Gertha Vonna Hekka Orvina Durra Ketta Helvra Skarra Tovra Brumgar Dorrik Kragmund Ulgra Bazrek',
      }),
      nordic: style({
        label: 'Nordic', stress: 'first', order: 3, jump: 0.15, endP: 0.65, syl: '1:1 2:6 3:2',
        on0: 'h:3 s:2 sk:2 st:1 b:2 br:1 g:3 gr:1 k:2 r:2 t:2 th:2 v:2 f:2 fr:1 hr:1 hj:1 sv:1 _:3',
        on: 'r:3 l:3 n:2 v:3 g:2 d:2 k:1 s:2 th:1 f:1 _:1',
        nu: 'a:4 e:3 i:3 o:3 u:2 y:1 ei:2 au:1 ey:1',
        co: '_:5 r:3 l:3 n:2 s:2 g:1 k:1 lf:1 rn:1 ld:1 st:1 ng:1',
        coF: 'r:3 n:2 d:2 k:2 f:1 lf:1 ld:1 rn:1 st:1 g:1 _:1',
        end: { m: 'ulf:3 var:3 mund:2 geir:2 vald:2 stein:2 grim:2 leif:2 rik:2 ar:2 olf:2 brand:2 vid:1 ald:1', f: 'hild:3 run:3 frid:2 veig:1 borg:2 laug:1 dis:2 ny:1 a:3 gerd:2 vor:1', n: 'ar:2 ir:2 un:2' },
        onsX: 'hj hr hv sv kv bj fj sj skj', codX: 'lf rn ld ng nn',
        seeds: 'Brandulf Sigvar Eystrun Gunnvar Hrolvik Asvard Vigdrun Sveinar Kolbrand Yrsgard Ragnvi Eilrun Bjarnolf Steinvar Thorvik Arnvik Hjalmund Solveig Gyrdis Ketilrun Haldrek Ulfrun Torvald Skeggi Eirvald Brynja Sigrid Holmgeir Vestrun Ingrun Grimolf Herdis Alfgeir Ragnhild Svala Throndis Oddrun Kolfinna Hallvar Eyvind Thyrvi Asgerd Bergthor Steinunn Ylva Fridleif',
      }),
      desert: style({
        label: 'Desert', stress: 'pen', order: 3, jump: 0.18, endP: 0.6, syl: '1:1 2:6 3:4',
        on0: 'z:3 q:3 k:2 kh:3 sh:3 r:2 m:2 n:2 t:2 d:2 h:2 j:1 s:2 f:1 b:1 y:1 v:1 _:2',
        on: 'r:3 z:2 h:2 sh:2 m:2 n:2 l:2 d:2 q:1 kh:1 s:2 t:2 v:1 j:1 _:1',
        nu: 'a:6 i:4 u:3 e:2 aa:1 ee:1 ai:1 o:1',
        co: '_:6 r:2 z:2 n:2 m:1 sh:1 l:1 s:1 kh:1',
        coF: 'n:3 r:3 m:2 sh:2 z:2 h:1 l:2 d:1 q:1 th:1 k:1 _:2',
        end: { m: 'un:3 ir:3 an:3 esh:2 ar:2 im:2 iz:2 ul:1 ad:1 aan:1', f: 'a:4 ira:3 ah:2 een:2 ara:2 isha:2 iya:1 ela:1 ana:2 essa:1', n: 'ar:2 in:2 esh:2 un:1' },
        onsX: 'q kh gh dh zh', codX: 'h q kh sh zh dh', vpX: 'aa', diphX: 'aa',
        seeds: 'Zahrun Qesrin Imrath Tazmeen Sharun Navash Ozzara Talmesh Ketzir Raqish Suvari Ammaret Dezhan Jaliqa Miraz Basrun Zephira Khalun Varzin Ishrel Nazheen Qamesh Sorrath Hazmir Daruun Ezzith Farrun Murrah Tavrin Zubreth Ilsara Qadrel Rashun Yasmeth Nuraan Sahrel Khemrun Ozrin Tahvi Jessamir Qorrah Zhavira Ammun Sefreen Kasrah Darvesh',
      }),
      imperial: style({
        label: 'Imperial', stress: 'pen', order: 3, jump: 0.15, endP: 0.75, syl: '2:6 3:4 1:1',
        on0: 'c:3 d:2 f:2 g:1 l:2 m:2 n:1 p:2 qu:1 r:1 s:3 t:3 tr:1 v:3 fl:1 cr:1 _:2',
        on: 'c:2 l:3 r:3 n:2 t:3 v:2 s:2 m:2 d:1 b:1 tr:1',
        nu: 'a:5 e:4 i:4 o:3 u:2 ae:1',
        co: '_:7 r:2 n:2 l:1 s:2 x:1 c:1',
        coF: 'n:2 r:2 s:3 x:1 _:2',
        end: { m: 'us:5 ius:4 o:2 ian:3 or:2 ex:1 ax:1 an:2', f: 'a:5 ia:4 illa:2 ina:2 ella:1 essa:1 ena:1', n: 'is:2 ix:1 en:1' },
        seeds: 'Cassor Severan Tiberon Maelius Corvan Drusca Quintar Vellia Aurelan Valcia Carvilus Treballo Lucenna Fabrian Sertor Calvenna Domitar Ostrian Pellia Cornix Iulan Septra Galvio Ambrosa Vettian Albor Crassan Nerrin Saltria Decina Marso Tertian Volusa Caecan Lentula Varro Sabran Tullia Orvia Fulvan Caspian Livora Merula Stellan Vibia Rutilan',
      }),
      alien: style({
        label: 'Alien', stress: 'first', order: 2, jump: 0.1, endP: 0, syl: '1:3 2:5 3:2',
        on0: 'k:3 t:2 q:3 x:3 z:2 v:2 kr:1 tk:1 zh:1 ch:1 tz:1 kl:1 r:1 s:1 _:2',
        on: 'k:3 t:2 q:2 x:2 z:2 r:2 l:1 v:1 th:1 _:1',
        nu: 'a:3 i:3 u:3 e:1 o:2 aa:1 uu:1',
        co: '_:3 k:3 x:2 q:1 r:2 rr:2 t:2 kk:1 z:1 ss:1 l:1',
        coF: 'k:3 x:2 rr:2 t:2 q:1 l:1 _:2',
        onsX: 'q x tk kx xh tl kr zh tz ts vr zr kl', codX: 'q x rr kk xx zz kt tk', vpX: 'aa uu', diphX: 'aa uu', dbl: 'kxqz', single: true, maxC: 3,
        seeds: "K'tharr Xil'qa Q'vek T'kaal Vrr'tak Ch'kuu Tzik'ra Kla'xi Ixx'ora Qorr Tk'tak Xhul Vek'tal Zr'aak Q'eth Kik'ik Thrakk Ssil'ix Ukk'ra Xaq Ooq'tal Krr'ix Zaa'tik Vix'q Qa'tak Teth'ik Rrak'ta Ka'zzik Mok'tar Xi'reth Uul'ka Q'ruun Shk'ta Ttak'il Zix Quu'vak Tl'akk Xorr'ek",
      }),
      planet: style({
        label: 'Planet', stress: 'pen', order: 3, jump: 0.2, endP: 0.55, syl: '1:1 2:5 3:4',
        on0: 'v:3 k:3 t:2 s:2 z:2 x:1 c:1 m:2 n:1 l:1 d:1 th:1 r:1 h:1 p:1 b:1 dr:1 tr:1 _:2',
        on: 'r:3 l:3 n:2 v:2 s:2 t:2 x:1 z:1 th:1 d:1 m:1 k:1 _:1',
        nu: 'a:4 e:4 i:3 o:3 u:1 y:1 ae:1',
        co: '_:6 r:2 n:2 l:1 s:1 x:1 th:1',
        coF: 'n:2 r:2 s:3 x:2 th:1 l:1 _:3',
        end: { n: 'a:3 is:2 on:2 ar:1 ia:2 os:2 us:1 e:1 ix:1 ara:1 ene:1' },
        seeds: 'Veyra Korrin Talassa Ixeon Sereth Morvane Ulmira Kesh Orrin Vantor Thessa Lumeros Brevik Halcyra Zenthe Nimbra Aurelis Sorvane Elyra Ketris Dravos Xanthe Pellora Cyrene Ostrel Vessar Tamaris Quorrin Zephos Ardenne Lyris Kaldera Marrow Sennet Ithaca Vexis Thalor Corvane',
      }),
      river: style({
        label: 'River', stress: 'first', order: 3, jump: 0.2, endP: 0.6, syl: '1:2 2:6 3:1',
        on0: 'w:2 t:2 l:1 m:1 k:1 b:1 d:1 s:1 r:1 c:1 h:1 _:4',
        on: 'l:3 n:2 r:2 v:2 d:2 s:1 m:1 w:1 th:1',
        nu: 'a:3 e:4 i:2 o:2 u:1 y:1',
        co: '_:6 n:2 l:2 r:1 s:1',
        coF: 'n:2 l:2 r:1 _:2',
        end: { n: 'el:2 a:2 en:1 ey:2 on:1 ow:1 y:1 le:1 ell:1 ent:1 er:1' },
        codX: 'w', vpX: 'ow',
        seeds: 'Avel Wendle Isel Corra Sallow Tamsey Brennow Liddel Dunwy Ottery Kenna Lowen Ambel Ruddle Teme Ister Wyre Calder Leven Ouse Severel Medlow Elwy Arrow Tavy Lugg Rhee Kennet Yeo Brue Axe',
      }),
    };
    var STYLE_IDS = ['elvish', 'dwarvish', 'nordic', 'desert', 'imperial', 'alien'];

    function capWord(w) {
      return w.split(/(['’\- ])/).map(function (x, i) { return i === 0 ? cap(x) : x; }).join('').replace(/'/g, '’');
    }
    function endsV(s) { return /[aeiouy]$/.test(s); }
    function startsV(s) { return /^[aeiou]/.test(s); }

    // grammar word: nSyl syllables, maybe a gendered ending as the last one
    function grammarWord(rng, st, nSyl, gender) {
      var w = '';
      for (var i = 0; i < nSyl; i++) {
        var last = i === nSyl - 1;
        if (last && i > 0 && st.end && st.endP && rng.next() < st.endP) {
          var tb = st.end[gender] || st.end.n || st.end.f || st.end.m;
          if (tb) {
            var e = pickT(rng, tb);
            if (startsV(e) && endsV(w)) w += pickT(rng, st.on) || 'r';
            return w + e;
          }
        }
        var on = pickT(rng, i === 0 ? (st.on0 || st.on) : st.on);
        if (i > 0 && !on && endsV(w)) on = pickT(rng, st.on);
        w += on + pickT(rng, st.nu) + pickT(rng, last ? (st.coF || st.co) : st.co);
      }
      return w;
    }
    // apostrophes for the clicky style: between syllables, at most two
    function clicky(rng, w) {
      var syl = syllabify(w, {}), out = '', n = 0;
      syl.forEach(function (s, i) {
        if (i > 0 && n < 2 && rng.next() < 0.45) { out += "'"; n++; }
        out += s.on + s.nu + s.co;
      });
      return out;
    }
    // graft a required start onto a word: ka + thalien → kalien
    function graft(prefix, word, st, rng) {
      var p = prefix.toLowerCase(), w = word.toLowerCase(), c = [];
      if (!p) return w;
      if (w.indexOf(p) === 0) return w;
      var pv = /[aeiouy]$/.test(p);
      for (var i = 1; i < w.length; i++) {
        var ch = w.charAt(i), prev = w.charAt(i - 1);
        if (pv ? (!isV(ch) && isV(prev)) : (isV(ch) && !isV(prev))) c.push(p + w.slice(i));
      }
      c.push(p + (pv ? '' : 'a') + w.slice(-2));
      var ok = c.filter(function (x) { return pronounceable(x, st); });
      if (!ok.length) return null;
      ok.sort(function (a, b) { return Math.abs(a.length - w.length) - Math.abs(b.length - w.length); });
      return ok[Math.min(ok.length - 1, rng.int(Math.min(2, ok.length)))];
    }
    // splice required letters into a word at a syllable boundary
    function splice(word, inner, st, rng) {
      var w = word.toLowerCase(), c = [], syl = syllabify(w, st), pos = 0;
      inner = inner.toLowerCase();
      syl.forEach(function (s, i) {
        var a = pos, on = s.on.length, nu = s.nu.length;
        c.push(w.slice(0, a) + inner + w.slice(a));                         // before the syllable
        c.push(w.slice(0, a) + inner + w.slice(a + on));                    // replace its onset
        c.push(w.slice(0, a + on) + inner + w.slice(a + on + nu));          // replace its vowel
        pos += s.on.length + s.nu.length + s.co.length;
        if (i === syl.length - 1) c.push(w + inner);
      });
      var ok = c.filter(function (x) { return x !== w && pronounceable(x, st); });
      return ok.length ? ok[rng.int(ok.length)] : null;
    }
    // a small phonetic change: another vowel, onset or ending
    function mutateWord(rng, st, word) {
      var w = word.toLowerCase().replace(/[’]/g, "'");
      for (var tries = 0; tries < 30; tries++) {
        var segs = w.split("'"), si = rng.int(segs.length), seg = segs[si];
        if (seg.length < 2) continue;
        var syl = syllabify(seg, st);
        if (!syl.length || !syl[0].nu) continue;
        var k = rng.int(syl.length), s = syl[k], op = rng.int(4), r;
        if (op === 0) s.nu = pickT(rng, st.nu || T('a e i o u'));
        else if (op === 1 && k > 0) s.on = pickT(rng, st.on || T('l r n'));
        else if (op === 1) s.on = pickT(rng, st.on0 || st.on || T('l r n'));
        else if (op === 2 && st.end && k === syl.length - 1 && k > 0) { s.nu = ''; s.co = ''; s.on = pickT(rng, st.end.n || st.end.f || st.end.m); }
        else if (op === 3 && syl.length > 2) syl.splice(k === 0 ? 1 : k, 1);
        else if (op === 3) syl.splice(syl.length - 1, 0, { on: pickT(rng, st.on || T('l r')), nu: pickT(rng, st.nu || T('a e i')), co: '' });
        else s.co = pickT(rng, k === syl.length - 1 ? (st.coF || st.co || T('_ n')) : (st.co || T('_')));
        segs[si] = syl.map(function (x) { return x.on + x.nu + x.co; }).join('');
        r = segs.join("'");
        if (r !== w && r.replace(/'/g, '').length >= 2 && pronounceable(r, st) && !isBlocked(r, true)) return r;
      }
      return null;
    }

    // everyday English words that should not pass for invented names
    var COMMON = set('the and for but nor yet she his her him hers you your are was were not can had has who why how what when then than this that these those there here with from into onto upon over under about after before again also any all one two three four five six some our out off its let may might must shall will would could should get got made make take took give gave like love hate mean done gone sure else even ever never only just more most much many very such well like line life lime time tide side ride wide hide bide fine mine nine pine wine dine rose nose hose pose dose rare care dare fare hare mare bare ware here mere sere were wire fire hire tire dire sire more bore core fore gore lore pore sore tore wore yore tale gale male pale sale vale dale hale bale kale');
    // invent one word in a style. o: { starts, contains, sylMin, sylMax, gender, engine, like, noSeed }
    // 'f' / 'm' when a word's ending leans one way in its style, else ''
    function feelOf(w, st) {
      if (!st || !st.feel) return '';
      w = String(w).toLowerCase().replace(/[^a-z]/g, '');
      var best = '', len = 0;
      ['f', 'm'].forEach(function (g) {
        st.feel[g].forEach(function (e) { if (e.length > len && w.length > e.length && w.slice(-e.length) === e) { best = g; len = e.length; } });
      });
      if (!best && /[^aeiou]a$/.test(w)) best = 'f';
      return best;
    }
    function invent(rng, st, o) {
      o = o || {};
      for (var a = 0; a < 24; a++) {
        var w = null;
        if (o.like) w = mutateWord(rng, st, o.like);
        else {
          var useMk = st.mk && (o.engine === 'markov' || (o.engine !== 'grammar' && rng.next() < 0.5));
          if (useMk) {
            var pre = o.starts && rng.next() < 0.7 ? o.starts.toLowerCase() : '';
            w = st.mk.gen(rng, pre, o.maxLen || 13, st.jump);
            if (w && !o.allowSeed && st.mk.seeds[w]) w = null;
          } else {
            var n = pickT(rng, st.syl), lo = o.sylMin || 0, hi = o.sylMax || 0;
            if (lo && n < lo) n = lo;
            if (hi && n > hi) n = hi;
            w = grammarWord(rng, st, +n, o.gender || 'n');
            if (w && st.single) w = clicky(rng, w);
          }
        }
        if (!w) continue;
        if (o.starts && w.indexOf(o.starts.toLowerCase()) !== 0) w = graft(o.starts, w, st, rng);
        if (w && o.contains && letters(w).indexOf(letters(o.contains)) < 0 && rng.next() < 0.8) w = splice(w, letters(o.contains), st, rng);
        if (!w || w.replace(/'/g, '').length < (o.minLen || 3)) continue;
        if (o.maxLen && w.length > o.maxLen + 2) continue;
        if (!pronounceable(w, st) || isBlocked(w, true) || COMMON[w.replace(/'/g, '')]) continue;
        if ((o.gender === 'f' || o.gender === 'm') && st.feel && feelOf(w, st) !== o.gender) continue;   // asked for a feel: it must read that way
        var ns = countSyl(w, st);
        if ((o.sylMin && ns < o.sylMin) || (o.sylMax && ns > o.sylMax)) continue;
        return capWord(w);
      }
      return null;
    }

    // ---- word banks -------------------------------------------------------------------
    var W = {
      // taverns
      tavAdj: L('Gilded Golden Silver Copper Brass Red Black White Green Blue Gray Crooked Drunken Jolly Merry Rusty Laughing Sleeping Wandering Hungry Thirsty Lucky Leaping Dancing Singing Weary Wayward Hidden Hollow Gentle Bold Proud Painted Wooden Salted Smoked Foaming Crowned Howling Whistling Winking Grinning Nodding Honest Lonely Faithful Silent Restless Velvet Amber Old Twisted Golden Stout Tired Prancing? Spotted Speckled Bearded Brazen Curious Sunken Snug'.replace(/\S+\?/g, '')),
      tavNoun: L('Ferret Stag Hare Fox Badger Boar Goose Swan Raven Crow Owl Lion Griffin Wyvern Unicorn Mermaid Anchor Lantern Kettle Tankard Flagon Barrel Cask Crown Plough Harp Fiddle Bell Key Wheel Compass Quill Candle Helm Shield Axe Hammer Anvil Thistle Rose Oak Acorn Barley Mare Pony Ox Hen Trout Pike Eel Salmon Oyster Moon Star Sun Comet Dragon Bear Wolf Heron Kingfisher Magpie Lamb Goat Hound Otter Mole Toad Bee Wren Lark Pipe Spoon Ladle Saddle Horseshoe Lamp Hearth Gate Bridge Mill Well Tower Ship Oar Sail Thimble Button'),
      tavNouns: L('Lanterns Stars Swans Keys Bells Crowns Barrels Feathers Foxes Ravens Kettles Candles Pigeons Anchors Fiddlers Sisters Brothers Horseshoes Oaks Moons Coins Hounds Geese Tuns Cups'),
      tavPlace: L('Rest Respite Repose Haven Hearth Hollow Retreat Refuge Lodge Taproom Alehouse Inn Tavern Snug Corner Arms Lantern Table Halfway Bench Cellar Cup'),
      tavWhimAdj: L('Tipsy Befuddled Wobbly Giggling Sozzled Snoring Hiccuping Dapper Grumpy Curious Bashful Mischievous Sleepy Cheeky Puzzled Startled Squeaky Frazzled Fuzzy Jolly Bumbling Dizzy Waddling Tickled Flustered Peckish Merry Muddled Rumpled Whimsical'),
      tavWhimNoun: L('Teapot Gnome Goat Pickle Biscuit Turnip Muffin Hedgehog Walrus Duckling Teacup Spoon Pudding Badger Goose Toad Pumpkin Crumpet Dumpling Sprout Pigeon Trout Owl Parsnip Teakettle Haddock Squirrel Mushroom Gooseberry Platypus Weasel Llama'),
      tavSeedyAdj: L('Rusty Broken Bent Crooked Stained Rotten Leaking Hanged Drowned Sunken Black Gutter Mangy Cracked Last Blind_Eye Dirty Greasy Sour Grim Lost Rat-Bitten Salty Shady Moldy Smoky Murky Gloomy Ragged'),
      tavSeedyNoun: L('Knife Shackle Rat Gallows Noose Dagger Bucket Hook Eel Cutlass Hound Coffin Bilge Dregs Barnacle Crow Lantern Anchor Barrel Bone Cudgel Tooth Flask Plank Chain Copper Jackal Gull Gutter'),
      tavFancyAdj: L('Royal Grand Imperial Velvet Ivory Crystal Gilded Silver Golden Regal Majestic Sovereign Opal Sapphire Emerald Marble Ambassador Garden Lakeside Riverside Highland Belvedere Orchid Saffron'),
      tavFancyNoun: L('Peacock Swan Rose Lily Orchid Crown Lantern Chalice Palace Garden Terrace Promenade Pavilion Conservatory Arms Court Gate Lodge Manor House Salon Club'),
      tavSciAdj: L('Rusty Drifting Orbital Silent Zero-G Burning Frozen Neon Last Dark Outer Lost Lucky Blue Red Ion Quantum Hollow Spinning Docked Wayward Floating Distant Static Gravity Cosmic Solar Vacuum'),
      tavSciNoun: L('Airlock Comet Nebula Asteroid Satellite Thruster Reactor Beacon Moon Star Orbit Station Hangar Dock Pulsar Quasar Rocket Probe Rover Cargo Spanner Gasket Coil Vector Signal Payload Bulkhead Hatch'),
      tavSciPlace: L('Lounge Bar Cantina Canteen Galley Mess Club Diner Pub Port Stop Saloon Den Commissary'),
      // ships
      navalVirtue: L('Valiant Resolute Indomitable Dauntless Vigilant Intrepid Steadfast Relentless Defiant Audacious Unyielding Tenacious Formidable Implacable Unbroken Gallant Fearless Sentinel Guardian Warden Paladin Vanguard Tempest Thunderer Avenger Retribution Courage Endeavour Perseverance Constancy Fortitude Valor Honor Glory Triumph Victory Sovereign Majestic Illustrious Invincible Redoubtable Swiftsure Nonesuch Paragon'),
      navalTitle: L('Queen King Princess Prince Duchess Duke Admiral Commodore Lady Lord'),
      shipAdj: L('Fair Swift Bold Bright Silver Golden Morning Evening Northern Southern Western Eastern Lucky Merry Brave Quiet Steady Faithful Wandering Restless Gentle Dancing Silver Salt Sea Storm Wild Free Proud Patient Honest Hopeful'),
      shipNoun: L('Wind Star Gull Tern Swallow Sparrow Petrel Heron Dawn Tide Wave Current Horizon Promise Fortune Venture Harvest Lark Kestrel Osprey Albatross Mariner Voyager Pilgrim Trader Rover Drifter Spray Breeze Gale Lantern Compass Anchor Pearl Shell Coral Haven Harbor Hope Grace Mercy Charity Fidelity Lady Maiden Belle Rose Lily Marigold Bounty Endurance'),
      shipFem: L('Margaret Rose Eliza Jane Anne Mary Clara Bell Hannah Grace Alice May Ellen Kate Louisa Martha Sarah Emma Lydia Julia Harriet Abigail Lucy Florence Agnes Ruth Esther Dora Isabel Cora Ida Nell Rosalind Mabel Edith Hazel'),
      pirAdj: L('Black Red Bloody Crimson Gray Grim Scarlet Hungry Cursed Wicked Drowned Midnight Silent Savage Howling Rotten Sunken Shadow Iron Salt Mad Laughing Dread Ghostly Ravenous Vengeful Sly Ruthless Jagged'),
      pirNoun: L('Gull Widow Wolf Shark Kraken Serpent Jackal Raven Crow Fang Cutlass Skull Bones Barnacle Hound Viper Tide Storm Squall Maelstrom Wraith Specter Corsair Marauder Reaver Revenge Fortune Plunder Doubloon Lantern Hook Rogue'),
      starAdj: L('Distant Silent Bright Endless Quiet Burning Restless Hollow Patient Radiant Infinite Wandering Lucid Steadfast Vigilant Solar Lunar Stellar Celestial Brilliant Dauntless Far Deep Swift Second Last First Long Clear Pale True'),
      starNoun: L('Horizon Meridian Zenith Aphelion Perihelion Equinox Solstice Nebula Aurora Pulsar Quasar Parallax Vector Vanguard Pathfinder Wayfarer Seeker Pilgrim Harbinger Herald Sentinel Lodestar Polaris? Odyssey Argosy Covenant Tenacity Prospect Fortune Providence Resolve Endeavor Venture Reach Light Drift Signal Dawn Song Ember Tide Wake Promise Sky Voyage'.replace(/\S+\?/g, '')),
      starPrefix: L('ISV CSV TSS RSV UES FTV KSV ESV DSV HCS LSV MCV NSV OSV'),
      mindAdv: L('Quietly Mildly Gently Politely Cheerfully Patiently Absolutely Barely Technically Perhaps Moderately Suspiciously Reasonably Entirely Thoroughly Hopelessly Unreasonably Slightly Earnestly Fundamentally'),
      mindAdj: L('Furious Optimistic Concerned Unbothered Confident Curious Delighted Amused Apologetic Unimpressed Overqualified Sincere Reluctant Overjoyed Sentimental Dramatic Pragmatic Diplomatic Punctual Thoughtful'),
      mindNoun: L('Paperwork Diplomacy Arithmetic Patience Gravity Manners Etiquette Courtesy Silence Logistics Ambiguity Nuance Proof Evidence Compromise Pleasantries Footnotes Fine_Print Details Weather Tea Small_Talk Formalities Tact Context Subtext Restraint'),
      // bands
      bandAdj: L('Velvet Paper Glass Electric Silver Golden Neon Hollow Quiet Wild Lonely Broken Burning Sleeping Distant Midnight Northern Southern Painted Plastic Vintage Static Crimson Cobalt Lunar Gentle Restless Wandering Faded Little Secret Fragile Honey Sugar Copper Wooden Tangled Tender Feral Lucid Liquid Hazy Sunday Saturday'),
      bandNoun: L('Lanterns Foxes Pines Wolves Satellites Comets Echoes Rivers Ghosts Strangers Sparrows Tigers Horses Ravens Lions Kites Mirrors Engines Rockets Daydreams Parades Postcards Fireflies Lighthouses Atlases Harbors Orchards Brothers Sisters Cousins Neighbors Saints Thieves Pilots Astronauts Architects Painters Poets Gardeners Machines Radios Telegrams Hearts Bones Stones Waves Tides Storms Hills Valleys Moons Planets'),
      bandNounS: L('Lantern Fox Pine Wolf Satellite Comet Echo River Ghost Stranger Sparrow Tiger Horse Raven Lion Kite Mirror Engine Rocket Daydream Parade Postcard Firefly Lighthouse Atlas Harbor Orchard Static Velvet Ember Thunder Summer Winter Autumn Spring Ocean Desert Canyon Meadow Prairie Garden Window Paper Honey Cinnamon Clover'),
      metalAdj: L('Grim Black Hollow Burning Frozen Iron Bleeding Rotting Shattered Withered Endless Eternal Infernal Abyssal Forsaken Silent Ashen Bitter Cursed Dread Sunless Starless Barren Pale Grave'),
      metalNoun: L('Ash Bone Iron Void Grave Storm Abyss Throne Serpent Wolf Frost Ember Raven Doom Dread Night Plague Hollow Shroud Pyre Obsidian Carrion Wraith Tyrant Eclipse Monolith Crown Chasm Cinder Blight Requiem Oblivion Tempest Leviathan Sepulcher Catacomb Maw'),
      metalVerb: L('Devouring Consuming Burning Drowning Crushing Rending Severing Haunting Awakening Descending Ascending Unbinding Shattering Smothering Defiling'),
      punkAdj: L('Bored Angry Broke Lazy Loud Cheap Rotten Sour Stupid Useless Nervous Sick Tired Weird Rowdy Grubby Feral Petty Restless Reckless Snotty Busted Wrecked Scrappy Unruly'),
      punkNoun: L('Teenagers Landlords Parking_Tickets Pigeons Vandals Dropouts Strays Misfits Rejects Mutants Delinquents Hooligans Rats Cockroaches? Robots Zombies Clowns Goblins Hornets Wasps Babysitters Substitutes Interns Accountants Lunch_Ladies Tourists Mailmen Rejects Sneakers Scabs Brats'.replace(/\S+\?/g, '')),
      punkTail: L('Riot Revolt Panic Crisis Disaster Tantrum Mutiny Uprising Meltdown Breakdown Hangover Hazard Problem Emergency Accident Violation Detention Overdrive'),
      jazzAdj: L('Blue Midnight Smoky Velvet Golden Silver Cool Late Night_Owl Moonlight Saturday Sunday Uptown Downtown Avenue Riverside Lakeside Mellow Brass Low-Light'),
      jazzNoun: L('Quartet Trio Quintet Sextet Ensemble Big_Band Orchestra Collective Society Club Combo Septet Players Syndicate Revue'),
      folkNoun: L('Pines Sparrows Willows Hollows Ravens Wrens Larks Fiddlers Ramblers Drifters Pilgrims Wanderers Shepherds Hearths Orchards Meadows Bramble Thistles Haymakers Millers Weavers Lanterns Ferrymen Mountaineers Rivermen Plowmen'),
      folkAdj: L('Hollow Crooked Whispering Wandering Old Little Wild Gentle Lonesome Rambling Weathered Quiet Barefoot Wooden Woolen Copper Honey Silver Blue Green Northern Mountain River Valley Prairie Dusty Rusty'),
      elecWord: L('Neon Static Pulse Signal Circuit Vapor Chrome Glitch Flux Echo Drift Prism Vector Voltage Orbit Analog Digital Cascade Synth Hologram Laser Mirage Satellite Frequency Sequence Hertz Byte Modem Polygon Velvet Cobalt Ultra Hyper Midnight Crystal Mono Stereo Sonar Radar'),
      elecTail: L('Machine Theory Engine Club System Ritual Station Department Garden Hotel Paradise Unit Lab Society Dreams Romance Motel Arcade Telephone Cassette'),
      popAdj: L('Sugar Candy Honey Bubblegum Glitter Velvet Cherry Peach Lemon Lime Strawberry Sweet Neon Golden Shiny Lucky Pretty Electric Cosmic Starlight Sunshine Disco Satin Silk Rose'),
      popNoun: L('Comets Hearts Kisses Diamonds Angels Rockets Daydreams Lips Stars Butterflies Valentines Sirens Sparks Rebels Dolls Darlings Riots Satellites Jets Parade Tapes'),
      // companies
      coRoot: L('lum zen nov quill nest bloom spark pine kin tide loop viv dash puls fabl orb hav tand mosa emb arb sol terr vel kit plum ripp bram lyr cind flor glim hal ion jun kest lark mer nim opal prism quor ros sage tal umbr vert wren xen yarr zeph bright clear true north swift brook stone field crest'),
      coSuf: L('ly ify io o a r ia iq ix ent ora ara ova ino eon ica ex ora ster sy able hub wise stack base labs kit ful ward mint ery ana ella ium ity'),
      coTechA: L('Cloud Data Bit Byte Code Stack Signal Pixel Vector Logic Quantum Neural Cipher Matrix Circuit Grid Node Kernel Packet Socket Beacon Orbit Arc Helix Vertex Prism Nimbus Atlas Forge Spark Flux Core Pulse'),
      coTechB: L('forge well works stack base flow mint loop yard path field shift ware craft line point bridge hub lab gate mill port scope sense wise'),
      coTail: L('Systems Labs Technologies Dynamics Networks Solutions Analytics Robotics Interactive Software Industries Works Collective Partners'),
      coIndustry: L('Logistics Holdings Capital Ventures Partners Consulting Advisors Group Associates Trust Industries Manufacturing Freight Energy Materials Foods Textiles Instruments Pharmaceuticals Insurance Properties Shipping Mining Media Health'),
      coLatin: L('Aequitas Veritas Fortis Constans Lumen Prima Summa Altus Clarus Magnus Novus Optima Vertex Aurum Argentum Ferrum Nexus Axis Meridian Fidelis Solis Terra Unitas'),
      coTrade: L('Bakery Books Bicycles Coffee Tailoring Hardware Flowers Fish_Market Deli Pottery Records Antiques Barbershop Bookbinding Bagels Cheese Shop Hats Tea_Room Candles Stationery Repairs Pies Noodles Woodworks Garden_Supply Music Ice_Cream Laundry Pharmacy'),
      coShop: L('Rolling_Pin Golden_Spoon Brass_Button Paper_Crane Copper_Kettle Painted_Pony Blue_Door Red_Wagon Velvet_Ribbon Wooden_Spoon Silver_Thimble Honey_Pot Busy_Bee Corner_Stone Lucky_Penny Old_Anchor Little_Lantern Green_Fern Open_Book Quiet_Owl Happy_Whisk Odd_Sock'),
      coStudioA: L('Fox Fern Wolf Wren Oak Ivy Ink Paper Salt Smoke Bone Stone Iron Moss Honey Clover Moth Bear Hare Pine Sparrow Hound Cedar Linen Velvet Ember Field Raven Lark Brass'),
      coStudioB: L('Studio Studios Co. Workshop Atelier Supply Collective House Design Press Agency Goods Projects'),
      bioPre: L('Gen Bio Neur Cyt Immun Cardi Derm Ocul Path Thera Vita Medi Onc Hema Vascu Cell Prot Synth Axon Myel Gluc Lipo Nano'),
      bioSuf: L('ix gen ica ova ara tech thera vance gene logic iva ex is ora on ium ent'),
      // pets
      petCute: L('Pip Button Peanut Bean Pebble Sprout Biscuit Waffles Noodle Bubbles Pickle Jellybean Muffin Cupcake Squeak Nibbles Snickers? Puddles Twinkle Dot Pixie Sprinkles Doodle Wiggles Fuzz Fluffy Snowball Tater Tiny Boo Bitsy Teacup Pom Poppy Tumble Mittens Socks Patches Whiskers Marshmallow Dumpling Pudding Cricket Bumble Fidget Taffy Gizmo Ziggy Scooter'.replace(/\S+\?/g, '')),
      petClassic: L('Max Bella Charlie Luna Lucy Daisy Buddy Rocky Molly Sadie Bailey Oscar Rosie Milo Toby Jack Lola Zoe Coco Ruby Duke Bear Tucker Winston Murphy Penny Gus Rex Rusty Lady Duchess Shadow Smokey Ginger Pepper Lucky Sam Sophie Chloe Abby Riley Cooper Bentley Zeus Maggie Rocco Teddy Leo Nala Simba Oliver Tigger Felix Misty Sassy'),
      petFood: L('Mochi Biscuit Pickles Nacho Waffles Noodle Dumpling Pretzel Pumpkin Muffin Olive Ginger Pepper Cocoa Taco Tofu Bagel Bean Sushi Peaches Clementine Basil Sage Nutmeg Cinnamon Brownie Cookie Jellybean Butterscotch Marshmallow Toast Crumpet Kiwi Mango Fig Plum Truffle Pudding Meatball Gnocchi Ravioli Paprika Wasabi Chickpea Lentil Cashew Pistachio Hazelnut Caramel Espresso Latte Mocha Biscotti Churro Tamale Pierogi Bao Ramen Udon Miso Edamame Pesto Brie Cheddar Gouda Nugget Tater Sprout Radish Turnip Parsnip Clover'),
      petHuman: L('Gerald Doris Kevin Linda Steve Barbara Dennis Brenda Gary Susan Frank Margaret Bob Janet Carl Deborah Howard Gloria Larry Phyllis Stanley Bernice Norman Mildred Harold Edna Walter Agnes Bernard Myrtle Dave Greg Sharon Phil Judy Ron Pam Ted Peggy Earl Marge Lloyd Dolores Melvin Gladys Herbert Ethel Clyde Wanda'),
      petGrandTitle: L('Sir Lady Lord Duke Duchess Baron Baroness Count Countess Captain Professor Doctor Admiral General Major Colonel Sergeant Judge Mayor Senator Prince Princess King Queen Madame Monsieur Señor Dame'),
      petGrandName: L('Reginald Archibald Percival Bartholomew Cornelius Montgomery Winifred Penelope Theodora Wellington Fitzgerald Mortimer Ignatius Aurelius Barnaby Rupert Horatio Ophelia Clementine Beatrix Ambrose Leopold Florian Octavia Humphrey Algernon Gwendolyn Rosalind Marmaduke Thaddeus Waldo Prudence'),
      petGrandRoot: L('Fluff Whisker Snuggle Wiggle Paw Purr Bark Snooze Floof Muffin Waddle Nibble Sniffle Wobble Fuzz Pounce Tumble Scratch Wag Biscuit Puddle Snoot Mitten Frolic'),
      petGrandSuf: L('ington worth bottom ton shire by field stone wick ham sworth more berry pants'),
      petMythic: L('Apollo Athena Artemis Hermes Juno Nyx Odin Freya Loki Thor Fenrir Osiris Anubis Bastet Phoenix Pegasus Titan Atlas Orion Draco Cosmo Merlin Morgana Gaia Hera Ares Hades Persephone Selene Helios Aurora Nova Luna Sol Zephyr Echo Calypso Medusa Triton Kraken Hydra Sphinx Griffin Chimera Valkyrie Sigurd Ragnar? Ra Isis? Bast Ceres Vesta Janus Mars Venus Neptune Pluto Mercury Minerva'.replace(/\S+\?/g, '')),
      petDog: L('Bear Tank Moose Diesel Bruno Thor Ranger Scout Hunter Bandit Rascal Ace Blue Chief Boomer Rufus Bolt Biscuit Waffles Pancake Ollie Hank Hazel Willow'),
      petCat: L('Mittens Whiskers Shadow Tigger Smokey Oreo Midnight Patches Salem Cleo Jinx Tux Socks Pumpkin Mochi Nugget Pixel Nyx Velvet Inky Sable Marmalade Sardine'),
      petSmall: L('Peanut Nibbles Hazelnut Pip Squeak Button Acorn Pebble Clover Cinnamon Butterscotch Biscuit Whiskers Fudge Tater Nugget Popcorn Crumb Jellybean'),
      petBird: L('Kiwi Mango Sunny Sky Pip Tweety Chirp Piper Rio Sunny Peaches Lemon Echo Nova Zazu Paco Pickle Jasper Indigo Blu Coconut'),
      petFish: L('Bubbles Finn Nemo? Splash Goldie Wanda Captain Gill Flipper Nibbles Neptune Marina Pearl Coral Ripple Sushi Wasabi Fishstick Squishy Guppy Kelp Moby'.replace(/\S+\?/g, '')),
      petReptile: L('Spike Ziggy Rex Fang Gizmo Draco Sheldon Shelly Tank Yoshi? Pickle Basil Gecko Scales Slinky Noodle Fern Mossy Pebble Dino Komodo Jade Sly'.replace(/\S+\?/g, '')),
      petHorse: L('Thunder Duchess Storm Spirit Shadow Midnight Comet Blaze Apache? Dakota Maverick Willow Starlight Bandit Biscuit Clover Honey Copper Ginger Dusty Whisper Majesty Gypsy? Trigger Sundance Cinnamon Champ Belle Rosie'.replace(/\S+\?/g, '')),
      ordinal: L('the_Second the_Third the_Fourth the_Great the_Magnificent the_Brave the_Wise the_Bold the_Fluffy the_Unbothered the_Magnanimous Junior the_Elder Esquire'),
      // guilds & factions
      gAdj: L('Silent Gilded Iron Silver Crimson Black White Gray Hidden Shrouded Burning Frozen Ashen Golden Scarlet Azure Emerald Obsidian Ivory Broken Unbroken Last First Seventh Eternal Wandering Watchful Veiled Sunken Ancient Radiant Twilight Midnight Dawning Fallen Rising Hollow Patient Merciful Thorned Woven'),
      gNoun: L('Hand Fang Veil Lantern Rose Thorn Crown Key Eye Flame Star Moon Sun Serpent Raven Wolf Stag Hart Lion Spear Blade Shield Anvil Chalice Compass Quill Coin Scale Mask Root Oak Ash Willow Tide Gate Bridge Tower Spire Ember Feather Bell Thread Loom Lamp Seal Sigil'),
      gNouns: L('Knives Lanterns Keys Thorns Ravens Wolves Swords Coins Masks Shadows Candles Crowns Bells Arrows Daggers Quills Stars Hands Roses Embers Feathers'),
      gColl: {
        knight: L('Order Knights Brotherhood Sisterhood Company Wardens Guard Vanguard Sentinels Paladins Templars? Fellowship Oath Legion Shield'.replace(/\S+\?/g, '')),
        arcane: L('Circle Conclave Cabal Coven Collegium Academy Lyceum Synod Council Society Assembly Athenaeum Order Covenant'),
        crime: L('Syndicate Cartel Hand Ring Gang Crew Family Brotherhood Guild Network Company Mob Outfit Knives Den Society'),
        merchant: L('League Guild Company Consortium Exchange Compact Concord Trading_Company Merchants Combine Syndicate Association Charter Assembly House'),
        faith: L('Order Fellowship Brethren Covenant Congregation Choir Sisterhood Brotherhood Pilgrims Keepers Wardens Seekers Watchers Hermits Circle'),
        rebel: L('Front Coalition Resistance Movement Alliance Cell Underground Brigade Insurgency Liberation_Army Partisans Commune Union Network Collective'),
        corp: L('Directorate Combine Consortium Conglomerate Collective Hegemony Syndicate Authority Accord Concordat Compact Union Bureau Commission Initiative Group'),
        merc: L('Company Free_Company Blades Lances Sellswords Riders Banners Mercenaries Band Legion Battalion Raiders Hounds Brigade Crows'),
      },
      // spells & artifacts
      spEffect: L('Bolt Lance Ward Veil Shroud Grasp Touch Gaze Chains Bloom Storm Nova Sigil Hex Mending Binding Step Echo Mirror Barrier Brand Wave Spiral Lattice Cascade Torrent Spark Lash Pulse Blessing Whisper Call Hymn Song Breath Mantle Cage Snare Shield Beacon Rift Gate Bridge Lantern Feast Slumber Unmaking Unraveling'),
      spElem: L('Frost Ember Ash Storm Tide Shadow Dawn Dusk Thorn Stone Iron Glass Moon Star Void Bone Spirit Wind Lightning Rust Salt Silver Gold Amber Mist Smoke Thunder Cinder Starlight Moonlight Sunfire Twilight Bramble Hollow Echo Dream'),
      spCompound: L('bolt lance ward veil storm nova hex step brand wave spark lash pulse breath mantle cage snare shield call fall bloom gaze grasp touch song'),
      spAdj: L('Lesser Greater Creeping Searing Shimmering Whispering Silent Wandering Hungry Grasping Binding Burning Freezing Lingering Sudden Gentle Patient Endless Hollow Radiant Shattering Unseen Inverted Mirrored Spiraling Weeping Laughing Forgotten Borrowed Second Last'),
      spVerbing: L('Whispering Creeping Howling Weeping Burning Drowning Dancing Shifting Falling Rising Wandering Waking Slumbering Hungering Shattering Unfolding'),
      artMat: L('Obsidian Silver Bone Glass Amber Jade Iron Pearl Starmetal Moonsteel Ashwood Crystal Brass Copper Gold Onyx Opal Quartz Coral Ebony Bronze Moonstone Sunstone Blackwood Driftwood Ironwood Ivory? Marble Jet'.replace(/\S+\?/g, '')),
      artObj: L('Crown Chalice Lantern Mirror Compass Key Locket Ring Amulet Circlet Scepter Orb Tome Codex Mask Bell Harp Hourglass Loom Spindle Quill Seal Gauntlet Cloak Lens Diadem Torc Brooch Pendant Censer Flute Horn Drum Chain Mantle Helm Shield Staff Wand Rod Thimble Needle Spyglass Astrolabe Inkwell'),
      artConcept: L('Lost_Hours Last_Light Quiet_Tides Broken_Oaths Seven_Winds Endless_Night First_Frost Forgotten_Names Distant_Stars Whispers Unspoken_Words Silent_Kings Drowned_Bells Waking_Dreams Ashen_Skies Turning_Seasons Hollow_Crowns Kept_Promises Wandering_Stars Long_Winters Small_Mercies Borrowed_Time the_Deep the_Dawn the_Unseen the_Tides the_Hearth the_Pale_Moon the_Thousand_Doors'),
      wepA: L('Dawn Dusk Grave Storm Frost Ember Ash Night Star Moon Sun Doom Oath Soul Shadow Thunder Bone Blood? Iron Winter Wolf Dragon Wyrm Gloom Hollow Rune Ruin Tide Gale Cinder'.replace(/\S+\?/g, '')),
      wepB: L('reaver cleaver fang edge brand bite render breaker caller singer seeker splitter warden ward shard thorn whisper song fall bane'),
      wepEpithet: L('the_Last_Oath the_Quiet_End the_Kingmaker the_Unbroken the_Long_Night the_Final_Word the_Mercy the_Widowmaker? the_Oathkeeper? the_Dawnbringer the_Patient_Blade the_Silent_Judge the_First_Light the_Tidecaller the_Storm’s_Edge the_Wolf’s_Tooth'.replace(/\S+\?/g, '')),
      potVessel: L('Draught Elixir Tonic Philter Tincture Brew Cordial Distillate Salve Balm Infusion Decoction Essence Remedy Potion'),
      potAdj: L('Murky Bubbling Fizzing Shimmering Glowing Bitter Sweet Smoky Clouded Pearlescent Viscous Volatile Sparkling Golden Inky Fragrant Pungent Effervescent Frothy Opaline'),
      potEffect: L('Haste Clarity Courage Slumber Invisibility Strength Flight Water-Breathing Warmth Night_Vision Silence Luck Fortune Forgetting Remembering Healing Mending Calm Fury Giant’s_Strength Feather_Fall True_Speech Swiftness Endurance Shadows Starlight'),
      tomeA: L('Codex Grimoire Treatise Compendium Almanac Bestiary Chronicle Lexicon Atlas Libram Folio Primer Catechism? Ledger Testament Book Manual Concordance Index Register'.replace(/\S+\?/g, '')),
      tomeTopic: L('Lesser_Wards Hidden_Doors Ash_and_Salt Stars_and_Shadows Tides Dreaming Bindings Small_Magics Unquiet_Spirits Moon_Phases Old_Roads True_Names Woven_Light Patient_Stones Weather_Witching Lost_Recipes Mirrors Bells_and_Echoes'),
      // projects
      prAdj: L('agile amber brave bright brisk calm clever cosmic crisp curious daring deft eager electric fancy fearless fluent frosty gentle giddy golden grand happy hidden honest humble jolly keen kind lively lucid lucky mellow merry mighty misty modest nimble noble patient plucky polished proud quick quiet radiant rapid ready silent silver sleek smooth snowy spry steady stellar stoic sturdy sunny swift tidy tranquil trusty vivid warm wise witty young zany zealous zen'),
      prAnimal: L('aardvark albatross alpaca antelope armadillo badger barracuda bat beaver bison bobcat buffalo camel capybara caribou cheetah chinchilla cobra condor cormorant coyote crane cricket crow dingo dolphin dove dragonfly eagle egret elk emu falcon ferret finch flamingo fox gazelle gecko gibbon giraffe gopher grouse gull hamster hare hawk hedgehog heron hippo hornet hummingbird ibex ibis iguana impala jackal jaguar jay kangaroo kestrel kingfisher kiwi koala kudu lemur leopard lion llama lobster lynx macaw magpie mallard manatee marmot meerkat mink mole mongoose moose narwhal newt nightingale ocelot octopus okapi orca oriole osprey ostrich otter owl panda panther parrot pelican penguin pheasant pika platypus porcupine possum puffin puma quail quokka rabbit raccoon raven reindeer robin salamander sandpiper seal shark sparrow squid squirrel starling stingray stork swallow swan swift tapir tern tiger toucan turtle viper vulture wallaby walrus warbler weasel whale wolf wolverine wombat woodpecker wren yak zebra'),
      prColor: L('amber azure beige black blue bronze burgundy cerulean charcoal cobalt copper coral crimson cyan ebony emerald gold gray indigo ivory jade lavender lilac magenta maroon mauve mint navy ochre olive onyx orange peach pearl periwinkle pink plum rose ruby rust saffron sage salmon scarlet sepia sienna silver slate tan teal topaz turquoise umber vermilion violet white'),
      prCreature: L('griffin phoenix wyvern basilisk kraken sphinx hydra pegasus unicorn manticore chimera dragon serpent leviathan golem sprite pixie nymph satyr centaur minotaur selkie kitsune roc thunderbird yeti wisp wraith djinn'),
      prOpNoun: L('Anvil Lantern Bramble Keystone Driftwood Overture Tailwind Lighthouse Paper_Moon Foxglove Quicksilver Harvest Monsoon Snowdrop Starling Glasswing Bluebird Ironbark Nightjar Sandcastle Clockwork Tidewater Brightwater Kingfisher Wildfire Longbow Crossroads Cornerstone Moonshot Sunrise Midnight Atlas Bellwether Firefly Windmill Riverbend Copperhead Watchtower'),
      prStar: L('Alpha Beta Gamma Delta Epsilon Zeta Eta Theta Iota Kappa Lambda Sigma Tau Upsilon Phi Omega'),
      prSpace: L('Perihelion Aphelion Zenith Nadir Equinox Solstice Parallax Meridian Nebula Pulsar Quasar Corona Eclipse Halo Orbit Horizon Apogee Perigee Umbra Penumbra Aurora Comet Meteor Nova Vega Lyra Draco Cygnus Orion Polaris'),
      prNature: L('meadow harbor canyon glacier tundra prairie delta lagoon summit ridge valley grove orchard thicket marsh fjord dune cove reef isle brook spring cascade estuary steppe mesa bluff knoll glade fen moor'),
      // usernames
      hAdj: L('silent quiet lucky happy sleepy salty spicy cosmic hidden secret mighty tiny little epic swift sneaky rapid frozen burning dark bright shadow golden silver crimson toxic hyper ultra mega neon chill lazy clever wild brave grumpy fuzzy cozy dreamy misty moody'),
      hNoun: L('fox wolf otter panda tiger dragon raven falcon viper phoenix ghost ninja pirate wizard knight ranger rogue pixel byte comet nova storm blaze frost ember shadow echo spark bolt orbit rocket taco waffle muffin noodle pickle biscuit penguin koala llama badger moose turtle sloth goose duck owl moth bee'),
      hCozy: L('moss fern maple willow honey clover juniper sage thistle meadow cloud rain fog dew moon star tea cocoa biscuit plum peach cherry lemon fig acorn pine cedar linen velvet ink paper candle lantern wool quilt pebble river tide shell'),
      hCozy2: L('and.ink and.tea and.honey garden notes diaries letters daydreams tales loops corner nook house cottage studio journal fields hours mornings evenings club co'),
      hCute: L('bunbun pompom momo kiki lulu coco mimi bibi fifi jojo riri zuzu nunu mochimochi pipsqueak bunnybun teacake honeybun sugarplum buttercup dumpling sweetpea'),
      hTitle: L('lord lady sir captain doctor professor agent mister miss king queen duke'),
      hTech: L('null void byte root kernel proxy daemon socket vector cipher glitch static pulse flux nova echo shard drift hex volt zero nyx onyx vanta mirage rift specter raven lynx cobalt carbon silicon quartz prism vapor haze smoke circuit relay signal phantom wraith ember chrome neon wire synth ghost rogue'),
      hTechTail: L('runner walker rider breaker hacker coder smith wright jack born kid hound fox wolf eye hand heart mind byte bit core'),
      epithet: L('the_Bold the_Quiet the_Tall the_Red the_Gray the_Wise the_Young the_Elder the_Fair the_Swift the_Unbowed the_Wanderer the_Lame? the_Stern the_Lucky the_Patient the_Kind the_Clever the_Generous the_Silent the_Restless the_Steadfast Ravenhair Longstride Ironhand Grayhand Brightblade Stormborn Oakheart Swiftfoot Wolfsbane? Frostbeard'.replace(/\S+\?/g, '')),
      dwClanA: L('Iron Stone Ember Granite Copper Deep Anvil Flint Coal Gold Silver Bronze Steel Rock Boulder Forge Hammer Axe Mithril? Ore Cinder Slate Marble Obsidian Thunder Frost Grim Strong Oak Ash'.replace(/\S+\?/g, '')),
      dwClanB: L('beard hammer forge delver helm shield fist brow mantle vein heart hand foot breaker mantle gut belly crag hold vault mallet anvil braid tusk tooth'),
      elfEpA: L('Moon Star Dawn Silver Mist Leaf Willow Sun River Wind Ash Thistle Fern Rain Frost Dusk Night Glimmer Bright Swift Still Gold Rose Dew Sky Brook Lark Cloud Song'),
      elfEpB: L('whisper song bough shade bloom brook light weaver walker runner dew leaf wind star vale glen veil thorn petal wing breeze fall'),
      // places
      plRoot: L('Ash Oak Elm Thorn Bram Hazel Alder Birch Willow Holly Fern Heath Moor Marsh Fen Brook Stone Rock Clay Chalk Flint Iron Salt Mill Kings Queens Bishops Abbots Market Long Broad Little Great High Low Old New Red White Black Green Gray Cold Wind Sun Moon Star Swan Crow Raven Hart Buck Fox Wolf Badger Otter Hawk Lark Wren Finch Honey Apple Cherry Barley Wheat Oat Rye Hay Flax Wool Sheep Cow Bull Horse Goat Ald Ber Brad Brig Bur Cal Cran Dun Ead Ful Gar Ham Har Ket Kil Lan Lid Mal Mar Nor Pen Rad Sel Shep Stan Tad Thur Ux Wal Wen Wex Whit Wyn Ather Brom Coln Dray Elm Fother Gil Hep Ick Kel Lox Mel Ock Ottle Pax Rush Sax Tib Ulver Wick'),
      plSuf: L('ford wick haven bury borough ton by thorpe stead mere field bridge dale holm port minster worth ley ham hurst combe den don wood well cliff gate stow wold bourne brook chester mouth ness shaw ridge stoke water marsh moor fell ing cott fold hithe sted burn hope wardine'),
      plPre: L('Upper Lower Great Little North South East West Old New Long Market Kings Nether Over High Church Bishops'),
      plLatin: L('Magna Parva Regis Abbots Episcopi Major Minor'),
      plEnd: L('End Cross Green Heath Hill Common Corner Bottom Hollow Gate Row'),
      fanSuf: L('dell mere reach hold spire fall keep crest haven gard holm vale wood ford hollow watch moor rest barrow fen'),
      fanAdj: L('Silver Dusk Frost Ember Ash Star Moon Raven Thorn Mist Storm Shadow Gold Iron Stone Glimmer Amber Bright Hollow Winter Summer Dawn Night Briar Wolf Dragon'),
      norSuf: L('vik heim fjord by stad dal holm nes havn berg lund sund vag gard fell strand'),
      desSuf: L('ara esh un ir azh eem ahn oum ad iya'),
      desFmt: L('Wells Sands Oasis Dunes Springs Gate Crossing Spires Bazaar Waystation'),
      regForm: L('Kingdom_of Duchy_of Principality_of Free_Cities_of Grand_Duchy_of Realm_of Protectorate_of Commonwealth_of Republic_of Marches_of Isles_of Province_of Empire_of Confederacy_of Holdfast_of Barony_of'),
      regSuf: L('ia and or mark land reach ar mor aria ium aine ovia esse wyn'),
      regLand: L('Reaches Marches Wastes Expanse Highlands Lowlands Steppes Shallows Wilds Barrens Moors Downs Hinterlands Fells Coast Shores Flats Basin Heartland Borderlands Uplands Fens'),
      regAdj: L('Red Gray White Black Golden Silver Amber Shattered Sunken Silent Burning Frozen Endless Broken Pale Verdant Ashen Hollow Northern Southern Eastern Western Outer Inner Far Near High Low Thousand_Lake Hundred_Hill Windward Leeward'),
      surveyCode: L('KX TRV KSS OGR HLX VSO DSC ARX NSR ORB KPL TES WRD LMS CSO PSR GLX ZTA'),
      planetTag: L('Prime Minor Major Secundus Tertius Reach Station Colony Outpost Haven Landing Deep'),
      starProper: L('Kesh Varro Thale Oriel Vesta? Cassen Ilmar Dresk Halyn Ombra Tavik Sorel Nimue? Quell Ardent Calder Morrow Velan Yssa Corvin'.replace(/\S+\?/g, '')),
      constRoot: L('Corvess Thal Vessar Orin Kaldr Melis Sarat Drax Ilmar Nymph Aster Cyl Lyr Taur Phaed Ser Vel Ophi Calyr Andr'),
      constSuf: L('ae is i orum idis ontis aris oris ae ae'),
      greek: L('Alpha Beta Gamma Delta Epsilon Zeta Eta Theta Iota Kappa Lambda Mu Nu Xi Omicron Pi Rho Sigma Tau Upsilon Phi Chi Psi Omega'),
      streetName: L('Willow Oak Elm Ash Maple Cedar Birch Hazel Holly Rowan Linden Juniper Laurel Chestnut Walnut Cherry Orchard Meadow Mill Church Chapel Market Bridge Station Castle Tower Abbey Priory Garden Park Forge Quarry Harbor Wharf Ferry Rope Bell Lantern Candle Silver Copper Tanner’s Cooper’s Chandler’s Fletcher’s Mason’s Weaver’s Baker’s Smith’s Potter’s Glover’s Miller’s Carter’s Thatcher’s Turner’s Dyer’s Saddler’s Bowyer’s Cobbler’s Brewer’s Vintner’s Spinner’s'),
      streetType: L('Street Lane Row Close Way Avenue Crescent Mews Terrace Court Hill Road Walk Alley Yard Square Place Gardens Grove Rise Drive Parade Passage Wynd Steps'),
      streetPre: L('Old New Upper Lower Little Great North South East West High Back Long'),
      riverFmt: L('River_% the_% %_Water %_Brook %_Run %_Creek %_Beck %_Burn the_Little_% the_Upper_%'),
      mtnFmt: L('Mount_% %_Peak the_%_Spires %_Crag %_Tor %_Pike %_Fell %_Horn %_Spire the_%_Range %_Ridge %_Summit %_Head %_Knoll'),
      mtnAdj: L('Gray White Black Red Storm Thunder Frost Cloud Eagle Raven Wind Iron Silver Broken Sleeping Old Bald Lonely Crooked Twin Sentinel Giant’s Widow’s Hermit’s Shepherd’s King’s Devil’s? Dragon’s Witch’s Bishop’s'.replace(/\S+\?/g, '')),
      mtnNoun: L('Tooth Chair Throne Crown Horn Anvil Spire Needle Fang Shoulder Brow Nose Knuckle Saddle Cradle Table Pulpit Steeple Lantern Beacon Helm Fist Spine'),
    };
    // fallback names for offline (and the cyber / company / handle generators): common US names,
    // in rough order of popularity (SSA and Census figures; public domain)
    var FALL = {
      F: L('Mary Patricia Jennifer Linda Elizabeth Barbara Susan Jessica Sarah Karen Lisa Nancy Betty Sandra Margaret Ashley Kimberly Emily Donna Michelle Carol Amanda Melissa Deborah Stephanie Dorothy Rebecca Sharon Laura Cynthia Amy Kathleen Angela Shirley Brenda Emma Anna Pamela Nicole Samantha Katherine Christine Helen Debra Rachel Carolyn Janet Maria Olivia Heather Diane Julie Joyce Victoria Ruth Virginia Lauren Kelly Christina Joan Evelyn Judith Andrea Hannah Megan Cheryl Jacqueline Martha Madison Teresa Gloria Sara Janice Ann Kathryn Abigail Sophia Frances Jean Alice Judy Isabella Julia Grace Amber Denise Danielle Marilyn Beverly Charlotte Natalie Theresa Diana Brittany Doris Kayla Alexis Lori Marie'),
      M: L('James Robert John Michael David William Richard Joseph Thomas Christopher Charles Daniel Matthew Anthony Mark Donald Steven Andrew Paul Joshua Kenneth Kevin Brian George Timothy Ronald Jason Edward Jeffrey Ryan Jacob Gary Nicholas Eric Jonathan Stephen Larry Justin Scott Brandon Benjamin Samuel Gregory Alexander Patrick Frank Raymond Jack Dennis Jerry Tyler Aaron Jose Adam Nathan Henry Zachary Douglas Peter Kyle Noah Ethan Jeremy Walter Christian Keith Roger Terry Austin Sean Gerald Carl Harold Dylan Arthur Lawrence Jordan Jesse Bryan Billy Bruce Gabriel Joe Logan Alan Juan Albert Willie Elijah Wayne Randy Vincent Mason Roy Ralph Bobby Russell Bradley Philip Eugene'),
      S: L('Smith Johnson Williams Brown Jones Garcia Miller Davis Rodriguez Martinez Hernandez Lopez Gonzalez Wilson Anderson Thomas Taylor Moore Jackson Martin Lee Perez Thompson White Harris Sanchez Clark Ramirez Lewis Robinson Walker Young Allen King Wright Scott Torres Nguyen Hill Flores Green Adams Nelson Baker Hall Rivera Campbell Mitchell Carter Roberts Gomez Phillips Evans Turner Diaz Parker Cruz Edwards Collins Reyes Stewart Morris Morales Murphy Cook Rogers Gutierrez Ortiz Morgan Cooper Peterson Bailey Reed Kelly Howard Ramos Kim Cox Ward Richardson Watson Brooks Chavez Wood James Bennett Gray Mendoza Ruiz Hughes Price Alvarez Castillo Sanders Patel Myers Long Ross Foster Jimenez Powell Jenkins Perry Russell Sullivan Bell Coleman Butler Henderson Barnes Gonzales Fisher Vasquez Simmons Romero Jordan Patterson Alexander Hamilton Graham Reynolds Griffin Wallace Moreno West Cole Hayes Bryant Herrera Gibson Ellis Tran Medina Aguilar Stevens Murray Ford Castro Marshall Owens Harrison Fernandez McDonald Woods Washington Kennedy Wells Vargas Henry Chen Freeman Webb Tucker Guzman Burns Crawford Olson Simpson Porter Hunter Gordon Mendez Silva Shaw Snyder Mason Dixon Munoz Hunt Hicks Holmes Palmer Wagner Black Robertson Boyd Rose Stone Salazar Fox Warren Mills Meyer Rice Schmidt Garza Daniels Ferguson Nichols Stephens Soto Weaver Ryan Gardner Payne Grant Dunn Kelley Spencer Hawkins Arnold Pierce Vazquez Hansen Peters Santos Hart Bradley Knight Elliott Cunningham Duncan Armstrong Hudson Carroll Lane Riley Andrews Alvarado Ray Delgado Berry Perkins Hoffman Johnston Matthews Pena Richards Contreras Willis Carpenter Lawrence Sandoval'),
    };
    // common diminutives (a fact list; spelled out here)
    var NICK = {};
    ('Robert:Bob,Bobby,Rob,Robbie|William:Will,Bill,Billy,Liam|Elizabeth:Liz,Beth,Lizzie,Eliza,Betty|Margaret:Maggie,Peggy,Meg,Greta|Katherine:Kate,Kathy,Katie|Catherine:Kate,Cathy,Cat|' +
      'James:Jim,Jimmy,Jamie|John:Johnny,Jack|Michael:Mike,Mikey,Mick|Richard:Rick,Ricky,Dick?|Joseph:Joe,Joey|Thomas:Tom,Tommy|Charles:Charlie,Chuck,Chaz|Daniel:Dan,Danny|Matthew:Matt|Anthony:Tony|' +
      'Edward:Ed,Eddie,Ned,Ted|Andrew:Andy,Drew|Christopher:Chris,Kit|Nicholas:Nick,Nicky|Benjamin:Ben,Benji|Samuel:Sam,Sammy|Alexander:Alex,Xander,Sasha|Jonathan:Jon,Jonny|Timothy:Tim,Timmy|' +
      'Theodore:Theo,Ted,Teddy|Frederick:Fred,Freddie|Henry:Hank,Harry|Harold:Hal,Harry|Lawrence:Larry|Gerald:Gerry|Raymond:Ray|Ronald:Ron,Ronnie|Donald:Don,Donnie|Kenneth:Ken,Kenny|Patrick:Pat,Paddy|' +
      'Peter:Pete|Stephen:Steve|Steven:Steve|Gregory:Greg|Douglas:Doug|Zachary:Zach|Jacob:Jake|Joshua:Josh|Nathaniel:Nate,Nat|Nathan:Nate|Gabriel:Gabe|Vincent:Vince,Vinny|Walter:Walt,Wally|Albert:Al,Bert|' +
      'Arthur:Art,Artie|Eugene:Gene|Leonard:Leo,Lenny|Francis:Frank,Frankie|Franklin:Frank|Louis:Lou|Philip:Phil|Russell:Russ|Augustus:Gus|Montgomery:Monty|Maximilian:Max|Oliver:Ollie|Abraham:Abe|' +
      'Mary:Molly,Polly,Mae|Patricia:Pat,Patty,Trish|Jennifer:Jen,Jenny|Susan:Sue,Suzy|Barbara:Barb,Babs|Deborah:Deb,Debbie|Dorothy:Dot,Dottie|Rebecca:Becky,Becca|Cynthia:Cindy|Kathleen:Kathy,Kat|' +
      'Pamela:Pam|Christine:Chris,Chrissy|Christina:Tina,Chris|Victoria:Vicky,Tori|Virginia:Ginny|Judith:Judy|Teresa:Tess,Terry|Theresa:Tess,Tessa|Frances:Fran,Frankie|Abigail:Abby|Samantha:Sam,Sammy|' +
      'Alexandra:Alex,Sasha,Lexie|Josephine:Jo,Josie|Penelope:Penny|Eleanor:Ellie,Nell,Nora|Helen:Nell|Florence:Flo|Matilda:Tilly|Harriet:Hattie|Henrietta:Etta,Hettie|Wilhelmina:Mina,Willa|Charlotte:Lottie,Charlie|' +
      'Isabella:Bella,Izzy|Isabel:Izzy,Bel|Gabrielle:Gabby|Jacqueline:Jackie|Madeline:Maddie|Madison:Maddie|Natalie:Nat|Olivia:Liv,Livvy|Sophia:Sophie|Allison:Ally|Valerie:Val|Beatrice:Bea,Trixie|' +
      'Rosemary:Rosie|Rosalind:Ros,Roz|Louisa:Lou|Louise:Lou|Antoinette:Toni|Evelyn:Evie|Caroline:Carrie|Cassandra:Cass,Cassie|Veronica:Ronnie|Winifred:Winnie|Gwendolyn:Gwen|Agnes:Aggie|Ann:Annie|Anna:Annie')
      .split('|').forEach(function (e) { var p = e.split(':'); NICK[p[0]] = p[1].split(',').filter(function (n) { return n.slice(-1) !== '?'; }); });
    var NICK_EPI = L('Ace Red Doc Lucky Slim Sunny Scout Bear Sparky Smokey Kid Tiny Rusty Flash Pepper Buzz Dash Sketch Boots Patch Jinx Sugar Champ');
    var NICK_EPI_SX = { M: L('Bud Skip Dutch Moose Duke Chief Lefty Hawk Butch Sonny'), F: L('Penny Birdie Cricket Pip Dot Dolly Goldie Peaches Missy Lulu') };

    // ---- real-name data (namegen-data.txt) -----------------------------------------------
    function ppm(L0) { return L0 ? Math.pow(2, (L0 - 2) / 2) : 0; }
    function decodeData(text) {
      var D = { decades: [], F: { names: [], lv: null }, M: { names: [], lv: null }, S: { names: [], lv: [] }, ok: true, tables: {} };
      var sec = null, rows = { F: [], M: [] }, lines = String(text || '').split(/\r?\n/);
      for (var i = 0; i < lines.length; i++) {
        var ln = lines[i];
        if (!ln || ln.charAt(0) === '#') continue;
        if (ln.charAt(0) === '@') {
          var tag = ln.slice(1, 2);
          if (tag === 'D') D.decades = ln.slice(3).split(' ').map(Number);
          sec = tag;
          continue;
        }
        if (sec === 'F' || sec === 'M') {
          var sp = ln.indexOf(' ');
          if (sp < 2) continue;
          D[sec].names.push(ln.slice(0, sp));
          rows[sec].push(ln.slice(sp + 1));
        } else if (sec === 'S') {
          var parts = ln.split(' '), lv = parseInt(parts[0], 36);
          for (var j = 1; j < parts.length; j++) if (parts[j]) { D.S.names.push(parts[j].replace(/'/g, '’')); D.S.lv.push(lv); }
        }
      }
      var nd = D.decades.length;
      ['F', 'M'].forEach(function (sx) {
        var r = rows[sx], lv = new Uint8Array(r.length * nd);
        for (var a = 0; a < r.length; a++) for (var d = 0; d < nd; d++) lv[a * nd + d] = parseInt(r[a].charAt(d), 36) || 0;
        D[sx].lv = lv;
        D[sx].index = {};
        D[sx].names.forEach(function (n, k) { D[sx].index[n] = k; });
      });
      if (!D.F.names.length || !D.M.names.length || !D.S.names.length || !nd) D.ok = false;
      return D;
    }
    function fallbackData() {
      var D = { decades: [], F: { names: FALL.F, lv: null, index: {} }, M: { names: FALL.M, lv: null, index: {} }, S: { names: FALL.S, lv: null }, ok: true, fallback: true, tables: {} };
      return D;
    }
    // a given name's popularity in an era (decade index, or -1 for all eras)
    function share(D, sx, k, era) {
      if (!D[sx].lv) return 1 / (1 + k * 0.08);                     // fallback: Zipf-like by rank
      var nd = D.decades.length, base = k * nd;
      if (era >= 0) return ppm(D[sx].lv[base + era]);
      var s = 0;
      for (var d = 0; d < nd; d++) s += ppm(D[sx].lv[base + d]);
      return s / nd;
    }
    function peakDecade(D, sx, k) {
      if (!D[sx].lv) return -1;
      var nd = D.decades.length, best = -1, bv = 0;
      for (var d = 0; d < nd; d++) { var v = D[sx].lv[k * nd + d]; if (v > bv) { bv = v; best = d; } }
      return best;
    }
    var ERA_FLOOR = 4;   // babies per million: below this a name was too rare that decade to read as “of” it
    function rarityExp(r) { r = Math.max(0, Math.min(100, +r || 0)) / 100; return 1 - 1.45 * r; }
    // weighted table of given names for sex F / M / U(nisex), era and rarity (cached)
    function givenTable(D, sx, era, rarity, starts) {
      var key = sx + '|' + era + '|' + rarity + '|' + (starts || '');
      if (D.tables[key]) return D.tables[key];
      var ex = rarityExp(rarity), items = [], w = [], pre = starts ? fold(starts) : '';
      function add(name, s) {
        if (!(s > 0)) return;
        if (pre && fold(name).indexOf(pre) !== 0) return;
        items.push(name); w.push(Math.pow(s, ex));
      }
      if (sx === 'U') {
        D.F.names.forEach(function (n, k) {
          var km = D.M.index[n];
          if (km == null) return;
          var f = share(D, 'F', k, era), m = share(D, 'M', km, era), lo = Math.min(f, m), hi = Math.max(f, m);
          if (hi > 0 && lo / hi >= 0.2) add(n, f + m);
        });
      } else {
        var other = D[sx === 'F' ? 'M' : 'F'];
        D[sx].names.forEach(function (n, k) {
          var v = share(D, sx, k, era), ko = other.index[n];
          if (D[sx].lv && era >= 0 && v < ERA_FLOOR) return;                  // barely used that decade
          if (ko != null && share(D, sx === 'F' ? 'M' : 'F', ko, era) > 3 * v) return;   // mostly the other sex's name
          add(n, v);
        });
      }
      var tb = cumTable(items, w);
      D.tables[key] = tb;
      return tb;
    }
    function surnameTable(D, rarity, starts) {
      var key = 'S|' + rarity + '|' + (starts || '');
      if (D.tables[key]) return D.tables[key];
      var ex = rarityExp(rarity), items = [], w = [], pre = starts ? fold(starts) : '';
      D.S.names.forEach(function (n, k) {
        if (pre && fold(n).replace(/’/g, '').indexOf(pre) !== 0) return;
        var s = D.S.lv ? ppm(D.S.lv[k]) : 1 / (1 + k * 0.05);
        items.push(n); w.push(Math.pow(s, ex));
      });
      var tb = cumTable(items, w);
      D.tables[key] = tb;
      return tb;
    }
    function isUnisex(D, name, era) {
      var kf = D.F.index[name], km = D.M.index[name];
      if (kf == null || km == null) return false;
      var f = share(D, 'F', kf, era), m = share(D, 'M', km, era), lo = Math.min(f, m), hi = Math.max(f, m);
      return hi > 0 && lo / hi >= 0.2;
    }

    // ---- generation context -----------------------------------------------------------------
    function Part(k, l, v, inv, src) { return { k: k, l: l, v: v, inv: !!inv, src: src || '' }; }
    function Ctx(rng, spec, gen, data) {
      this.rng = rng; this.spec = spec; this.gen = gen; this.data = data;
      this.o = spec.opts || {}; this.f = spec.filters || {}; this.lock = spec.locks || {}; this.like = spec.like || {};
      this.styleId = spec.style;
    }
    Ctx.prototype.pick = function (src) { return this.rng.pick(W[src]); };
    // a word-bank part · lead: this part starts the main name (gets the "starts with" filter)
    Ctx.prototype.word = function (k, l, src, lead, list) {
      if (own(this.lock, k)) return Part(k, l, this.lock[k], false, src);
      var arr = list || W[src], rng = this.rng, v;
      if (own(this.like, k)) {
        var old = this.like[k], same = arr.filter(function (x) { return x !== old && x.charAt(0) === old.charAt(0); });
        var pool = same.length && rng.next() < 0.5 ? same : arr.filter(function (x) { return x !== old; });
        v = pool.length ? rng.pick(pool) : old;
      } else if (lead && this.f.starts) {
        var pre = fold(this.f.starts), m = arr.filter(function (x) { var fx = fold(x); return fx.indexOf(pre) === 0 || (pre.indexOf(fx) === 0 && pre.length > fx.length); });
        v = m.length ? rng.pick(m) : rng.pick(arr);
      } else v = rng.pick(arr);
      return Part(k, l, v, false, src);
    };
    // an invented-word part in a style
    Ctx.prototype.inv = function (k, l, stId, lead, o) {
      if (own(this.lock, k)) return Part(k, l, this.lock[k], true, stId);
      o = o || {};
      var st = ST[stId], f = this.f, opt = {
        _: 0,
        gender: o.gender, engine: o.engine || this.o.engine, maxLen: o.maxLen || 12,
        starts: lead ? f.starts : '', contains: lead ? f.contains : '',
        sylMin: lead ? f.sylMin : o.sylMin, sylMax: lead ? f.sylMax : o.sylMax,
        like: own(this.like, k) ? this.like[k] : '',
      };
      if (o.sylMax && (!opt.sylMax || opt.sylMax > o.sylMax)) opt.sylMax = o.sylMax;
      if (!opt.sylMax && !(lead && f.sylMin > 4)) opt.sylMax = 4;
      var v = invent(this.rng, st, opt);
      return v ? Part(k, l, v, true, stId) : null;
    };
    Ctx.prototype.fixed = function (k, l, v, inv) { return Part(k, l, own(this.lock, k) ? this.lock[k] : v, inv); };

    function joinSeq(seq) { return seq.map(function (x) { return typeof x === 'string' ? x : x.v; }).join(''); }
    function anyNull(seq) { for (var i = 0; i < seq.length; i++) if (seq[i] == null || (typeof seq[i] === 'object' && !seq[i].v)) return true; return false; }
    function A(n) { return /^[aeiou]/i.test(n) ? 'an' : 'a'; }
    function roman(n) { return ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][n] || String(n); }
    function joinCompound(a, b) {
      var x = a, y = b;
      if (x.slice(-1).toLowerCase() === y.charAt(0).toLowerCase() && /[hwyjqvx]/i.test(y.charAt(0))) y = y.slice(1);
      if (/e$/i.test(x) && /^[aeiouy]/i.test(y)) x = x.slice(0, -1);
      if (/(.)\1$/i.test(x) && x.slice(-1).toLowerCase() === y.charAt(0).toLowerCase()) y = y.slice(1);
      return x + y.toLowerCase();
    }

    // ---- generators ----------------------------------------------------------------------------
    // Each make(c) returns { seq: [string | Part], lead: <key of the lead part>, ... } or null.
    var ERAS = ['any', '1880', '1890', '1900', '1910', '1920', '1930', '1940', '1950', '1960', '1970', '1980', '1990', '2000', '2010'];
    var GENS = [
      {
        id: 'people', label: 'People', icon: '👤', needsData: true, syl: true,
        styles: [{ id: 'real', label: 'Real-world' }],
        opts: [
          { k: 'sex', l: 'Sex', t: 'seg', d: 'any', o: [['any', 'Any'], ['F', 'Female'], ['M', 'Male'], ['U', 'Unisex']] },
          { k: 'era', l: 'Era', t: 'select', d: 'any', o: ERAS.map(function (e) { return [e, e === 'any' ? 'Any era' : e + 's']; }) },
          { k: 'fmt', l: 'Format', t: 'select', d: 'fl', o: [['fl', 'First Last'], ['fil', 'First M. Last'], ['fml', 'First Middle Last'], ['f', 'First name only'], ['l', 'Last name only']] },
          { k: 'rare', l: 'Rarity', t: 'range', d: 15, min: 0, max: 100, lo: 'Common', hi: 'Unusual' },
          { k: 'nick', l: 'Nicknames', t: 'toggle', d: false },
        ],
        make: function (c) {
          var D = c.data, o = c.o, rng = c.rng;
          if (!D) return null;
          var era = o.era && o.era !== 'any' && D.decades.length ? D.decades.indexOf(+o.era) : -1;
          var sx = o.sex === 'F' || o.sex === 'M' || o.sex === 'U' ? o.sex : (rng.next() < 0.5 ? 'F' : 'M');
          if (sx === 'U' && D.fallback) sx = rng.next() < 0.5 ? 'F' : 'M';
          var fmt = o.fmt || 'fl', seq = [], first = null, lead = 'first';
          function given(k, l, lead0, avoid) {
            if (own(c.lock, k)) return Part(k, l, c.lock[k]);
            var tb, v;
            if (own(c.like, k)) {
              var old = c.like[k];
              tb = givenTable(D, sx, era, o.rare, rng.next() < 0.6 ? old.charAt(0) : '');
              for (var t = 0; t < 8 && (!v || v === old); t++) v = tb.t ? pickT(rng, tb) : null;
            } else {
              tb = givenTable(D, sx, era, o.rare, lead0 ? c.f.starts : '');
              if (!tb.t) return null;
              for (var t2 = 0; t2 < 6 && (!v || v === avoid); t2++) v = pickT(rng, tb);
            }
            return v ? Part(k, l, v) : null;
          }
          function surname(lead0) {
            if (own(c.lock, 'last')) return Part('last', 'Last', c.lock.last);
            var old = own(c.like, 'last') ? c.like.last : '', v;
            var tb = surnameTable(D, o.rare, old ? (rng.next() < 0.6 ? old.charAt(0) : '') : lead0 ? c.f.starts : '');
            if (!tb.t) return null;
            for (var t = 0; t < 8 && (!v || v === old); t++) v = pickT(rng, tb);
            return Part('last', 'Last', v);
          }
          if (fmt !== 'l') {
            first = given('first', 'First', true);
            if (!first) return null;
            seq.push(first);
            if (o.nick) {
              var nk = own(c.lock, 'nick') ? c.lock.nick : null;
              if (!nk) {
                var list = NICK[first.v];
                var epi = NICK_EPI_SX[sx] ? NICK_EPI.concat(NICK_EPI_SX[sx]) : NICK_EPI;
                nk = list && rng.next() < 0.75 ? rng.pick(list) : rng.next() < 0.5 ? rng.pick(epi) : null;
              }
              if (nk) seq.push(' “', Part('nick', 'Nickname', nk), '”');
            }
            if (fmt === 'fil' || fmt === 'fml') {
              var mid = given('middle', 'Middle', false, first.v);
              if (!mid) return null;
              if (fmt === 'fil') mid = Part('middle', 'Initial', mid.v.charAt(0) + '.');
              seq.push(' ', mid);
            }
          } else lead = 'last';
          if (fmt !== 'f') {
            var last = surname(fmt === 'l');
            if (!last) return null;
            seq.push(' ', last);
          }
          var meta = '';
          if (first && !D.fallback) {
            var k0 = sx === 'U' ? D.F.index[first.v] : D[sx].index[first.v], s0 = sx === 'U' ? 'F' : sx;
            if (sx === 'U' && k0 == null) { k0 = D.M.index[first.v]; s0 = 'M'; }
            var pk = k0 != null ? peakDecade(D, s0, k0) : -1;
            meta = (sx === 'F' ? 'Female' : sx === 'M' ? 'Male' : 'Unisex') + (pk >= 0 ? ' · peaked in the ' + D.decades[pk] + 's' : '');
          } else if (first) meta = sx === 'F' ? 'Female' : sx === 'M' ? 'Male' : 'Unisex';
          return { seq: seq, lead: lead, meta: meta, type: 'Person' + (era >= 0 ? ' · ' + D.decades[era] + 's' : '') };
        },
      },
      {
        id: 'fantasy', label: 'Fantasy', icon: '🧝', syl: true,
        styles: STYLE_IDS.map(function (s) { return { id: s, label: ST[s].label }; }).concat([{ id: 'cyber', label: 'Cyber' }]),
        opts: [
          { k: 'gender', l: 'Feel', t: 'seg', d: 'n', o: [['n', 'Any'], ['f', 'Feminine'], ['m', 'Masculine']], hideFor: ['alien', 'cyber'] },
          { k: 'fam', l: 'Family name', t: 'seg', d: 'none', o: [['none', 'None'], ['fam', 'Family'], ['epi', 'Epithet']] },
          { k: 'engine', l: 'Engine', t: 'seg', d: 'mix', o: [['mix', 'Mixed'], ['grammar', 'Syllables'], ['markov', 'Markov']], hideFor: ['cyber'] },
        ],
        make: function (c) {
          var s = c.styleId, rng = c.rng, o = c.o, set0 = (o.gender === 'f' || o.gender === 'm') && !!ST[s] && !!ST[s].feel, g = set0 ? o.gender : (rng.next() < 0.5 ? 'f' : 'm');
          if (s === 'cyber') return cyberPerson(c);
          var given = c.inv('given', 'Given', s, true, { gender: g });
          if (!given) return null;
          var feel = set0 ? g : feelOf(given.v, ST[s]);
          if (feel) g = feel;
          var seq = [given], fam = o.fam || 'none';
          if (fam === 'fam') {
            var p = null;
            if (s === 'elvish') p = c.inv('family', 'Family', s, false, { gender: 'n', sylMax: 4 });
            else if (s === 'dwarvish') {
              if (own(c.lock, 'family')) p = Part('family', 'Clan', c.lock.family);
              else p = Part('family', 'Clan', joinCompound(c.pick('dwClanA'), c.pick('dwClanB')), false, 'dwClan');
            } else if (s === 'nordic') {
              if (own(c.lock, 'family')) p = Part('family', 'Patronymic', c.lock.family);
              else {
                var father = invent(rng, ST.nordic, { gender: 'm', sylMax: 2, maxLen: 8 });
                if (father) p = Part('family', 'Patronymic', father.replace(/(s)$/i, '') + (g === 'f' ? 'sdottir' : 'sson'), true, 'nordic');
              }
            } else if (s === 'desert') { seq.push(' of '); p = c.inv('family', 'Home', 'desert', false, { gender: 'n', sylMax: 3 }); }
            else if (s === 'imperial') {
              if (own(c.lock, 'family')) p = Part('family', 'Family', c.lock.family);
              else {
                var root = invent(rng, ST.imperial, { gender: 'n', sylMax: 2, maxLen: 8 });
                if (root) p = Part('family', 'Family', root.replace(/(us|ius|ia|a|o|is|ix|en|an|or|ex|ax|[aeiou])$/i, '') + (g === 'f' ? 'ia' : 'ius'), true, 'imperial');
              }
            } else if (s === 'alien') { seq.push(' of Hive '); p = c.inv('family', 'Hive', 'alien', false, { sylMax: 2 }); }
            if (!p || !p.v) return null;
            if (s !== 'desert' && s !== 'alien') seq.push(' ');
            seq.push(p);
          } else if (fam === 'epi') {
            var e = null;
            if (s === 'elvish') e = own(c.lock, 'epithet') ? Part('epithet', 'Epithet', c.lock.epithet) : Part('epithet', 'Epithet', joinCompound(c.pick('elfEpA'), c.pick('elfEpB')), false, 'elfEp');
            else if (s === 'dwarvish') e = own(c.lock, 'epithet') ? Part('epithet', 'Epithet', c.lock.epithet) : Part('epithet', 'Epithet', joinCompound(c.pick('dwClanA'), c.pick('dwClanB')), false, 'dwClan');
            else e = c.word('epithet', 'Epithet', 'epithet');
            seq.push(' ', e);
          }
          if (s === 'imperial' && fam === 'fam' && rng.next() < 0.5) {
            var cog = c.inv('cognomen', 'Cognomen', 'imperial', false, { gender: g, sylMax: 2 });
            if (cog) seq.push(' ', cog);
          }
          return { seq: seq, lead: 'given', type: 'Fantasy · ' + labelOf('fantasy', s), meta: feel === 'f' ? 'Feminine' : feel === 'm' ? 'Masculine' : '' };
        },
      },
      {
        id: 'place', label: 'Places', icon: '🏰', syl: true,
        styles: [{ id: 'town', label: 'Towns' }, { id: 'region', label: 'Realms' }, { id: 'planet', label: 'Planets' }, { id: 'star', label: 'Star systems' },
          { id: 'street', label: 'Streets' }, { id: 'river', label: 'Rivers' }, { id: 'mountain', label: 'Mountains' }],
        opts: [
          { k: 'flavor', l: 'Flavor', t: 'seg', d: 'english', o: [['english', 'English'], ['fantasy', 'Fantasy'], ['nordic', 'Nordic'], ['desert', 'Desert']], showFor: ['town', 'region', 'river', 'mountain'] },
          { k: 'code', l: 'Catalog code', t: 'toggle', d: true, showFor: ['planet', 'star'] },
        ],
        make: function (c) { return PLACE[c.styleId] ? PLACE[c.styleId](c) : null; },
      },
      {
        id: 'tavern', label: 'Taverns', icon: '🍺',
        styles: [{ id: 'classic', label: 'Classic' }, { id: 'whimsy', label: 'Whimsical' }, { id: 'seedy', label: 'Seedy' }, { id: 'fancy', label: 'Fancy' }, { id: 'scifi', label: 'Sci-fi' }],
        opts: [],
        make: function (c) {
          var s = c.styleId, r = c.rng.next(), A0, N0;
          if (s === 'whimsy') {
            if (r < 0.75) return { seq: ['The ', c.word('adj', 'Adjective', 'tavWhimAdj', true), ' ', c.word('noun', 'Noun', 'tavWhimNoun')] };
            return { seq: ['The ', c.word('noun', 'Noun', 'tavWhimNoun', true), ' & ', c.word('noun2', 'Noun', 'tavWhimNoun')] };
          }
          if (s === 'seedy') {
            if (r < 0.6) return { seq: ['The ', c.word('adj', 'Adjective', 'tavSeedyAdj', true), ' ', c.word('noun', 'Noun', 'tavSeedyNoun')] };
            if (r < 0.8) return { seq: ['The ', c.word('noun', 'Noun', 'tavSeedyNoun', true), ' & ', c.word('noun2', 'Noun', 'tavSeedyNoun')] };
            return { seq: [c.word('noun', 'Noun', 'tavSeedyNoun', true), '’s ', c.word('place', 'Kind', 'tavPlace', false, L('Dregs Den Hole Pit Last_Chance Cellar Corner Hideout Bolt-Hole Flop'))] };
          }
          if (s === 'fancy') {
            if (r < 0.4) return { seq: ['The ', c.word('adj', 'Adjective', 'tavFancyAdj', true), ' ', c.word('noun', 'Noun', 'tavFancyNoun')] };
            if (r < 0.7) return { seq: ['The ', c.word('noun', 'Noun', 'tavFancyNoun', true), ' & ', c.word('noun2', 'Noun', 'tavFancyNoun')] };
            A0 = surnameOf(c, 'owner', true);
            return A0 ? { seq: ['The ', A0, ' ', c.word('place', 'Kind', '', false, L('Hotel House Arms Rooms Lodge Inn Club Grand'))] } : null;
          }
          if (s === 'scifi') {
            if (r < 0.45) return { seq: ['The ', c.word('adj', 'Adjective', 'tavSciAdj', true), ' ', c.word('noun', 'Noun', 'tavSciNoun')] };
            if (r < 0.75) return { seq: [c.word('noun', 'Noun', 'tavSciNoun', true), ' ', c.word('place', 'Kind', 'tavSciPlace')] };
            var num = c.fixed('num', 'Number', String(c.rng.pick([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 19, 42, 77, 99]) ));
            return { seq: [c.word('noun', 'Noun', 'tavSciNoun', true), ' ', num, ' ', c.word('place', 'Kind', 'tavSciPlace')] };
          }
          // classic
          if (r < 0.45) return { seq: ['The ', c.word('adj', 'Adjective', 'tavAdj', true), ' ', c.word('noun', 'Noun', 'tavNoun')] };
          if (r < 0.65) return { seq: ['The ', c.word('noun', 'Noun', 'tavNoun', true), ' & ', c.word('noun2', 'Noun', 'tavNoun')] };
          if (r < 0.77) return { seq: ['The ', c.word('num', 'Number', '', true, L('Two Three Four Five Six Seven Nine Twelve')), ' ', c.word('nouns', 'Things', 'tavNouns')] };
          if (r < 0.9) { N0 = c.word('noun', 'Noun', 'tavNoun', true); return { seq: ['The ', N0, '’s ', c.word('place', 'Kind', 'tavPlace')] }; }
          A0 = surnameOf(c, 'owner', true);
          return A0 ? { seq: [A0, '’s ', c.word('place', 'Kind', 'tavPlace')] } : null;
        },
      },
      {
        id: 'ship', label: 'Ships', icon: '⛵',
        styles: [{ id: 'naval', label: 'Naval' }, { id: 'merchant', label: 'Merchant' }, { id: 'pirate', label: 'Pirate' }, { id: 'starship', label: 'Starship' }, { id: 'mind', label: 'Ship minds' }],
        opts: [{ k: 'prefix', l: 'Prefix', t: 'toggle', d: true, showFor: ['starship'] }, { k: 'reg', l: 'Registry no.', t: 'toggle', d: false, showFor: ['starship'] }],
        make: function (c) {
          var s = c.styleId, r = c.rng.next(), rng = c.rng, seq;
          if (s === 'naval') {
            if (r < 0.55) seq = [c.word('name', 'Name', 'navalVirtue', true)];
            else if (r < 0.75) { var fn = c.word('person', 'Person', 'shipFem', false); seq = [c.word('title', 'Title', 'navalTitle', true), ' ', fn]; }
            else if (r < 0.9) seq = [c.word('adj', 'Adjective', 'shipAdj', true), ' ', c.word('name', 'Name', 'navalVirtue')];
            else { var t0 = PLACE.town(c, true); if (!t0) return null; seq = t0.seq; }
            return { seq: seq };
          }
          if (s === 'merchant') {
            if (r < 0.3) seq = [c.word('person', 'Name', 'shipFem', true), ' ', c.word('person2', 'Name', 'shipFem')];
            else if (r < 0.6) seq = [c.word('adj', 'Adjective', 'shipAdj', true), ' ', c.word('noun', 'Noun', 'shipNoun')];
            else if (r < 0.75) { var sn = surnameOf(c, 'owner', true); if (!sn) return null; seq = [sn, '’s ', c.word('noun', 'Noun', '', false, L('Pride Fortune Promise Venture Luck Folly Hope Daughter Bounty'))]; }
            else if (r < 0.88) { var tw = PLACE.town(c, false); if (!tw) return null; seq = [c.word('noun', 'Noun', '', true, L('Pride Star Rose Pearl Belle Spirit Queen Maid Lady')), ' of '].concat(tw.seq); }
            else seq = ['Sea ', c.word('noun', 'Noun', 'shipNoun', true)];
            return { seq: seq };
          }
          if (s === 'pirate') {
            if (r < 0.55) seq = [c.word('adj', 'Adjective', 'pirAdj', true), ' ', c.word('noun', 'Noun', 'pirNoun')];
            else if (r < 0.75) seq = [c.word('noun', 'Noun', 'pirNoun', true), '’s ', c.word('tail', 'Noun', '', false, L('Revenge Ransom Grin Folly Curse Bargain Wake Due Luck Reckoning Spite'))];
            else if (r < 0.9) seq = [c.word('title', 'Title', '', true, L('Queen Lady Captain Mother Widow Old Sister')), ' ', c.word('person', 'Name', 'shipFem'), '’s ', c.word('tail', 'Noun', '', false, L('Revenge Ransom Folly Curse Bargain Lament Laughter Teeth'))];
            else seq = ['The ', c.word('adj', 'Adjective', 'pirAdj', true), ' ', c.word('noun', 'Noun', 'pirNoun')];
            return { seq: seq };
          }
          if (s === 'mind') {
            var forms = [
              function () { return [c.word('adv', 'Adverb', 'mindAdv', true), ' ', c.word('adj', 'Adjective', 'mindAdj')]; },
              function () { return [c.word('noun', 'Noun', 'mindNoun', true), ' Is a Strong Word']; },
              function () { return ['Not Entirely ', c.word('adj', 'Adjective', 'mindAdj', true)]; },
              function () { return ['Ask Me About the ', c.word('noun', 'Noun', 'mindNoun', true)]; },
              function () { return [c.word('noun', 'Noun', 'mindNoun', true), ' Without ', c.word('noun2', 'Noun', 'mindNoun')]; },
              function () { return ['In Fairness, the ', c.word('noun', 'Noun', 'mindNoun', true)]; },
              function () { return ['Sorry About the ', c.word('noun', 'Noun', 'mindNoun', true)]; },
              function () { return ['I Was ', c.word('adj', 'Adjective', 'mindAdj', true), ' Once']; },
              function () { return ['A Brief Note on ', c.word('noun', 'Noun', 'mindNoun', true)]; },
              function () { return [c.word('adv', 'Adverb', 'mindAdv', true), ' Ignoring the ', c.word('noun', 'Noun', 'mindNoun')]; },
            ];
            return { seq: rng.pick(forms)() };
          }
          // starship
          if (r < 0.4) seq = [c.word('adj', 'Adjective', 'starAdj', true), ' ', c.word('noun', 'Noun', 'starNoun')];
          else if (r < 0.65) seq = [c.word('noun', 'Noun', 'starNoun', true)];
          else if (r < 0.85) { var pn = c.inv('name', 'Name', 'planet', true, { sylMax: 3 }); if (!pn) return null; seq = [pn]; }
          else seq = [c.word('noun', 'Noun', 'starNoun', true), ' of ', c.word('noun2', 'Noun', '', false, L('Dawn Dusk Ash Embers Winter Tomorrow Kestrel Avalon? Meridian Orion Vega Lyra'.replace(/\S+\?/g, '')))];
          var out = [];
          if (c.o.prefix !== false) out.push(c.fixed('prefix', 'Prefix', rng.pick(W.starPrefix)), ' ');
          out = out.concat(seq);
          if (c.o.reg) out.push(' (', c.fixed('reg', 'Registry', rng.pick(W.surveyCode) + '-' + rng.range(100, 9999)), ')');
          return { seq: out, lead: firstLead(seq) };
        },
      },
      {
        id: 'band', label: 'Bands', icon: '🎸',
        styles: [{ id: 'indie', label: 'Indie' }, { id: 'metal', label: 'Metal' }, { id: 'punk', label: 'Punk' }, { id: 'jazz', label: 'Jazz' }, { id: 'folk', label: 'Folk' }, { id: 'electronic', label: 'Electronic' }, { id: 'pop', label: 'Pop' }],
        opts: [],
        make: function (c) {
          var s = c.styleId, r = c.rng.next(), rng = c.rng, fn;
          if (s === 'metal') {
            if (r < 0.3) return { seq: [c.word('noun', 'Noun', 'metalNoun', true), ' of ', c.word('noun2', 'Noun', 'metalNoun')] };
            if (r < 0.5) return { seq: [c.word('verb', 'Verb', 'metalVerb', true), ' ', c.word('noun', 'Noun', 'metalNoun')] };
            if (r < 0.7) return { seq: [c.fixed('word', 'Word', joinCompound(rng.pick(W.metalNoun), rng.pick(W.metalNoun).toLowerCase()))] };
            if (r < 0.85) return { seq: [c.word('adj', 'Adjective', 'metalAdj', true), ' ', c.word('noun', 'Noun', 'metalNoun')] };
            return { seq: ['The ', c.word('noun', 'Noun', 'metalNoun', true), ' ', c.word('tail', 'Noun', '', false, L('Eternal Unbound Ascendant Undying Remains Beneath Within Rising'))] };
          }
          if (s === 'punk') {
            if (r < 0.4) return { seq: ['The ', c.word('adj', 'Adjective', 'punkAdj', true), ' ', c.word('noun', 'Noun', 'punkNoun')] };
            if (r < 0.65) return { seq: [c.word('noun', 'Noun', 'punkNoun', true), ' ', c.word('tail', 'Noun', 'punkTail')] };
            if (r < 0.85) return { seq: [c.word('adj', 'Adjective', 'punkAdj', true), ' ', c.word('tail', 'Noun', 'punkTail')] };
            return { seq: [c.word('noun', 'Noun', 'punkNoun', true), ' in ', c.word('noun2', 'Noun', '', false, L('Detention Traffic Debt Love Space Prison Suburbia Daylight Retail Paradise'))] };
          }
          if (s === 'jazz') {
            if (r < 0.5) { fn = firstNameOf(c, 'leader', true); var ln = surnameOf(c, 'leader2', false); if (!fn || !ln) return null; return { seq: [fn, ' ', ln, ' ', c.word('group', 'Group', 'jazzNoun')] }; }
            if (r < 0.8) return { seq: ['The ', c.word('adj', 'Adjective', 'jazzAdj', true), ' ', c.word('group', 'Group', 'jazzNoun')] };
            return { seq: [c.word('adj', 'Adjective', 'jazzAdj', true), ' ', c.word('noun', 'Noun', '', false, L('Avenue Hour Blue Hotel Lounge Station Express Room Garden Social')), ' ', c.word('group', 'Group', 'jazzNoun')] };
          }
          if (s === 'folk') {
            if (r < 0.35) return { seq: ['The ', c.word('adj', 'Adjective', 'folkAdj', true), ' ', c.word('noun', 'Noun', 'folkNoun')] };
            if (r < 0.55) { fn = firstNameOf(c, 'leader', true); if (!fn) return null; return { seq: [fn, ' & the ', c.word('noun', 'Noun', 'folkNoun')] }; }
            if (r < 0.8) return { seq: [c.word('a', 'Noun', 'bandNounS', true), ' & ', c.word('b', 'Noun', 'bandNounS')] };
            var tn = PLACE.town(c, true); if (!tn) return null;
            return { seq: tn.seq.concat([' ', c.word('group', 'Group', '', false, L('String_Band Ramblers Choir Family_Band Players Society'))]) };
          }
          if (s === 'electronic') {
            if (r < 0.35) { var sw = W.elecWord.filter(function (x) { return x.length <= 6; }); return { seq: [c.fixed('word', 'Word', joinCompound(rng.pick(sw), rng.pick(sw).toLowerCase()))] }; }
            if (r < 0.6) return { seq: [c.word('word', 'Word', 'elecWord', true), ' ', c.word('tail', 'Noun', 'elecTail')] };
            if (r < 0.8) return { seq: [c.word('word', 'Word', 'elecWord', true), ' ', c.fixed('num', 'Number', String(rng.pick([1, 2, 3, 7, 9, 64, 77, 88, 99, 303, 404, 808, 909, 2000, 3000])))] };
            return { seq: [c.word('adj', 'Adjective', 'bandAdj', true), ' ', c.word('tail', 'Noun', 'elecTail')] };
          }
          if (s === 'pop') {
            if (r < 0.5) return { seq: [c.word('adj', 'Adjective', 'popAdj', true), ' ', c.word('noun', 'Noun', 'popNoun')] };
            if (r < 0.75) return { seq: ['The ', c.word('adj', 'Adjective', 'popAdj', true), ' ', c.word('noun', 'Noun', 'popNoun')] };
            fn = firstNameOf(c, 'leader', true); if (!fn) return null;
            return { seq: [fn, ' & the ', c.word('noun', 'Noun', 'popNoun')] };
          }
          // indie
          if (r < 0.3) return { seq: ['The ', c.word('adj', 'Adjective', 'bandAdj', true), ' ', c.word('noun', 'Noun', 'bandNoun')] };
          if (r < 0.5) return { seq: [c.word('adj', 'Adjective', 'bandAdj', true), ' ', c.word('a', 'Noun', 'bandNounS')] };
          if (r < 0.65) return { seq: ['The ', c.word('noun', 'Noun', 'bandNoun', true)] };
          if (r < 0.8) { fn = firstNameOf(c, 'leader', true); if (!fn) return null; return { seq: [fn, ' & the ', c.word('noun', 'Noun', 'bandNoun')] }; }
          if (r < 0.9) return { seq: [c.word('num', 'Number', '', true, L('Two Three Four Five Seven Nine Twelve Hundred Thousand')), ' ', c.word('noun', 'Noun', 'bandNoun')] };
          return { seq: [c.word('a', 'Noun', 'bandNounS', true), ' ', c.word('noun', 'Noun', 'bandNoun')] };
        },
      },
      {
        id: 'company', label: 'Companies', icon: '🏢', syl: true,
        styles: [{ id: 'startup', label: 'Startup' }, { id: 'tech', label: 'Tech' }, { id: 'corporate', label: 'Corporate' }, { id: 'shop', label: 'Local shop' }, { id: 'studio', label: 'Studio' }, { id: 'bio', label: 'Biotech' }],
        opts: [{ k: 'tld', l: 'Domain', t: 'toggle', d: false, showFor: ['startup', 'tech'] }],
        make: function (c) {
          var s = c.styleId, r = c.rng.next(), rng = c.rng, seq;
          if (s === 'startup') {
            var w = null;
            if (own(c.lock, 'brand')) w = Part('brand', 'Brand', c.lock.brand);
            else if (own(c.like, 'brand')) { var mw = mutateWord(rng, ST.planet, c.like.brand); w = mw ? Part('brand', 'Brand', capWord(mw)) : null; }
            else {
              for (var t = 0; t < 12 && !w; t++) {
                var root = rng.pick(W.coRoot), suf = rng.pick(W.coSuf), x = root;
                if (c.f.starts && t < 8) { var pre = fold(c.f.starts); var rs = W.coRoot.filter(function (q) { return q.indexOf(pre) === 0 || pre.indexOf(q) === 0; }); if (rs.length) x = root = rng.pick(rs); }
                if (/[aeiouy]$/.test(x) && /^[aeiouy]/.test(suf)) x = x.slice(0, -1);
                if (/[^aeiouy]$/.test(x) && /^[^aeiouy]/.test(suf) && suf.length < 3) x += rng.pick(['a', 'i', 'o', 'e']);
                var cand = x + suf;
                if (cand.length >= 4 && cand.length <= 11 && pronounceable(cand) && !isBlocked(cand, true)) w = Part('brand', 'Brand', cap(cand));
              }
            }
            if (!w) return null;
            seq = [w];
            if (c.o.tld) seq.push(c.fixed('tld', 'Domain', rng.pick(['.io', '.co', '.app', '.ai', '.dev', '.so', '.xyz'])));
            return { seq: seq, lead: 'brand' };
          }
          if (s === 'tech') {
            if (r < 0.5 || c.o.tld) seq = [c.fixed('brand', 'Brand', joinCompound(rng.pick(W.coTechA), rng.pick(W.coTechB)))];
            else seq = [c.word('a', 'Word', 'coTechA', true), ' ', c.word('tail', 'Kind', 'coTail')];
            if (c.o.tld) seq.push(c.fixed('tld', 'Domain', rng.pick(['.io', '.dev', '.cloud', '.tech'])));
            return { seq: seq };
          }
          if (s === 'corporate') {
            var a = surnameOf(c, 'name1', true), b = surnameOf(c, 'name2', false);
            if (!a || !b || a.v === b.v) return null;
            if (r < 0.35) return { seq: [a, ' & ', b] };
            if (r < 0.5) { var d = surnameOf(c, 'name3', false); if (!d || d.v === a.v || d.v === b.v) return null; return { seq: [a, ', ', b, ' & ', d, ' LLP'] }; }
            if (r < 0.7) return { seq: [c.word('latin', 'Word', 'coLatin', true), ' ', c.word('ind', 'Kind', 'coIndustry')] };
            if (r < 0.85) { var tw = PLACE.town(c, true); if (!tw) return null; return { seq: tw.seq.concat([' ', c.word('ind', 'Kind', 'coIndustry')]) }; }
            return { seq: [a, ' ', c.word('ind', 'Kind', 'coIndustry')] };
          }
          if (s === 'shop') {
            if (r < 0.45) { var fn = firstNameOf(c, 'owner', true); if (!fn) return null; return { seq: [fn, '’s ', c.word('trade', 'Trade', 'coTrade')] }; }
            if (r < 0.75) return { seq: ['The ', c.word('thing', 'Thing', 'coShop', true)] };
            var sn = surnameOf(c, 'owner', true); if (!sn) return null;
            return { seq: [sn, ' & ', c.word('kin', 'Kin', '', false, L('Daughters Sons Family Co. Sisters Brothers Partners')), ' ', c.word('trade', 'Trade', 'coTrade')] };
          }
          if (s === 'studio') {
            if (r < 0.45) return { seq: [c.word('a', 'Word', 'coStudioA', true), ' & ', c.word('b', 'Word', 'coStudioA'), ' ', c.word('kind', 'Kind', 'coStudioB')] };
            if (r < 0.7) return { seq: ['Studio ', c.word('a', 'Word', 'coStudioA', true)] };
            return { seq: [c.word('adj', 'Adjective', 'bandAdj', true), ' ', c.word('a', 'Word', 'coStudioA'), ' ', c.word('kind', 'Kind', 'coStudioB')] };
          }
          // biotech
          var bw = null;
          if (own(c.lock, 'brand')) bw = Part('brand', 'Brand', c.lock.brand);
          else for (var t2 = 0; t2 < 10 && !bw; t2++) {
            var pre2 = rng.pick(W.bioPre), suf2 = rng.pick(W.bioSuf), joint = /[aeiou]$/i.test(pre2) || /^[aeiou]/.test(suf2) ? '' : rng.pick(['o', 'a', 'i']);
            var cand2 = pre2 + joint + suf2;
            if (pronounceable(cand2) && !isBlocked(cand2, true)) bw = Part('brand', 'Brand', cand2);
          }
          if (!bw) return null;
          return { seq: r < 0.6 ? [bw] : [bw, ' ', c.word('tail', 'Kind', '', false, L('Therapeutics Biosciences Genomics Pharma Health Labs Bio Medical Diagnostics'))], lead: 'brand' };
        },
      },
      {
        id: 'pet', label: 'Pets', icon: '🐾', syl: true,
        styles: [{ id: 'cute', label: 'Cute' }, { id: 'classic', label: 'Classic' }, { id: 'food', label: 'Food' }, { id: 'human', label: 'Human' }, { id: 'grand', label: 'Grand' }, { id: 'mythic', label: 'Mythic' }],
        opts: [{ k: 'animal', l: 'Animal', t: 'select', d: 'any', o: [['any', 'Any animal'], ['dog', 'Dog'], ['cat', 'Cat'], ['small', 'Small pet'], ['bird', 'Bird'], ['fish', 'Fish'], ['reptile', 'Reptile'], ['horse', 'Horse']] }],
        make: function (c) {
          var s = c.styleId, rng = c.rng, an = c.o.animal, extra = { dog: 'petDog', cat: 'petCat', small: 'petSmall', bird: 'petBird', fish: 'petFish', reptile: 'petReptile', horse: 'petHorse' }[an];
          var src = { cute: 'petCute', classic: 'petClassic', food: 'petFood', human: 'petHuman', mythic: 'petMythic' }[s];
          if (s === 'grand') {
            var r = rng.next(), nm = c.word('name', 'Name', rng.next() < 0.5 ? 'petGrandName' : (extra || 'petCute'), true);
            if (r < 0.5) return { seq: [c.word('title', 'Title', 'petGrandTitle'), ' ', nm, ' ', c.fixed('surname', 'Surname', joinCompound(rng.pick(W.petGrandRoot), rng.pick(W.petGrandSuf)))], lead: 'name' };
            if (r < 0.75) return { seq: [nm, ' ', c.word('ord', 'Title', 'ordinal')] };
            return { seq: [c.word('title', 'Title', 'petGrandTitle'), ' ', c.word('name', 'Name', extra && rng.next() < 0.5 ? extra : 'petFood', true)], lead: 'name' };
          }
          var use = extra && rng.next() < 0.35 ? extra : src;
          return { seq: [c.word('name', 'Name', use, true)] };
        },
      },
      {
        id: 'guild', label: 'Guilds', icon: '⚔️',
        styles: [{ id: 'knight', label: 'Knightly' }, { id: 'arcane', label: 'Arcane' }, { id: 'crime', label: 'Criminal' }, { id: 'merchant', label: 'Merchant' }, { id: 'faith', label: 'Devout' }, { id: 'rebel', label: 'Rebel' }, { id: 'corp', label: 'Sci-fi' }, { id: 'merc', label: 'Mercenary' }],
        opts: [],
        make: function (c) {
          var s = c.styleId, r = c.rng.next(), coll = W.gColl[s] || W.gColl.knight;
          if (r < 0.3) return { seq: ['The ', c.word('adj', 'Adjective', 'gAdj', true), ' ', c.word('coll', 'Group', '', false, coll)] };
          if (r < 0.55) return { seq: [c.word('coll', 'Group', '', true, coll), ' of the ', c.word('adj', 'Adjective', 'gAdj'), ' ', c.word('noun', 'Noun', 'gNoun')] };
          if (r < 0.7) return { seq: ['The ', c.word('noun', 'Noun', 'gNoun', true), ' ', c.word('coll', 'Group', '', false, coll)] };
          if (r < 0.8) return { seq: ['The ', c.word('num', 'Number', '', true, L('Three Five Seven Nine Twelve Thirteen Hundred Thousand')), ' ', c.word('nouns', 'Things', 'gNouns')] };
          if (r < 0.9) { var pl = PLACE.town(c, true, 'fantasy'); if (!pl) return null; return { seq: ['The '].concat(pl.seq, [' ', c.word('coll', 'Group', '', false, coll)]) }; }
          return { seq: [c.word('coll', 'Group', '', true, coll), ' of ', c.word('noun', 'Noun', 'gNoun'), ' and ', c.word('noun2', 'Noun', 'gNoun')] };
        },
      },
      {
        id: 'spell', label: 'Spells', icon: '✨',
        styles: [{ id: 'spell', label: 'Spells' }, { id: 'artifact', label: 'Artifacts' }, { id: 'weapon', label: 'Weapons' }, { id: 'potion', label: 'Potions' }, { id: 'tome', label: 'Tomes' }],
        opts: [{ k: 'owner', l: 'Owner style', t: 'seg', d: 'elvish', o: [['elvish', 'Elvish'], ['dwarvish', 'Dwarvish'], ['nordic', 'Nordic'], ['desert', 'Desert'], ['imperial', 'Imperial']], showFor: ['spell', 'artifact', 'potion', 'tome'] }],
        make: function (c) {
          var s = c.styleId, r = c.rng.next(), rng = c.rng, own0 = c.o.owner && ST[c.o.owner] ? c.o.owner : 'elvish';
          function owner(lead) { return c.inv('owner', 'Owner', own0, lead, { sylMax: 3 }); }
          if (s === 'spell') {
            if (r < 0.3) { var o1 = owner(true); if (!o1) return null; return { seq: [o1, '’s ', c.word('adj', 'Adjective', 'spAdj'), ' ', c.word('effect', 'Effect', 'spEffect')] }; }
            if (r < 0.55) return { seq: [c.word('effect', 'Effect', 'spEffect', true), ' of ', c.word('elem', 'Element', 'spElem')] };
            if (r < 0.75) return { seq: [c.word('adj', 'Adjective', 'spAdj', true), ' ', c.word('effect', 'Effect', 'spEffect')] };
            if (r < 0.9) return { seq: [c.fixed('word', 'Word', joinCompound(rng.pick(W.spElem.filter(function (x) { return x.length <= 6; })), rng.pick(W.spCompound)))] };
            return { seq: [c.word('verb', 'Verb', 'spVerbing', true), ' ', c.word('elem', 'Element', 'spElem')] };
          }
          if (s === 'artifact') {
            if (r < 0.35) { var o2 = owner(false); if (!o2) return null; return { seq: ['The ', c.word('mat', 'Material', 'artMat', true), ' ', c.word('obj', 'Object', 'artObj'), ' of ', o2] }; }
            if (r < 0.6) { var o3 = owner(true); if (!o3) return null; return { seq: [o3, '’s ', c.word('obj', 'Object', 'artObj')] }; }
            if (r < 0.85) return { seq: ['The ', c.word('obj', 'Object', 'artObj', true), ' of ', c.word('concept', 'Concept', 'artConcept')] };
            return { seq: ['The ', c.word('adj', 'Adjective', 'spAdj', true), ' ', c.word('obj', 'Object', 'artObj')] };
          }
          if (s === 'weapon') {
            var nm;
            if (r < 0.6) nm = c.fixed('name', 'Name', joinCompound(rng.pick(W.wepA), rng.pick(W.wepB)));
            else nm = c.inv('name', 'Name', rng.pick(['elvish', 'dwarvish', 'nordic']), true, { sylMax: 3 });
            if (!nm) return null;
            if (rng.next() < 0.45) return { seq: [nm, ', ', c.word('epi', 'Epithet', 'wepEpithet')], lead: 'name' };
            return { seq: [nm], lead: 'name' };
          }
          if (s === 'potion') {
            if (r < 0.5) return { seq: [c.word('adj', 'Adjective', 'potAdj', true), ' ', c.word('vessel', 'Kind', 'potVessel'), ' of ', c.word('effect', 'Effect', 'potEffect')] };
            if (r < 0.75) { var o4 = owner(true); if (!o4) return null; return { seq: [o4, '’s ', c.word('vessel', 'Kind', 'potVessel')] }; }
            return { seq: [c.word('vessel', 'Kind', 'potVessel', true), ' of ', c.word('effect', 'Effect', 'potEffect')] };
          }
          // tome
          if (r < 0.4) return { seq: ['The ', c.word('kind', 'Kind', 'tomeA', true), ' of ', c.word('topic', 'Topic', 'tomeTopic')] };
          if (r < 0.75) { var o5 = owner(true); if (!o5) return null; return { seq: [o5, '’s ', c.word('kind', 'Kind', 'tomeA'), ' of ', c.word('topic', 'Topic', 'tomeTopic')] }; }
          return { seq: ['The ', c.word('adj', 'Adjective', 'spAdj', true), ' ', c.word('kind', 'Kind', 'tomeA')] };
        },
      },
      {
        id: 'project', label: 'Code names', icon: '🦊',
        styles: [{ id: 'adjanimal', label: 'Adjective–animal' }, { id: 'color', label: 'Color–creature' }, { id: 'operation', label: 'Operation' }, { id: 'celestial', label: 'Celestial' }, { id: 'nature', label: 'Nature' }],
        opts: [
          { k: 'allit', l: 'Alliterate', t: 'toggle', d: false, showFor: ['adjanimal', 'color', 'nature'] },
          { k: 'case', l: 'Case', t: 'seg', d: 'title', o: [['title', 'Title'], ['kebab', 'kebab'], ['snake', 'snake'], ['camel', 'camel'], ['upper', 'UPPER']] },
        ],
        make: function (c) {
          var s = c.styleId, rng = c.rng, seq;
          function pair(srcA, srcB) {
            var a = c.word('a', 'First', srcA, true), b;
            if (c.o.allit && !own(c.lock, 'b')) {
              var same = W[srcB].filter(function (x) { return x.charAt(0) === a.v.charAt(0); });
              b = c.word('b', 'Second', srcB, false, same.length ? same : null);
            } else b = c.word('b', 'Second', srcB);
            return [a, ' ', b];
          }
          if (s === 'color') seq = pair('prColor', rng.next() < 0.5 ? 'prCreature' : 'prAnimal');
          else if (s === 'nature') seq = pair('prAdj', 'prNature');
          else if (s === 'operation') seq = ['Operation ', c.word('a', 'Name', 'prOpNoun', true)];
          else if (s === 'celestial') {
            var r = rng.next();
            if (r < 0.5) seq = [c.word('a', 'First', 'prStar', true), ' ', c.word('b', 'Second', 'prSpace')];
            else seq = [c.word('a', 'First', 'prSpace', true), ' ', c.fixed('b', 'Number', String(rng.range(1, 12)))];
          } else seq = pair('prAdj', 'prAnimal');
          return { seq: seq, caseStyle: c.o.case || 'title' };
        },
      },
      {
        id: 'handle', label: 'Handles', icon: '@',
        styles: [{ id: 'gamer', label: 'Gamer' }, { id: 'cozy', label: 'Cozy' }, { id: 'pro', label: 'Professional' }, { id: 'leet', label: 'Hacker' }, { id: 'cute', label: 'Cute' }],
        opts: [
          { k: 'sep', l: 'Separator', t: 'seg', d: 'auto', o: [['auto', 'Auto'], ['none', 'None'], ['_', '_'], ['.', '.'], ['-', '-']] },
          { k: 'digits', l: 'Numbers', t: 'seg', d: 'some', o: [['none', 'Never'], ['some', 'Sometimes'], ['always', 'Always']] },
        ],
        make: function (c) {
          var s = c.styleId, rng = c.rng, o = c.o, parts = [], sepAuto;
          function digits() {
            var p = o.digits === 'always' ? 1 : o.digits === 'none' ? 0 : 0.35;
            return rng.next() < p ? c.fixed('num', 'Number', String(rng.pick([rng.range(1, 99), rng.range(100, 999), rng.pick([7, 13, 21, 42, 64, 77, 88, 99, 101, 404, 777, 1999, 2000, 2077])]))) : null;
          }
          if (s === 'gamer') {
            var r = rng.next();
            if (r < 0.6) parts = [c.word('a', 'Adjective', 'hAdj', true), c.word('b', 'Noun', 'hNoun')];
            else if (r < 0.8) parts = [c.word('a', 'Noun', 'hNoun', true), c.word('b', 'Noun', '', false, L('slayer hunter master lord king queen smith rider breaker caller born'))];
            else parts = [c.word('a', 'Noun', 'hNoun', true), c.word('b', 'Noun', 'hNoun')];
            sepAuto = '';
            parts = parts.map(function (p) { p.v = cap(p.v); return p; });
          } else if (s === 'cozy') {
            if (rng.next() < 0.55) parts = [c.word('a', 'Word', 'hCozy', true), c.word('b', 'Word', 'hCozy2')];
            else parts = [c.word('a', 'Word', 'hCozy', true), c.word('b', 'Word', 'hCozy')];
            sepAuto = rng.pick(['.', '_', '', '.']);
          } else if (s === 'pro') {
            var fn = firstNameOf(c, 'a', true), ln = surnameOf(c, 'b', false);
            if (!fn || !ln) return null;
            fn = Part(fn.k, fn.l, fold(fn.v).replace(/[^a-z]/g, ''), false, fn.src); ln = Part(ln.k, ln.l, fold(ln.v).replace(/[^a-z]/g, ''), false, ln.src);
            if (rng.next() < 0.3 && !own(c.lock, 'a')) fn = Part('a', 'First', fn.v.charAt(0));
            parts = [fn, ln];
            sepAuto = rng.pick(['.', '_', '', '.']);
          } else if (s === 'leet') {
            var a = c.word('a', 'Word', 'hTech', true), b = c.word('b', 'Word', rng.next() < 0.5 ? 'hTechTail' : 'hTech');
            if (!own(c.lock, 'a') && rng.next() < 0.6) a = Part('a', a.l, leetify(rng, a.v), false, a.src);
            parts = [a, b];
            sepAuto = rng.pick(['_', '.', '', '_']);
          } else {
            var w = rng.pick(W.petCute).toLowerCase();
            if (rng.next() < 0.4) parts = [c.word('a', 'Word', 'hCute', true)];
            else parts = [c.word('a', 'Word', 'hCozy', true), c.fixed('b', 'Word', w)];
            sepAuto = rng.pick(['', '.', '_']);
          }
          var sep = o.sep && o.sep !== 'auto' ? (o.sep === 'none' ? '' : o.sep) : sepAuto, seq = [];
          parts.forEach(function (p, i) {
            if (i && p.v.charAt(0) !== '.') seq.push(sep);
            if (p.v.charAt(0) === '.') p.v = sep && sep !== '.' ? p.v.replace(/\./g, sep) : p.v;
            seq.push(p);
          });
          var dg = digits();
          if (dg) { if (sep && s !== 'gamer') seq.push(sep); seq.push(dg); }
          if (s === 'gamer' && rng.next() < 0.08) { seq.unshift('xX'); seq.push('Xx'); }
          return { seq: seq, noSpace: true };
        },
      },
    ];
    var GEN = {};
    GENS.forEach(function (g) { GEN[g.id] = g; });
    function labelOf(gen, styleId) {
      var g = GEN[gen];
      if (!g) return '';
      for (var i = 0; i < g.styles.length; i++) if (g.styles[i].id === styleId) return g.styles[i].label;
      return '';
    }
    // the label a favorite keeps: "Town", "Tavern · Seedy", "Ship mind"
    var ONE = { tavern: 'Tavern', ship: 'Ship', band: 'Band', company: 'Company', pet: 'Pet', guild: 'Guild', project: 'Code name', handle: 'Handle', fantasy: 'Fantasy', people: 'Person' };
    function typeOf(g, st) {
      var sl = labelOf(g.id, st);
      if (g.id === 'place' || g.id === 'spell') return sl.replace(/s$/, '');
      if (st === 'mind') return 'Ship mind';
      return (ONE[g.id] || g.label) + (sl ? ' · ' + sl : '');
    }
    function firstLead(seq) { for (var i = 0; i < seq.length; i++) if (seq[i] && typeof seq[i] === 'object') return seq[i].k; return null; }
    function leetify(rng, w) {
      var map = { a: '4', e: '3', i: '1', o: '0', s: '5', t: '7' }, out = '', n = 0;
      for (var i = 0; i < w.length; i++) { var ch = w.charAt(i); if (map[ch] && n < 2 && rng.next() < 0.5) { out += map[ch]; n++; } else out += ch; }
      return out;
    }
    // a given / family name for templates: from the real lists when loaded, else the built-in ones
    function firstNameOf(c, k, lead) {
      if (own(c.lock, k)) return Part(k, 'Name', c.lock[k]);
      var D = c.data, rng = c.rng, sx = rng.next() < 0.5 ? 'F' : 'M';
      if (D && !D.fallback) {
        var tb = givenTable(D, sx, -1, 10, lead ? c.f.starts : '');
        if (tb.t) return Part(k, 'Name', pickT(rng, tb));
      }
      var list = FALL[sx];
      if (lead && c.f.starts) { var pre = fold(c.f.starts), m = list.filter(function (x) { return fold(x).indexOf(pre) === 0; }); if (m.length) list = m; }
      return Part(k, 'Name', rng.pick(list.slice(0, 80)));
    }
    function surnameOf(c, k, lead) {
      if (own(c.lock, k)) return Part(k, 'Surname', c.lock[k]);
      var D = c.data, rng = c.rng;
      if (D && !D.fallback) {
        var tb = surnameTable(D, 20, lead ? c.f.starts : '');
        if (tb.t) return Part(k, 'Surname', pickT(rng, tb));
      }
      var list = FALL.S;
      if (lead && c.f.starts) { var pre = fold(c.f.starts), m = list.filter(function (x) { return fold(x).indexOf(pre) === 0; }); if (m.length) list = m; }
      return Part(k, 'Surname', rng.pick(list));
    }
    function cyberPerson(c) {
      var rng = c.rng, h;
      if (own(c.lock, 'handle')) h = Part('handle', 'Handle', c.lock.handle);
      else {
        var r = rng.next(), a = rng.pick(W.hTech), b = rng.pick(rng.next() < 0.5 ? W.hTechTail : W.hTech);
        if (c.f.starts && rng.next() < 0.8) { var pre = fold(c.f.starts), m = W.hTech.filter(function (x) { return x.indexOf(pre) === 0; }); if (m.length) a = rng.pick(m); }
        var v = r < 0.35 ? cap(a) + cap(b) : r < 0.55 ? a + '_' + b : r < 0.7 ? a + '.' + b : r < 0.85 ? leetify(rng, a + b) : cap(a);
        if (rng.next() < 0.2) v += rng.range(2, 99);
        h = Part('handle', 'Handle', v, false, 'hTech');
      }
      if (c.o.fam === 'fam' || c.o.fam === 'epi') {
        var fn = firstNameOf(c, 'first', false), ln = surnameOf(c, 'last', false);
        if (!fn || !ln) return null;
        return { seq: [fn, ' “', h, '” ', ln], lead: 'handle', type: 'Fantasy · Cyber' };
      }
      return { seq: [h], lead: 'handle', type: 'Fantasy · Cyber' };
    }

    // ---- places -------------------------------------------------------------------------------
    var PLACE = {
      // town: lead → the name begins the main string · flavor override for guild halls etc.
      town: function (c, lead, flavor) {
        var fl = flavor || (c.gen.id === 'place' ? c.o.flavor : 'english') || 'english', rng = c.rng, seq;
        if (fl === 'fantasy') {
          if (rng.next() < 0.5) {
            var st = ST[rng.next() < 0.6 ? 'elvish' : 'dwarvish'], root = c.inv('root', 'Root', st === ST.elvish ? 'elvish' : 'dwarvish', lead, { sylMax: 2, maxLen: 7 });
            if (!root) return null;
            var suf = c.word('suffix', 'Suffix', 'fanSuf');
            return { seq: [c.fixed('name', 'Name', joinCompound(root.v, suf.v), true)], lead: 'name', inv: true };
          }
          return { seq: [c.fixed('name', 'Name', joinCompound(c.word('root', 'Root', 'fanAdj', lead).v, rng.pick(W.fanSuf)))], lead: 'name' };
        }
        if (fl === 'nordic' || fl === 'desert') {
          var stem = c.inv('root', 'Root', fl, lead, { sylMax: 2, maxLen: 7, gender: 'n' });
          if (!stem) return null;
          var s2 = fl === 'nordic' ? rng.pick(W.norSuf) : rng.pick(W.desSuf), v = stem.v.replace(/[aeiou]$/i, '');
          var name = c.fixed('name', 'Name', joinCompound(v, s2), true);
          if (fl === 'desert' && rng.next() < 0.25) return { seq: [name, ' ', c.word('fmt', 'Kind', 'desFmt')], lead: 'name', inv: true };
          return { seq: [name], lead: 'name', inv: true };
        }
        var rt = c.word('root', 'Root', 'plRoot', lead), sf = c.word('suffix', 'Suffix', 'plSuf'), base;
        if (own(c.lock, 'root') || own(c.lock, 'suffix') || own(c.like, 'root') || own(c.like, 'suffix') || c.gen.id === 'place') base = [rt, sf];
        else base = [c.fixed('name', 'Name', joinCompound(rt.v, sf.v))];
        var whole = joinCompound(rt.v, sf.v), rl = rt.v.toLowerCase(), sl = sf.v.toLowerCase();
        if (/(.)\1\1/i.test(whole) || /hh|ww|yy|jj|vv|ss[^aeiouy]/i.test(whole)) return null;
        if (rl === sl || rl.slice(-sl.length) === sl || sl.indexOf(rl) === 0) return null;   // Hamham, Wickwick
        var r = rng.next();
        if (c.gen.id !== 'place' || r < 0.68) seq = base;
        else if (r < 0.8) seq = [c.word('pre', 'Prefix', 'plPre'), ' '].concat(base);
        else if (r < 0.88) { var rv = invent(rng, ST.river, { sylMax: 2, maxLen: 7, minLen: 4 }); if (!rv) return null; seq = base.concat(['-on-', c.fixed('river', 'River', rv, true)]); }
        else if (r < 0.94) seq = base.concat([' ', c.word('latin', 'Suffix', 'plLatin')]);
        else seq = base.concat(['’s ', c.word('end', 'Suffix', 'plEnd')]);
        return { seq: seq, glue: true };
      },
      region: function (c) {
        var fl = c.o.flavor || 'english', rng = c.rng, r = rng.next(), name;
        var stId = fl === 'english' ? (rng.next() < 0.5 ? 'imperial' : 'elvish') : fl === 'fantasy' ? rng.pick(['elvish', 'dwarvish', 'imperial']) : fl;
        name = c.inv('name', 'Name', stId, true, { sylMax: 3, maxLen: 9, gender: 'n' });
        if (!name) return null;
        if (r < 0.35) return { seq: ['The ', c.word('form', 'Form', 'regForm'), ' ', name], lead: 'name', fix: fixRealm };
        if (r < 0.6) { var sf = rng.pick(W.regSuf), v = name.v.replace(/[aeiouy]+$/i, ''); return { seq: [c.fixed('name', 'Name', joinCompound(v, sf), true)] }; }
        if (r < 0.8) return { seq: ['The ', name, ' ', c.word('land', 'Land', 'regLand')], lead: 'name' };
        return { seq: ['The ', c.word('adj', 'Adjective', 'regAdj', true), ' ', c.word('land', 'Land', 'regLand')] };
      },
      planet: function (c) {
        var rng = c.rng, r = rng.next(), name = c.inv('name', 'Name', 'planet', true, { sylMax: 4, maxLen: 9 }), seq;
        if (!name) return null;
        if (r < 0.35) seq = [name];
        else if (r < 0.6) seq = [name, ' ', c.word('tag', 'Tag', 'planetTag')];
        else if (r < 0.8) seq = [name, ' ', c.fixed('num', 'Numeral', roman(rng.range(2, 9)))];
        else seq = ['New ', name];
        if (c.o.code !== false) seq = seq.concat([' · ', c.fixed('code', 'Catalog', rng.pick(W.surveyCode) + '-' + rng.range(100, 9999) + ' ' + 'bcdefgh'.charAt(rng.int(7)))]);
        return { seq: seq, lead: 'name' };
      },
      star: function (c) {
        var rng = c.rng, r = rng.next(), seq;
        if (r < 0.45) {
          var cn = own(c.lock, 'const') ? c.fixed('const', 'Constellation', c.lock['const']) : c.fixed('const', 'Constellation', joinCompound(rng.pick(W.constRoot), rng.pick(W.constSuf)), true);
          seq = [c.word('letter', 'Letter', 'greek', true), ' ', cn];
        } else if (r < 0.8) {
          var n = c.inv('name', 'Name', 'planet', true, { sylMax: 3, maxLen: 8 });
          if (!n) return null;
          seq = ['the ', n, ' System'];
        } else seq = [c.word('name', 'Name', 'starProper', true), '’s Star'];
        if (c.o.code !== false) seq = seq.concat([' · ', c.fixed('code', 'Catalog', rng.pick(W.surveyCode) + ' ' + rng.range(1000, 9999) + '-' + rng.range(10, 999))]);
        return { seq: seq, lead: firstLead(seq) };
      },
      street: function (c) {
        var rng = c.rng, r = rng.next(), nm = c.word('name', 'Name', 'streetName', true), ty = c.word('type', 'Type', 'streetType');
        if (r < 0.7) return { seq: [nm, ' ', ty] };
        if (r < 0.85) return { seq: [c.word('pre', 'Prefix', 'streetPre'), ' ', nm, ' ', ty], lead: 'name' };
        var tw = PLACE.town(c, true, 'english');
        if (!tw) return null;
        return { seq: tw.seq.concat([' ', ty]) };
      },
      river: function (c) {
        var fl = c.o.flavor || 'english', rng = c.rng, st = fl === 'english' ? 'river' : fl === 'fantasy' ? 'elvish' : fl;
        var nm = c.inv('name', 'Name', st, true, { sylMax: 3, maxLen: 8, gender: 'n' });
        if (!nm) return null;
        var fmt = own(c.lock, 'fmt') ? c.lock.fmt : rng.pick(W.riverFmt), bits = fmt.split('%');
        return { seq: [bits[0], nm, bits[1]].filter(function (x) { return x !== ''; }), lead: 'name' };
      },
      mountain: function (c) {
        var fl = c.o.flavor || 'english', rng = c.rng, r = rng.next();
        if (fl === 'english' && r < 0.45) {
          if (rng.next() < 0.5) return { seq: [c.word('adj', 'Adjective', 'mtnAdj', true), ' ', c.word('noun', 'Noun', 'mtnNoun')] };
          return { seq: ['the ', c.word('adj', 'Adjective', 'mtnAdj', true), ' ', c.word('noun', 'Noun', 'mtnNoun')] };
        }
        var st = fl === 'english' ? 'river' : fl === 'fantasy' ? rng.pick(['elvish', 'dwarvish']) : fl;
        var nm = c.inv('name', 'Name', st, true, { sylMax: 3, maxLen: 8, gender: 'n' });
        if (!nm) return null;
        var fmt = rng.pick(W.mtnFmt), bits = fmt.split('%');
        return { seq: [bits[0], nm, bits[1]].filter(function (x) { return x !== ''; }), lead: 'name' };
      },
    };
    function fixRealm(text) { return text.replace(/^The (Free Cities|Isles|Marches|Commonwealth|Republic|Kingdom|Duchy|Grand Duchy|Principality|Realm|Protectorate|Province|Empire|Confederacy|Holdfast|Barony) of /, 'The $1 of '); }

    // ---- assemble, filter, generate ------------------------------------------------------------
    function applyCase(seq, cs) {
      var words = joinSeq(seq).split(/\s+/);
      if (cs === 'kebab') return words.join('-').toLowerCase();
      if (cs === 'snake') return words.join('_').toLowerCase();
      if (cs === 'upper') return words.join(' ').toUpperCase();
      if (cs === 'camel') return words.map(function (w, i) { return i ? cap(w.toLowerCase()) : w.toLowerCase(); }).join('');
      return words.map(function (w) { return cap(w.toLowerCase()); }).join(' ');
    }
    // finish an item: text, lead part, key string, hint
    function finish(raw, g, spec) {
      var seq = raw.seq, text, lead = null, leadIdx = -1, pos = 0, i;
      if (!seq || anyNull(seq)) return null;
      var leadK = raw.lead || null;
      if (!leadK) {
        for (i = 0; i < seq.length; i++) if (typeof seq[i] === 'object') { leadK = seq[i].k; break; }
      }
      for (i = 0; i < seq.length; i++) {
        var x = seq[i];
        if (typeof x === 'object' && x.k === leadK && leadIdx < 0) { lead = x; leadIdx = pos; }
        pos += (typeof x === 'string' ? x : x.v).length;
      }
      text = raw.caseStyle ? applyCase(seq, raw.caseStyle) : joinSeq(seq);
      if (raw.fix) text = raw.fix(text);
      text = text.replace(/\s+/g, ' ').replace(/s’s\b/g, 's’').trim();
      if (!text) return null;
      var leadAt = -1;
      for (i = 0; i < seq.length && leadAt < 0; i++) if (seq[i] === lead) leadAt = i;
      var key = raw.caseStyle ? (leadAt > 0 ? applyCase(seq.slice(leadAt), raw.caseStyle) : text)
        : leadIdx >= 0 ? joinSeq(seq).slice(leadIdx).trim() : text.replace(/^the\s+/i, '');
      var parts = seq.filter(function (x) { return typeof x === 'object'; });
      var stId = spec.gen === 'fantasy' ? spec.style : null, hint = '';
      if (parts.some(function (p) { return p.inv; })) {
        hint = seq.map(function (x) {
          if (typeof x === 'string') return x.replace(/’s/g, '’s');
          if (!x.inv) return x.v;
          return respell(x.v, ST[x.src] || ST[stId] || {});
        }).join('').replace(/\s+/g, ' ').replace(/s’s\b/g, 's’').trim();
        if (fold(hint).replace(/[^a-z]/g, '') === fold(text).replace(/[^a-z]/g, '')) hint = '';
      }
      return {
        t: text, key: key, leadV: lead ? lead.v : text, hint: hint, meta: raw.meta || '',
        type: raw.type || typeOf(g, spec.style),
        seq: seq.map(function (x) { return typeof x === 'string' ? x : { k: x.k, l: x.l, v: x.v, inv: x.inv, src: x.src }; }),
        gen: g.id, style: spec.style,
      };
    }
    function partsOf(it) { return (it.seq || []).filter(function (x) { return typeof x === 'object'; }); }
    // does an item pass the user's filters and the quality checks?
    function check(it, spec, g) {
      var f = spec.filters || {}, n = letters(it.t).length;
      if (f.min && n < f.min) return false;
      if (f.max && n > f.max) return false;
      if (f.starts && fold(it.key).replace(/[^a-z0-9 ]/g, '').indexOf(fold(f.starts).replace(/[^a-z0-9 ]/g, '')) !== 0) return false;
      if (f.contains && letters(it.t).indexOf(letters(f.contains)) < 0) return false;
      if (g.syl && (f.sylMin || f.sylMax)) {
        var ns = countSyl(it.leadV, ST[spec.gen === 'fantasy' ? spec.style : ''] || { silentE: spec.gen !== 'fantasy' });
        if ((f.sylMin && ns < f.sylMin) || (f.sylMax && ns > f.sylMax)) return false;
      }
      var parts = partsOf(it), vals = {};
      for (var q = 0; q < parts.length; q++) {
        var pv = fold(parts[q].v);
        if (vals[pv] && !/^[\d.]+$/.test(pv)) return false;            // "The Noose & Noose"
        vals[pv] = 1;
      }
      for (var k in spec.locks || {}) {
        if (!own(spec.locks, k)) continue;
        if (!parts.some(function (p) { return p.k === k && p.v === spec.locks[k]; })) return false;
      }
      if (isBlocked(it.t, g.id === 'handle' || spec.style === 'cyber')) return false;   // glued words get the strict check
      for (var i = 0; i < parts.length; i++) {
        if (parts[i].inv) {
          if (isBlocked(parts[i].v, true)) return false;
          if (!pronounceable(parts[i].v, ST[parts[i].src] || ST[spec.style] || {})) return false;
        }
      }
      if (avoidHit(it.t, g.id)) return false;
      return true;
    }
    // spec: { gen, style, opts, filters: { min, max, starts, contains, sylMin, sylMax }, locks, seed, count, avoid: [texts] }
    function generate(spec, data) {
      var g = GEN[spec.gen];
      if (!g) return { items: [], tries: 0, exhausted: true };
      if (!g.styles.some(function (s) { return s.id === spec.style; })) spec.style = g.styles[0].id;
      spec.opts = optsFor(g, spec.opts);
      spec.filters = cleanFilters(spec.filters);
      var rng = Rng(spec.seed == null ? randomSeed() : spec.seed), count = Math.max(1, Math.min(40, spec.count || 12));
      var out = [], seen = {}, tries = 0, budget = Math.max(300, count * 150), D = g.needsData ? data : data || null;
      (spec.avoid || []).forEach(function (t) { seen[fold(t)] = 1; });
      var ctx = new Ctx(rng, spec, g, D);
      while (out.length < count && tries < budget) {
        tries++;
        var raw = g.make(ctx);
        if (!raw) continue;
        var it = finish(raw, g, spec);
        if (!it || !check(it, spec, g)) continue;
        var k = fold(it.t);
        if (seen[k]) continue;
        seen[k] = 1;
        out.push(it);
      }
      return { items: out, tries: tries, exhausted: out.length < count };
    }
    // variants of one item: keep all parts but one, vary that one (or nudge an invented word)
    function mutate(item, spec, data, n) {
      var g = GEN[item.gen || spec.gen];
      if (!g) return [];
      var parts = partsOf(item), rng = Rng((spec.seed || randomSeed()) + '~' + item.t), out = [], seen = {}, tries = 0;
      seen[fold(item.t)] = 1;
      n = n || 12;
      var base = { gen: g.id, style: item.style || spec.style, opts: spec.opts, filters: {}, count: 1 };
      while (out.length < n && tries < n * 30) {
        tries++;
        var locks = {}, like = {}, vary = parts.length ? parts[rng.int(parts.length)] : null;
        if (vary && parts.length > 1 && rng.next() < 0.85) {
          parts.forEach(function (p) { if (p !== vary) locks[p.k] = p.v; });
          like[vary.k] = vary.v;
        } else if (vary) like[vary.k] = vary.v;
        var sp = { gen: base.gen, style: base.style, opts: base.opts, filters: {}, locks: locks, like: like, seed: rng.next().toString(36).slice(2), count: 1 };
        var res = generate(sp, data);
        var it = res.items[0];
        if (!it) continue;
        var k = fold(it.t);
        if (seen[k]) continue;
        seen[k] = 1;
        out.push(it);
      }
      return out;
    }
    function optsFor(g, o) {
      var out = {};
      o = o || {};
      g.opts.forEach(function (d) {
        var v = own(o, d.k) ? o[d.k] : d.d;
        if (d.t === 'toggle') v = v === true || v === 'true' || v === 1;
        else if (d.t === 'range') { v = Math.round(+v); if (!isFinite(v)) v = d.d; v = Math.max(d.min, Math.min(d.max, v)); }
        else if (d.o && !d.o.some(function (x) { return x[0] === v; })) v = d.d;
        out[d.k] = v;
      });
      return out;
    }
    function cleanFilters(f) {
      f = f || {};
      function int(v, lo, hi) { v = Math.floor(+v); return isFinite(v) && v >= lo ? Math.min(hi, v) : 0; }
      var o = {
        min: int(f.min, 1, 60), max: int(f.max, 1, 60),
        starts: String(f.starts || '').replace(/[^A-Za-zÀ-ɏ' ]/g, '').slice(0, 12).trim(),
        contains: String(f.contains || '').replace(/[^A-Za-zÀ-ɏ]/g, '').slice(0, 8),
        sylMin: int(f.sylMin, 1, 8), sylMax: int(f.sylMax, 1, 8),
      };
      if (o.min && o.max && o.min > o.max) { var t = o.min; o.min = o.max; o.max = t; }
      if (o.sylMin && o.sylMax && o.sylMin > o.sylMax) { var t2 = o.sylMin; o.sylMin = o.sylMax; o.sylMax = t2; }
      return o;
    }

    return {
      Rng: Rng, randomSeed: randomSeed, parseSeed: parseSeed, seedStr: seedStr, hash36: hash36, T: T, pickT: pickT,
      Markov: Markov, ST: ST, STYLE_IDS: STYLE_IDS, W: W, FALL: FALL, NICK: NICK, GENS: GENS, GEN: GEN, ERAS: ERAS,
      pronounceable: pronounceable, syllabify: syllabify, countSyl: countSyl, respell: respell, invent: invent, grammarWord: grammarWord,
      graft: graft, splice: splice, feelOf: feelOf, mutateWord: mutateWord, isBlocked: isBlocked, avoidHit: avoidHit, tokens: tokens, deleet: deleet, fold: fold, letters: letters,
      SAFE: SAFE, BLOCK: { A: BLOCK_A, B: BLOCK_B, C: BLOCK_C }, AVOID_TOK: AVOID_TOK, AVOID_PHRASE: AVOID_PHRASE, TM: TM,
      decodeData: decodeData, fallbackData: fallbackData, givenTable: givenTable, surnameTable: surnameTable, isUnisex: isUnisex, share: share, peakDecade: peakDecade, ppm: ppm,
      generate: generate, mutate: mutate, check: check, optsFor: optsFor, cleanFilters: cleanFilters, labelOf: labelOf, typeOf: typeOf, partsOf: partsOf, joinCompound: joinCompound,
    };
  })();

  // =========================================================================
  // Favorites model — collections, notes, merge (DOM-free).
  // =========================================================================
  var Favs = (function () {
    var hasOwn = Object.prototype.hasOwnProperty;
    function own(o, k) { return hasOwn.call(o, k); }
    var MAX_FAVS = 1000, MAX_COLS = 60, NOTE_MAX = 280, GONE_KEEP = 180 * 86400, MAX_GONE = 3000;
    var ID_RE = /^[a-z0-9]{1,24}$/;
    function cut(s, max) {
      if (s.length <= max) return s;
      s = s.slice(0, max);
      return /[\uD800-\uDBFF]$/.test(s) ? s.slice(0, -1) : s;
    }
    function clean(v, max) {
      if (v == null || typeof v === 'object') return '';
      return cut(String(v).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim(), max);
    }
    function cleanNote(v) {
      if (v == null || typeof v === 'object') return '';
      return cut(String(v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(), NOTE_MAX);
    }
    function ts(v) { v = Math.floor(+v); return v > 0 && isFinite(v) ? v : 0; }
    function favId(col, text) { return 'f' + Engine.hash36(col + '|' + Engine.fold(text).replace(/\s+/g, ' ').trim()); }
    function empty() { return { cols: [{ id: 'fav', n: 'Favorites', o: 0, u: 0 }], favs: [], gone: {} }; }
    function normalize(raw, nowS) {
      var st = empty(), seenC = { fav: 1 }, seenF = {}, i, k;
      if (!raw || typeof raw !== 'object') return st;
      if (raw.gone && typeof raw.gone === 'object') {
        for (k in raw.gone) {
          if (!own(raw.gone, k) || !ID_RE.test(k)) continue;
          var g = ts(raw.gone[k]);
          if (g && (!nowS || g >= nowS - GONE_KEEP)) st.gone[k] = g;
        }
      }
      if (Array.isArray(raw.cols)) {
        for (i = 0; i < raw.cols.length && st.cols.length < MAX_COLS; i++) {
          var c = raw.cols[i];
          if (!c || typeof c !== 'object' || !ID_RE.test(c.id)) continue;
          var name = clean(c.n, 40);
          if (c.id === 'fav') { st.cols[0].n = name || 'Favorites'; st.cols[0].u = ts(c.u); continue; }
          if (seenC[c.id] || !name) continue;
          if (own(st.gone, c.id)) { if (st.gone[c.id] >= ts(c.u)) continue; delete st.gone[c.id]; }
          seenC[c.id] = 1;
          st.cols.push({ id: c.id, n: name, o: Math.floor(+c.o) || 0, u: ts(c.u) });
        }
      }
      if (Array.isArray(raw.favs)) {
        for (i = 0; i < raw.favs.length; i++) {
          var f = raw.favs[i];
          if (!f || typeof f !== 'object') continue;
          var t = clean(f.t, 120);
          if (!t) continue;
          var col = typeof f.c === 'string' && seenC[f.c] ? f.c : 'fav', id = favId(col, t);
          var rec = { id: id, t: t, g: clean(f.g, 60), h: clean(f.h, 120), n: cleanNote(f.n), c: col, a: ts(f.a), u: ts(f.u) };
          if (own(st.gone, id)) { if (st.gone[id] >= rec.u) continue; delete st.gone[id]; }
          if (seenF[id]) { var prev = seenF[id]; if (rec.u > prev.u) { for (k in rec) prev[k] = rec[k]; } continue; }
          seenF[id] = rec;
          st.favs.push(rec);
        }
      }
      sortFavs(st);
      if (st.favs.length > MAX_FAVS) st.favs.length = MAX_FAVS;
      pruneGone(st);
      return st;
    }
    function sortFavs(st) {
      st.favs.sort(function (a, b) { return b.a - a.a || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); });
      st.cols.sort(function (a, b) { return a.id === 'fav' ? -1 : b.id === 'fav' ? 1 : a.o - b.o || (a.id < b.id ? -1 : 1); });
    }
    function pruneGone(st) {
      var ks = Object.keys(st.gone);
      if (ks.length <= MAX_GONE) return;
      ks.sort(function (a, b) { return st.gone[b] - st.gone[a]; });
      ks.slice(MAX_GONE).forEach(function (k) { delete st.gone[k]; });
    }
    function serialize(st) {
      var gone = {};
      Object.keys(st.gone).sort().forEach(function (k) { gone[k] = st.gone[k]; });
      return {
        v: 1,
        cols: st.cols.map(function (c) { return { id: c.id, n: c.n, o: c.o, u: c.u }; }),
        favs: st.favs.map(function (f) { var o = { id: f.id, t: f.t, c: f.c, a: f.a, u: f.u }; if (f.g) o.g = f.g; if (f.h) o.h = f.h; if (f.n) o.n = f.n; return o; }),
        gone: gone,
      };
    }
    function same(a, b) { return JSON.stringify(serialize(a)) === JSON.stringify(serialize(b)); }
    function newer(a, b) {   // deterministic: later edit wins, then the larger serialized form
      if (a.u !== b.u) return a.u > b.u ? a : b;
      return JSON.stringify(a) >= JSON.stringify(b) ? a : b;
    }
    // union merge: newest edit wins per record, a tombstone removes anything not edited after it
    function merge(x, y) {
      var out = empty(), k;
      [x.gone, y.gone].forEach(function (g) { for (var id in g) if (own(g, id) && !(out.gone[id] >= g[id])) out.gone[id] = g[id]; });
      var C = {};
      x.cols.concat(y.cols).forEach(function (c) { C[c.id] = C[c.id] ? newer(C[c.id], c) : c; });
      out.cols = [];
      for (k in C) {
        if (!own(C, k)) continue;
        if (k !== 'fav' && own(out.gone, k) && out.gone[k] >= C[k].u) continue;
        delete out.gone[k];
        out.cols.push({ id: C[k].id, n: C[k].n, o: C[k].o, u: C[k].u });
      }
      if (!out.cols.some(function (c) { return c.id === 'fav'; })) out.cols.push({ id: 'fav', n: 'Favorites', o: 0, u: 0 });
      var live = {};
      out.cols.forEach(function (c) { live[c.id] = 1; });
      var F = {};
      x.favs.concat(y.favs).forEach(function (f) {
        if (own(out.gone, f.id) && out.gone[f.id] >= f.u) return;    // deleted (maybe with its collection)
        var r = f;
        if (!live[f.c]) { r = {}; for (var q in f) r[q] = f[q]; r.c = 'fav'; r.id = favId('fav', f.t); }
        F[r.id] = F[r.id] ? newer(F[r.id], r) : r;
      });
      for (k in F) {
        if (!own(F, k)) continue;
        if (own(out.gone, k) && out.gone[k] >= F[k].u) continue;
        delete out.gone[k];                                           // outdated: edited after it
        var f = F[k];
        out.favs.push({ id: f.id, t: f.t, g: f.g || '', h: f.h || '', n: f.n || '', c: f.c, a: f.a, u: f.u });
      }
      sortFavs(out);
      if (out.favs.length > MAX_FAVS) out.favs.length = MAX_FAVS;
      pruneGone(out);
      return out;
    }
    function find(st, id) { for (var i = 0; i < st.favs.length; i++) if (st.favs[i].id === id) return st.favs[i]; return null; }
    function col(st, id) { for (var i = 0; i < st.cols.length; i++) if (st.cols[i].id === id) return st.cols[i]; return null; }
    function has(st, colId, text) { return !!find(st, favId(colId, text)); }
    // edit time for a record coming back: later than its tombstone (a re-star in the same second
    // would otherwise lose to it), and the tombstone goes
    function revive(st, id, nowS) {
      var u = nowS;
      if (own(st.gone, id)) { if (st.gone[id] >= u) u = st.gone[id] + 1; delete st.gone[id]; }
      return u;
    }
    function add(st, item, colId, nowS) {
      if (!col(st, colId)) colId = 'fav';
      var t = clean(item.t, 120);
      if (!t) return null;
      var id = favId(colId, t), f = find(st, id);
      if (f) return f;
      var u = revive(st, id, nowS);
      f = { id: id, t: t, g: clean(item.g || item.type, 60), h: clean(item.h || item.hint, 120), n: cleanNote(item.n || ''), c: colId, a: nowS, u: u };
      st.favs.unshift(f);
      if (st.favs.length > MAX_FAVS) { var drop = st.favs.pop(); st.gone[drop.id] = nowS; }
      return f;
    }
    function remove(st, id, nowS) {
      var before = st.favs.length;
      st.favs = st.favs.filter(function (f) { return f.id !== id; });
      st.gone[id] = nowS;
      return st.favs.length < before;
    }
    // star toggle → true when it is now a favorite
    function toggle(st, item, colId, nowS) {
      if (!col(st, colId)) colId = 'fav';
      var id = favId(colId, item.t);
      if (find(st, id)) { remove(st, id, nowS); return false; }
      add(st, item, colId, nowS);
      return true;
    }
    function setNote(st, id, text, nowS) {
      var f = find(st, id), s = cleanNote(text);
      if (!f || f.n === s) return false;
      f.n = s; f.u = nowS;
      return true;
    }
    function move(st, id, colId, nowS) {
      var f = find(st, id);
      if (!f || !col(st, colId) || f.c === colId) return f;
      var nid = favId(colId, f.t), ex = find(st, nid);
      remove(st, id, nowS);
      if (ex) { if (f.n && !ex.n) { ex.n = f.n; ex.u = nowS; } return ex; }
      var nf = { id: nid, t: f.t, g: f.g, h: f.h, n: f.n, c: colId, a: f.a, u: revive(st, nid, nowS) };
      st.favs.push(nf);
      sortFavs(st);
      return nf;
    }
    function addCol(st, name, nowS, idHint) {
      name = clean(name, 40);
      if (!name || st.cols.length >= MAX_COLS) return null;
      for (var i = 0; i < st.cols.length; i++) if (st.cols[i].n.toLowerCase() === name.toLowerCase()) return st.cols[i];
      var id = idHint || ('c' + Engine.hash36(name + '|' + nowS + '|' + Math.random()).slice(0, 10));
      var o = st.cols.reduce(function (m, c) { return Math.max(m, c.o); }, 0) + 1;
      var c = { id: id, n: name, o: o, u: revive(st, id, nowS) };
      st.cols.push(c);
      sortFavs(st);
      return c;
    }
    function renameCol(st, id, name, nowS) {
      var c = col(st, id);
      name = clean(name, 40);
      if (!c || !name || c.n === name) return false;
      c.n = name; c.u = nowS;
      return true;
    }
    // delete a collection and the names in it (each leaves a tombstone)
    function removeCol(st, id, nowS) {
      if (id === 'fav' || !col(st, id)) return false;
      st.cols = st.cols.filter(function (c) { return c.id !== id; });
      st.gone[id] = nowS;
      st.favs.filter(function (f) { return f.c === id; }).forEach(function (f) { remove(st, f.id, nowS); });
      return true;
    }
    function inCol(st, colId) { return colId === 'all' ? st.favs.slice() : st.favs.filter(function (f) { return f.c === colId; }); }
    function counts(st) { var o = { all: st.favs.length }; st.cols.forEach(function (c) { o[c.id] = 0; }); st.favs.forEach(function (f) { o[f.c] = (o[f.c] || 0) + 1; }); return o; }
    // note text
    function mdCell(s) { return String(s || '').replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\n+/g, ' '); }
    function asList(favs) {
      return favs.map(function (f) {
        return '- ' + f.t + (f.g ? ' — ' + f.g : '') + (f.n ? ' — ' + String(f.n).replace(/\n+/g, ' ') : '');
      }).join('\n');
    }
    function asTable(favs) {
      var out = ['| Name | Type | Notes |', '| --- | --- | --- |'];
      favs.forEach(function (f) { out.push('| ' + mdCell(f.t) + ' | ' + mdCell(f.g) + ' | ' + mdCell(f.n) + ' |'); });
      return out.join('\n');
    }
    // Where a block lands in the note: on the cursor's line when it is blank, else after it,
    // with a blank line on either side → { from, to, insert, cursor }
    function insertPlan(lineText, lineFrom, lineTo, prevText, nextText, block) {
      var blank = function (s) { return s != null && !/\S/.test(s); };
      if (blank(lineText)) {
        var pre = prevText != null && !blank(prevText) ? '\n' : '';
        var post = nextText != null && !blank(nextText) ? '\n' : '';
        return { from: lineFrom, to: lineTo, insert: pre + block + post, cursor: pre.length + block.length };
      }
      var tail = nextText != null && !blank(nextText) ? '\n' : '';
      return { from: lineTo, to: lineTo, insert: '\n\n' + block + tail, cursor: 2 + block.length };
    }
    return {
      MAX_FAVS: MAX_FAVS, NOTE_MAX: NOTE_MAX, empty: empty, normalize: normalize, serialize: serialize, same: same, merge: merge,
      favId: favId, find: find, col: col, has: has, add: add, remove: remove, toggle: toggle, setNote: setNote, move: move,
      addCol: addCol, renameCol: renameCol, removeCol: removeCol, inCol: inCol, counts: counts, asList: asList, asTable: asTable, insertPlan: insertPlan,
    };
  })();

  // ---- history (device-only): compact batches ----------------------------------------
  var History = {
    MAX: 20,
    pack: function (b) {
      return {
        at: b.at, g: b.gen, s: b.style, seed: b.seed, lbl: b.label || '',
        it: b.items.map(function (x) {
          return [x.t, x.hint || '', x.meta || '', x.type || '', x.seq.map(function (p) { return typeof p === 'string' ? p : [p.k, p.l, p.v, p.inv ? 1 : 0, p.src || '']; }), x.key || x.t, x.leadV || ''];
        }),
      };
    },
    unpack: function (p) {
      if (!p || !Array.isArray(p.it) || !Engine.GEN[p.g]) return null;
      return {
        at: +p.at || 0, gen: p.g, style: String(p.s || ''), seed: String(p.seed || ''), label: String(p.lbl || ''),
        items: p.it.filter(function (x) { return Array.isArray(x) && typeof x[0] === 'string'; }).map(function (x) {
          var seq = Array.isArray(x[4]) ? x[4].map(function (q) { return Array.isArray(q) ? { k: String(q[0]), l: String(q[1]), v: String(q[2]), inv: !!q[3], src: String(q[4] || '') } : String(q); }) : [x[0]];
          return { t: x[0], hint: String(x[1] || ''), meta: String(x[2] || ''), type: String(x[3] || ''), seq: seq, key: String(x[5] || x[0]), leadV: String(x[6] || ''), gen: p.g, style: String(p.s || '') };
        }),
      };
    },
    push: function (list, batch) {
      if (!batch || !batch.items || !batch.items.length) return list;
      var out = [History.pack(batch)].concat(list || []);
      if (out.length > History.MAX) out.length = History.MAX;
      return out;
    },
  };

  var Model = { Engine: Engine, Favs: Favs, History: History };
  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =========================================================================
  // Panel UI
  // =========================================================================
  var Cade = window.Cade;
  Cade.loadCSS('namegen.css');
  var BASE = (function () { try { return Cade.baseURL() || ''; } catch (e) { return ''; } })();   // only valid at load time

  var E = Engine, GEN = E.GEN;
  var PANEL_ID = 'namegen-panel';
  var TITLE = '📛 Name Generator';
  var PREFS_KEY = 'cade-namegen-prefs', HIST_KEY = 'cade-namegen-history', SHADOW_KEY = 'cade-namegen-shadow';
  var COUNTS = [10, 12, 15, 20];
  var ROW_H = 56;                       // favorites rows, px (matches namegen.css)
  var FILTER_KEYS = ['min', 'max', 'starts', 'contains', 'sylMin', 'sylMax'];
  var BLOB_WARN = 240000;               // the synced blob holds 256 KB
  var STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.6L12 16.5l-5.1 2.7 1-5.6-4.1-4 5.7-.8z" stroke-linejoin="round"/></svg>';
  var SVG = {
    copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6A1.5 1.5 0 0 0 14 4.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/></svg>',
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6l-6 6 6 6"/></svg>',
    chev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>',
    dice: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="4.5" width="15" height="15" rx="3"/><circle cx="9" cy="9" r="1.1" fill="currentColor" stroke="none"/><circle cx="15" cy="15" r="1.1" fill="currentColor" stroke="none"/><circle cx="15" cy="9" r="1.1" fill="currentColor" stroke="none"/><circle cx="9" cy="15" r="1.1" fill="currentColor" stroke="none"/></svg>',
  };

  var blob = null, state = null, P = null, prefs = null, hist = null;
  var DATA = null, dataP = null;
  var lastByGen = {};                   // this session's latest batch per generator (survives close / reopen)
  var favDirty = false, persistT = 0, histT = 0, prefsT = 0, warnedSize = false;

  // ---- small utils ----------------------------------------------------------------------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function nowS() { return Math.floor(Date.now() / 1000); }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 1800); } catch (e) {} }
  function haptic(ms) { try { if (Cade.haptic) Cade.haptic(ms); } catch (e) {} }
  function isMin() { return !!(P && Cade.isMinimized && Cade.isMinimized(P.el)); }
  function q(sel) { return P ? P.el.querySelector(sel) : null; }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function copyObj(o) { var r = {}; for (var k in o) if (own(o, k)) r[k] = o[k]; return r; }
  function plural(n, w, ws) { return n + ' ' + (n === 1 ? w : (ws || w + 's')); }
  function coarse() { try { return window.matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } }
  function storeGet(k) { try { return Cade.store.get(k); } catch (e) { return null; } }
  function storeSet(k, v) { try { Cade.store.set(k, v); } catch (e) {} }
  function ago(ms) {
    var s = Math.max(0, (Date.now() - ms) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + ' min ago';
    if (s < 86400) return Math.floor(s / 3600) + ' h ago';
    if (s < 172800) return 'yesterday';
    return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }
  function copyText(text, what) {
    var ok = function () { toast((what || 'Name') + ' copied', 'success', 1300); haptic(8); };
    var legacy = function () {
      try {
        var ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; ta.style.top = '0';
        document.body.appendChild(ta); ta.select();
        var r = document.execCommand('copy');
        ta.remove();
        if (r) ok(); else toast('Couldn’t copy', 'error');
      } catch (e) { toast('Couldn’t copy', 'error'); }
      if (P) refocus();
    };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(ok, legacy); return; }
    } catch (e) { /* fall through */ }
    legacy();
  }

  // ---- preferences (device only) -------------------------------------------------------------
  function loadPrefs() {
    var p = { gen: 'fantasy', sty: {}, opts: {}, filt: {}, count: 12, target: 'fav', optsOpen: false, favCol: 'all' }, raw = null;
    try { raw = JSON.parse(storeGet(PREFS_KEY) || 'null'); } catch (e) {}
    if (raw && typeof raw === 'object') {
      if (GEN[raw.gen]) p.gen = raw.gen;
      ['sty', 'opts', 'filt'].forEach(function (k) { if (raw[k] && typeof raw[k] === 'object' && !Array.isArray(raw[k])) p[k] = raw[k]; });
      if (COUNTS.indexOf(+raw.count) >= 0) p.count = +raw.count;
      if (typeof raw.target === 'string') p.target = raw.target;
      if (typeof raw.favCol === 'string') p.favCol = raw.favCol;
      p.optsOpen = raw.optsOpen === true;
      if (+raw.tipN > 0) p.tipN = Math.min(99, Math.floor(+raw.tipN));
    }
    prefs = p;
  }
  function savePrefsSoon() { clearTimeout(prefsT); prefsT = setTimeout(savePrefsNow, 500); }
  function savePrefsNow() { clearTimeout(prefsT); prefsT = 0; if (prefs) storeSet(PREFS_KEY, JSON.stringify(prefs)); }
  function styleOf(gen) {
    var g = GEN[gen], s = prefs.sty[gen];
    return g.styles.some(function (x) { return x.id === s; }) ? s : g.styles[0].id;
  }
  function optsOf(gen) { return E.optsFor(GEN[gen], prefs.opts[gen] || {}); }
  function filtOf(gen) { var f = prefs.filt[gen]; return f && typeof f === 'object' ? f : {}; }
  function visibleOpts(g, st) {
    return g.opts.filter(function (d) {
      if (d.showFor && d.showFor.indexOf(st) < 0) return false;
      if (d.hideFor && d.hideFor.indexOf(st) >= 0) return false;
      return true;
    });
  }

  // ---- history (device only) ---------------------------------------------------------------
  function loadHist() {
    if (hist) return;
    var raw = null;
    try { raw = JSON.parse(storeGet(HIST_KEY) || '[]'); } catch (e) {}
    hist = Array.isArray(raw) ? raw.filter(function (x) { return !!History.unpack(x); }).slice(0, History.MAX) : [];
  }
  function saveHistSoon() { clearTimeout(histT); histT = setTimeout(saveHistNow, 800); }
  function saveHistNow() { clearTimeout(histT); histT = 0; if (hist) storeSet(HIST_KEY, JSON.stringify(hist)); }
  function pushHist(b, coalesce) {
    loadHist();
    if (!b.items.length) return;
    var top = hist[0];
    // quick option tweaks replace the tweak before them rather than piling up (never an explicit batch)
    if (coalesce && top && P && top === P.autoTop && top.g === b.gen && b.at - top.at < 8000) hist.shift();
    hist = History.push(hist, b);
    if (P) P.autoTop = coalesce ? hist[0] : null;
    saveHistSoon();
  }

  // ---- favorites: synced blob + local shadow ----------------------------------------------
  function loadFavs() {
    if (state) return;
    var ns = nowS(), shadow = null;
    try { blob = Cade.syncedBlob('namegen', { onChange: onRemote }); } catch (e) { blob = null; }
    var cur = Favs.normalize(blob ? blob.get() : null, ns);
    try { shadow = JSON.parse(storeGet(SHADOW_KEY) || 'null'); } catch (e) {}
    state = shadow ? Favs.merge(Favs.normalize(shadow, ns), cur) : cur;
    // A remote copy replaced this device's data while the widget wasn't loaded: put the local edits back.
    if (shadow && !Favs.same(state, cur)) { favDirty = true; persistNow(); }
  }
  function persistSoon() { favDirty = true; clearTimeout(persistT); persistT = setTimeout(persistNow, 450); }
  function persistNow() {
    clearTimeout(persistT); persistT = 0;
    if (!favDirty || !state) return;
    favDirty = false;
    var ser = Favs.serialize(state), json = JSON.stringify(ser);
    if (json.length > BLOB_WARN && !warnedSize) { warnedSize = true; toast('Favorites are near the sync size limit — remove some or trim notes', 'error', 4000); }
    try { if (blob) blob.set(ser); } catch (e) {}
    storeSet(SHADOW_KEY, json);
  }
  // A newer copy from another device: merge ours in and push back only if that added something.
  function onRemote(data) {
    var remote = Favs.normalize(data, nowS());
    if (!state) state = Favs.empty();
    state = Favs.merge(state, remote);
    if (!Favs.same(state, remote)) persistSoon();
    else storeSet(SHADOW_KEY, JSON.stringify(Favs.serialize(state)));
    favsChanged();
  }
  function flushAll() { flushNote(); persistNow(); saveHistNow(); savePrefsNow(); }
  function target() { return Favs.col(state, prefs.target) ? prefs.target : 'fav'; }
  function favCol() { return prefs.favCol === 'all' || Favs.col(state, prefs.favCol) ? prefs.favCol : 'all'; }

  // ---- real-name data: fetched the first time People runs -----------------------------------
  function loadData(then) {
    if (DATA) { then(); return; }
    if (P) { P.loading = true; renderRes(); }
    if (!dataP) {
      dataP = fetch(BASE + 'namegen-data.txt').then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.text();
      }).then(function (t) {
        var d = E.decodeData(t);
        if (!d.ok) throw new Error('bad data');
        return d;
      });
    }
    dataP.then(function (d) { DATA = d; }, function () { dataP = null; DATA = E.fallbackData(); }).then(function () {
      if (!P) return;
      P.loading = false;
      then();
    });
  }

  // ---- generating ------------------------------------------------------------------------------
  function resetSeedPage() { var s = E.parseSeed(P.seedText); P.seedBase = s.base; P.seedPage = s.page; }
  function nextSeed() {
    if (!P.seedBase) return E.randomSeed();
    var s = E.seedStr(P.seedBase, P.seedPage);
    P.seedPage++;
    return s;
  }
  function generateNow(why) {
    if (!P) return;
    clearTimeout(P.autoT); P.autoT = 0;
    var gen = prefs.gen, g = GEN[gen];
    if (g.needsData && !DATA) { loadData(function () { if (P && prefs.gen === gen) generateNow(why); }); return; }
    var style = styleOf(gen), f = filtOf(gen), filters = {};
    FILTER_KEYS.forEach(function (k) { if (f[k] != null) filters[k] = f[k]; });
    var seed = nextSeed();
    var r = E.generate({ gen: gen, style: style, opts: optsOf(gen), filters: filters, locks: copyObj(P.locks), seed: seed, count: prefs.count }, DATA);
    setBatch({ at: Date.now(), gen: gen, style: style, seed: seed, label: '', items: r.items, short: r.exhausted }, why);
    if (why === 'go') haptic(6);
  }
  function scheduleAuto(ms) { clearTimeout(P.autoT); P.autoT = setTimeout(function () { generateNow('auto'); }, ms || 650); }
  function setBatch(b, why) {
    if (why !== 'like' && why !== 'back') P.prev = null;
    P.batch = b;
    lastByGen[b.gen] = b;
    P.sel = -1;
    if (why !== 'restore' && why !== 'back') {
      pushHist(b, why === 'auto');
      if ((prefs.tipN || 0) < 6) { prefs.tipN = (prefs.tipN || 0) + 1; savePrefsSoon(); }
    }
    renderRes();
    updateNext();
    if (why !== 'restore') announce(b.items.length ? plural(b.items.length, 'new name') + (b.label ? ' ' + b.label.toLowerCase() : '') : 'Nothing fits these filters');
  }
  function moreLike(i) {
    var it = P.batch && P.batch.items[i];
    if (!it) return;
    var g = GEN[it.gen];
    if (g.needsData && !DATA) { loadData(function () { if (P) moreLike(i); }); return; }
    var seed = E.randomSeed(), vs = E.mutate(it, { gen: it.gen, style: it.style, opts: optsOf(it.gen), seed: seed }, DATA, prefs.count - 1);
    if (!vs.length) { toast('No close variants of that one — try Generate'); return; }
    if (!P.batch.like || !P.prev) P.prev = P.batch;     // Back returns to the batch the chain started from
    setBatch({ at: Date.now(), gen: it.gen, style: it.style, seed: seed, label: 'Like “' + it.t + '”', items: [it].concat(vs), like: true }, 'like');
    scrollResIntoView();
  }
  function keep(i, k) {
    var it = P.batch && P.batch.items[i], part = null;
    if (!it) return;
    E.partsOf(it).forEach(function (p) { if (p.k === k && !part) part = p; });
    if (!part) return;
    if (it.style !== styleOf(prefs.gen)) { prefs.sty[prefs.gen] = it.style; savePrefsSoon(); renderTop(); }
    P.locks[k] = part.v;
    resetSeedPage();
    generateNow('keep');
  }
  function unlock(k) {
    if (k) delete P.locks[k]; else P.locks = {};
    resetSeedPage();
    generateNow('keep');
  }

  // ---- actions on names ---------------------------------------------------------------------------
  function star(i) {
    var it = P.batch && P.batch.items[i];
    if (!it) return;
    var on = Favs.toggle(state, { t: it.t, type: it.type, hint: it.hint }, target(), nowS());
    persistSoon();
    haptic(on ? 10 : 6);
    updateRowStar(i);
    updateHead(on);
    announce((on ? 'Saved ' : 'Removed ') + it.t);
  }
  function editor() {
    var ed = Cade.editor;
    if (!ed || !ed.state) { toast('Open a note to insert into', 'error'); return null; }
    if (ed.state.readOnly) { toast('Read-only mode — editing is locked', 'error', 2000); return null; }
    return ed;
  }
  function insertText(text) {
    var ed = editor();
    if (!ed) return false;
    var sel = ed.state.selection.main;
    ed.dispatch({ changes: { from: sel.from, to: sel.to, insert: text }, selection: { anchor: sel.from + text.length }, scrollIntoView: true, userEvent: 'input.namegen' });
    toast('Inserted “' + (text.length > 40 ? text.slice(0, 39) + '…' : text) + '” — Ctrl+Z to undo', 'success', 1800);
    return true;
  }
  function insertBlock(kind) {
    var list = Favs.inCol(state, favCol());
    if (!list.length) return;
    var ed = editor();
    if (!ed) return;
    var text = kind === 'table' ? Favs.asTable(list) : Favs.asList(list);
    var doc = ed.state.doc, line = doc.lineAt(ed.state.selection.main.head);
    var prev = line.number > 1 ? doc.line(line.number - 1).text : null, next = line.number < doc.lines ? doc.line(line.number + 1).text : null;
    var plan = Favs.insertPlan(line.text, line.from, line.to, prev, next, text);
    ed.dispatch({ changes: { from: plan.from, to: plan.to, insert: plan.insert }, selection: { anchor: plan.from + plan.cursor }, scrollIntoView: true, userEvent: 'input.namegen' });
    toast((kind === 'table' ? 'Table' : 'List') + ' of ' + plural(list.length, 'name') + ' inserted — Ctrl+Z to undo', 'success', 2000);
  }

  // ---- rendering: generator view -------------------------------------------------------------------
  function gensHtml() {
    return '<div class="ng-gens" role="tablist" aria-label="Generator">' + E.GENS.map(function (g) {
      var on = g.id === prefs.gen;
      return '<button type="button" class="ng-gen' + (on ? ' on' : '') + '" role="tab" aria-selected="' + on + '" data-act="gen" data-v="' + g.id + '">' +
        '<span class="ng-gi" aria-hidden="true">' + esc(g.icon) + '</span>' + esc(g.label) + '</button>';
    }).join('') + '</div>';
  }
  function stylesHtml() {
    var g = GEN[prefs.gen], st = styleOf(prefs.gen);
    if (g.styles.length < 2) {
      return '<div class="ng-src">Real names: US Social Security baby names, 1880–2017, and 2010 US Census surnames.</div>';
    }
    return '<div class="ng-styles" role="radiogroup" aria-label="Style">' + g.styles.map(function (s) {
      var on = s.id === st;
      return '<button type="button" class="ng-sty' + (on ? ' on' : '') + '" role="radio" aria-checked="' + on + '" data-act="style" data-v="' + s.id + '">' + esc(s.label) + '</button>';
    }).join('') + '</div>';
  }
  function optLabel(d, v) { for (var i = 0; i < (d.o || []).length; i++) if (d.o[i][0] === v) return d.o[i][1]; return String(v); }
  function optSummary() {
    var gen = prefs.gen, g = GEN[gen], o = optsOf(gen), st = styleOf(gen), bits = [];
    visibleOpts(g, st).forEach(function (d) {
      var v = o[d.k];
      if (v === d.d) return;
      if (d.t === 'toggle') bits.push((v ? '' : 'no ') + d.l.toLowerCase());
      else if (d.t === 'range') bits.push(d.l.toLowerCase() + ' ' + v);
      else bits.push(optLabel(d, v));
    });
    var f = E.cleanFilters(filtOf(gen));
    if (f.min && f.max) bits.push(f.min === f.max ? f.min + ' letters' : f.min + '–' + f.max + ' letters');
    else if (f.min) bits.push(f.min + '+ letters');
    else if (f.max) bits.push('≤ ' + f.max + ' letters');
    if (f.starts) bits.push('starts “' + f.starts + '”');
    if (f.contains) bits.push('has “' + f.contains + '”');
    if (g.syl && (f.sylMin || f.sylMax)) {
      bits.push(f.sylMin && f.sylMax ? (f.sylMin === f.sylMax ? plural(f.sylMin, 'syllable') : f.sylMin + '–' + f.sylMax + ' syllables') : f.sylMin ? f.sylMin + '+ syllables' : '≤ ' + plural(f.sylMax, 'syllable'));
    }
    if (P.seedBase) bits.push('seed ' + P.seedBase);
    return bits.length ? bits.join(' · ') : 'Defaults';
  }
  function optCtl(d, v) {
    if (d.t === 'seg') {
      return '<div class="ng-seg" role="radiogroup" aria-label="' + esc(d.l) + '">' + d.o.map(function (x) {
        var on = x[0] === v;
        return '<button type="button" role="radio" aria-checked="' + on + '"' + (on ? ' class="on"' : '') + ' data-act="oset" data-k="' + esc(d.k) + '" data-v="' + esc(x[0]) + '">' + esc(x[1]) + '</button>';
      }).join('') + '</div>';
    }
    if (d.t === 'select') {
      return '<select class="ng-in ng-select" data-o="' + esc(d.k) + '" aria-label="' + esc(d.l) + '">' + d.o.map(function (x) {
        return '<option value="' + esc(x[0]) + '"' + (x[0] === v ? ' selected' : '') + '>' + esc(x[1]) + '</option>';
      }).join('') + '</select>';
    }
    if (d.t === 'range') {
      return '<div class="ng-range"><span class="ng-rl">' + esc(d.lo) + '</span>' +
        '<input type="range" min="' + d.min + '" max="' + d.max + '" step="5" value="' + v + '" data-o="' + esc(d.k) + '" aria-label="' + esc(d.l) + '" aria-valuetext="' + v + ' of ' + d.max + '">' +
        '<span class="ng-rl">' + esc(d.hi) + '</span><b class="ng-rv" data-rv="' + esc(d.k) + '">' + v + '</b></div>';
    }
    return '<button type="button" class="ng-sw' + (v ? ' on' : '') + '" role="switch" aria-checked="' + !!v + '" aria-label="' + esc(d.l) + '" data-act="otog" data-k="' + esc(d.k) + '"><i></i></button>';
  }
  function numIn(k, ph, v) {
    return '<input class="ng-in ng-num" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" data-f="' + k + '" placeholder="' + ph + '" value="' + esc(v == null ? '' : v) + '" aria-label="' + ph + '" autocomplete="off">';
  }
  function optBodyHtml() {
    var gen = prefs.gen, g = GEN[gen], st = styleOf(gen), o = optsOf(gen), f = filtOf(gen), rows = [];
    visibleOpts(g, st).forEach(function (d) {
      rows.push('<div class="ng-orow"><span class="ng-ol">' + esc(d.l) + '</span><div class="ng-oc">' + optCtl(d, o[d.k]) + '</div></div>');
    });
    rows.push('<div class="ng-orow"><span class="ng-ol">Length</span><div class="ng-oc ng-pair">' + numIn('min', 'min', f.min) + '<span class="ng-dash">–</span>' + numIn('max', 'max', f.max) + '<span class="ng-unit">letters</span></div></div>');
    rows.push('<div class="ng-orow"><span class="ng-ol">Starts with</span><div class="ng-oc"><input class="ng-in" type="text" data-f="starts" maxlength="12" value="' + esc(f.starts || '') + '" placeholder="any letters" autocomplete="off" autocapitalize="off" spellcheck="false"></div></div>');
    rows.push('<div class="ng-orow"><span class="ng-ol">Contains</span><div class="ng-oc"><input class="ng-in" type="text" data-f="contains" maxlength="8" value="' + esc(f.contains || '') + '" placeholder="any letters" autocomplete="off" autocapitalize="off" spellcheck="false"></div></div>');
    if (g.syl) rows.push('<div class="ng-orow"><span class="ng-ol">Syllables</span><div class="ng-oc ng-pair">' + numIn('sylMin', 'min', f.sylMin) + '<span class="ng-dash">–</span>' + numIn('sylMax', 'max', f.sylMax) + '<span class="ng-unit">' + (gen === 'people' ? 'first name' : gen === 'fantasy' ? 'given name' : 'main word') + '</span></div></div>');
    rows.push('<div class="ng-orow"><span class="ng-ol">Seed</span><div class="ng-oc ng-seedc"><input class="ng-in" type="text" data-f="seed" maxlength="40" value="' + esc(P.seedText) + '" placeholder="random each batch" autocomplete="off" autocapitalize="off" spellcheck="false">' +
      '<span class="ng-next" data-next>' + nextHtml() + '</span></div></div>');
    rows.push('<div class="ng-ofoot"><span class="ng-help">Same seed + same settings = the same names.</span><button type="button" class="ng-btn quiet" data-act="oreset">Reset</button></div>');
    return rows.join('');
  }
  function nextHtml() { return P.seedBase ? 'next: <b>' + esc(E.seedStr(P.seedBase, P.seedPage)) + '</b>' : ''; }
  function optBoxHtml() {
    var open = prefs.optsOpen;
    return '<div class="ng-optbox' + (open ? ' open' : '') + '">' +
      '<button type="button" class="ng-optsum" data-act="opts" aria-expanded="' + open + '" aria-controls="ng-optbody">' +
      '<span class="ng-lbl">Options</span><span class="ng-sumtx">' + esc(optSummary()) + '</span><span class="ng-chev">' + SVG.chev + '</span></button>' +
      '<div class="ng-optbody" id="ng-optbody"' + (open ? '' : ' hidden') + '>' + (open ? optBodyHtml() : '') + '</div></div>';
  }
  function partsFor(it) {
    var seen = {};
    return E.partsOf(it).filter(function (p) {
      if (!p.v || !/\S/.test(p.v) || seen[p.k]) return false;
      seen[p.k] = 1;
      return true;
    });
  }
  function actsHtml(it) {
    var parts = partsFor(it), keepH = '';
    if (parts.length > 1) {
      keepH = '<div class="ng-keep"><span class="ng-lbl">Keep</span>' + parts.map(function (p) {
        var kept = own(P.locks, p.k) && P.locks[p.k] === p.v;
        return '<button type="button" class="ng-chip' + (kept ? ' kept' : '') + '" data-act="' + (kept ? 'unlock' : 'keep') + '" data-k="' + esc(p.k) + '" title="' +
          (kept ? 'Kept — tap to let it change' : 'Keep this ' + esc(p.l.toLowerCase()) + ', reroll the rest') + '"><i>' + esc(p.l) + '</i>' + esc(p.v) + '</button>';
      }).join('') + '</div>';
    }
    return '<div class="ng-acts">' +
      '<div class="ng-abtns"><button type="button" class="ng-btn" data-act="insert" title="Insert at the cursor (I)">Insert</button>' +
      '<button type="button" class="ng-btn" data-act="like" title="Variations on this name (M)">More like this</button></div>' + keepH + '</div>';
  }
  function rowHtml(it, i) {
    var on = Favs.has(state, target(), it.t), sel = P.sel === i, src = P.batch.like && i === 0, sub = [];
    if (src) sub.push('<span class="ng-srcl">original</span>');
    if (it.hint) sub.push('<span class="ng-say"><i>say</i>' + esc(it.hint) + '</span>');
    if (it.meta) sub.push('<span class="ng-meta">' + esc(it.meta) + '</span>');
    return '<div class="ng-row' + (sel ? ' sel' : '') + (src ? ' src' : '') + '" data-i="' + i + '" role="listitem">' +
      '<button type="button" class="ng-star' + (on ? ' on' : '') + '" data-act="star" aria-pressed="' + on + '" aria-label="Favorite ' + esc(it.t) + '" title="Favorite (F)">' + STAR + '</button>' +
      '<div class="ng-tx" data-act="sel" tabindex="0" role="button" aria-expanded="' + sel + '">' +
      '<div class="ng-nm">' + esc(it.t) + '</div>' + (sub.length ? '<div class="ng-sub">' + sub.join('') + '</div>' : '') + '</div>' +
      '<button type="button" class="ng-ib" data-act="copy" aria-label="Copy ' + esc(it.t) + '" title="Copy (C)">' + SVG.copy + '</button>' +
      (sel ? actsHtml(it) : '') + '</div>';
  }
  function colOptions(sel, withNew) {
    return state.cols.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === sel ? ' selected' : '') + '>' + esc(c.n) + '</option>'; }).join('') +
      (withNew ? '<option value="+">+ New collection…</option>' : '');
  }
  function resHtml() {
    var b = P.batch, g = GEN[prefs.gen], out = '';
    if (P.loading) return '<div class="ng-load" role="status"><span class="ng-spin" aria-hidden="true"></span>Loading 17,000 real names…</div>';
    if (g.needsData && DATA && DATA.fallback) {
      out += '<div class="ng-note">The full name list couldn’t load, so this is a short built-in one. <button type="button" class="ng-link" data-act="retry">Try again</button></div>';
    }
    var locks = Object.keys(P.locks);
    if (locks.length) {
      out += '<div class="ng-locks"><span class="ng-lbl">Keeping</span>' + locks.map(function (k) {
        return '<button type="button" class="ng-chip kept" data-act="unlock" data-k="' + esc(k) + '" aria-label="Stop keeping ' + esc(P.locks[k]) + '">' + esc(P.locks[k]) + '<span class="ng-cx">' + SVG.x + '</span></button>';
      }).join('') + (locks.length > 1 ? '<button type="button" class="ng-link" data-act="unlock">Clear</button>' : '') + '</div>';
    }
    if (!b) {
      return out + '<div class="ng-empty"><b>Pick a generator and a style</b>, then press Generate' + (coarse() ? '' : ' (or Space)') + '. Star the names you like — they’re saved in collections that sync to your other devices.</div>';
    }
    var head = '<div class="ng-rhead">';
    if (b.like) {
      head += (P.prev ? '<button type="button" class="ng-ib ng-backb" data-act="likeback" aria-label="Back to the previous batch" title="Back">' + SVG.back + '</button>' : '') +
        '<span class="ng-rt">' + esc(b.label) + '</span>';
    } else {
      head += '<span class="ng-lbl">' + plural(b.items.length, 'name') + '</span>' +
        '<button type="button" class="ng-seed" data-act="seedcopy" title="Copy this batch’s seed — put it in Options › Seed to get the same names again">seed <b>' + esc(b.seed) + '</b></button>';
    }
    head += '<span class="ng-sp"></span><label class="ng-to"><span class="ng-tostar" aria-hidden="true">' + STAR + '</span><span class="ng-sr">Star saves to</span>' +
      '<select class="ng-select ng-tosel" data-f="target" title="Stars save to this collection">' + colOptions(target(), true) + '</select></label></div>';
    out += head;
    if (!b.items.length) {
      return out + '<div class="ng-empty"><b>Nothing fits these filters.</b> Loosen the length, starts-with, contains or syllable limits' + (locks.length ? ', or stop keeping parts' : '') + '.' +
        '<div class="ng-erow"><button type="button" class="ng-btn" data-act="freset">Clear filters</button></div></div>';
    }
    out += '<div class="ng-list" role="list">' + b.items.map(rowHtml).join('') + '</div>';
    if (b.short && b.items.length < prefs.count && !b.like) out += '<div class="ng-note">Only ' + plural(b.items.length, 'name fits', 'names fit') + ' these filters — loosen them for more.</div>';
    if ((prefs.tipN || 0) < 6) {
      out += '<div class="ng-tip">Tap a name to insert it, keep part of it or get more like it.' + (coarse() ? '' : ' Keys: <kbd>Space</kbd> new batch · <kbd>↑</kbd><kbd>↓</kbd> move · <kbd>F</kbd> favorite · <kbd>C</kbd> copy · <kbd>I</kbd> insert · <kbd>M</kbd> more like this') + '</div>';
    }
    return out;
  }
  function footHtml() {
    return '<div class="ng-foot"><label class="ng-cnt"><span class="ng-lbl">Batch</span><select class="ng-select" data-f="count" aria-label="Names per batch">' +
      COUNTS.map(function (n) { return '<option value="' + n + '"' + (n === prefs.count ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label>' +
      '<button type="button" class="ng-btn primary ng-go" data-act="go">' + SVG.dice + '<span>Generate</span>' + (coarse() ? '' : '<kbd>Space</kbd>') + '</button></div>';
  }
  function genHtml() {
    return '<div class="ng-scroll" data-scroll>' + gensHtml() + '<div class="ng-top">' + stylesHtml() + optBoxHtml() + '</div>' +
      '<div class="ng-res" aria-live="off">' + resHtml() + '</div></div>' + footHtml();
  }

  // ---- rendering: favorites view (virtualized) -----------------------------------------------------
  function vhead(title, right) {
    return '<div class="ng-vhead"><button type="button" class="ng-ib ng-backb" data-act="back" aria-label="Back to the generator" title="Back (Esc)">' + SVG.back + '</button>' +
      '<span class="ng-ttl">' + title + '</span><span class="ng-sp"></span>' + (right || '') + '</div>';
  }
  function favsHtml() {
    var c = Favs.counts(state), sel = favCol(), list = Favs.inCol(state, sel);
    P.favList = list;
    var chip = function (id, name, n) {
      var on = id === sel;
      return '<button type="button" class="ng-col' + (on ? ' on' : '') + '" role="tab" aria-selected="' + on + '" data-act="col" data-v="' + esc(id) + '">' + esc(name) + '<span class="ng-cn">' + (n || 0) + '</span></button>';
    };
    var chips = '<div class="ng-cols" role="tablist" aria-label="Collections">' + chip('all', 'All', c.all) +
      state.cols.map(function (col) { return chip(col.id, col.n, c[col.id]); }).join('') +
      '<button type="button" class="ng-col ng-colnew" data-act="colnew">＋ New</button></div>';
    var tools = '<div class="ng-ftools">' +
      (list.length ? '<button type="button" class="ng-btn" data-act="ins" data-v="list" title="Insert these names into the note as a bulleted list">Insert list</button>' +
        '<button type="button" class="ng-btn" data-act="ins" data-v="table" title="Insert a table: name, type, notes">Insert table</button>' +
        '<button type="button" class="ng-btn" data-act="copyall">Copy</button>' : '') +
      '<span class="ng-sp"></span>' + (sel !== 'all' ? '<button type="button" class="ng-btn quiet" data-act="coledit" title="Rename or delete this collection">Edit</button>' : '') + '</div>';
    var body;
    if (list.length) body = '<div class="ng-vwrap" data-vwrap><div class="ng-vin" role="list" style="height:' + list.length * ROW_H + 'px"></div></div>';
    else if (!c.all) body = '<div class="ng-empty"><b>No favorites yet.</b> Tap the ☆ beside any generated name to keep it. The menu above the results picks which collection a star saves to — make one per project, campaign or story.</div>';
    else body = '<div class="ng-empty"><b>This collection is empty.</b> Choose it in the “star saves to” menu above the results, then star names — or move a favorite here from its details.</div>';
    var undo = P.undo ? '<div class="ng-undo" role="status"><span>Removed “' + esc(P.undo.t) + '”</span><button type="button" class="ng-link" data-act="undo">Undo</button></div>' : '';
    return vhead('Favorites', '<span class="ng-lbl">' + plural(c.all, 'name') + ' · synced</span>') + chips + tools + undo + body;
  }
  function favRowHtml(f, i, all) {
    var col = all ? Favs.col(state, f.c) : null, sub = [];
    if (f.g) sub.push(esc(f.g));
    if (col && f.c !== 'fav') sub.push('<span class="ng-fcol">' + esc(col.n) + '</span>');
    if (f.n) sub.push('<span class="ng-fnote">' + esc(f.n.split('\n')[0]) + '</span>');
    return '<div class="ng-frow" role="listitem" style="top:' + i * ROW_H + 'px" data-id="' + esc(f.id) + '">' +
      '<button type="button" class="ng-ftx" data-act="fopen" aria-label="' + esc(f.t) + ' — details">' +
      '<span class="ng-nm">' + esc(f.t) + '</span>' + (sub.length ? '<span class="ng-sub">' + sub.join(' · ') + '</span>' : '') + '</button>' +
      '<button type="button" class="ng-ib" data-act="fcopy" aria-label="Copy ' + esc(f.t) + '" title="Copy">' + SVG.copy + '</button>' +
      '<button type="button" class="ng-star on" data-act="funstar" aria-label="Remove ' + esc(f.t) + ' from favorites" title="Remove">' + STAR + '</button></div>';
  }
  function vRender(force) {
    var w = q('[data-vwrap]'), inn = w && w.firstChild;
    if (!inn || !P.favList) return;
    var list = P.favList, top = w.scrollTop, h = w.clientHeight || 480;
    var a = Math.max(0, Math.floor(top / ROW_H) - 6), z = Math.min(list.length, Math.ceil((top + h) / ROW_H) + 6);
    if (!force && P.vA === a && P.vZ === z) return;
    var ae = document.activeElement, fid = null, fact = null;
    if (ae && inn.contains(ae)) { var r = ae.closest('.ng-frow'); fid = r && r.getAttribute('data-id'); fact = ae.getAttribute('data-act'); }
    P.vA = a; P.vZ = z;
    var all = favCol() === 'all', html = '';
    for (var i = a; i < z; i++) html += favRowHtml(list[i], i, all);
    inn.innerHTML = html;
    if (fid) { var b = inn.querySelector('.ng-frow[data-id="' + fid + '"] [data-act="' + fact + '"]'); if (b) b.focus({ preventScroll: true }); }
  }
  function onScroll(e) {
    if (!P || !e.target || !e.target.hasAttribute || !e.target.hasAttribute('data-vwrap')) return;
    if (P.raf) return;
    P.raf = requestAnimationFrame(function () { if (!P) return; P.raf = 0; vRender(false); });
  }

  // ---- rendering: history view -----------------------------------------------------------------------
  function histHtml() {
    loadHist();
    var rows = hist.map(function (p, i) {
      var g = GEN[p.g], title = p.lbl || (g.label + (g.styles.length > 1 ? ' · ' + E.labelOf(p.g, p.s) : ''));
      var names = p.it.slice(0, 5).map(function (x) { return x[0]; }).join(', ') + (p.it.length > 5 ? ', …' : '');
      return '<button type="button" class="ng-hrow" data-act="hopen" data-i="' + i + '"><span class="ng-hic" aria-hidden="true">' + esc(g.icon) + '</span>' +
        '<span class="ng-htx"><span class="ng-hl"><b>' + esc(title) + '</b><span class="ng-ago">' + esc(ago(p.at)) + ' · ' + p.it.length + '</span></span>' +
        '<span class="ng-hp">' + esc(names) + '</span></span></button>';
    });
    var clear = rows.length ? '<button type="button" class="ng-btn quiet' + (P.armClear ? ' danger' : '') + '" data-act="hclear">' + (P.armClear ? 'Clear all?' : 'Clear') + '</button>' : '';
    return vhead('Recent batches', clear) + (rows.length ? '<div class="ng-scroll ng-hlist">' + rows.join('') + '</div>'
      : '<div class="ng-empty"><b>No batches yet.</b> Every batch you generate lands here — the last ' + History.MAX + ', kept on this device — so a name you passed over is never lost. Tap one to bring it back.</div>');
  }

  // ---- sheets (favorite details, collections) -------------------------------------------------------
  function sheetHtml() {
    var s = P.sheet, inner = '', label = '';
    if (s.kind === 'fav') {
      var f = Favs.find(state, s.id);
      if (!f) return '';
      var bits = [];
      if (f.h) bits.push('<span class="ng-say"><i>say</i>' + esc(f.h) + '</span>');
      if (f.g) bits.push(esc(f.g));
      if (f.a) bits.push('saved ' + esc(new Date(f.a * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })));
      var note = P.noteDraft && P.noteDraft.id === f.id ? P.noteDraft.v : f.n;
      label = f.t;
      inner = '<div class="ng-shead"><div class="ng-stitle">' + esc(f.t) + '</div><button type="button" class="ng-ib" data-act="sheetx" aria-label="Close" title="Close (Esc)">' + SVG.x + '</button></div>' +
        (bits.length ? '<div class="ng-smeta">' + bits.join('<span class="ng-dot">·</span>') + '</div>' : '') +
        '<label class="ng-field"><span class="ng-lbl">Notes <em data-nc>' + (note || '').length + '/' + Favs.NOTE_MAX + '</em></span>' +
        '<textarea class="ng-in" data-f="note" rows="3" maxlength="' + Favs.NOTE_MAX + '" placeholder="Who or what is it for? (goes in the table’s Notes column)">' + esc(note || '') + '</textarea></label>' +
        '<label class="ng-field"><span class="ng-lbl">Collection</span><select class="ng-in ng-select" data-f="move">' + colOptions(f.c, true) + '</select></label>' +
        '<div class="ng-srow"><button type="button" class="ng-btn" data-act="scopy">Copy</button><button type="button" class="ng-btn" data-act="sinsert">Insert</button>' +
        '<span class="ng-sp"></span><button type="button" class="ng-btn danger" data-act="sremove">Remove</button></div>';
    } else if (s.kind === 'newcol') {
      label = 'New collection';
      inner = '<div class="ng-shead"><div class="ng-stitle">New collection</div><button type="button" class="ng-ib" data-act="sheetx" aria-label="Close" title="Close (Esc)">' + SVG.x + '</button></div>' +
        '<label class="ng-field"><span class="ng-lbl">Name</span><input class="ng-in" type="text" data-f="colname" maxlength="40" placeholder="Villains, Ship names, Campaign 3…" autocomplete="off"></label>' +
        '<div class="ng-srow"><span class="ng-sp"></span><button type="button" class="ng-btn quiet" data-act="sheetx">Cancel</button><button type="button" class="ng-btn primary" data-act="colcreate">Create</button></div>';
    } else if (s.kind === 'col') {
      var c = Favs.col(state, s.id);
      if (!c) return '';
      var n = Favs.inCol(state, c.id).length;
      label = 'Collection ' + c.n;
      inner = '<div class="ng-shead"><div class="ng-stitle">Collection</div><button type="button" class="ng-ib" data-act="sheetx" aria-label="Close" title="Close (Esc)">' + SVG.x + '</button></div>' +
        '<label class="ng-field"><span class="ng-lbl">Name</span><input class="ng-in" type="text" data-f="colname" maxlength="40" value="' + esc(c.n) + '" autocomplete="off"></label>' +
        '<div class="ng-srow">' + (c.id === 'fav' ? '<span class="ng-help">The default collection can be renamed but not deleted.</span>'
          : '<button type="button" class="ng-btn danger' + (s.arm ? ' solid' : '') + '" data-act="coldel">' + (s.arm ? 'Delete it and ' + plural(n, 'name') + '?' : 'Delete') + '</button>') +
        '<span class="ng-sp"></span><button type="button" class="ng-btn primary" data-act="colsave">Save</button></div>';
    }
    return '<div class="ng-scrim" data-act="sheetx"></div><div class="ng-sheet" role="dialog" aria-modal="true" aria-label="' + esc(label) + '">' + inner + '</div>';
  }
  function renderSheet() {
    var host = q('.ng-sheethost');
    if (!host) return;
    var html = P.sheet ? sheetHtml() : '';
    if (P.sheet && !html) P.sheet = null;
    host.innerHTML = html;
    host.hidden = !html;
    P.el.classList.toggle('ng-has-sheet', !!html);
  }
  function openSheet(s) {
    flushNote();
    P.sheet = s;
    P.sheetFrom = document.activeElement;
    renderSheet();
    var f = q('.ng-sheet input, .ng-sheet textarea');
    if (f && (s.kind !== 'fav' || !coarse())) { try { f.focus({ preventScroll: true }); if (f.select && s.kind === 'col') f.select(); } catch (e) {} }
    else { var sh = q('.ng-sheet [data-act="sheetx"]'); if (sh) sh.focus({ preventScroll: true }); }
  }
  function closeSheet() {
    flushNote();
    var from = P.sheetFrom;
    P.sheet = null; P.sheetFrom = null;
    renderSheet();
    if (from && P.el.contains(from) && document.contains(from)) { try { from.focus({ preventScroll: true }); } catch (e) {} }
    else refocus();
  }
  function flushNote() {
    if (!P) return;
    clearTimeout(P.noteT); P.noteT = 0;
    var d = P.noteDraft;
    P.noteDraft = null;
    if (d && Favs.setNote(state, d.id, d.v, nowS())) { persistSoon(); if (P.view === 'favs') vRender(true); }
  }

  // ---- render + incremental updates -----------------------------------------------------------------
  function render() {
    if (!P) return;
    P.dirty = false;
    var hadFocus = P.el.contains(document.activeElement);
    if (P.view !== 'favs') P.favList = null;
    P.box.innerHTML = P.view === 'favs' ? favsHtml() : P.view === 'hist' ? histHtml() : genHtml();
    P.wrap.className = 'ng-wrap v-' + P.view;
    if (P.view === 'favs') { P.vA = P.vZ = -1; vRender(true); }
    if (P.view === 'gen') showActiveGen();
    renderSheet();
    updateHead();
    if (hadFocus && !P.el.contains(document.activeElement)) refocus();
  }
  function renderTop() {
    var top = q('.ng-top'), gens = q('.ng-gens');
    if (!top || !gens) return;
    gens.outerHTML = gensHtml();
    top.innerHTML = stylesHtml() + optBoxHtml();
    showActiveGen();
  }
  function renderRes() {
    var box = q('.ng-res');
    if (!box) return;
    var had = box.contains(document.activeElement), fi = -1, fact = null;
    if (had) { var r = document.activeElement.closest('.ng-row'); fi = r ? +r.getAttribute('data-i') : -1; fact = document.activeElement.getAttribute('data-act'); }
    box.innerHTML = resHtml();
    if (had) {
      var t = fi >= 0 && fact ? box.querySelector('.ng-row[data-i="' + fi + '"] [data-act="' + fact + '"]') : null;
      if (t) t.focus({ preventScroll: true }); else refocus();
    }
  }
  function updateSummary() { var s = q('.ng-sumtx'); if (s) s.textContent = optSummary(); }
  function updateNext() { var n = q('[data-next]'); if (n) n.innerHTML = nextHtml(); }
  function rowEl(i) { return q('.ng-row[data-i="' + i + '"]'); }
  function updateRowStar(i) {
    var r = rowEl(i), it = P.batch && P.batch.items[i];
    if (!r || !it) return;
    var on = Favs.has(state, target(), it.t), b = r.querySelector('.ng-star');
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
    if (on) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
  }
  function updateStars() { if (P && P.batch && P.view === 'gen') P.batch.items.forEach(function (it, i) { updateRowStar(i); }); }
  function updateHead(bump) {
    if (!P) return;
    var n = state.favs.length, b = P.el.querySelector('.ng-badge'), fb = P.el.querySelector('[data-act="favs"]'), hb = P.el.querySelector('[data-act="hist"]');
    if (b) { b.textContent = n > 999 ? '999+' : String(n); b.hidden = !n; if (bump) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); } }
    if (fb) { fb.classList.toggle('on', P.view === 'favs'); fb.setAttribute('aria-label', 'Favorites (' + n + ')'); fb.setAttribute('aria-pressed', String(P.view === 'favs')); }
    if (hb) { hb.classList.toggle('on', P.view === 'hist'); hb.setAttribute('aria-pressed', String(P.view === 'hist')); }
  }
  function setSel(i, focus) {
    if (!P.batch) return;
    if (i >= P.batch.items.length) i = -1;
    var old = P.sel;
    if (old >= 0) {
      var r = rowEl(old);
      if (r) { r.classList.remove('sel'); var a = r.querySelector('.ng-acts'); if (a) a.remove(); r.querySelector('.ng-tx').setAttribute('aria-expanded', 'false'); }
    }
    P.sel = i;
    if (i >= 0) {
      var r2 = rowEl(i);
      if (r2) {
        r2.classList.add('sel');
        r2.insertAdjacentHTML('beforeend', actsHtml(P.batch.items[i]));
        r2.querySelector('.ng-tx').setAttribute('aria-expanded', 'true');
        if (focus) r2.querySelector('.ng-tx').focus({ preventScroll: true });
        scrollRowIntoView(r2);
      }
    }
  }
  function scrollRowIntoView(r) {
    var sc = q('[data-scroll]'), foot = q('.ng-foot');
    if (!sc || !r) return;
    var a = r.getBoundingClientRect(), b = sc.getBoundingClientRect(), bottom = foot ? Math.min(b.bottom, foot.getBoundingClientRect().top) : b.bottom;
    if (a.bottom > bottom - 4) sc.scrollTop += a.bottom - bottom + 8;
    else if (a.top < b.top + 4) sc.scrollTop -= b.top - a.top + 8;
  }
  function scrollResIntoView() {
    var sc = q('[data-scroll]'), res = q('.ng-res');
    if (sc && res && res.offsetTop < sc.scrollTop) sc.scrollTop = Math.max(0, res.offsetTop - 8);
  }
  function showActiveGen() {
    var strip = q('.ng-gens'), on = strip && strip.querySelector('.on');
    if (!on) return;
    var l = on.offsetLeft, r = l + on.offsetWidth;
    if (l < strip.scrollLeft + 24) strip.scrollLeft = Math.max(0, l - 24);
    else if (r > strip.scrollLeft + strip.clientWidth - 24) strip.scrollLeft = r - strip.clientWidth + 24;
  }
  function refocus() { if (P && P.wrap) { try { P.wrap.focus({ preventScroll: true }); } catch (e) {} } }
  function announce(s) { var l = q('.ng-live'); if (l) l.textContent = s; }
  // favorites changed under us (another device, or this device's star / sheet)
  function favsChanged() {
    if (!P) return;
    if (P.sheet && P.sheet.kind === 'fav' && !Favs.find(state, P.sheet.id) && !(P.noteDraft && P.noteDraft.id === P.sheet.id)) {
      P.sheet = null; renderSheet(); toast('That favorite was removed on another device');
    }
    if (isMin() || document.hidden) { P.dirty = true; return; }
    updateHead();
    if (P.view === 'gen') { updateStars(); var ts = q('.ng-tosel'); if (ts) ts.innerHTML = colOptions(target(), true); }
    else if (P.view === 'favs') {
      var w = q('[data-vwrap]'), top = w ? w.scrollTop : 0, ae = document.activeElement;
      if (ae && ae.tagName === 'TEXTAREA' && P.el.contains(ae)) { P.dirty = true; return; }
      render();
      w = q('[data-vwrap]');
      if (w && top) { w.scrollTop = top; vRender(true); }
    }
  }

  // ---- views + navigation ----------------------------------------------------------------------------
  function go(view) {
    if (P.view === view) view = 'gen';
    flushNote();
    P.view = view; P.sheet = null; P.undo = null; P.armClear = false;
    clearTimeout(P.undoT);
    render();
    if (view === 'gen' && !P.batch) startBatch();
    refocus();
  }
  function back() {
    if (P.sheet) { closeSheet(); return; }
    if (P.view === 'gen' && P.sel >= 0) { setSel(-1); refocus(); return; }
    if (P.view !== 'gen') { go('gen'); return; }
    close();
  }
  function startBatch() {
    var b = lastByGen[prefs.gen];
    if (!b) {
      loadHist();
      for (var i = 0; i < hist.length && !b; i++) if (hist[i].g === prefs.gen && hist[i].s === styleOf(prefs.gen)) b = History.unpack(hist[i]);
    }
    if (b) setBatch(b, 'restore'); else generateNow('auto');
  }
  function switchGen(id) {
    if (!GEN[id] || id === prefs.gen) return;
    prefs.gen = id; savePrefsSoon();
    P.locks = {}; P.sel = -1; P.prev = null; P.batch = null;
    resetSeedPage();
    renderTop();
    renderRes();
    startBatch();
  }
  function switchStyle(id) {
    if (id === styleOf(prefs.gen)) return;
    prefs.sty[prefs.gen] = id; savePrefsSoon();
    P.locks = {};
    resetSeedPage();
    var ae = document.activeElement, had = ae && ae.getAttribute && ae.getAttribute('data-act') === 'style';
    var top = q('.ng-top');
    if (top) top.innerHTML = stylesHtml() + optBoxHtml();
    if (had) { var b = q('.ng-sty[data-v="' + id + '"]'); if (b) b.focus({ preventScroll: true }); }
    generateNow('auto');
  }
  function setOpt(k, v, el) {
    var gen = prefs.gen;
    if (!prefs.opts[gen] || typeof prefs.opts[gen] !== 'object') prefs.opts[gen] = {};
    prefs.opts[gen][k] = v;
    savePrefsSoon();
    if (el && el.parentNode && el.getAttribute('role') === 'radio') {
      [].forEach.call(el.parentNode.children, function (b) { var on = b === el; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
    }
    if (el && el.getAttribute('role') === 'switch') { el.classList.toggle('on', !!v); el.setAttribute('aria-checked', String(!!v)); }
    updateSummary();
    resetSeedPage();
    generateNow('auto');
  }
  function toggleOpts() {
    prefs.optsOpen = !prefs.optsOpen; savePrefsSoon();
    var box = q('.ng-optbox'), body = q('.ng-optbody'), btn = q('.ng-optsum');
    if (!box) return;
    box.classList.toggle('open', prefs.optsOpen);
    btn.setAttribute('aria-expanded', String(prefs.optsOpen));
    body.innerHTML = prefs.optsOpen ? optBodyHtml() : '';
    body.hidden = !prefs.optsOpen;
  }
  function resetOpts(filtersOnly) {
    var gen = prefs.gen;
    if (!filtersOnly) delete prefs.opts[gen];
    delete prefs.filt[gen];
    P.seedText = ''; resetSeedPage();
    P.locks = {};
    savePrefsSoon();
    var top = q('.ng-top');
    if (top) top.innerHTML = stylesHtml() + optBoxHtml();
    generateNow('auto');
  }

  // ---- events --------------------------------------------------------------------------------------
  function rowIndex(el) { var r = el && el.closest ? el.closest('.ng-row') : null; return r ? +r.getAttribute('data-i') : -1; }
  function favIdOf(el) { var r = el && el.closest ? el.closest('.ng-frow') : null; return r ? r.getAttribute('data-id') : null; }
  function onClick(e) {
    if (!P) return;
    var t = e.target, b = t && t.closest ? t.closest('[data-act]') : null;
    if (b && !P.el.contains(b)) b = null;
    // a tap anywhere outside the open row closes it
    if (P.view === 'gen' && P.sel >= 0 && !(t.closest && t.closest('.ng-row.sel'))) {
      var keepSel = b && b.getAttribute('data-act') === 'sel';
      if (!keepSel) setSel(-1);
    }
    if (!b || b.disabled) return;
    act(b.getAttribute('data-act'), b);
  }
  function act(a, b) {
    var i = rowIndex(b), it = P.batch && i >= 0 ? P.batch.items[i] : null, v = b.getAttribute('data-v'), k = b.getAttribute('data-k'), id, f, c;
    switch (a) {
      case 'go': generateNow('go'); break;
      case 'gen': switchGen(v); break;
      case 'style': switchStyle(v); break;
      case 'opts': toggleOpts(); break;
      case 'oset': setOpt(k, v, b); break;
      case 'otog': setOpt(k, b.getAttribute('aria-checked') !== 'true', b); break;
      case 'oreset': resetOpts(false); break;
      case 'freset': resetOpts(true); break;
      case 'retry': DATA = null; dataP = null; generateNow('auto'); break;
      case 'sel':
        setSel(P.sel === i ? -1 : i, false);
        if (P.sel === i) { try { b.focus({ preventScroll: true }); } catch (x) {} if ((prefs.tipN || 0) < 99) { prefs.tipN = 99; savePrefsSoon(); } }
        break;
      case 'star': star(i); break;
      case 'copy': if (it) copyText(it.t); break;
      case 'insert': if (it) insertText(it.t); break;
      case 'like': moreLike(i); break;
      case 'keep': keep(i, k); break;
      case 'unlock': unlock(k); break;
      case 'likeback': if (P.prev) { var pv = P.prev; P.prev = null; setBatch(pv, 'back'); } break;
      case 'seedcopy': if (P.batch) copyText(P.batch.seed, 'Seed'); break;
      case 'favs': go('favs'); break;
      case 'hist': go('hist'); break;
      case 'back': go('gen'); break;
      case 'hopen': {
        loadHist();
        var hb = History.unpack(hist[+b.getAttribute('data-i')]);
        if (!hb) break;
        prefs.gen = hb.gen; prefs.sty[hb.gen] = hb.style; savePrefsSoon();
        P.locks = {}; P.prev = null; P.view = 'gen';
        resetSeedPage();
        render();
        setBatch(hb, 'restore');
        refocus();
        break;
      }
      case 'hclear':
        if (!P.armClear) { P.armClear = true; render(); clearTimeout(P.armT); P.armT = setTimeout(function () { if (P && P.armClear) { P.armClear = false; if (P.view === 'hist') render(); } }, 3500); }
        else { P.armClear = false; hist = []; saveHistNow(); render(); toast('History cleared'); }
        break;
      case 'col': prefs.favCol = v; savePrefsSoon(); P.undo = null; render(); { var cb = q('.ng-col[data-v="' + v + '"]'); if (cb) cb.focus({ preventScroll: true }); } break;
      case 'colnew': openSheet({ kind: 'newcol', then: 'favs' }); break;
      case 'coledit': openSheet({ kind: 'col', id: favCol() }); break;
      case 'ins': insertBlock(v); break;
      case 'copyall': copyText(Favs.asList(Favs.inCol(state, favCol())), 'List'); break;
      case 'fopen': id = favIdOf(b); if (id) openSheet({ kind: 'fav', id: id }); break;
      case 'fcopy': f = Favs.find(state, favIdOf(b)); if (f) copyText(f.t); break;
      case 'funstar': removeFav(favIdOf(b)); break;
      case 'undo': undoRemove(); break;
      case 'sheetx': closeSheet(); break;
      case 'scopy': f = Favs.find(state, P.sheet && P.sheet.id); if (f) copyText(f.t); break;
      case 'sinsert': f = Favs.find(state, P.sheet && P.sheet.id); if (f && insertText(f.t)) closeSheet(); break;
      case 'sremove': id = P.sheet && P.sheet.id; flushNote(); P.sheet = null; renderSheet(); removeFav(id); refocus(); break;
      case 'colcreate': createCol(); break;
      case 'colsave': {
        var inp = q('.ng-sheet [data-f="colname"]');
        if (inp && Favs.renameCol(state, P.sheet.id, inp.value, nowS())) persistSoon();
        P.sheet = null; render();
        break;
      }
      case 'coldel':
        c = Favs.col(state, P.sheet.id);
        if (!c) break;
        if (!P.sheet.arm) { P.sheet.arm = true; renderSheet(); var db = q('[data-act="coldel"]'); if (db) db.focus({ preventScroll: true }); break; }
        Favs.removeCol(state, c.id, nowS()); persistSoon();
        P.sheet = null; prefs.favCol = 'all'; savePrefsSoon();
        render(); toast('Deleted “' + c.n + '”');
        break;
    }
  }
  function createCol() {
    var inp = q('.ng-sheet [data-f="colname"]'), name = inp ? inp.value : '';
    if (!/\S/.test(name)) { if (inp) inp.focus(); toast('Give the collection a name'); return; }
    var then = P.sheet.then, favId = P.sheet.favId, c = Favs.addCol(state, name, nowS());
    if (!c) { toast('Too many collections', 'error'); return; }
    persistSoon();
    if (then === 'target') { prefs.target = c.id; savePrefsSoon(); P.sheet = null; renderSheet(); var ts = q('.ng-tosel'); if (ts) ts.innerHTML = colOptions(target(), true); updateStars(); toast('Stars now save to “' + c.n + '”'); refocus(); return; }
    if (then === 'move' && favId) {
      var nf = Favs.move(state, favId, c.id, nowS());
      P.sheet = nf ? { kind: 'fav', id: nf.id } : null;
      render();
      return;
    }
    prefs.favCol = c.id; savePrefsSoon();
    P.sheet = null;
    render();
  }
  function removeFav(id) {
    var f = Favs.find(state, id);
    if (!f) return;
    var rec = { t: f.t, g: f.g, h: f.h, n: f.n, c: f.c, a: f.a };
    Favs.remove(state, id, nowS());
    persistSoon();
    P.undo = rec;
    clearTimeout(P.undoT);
    P.undoT = setTimeout(function () { if (P && P.undo === rec) { P.undo = null; var u = q('.ng-undo'); if (u) u.remove(); } }, 6000);
    var w = q('[data-vwrap]'), top = w ? w.scrollTop : 0;
    render();
    w = q('[data-vwrap]');
    if (w && top) { w.scrollTop = top; vRender(true); }
    haptic(6);
  }
  function undoRemove() {
    var r = P.undo;
    if (!r) return;
    P.undo = null; clearTimeout(P.undoT);
    var f = Favs.add(state, r, Favs.col(state, r.c) ? r.c : 'fav', nowS());
    if (f && r.a) f.a = r.a;          // back in its old place
    if (f) persistSoon();
    state.favs.sort(function (a, b) { return b.a - a.a || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); });
    render();
  }
  function onChange(e) {
    if (!P) return;
    var t = e.target, o = t.getAttribute && t.getAttribute('data-o'), f = t.getAttribute && t.getAttribute('data-f');
    if (o) { setOpt(o, t.type === 'range' ? +t.value : t.value, null); return; }
    if (f === 'count') { prefs.count = +t.value || 12; savePrefsSoon(); generateNow('auto'); return; }
    if (f === 'target') {
      if (t.value === '+') { t.value = target(); openSheet({ kind: 'newcol', then: 'target' }); return; }
      prefs.target = t.value; savePrefsSoon(); updateStars();
      return;
    }
    if (f === 'move' && P.sheet && P.sheet.kind === 'fav') {
      flushNote();
      if (t.value === '+') { t.value = (Favs.find(state, P.sheet.id) || {}).c || 'fav'; openSheet({ kind: 'newcol', then: 'move', favId: P.sheet.id }); return; }
      var nf = Favs.move(state, P.sheet.id, t.value, nowS());
      if (nf) { persistSoon(); P.sheet.id = nf.id; var nm = Favs.col(state, t.value); toast('Moved to “' + (nm ? nm.n : '') + '”', 'success', 1300); }
      var w = q('[data-vwrap]'), top = w ? w.scrollTop : 0;
      render();
      w = q('[data-vwrap]'); if (w && top) { w.scrollTop = top; vRender(true); }
      var mv = q('.ng-sheet [data-f="move"]'); if (mv) mv.focus({ preventScroll: true });
    }
  }
  function onInput(e) {
    if (!P) return;
    var t = e.target, f = t.getAttribute && t.getAttribute('data-f'), o = t.getAttribute && t.getAttribute('data-o');
    if (o && t.type === 'range') { var rv = q('[data-rv="' + o + '"]'); if (rv) rv.textContent = t.value; t.setAttribute('aria-valuetext', t.value + ' of ' + t.max); return; }
    if (FILTER_KEYS.indexOf(f) >= 0) {
      var gen = prefs.gen, v = t.value;
      if (t.classList.contains('ng-num')) { v = v.replace(/\D/g, '').slice(0, 2); if (v !== t.value) t.value = v; }
      if (!prefs.filt[gen] || typeof prefs.filt[gen] !== 'object') prefs.filt[gen] = {};
      prefs.filt[gen][f] = v;
      savePrefsSoon(); updateSummary(); resetSeedPage(); updateNext();
      scheduleAuto(700);
      return;
    }
    if (f === 'seed') { P.seedText = t.value; resetSeedPage(); updateSummary(); updateNext(); scheduleAuto(900); return; }
    if (f === 'note' && P.sheet && P.sheet.kind === 'fav') {
      P.noteDraft = { id: P.sheet.id, v: t.value };
      var nc = q('[data-nc]'); if (nc) nc.textContent = t.value.length + '/' + Favs.NOTE_MAX;
      clearTimeout(P.noteT); P.noteT = setTimeout(flushNote, 700);
    }
  }
  function onKey(e) {
    if (!P || isMin()) return;   // parked in the dock: keys belong to the editor
    var t = e.target, tag = t.tagName, k = e.key;
    var field = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (field) {
      e.stopPropagation();       // typing here must not reach the editor's shortcuts
      if (k === 'Escape') {
        e.preventDefault();
        if (P.sheet) closeSheet(); else { t.blur(); refocus(); }
        return;
      }
      if (k === 'Enter' && tag === 'INPUT' && !e.isComposing && t.type !== 'range') {
        e.preventDefault();
        var f = t.getAttribute('data-f');
        if (f === 'colname') { if (P.sheet && P.sheet.kind === 'col') act('colsave', t); else createCol(); }
        else generateNow('go');
      }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); back(); return; }
    if (P.sheet) return;
    if (P.view !== 'gen') return;
    var i = rowIndex(t);
    if (i < 0) i = P.sel;
    if ((k === ' ' || k === 'Enter' || k === 'Spacebar') && tag !== 'BUTTON' && tag !== 'A') {
      e.preventDefault(); e.stopPropagation();
      if (!e.repeat) generateNow('go');
      return;
    }
    if (k === 'ArrowDown' || k === 'ArrowUp') {
      var n = P.batch ? P.batch.items.length : 0;
      if (!n) return;
      e.preventDefault(); e.stopPropagation();
      var j = i < 0 ? (k === 'ArrowDown' ? 0 : n - 1) : Math.max(0, Math.min(n - 1, i + (k === 'ArrowDown' ? 1 : -1)));
      setSel(j, true);
      return;
    }
    var lk = k.length === 1 ? k.toLowerCase() : '';
    if (!lk || i < 0 || !P.batch || !P.batch.items[i]) return;
    var it = P.batch.items[i];
    if (lk === 'f') star(i);
    else if (lk === 'c') copyText(it.t);
    else if (lk === 'i') insertText(it.t);
    else if (lk === 'm') moreLike(i);
    else return;
    e.preventDefault(); e.stopPropagation();
  }
  function onMinimize() { if (P) { flushAll(); } }
  function onRestore() { if (P && P.dirty) render(); }
  function onVis() { if (document.hidden) flushAll(); else if (P && P.dirty && !isMin()) render(); }
  function onHide() { flushAll(); }
  function onResize() {
    if (!P) return;
    clearTimeout(P.resizeT);
    P.resizeT = setTimeout(function () { if (P && P.view === 'favs') vRender(true); if (P && P.view === 'gen') showActiveGen(); }, 120);
  }

  // ---- open / close --------------------------------------------------------------------------------
  function cleanup() {
    if (!P) return;
    flushNote();
    clearTimeout(P.autoT); clearTimeout(P.noteT); clearTimeout(P.undoT); clearTimeout(P.armT); clearTimeout(P.resizeT);
    if (P.raf) cancelAnimationFrame(P.raf);
    window.removeEventListener('pagehide', onHide);
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('resize', onResize);
    P = null;
    flushAll();
  }
  function close() {
    var el = document.getElementById(PANEL_ID);
    if (el) el.remove();
    cleanup();
  }
  function open() {
    try { Cade.closeAllMenus(); } catch (e) {}
    var ex = document.getElementById(PANEL_ID);
    if (ex) {
      if (Cade.isMinimized && Cade.isMinimized(ex) && Cade.restorePanel) { Cade.restorePanel(ex); return; }
      close(); return;
    }
    if (!prefs) loadPrefs();
    loadFavs();
    var el = Cade.mkPanel(PANEL_ID, TITLE, '<div class="ng-wrap v-gen" tabindex="-1"><div class="ng-box"></div><div class="ng-sheethost" hidden></div>' +
      '<div class="ng-live ng-sr" aria-live="polite" role="status"></div></div>');
    var tools = document.createElement('div');
    tools.className = 'ng-tools';
    tools.innerHTML = '<button type="button" class="ng-hbtn" data-act="favs" title="Favorites" aria-label="Favorites" aria-pressed="false">' + STAR + '<span class="ng-badge" hidden></span></button>' +
      '<button type="button" class="ng-hbtn" data-act="hist" title="Recent batches" aria-label="Recent batches" aria-pressed="false">' + SVG.clock + '</button>';
    var head = el.querySelector('.cade-panel-head');
    if (head) head.insertBefore(tools, el.querySelector('.cade-panel-popbtn') || el.querySelector('.cade-panel-minbtn') || el.querySelector('.cade-panel-x'));
    tools.addEventListener('pointerdown', function (e) { e.stopPropagation(); });   // controls, not a drag handle
    P = {
      el: el, wrap: el.querySelector('.ng-wrap'), box: el.querySelector('.ng-box'), view: 'gen', batch: null, prev: null, sel: -1, locks: {},
      seedText: '', seedBase: '', seedPage: 1, sheet: null, sheetFrom: null, noteDraft: null, undo: null, armClear: false,
      loading: false, dirty: false, favList: null, vA: -1, vZ: -1,
      autoT: 0, noteT: 0, undoT: 0, armT: 0, resizeT: 0, raf: 0, autoTop: null,
    };
    el._onClose = cleanup;
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    el.addEventListener('change', onChange);
    el.addEventListener('keydown', onKey);
    el.addEventListener('scroll', onScroll, true);
    el.addEventListener('cade-panel-minimize', onMinimize);
    el.addEventListener('cade-panel-restore', onRestore);
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('resize', onResize);
    render();
    startBatch();
    refocus();
  }

  Cade.registerWidget({
    name: 'Name Generator',
    description: 'Names for people, fantasy folk, places, taverns, ships, bands, companies, pets and more — star favorites, insert them',
    icon: '📛',
    tags: 'name,names,name generator,generator,random name,baby names,character names,fantasy names,elvish,dwarvish,town names,place names,planet names,tavern,inn,ship names,starship,band names,company names,startup names,pet names,guild names,spell names,code names,usernames,handles,worldbuilding,writing,dnd,rpg',
    open: open,
    close: close,
  });
})();
