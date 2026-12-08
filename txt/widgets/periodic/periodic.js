/* Periodic Table for Cade.txt — an interactive 18-column table with facts for
 * every element, heatmaps of trends (radius, electronegativity, ionization
 * energy…), a temperature slider that shows each element's phase, element
 * detail cards with a Bohr-style shell diagram, side-by-side compare, insert
 * into the note (Markdown table or ASCII card), search with fuzzy matching and
 * quizzes with spaced repetition.
 *
 * DATA: periodic-data.js (~42 KB, precached) is loaded on first open. Sources
 * and column meanings are in its header (IUPAC/CIAAW weights, NIST ASD
 * ionization energies and configurations, PubChem / LANL / Jefferson Lab
 * properties — public domain).
 *
 * LAYOUT: classic table, La–Lu and Ac–Lr in two 15-element rows below. The grid
 * re-measures itself (ResizeObserver) and picks a density: symbol only, +number,
 * +weight, +name. On phones it fits the width as a compact table; "Zoom" switches
 * to full-size cells that scroll sideways inside their own container.
 *
 * QUIZ: symbol ↔ name, number ↔ element, find it on the table, category,
 * which-is-larger trend questions and timed fill-ins ("all the noble gases").
 * Per-element mastery is a Leitner box (0–6) with a due day; the next element is
 * drawn by weight (due, weak and new elements first). Progress lives in
 * Cade.syncedBlob('periodic'), compact:
 *   { v: 1, m: { <z>: [box, dueDay, right, wrong, editSecs] }, b: { <mode>: bestStreak },
 *     s: { <mode>: [answered, correct] }, ch: { <id>: [bestFound, bestSecs] },
 *     ds: [lastDay, dayStreak], t: editSecs }
 * Core sync is whole-blob last-write-wins, so this module merges: newest edit per
 * element, maxima for bests and totals, and a local shadow copy restores edits a
 * remote copy overwrote while the widget wasn't loaded.
 *
 * The Model below is DOM-free and unit-tested by periodic.test.js.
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
    function isNum(v) { return typeof v === 'number' && isFinite(v); }

    // ---- categories, properties -------------------------------------------------
    var CATS = [
      { id: 'am', label: 'Alkali metal' },
      { id: 'ae', label: 'Alkaline earth metal' },
      { id: 'tm', label: 'Transition metal' },
      { id: 'pt', label: 'Post-transition metal' },
      { id: 'md', label: 'Metalloid' },
      { id: 'nm', label: 'Reactive nonmetal' },
      { id: 'ng', label: 'Noble gas' },
      { id: 'ln', label: 'Lanthanide' },
      { id: 'an', label: 'Actinide' },
      { id: 'uk', label: 'Unknown properties' }
    ];
    var CAT = {};
    CATS.forEach(function (c) { CAT[c.id] = c; });

    // Numeric properties: detail card, heatmap, compare, exports.
    var PROPS = [
      { k: 'w', label: 'Atomic weight', short: 'Weight', unit: '', heat: true },
      { k: 'en', label: 'Electronegativity', short: 'Electronegativity', unit: '', note: 'Pauling scale', dp: 2, heat: true },
      { k: 'ie', label: 'First ionization energy', short: 'Ionization energy', unit: 'kJ/mol', dp: 1, heat: true },
      { k: 'ea', label: 'Electron affinity', short: 'Electron affinity', unit: 'kJ/mol', dp: 1, heat: true },
      { k: 'ar', label: 'Atomic radius', short: 'Atomic radius', unit: 'pm', note: 'empirical', dp: 0, heat: true },
      { k: 'cr', label: 'Covalent radius', short: 'Covalent radius', unit: 'pm', dp: 0, heat: true },
      { k: 'd', label: 'Density', short: 'Density', unit: 'g/cm³', heat: true },
      { k: 'mp', label: 'Melting point', short: 'Melting point', unit: 'K', temp: true, dp: 2, heat: true },
      { k: 'bp', label: 'Boiling point', short: 'Boiling point', unit: 'K', temp: true, dp: 2, heat: true },
      { k: 'ab', label: 'Abundance in Earth’s crust', short: 'Crustal abundance', unit: 'mg/kg', log: true, heat: true },
      { k: 'yr', label: 'Year of discovery', short: 'Discovered', unit: '', heat: true }
    ];
    var PROP = {};
    PROPS.forEach(function (p) { PROP[p.k] = p; });

    // ---- building the element list from the data file ------------------------------
    var CORES = {
      '[He]': '1s2', '[Ne]': '[He] 2s2 2p6', '[Ar]': '[Ne] 3s2 3p6', '[Kr]': '[Ar] 3d10 4s2 4p6',
      '[Xe]': '[Kr] 4d10 5s2 5p6', '[Rn]': '[Xe] 4f14 5d10 6s2 6p6'
    };
    // Full list of subshell terms for a configuration ('[Ar] 3d6 4s2' → [{n:1,l:'s',e:2}, …]).
    function expandConfig(ec) {
      var out = [];
      String(ec || '').split(/\s+/).forEach(function (t) {
        if (!t) return;
        if (own(CORES, t)) { out = out.concat(expandConfig(CORES[t])); return; }
        var m = /^(\d)([spdf])(\d+)$/.exec(t);
        if (m) out.push({ n: +m[1], l: m[2], e: +m[3] });
        else out.push({ n: 0, l: '?', e: NaN });
      });
      return out;
    }
    // Electrons per shell (n = 1…7) — the Bohr-style diagram.
    function shells(ec) {
      var s = [];
      expandConfig(ec).forEach(function (t) {
        if (!(t.n > 0)) return;
        while (s.length < t.n) s.push(0);
        s[t.n - 1] += t.e;
      });
      return s;
    }
    function electrons(ec) { return expandConfig(ec).reduce(function (a, t) { return a + t.e; }, 0); }

    // Grid position, 1-based: x = column 1–18; y = row 1–7 for periods, 9–10 for the f rows.
    function position(z, g, p) {
      if (g != null) return { x: g, y: p };
      if (z >= 57 && z <= 71) return { x: 3 + z - 57, y: 9 };
      if (z >= 89 && z <= 103) return { x: 3 + z - 89, y: 10 };
      return { x: 0, y: 0 };
    }

    function build(raw) {
      if (!raw || !Array.isArray(raw.rows) || !Array.isArray(raw.cols)) throw new Error('periodic: bad data');
      var cols = raw.cols, els = [], byZ = {}, bySym = {};
      var unbound = {};
      (raw.eaUnbound || []).forEach(function (z) { unbound[z] = true; });
      raw.rows.forEach(function (row) {
        var e = {};
        for (var i = 0; i < cols.length; i++) e[cols[i]] = row[i] === undefined ? null : row[i];
        e.mass = /^\[/.test(e.w);
        e.wn = parseFloat(String(e.w).replace(/[\[\]]/g, ''));
        var pos = position(e.z, e.g, e.p);
        e.x = pos.x; e.y = pos.y;
        e.est = {};
        String((raw.est && raw.est[e.z]) || '').split(',').forEach(function (k) { if (k) e.est[k] = true; });
        e.sub = raw.sub && own(raw.sub, e.z) ? raw.sub[e.z] : null;
        e.note = raw.notes && own(raw.notes, e.z) ? raw.notes[e.z] : '';
        e.eaUnbound = !!unbound[e.z];
        e.shells = shells(e.ec);
        e.lname = e.n.toLowerCase();
        els.push(e);
        byZ[e.z] = e;
        bySym[e.s.toLowerCase()] = e;
      });
      els.sort(function (a, b) { return a.z - b.z; });
      return { els: els, byZ: byZ, bySym: bySym };
    }

    // ---- values & formatting ------------------------------------------------------------
    function val(e, k) {
      if (!e) return null;
      if (k === 'w') return isNum(e.wn) ? e.wn : null;
      var v = e[k];
      return isNum(v) ? v : null;
    }
    var SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻', '+': '⁺' };
    function sup(s) { return String(s).replace(/[0-9+-]/g, function (c) { return SUP[c]; }); }
    // '[Ar] 3d6 4s2' → '[Ar] 3d⁶ 4s²'
    function prettyConfig(ec) {
      return String(ec || '').replace(/(\d[spdf])(\d+)/g, function (m, a, b) { return a + sup(b); });
    }
    function prettyOx(ox) {
      if (!ox) return '';
      return String(ox).split(/\s+/).map(function (t) { return t.replace(/^-/, '−'); }).join(', ');
    }
    function groupDigits(s) {
      var parts = String(s).split('.');
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      return parts.join('.');
    }
    // Plain number with up to `dp` decimals, trailing zeros trimmed (but keep given precision for dp >= 0 when exact).
    function fmtNum(v, dp) {
      if (!isNum(v)) return '–';
      if (dp == null) {
        var a = Math.abs(v);
        dp = a >= 1000 ? 0 : a >= 100 ? 1 : a >= 10 ? 2 : a >= 1 ? 3 : 4;
      }
      var s = v.toFixed(dp);
      if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
      return (Math.abs(v) >= 10000 ? groupDigits(s) : s).replace(/^-/, '−');
    }
    // Small or large positive numbers: 461,000 / 2.4 / 0.015 / 2×10⁻¹⁰
    function fmtSci(v) {
      if (!isNum(v)) return '–';
      if (v === 0) return '0';
      var a = Math.abs(v);
      if (a >= 0.001 && a < 1e7) {
        var dpx = a >= 100 ? 0 : a >= 1 ? 2 : Math.min(6, 1 - Math.floor(Math.log10(a)) + 1);
        return fmtNum(+v.toPrecision(3), dpx);
      }
      var ex = Math.floor(Math.log10(a)), m = +(v / Math.pow(10, ex)).toPrecision(2);
      if (Math.abs(m) >= 10) { m = m / 10; ex += 1; }
      return (m === 1 ? '' : fmtNum(m, 1) + '×') + '10' + sup(String(ex));
    }

    // ---- temperature ----------------------------------------------------------------------
    var UNITS = ['K', 'C', 'F'];
    function toK(v, u) { return u === 'C' ? v + 273.15 : u === 'F' ? (v - 32) * 5 / 9 + 273.15 : v; }
    function fromK(k, u) { return u === 'C' ? k - 273.15 : u === 'F' ? (k - 273.15) * 9 / 5 + 32 : k; }
    function unitLabel(u) { return u === 'C' ? '°C' : u === 'F' ? '°F' : 'K'; }
    function fmtTemp(k, u, dp) {
      if (!isNum(k)) return '–';
      var v = fromK(k, u || 'K');
      var d = dp == null ? 2 : dp;
      return fmtNum(+v.toFixed(d), d) + (u === 'K' || !u ? ' K' : ' ' + unitLabel(u));
    }
    // Temperature slider: position 0…1000 ↔ 0…6500 K, quadratic so the cold end gets room.
    var T_MAX = 6500;
    function sliderToK(p) { var f = Math.max(0, Math.min(1000, p)) / 1000; return Math.round(T_MAX * f * f * 100) / 100; }
    function kToSlider(k) { return Math.round(Math.sqrt(Math.max(0, Math.min(T_MAX, k)) / T_MAX) * 1000); }

    // Phase at temperature T (K) and 1 atm: 's' | 'l' | 'g' | null (unknown).
    function phaseAt(e, T) {
      if (!e || !isNum(T)) return null;
      if (isNum(e.sub)) return T < e.sub ? 's' : 'g';
      var mp = isNum(e.mp) ? e.mp : null, bp = isNum(e.bp) ? e.bp : null;
      if (mp == null && bp == null) return null;
      if (mp == null) return T < bp ? 'l' : 'g';   // helium: never solid at 1 atm
      if (T < mp) return 's';
      if (bp == null) return null;                // melts, but its boiling point is unknown
      return T < bp ? 'l' : 'g';
    }
    var PHASES = [
      { id: 's', label: 'Solid' }, { id: 'l', label: 'Liquid' }, { id: 'g', label: 'Gas' }, { id: 'u', label: 'Unknown' }
    ];

    // ---- display of a property ---------------------------------------------------------
    // Returns { text, unit, est, missing } — text has no unit.
    function display(e, k, tu) {
      var p = PROP[k], v = val(e, k), est = !!(e && e.est[k]);
      if (k === 'w') return { text: e.w, unit: e.mass ? 'mass number' : '', est: false, missing: false };
      if (v == null) {
        var why = '';
        if (k === 'ea' && e.eaUnbound) why = 'unbound';
        if ((k === 'mp' || k === 'bp') && isNum(e.sub)) why = 'sublimes';
        return { text: '–', unit: '', est: false, missing: true, why: why };
      }
      var text, unit = p ? p.unit : '';
      if (k === 'd') {
        if (e.ph === 'g') { text = String(+(v * 1000).toPrecision(4)); unit = 'g/L'; }
        else text = fmtNum(v, v >= 10 ? 2 : 3);
      } else if (k === 'ab') text = fmtSci(v);
      else if (k === 'yr') { text = String(v); }
      else if (p && p.temp) { text = fmtTemp(v, tu || 'K').replace(/ (K|°C|°F)$/, ''); unit = unitLabel(tu || 'K'); }
      else text = fmtNum(v, p ? p.dp : null);
      return { text: text, unit: unit, est: est, missing: false };
    }
    function displayText(e, k, tu) {
      var d = display(e, k, tu);
      if (d.missing) return d.why === 'unbound' ? '< 0 (unbound)' : d.why === 'sublimes' ? 'sublimes at ' + fmtTemp(e.sub, tu || 'K') : '–';
      return (d.est ? '≈ ' : '') + d.text + (d.unit && k !== 'w' ? ' ' + d.unit : '');
    }
    function discovered(e) { return e.yr == null ? 'Antiquity' : String(e.yr); }

    // ---- heatmap scale ----------------------------------------------------------------------
    // { min, max, minEl, maxEl, t(e) → 0…1 | null, log }
    function scale(els, k) {
      var p = PROP[k] || {}, min = Infinity, max = -Infinity, minEl = null, maxEl = null;
      els.forEach(function (e) {
        var v = val(e, k);
        if (v == null || (p.log && v <= 0)) return;
        if (v < min) { min = v; minEl = e; }
        if (v > max) { max = v; maxEl = e; }
      });
      var log = !!p.log;
      function tr(v) { return log ? Math.log10(v) : v; }
      var a = tr(min), b = tr(max);
      return {
        k: k, min: min, max: max, minEl: minEl, maxEl: maxEl, log: log,
        t: function (e) {
          var v = val(e, k);
          if (v == null || (log && v <= 0) || !isFinite(a)) return null;
          return b > a ? Math.max(0, Math.min(1, (tr(v) - a) / (b - a))) : 0.5;
        }
      };
    }

    // ---- search ---------------------------------------------------------------------------
    var ALIASES = { aluminium: 13, sulphur: 16, caesium: 55, wolfram: 74, quicksilver: 80, kalium: 19, natrium: 11, ferrum: 26, cuprum: 29, argentum: 47, aurum: 79, plumbum: 82, stannum: 50, stibium: 51, hydrargyrum: 80 };
    function norm(s) {
      s = String(s == null ? '' : s).toLowerCase();
      if (s.normalize) s = s.normalize('NFD').replace(/[̀-ͯ]/g, '');
      return s.replace(/[^a-z0-9]/g, '');
    }
    function lev(a, b, cap) {
      if (Math.abs(a.length - b.length) > cap) return cap + 1;
      var prev = [], cur, i, j;
      for (j = 0; j <= b.length; j++) prev[j] = j;
      for (i = 1; i <= a.length; i++) {
        cur = [i]; var best = i;
        for (j = 1; j <= b.length; j++) {
          cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
          if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], prev2[j - 2] + 1);
          if (cur[j] < best) best = cur[j];
        }
        var prev2 = prev; prev = cur;
        if (best > cap) return cap + 1;
      }
      return prev[b.length];
    }
    function subseq(q, s) {
      var i = 0, gaps = 0, last = -1;
      for (var j = 0; j < s.length && i < q.length; j++) {
        if (s[j] === q[i]) { if (last >= 0) gaps += j - last - 1; last = j; i++; }
      }
      return i === q.length ? gaps : -1;
    }
    // Ranked matches: [{ e, score }]
    function search(q, els, limit) {
      var n = norm(q), res = [];
      if (!n) return res;
      var num = /^\d+$/.test(n) ? +n : null;
      els.forEach(function (e) {
        var s = 0, nm = norm(e.n), sy = e.s.toLowerCase();
        if (num != null) {
          if (e.z === num) s = 100;
          else if (String(e.z).indexOf(n) === 0) s = 40 - String(e.z).length;
        } else {
          if (sy === n) s = 100;
          else if (nm === n) s = 98;
          else if (ALIASES[n] === e.z) s = 96;
          else if (nm.indexOf(n) === 0) s = 80 - (nm.length - n.length) * 0.2;
          if (!s && n.length <= 2 && sy.indexOf(n) === 0) s = 72;
          if (!s && n.length >= 3 && nm.indexOf(n) > 0) s = 55 - nm.indexOf(n) * 0.5;
          if (!s && n.length >= 3) {
            var cap = n.length >= 7 ? 2 : 1;
            var d = lev(n, nm.slice(0, Math.max(n.length, Math.min(nm.length, n.length + 1))), cap);
            var dFull = lev(n, nm, cap);
            d = Math.min(d, dFull);
            if (d <= cap) s = 50 - d * 8;
            else {
              for (var a in ALIASES) if (ALIASES[a] === e.z && lev(n, a, cap) <= cap) { s = 42; break; }
            }
          }
          if (!s && n.length >= 2) {
            var g = subseq(n, nm);
            if (g >= 0 && nm[0] === n[0]) s = Math.max(1, 30 - g);
          }
        }
        if (s > 0) res.push({ e: e, score: s });
      });
      res.sort(function (a, b) { return b.score - a.score || a.e.z - b.e.z; });
      return limit ? res.slice(0, limit) : res;
    }
    // Exact typed answer (quiz fill-ins): symbol (any case), name, alias, or a name with one typo.
    function matchAnswer(text, els) {
      var raw = String(text == null ? '' : text).trim(), n = norm(raw);
      if (!n) return null;
      var i, e;
      if (/^[a-z]{1,2}$/i.test(raw)) {
        for (i = 0; i < els.length; i++) if (els[i].s.toLowerCase() === raw.toLowerCase()) return els[i];
      }
      for (i = 0; i < els.length; i++) if (norm(els[i].n) === n) return els[i];
      if (own(ALIASES, n)) { e = null; for (i = 0; i < els.length; i++) if (els[i].z === ALIASES[n]) e = els[i]; return e; }
      if (n.length < 5) return null;
      var best = null, bestD = 9, tie = false;
      for (i = 0; i < els.length; i++) {
        var d = lev(n, norm(els[i].n), 1);
        if (d <= 1) { if (d < bestD) { best = els[i]; bestD = d; tie = false; } else if (d === bestD) tie = true; }
      }
      return best && !tie ? best : null;
    }

    // ---- exports (insert into the note) ----------------------------------------------------
    function factRows(e, tu) {
      var rows = [
        ['Atomic number', String(e.z)],
        ['Symbol', e.s],
        ['Atomic weight', e.w + (e.mass ? ' (mass number)' : '')],
        ['Category', CAT[e.c].label],
        ['Group, period, block', (e.g == null ? '–' : e.g) + ', ' + e.p + ', ' + e.b],
        ['Electron configuration', prettyConfig(e.ec) + (e.est.ec ? ' (predicted)' : '')],
        ['Electrons per shell', e.shells.join(', ')]
      ];
      ['en', 'ie', 'ea', 'ar', 'cr', 'd', 'mp', 'bp'].forEach(function (k) {
        var p = PROP[k];
        rows.push([p.label + (p.note ? ' (' + p.note + ')' : ''), displayText(e, k, tu)]);
      });
      rows.push(['Phase at STP', e.ph ? ({ s: 'Solid', l: 'Liquid', g: 'Gas' })[e.ph] + (e.est.ph ? ' (predicted)' : '') : '–']);
      rows.push(['Oxidation states', e.ox ? prettyOx(e.ox) : '–']);
      rows.push(['Crustal abundance', displayText(e, 'ab')]);
      rows.push(['Discovered', discovered(e) + (e.disc ? ' — ' + e.disc : '')]);
      rows.push(['Name origin', e.orig || '–']);
      rows.push(['Uses', e.use || '–']);
      return rows;
    }
    function mdCell(s) { return String(s).replace(/\|/g, '\\|').replace(/\n/g, ' '); }
    function markdown(e, tu) {
      var out = ['| ' + mdCell(e.n + ' (' + e.s + ')') + ' | |', '|---|---|'];
      factRows(e, tu).forEach(function (r) { out.push('| ' + mdCell(r[0]) + ' | ' + mdCell(r[1]) + ' |'); });
      return out.join('\n') + '\n';
    }
    var COMPARE_KEYS = ['w', 'en', 'ie', 'ea', 'ar', 'cr', 'd', 'mp', 'bp', 'ab', 'yr'];
    function compareRows(list, tu) {
      var rows = [
        ['Atomic number', list.map(function (e) { return String(e.z); })],
        ['Category', list.map(function (e) { return CAT[e.c].label; })],
        ['Group, period', list.map(function (e) { return (e.g == null ? '–' : e.g) + ', ' + e.p; })],
        ['Electron configuration', list.map(function (e) { return prettyConfig(e.ec); })]
      ];
      COMPARE_KEYS.forEach(function (k) {
        var p = PROP[k];
        rows.push([p.label, list.map(function (e) { return k === 'yr' ? discovered(e) : displayText(e, k, tu); }), k]);
      });
      rows.push(['Phase at STP', list.map(function (e) { return e.ph ? ({ s: 'Solid', l: 'Liquid', g: 'Gas' })[e.ph] : '–'; })]);
      return rows;
    }
    function compareMarkdown(list, tu) {
      var out = ['| | ' + list.map(function (e) { return mdCell(e.n + ' (' + e.s + ')'); }).join(' | ') + ' |',
        '|---|' + list.map(function () { return '---'; }).join('|') + '|'];
      compareRows(list, tu).forEach(function (r) { out.push('| ' + mdCell(r[0]) + ' | ' + r[1].map(mdCell).join(' | ') + ' |'); });
      return out.join('\n') + '\n';
    }
    function padEnd(s, n) { s = String(s); while (s.length < n) s += ' '; return s; }
    function center(s, n) { s = String(s); var l = Math.floor((n - s.length) / 2); return padEnd(new Array(Math.max(0, l) + 1).join(' ') + s, n); }
    // A tile plus key facts, fenced so it stays monospaced:
    // +----------+  Iron
    // | 26       |  Transition metal
    // |    Fe    |  Group 8 · period 4 · d-block
    // |  55.845  |  [Ar] 3d6 4s2
    // +----------+  Melts 1811 K · boils 3134 K
    function asciiCard(e, tu) {
      var w = Math.max(10, e.w.length + 2);
      var bar = '+' + new Array(w + 1).join('-') + '+';
      var temps = [];
      if (isNum(e.mp)) temps.push('melts ' + fmtTemp(e.mp, tu || 'K'));
      if (isNum(e.sub)) temps.push('sublimes ' + fmtTemp(e.sub, tu || 'K'));
      if (isNum(e.bp)) temps.push('boils ' + fmtTemp(e.bp, tu || 'K'));
      var right = [
        e.n,
        CAT[e.c].label,
        (e.g == null ? (e.z < 89 ? 'Lanthanide row' : 'Actinide row') : 'Group ' + e.g) + ' · period ' + e.p + ' · ' + e.b + '-block',
        e.ec + (e.est.ec ? ' (predicted)' : ''),
        temps.length ? temps.join(' · ').replace(/^./, function (c) { return c.toUpperCase(); }) : 'Electronegativity ' + displayText(e, 'en')
      ];
      var left = [bar, '|' + padEnd(' ' + e.z, w) + '|', '|' + center(e.s, w) + '|', '|' + center(e.w, w) + '|', bar];
      var lines = left.map(function (l, i) { return (l + '  ' + (right[i] || '')).replace(/\s+$/, ''); });
      return '```\n' + lines.join('\n') + '\n```\n';
    }

    // ---- quiz -----------------------------------------------------------------------------
    var MODES = [
      { id: 'sym', label: 'Symbols ↔ names', sub: 'Fe is…? Which symbol is gold?' },
      { id: 'num', label: 'Numbers ↔ elements', sub: 'Element 26 is…? What number is neon?' },
      { id: 'find', label: 'Find it on the table', sub: 'Tap the cell where it lives' },
      { id: 'cat', label: 'Categories', sub: 'Metalloid, noble gas or transition metal?' },
      { id: 'trend', label: 'Trends: which is larger?', sub: 'Radius, electronegativity, ionization energy' }
    ];
    var MODE = {};
    MODES.forEach(function (m) { MODE[m.id] = m; });
    var POOLS = [
      { id: '20', label: '1–20', max: 20 }, { id: '36', label: '1–36', max: 36 },
      { id: '54', label: '1–54', max: 54 }, { id: 'all', label: 'All 118', max: 118 }
    ];
    function poolZs(id) {
      var p = POOLS.filter(function (x) { return x.id === id; })[0] || POOLS[1], out = [];
      for (var z = 1; z <= p.max; z++) out.push(z);
      return out;
    }
    var ROUND = 10;

    // Seeded random (tests) — mulberry32.
    function rng(seed) {
      var a = (seed >>> 0) || 1;
      return function () {
        a = (a + 0x6D2B79F5) >>> 0;
        var t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    function shuffle(a, r) {
      for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
      return a;
    }
    function pickOne(a, r) { return a[Math.floor(r() * a.length)]; }

    // Mastery: Leitner boxes 0–6, days until the element is due again.
    var INTERVALS = [0, 1, 2, 4, 8, 16, 32];
    var MASTERED = 4;
    function dayNum(d) { d = d || new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }
    function emptyProgress() { return { v: 1, m: {}, b: {}, s: {}, ch: {}, ds: [0, 0], t: 0 }; }
    function int(v, lo, hi, d) { v = Math.round(+v); return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; }
    function normalize(raw) {
      var p = emptyProgress();
      if (!isObj(raw) || raw.v !== 1) return p;
      if (isObj(raw.m)) {
        Object.keys(raw.m).forEach(function (k) {
          var z = +k, a = raw.m[k];
          if (!(z >= 1 && z <= 118 && z === Math.floor(z)) || !Array.isArray(a)) return;
          p.m[z] = [int(a[0], 0, 6, 0), int(a[1], 0, 1e6, 0), int(a[2], 0, 1e6, 0), int(a[3], 0, 1e6, 0), int(a[4], 0, 4e9, 0)];
        });
      }
      var modeIds = MODES.map(function (m) { return m.id; });
      if (isObj(raw.b)) modeIds.forEach(function (id) { if (own(raw.b, id)) p.b[id] = int(raw.b[id], 0, 1e6, 0); });
      if (isObj(raw.s)) modeIds.forEach(function (id) {
        var a = raw.s[id];
        if (Array.isArray(a)) { var n = int(a[0], 0, 1e7, 0); p.s[id] = [n, int(a[1], 0, n, 0)]; }
      });
      if (isObj(raw.ch)) CHALLENGES.forEach(function (c) {
        var a = raw.ch[c.id];
        if (Array.isArray(a)) p.ch[c.id] = [int(a[0], 0, 118, 0), int(a[1], 0, 3600, 0)];
      });
      if (Array.isArray(raw.ds)) p.ds = [int(raw.ds[0], 0, 1e6, 0), int(raw.ds[1], 0, 1e6, 0)];
      p.t = int(raw.t, 0, 4e9, 0);
      return p;
    }
    function serialize(p) { return JSON.parse(JSON.stringify(p)); }
    function same(a, b) { return JSON.stringify(serialize(a)) === JSON.stringify(serialize(b)); }
    // Merge two copies: newest edit per element; maxima for bests, totals and challenges.
    function merge(a, b) {
      a = normalize(a); b = normalize(b);
      var out = normalize(a);
      Object.keys(b.m).forEach(function (z) {
        if (!own(out.m, z) || b.m[z][4] > out.m[z][4]) out.m[z] = b.m[z].slice();
      });
      Object.keys(b.b).forEach(function (id) { out.b[id] = Math.max(out.b[id] || 0, b.b[id]); });
      Object.keys(b.s).forEach(function (id) {
        if (!out.s[id] || b.s[id][0] > out.s[id][0]) out.s[id] = b.s[id].slice();
      });
      Object.keys(b.ch).forEach(function (id) {
        if (!out.ch[id] || better(b.ch[id], out.ch[id])) out.ch[id] = b.ch[id].slice();
      });
      if (b.ds[0] > out.ds[0] || (b.ds[0] === out.ds[0] && b.ds[1] > out.ds[1])) out.ds = b.ds.slice();
      out.t = Math.max(out.t, b.t);
      return out;
    }
    function better(x, y) { return x[0] > y[0] || (x[0] === y[0] && x[0] > 0 && x[1] < y[1]); }
    function touchDay(p, day) {
      if (p.ds[0] === day) return;
      p.ds = [day, p.ds[0] === day - 1 ? p.ds[1] + 1 : 1];
    }
    // One answer about element z. Leitner rules: a right answer moves the element up a box
    // only when it was due (new elements are due at once), so mastery takes spaced days;
    // a miss sends it back down and makes it due now.
    function record(p, z, ok, day, secs) {
      var m = p.m[z] ? p.m[z].slice() : [0, day, 0, 0, 0];
      if (ok) {
        if (m[1] <= day) { m[0] = Math.min(6, m[0] + 1); m[1] = day + INTERVALS[m[0]]; }
        m[2]++;
      }
      else { m[0] = m[0] > 2 ? 1 : 0; m[3]++; m[1] = day; }
      m[4] = secs;
      p.m[z] = m;
      p.t = secs;
      touchDay(p, day);
      return m;
    }
    function tally(p, mode, ok, streak, secs) {
      var s = p.s[mode] || [0, 0];
      p.s[mode] = [s[0] + 1, s[1] + (ok ? 1 : 0)];
      if (streak > (p.b[mode] || 0)) p.b[mode] = streak;
      if (secs) p.t = secs;
    }
    function box(p, z) { return p.m[z] ? p.m[z][0] : -1; }   // -1 = never asked
    function masteredCount(p) { var n = 0; Object.keys(p.m).forEach(function (z) { if (p.m[z][0] >= MASTERED) n++; }); return n; }
    function totals(p) {
      var a = 0, c = 0;
      Object.keys(p.s).forEach(function (id) { a += p.s[id][0]; c += p.s[id][1]; });
      return { answered: a, correct: c, acc: a ? c / a : 0 };
    }
    function dayStreak(p, day) { return p.ds[0] === day || p.ds[0] === day - 1 ? p.ds[1] : 0; }
    // How much an element should be asked now.
    function weight(p, z, day) {
      var m = p.m[z];
      if (!m) return 2;                                      // never asked
      var weak = (m[3] + 1) / (m[2] + m[3] + 2);             // 0…1, higher = weaker
      var w = 0.4 + weak * 3;
      if (m[1] <= day) w += 2 + Math.min(4, (day - m[1]) * 0.5);
      else w *= 0.25;
      return w * (1 - m[0] / 9);
    }
    // Weighted pick from the pool, skipping the most recent picks.
    function pickZ(pool, p, day, r, recent, filter) {
      var cand = pool.filter(function (z) { return !filter || filter(z); });
      if (!cand.length) return null;
      var skip = {}, nSkip = Math.min(6, Math.floor(cand.length / 2));
      if (nSkip > 0) (recent || []).slice(-nSkip).forEach(function (z) { skip[z] = true; });
      var c2 = cand.filter(function (z) { return !skip[z]; });
      if (c2.length) cand = c2;
      var ws = cand.map(function (z) { return weight(p, z, day); }), sum = ws.reduce(function (a, b) { return a + b; }, 0);
      var x = r() * sum;
      for (var i = 0; i < cand.length; i++) { x -= ws[i]; if (x < 0) return cand[i]; }
      return cand[cand.length - 1];
    }

    // Distractors that look alike: same first letter, nearby number, same category.
    function similar(e, els, n, r, key) {
      var scored = els.filter(function (x) { return x.z !== e.z; }).map(function (x) {
        var s = r() * 2;
        if (x.s[0] === e.s[0]) s += 3;
        if (x.n[0] === e.n[0]) s += 2;
        if (x.c === e.c) s += 1.5;
        var dz = Math.abs(x.z - e.z);
        if (dz <= 3) s += 2; else if (dz <= 10) s += 1;
        return { x: x, s: s };
      });
      scored.sort(function (a, b) { return b.s - a.s; });
      var out = [], seen = {};
      seen[key(e)] = true;
      for (var i = 0; i < scored.length && out.length < n; i++) {
        var kx = key(scored[i].x);
        if (seen[kx]) continue;
        seen[kx] = true;
        out.push(scored[i].x);
      }
      return out;
    }

    var TREND_PROPS = {
      ar: { q: 'Which has the larger atomic radius?', more: 'larger', groupDir: 1, periodDir: -1 },
      en: { q: 'Which is more electronegative?', more: 'more electronegative', groupDir: -1, periodDir: 1 },
      ie: { q: 'Which has the higher first ionization energy?', more: 'higher', groupDir: -1, periodDir: 1 }
    };
    var TREND_WHY = {
      ar: { group: 'Down a group, each period adds an electron shell, so atoms get larger.',
        period: 'Across a period, more protons pull the same shell in tighter, so atoms get smaller.' },
      en: { group: 'Down a group, the outer electrons sit farther from the nucleus, so the pull on bonding electrons weakens.',
        period: 'Across a period, the growing nuclear charge pulls bonding electrons harder.' },
      ie: { group: 'Down a group, the outer electron is farther out and better shielded, so it is easier to remove.',
        period: 'Across a period, more protons hold the outer electrons more tightly.' }
    };
    function trendOk(e, k) {
      return e && (e.b === 's' || e.b === 'p') && e.z <= 86 && val(e, k) != null && !e.est[k] && !(k === 'en' && e.g === 18);
    }
    // Pick a pair in one group or one period whose data follows the textbook trend.
    function trendPair(all, poolSet, r, k, tries) {
      var spec = TREND_PROPS[k];
      var mains = all.filter(function (e) { return trendOk(e, k); });
      var anchors = mains.filter(function (e) { return poolSet[e.z]; });
      if (!anchors.length) anchors = mains;
      for (var t = 0; t < (tries || 60); t++) {
        var a = pickOne(anchors, r), sameGroup = r() < 0.5;
        var partners = mains.filter(function (x) { return x.z !== a.z && (sameGroup ? x.g === a.g : x.p === a.p) && !(a.z === 1 || x.z === 1); });
        if (!partners.length) continue;
        var b = pickOne(partners, r);
        var va = val(a, k), vb = val(b, k);
        // Expected: is a "more" than b?
        var exp = sameGroup ? (a.p > b.p ? spec.groupDir > 0 : spec.groupDir < 0) : (a.g > b.g ? spec.periodDir > 0 : spec.periodDir < 0);
        var rel = Math.abs(va - vb) / Math.max(Math.abs(va), Math.abs(vb));
        if (rel < (k === 'en' ? 0.06 : 0.05)) continue;
        if ((va > vb) !== exp) continue;               // data disagrees with the trend: skip this pair
        return { a: a, b: b, sameGroup: sameGroup, winner: va > vb ? a : b };
      }
      return null;
    }

    // q = { mode, kind: 'mc' | 'tap', ask, big, sub, options: [{ id, label, sub }], answer, z, explain }
    function makeQuestion(mode, ctx) {
      var els = ctx.els, byZ = ctx.byZ, r = ctx.rand, p = ctx.prog, day = ctx.day;
      var pool = ctx.pool, poolEls = pool.map(function (z) { return byZ[z]; });
      var q = { mode: mode, kind: 'mc', options: [] };
      var z, e, opts;
      if (mode === 'trend') {
        var poolSet = {};
        pool.forEach(function (x) { poolSet[x] = true; });
        var ks = shuffle(['ar', 'en', 'ie'], r), pair = null, k;
        for (var i = 0; i < ks.length && !pair; i++) { k = ks[i]; pair = trendPair(els, poolSet, r, k); }
        if (!pair) return null;
        var two = shuffle([pair.a, pair.b], r);
        q.ask = TREND_PROPS[k].q;
        q.prop = k;
        q.options = two.map(function (x) { return { id: String(x.z), label: x.n, sub: x.s }; });
        q.answer = String(pair.winner.z);
        q.z = null;
        q.pair = [pair.a.z, pair.b.z];
        q.explain = TREND_WHY[k][pair.sameGroup ? 'group' : 'period'] + ' ' +
          pair.a.n + ': ' + displayText(pair.a, k) + ' · ' + pair.b.n + ': ' + displayText(pair.b, k) + '.';
        return q;
      }
      z = pickZ(pool, p, day, r, ctx.recent);
      if (z == null) return null;
      e = byZ[z];
      q.z = z;
      if (mode === 'sym') {
        var toName = r() < 0.5;
        q.dir = toName ? 'sym2name' : 'name2sym';
        q.ask = toName ? 'Which element has this symbol?' : 'What is the symbol for…';
        q.big = toName ? e.s : e.n;
        opts = [e].concat(similar(e, poolEls.length >= 8 ? poolEls : els, 3, r, function (x) { return toName ? x.n : x.s; }));
        q.options = shuffle(opts.map(function (x) { return { id: String(x.z), label: toName ? x.n : x.s }; }), r);
        q.answer = String(z);
        q.explain = e.s + ' is ' + e.n.toLowerCase() + (e.orig && /symbol from/i.test(e.orig) ? ' — ' + e.orig.replace(/^.*?symbol from /i, 'from ') : '') + '.';
      } else if (mode === 'num') {
        var toEl = r() < 0.5;
        q.dir = toEl ? 'num2el' : 'el2num';
        if (toEl) {
          q.ask = 'Which element has this atomic number?';
          q.big = String(z);
          opts = [e];
          var near = els.filter(function (x) { return x.z !== z && Math.abs(x.z - z) <= 4; });
          shuffle(near, r);
          opts = opts.concat(near.slice(0, 3));
          q.options = shuffle(opts.map(function (x) { return { id: String(x.z), label: x.n, sub: x.s }; }), r);
          q.answer = String(z);
        } else {
          q.ask = 'What is the atomic number of…';
          q.big = e.n;
          q.sub = e.s;
          var nums = [z], offs = shuffle([-4, -3, -2, -1, 1, 2, 3, 4, -8, 8, -10, 10], r);
          for (var j = 0; j < offs.length && nums.length < 4; j++) {
            var c = z + offs[j];
            if (c >= 1 && c <= 118 && nums.indexOf(c) < 0) nums.push(c);
          }
          q.options = shuffle(nums.map(function (n) { return { id: String(n), label: String(n) }; }), r);
          q.answer = String(z);
        }
        q.explain = e.n + ' is element ' + z + ' (' + (e.g == null ? 'f-block' : 'group ' + e.g) + ', period ' + e.p + ').';
      } else if (mode === 'cat') {
        q.ask = 'Which category is…';
        q.big = e.n;
        q.sub = e.s;
        var CONFUSE = { am: ['ae', 'tm', 'pt'], ae: ['am', 'tm', 'pt'], tm: ['pt', 'ln', 'ae'], pt: ['tm', 'md', 'nm'],
          md: ['nm', 'pt', 'tm'], nm: ['md', 'ng', 'pt'], ng: ['nm', 'md', 'pt'], ln: ['an', 'tm', 'ae'], an: ['ln', 'tm', 'pt'], uk: ['tm', 'pt', 'an'] };
        var cs = [e.c].concat(CONFUSE[e.c].slice(0, 2)), others = CATS.map(function (c) { return c.id; }).filter(function (id) { return cs.indexOf(id) < 0; });
        cs.push(pickOne(others, r));
        q.options = shuffle(cs.map(function (id) { return { id: id, label: CAT[id].label }; }), r);
        q.answer = e.c;
        q.explain = e.n + ' is ' + (/^[aeiou]/i.test(CAT[e.c].label) ? 'an ' : 'a ') + CAT[e.c].label.toLowerCase() +
          (e.g != null ? ' (group ' + e.g + ', ' + e.b + '-block).' : ' (' + e.b + '-block).');
      } else if (mode === 'find') {
        q.kind = 'tap';
        q.ask = 'Tap the cell for…';
        q.big = e.n;
        q.answer = String(z);
        q.explain = e.n + ' (' + e.s + ') is in ' + (e.g == null ? 'the ' + (e.c === 'ln' ? 'lanthanide' : 'actinide') + ' row' : 'group ' + e.g) + ', period ' + e.p + '.';
      } else return null;
      return q;
    }
    function grade(q, answer) {
      var ok = !!q && String(answer) === String(q.answer);
      return { ok: ok, answer: q ? q.answer : null };
    }

    // ---- timed fill-ins ----------------------------------------------------------------
    var CHALLENGES = [
      { id: 'noble', label: 'Noble gases', hint: 'Group 18', secs: 60, pick: function (e) { return e.g === 18; } },
      { id: 'alkali', label: 'Alkali metals', hint: 'Group 1, not hydrogen', secs: 60, pick: function (e) { return e.c === 'am'; } },
      { id: 'alkearth', label: 'Alkaline earth metals', hint: 'Group 2', secs: 60, pick: function (e) { return e.c === 'ae'; } },
      { id: 'halogen', label: 'Halogens', hint: 'Group 17', secs: 60, pick: function (e) { return e.g === 17; } },
      { id: 'metalloid', label: 'Metalloids', hint: 'The staircase', secs: 75, pick: function (e) { return e.c === 'md'; } },
      { id: 'gas', label: 'Gases at room temperature', hint: '25 °C, 1 atm', secs: 90, pick: function (e) { return phaseAt(e, 298.15) === 'g'; } },
      { id: 'one', label: 'One-letter symbols', hint: 'H, B, C…', secs: 90, pick: function (e) { return e.s.length === 1; } },
      { id: 'latin', label: 'Symbols from old names', hint: 'Na, K, Fe…', secs: 90, pick: function (e) { return [11, 19, 26, 29, 47, 50, 51, 74, 79, 80, 82].indexOf(e.z) >= 0; } },
      { id: 'p2', label: 'Period 2', hint: 'Lithium to neon', secs: 60, pick: function (e) { return e.p === 2; } },
      { id: 'first20', label: 'The first 20', hint: 'Hydrogen to calcium', secs: 150, pick: function (e) { return e.z <= 20; } },
      { id: 'lanth', label: 'Lanthanides', hint: 'La to Lu', secs: 150, pick: function (e) { return e.c === 'ln'; } }
    ];
    var CHAL = {};
    CHALLENGES.forEach(function (c) { CHAL[c.id] = c; });
    function challengeZs(id, els) {
      var c = CHAL[id];
      return c ? els.filter(c.pick).map(function (e) { return e.z; }) : [];
    }
    // Typing one answer in a fill-in: { z, state: 'new' | 'dup' | 'wrong' | 'none' }
    function fillEntry(id, text, found, els) {
      var e = matchAnswer(text, els);
      if (!e) return { z: null, state: 'none' };
      if (challengeZs(id, els).indexOf(e.z) < 0) return { z: e.z, state: 'wrong' };
      if (found && found.indexOf(e.z) >= 0) return { z: e.z, state: 'dup' };
      return { z: e.z, state: 'new' };
    }
    function recordChallenge(p, id, found, secs, nowSecs) {
      var cur = p.ch[id], res = [found, Math.round(secs)];
      var best = !cur || better(res, cur);
      if (best) p.ch[id] = res;
      if (nowSecs) p.t = nowSecs;
      return best;
    }

    return {
      CATS: CATS, CAT: CAT, PROPS: PROPS, PROP: PROP, PHASES: PHASES, UNITS: UNITS, MODES: MODES, MODE: MODE, POOLS: POOLS,
      CHALLENGES: CHALLENGES, CHAL: CHAL, INTERVALS: INTERVALS, MASTERED: MASTERED, ROUND: ROUND, T_MAX: T_MAX, COMPARE_KEYS: COMPARE_KEYS,
      build: build, expandConfig: expandConfig, shells: shells, electrons: electrons, position: position,
      val: val, display: display, displayText: displayText, discovered: discovered, prettyConfig: prettyConfig, prettyOx: prettyOx,
      fmtNum: fmtNum, fmtSci: fmtSci, sup: sup,
      toK: toK, fromK: fromK, unitLabel: unitLabel, fmtTemp: fmtTemp, sliderToK: sliderToK, kToSlider: kToSlider, phaseAt: phaseAt,
      scale: scale, norm: norm, lev: lev, search: search, matchAnswer: matchAnswer,
      factRows: factRows, markdown: markdown, compareRows: compareRows, compareMarkdown: compareMarkdown, asciiCard: asciiCard,
      rng: rng, shuffle: shuffle, poolZs: poolZs, dayNum: dayNum,
      emptyProgress: emptyProgress, normalize: normalize, serialize: serialize, same: same, merge: merge,
      record: record, touchDay: touchDay, tally: tally, box: box, masteredCount: masteredCount, totals: totals, dayStreak: dayStreak,
      weight: weight, pickZ: pickZ, trendPair: trendPair, makeQuestion: makeQuestion, grade: grade,
      challengeZs: challengeZs, fillEntry: fillEntry, recordChallenge: recordChallenge
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =========================================================================
  // Panel UI
  // =========================================================================
  var Cade = window.Cade;
  Cade.loadCSS('periodic.css');
  var DATA_URL = Cade.asset('periodic-data.js'); // resolve now, while the loader context is ours

  var PANEL_ID = 'periodic-panel';
  var TITLE = '⚛️ Periodic Table';
  var PREFS_KEY = 'cade-periodic-prefs';
  var SHADOW_KEY = 'cade-periodic-shadow';
  var MODE_ICON = { sym: 'Aa', num: '#', find: '⌖', cat: '◧', trend: '↗' };
  var PHASE_LABEL = { s: 'Solid', l: 'Liquid', g: 'Gas', u: 'Unknown' };
  var PRESETS = [
    { k: 0, label: 'Absolute zero' }, { k: 293.15, label: 'Room' }, { k: 373.15, label: 'Water boils' },
    { k: 1811, label: 'Iron melts' }, { k: 5772, label: 'Sun’s surface' }
  ];
  var DETAIL_KEYS = ['en', 'ie', 'ea', 'ar', 'cr', 'd', 'mp', 'bp', 'ab'];

  var D = null, dataLoading = null;          // built data { els, byZ, bySym }
  var blob = null, prog = null;              // synced progress
  var P = null;                              // open panel state
  var prefs = { tab: 'table', mode: 'cat', heat: 'en', T: 293.15, tu: 'K', zoom: false, pool: '36' };

  // ---- small utils ---------------------------------------------------------------------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function nowS() { return Math.floor(Date.now() / 1000); }
  function today() { return Model.dayNum(new Date()); }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 1800); } catch (e) {} }
  function haptic(ms) { try { if (Cade.haptic) Cade.haptic(ms); } catch (e) {} }
  function isMin() { return !!(P && Cade.isMinimized && Cade.isMinimized(P.el)); }
  function coarse() { return !!(window.matchMedia && matchMedia('(pointer: coarse)').matches); }
  function el(z) { return D && D.byZ[z]; }
  function fmtClock(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function catLabel(c) { return Model.CAT[c] ? Model.CAT[c].label : ''; }

  function loadPrefs() {
    try {
      var p = JSON.parse(Cade.store.get(PREFS_KEY) || 'null');
      if (!p || typeof p !== 'object') return;
      if (p.tab === 'table' || p.tab === 'quiz') prefs.tab = p.tab;
      if (p.mode === 'cat' || p.mode === 'heat' || p.mode === 'phase') prefs.mode = p.mode;
      if (Model.PROP[p.heat] && Model.PROP[p.heat].heat) prefs.heat = p.heat;
      if (typeof p.T === 'number' && p.T >= 0 && p.T <= Model.T_MAX) prefs.T = p.T;
      if (Model.UNITS.indexOf(p.tu) >= 0) prefs.tu = p.tu;
      prefs.zoom = !!p.zoom;
      if (Model.POOLS.some(function (x) { return x.id === p.pool; })) prefs.pool = p.pool;
    } catch (e) {}
  }
  function savePrefs() { try { Cade.store.set(PREFS_KEY, JSON.stringify(prefs)); } catch (e) {} }

  // ---- data ---------------------------------------------------------------------------------
  function loadData() {
    if (D) return Promise.resolve();
    if (window.__cadePeriodicData) { D = Model.build(window.__cadePeriodicData); return Promise.resolve(); }
    if (dataLoading) return dataLoading;
    dataLoading = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = DATA_URL;
      s.onload = function () {
        try { D = Model.build(window.__cadePeriodicData); resolve(); }
        catch (e) { dataLoading = null; reject(e); }
      };
      s.onerror = function () { dataLoading = null; reject(new Error('load failed')); };
      document.head.appendChild(s);
    });
    return dataLoading;
  }

  // ---- progress: synced blob + local shadow --------------------------------------------------
  function loadProgress() {
    if (prog) return;
    var shadow = null;
    try { blob = Cade.syncedBlob('periodic', { onChange: onRemote }); } catch (e) { blob = null; }
    var cur = Model.normalize(blob ? blob.get() : null);
    try { shadow = JSON.parse(Cade.store.get(SHADOW_KEY) || 'null'); } catch (e) {}
    prog = shadow ? Model.merge(Model.normalize(shadow), cur) : cur;
    if (shadow && !Model.same(prog, cur)) persistNow(); // put back edits a remote copy overwrote
  }
  var persistT = 0;
  function persist() { clearTimeout(persistT); persistT = setTimeout(persistNow, 1200); }
  function persistNow() {
    clearTimeout(persistT); persistT = 0;
    if (!prog) return;
    var ser = Model.serialize(prog);
    try { if (blob) blob.set(ser); } catch (e) {}
    try { Cade.store.set(SHADOW_KEY, JSON.stringify(ser)); } catch (e) {}
  }
  function flush() { if (persistT) persistNow(); }
  function onRemote(data) {
    var remote = Model.normalize(data);
    prog = Model.merge(prog || Model.emptyProgress(), remote);
    if (!Model.same(prog, remote)) persist();
    else try { Cade.store.set(SHADOW_KEY, JSON.stringify(Model.serialize(prog))); } catch (e) {}
    if (P && P.tab === 'quiz' && P.qz.screen === 'home') renderQuiz();
  }
  window.addEventListener('pagehide', flush);

  // ---- insert into the note ------------------------------------------------------------------
  function insertBlock(text, what) {
    var ed = Cade.editor;
    if (!ed || !text) return;
    if (ed.state.readOnly) { toast('Read-only mode — editing is locked', 'error', 2000); return; }
    // Keep the block on its own lines, with a blank line from any text around it
    // (a Markdown table would otherwise swallow the next line as a row).
    var doc = ed.state.doc, sel = ed.state.selection.main, line = doc.lineAt(sel.from), end = doc.lineAt(sel.to);
    var pre = sel.from > line.from ? '\n\n' : (line.number > 1 && doc.line(line.number - 1).text.trim() ? '\n' : '');
    var post = sel.to < end.to ? '\n' : '';   // at a line end, that line break already leaves a blank line
    ed.dispatch(ed.state.replaceSelection(pre + text + post), { userEvent: 'input', scrollIntoView: true });
    toast('Inserted ' + what + ' into the note', 'success', 1500);
  }

  // Replace a container's markup without dropping keyboard focus: the control that had it
  // (matched by its data-* key) gets it back, or the panel root does.
  var FOCUS_KEYS = ['data-filter', 'data-color-by', 'data-unit', 'data-preset', 'data-act', 'data-start', 'data-fill', 'data-pool', 'data-open', 'data-uncompare', 'data-ans'];
  function setHtml(box, html) {
    var a = P.el.ownerDocument.activeElement, key = null;
    if (a && a !== box && box.contains(a)) {
      key = '';
      for (var i = 0; i < FOCUS_KEYS.length && !key; i++) {
        if (a.hasAttribute(FOCUS_KEYS[i])) key = '[' + FOCUS_KEYS[i] + '="' + String(a.getAttribute(FOCUS_KEYS[i])).replace(/["\\]/g, '') + '"]';
      }
    }
    box.innerHTML = html;
    if (key === null) return;
    var n = key ? box.querySelector(key) : null;
    if (n) { try { n.focus({ preventScroll: true }); } catch (x) {} }
    else focusRoot();
  }

  // =========================================================================
  // Grid
  // =========================================================================
  // Grid rows: 1 = group labels, 2–8 = periods 1–7, 9 = spacer, 10–11 = f rows. Column 1 = period labels.
  function cellRow(e) { return e.y + 1; }
  function gridHtml(kind) {
    var h = '';
    var labels = kind !== 'mini';
    if (labels) {
      for (var g = 1; g <= 18; g++) h += '<button type="button" class="pt-gl" tabindex="-1" data-hl="g' + g + '" style="grid-column:' + (g + 1) + ';grid-row:1" aria-label="Highlight group ' + g + '">' + g + '</button>';
      for (var p = 1; p <= 7; p++) h += '<button type="button" class="pt-gl pt-pl" tabindex="-1" data-hl="p' + p + '" style="grid-column:1;grid-row:' + (p + 1) + '" aria-label="Highlight period ' + p + '">' + p + '</button>';
    }
    if (kind === 'main') h += '<div class="pt-focus" style="grid-column:4 / 14;grid-row:2 / 5" aria-live="polite"></div>';
    h += '<div class="pt-phc pt-c-ln" style="grid-column:4;grid-row:7" aria-hidden="true"><span>57–71</span></div>';
    h += '<div class="pt-phc pt-c-an" style="grid-column:4;grid-row:8" aria-hidden="true"><span>89–103</span></div>';
    D.els.forEach(function (e) {
      var pos = 'grid-column:' + (e.x + 1) + ';grid-row:' + cellRow(e);
      if (kind === 'main') {
        h += '<button type="button" class="pt-cell pt-c-' + e.c + '" data-z="' + e.z + '" style="' + pos + '" tabindex="-1" aria-label="' + esc(e.n + ', ' + e.z) + '">' +
          '<span class="pt-n">' + e.z + '</span><span class="pt-s">' + e.s + '</span><span class="pt-nm">' + esc(e.n) + '</span><span class="pt-w">' + esc(e.w) + '</span></button>';
      } else if (kind === 'blank') {
        h += '<button type="button" class="pt-cell pt-blank" data-z="' + e.z + '" style="' + pos + '" aria-label="Cell ' + e.x + ', row ' + e.y + '"><span class="pt-s"></span></button>';
      } else {
        h += '<div class="pt-cell pt-mini-c" data-z="' + e.z + '" style="' + pos + '"><span class="pt-s">' + e.s + '</span></div>';
      }
    });
    return h;
  }
  function cellsOf(grid) {
    var map = {};
    [].forEach.call(grid.querySelectorAll('.pt-cell[data-z]'), function (c) { map[c.getAttribute('data-z')] = c; });
    return map;
  }
  // Density from the measured cell width.
  function measure() {
    if (!P || !P.grid || isMin()) return;
    var box = P.scroll, w = box.clientWidth;
    if (!w) return;
    var cw = prefs.zoom ? 50 : (w - 16 - 18 * 2) / 18;
    var d = cw < 25 ? 0 : cw < 35 ? 1 : cw < 47 ? 2 : 3;
    if (d !== P.density) {
      P.grid.classList.remove('pt-d0', 'pt-d1', 'pt-d2', 'pt-d3');
      P.grid.classList.add('pt-d' + d);
      P.density = d;
      renderFocus();
    }
  }
  function scaleDensity(grid, w) {
    var cw = (w - 16 - 18 * 2) / 18;
    var d = cw < 25 ? 0 : cw < 35 ? 1 : cw < 47 ? 2 : 3;
    grid.classList.remove('pt-d0', 'pt-d1', 'pt-d2', 'pt-d3');
    grid.classList.add('pt-d' + d);
  }

  // Heat color: surface → accent (t ≤ .7) → accent darkened toward the ink (t = 1).
  function heatBg(t) {
    if (t <= 0.7) return 'color-mix(in oklab, var(--accent) ' + Math.round(t / 0.7 * 100) + '%, var(--surface-2))';
    return 'color-mix(in oklab, var(--text) ' + Math.round((t - 0.7) / 0.3 * 38) + '%, var(--accent))';
  }

  // Colors for the current mode — touches only what changed.
  function applyColors() {
    if (!P || !P.cells) return;
    var mode = prefs.mode, grid = P.grid;
    grid.classList.toggle('pt-m-cat', mode === 'cat');
    grid.classList.toggle('pt-m-heat', mode === 'heat');
    grid.classList.toggle('pt-m-phase', mode === 'phase');
    var sc = mode === 'heat' ? Model.scale(D.els, prefs.heat) : null;
    P.scaleNow = sc;
    D.els.forEach(function (e) {
      var c = P.cells[e.z], key, v = '';
      if (mode === 'heat') {
        var t = sc.t(e);
        key = 'h' + prefs.heat + (t == null ? 'x' : t.toFixed(3)) + (e.est[prefs.heat] ? 'e' : '');
        if (P.ckey[e.z] === key) return;
        P.ckey[e.z] = key;
        c.classList.toggle('pt-miss', t == null);
        c.classList.toggle('pt-estv', !!e.est[prefs.heat] && t != null);
        c.classList.toggle('pt-hi', t != null && t > 0.62);
        c.classList.toggle('pt-peak', t != null && t > 0.8);
        c.style.background = t == null ? '' : heatBg(t);
        var d = Model.display(e, prefs.heat, prefs.tu);
        v = d.missing ? '–' : (d.est ? '≈' : '') + d.text;
        c.querySelector('.pt-w').textContent = v;
      } else if (mode === 'phase') {
        var ph = Model.phaseAt(e, prefs.T) || 'u';
        key = 'p' + ph;
        if (P.ckey[e.z] === key) return;
        P.ckey[e.z] = key;
        c.classList.remove('pt-miss', 'pt-estv', 'pt-hi', 'pt-peak', 'pt-ph-s', 'pt-ph-l', 'pt-ph-g', 'pt-ph-u');
        c.classList.add('pt-ph-' + ph);
        if (ph === 'u') c.classList.add('pt-miss');
        c.style.background = '';
        c.querySelector('.pt-w').textContent = e.w;
      } else {
        key = 'c';
        if (P.ckey[e.z] === key) return;
        P.ckey[e.z] = key;
        c.classList.remove('pt-miss', 'pt-estv', 'pt-hi', 'pt-peak', 'pt-ph-s', 'pt-ph-l', 'pt-ph-g', 'pt-ph-u');
        c.style.background = '';
        c.querySelector('.pt-w').textContent = e.w;
      }
    });
    applyDim();
  }

  // Dim everything that isn't in the legend filter / search / highlighted group or period.
  function matchSet() {
    var f = P.filter, hl = P.hl, set = null;
    if (P.searchRes && P.searchQ.trim()) {
      var s = {};
      P.searchRes.forEach(function (r) { s[r.e.z] = true; });
      set = s;
    }
    var keep = null;
    if (f && Object.keys(f.set).length) {
      keep = {};
      D.els.forEach(function (e) {
        var id = f.kind === 'cat' ? e.c : (Model.phaseAt(e, prefs.T) || 'u');
        if (f.set[id]) keep[e.z] = true;
      });
    }
    if (hl) {
      var k2 = {};
      D.els.forEach(function (e) { if (hl.kind === 'g' ? e.g === hl.n : e.p === hl.n) k2[e.z] = true; });
      keep = keep ? intersect(keep, k2) : k2;
    }
    if (keep) set = set ? intersect(set, keep) : keep;
    return set;
  }
  function intersect(a, b) { var o = {}; Object.keys(a).forEach(function (k) { if (b[k]) o[k] = true; }); return o; }
  function applyDim() {
    if (!P || !P.cells) return;
    var set = matchSet();
    P.grid.classList.toggle('pt-dimming', !!set);
    D.els.forEach(function (e) {
      var on = !set || !!set[e.z], c = P.cells[e.z];
      if (c.__dim !== !on) { c.__dim = !on; c.classList.toggle('pt-dim', !on); }
    });
    [].forEach.call(P.grid.querySelectorAll('.pt-gl'), function (b) {
      var hlv = b.getAttribute('data-hl'), on = !!P.hl && hlv === P.hl.kind + P.hl.n;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var sel = P.sheet === 'detail' ? P.detailZ : null;
    if (P.selCell && P.selCell !== P.cells[sel]) P.selCell.classList.remove('pt-sel');
    P.selCell = sel ? P.cells[sel] : null;
    if (P.selCell) P.selCell.classList.add('pt-sel');
  }

  // ---- focus box (the empty middle of the table) -------------------------------------------------
  function renderFocus(z) {
    if (!P || !P.focusEl) return;
    if (z === undefined) z = P.focusZ;
    P.focusZ = z;
    var e = el(z), box = P.focusEl;
    if (!e) {
      var touch = coarse();
      var lab = Model.PROP[prefs.heat].label;
      var hint = prefs.mode === 'heat' ? 'Colored by ' + lab.charAt(0).toLowerCase() + lab.slice(1) + '.' :
        prefs.mode === 'phase' ? 'Phases at ' + Model.fmtTemp(prefs.T, prefs.tu, 0) + '.' : '';
      box.innerHTML = '<div class="pt-fhint"><b>' + (touch ? 'Tap' : 'Click') + ' an element</b> for its card' +
        (touch ? '' : ' · hover to preview · <kbd>/</kbd> to search') + (hint ? '<br>' + esc(hint) : '') + '</div>';
      return;
    }
    var line = '', lbl = '';
    if (prefs.mode === 'heat') { lbl = Model.PROP[prefs.heat].short; line = Model.displayText(e, prefs.heat, prefs.tu); }
    else if (prefs.mode === 'phase') { var ph = Model.phaseAt(e, prefs.T); lbl = 'At ' + Model.fmtTemp(prefs.T, prefs.tu, 0); line = ph ? PHASE_LABEL[ph] : 'Unknown'; }
    else { lbl = e.g == null ? 'Period ' + e.p : 'Group ' + e.g + ' · period ' + e.p; line = Model.prettyConfig(e.ec); }
    box.innerHTML = '<div class="pt-ftile pt-c-' + e.c + '"><span class="pt-n">' + e.z + '</span><b>' + e.s + '</b><span class="pt-fw">' + esc(e.w) + '</span></div>' +
      '<div class="pt-finfo"><div class="pt-fname">' + esc(e.n) + '</div><div class="pt-fcat pt-c-' + e.c + '">' + esc(catLabel(e.c)) + '</div>' +
      '<div class="pt-fval"><span class="pt-ml">' + esc(lbl) + '</span> <span class="pt-num">' + esc(line) + '</span></div></div>';
  }

  // ---- legend ---------------------------------------------------------------------------------
  function renderLegend() {
    if (!P) return;
    var h = '', f = P.filter;
    if (prefs.mode === 'cat') {
      var counts = {};
      D.els.forEach(function (e) { counts[e.c] = (counts[e.c] || 0) + 1; });
      h += '<div class="pt-chips" role="group" aria-label="Filter by category">';
      Model.CATS.forEach(function (c) {
        var on = f && f.kind === 'cat' && f.set[c.id];
        h += '<button type="button" class="pt-lchip pt-c-' + c.id + (on ? ' on' : '') + '" data-filter="cat:' + c.id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
          '<i></i>' + esc(c.label) + ' <span class="pt-cnt">' + counts[c.id] + '</span></button>';
      });
      h += '</div>';
    } else if (prefs.mode === 'heat') {
      var p = Model.PROP[prefs.heat], sc = P.scaleNow || Model.scale(D.els, prefs.heat);
      var stops = [0, 0.25, 0.5, 0.7, 0.85, 1].map(function (t) { return heatBg(t) + ' ' + Math.round(t * 100) + '%'; }).join(', ');
      var missing = D.els.filter(function (e) { return sc.t(e) == null; }).length;
      var anyEst = D.els.some(function (e) { return e.est[prefs.heat] && sc.t(e) != null; });
      var lo = Model.displayText(sc.minEl, prefs.heat, prefs.tu), hi = Model.displayText(sc.maxEl, prefs.heat, prefs.tu);
      h += '<div class="pt-grad"><div class="pt-gtitle"><span class="pt-ml">' + esc(p.label) + (p.note ? ' · ' + esc(p.note) : '') + (p.log ? ' · log scale' : '') + '</span></div>' +
        '<div class="pt-gbar" style="background:linear-gradient(90deg, ' + stops + ')"></div>' +
        '<div class="pt-gends"><span><b class="pt-num">' + esc(lo) + '</b> ' + esc(sc.minEl.s) + '</span><span><b class="pt-num">' + esc(hi) + '</b> ' + esc(sc.maxEl.s) + '</span></div>' +
        '<div class="pt-gkeys"><span><i class="pt-sw pt-miss"></i>No data (' + missing + ')</span>' + (anyEst ? '<span><i class="pt-sw pt-estv"></i>≈ estimate</span>' : '') + '</div></div>';
    } else {
      var pc = { s: 0, l: 0, g: 0, u: 0 };
      D.els.forEach(function (e) { pc[Model.phaseAt(e, prefs.T) || 'u']++; });
      h += '<div class="pt-chips" role="group" aria-label="Filter by phase">';
      ['s', 'l', 'g', 'u'].forEach(function (id) {
        var on = f && f.kind === 'ph' && f.set[id];
        h += '<button type="button" class="pt-lchip pt-ph-' + id + (id === 'u' ? ' pt-miss' : '') + (on ? ' on' : '') + '" data-filter="ph:' + id + '" aria-pressed="' + (on ? 'true' : 'false') + '"><i></i>' + PHASE_LABEL[id] + ' <span class="pt-cnt">' + pc[id] + '</span></button>';
      });
      h += '</div>';
    }
    var active = (f && Object.keys(f.set).length) || P.hl;
    if (active) h += '<button type="button" class="pt-link" data-act="clear-filter">Show all <kbd>Esc</kbd></button>';
    setHtml(P.legend, h);
  }

  // ---- mode bar / temperature bar ---------------------------------------------------------------
  function seg(name, items, cur) {
    return '<div class="pt-seg" role="group" aria-label="' + esc(name) + '">' + items.map(function (it) {
      var on = it.id === cur;
      return '<button type="button" class="' + (on ? 'on' : '') + '" data-' + esc(name.toLowerCase().replace(/\s+/g, '-')) + '="' + it.id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + esc(it.label) + '</button>';
    }).join('') + '</div>';
  }
  function renderModeBar() {
    var h = seg('Color by', [{ id: 'cat', label: 'Category' }, { id: 'heat', label: 'Heatmap' }, { id: 'phase', label: 'Phase' }], prefs.mode);
    if (prefs.mode === 'heat') {
      h += '<select class="pt-select" data-act="heat" aria-label="Heatmap property">' + Model.PROPS.filter(function (p) { return p.heat; }).map(function (p) {
        return '<option value="' + p.k + '"' + (p.k === prefs.heat ? ' selected' : '') + '>' + esc(p.short) + '</option>';
      }).join('') + '</select>';
    }
    h += '<span class="pt-sp"></span><button type="button" class="pt-ib' + (prefs.zoom ? ' on' : '') + '" data-act="zoom" aria-pressed="' + (prefs.zoom ? 'true' : 'false') + '" title="' + (prefs.zoom ? 'Fit the table to the panel' : 'Bigger cells (scrolls sideways)') + '">' +
      (prefs.zoom ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21M7.5 10.5h6"/></svg>Fit' : '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21M7.5 10.5h6M10.5 7.5v6"/></svg>Zoom') + '</button>';
    setHtml(P.modeBar, h);
    renderTempBar();
  }
  function renderTempBar() {
    var bar = P.tempBar;
    if (prefs.mode !== 'phase') { bar.hidden = true; setHtml(bar, ''); return; }
    bar.hidden = false;
    var v = Model.fromK(prefs.T, prefs.tu);
    setHtml(bar, '<div class="pt-trow"><span class="pt-ml">Temperature</span>' +
      '<input type="range" class="pt-trange" min="0" max="1000" step="1" value="' + Model.kToSlider(prefs.T) + '" aria-label="Temperature" aria-valuetext="' + esc(Model.fmtTemp(prefs.T, prefs.tu, 0)) + '">' +
      '<input type="text" class="pt-tnum pt-num" inputmode="decimal" value="' + esc(String(Math.round(v * 100) / 100)) + '" aria-label="Temperature in ' + Model.unitLabel(prefs.tu) + '">' +
      seg('Unit', [{ id: 'K', label: 'K' }, { id: 'C', label: '°C' }, { id: 'F', label: '°F' }], prefs.tu) + '</div>' +
      '<div class="pt-presets">' + PRESETS.map(function (p) {
        return '<button type="button" class="pt-chipb' + (Math.abs(p.k - prefs.T) < 0.01 ? ' on' : '') + '" data-preset="' + p.k + '">' + esc(p.label) + ' <span class="pt-num">' + esc(Model.fmtTemp(p.k, prefs.tu, 0)) + '</span></button>';
      }).join('') + '</div>');
  }
  function setT(k, from) {
    prefs.T = Math.max(0, Math.min(Model.T_MAX, k));
    savePrefs();
    applyColors();
    renderLegend();
    renderFocus();
    var bar = P.tempBar;
    if (from !== 'num') { var n = bar.querySelector('.pt-tnum'); if (n) n.value = String(Math.round(Model.fromK(prefs.T, prefs.tu) * 100) / 100); }
    if (from !== 'range') { var r = bar.querySelector('.pt-trange'); if (r) r.value = Model.kToSlider(prefs.T); }
    var rr = bar.querySelector('.pt-trange');
    if (rr) rr.setAttribute('aria-valuetext', Model.fmtTemp(prefs.T, prefs.tu, 0));
    [].forEach.call(bar.querySelectorAll('[data-preset]'), function (b) { b.classList.toggle('on', Math.abs(+b.getAttribute('data-preset') - prefs.T) < 0.01); });
  }

  // ---- compare tray ------------------------------------------------------------------------------------
  function renderTray() {
    if (!P) return;
    var list = P.compare;
    if (!list.length) { P.tray.hidden = true; setHtml(P.tray, ''); return; }
    P.tray.hidden = false;
    setHtml(P.tray, '<span class="pt-ml">Compare</span>' + list.map(function (z) {
      var e = el(z);
      return '<span class="pt-tchip pt-c-' + e.c + '"><button type="button" data-open="' + z + '">' + e.s + '</button><button type="button" class="pt-tx" data-uncompare="' + z + '" aria-label="Remove ' + esc(e.n) + ' from compare">×</button></span>';
    }).join('') + '<span class="pt-sp"></span>' +
      (list.length >= 2 ? '<button type="button" class="pt-btn primary" data-act="compare">Compare ' + list.length + '</button>' : '<span class="pt-thint">Add one more from a card</span>') +
      '<button type="button" class="pt-link" data-act="clear-compare">Clear</button>');
  }
  function toggleCompare(z) {
    var i = P.compare.indexOf(z);
    if (i >= 0) P.compare.splice(i, 1);
    else if (P.compare.length >= 3) { toast('Compare holds three elements — remove one first'); return false; }
    else P.compare.push(z);
    renderTray();
    return true;
  }

  // =========================================================================
  // Sheets: detail card and compare
  // =========================================================================
  function bohrSvg(e) {
    var sh = e.shells, n = sh.length, R0 = 17, step = n > 1 ? (90 - R0 - 6) / (n) : 30, h = '';
    h += '<svg class="pt-bohr" viewBox="-100 -100 200 200" role="img" aria-label="' + esc('Electron shells: ' + sh.join(', ')) + '">';
    for (var i = 0; i < n; i++) {
      var r = R0 + 6 + step * (i + 1);
      h += '<circle class="pt-orb" r="' + r.toFixed(1) + '"/>';
      var c = sh[i], dot = c > 18 ? 2.1 : c > 8 ? 2.6 : 3.2;
      for (var k = 0; k < c; k++) {
        var a = -Math.PI / 2 + (k / c) * Math.PI * 2 + i * 0.37;
        h += '<circle class="pt-el" cx="' + (Math.cos(a) * r).toFixed(1) + '" cy="' + (Math.sin(a) * r).toFixed(1) + '" r="' + dot + '"/>';
      }
    }
    h += '<circle class="pt-nuc pt-c-' + e.c + '" r="' + R0 + '"/><text class="pt-nuct" y="5" text-anchor="middle">' + esc(e.s) + '</text></svg>';
    return h;
  }
  function miniMapSvg(e) {
    var s = 7, h = '<svg class="pt-map" viewBox="0 0 ' + (18 * s - 1) + ' ' + (10 * s - 1) + '" role="img" aria-label="' + esc(e.g == null ? 'Position: ' + (e.c === 'ln' ? 'lanthanide' : 'actinide') + ' row, period ' + e.p : 'Position: group ' + e.g + ', period ' + e.p) + '">';
    D.els.forEach(function (x) {
      var cls = x.z === e.z ? 'me' : (e.g != null && x.g === e.g) || (x.p === e.p && (e.g != null ? x.g != null : x.y === e.y)) ? 'hl' : '';
      h += '<rect class="' + cls + '" x="' + (x.x - 1) * s + '" y="' + (x.y - 1) * s + '" width="' + (s - 1) + '" height="' + (s - 1) + '" rx="1"/>';
    });
    return h + '</svg>';
  }
  function propCell(e, k) {
    var p = Model.PROP[k], d = Model.display(e, k, prefs.tu), text, sub = '';
    if (d.missing) {
      text = d.why === 'unbound' ? '&lt; 0' : d.why === 'sublimes' ? '–' : '–';
      sub = d.why === 'unbound' ? 'unbound anion' : d.why === 'sublimes' ? 'sublimes at ' + esc(Model.fmtTemp(e.sub, prefs.tu)) : '';
    } else {
      text = (d.est ? '<span class="pt-approx" title="Estimate">≈</span>' : '') + esc(d.text) + (d.unit && k !== 'w' ? '<small>' + esc(d.unit) + '</small>' : '');
      if (p.temp && prefs.tu !== 'K') sub = esc(Model.fmtTemp(Model.val(e, k), 'K'));
      else if (p.temp) sub = esc(Model.fmtTemp(Model.val(e, k), 'C'));
      if (d.est) sub = (sub ? sub + ' · ' : '') + 'estimate';
    }
    var hl = prefs.mode === 'heat' && prefs.heat === k;
    return '<div class="pt-prop' + (d.missing ? ' miss' : '') + (hl ? ' hl' : '') + '"><span class="pt-ml">' + esc(p.short) + (p.note ? ' <i>' + esc(p.note) + '</i>' : '') + '</span>' +
      '<span class="pt-pv pt-num">' + text + '</span>' + (sub ? '<span class="pt-ps">' + sub + '</span>' : '') + '</div>';
  }
  function detailHtml(e) {
    var inCmp = P.compare.indexOf(e.z) >= 0, phT = Model.phaseAt(e, prefs.T);
    var pos = e.g == null ? (e.c === 'ln' ? 'Lanthanide row' : 'Actinide row') + ' · period ' + e.p + ' · f-block' : 'Group ' + e.g + ' · period ' + e.p + ' · ' + e.b + '-block';
    var h = '<div class="pt-shead"><button type="button" class="pt-ib" data-act="prev" aria-label="Previous element"' + (e.z === 1 ? ' disabled' : '') + '>‹</button>' +
      '<div class="pt-stitle"><span class="pt-num">' + e.z + '</span> ' + esc(e.n) + '</div>' +
      '<button type="button" class="pt-ib" data-act="next" aria-label="Next element"' + (e.z === 118 ? ' disabled' : '') + '>›</button>' +
      '<button type="button" class="pt-ib pt-x" data-act="close-sheet" aria-label="Close card">×</button></div>';
    h += '<div class="pt-sbody">';
    h += '<section class="pt-dtop"><div class="pt-dtile pt-c-' + e.c + '"><span class="pt-n">' + e.z + '</span><b>' + e.s + '</b><span class="pt-dnm">' + esc(e.n) + '</span><span class="pt-fw">' + esc(e.w) + '</span></div>' +
      '<div class="pt-dmeta"><span class="pt-chip pt-c-' + e.c + '">' + esc(catLabel(e.c)) + '</span>' +
      '<div class="pt-dpos">' + esc(pos) + '</div>' +
      '<div class="pt-dconf pt-num" title="Electron configuration">' + esc(Model.prettyConfig(e.ec)) + (e.est.ec ? ' <span class="pt-pred">predicted</span>' : '') + '</div>' +
      '<div class="pt-dw"><span class="pt-ml">' + (e.mass ? 'Mass number' : 'Atomic weight') + '</span> <span class="pt-num">' + esc(e.w) + '</span></div></div>' +
      miniMapSvg(e) + '</section>';
    h += '<section class="pt-dmid">' + bohrSvg(e) + '<div class="pt-shells"><span class="pt-ml">Electrons per shell</span><div class="pt-shl">' +
      e.shells.map(function (c, i) { return '<span><b class="pt-num">' + c + '</b><i>' + 'KLMNOPQ'[i] + '</i></span>'; }).join('') + '</div>' +
      '<span class="pt-ml">Phase</span><div class="pt-dph">' + (e.ph ? PHASE_LABEL[e.ph] + ' at STP' + (e.est.ph ? ' (predicted)' : '') : 'Unknown at STP') +
      (prefs.mode === 'phase' ? '<br>' + (phT ? PHASE_LABEL[phT] : 'Unknown') + ' at ' + esc(Model.fmtTemp(prefs.T, prefs.tu, 0)) : '') + '</div>' +
      '<span class="pt-ml">Oxidation states</span><div class="pt-dph pt-num">' + (e.ox ? esc(Model.prettyOx(e.ox)) : '–') + '</div></div></section>';
    h += '<section class="pt-props">' + DETAIL_KEYS.map(function (k) { return propCell(e, k); }).join('') + '</section>';
    h += '<section class="pt-facts">' +
      '<div><span class="pt-ml">Discovered</span><p><b class="pt-num">' + esc(Model.discovered(e)) + '</b>' + (e.disc && !(e.yr == null && /antiquity/i.test(e.disc)) ? ' · ' + esc(e.disc) : '') + '</p></div>' +
      '<div><span class="pt-ml">Name origin</span><p>' + esc(e.orig) + '</p></div>' +
      '<div><span class="pt-ml">Uses</span><p>' + esc(e.use) + '</p></div>' +
      (e.note ? '<div><span class="pt-ml">Note</span><p>' + esc(e.note) + '</p></div>' : '') + '</section>';
    h += '</div><div class="pt-sact">' +
      '<button type="button" class="pt-btn' + (inCmp ? ' on' : '') + '" data-act="toggle-compare" aria-pressed="' + (inCmp ? 'true' : 'false') + '">' + (inCmp ? '✓ In compare' : '＋ Compare') + '</button>' +
      '<span class="pt-sp"></span>' +
      '<button type="button" class="pt-btn" data-act="insert-card" title="Insert a small ASCII card at the cursor">Insert card</button>' +
      '<button type="button" class="pt-btn primary" data-act="insert-md" title="Insert a Markdown table of these facts at the cursor">Insert table</button></div>';
    return h;
  }
  function compareHtml() {
    var list = P.compare.map(el);
    var rows = Model.compareRows(list, prefs.tu);
    var h = '<div class="pt-shead"><div class="pt-stitle">Compare</div><button type="button" class="pt-ib pt-x" data-act="close-sheet" aria-label="Close compare">×</button></div><div class="pt-sbody">';
    h += '<div class="pt-cmpwrap"><table class="pt-cmp"><thead><tr><th></th>' + list.map(function (e) {
      return '<th><button type="button" class="pt-ctile pt-c-' + e.c + '" data-open="' + e.z + '"><span class="pt-n">' + e.z + '</span><b>' + e.s + '</b><span>' + esc(e.n) + '</span></button>' +
        '<button type="button" class="pt-link" data-uncompare="' + e.z + '">Remove</button></th>';
    }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (r) {
      var k = r[2], best = -1;
      if (k && k !== 'yr') {
        var vals = list.map(function (e) { return Model.val(e, k); }), mx = -Infinity;
        vals.forEach(function (v, i) { if (v != null && v > mx) { mx = v; best = i; } });
        if (vals.filter(function (v) { return v === mx; }).length > 1) best = -1;
      }
      h += '<tr><th scope="row"><span class="pt-ml">' + esc(r[0]) + '</span></th>' + r[1].map(function (v, i) {
        return '<td class="pt-num' + (i === best ? ' top' : '') + (v === '–' ? ' miss' : '') + '">' + esc(v) + (i === best ? ' <span class="pt-up" title="Highest">▲</span>' : '') + '</td>';
      }).join('') + '</tr>';
    });
    h += '</tbody></table></div>';
    if (list.length < 3) h += '<p class="pt-help">Open any element’s card and tap <b>＋ Compare</b> to add it here (up to three).</p>';
    h += '</div><div class="pt-sact"><button type="button" class="pt-btn" data-act="clear-compare">Clear</button><span class="pt-sp"></span>' +
      '<button type="button" class="pt-btn primary" data-act="insert-cmp">Insert table</button></div>';
    return h;
  }
  function openSheet(kind, z) {
    clearTimeout(P.autoT);
    P.sheet = kind;
    if (kind === 'detail') { P.detailZ = z; P.focusZ = z; renderFocus(z); }
    P.sheetEl.className = 'pt-sheet pt-sheet-' + kind;
    P.sheetEl.innerHTML = kind === 'detail' ? detailHtml(el(z)) : compareHtml();
    P.sheetEl.hidden = false;
    P.scrim.hidden = false;
    P.root.classList.add('pt-has-sheet');
    var body = P.sheetEl.querySelector('.pt-sbody');
    if (body) body.scrollTop = 0;
    applyDim();
    if (!P.sheetFocus) { P.sheetFocus = document.activeElement; }
    var first = P.sheetEl.querySelector(kind === 'detail' ? '[data-act="next"]' : '[data-act="close-sheet"]');
    try { (first || P.sheetEl).focus({ preventScroll: true }); } catch (x) {}
  }
  function closeSheet() {
    if (!P || !P.sheet) return;
    var z = P.detailZ, wasDetail = P.sheet === 'detail';
    P.sheet = null;
    P.sheetEl.hidden = true;
    P.sheetEl.innerHTML = '';
    P.scrim.hidden = true;
    P.root.classList.remove('pt-has-sheet');
    applyDim();
    var back = P.sheetFocus; P.sheetFocus = null;
    if (wasDetail && P.tab === 'table' && P.cells && P.cells[z]) focusCell(z);
    else if (back && back.isConnected && P.root.contains(back)) try { back.focus({ preventScroll: true }); } catch (x) {}
    else focusRoot();
  }
  function focusRoot() { if (P && P.root) try { P.root.focus({ preventScroll: true }); } catch (x) {} }
  function openDetail(z) {
    if (!el(z)) return;
    openSheet('detail', z);
    setActiveCell(z);
  }

  // ---- roving focus inside the table ---------------------------------------------------------------
  function setActiveCell(z) {
    if (!P.cells) return;
    if (P.activeZ && P.cells[P.activeZ]) P.cells[P.activeZ].tabIndex = -1;
    P.activeZ = z;
    if (P.cells[z]) P.cells[z].tabIndex = 0;
  }
  function focusCell(z) {
    setActiveCell(z);
    var c = P.cells[z];
    if (!c) return;
    try { c.focus({ preventScroll: true }); } catch (x) { c.focus(); }
    // keep it in view inside the scroll box (zoom mode)
    var box = P.scroll, cr = c.getBoundingClientRect(), br = box.getBoundingClientRect();
    if (cr.left < br.left) box.scrollLeft -= br.left - cr.left + 8;
    else if (cr.right > br.right) box.scrollLeft += cr.right - br.right + 8;
  }
  function neighbor(z, dx, dy) {
    var e = el(z), at = {};
    D.els.forEach(function (x) { at[x.x + ',' + x.y] = x.z; });
    var x = e.x, y = e.y;
    for (var i = 0; i < 20; i++) {
      x += dx; y += dy;
      if (y === 8) y += dy;
      if (x < 1 || x > 18 || y < 1 || y > 10) return null;
      if (at[x + ',' + y]) return at[x + ',' + y];
      if (dy && !dx) {
        // moving vertically into a gap: take the nearest cell in that row
        var best = null, bd = 99;
        D.els.forEach(function (o) { if (o.y === y && Math.abs(o.x - e.x) < bd) { bd = Math.abs(o.x - e.x); best = o.z; } });
        if (best && bd <= 2) return best;
      }
    }
    return null;
  }

  // =========================================================================
  // Search
  // =========================================================================
  function runSearch(q) {
    P.searchQ = q;
    P.searchRes = q.trim() ? Model.search(q, D.els, 40) : [];
    P.searchSel = 0;
    renderSearchRes();
    applyDim();
  }
  function renderSearchRes() {
    var box = P.searchBox, res = P.searchRes.slice(0, 6);
    if (!P.searchQ.trim() || !P.searchOpen) { box.hidden = true; box.innerHTML = ''; P.searchIn.setAttribute('aria-expanded', 'false'); return; }
    box.hidden = false;
    P.searchIn.setAttribute('aria-expanded', 'true');
    if (!res.length) { box.innerHTML = '<div class="pt-snone">No element matches “' + esc(P.searchQ.trim()) + '”.</div>'; return; }
    box.innerHTML = res.map(function (r, i) {
      var e = r.e;
      return '<button type="button" role="option" id="pt-sr-' + i + '" class="pt-sr' + (i === P.searchSel ? ' on' : '') + '" data-open="' + e.z + '" aria-selected="' + (i === P.searchSel ? 'true' : 'false') + '">' +
        '<span class="pt-srt pt-c-' + e.c + '">' + e.s + '</span><span class="pt-srn">' + esc(e.n) + '</span><span class="pt-srz pt-num">' + e.z + '</span><span class="pt-src">' + esc(catLabel(e.c)) + '</span></button>';
    }).join('') + (P.searchRes.length > 6 ? '<div class="pt-snone">' + (P.searchRes.length - 6) + ' more highlighted on the table</div>' : '');
    P.searchIn.setAttribute('aria-activedescendant', 'pt-sr-' + P.searchSel);
  }
  function clearSearch() {
    P.searchIn.value = '';
    runSearch('');
  }
  function closeSearchList() {
    if (!P.searchOpen) return;
    P.searchOpen = false;
    renderSearchRes();
  }

  // =========================================================================
  // Quiz
  // =========================================================================
  function newQz() { return { screen: 'home', mode: null, q: null, ans: null, round: null, recent: [], fill: null }; }
  function quizCtx() {
    return { els: D.els, byZ: D.byZ, rand: Math.random, prog: prog, day: today(), pool: Model.poolZs(prefs.pool), recent: P.qz.recent };
  }
  function startRound(mode) {
    var qz = P.qz;
    qz.mode = mode;
    qz.round = { i: 0, score: 0, streak: 0, best: 0, missed: [], prevBest: prog.b[mode] || 0 };
    qz.screen = 'q';
    nextQuestion();
  }
  function nextQuestion() {
    var qz = P.qz;
    if (qz.round.i >= Model.ROUND) { qz.screen = 'sum'; qz.q = null; renderQuiz(); return; }
    var q = Model.makeQuestion(qz.mode, quizCtx());
    if (!q) { toast('No questions for this pool — try a bigger one'); qz.screen = 'home'; renderQuiz(); return; }
    if (q.z) { qz.recent.push(q.z); if (qz.recent.length > 12) qz.recent.shift(); }
    qz.q = q; qz.ans = null;
    renderQuiz();
    var first = P.quizEl.querySelector('.pt-opt, .pt-qgrid .pt-cell');
    if (first && !coarse()) try { first.focus({ preventScroll: true }); } catch (x) {}
  }
  function answer(id) {
    var qz = P.qz, q = qz.q;
    if (!q || qz.ans) return;
    var g = Model.grade(q, id), r = qz.round, secs = nowS();
    qz.ans = { pick: String(id), ok: g.ok };
    r.i++;
    if (g.ok) { r.score++; r.streak++; if (r.streak > r.best) r.best = r.streak; haptic(8); }
    else { r.streak = 0; haptic(30); if (q.z) r.missed.push(q.z); else if (q.pair) r.missed.push(+q.answer); }
    if (q.z) Model.record(prog, q.z, g.ok, today(), secs);
    else Model.touchDay(prog, today());
    Model.tally(prog, qz.mode, g.ok, r.streak, secs);
    persist();
    renderQuiz();
    if (g.ok) {
      clearTimeout(P.autoT);
      P.autoT = setTimeout(function () { if (P && P.qz.q === q && P.qz.ans) nextQuestion(); }, q.kind === 'tap' ? 900 : 700);
    } else {
      var nb = P.quizEl.querySelector('[data-act="q-next"]'), fb = P.quizEl.querySelector('.pt-feed');
      if (nb) try { nb.focus({ preventScroll: true }); } catch (x) {}
      if (fb && fb.scrollIntoView) fb.scrollIntoView({ block: 'nearest' });
    }
  }
  function startFill(id) {
    var qz = P.qz, c = Model.CHAL[id];
    qz.fill = { id: id, found: [], start: Date.now(), carried: 0, paused: false, done: false, msg: '', secs: c.secs, total: Model.challengeZs(id, D.els).length };
    qz.screen = 'fill';
    renderQuiz();
    var inp = P.quizEl.querySelector('.pt-fin');
    if (inp) try { inp.focus(); } catch (x) {}
    startFillTimer();
  }
  function fillElapsed(f) { return (f.carried + (f.paused || f.done ? 0 : Date.now() - f.start)) / 1000; }
  function startFillTimer() {
    clearInterval(P.fillT);
    P.fillT = setInterval(tickFill, 250);
  }
  function pauseFill() {
    var f = P && P.qz.fill;
    if (!f || f.done || f.paused) return;
    f.carried += Date.now() - f.start; f.paused = true;
    clearInterval(P.fillT); P.fillT = 0;
  }
  function resumeFill() {
    var f = P && P.qz.fill;
    if (!f || f.done || !f.paused || P.qz.screen !== 'fill' || P.tab !== 'quiz' || isMin() || document.hidden) return;
    f.paused = false; f.start = Date.now();
    startFillTimer();
  }
  function tickFill() {
    var f = P && P.qz.fill;
    if (!f || f.done) { clearInterval(P && P.fillT); return; }
    var left = f.secs - fillElapsed(f);
    var t = P.quizEl.querySelector('.pt-ftime');
    if (t) { t.textContent = fmtClock(left); t.classList.toggle('low', left <= 10); }
    var bar = P.quizEl.querySelector('.pt-fbar i');
    if (bar) bar.style.width = Math.max(0, Math.min(100, left / f.secs * 100)).toFixed(1) + '%';
    if (left <= 0) endFill(false);
  }
  function endFill(gaveUp) {
    var f = P.qz.fill;
    if (!f || f.done) return;
    f.carried = Math.min(f.secs * 1000, f.carried + (f.paused ? 0 : Date.now() - f.start));
    f.done = true; f.gaveUp = !!gaveUp;
    clearInterval(P.fillT); P.fillT = 0;
    f.best = Model.recordChallenge(prog, f.id, f.found.length, fillElapsed(f), nowS()) && f.found.length > 0;
    if (f.found.length) Model.touchDay(prog, today());
    persist();
    P.qz.screen = 'fillsum';
    renderQuiz();
  }
  function fillSubmit(text) {
    var f = P.qz.fill;
    if (!f || f.done) return;
    var r = Model.fillEntry(f.id, text, f.found, D.els), e = el(r.z);
    if (r.state === 'new') {
      f.found.push(r.z); f.msg = '✓ ' + e.n; f.ok = true; haptic(8);
      Model.record(prog, r.z, true, today(), nowS());
      persist();
    } else if (r.state === 'dup') { f.msg = 'Already have ' + e.n.toLowerCase(); f.ok = false; }
    else if (r.state === 'wrong') { f.msg = e.n + ' isn’t one of them'; f.ok = false; haptic(20); }
    else { f.msg = text.trim() ? 'Not an element name or symbol' : ''; f.ok = false; }
    if (f.found.length >= f.total) { endFill(false); return; }
    renderFillParts();
  }

  function statTile(label, value, sub) {
    return '<div class="pt-stat"><span class="pt-ml">' + esc(label) + '</span><b class="pt-num">' + value + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>';
  }
  function quizHome() {
    var tot = Model.totals(prog), mastered = Model.masteredCount(prog), ds = Model.dayStreak(prog, today());
    var h = '<div class="pt-qhome">';
    h += '<div class="pt-stats">' + statTile('Mastered', mastered + '<small>/118</small>') + statTile('Day streak', ds, ds ? (ds === 1 ? 'day' : 'days') : 'start today') +
      statTile('Accuracy', tot.answered ? Math.round(tot.acc * 100) + '<small>%</small>' : '–') + statTile('Answered', tot.answered) + '</div>';
    h += '<div class="pt-qrow"><span class="pt-ml">Elements</span>' + seg('Pool', Model.POOLS.map(function (p) { return { id: p.id, label: p.label }; }), prefs.pool) + '</div>';
    h += '<div class="pt-modes">' + Model.MODES.map(function (m) {
      var best = prog.b[m.id] || 0, s = prog.s[m.id];
      return '<button type="button" class="pt-mode" data-start="' + m.id + '"><span class="pt-mic">' + MODE_ICON[m.id] + '</span><span class="pt-mtx"><b>' + esc(m.label) + '</b><small>' + esc(m.sub) + '</small></span>' +
        '<span class="pt-mbest">' + (best ? '<span class="pt-ml">Best streak</span><b class="pt-num">' + best + '</b>' : (s ? '' : '<span class="pt-new">New</span>')) + '</span></button>';
    }).join('') + '</div>';
    h += '<div class="pt-sec"><span class="pt-ml">Timed fill-ins</span><small>Type every element in the set before the clock runs out</small></div><div class="pt-chals">' + Model.CHALLENGES.map(function (c) {
      var n = Model.challengeZs(c.id, D.els).length, b = prog.ch[c.id];
      return '<button type="button" class="pt-chal' + (b && b[0] === n ? ' done' : '') + '" data-fill="' + c.id + '"><b>' + esc(c.label) + '</b><small>' + n + ' to find · ' + fmtClock(c.secs) + '</small>' +
        (b ? '<span class="pt-cbest pt-num">' + b[0] + '/' + n + (b[0] === n ? ' · ' + fmtClock(b[1]) : '') + '</span>' : '') + '</button>';
    }).join('') + '</div>';
    h += '<div class="pt-sec"><span class="pt-ml">Mastery</span><small>Missed and due elements come up more often</small></div>' +
      '<div class="pt-gridwrap pt-mastery"><div class="pt-grid pt-mini">' + gridHtml('mini') + '</div></div>' +
      '<div class="pt-mkey"><span><i class="pt-mb-n"></i>New</span><span><i class="pt-mb-0"></i>Missed</span><span><i class="pt-mb-2"></i>Learning</span><span><i class="pt-mb-4"></i>Mastered</span></div>';
    return h + '</div>';
  }
  function masteryPaint() {
    var g = P.quizEl.querySelector('.pt-mastery .pt-grid');
    if (!g) return;
    scaleDensity(g, g.parentNode.clientWidth || 300);
    var cells = cellsOf(g), day = today();
    D.els.forEach(function (e) {
      var b = Model.box(prog, e.z), c = cells[e.z], m = prog.m[e.z];
      c.className = 'pt-cell pt-mini-c ' + (b < 0 ? 'pt-mb-n' : b === 0 ? 'pt-mb-0' : b < Model.MASTERED ? 'pt-mb-2' : 'pt-mb-4');
      c.title = e.n + ': ' + (b < 0 ? 'not asked yet' : m[2] + ' right, ' + m[3] + ' missed' + (m[1] <= day ? ' · due' : ''));
    });
  }
  function qbar(title, right) {
    return '<div class="pt-qbar"><button type="button" class="pt-ib pt-back" data-act="quiz-home" aria-label="Back to quiz menu">‹</button><span class="pt-qtitle">' + esc(title) + '</span><span class="pt-sp"></span>' + right + '</div>';
  }
  function questionHtml() {
    var qz = P.qz, q = qz.q, r = qz.round, ans = qz.ans;
    var right = '<span class="pt-qprog pt-num">' + Math.min(r.i + (ans ? 0 : 1), Model.ROUND) + '/' + Model.ROUND + '</span>' +
      '<span class="pt-qstreak pt-num' + (r.streak >= 3 ? ' hot' : '') + '" title="Streak">🔥 ' + r.streak + '</span><span class="pt-qscore pt-num" title="Score">✓ ' + r.score + '</span>';
    var h = qbar(Model.MODE[qz.mode].label, right);
    h += '<div class="pt-qprompt"><div class="pt-ask">' + esc(q.ask) + '</div>' + (q.big ? '<div class="pt-big' + (q.big.length <= 3 ? ' sym' : '') + '">' + esc(q.big) + '</div>' : '') +
      (q.sub && qz.mode !== 'cat' ? '<div class="pt-qsub">' + esc(q.sub) + '</div>' : '') + '</div>';
    if (q.kind === 'tap') {
      h += '<div class="pt-gridwrap pt-qgridwrap"><div class="pt-grid pt-qgrid' + (ans ? ' answered' : '') + '">' + gridHtml('blank') + '</div></div>';
    } else {
      h += '<div class="pt-opts' + (q.options.length === 2 ? ' two' : '') + '" role="group" aria-label="Answers">' + q.options.map(function (o, i) {
        var cls = '';
        if (ans) { if (o.id === q.answer) cls = ' right'; else if (o.id === ans.pick) cls = ' wrong'; else cls = ' faded'; }
        return '<button type="button" class="pt-opt' + cls + '" data-ans="' + esc(o.id) + '"' + (ans ? ' aria-disabled="true"' : '') + '><kbd>' + (i + 1) + '</kbd><span class="pt-ol">' + esc(o.label) + '</span>' + (o.sub ? '<small>' + esc(o.sub) + '</small>' : '') + '</button>';
      }).join('') + '</div>';
    }
    if (ans) {
      var ae = el(+q.answer);
      h += '<div class="pt-feed ' + (ans.ok ? 'ok' : 'no') + '" role="status"><b>' + (ans.ok ? '✓ Right' : '✗ Not quite') + '</b>' +
        (!ans.ok && q.kind === 'tap' ? ' — it’s the highlighted cell' : '') +
        (!ans.ok && qz.mode === 'cat' ? ' — ' + esc(catLabel(q.answer)) : '') +
        '<p>' + esc(q.explain) + '</p>' +
        '<div class="pt-feedact">' + (ae && q.mode !== 'cat' ? '<button type="button" class="pt-link" data-open="' + ae.z + '">Open ' + esc(ae.n) + '’s card</button>' : (q.z ? '<button type="button" class="pt-link" data-open="' + q.z + '">Open card</button>' : '')) +
        '<span class="pt-sp"></span><button type="button" class="pt-btn primary" data-act="q-next">' + (r.i >= Model.ROUND ? 'See results' : 'Next') + ' <kbd>↵</kbd></button></div></div>';
    } else if (q.kind !== 'tap') {
      h += '<div class="pt-qhint">' + (coarse() ? 'Tap an answer' : 'Click an answer or press 1–' + q.options.length) + '</div>';
    }
    return h;
  }
  function paintQuestionGrid() {
    var g = P.quizEl.querySelector('.pt-qgrid');
    if (!g) return;
    scaleDensity(g, g.parentNode.clientWidth || 300);
    var qz = P.qz, q = qz.q, ans = qz.ans;
    if (!ans) return;
    var cells = cellsOf(g), a = cells[q.answer], e = el(+q.answer);
    if (a) { a.classList.add('right'); a.querySelector('.pt-s').textContent = e.s; }
    if (!ans.ok && cells[ans.pick]) { var w = cells[ans.pick]; w.classList.add('wrong'); w.querySelector('.pt-s').textContent = el(+ans.pick).s; }
    // A missed cell can sit off to the side when the board scrolls sideways (phones): bring it into view.
    var wrap = g.parentNode;
    if (a && !ans.ok && wrap.scrollWidth > wrap.clientWidth) wrap.scrollLeft = Math.max(0, a.offsetLeft + a.offsetWidth / 2 - wrap.clientWidth / 2);
  }
  function summaryHtml() {
    var qz = P.qz, r = qz.round, newBest = r.best > r.prevBest && r.best > 0;
    var h = qbar(Model.MODE[qz.mode].label, '');
    h += '<div class="pt-sum"><div class="pt-sumbig pt-num">' + r.score + '<small>/' + Model.ROUND + '</small></div>' +
      '<div class="pt-sumline">' + (r.score === Model.ROUND ? 'A perfect round!' : r.score >= 8 ? 'Great round.' : r.score >= 5 ? 'Good — keep going.' : 'Practice makes it stick.') + '</div>' +
      '<div class="pt-stats">' + statTile('Best streak', r.best, newBest ? 'new best!' : 'all-time ' + (prog.b[qz.mode] || 0)) + statTile('Mastered', Model.masteredCount(prog) + '<small>/118</small>') + '</div>';
    var missed = r.missed.filter(function (z, i) { return r.missed.indexOf(z) === i; });
    if (missed.length) {
      h += '<div class="pt-sec"><span class="pt-ml">Review</span><small>These will come back sooner</small></div><div class="pt-revs">' + missed.map(function (z) {
        var e = el(z);
        return '<button type="button" class="pt-rev pt-c-' + e.c + '" data-open="' + z + '"><b>' + e.s + '</b>' + esc(e.n) + '</button>';
      }).join('') + '</div>';
    }
    h += '<div class="pt-sumact"><button type="button" class="pt-btn" data-act="quiz-home">Quiz menu</button><button type="button" class="pt-btn primary" data-start="' + qz.mode + '">Play again</button></div></div>';
    return h;
  }
  function fillHtml() {
    var f = P.qz.fill, c = Model.CHAL[f.id];
    var right = '<span class="pt-ftime pt-num">' + fmtClock(f.secs - fillElapsed(f)) + '</span><span class="pt-ffound pt-num">' + f.found.length + '/' + f.total + '</span>';
    var h = qbar(c.label, right);
    h += '<div class="pt-fbar" aria-hidden="true"><i style="width:' + Math.max(0, (f.secs - fillElapsed(f)) / f.secs * 100).toFixed(1) + '%"></i></div>';
    h += '<div class="pt-fwrap"><div class="pt-fhint">' + esc(c.hint) + ' — type names or symbols, then Enter.</div>' +
      '<div class="pt-frow"><input type="text" class="pt-fin" placeholder="Name or symbol" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-label="Element name or symbol">' +
      '<button type="button" class="pt-btn primary" data-act="fill-add">Add</button></div><div class="pt-fmsg" role="status" aria-live="polite"></div>' +
      '<div class="pt-fslots"></div>' +
      '<div class="pt-gridwrap pt-fgridwrap"><div class="pt-grid pt-mini pt-fgrid">' + gridHtml('mini') + '</div></div>' +
      '<div class="pt-sumact"><button type="button" class="pt-btn" data-act="fill-giveup">Give up</button></div></div>';
    return h;
  }
  function renderFillParts() {
    var f = P.qz.fill;
    if (!f) return;
    var msg = P.quizEl.querySelector('.pt-fmsg');
    if (msg) { msg.textContent = f.msg || ''; msg.className = 'pt-fmsg' + (f.msg ? (f.ok ? ' ok' : ' no') : ''); }
    var cnt = P.quizEl.querySelector('.pt-ffound');
    if (cnt) cnt.textContent = f.found.length + '/' + f.total;
    var slots = P.quizEl.querySelector('.pt-fslots');
    if (slots) {
      var zs = Model.challengeZs(f.id, D.els), h = '';
      zs.forEach(function (z) {
        var got = f.found.indexOf(z) >= 0, e = el(z);
        h += got ? '<span class="pt-slot got pt-c-' + e.c + '"><b>' + e.s + '</b>' + esc(e.n) + '</span>' : '<span class="pt-slot">?</span>';
      });
      slots.innerHTML = h;
    }
    var g = P.quizEl.querySelector('.pt-fgrid');
    if (g) {
      scaleDensity(g, g.parentNode.clientWidth || 300);
      var cells = cellsOf(g);
      D.els.forEach(function (e) {
        var got = f.found.indexOf(e.z) >= 0;
        cells[e.z].className = 'pt-cell pt-mini-c' + (got ? ' pt-c-' + e.c + ' got' : ' pt-fill-off');
      });
    }
  }
  function fillSumHtml() {
    var f = P.qz.fill, c = Model.CHAL[f.id], zs = Model.challengeZs(f.id, D.els), b = prog.ch[f.id];
    var all = f.found.length === f.total;
    var h = qbar(c.label, '');
    h += '<div class="pt-sum"><div class="pt-sumbig pt-num">' + f.found.length + '<small>/' + f.total + '</small></div>' +
      '<div class="pt-sumline">' + (all ? 'All found in ' + fmtClock(fillElapsed(f)) + '!' : f.gaveUp ? 'Stopped at ' + fmtClock(fillElapsed(f)) + '.' : 'Time’s up.') + (f.best ? ' New best.' : '') + '</div>' +
      (b ? '<div class="pt-qhint">Best: ' + b[0] + '/' + f.total + (b[0] === f.total ? ' in ' + fmtClock(b[1]) : '') + '</div>' : '');
    var missed = zs.filter(function (z) { return f.found.indexOf(z) < 0; });
    if (missed.length) {
      h += '<div class="pt-sec"><span class="pt-ml">Missed</span></div><div class="pt-revs">' + missed.map(function (z) {
        var e = el(z);
        return '<button type="button" class="pt-rev pt-c-' + e.c + '" data-open="' + z + '"><b>' + e.s + '</b>' + esc(e.n) + '</button>';
      }).join('') + '</div>';
    }
    h += '<div class="pt-sumact"><button type="button" class="pt-btn" data-act="quiz-home">Quiz menu</button><button type="button" class="pt-btn primary" data-fill="' + f.id + '">Try again</button></div></div>';
    return h;
  }
  function renderQuiz() {
    if (!P || P.tab !== 'quiz') return;
    var qz = P.qz, h;
    if (qz.screen === 'q' && qz.q) h = questionHtml();
    else if (qz.screen === 'sum') h = summaryHtml();
    else if (qz.screen === 'fill' && qz.fill) h = fillHtml();
    else if (qz.screen === 'fillsum' && qz.fill) h = fillSumHtml();
    else { qz.screen = 'home'; h = quizHome(); }
    setHtml(P.quizEl, h);
    if (qz.screen === 'home') masteryPaint();
    else if (qz.screen === 'q') paintQuestionGrid();
    else if (qz.screen === 'fill') renderFillParts();
  }
  function quizHomeNav() {
    var qz = P.qz;
    clearTimeout(P.autoT);
    if (qz.screen === 'fill' && qz.fill && !qz.fill.done) { pauseFill(); qz.fill = null; clearInterval(P.fillT); }
    qz.screen = 'home'; qz.q = null; qz.ans = null;
    renderQuiz();
  }

  // =========================================================================
  // Shell, tabs, events
  // =========================================================================
  function shellHtml() {
    return '<div class="pt-root" tabindex="-1">' +
      '<div class="pt-top"><div class="pt-tabs" role="tablist">' +
      '<button type="button" role="tab" class="pt-tab" data-tab="table">Table</button>' +
      '<button type="button" role="tab" class="pt-tab" data-tab="quiz">Quiz</button></div>' +
      '<div class="pt-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>' +
      '<input type="search" class="pt-sin" placeholder="Search elements" title="Search by name, symbol or atomic number (press /)" autocomplete="off" autocapitalize="off" spellcheck="false" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="pt-sres" aria-label="Search elements">' +
      '<div class="pt-sres" id="pt-sres" role="listbox" hidden></div></div></div>' +
      '<div class="pt-view pt-vtable">' +
      '<div class="pt-mbar"></div><div class="pt-tbar" hidden></div>' +
      '<div class="pt-scroll"><div class="pt-grid pt-main">' + gridHtml('main') + '</div></div>' +
      '<div class="pt-legend"></div><div class="pt-tray" hidden></div>' +
      '<div class="pt-foot">Data: IUPAC/CIAAW, NIST, PubChem, LANL, Jefferson Lab · empirical radii · values at 1 atm</div></div>' +
      '<div class="pt-view pt-vquiz" hidden></div>' +
      '<div class="pt-scrim" hidden></div><div class="pt-sheet" hidden tabindex="-1" role="dialog" aria-modal="false"></div></div>';
  }
  function renderTab() {
    var t = P.tab;
    [].forEach.call(P.el.querySelectorAll('.pt-tab'), function (b) {
      var on = b.getAttribute('data-tab') === t;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    P.tableEl.hidden = t !== 'table';
    P.quizEl.hidden = t !== 'quiz';
    P.root.setAttribute('data-tab', t);
    if (P.sheet) closeSheet();
    closeSearchList();
    if (t === 'quiz') renderQuiz();
    else measure();
  }
  function setTab(t) {
    if (t === P.tab) return;
    if (P.tab === 'quiz') { clearTimeout(P.autoT); pauseFill(); }
    P.tab = t; prefs.tab = t; savePrefs();
    renderTab();
    if (t === 'quiz' && P.qz.screen === 'fill') resumeFill();
  }
  function setMode(m) {
    if (prefs.mode === m) return;
    prefs.mode = m; savePrefs();
    P.filter = null;
    renderModeBar(); applyColors(); renderLegend(); renderFocus();
    if (P.sheet === 'detail') openSheet('detail', P.detailZ);
  }
  function toggleFilter(spec) {
    var parts = spec.split(':'), kind = parts[0], id = parts[1];
    if (!P.filter || P.filter.kind !== kind) P.filter = { kind: kind, set: {} };
    if (P.filter.set[id]) delete P.filter.set[id]; else P.filter.set[id] = true;
    if (!Object.keys(P.filter.set).length) P.filter = null;
    renderLegend(); applyDim();
  }
  function clearFilters() { P.filter = null; P.hl = null; renderLegend(); applyDim(); }

  function onClick(e) {
    if (!P) return;
    var t = e.target, b;
    if (!t.closest) return;
    // Tapping outside the search box folds its list away; the matches stay highlighted.
    if (!t.closest('.pt-search')) closeSearchList();
    // Tapping the backdrop around a sheet closes it.
    if (t.classList.contains('pt-scrim')) { closeSheet(); return; }
    if ((b = t.closest('[data-tab]')) && b.classList.contains('pt-tab')) { setTab(b.getAttribute('data-tab')); return; }
    if ((b = t.closest('[data-open]'))) {
      if (P.tab === 'quiz' && P.qz.screen === 'q' && !P.qz.ans) return;
      if (b.classList.contains('pt-sr')) { P.searchOpen = false; renderSearchRes(); P.searchIn.blur(); }
      openDetail(+b.getAttribute('data-open'));
      return;
    }
    if ((b = t.closest('[data-uncompare]'))) { toggleCompare(+b.getAttribute('data-uncompare')); if (P.sheet === 'compare') { if (P.compare.length) openSheet('compare'); else closeSheet(); } else if (P.sheet === 'detail') openSheet('detail', P.detailZ); return; }
    if ((b = t.closest('[data-color-by]'))) { setMode(b.getAttribute('data-color-by')); return; }
    if ((b = t.closest('[data-unit]'))) { prefs.tu = b.getAttribute('data-unit'); savePrefs(); renderTempBar(); renderLegend(); renderFocus(); if (prefs.mode === 'heat' && Model.PROP[prefs.heat].temp) { P.ckey = {}; applyColors(); } if (P.sheet) openSheet(P.sheet, P.detailZ); return; }
    if ((b = t.closest('[data-preset]'))) { setT(+b.getAttribute('data-preset')); return; }
    if ((b = t.closest('[data-filter]'))) { toggleFilter(b.getAttribute('data-filter')); return; }
    if ((b = t.closest('[data-hl]'))) {
      var v = b.getAttribute('data-hl'), kind = v[0], n = +v.slice(1);
      if (P.tab !== 'table' || b.closest('.pt-qgrid')) return;
      P.hl = P.hl && P.hl.kind === kind && P.hl.n === n ? null : { kind: kind, n: n };
      renderLegend(); applyDim();
      return;
    }
    if ((b = t.closest('[data-pool]'))) { prefs.pool = b.getAttribute('data-pool'); savePrefs(); renderQuiz(); return; }
    if ((b = t.closest('[data-start]'))) { startRound(b.getAttribute('data-start')); return; }
    if ((b = t.closest('[data-fill]'))) { startFill(b.getAttribute('data-fill')); return; }
    if ((b = t.closest('[data-ans]'))) { answer(b.getAttribute('data-ans')); return; }
    // Tapping the table's empty space drops a group / period highlight.
    if (P.hl && t.closest('.pt-scroll') && !t.closest('button')) { P.hl = null; renderLegend(); applyDim(); return; }
    if ((b = t.closest('.pt-cell[data-z]'))) {
      var z = +b.getAttribute('data-z');
      if (b.closest('.pt-qgrid')) { answer(String(z)); return; }
      if (b.closest('.pt-main')) { openDetail(z); return; }
      return;
    }
    if ((b = t.closest('[data-act]'))) {
      var act = b.getAttribute('data-act');
      if (b.disabled) return;
      if (act === 'zoom') { prefs.zoom = !prefs.zoom; savePrefs(); P.grid.classList.toggle('pt-zoom', prefs.zoom); P.density = -1; renderModeBar(); measure(); return; }
      if (act === 'close-sheet') { closeSheet(); return; }
      if (act === 'prev' && P.detailZ > 1) { openDetail(P.detailZ - 1); return; }
      if (act === 'next' && P.detailZ < 118) { openDetail(P.detailZ + 1); return; }
      if (act === 'toggle-compare') { if (toggleCompare(P.detailZ)) openSheet('detail', P.detailZ); return; }
      if (act === 'compare') { openSheet('compare'); return; }
      if (act === 'clear-compare') { P.compare = []; renderTray(); if (P.sheet === 'compare') closeSheet(); else if (P.sheet === 'detail') openSheet('detail', P.detailZ); return; }
      if (act === 'clear-filter') { clearFilters(); return; }
      if (act === 'insert-md') { insertBlock(Model.markdown(el(P.detailZ), prefs.tu), el(P.detailZ).n + '’s facts'); return; }
      if (act === 'insert-card') { insertBlock(Model.asciiCard(el(P.detailZ), prefs.tu), el(P.detailZ).n + '’s card'); return; }
      if (act === 'insert-cmp') { insertBlock(Model.compareMarkdown(P.compare.map(el), prefs.tu), 'the comparison'); return; }
      if (act === 'quiz-home') { quizHomeNav(); return; }
      if (act === 'q-next') { clearTimeout(P.autoT); nextQuestion(); return; }
      if (act === 'fill-add') { var inp = P.quizEl.querySelector('.pt-fin'); if (inp) { fillSubmit(inp.value); inp.value = ''; try { inp.focus(); } catch (x) {} } return; }
      if (act === 'fill-giveup') { endFill(true); return; }
    }
  }
  function onInput(e) {
    var t = e.target;
    if (t === P.searchIn) { P.searchOpen = true; runSearch(t.value); return; }
    if (t.classList.contains('pt-trange')) {
      // Dragging fires faster than frames: repaint at most once per frame.
      P.tPending = Model.sliderToK(+t.value);
      if (!P.tRaf) P.tRaf = requestAnimationFrame(function () { if (!P) return; P.tRaf = 0; setT(P.tPending, 'range'); });
      return;
    }
  }
  function onChange(e) {
    var t = e.target;
    if (t.matches && t.matches('select[data-act="heat"]')) {
      prefs.heat = t.value; savePrefs();
      applyColors(); renderLegend(); renderFocus();
      if (P.sheet === 'detail') openSheet('detail', P.detailZ);
      return;
    }
    if (t.classList.contains('pt-tnum')) applyTempInput(t);
  }
  function applyTempInput(t) {
    var v = parseFloat(String(t.value).replace(',', '.').replace(/[^\d.+-]/g, ''));
    if (!isFinite(v)) { t.value = String(Math.round(Model.fromK(prefs.T, prefs.tu) * 100) / 100); return; }
    var k = Model.toK(v, prefs.tu);
    if (k < 0) { toast('Nothing is colder than absolute zero'); k = 0; }
    if (k > Model.T_MAX) k = Model.T_MAX;
    setT(k);
  }
  function onPointerOver(e) {
    if (!P || e.pointerType === 'touch') return;
    var c = e.target.closest && e.target.closest('.pt-main .pt-cell[data-z]');
    if (c) { var z = +c.getAttribute('data-z'); if (z !== P.focusZ) renderFocus(z); }
  }
  function onPointerLeaveGrid() {
    if (!P || P.sheet) return;
    var a = P.el.ownerDocument.activeElement, kb = a && a.closest && a.closest('.pt-main .pt-cell[data-z]');
    renderFocus(kb ? +kb.getAttribute('data-z') : null);
  }
  function onFocusIn(e) {
    if (e.target === P.searchIn && !P.searchOpen) { P.searchOpen = true; renderSearchRes(); return; }
    var c = e.target.closest && e.target.closest('.pt-main .pt-cell[data-z]');
    if (c) { var z = +c.getAttribute('data-z'); setActiveCell(z); renderFocus(z); }
  }
  function onKey(e) {
    if (!P || isMin()) return; // parked in the dock: keys belong to the editor
    var t = e.target, tag = t.tagName, k = e.key;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      e.stopPropagation(); // typing here must not reach the editor's shortcuts
      if (t === P.searchIn) {
        var n = Math.min(6, P.searchRes.length);
        if (k === 'ArrowDown' && n) { e.preventDefault(); P.searchSel = (P.searchSel + 1) % n; renderSearchRes(); return; }
        if (k === 'ArrowUp' && n) { e.preventDefault(); P.searchSel = (P.searchSel + n - 1) % n; renderSearchRes(); return; }
        if (k === 'Enter') { e.preventDefault(); if (n) { var z = P.searchRes[P.searchSel].e.z; P.searchOpen = false; renderSearchRes(); t.blur(); openDetail(z); } return; }
        if (k === 'Escape') { e.preventDefault(); if (t.value) clearSearch(); else { t.blur(); focusRoot(); } return; }
        return;
      }
      if (t.classList.contains('pt-fin')) {
        if (k === 'Enter' && !e.isComposing) { e.preventDefault(); fillSubmit(t.value); t.value = ''; return; }
        if (k === 'Escape') { e.preventDefault(); if (t.value) t.value = ''; else { t.blur(); focusRoot(); } return; }
        return;
      }
      if (t.classList.contains('pt-tnum')) {
        if (k === 'Enter') { e.preventDefault(); applyTempInput(t); t.select(); return; }
        if (k === 'Escape') { e.preventDefault(); t.value = String(Math.round(Model.fromK(prefs.T, prefs.tu) * 100) / 100); t.blur(); focusRoot(); return; }
        return;
      }
      if (k === 'Escape') { e.preventDefault(); t.blur(); focusRoot(); }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Quiz keys
    if (P.tab === 'quiz' && !P.sheet) {
      var qz = P.qz;
      if (qz.screen === 'q' && qz.q) {
        if (!qz.ans && qz.q.kind === 'mc' && /^[1-4]$/.test(k) && +k <= qz.q.options.length) { e.preventDefault(); answer(qz.q.options[+k - 1].id); return; }
        if (qz.ans && (k === 'Enter' || k === ' ') && !(t.closest && t.closest('[data-open]'))) { e.preventDefault(); clearTimeout(P.autoT); nextQuestion(); return; }
      }
    }
    // Arrow keys move through the table.
    var cell = t.closest && t.closest('.pt-main .pt-cell[data-z]');
    if (cell && !P.sheet) {
      var mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      if (mv) { e.preventDefault(); var nz = neighbor(+cell.getAttribute('data-z'), mv[0], mv[1]); if (nz) focusCell(nz); return; }
      if (k === 'Home') { e.preventDefault(); focusCell(1); return; }
      if (k === 'End') { e.preventDefault(); focusCell(118); return; }
    }
    if (P.sheet === 'detail' && (k === 'ArrowLeft' || k === 'ArrowRight') && !(t.closest && t.closest('.pt-sact'))) {
      e.preventDefault();
      var z2 = P.detailZ + (k === 'ArrowLeft' ? -1 : 1);
      if (z2 >= 1 && z2 <= 118) openDetail(z2);
      return;
    }
    if (k === '/' && P.tab === 'table' && !P.sheet) { e.preventDefault(); P.searchIn.focus(); P.searchIn.select(); return; }
    if (k === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (P.sheet) { closeSheet(); return; }
      if (P.tab === 'quiz' && P.qz.screen !== 'home') { quizHomeNav(); return; }
      if (P.tab === 'table' && P.searchQ) { clearSearch(); return; }
      if (P.tab === 'table' && (P.filter || P.hl)) { clearFilters(); return; }
      close();
    }
  }

  // ---- lifecycle -------------------------------------------------------------------------------
  function onVis() {
    if (!P) return;
    if (document.hidden) { pauseFill(); flush(); }
    else if (!isMin()) resumeFill();
  }
  function onMinimize() { pauseFill(); flush(); clearTimeout(P && P.autoT); }
  function onRestore() { resumeFill(); measure(); }
  function onMoved() {
    if (!P) return;
    var w = P.el.ownerDocument.defaultView || window;
    if (w !== P.win) {
      try { P.win.removeEventListener('resize', P.onResize); } catch (x) {}
      P.win = w;
      w.addEventListener('resize', P.onResize);
    }
    P.density = -1;
    P.onResize();
  }
  function cleanup() {
    if (!P) return;
    clearTimeout(P.autoT); clearInterval(P.fillT);
    if (P.tRaf) cancelAnimationFrame(P.tRaf);
    if (P.ro) try { P.ro.disconnect(); } catch (x) {}
    if (P.win) try { P.win.removeEventListener('resize', P.onResize); } catch (x) {}
    document.removeEventListener('visibilitychange', onVis);
    flush();
    P = null;
  }
  function close() {
    var p = document.getElementById(PANEL_ID);
    if (!p) { cleanup(); return; }
    var x = p.querySelector('.cade-panel-x');   // as its × would: a popped-out window closes too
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
    var panel = Cade.mkPanel(PANEL_ID, TITLE, '<div class="pt-loading">Loading the elements…</div>');
    panel._onClose = cleanup;
    P = { el: panel, loading: true };
    loadData().then(function () {
      if (!P || P.el !== panel || !panel.isConnected) return;
      loadProgress();
      build(panel);
    }, function () {
      if (!P || P.el !== panel) return;
      var b = panel.querySelector('.cade-panel-body');
      if (b) b.innerHTML = '<div class="pt-loading">Couldn’t load the element data. Check your connection and open the table again.</div>';
    });
  }
  function build(panel) {
    var body = panel.querySelector('.cade-panel-body');
    body.innerHTML = shellHtml();
    var root = body.querySelector('.pt-root');
    P = {
      el: panel, root: root, tab: prefs.tab,
      tableEl: root.querySelector('.pt-vtable'), quizEl: root.querySelector('.pt-vquiz'), sheetEl: root.querySelector('.pt-sheet'), scrim: root.querySelector('.pt-scrim'),
      modeBar: root.querySelector('.pt-mbar'), tempBar: root.querySelector('.pt-tbar'), scroll: root.querySelector('.pt-scroll'),
      grid: root.querySelector('.pt-main'), legend: root.querySelector('.pt-legend'), tray: root.querySelector('.pt-tray'),
      searchIn: root.querySelector('.pt-sin'), searchBox: root.querySelector('.pt-sres'),
      cells: null, ckey: {}, focusEl: root.querySelector('.pt-focus'), focusZ: null, activeZ: 1, density: -1,
      filter: null, hl: null, searchQ: '', searchRes: [], searchSel: 0, searchOpen: false, sheet: null, detailZ: null, compare: [], sheetFocus: null,
      qz: newQz(), autoT: 0, fillT: 0, ro: null
    };
    P.cells = cellsOf(P.grid);
    P.cells[1].tabIndex = 0;
    P.grid.classList.toggle('pt-zoom', prefs.zoom);
    renderModeBar(); applyColors(); renderLegend(); renderFocus(null); renderTray();
    panel.addEventListener('click', onClick);
    panel.addEventListener('input', onInput);
    panel.addEventListener('change', onChange);
    panel.addEventListener('keydown', onKey);
    panel.addEventListener('pointerover', onPointerOver);
    panel.addEventListener('focusin', onFocusIn);
    P.grid.addEventListener('pointerleave', onPointerLeaveGrid);
    panel.addEventListener('cade-panel-minimize', onMinimize);
    panel.addEventListener('cade-panel-restore', onRestore);
    document.addEventListener('visibilitychange', onVis);
    P.onResize = function () { if (!P) return; measure(); if (P.tab === 'quiz') { var g = P.quizEl.querySelector('.pt-grid'); if (g) scaleDensity(g, g.parentNode.clientWidth || 300); } };
    P.win = window;
    window.addEventListener('resize', P.onResize);
    // Popped out into its own window: follow that window's resizes.
    panel.addEventListener('cade-panel-popout', onMoved);
    panel.addEventListener('cade-panel-popin', onMoved);
    if (window.ResizeObserver) {
      P.ro = new ResizeObserver(function () { if (P) P.onResize(); });
      P.ro.observe(P.scroll);
      P.ro.observe(P.quizEl);
    }
    renderTab();
    measure();
    focusRoot();
  }

  Cade.registerWidget({
    name: 'Periodic Table',
    description: 'All 118 elements — facts, trend heatmaps, phase by temperature, compare, insert as a table & quizzes',
    icon: '⚛️',
    tags: 'game,learn,learning,quiz,periodic table,elements,element,chemistry,science,atom,atomic,atomic number,atomic weight,heatmap,electronegativity,ionization energy,atomic radius,density,melting point,boiling point,phase,electron configuration,flash cards,study,school,fun',
    open: open,
    close: close
  });
})();
