/* Lift Log — log a workout set by set between two sets: prefilled from last time, one tap logs a set and starts the rest.
 * Kept small for years: a workout is one row { id, u, o (start), e (end), n, k (kg), x: 'ex:185x8*2,185x7|ex2:…', m (note) },
 * routines and own exercises are rows too, merged one by one (K.mergeRows). The workout at hand is on this device, saved on every change.
 * Sets, records (heaviest, best Epley 1RM, most reps), volume, weeks, plates, CSV and text need no page: node txt/widgets/liftlog/liftlog.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // Exercises: id|name|muscle|equipment (b barbell, d dumbbell, m machine, c cable, w body weight, t timed)
  // =========================================================================
  const LIB = ('bp|Bench press|chest|b;ibp|Incline bench press|chest|b;dcbp|Decline bench press|chest|b;dbbp|Dumbbell bench press|chest|d;idbp|Incline dumbbell press|chest|d;' +
    'dfly|Dumbbell fly|chest|d;cfly|Cable fly|chest|c;pec|Pec deck|chest|m;cpm|Chest press machine|chest|m;pu|Push-up|chest|w;cdip|Chest dip|chest|w;' +
    'dl|Deadlift|back|b;row|Barbell row|back|b;pdr|Pendlay row|back|b;dbrow|Dumbbell row|back|d;tbar|T-bar row|back|b;crow|Seated cable row|back|c;lpd|Lat pulldown|back|c;' +
    'pull|Pull-up|back|w;chin|Chin-up|back|w;apull|Assisted pull-up|back|m;mrow|Machine row|back|m;sapd|Straight-arm pulldown|back|c;rack|Rack pull|back|b;' +
    'shrug|Barbell shrug|back|b;dbsh|Dumbbell shrug|back|d;bext|Back extension|back|w;irow|Inverted row|back|w;' +
    'ohp|Overhead press|shoulders|b;dbsp|Dumbbell shoulder press|shoulders|d;arn|Arnold press|shoulders|d;lat|Lateral raise|shoulders|d;clat|Cable lateral raise|shoulders|c;' +
    'frr|Front raise|shoulders|d;rfly|Reverse fly|shoulders|d;rpec|Reverse pec deck|shoulders|m;face|Face pull|shoulders|c;urow|Upright row|shoulders|b;spm|Shoulder press machine|shoulders|m;' +
    'pp|Push press|shoulders|b;lmp|Landmine press|shoulders|b;' +
    'bbc|Barbell curl|biceps|b;ezc|EZ-bar curl|biceps|b;dbc|Dumbbell curl|biceps|d;ham|Hammer curl|biceps|d;prc|Preacher curl|biceps|b;ccur|Cable curl|biceps|c;' +
    'incc|Incline dumbbell curl|biceps|d;conc|Concentration curl|biceps|d;mcur|Machine curl|biceps|m;' +
    'tpd|Triceps pushdown|triceps|c;rpd|Rope pushdown|triceps|c;sk|Skull crusher|triceps|b;ohe|Overhead triceps extension|triceps|d;cohe|Cable overhead extension|triceps|c;' +
    'kick|Triceps kickback|triceps|d;cgbp|Close-grip bench press|triceps|b;dip|Dip|triceps|w;bdip|Bench dip|triceps|w;adip|Assisted dip|triceps|m;' +
    'wcur|Wrist curl|forearms|b;rwc|Reverse wrist curl|forearms|b;rcur|Reverse curl|forearms|b;' +
    'sq|Squat|quads|b;fsq|Front squat|quads|b;lp|Leg press|quads|m;hack|Hack squat|quads|m;le|Leg extension|quads|m;gsq|Goblet squat|quads|d;lun|Lunge|quads|d;' +
    'wlun|Walking lunge|quads|d;bss|Bulgarian split squat|quads|d;step|Step-up|quads|d;smsq|Smith machine squat|quads|m;asq|Air squat|quads|w;pis|Pistol squat|quads|w;' +
    'rdl|Romanian deadlift|hamstrings|b;drdl|Dumbbell Romanian deadlift|hamstrings|d;llc|Lying leg curl|hamstrings|m;slc|Seated leg curl|hamstrings|m;ghr|Glute-ham raise|hamstrings|w;' +
    'gm|Good morning|hamstrings|b;sldl|Stiff-leg deadlift|hamstrings|b;nord|Nordic curl|hamstrings|w;' +
    'ht|Hip thrust|glutes|b;gb|Glute bridge|glutes|w;cpt|Cable pull-through|glutes|c;ckb|Cable kickback|glutes|c;abd|Hip abduction|glutes|m;add|Hip adduction|glutes|m;sumo|Sumo deadlift|glutes|b;' +
    'scr|Standing calf raise|calves|m;secr|Seated calf raise|calves|m;lpcr|Leg press calf raise|calves|m;dbcr|Dumbbell calf raise|calves|d;' +
    'plank|Plank|core|t;splk|Side plank|core|t;cr|Crunch|core|w;hlr|Hanging leg raise|core|w;abw|Ab wheel rollout|core|w;ccr|Cable crunch|core|c;rtw|Russian twist|core|w;' +
    'situ|Sit-up|core|w;llr|Lying leg raise|core|w;dbug|Dead bug|core|w;hol|Hollow hold|core|t;pal|Pallof press|core|c;chop|Cable woodchop|core|c;mcl|Mountain climber|core|t;' +
    'pcl|Power clean|full body|b;cj|Clean and jerk|full body|b;sn|Snatch|full body|b;thr|Thruster|full body|b;kbs|Kettlebell swing|full body|d;bur|Burpee|full body|w;' +
    'tgu|Turkish get-up|full body|d;far|Farmer’s carry|full body|d;' +
    'run|Running|cardio|t;walk|Walking|cardio|t;bike|Cycling|cardio|t;rowm|Rowing machine|cardio|t;ell|Elliptical|cardio|t;jr|Jump rope|cardio|t;stair|Stair climber|cardio|t;swim|Swimming|cardio|t')
    .split(';').map(s => { const a = s.split('|'); return { id: a[0], n: a[1], g: a[2], q: a[3] }; });
  const MUSCLES = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'calves', 'core', 'full body', 'cardio'];
  const EQUIP = { b: 'Barbell', d: 'Dumbbell', m: 'Machine', c: 'Cable', w: 'Body weight', t: 'Timed' };
  const KG = 0.45359237;

  // =========================================================================
  // Sets: { w: weight, r: reps (seconds when timed), wu: warm-up } ↔ '185x8*2,w135x5'
  // =========================================================================
  const num = v => { const x = +v; return isFinite(x) && x >= 0 ? Math.round(x * 100) / 100 : 0; };
  function packSets(sets) {
    const out = [];
    sets.forEach(s => {
      const t = (s.wu ? 'w' : '') + num(s.w) + 'x' + Math.round(num(s.r)), last = out[out.length - 1];
      if (last && last[0] === t) last[1]++; else out.push([t, 1]);
    });
    return out.map(x => x[0] + (x[1] > 1 ? '*' + x[1] : '')).join(',');
  }
  function parseSets(str) {
    const out = [];
    String(str || '').split(',').forEach(tok => {
      const m = /^(w?)(\d+(?:\.\d+)?)x(\d+)(?:\*(\d+))?$/.exec(tok.trim()); if (!m) return;
      for (let i = 0, n = Math.min(50, +(m[4] || 1)); i < n; i++) out.push(Object.assign({ w: +m[2], r: +m[3] }, m[1] ? { wu: 1 } : {}));
    });
    return out;
  }
  // x: 'bp:185x8*2|sq:225x5*5' ↔ [[id, sets]]
  const packX = list => list.filter(e => e[1].length).map(e => e[0] + ':' + packSets(e[1])).join('|');
  const parseX = str => String(str || '').split('|').map(p => { const i = p.indexOf(':'); return i > 0 ? [p.slice(0, i), parseSets(p.slice(i + 1))] : null; }).filter(e => e && e[1].length);

  // Weights: kept as entered, shown in the unit chosen
  const toKg = (w, k) => (k ? w : w * KG);
  const conv = (w, fromKg, toKgUnit) => (!!fromKg === !!toKgUnit ? w : toKgUnit ? w * KG : w / KG);
  // a weight carried over to the other unit, to 0.01, and back on the quarter it came from (185 lb → 83.91 kg → 185, not 184.99)
  const convW = (w, fromKg, toKgUnit) => { const v = Math.round(conv(w, fromKg, toKgUnit) * 100) / 100, q = Math.round(v * 4) / 4; return Math.abs(v - q) < 0.015 ? q : v; };
  const fmtW = w => { const r = Math.round(w * 10) / 10; return String(Math.abs(r - Math.round(r)) < 0.05 ? Math.round(r) : r.toFixed(1)); };
  const fmtT = s => (s >= 60 ? Math.floor(s / 60) + ':' + K.pad(s % 60) : s + ' s');
  const e1rm = (w, r) => (r <= 0 ? 0 : r === 1 ? w : w * (1 + r / 30));
  const unitFor = lang => (/-(US|LR|MM)\b/i.test(lang || '') || /^en$/i.test(lang || '') ? 'lb' : 'kg');
  // a set as words: 185 × 8, BW × 12, BW+25 × 8, 1:00, 20 lb · 1:00
  function setText(s, q, unit, fromKg) {
    const w = fmtW(conv(s.w, fromKg, unit === 'kg'));
    if (q === 't') return (s.w ? w + ' ' + unit + ' · ' : '') + fmtT(s.r);
    if (q === 'w') return (s.w ? 'BW+' + w : 'BW') + ' × ' + s.r;
    return w + ' × ' + s.r;
  }

  // =========================================================================
  // History: what was done, records, last time
  // =========================================================================
  // every set of one exercise, oldest first: { t: workout start, w (kg), r, raw, k, wid }
  function setsOf(workouts, id) {
    const out = [];
    workouts.slice().sort((a, b) => a.o - b.o).forEach(wk => parseX(wk.x).forEach(e => { if (e[0] === id) e[1].forEach(s => { if (!s.wu) out.push({ t: wk.o, w: toKg(s.w, wk.k), r: s.r, s, k: wk.k, wid: wk.id }); }); }));
    return out;
  }
  // { heavy, e1rm, reps: [[kg, most reps]] } from sets (kg)
  function records(sets) {
    const R = { heavy: 0, e1rm: 0, reps: [], most: 0 };
    sets.forEach(s => {
      if (s.r <= 0) return;
      R.heavy = Math.max(R.heavy, s.w); R.e1rm = Math.max(R.e1rm, e1rm(s.w, s.r)); R.most = Math.max(R.most, s.r);
      const at = R.reps.find(x => Math.abs(x[0] - s.w) < 0.05); if (at) at[1] = Math.max(at[1], s.r); else R.reps.push([s.w, s.r]);
    });
    R.reps.sort((a, b) => a[0] - b[0]);
    return R;
  }
  // what a new set (kg) beats: 'heavy' | 'e1rm' | 'reps' (more reps than ever at this weight or more); nothing the first time
  function beats(R, w, r, q) {
    if (r <= 0 || !(R.heavy || R.most)) return [];
    const out = [];
    if (q === 'w' || q === 't') { if (!w && r > R.most) out.push('reps'); else if (w > R.heavy + 1e-6 && R.heavy) out.push('heavy'); return out; }
    if (w > R.heavy + 1e-6) out.push('heavy');
    if (e1rm(w, r) > R.e1rm + 1e-6) out.push('e1rm');
    if (!out.includes('heavy')) { const best = Math.max(0, ...R.reps.filter(x => x[0] >= w - 0.05).map(x => x[1])); if (best && r > best) out.push('reps'); }
    return out;
  }
  const RECNAME = { heavy: 'Heaviest', e1rm: 'Best 1RM', reps: 'Most reps' };
  // the sets of last time (working and warm-up), in its own unit
  function lastOf(workouts, id, not) {
    let best = null;
    workouts.forEach(wk => { if (wk.id === not) return; if (!best || wk.o > best.o) { const e = parseX(wk.x).find(x => x[0] === id); if (e) best = { o: wk.o, k: wk.k, sets: e[1] }; } });
    return best;
  }
  // the best (heaviest, then most reps) working set of a list
  const topSet = sets => sets.filter(s => !s.wu).reduce((a, s) => (!a || s.w > a.w || (s.w === a.w && s.r > a.r) ? s : a), null);

  // One workout as numbers: time, sets, volume (in the unit asked), the records it set
  function summary(wk, all, unit, lib) {
    const ex = parseX(wk.x), before = all.filter(w => w.o < wk.o && w.id !== wk.id);
    let sets = 0, vol = 0; const recs = [];
    ex.forEach(([id, ss]) => {
      const q = (lib[id] || {}).q, R = records(setsOf(before, id));
      ss.forEach(s => {
        if (s.wu) return; sets++;
        if (q !== 't') vol += conv(s.w, wk.k, unit === 'kg') * s.r;
        const kg = toKg(s.w, wk.k), b = beats(R, kg, s.r, q);
        if (b.length) recs.push({ id, s, b });
        R.heavy = Math.max(R.heavy, kg); R.e1rm = Math.max(R.e1rm, e1rm(kg, s.r)); R.most = Math.max(R.most, s.r);
        const at = R.reps.find(x => Math.abs(x[0] - kg) < 0.05); if (at) at[1] = Math.max(at[1], s.r); else R.reps.push([kg, s.r]);
      });
    });
    return { ms: Math.max(0, (wk.e || wk.o) - wk.o), sets, vol: Math.round(vol), recs, ex: ex.length };
  }
  // sets per muscle in the week (Monday to Sunday) that holds `day`
  function weekOf(workouts, now, lib) {
    const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    const from = d.getTime(), per = {}; let n = 0, sets = 0;
    d.setDate(d.getDate() + 7); const to = d.getTime();                 // (not 7 × 24 h: a week with a clock change has 167 or 169)
    workouts.forEach(wk => { if (wk.o < from || wk.o >= to) return; n++; parseX(wk.x).forEach(([id, ss]) => { const g = (lib[id] || {}).g || 'other'; const c = ss.filter(s => !s.wu).length; per[g] = (per[g] || 0) + c; sets += c; }); });
    return { n, sets, per: MUSCLES.concat('other').filter(g => per[g]).map(g => [g, per[g]]), from };
  }
  // points for a chart of one exercise: per workout, the best e1RM (or top weight, reps, seconds) and the volume
  function series(workouts, id, unit, q) {
    const by = new Map();
    setsOf(workouts, id).forEach(s => {
      const p = by.get(s.wid) || { t: s.t, e: 0, v: 0, top: 0, r: 0 }, w = unit === 'kg' ? s.w : s.w / KG;
      p.e = Math.max(p.e, q === 'w' || q === 't' ? s.r : e1rm(w, s.r)); p.v += q === 't' ? s.r : w * s.r; p.top = Math.max(p.top, w); p.r = Math.max(p.r, s.r);
      by.set(s.wid, p);
    });
    return [...by.values()].sort((a, b) => a.t - b.t);
  }

  // =========================================================================
  // Helpers for the gym floor
  // =========================================================================
  // plates on each side of the bar for a total weight → { per: [plate…], left: what could not be made }
  const PLATES = { lb: [45, 35, 25, 10, 5, 2.5], kg: [25, 20, 15, 10, 5, 2.5, 1.25] }, BAR = { lb: 45, kg: 20 };
  function plates(total, unit, bar) {
    bar = bar == null ? BAR[unit] : bar;
    let side = (total - bar) / 2; const per = [];
    if (side <= 0) return { per, left: 0, bar };
    PLATES[unit].forEach(p => { while (side >= p - 1e-6) { per.push(p); side -= p; } });
    return { per, left: Math.round(side * 2 * 100) / 100, bar };
  }
  // warm-up sets before a working weight: bar × 10, ~50 % × 5, ~70 % × 3, ~85 % × 2 (heavy), rounded to the step
  function warmups(work, unit, q) {
    const step = unit === 'kg' ? 2.5 : 5, bar = q === 'b' ? BAR[unit] : 0, r = w => Math.max(bar, Math.round(w / step) * step);
    if (!(work > 0)) return [];
    const list = [];
    if (q === 'b' && work >= bar * 2) list.push([bar, 10]);
    [[0.5, 5], [0.7, 3]].concat(work >= (unit === 'kg' ? 100 : 225) ? [[0.85, 2]] : []).forEach(([f, n]) => { const w = r(work * f); if (w < work && (!list.length || w > list[list.length - 1][0])) list.push([w, n]); });
    return list.map(([w, n]) => ({ w, r: n, wu: 1 }));
  }
  // search: every word somewhere in the name, muscle or equipment; recent first, then names that start with it, then the common ones
  function search(lib, q, recent) {
    const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean), rank = id => { const i = recent.indexOf(id); return i < 0 ? 1e9 : i; };
    const pre = e => (words.length && e.n.toLowerCase().startsWith(words[0]) ? 0 : 1), at = new Map(lib.map((e, i) => [e, i]));      // the list is in order of how common
    return lib.filter(e => { const hay = (e.n + ' ' + e.g + ' ' + EQUIP[e.q]).toLowerCase(); return words.every(w => hay.includes(w)); })
      .sort((a, b) => rank(a.id) - rank(b.id) || pre(a) - pre(b) || at.get(a) - at.get(b));
  }
  // exercises used, most recent first
  function recentIds(workouts) { const seen = []; workouts.slice().sort((a, b) => b.o - a.o).forEach(wk => parseX(wk.x).forEach(e => { if (!seen.includes(e[0])) seen.push(e[0]); })); return seen; }

  // =========================================================================
  // Out: CSV and text
  // =========================================================================
  const csvCell = v => { const s = String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  function csv(workouts, lib) {
    const rows = [['Date', 'Time', 'Workout', 'Exercise', 'Set', 'Warm-up', 'Weight', 'Unit', 'Reps', 'Seconds']];
    workouts.slice().sort((a, b) => a.o - b.o).forEach(wk => {
      const d = new Date(wk.o);
      parseX(wk.x).forEach(([id, ss]) => { const e = lib[id] || { n: id, q: 'b' }; let n = 0; ss.forEach(s => rows.push([K.dayKey(d), K.pad(d.getHours()) + ':' + K.pad(d.getMinutes()), wk.n || '', e.n, s.wu ? 'W' : ++n, s.wu ? 'yes' : '', s.w, wk.k ? 'kg' : 'lb', e.q === 't' ? '' : s.r, e.q === 't' ? s.r : ''])); });
    });
    return rows.map(r => r.map(csvCell).join(',')).join('\n') + '\n';
  }
  function text(wk, lib, unit) {
    const d = new Date(wk.o), lines = ['## ' + (wk.n || 'Workout') + ' — ' + d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })];
    parseX(wk.x).forEach(([id, ss]) => {
      const e = lib[id] || { n: id, q: 'b' }, work = ss.filter(s => !s.wu), groups = [];
      work.forEach(s => { const t = setText(s, e.q, unit, wk.k), g = groups[groups.length - 1]; if (g && g[0] === t) g[1]++; else groups.push([t, 1]); });
      lines.push('- ' + e.n + ': ' + groups.map(g => g[0] + (g[1] > 1 ? ' (' + g[1] + ' sets)' : '')).join(', ') + (e.q === 'b' || e.q === 'd' || e.q === 'm' || e.q === 'c' ? ' ' + unit : ''));
    });
    if (wk.m) lines.push('', wk.m);
    return lines.join('\n') + '\n';
  }

  // =========================================================================
  // Kept
  // =========================================================================
  const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
  const note = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, n);
  const okX = x => packX(parseX(x));
  function clean(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const rows = (a, f) => (Array.isArray(a) ? a : []).filter(r => r && typeof r.id === 'string' && r.id).map(f).filter(Boolean);
    const w = rows(raw.w, r => { const x = okX(r.x); if (!x || !(+r.o > 0)) return null; const o = { id: str(r.id, 24), u: +r.u || 0, o: +r.o, x }; if (+r.e > o.o) o.e = +r.e; if (r.k) o.k = 1; if (r.n) o.n = str(r.n, 40); if (r.m) o.m = note(r.m, 600); return o; });
    const rt = rows(raw.r, r => { const x = okX(r.x); if (!x) return null; const o = { id: str(r.id, 24), u: +r.u || 0, o: +r.o || 0, n: str(r.n, 40) || 'Routine', x }; if (r.k) o.k = 1; return o; });
    const c = rows(raw.c, r => { const n = str(r.n, 40); return n ? { id: str(r.id, 24), u: +r.u || 0, o: +r.o || 0, n, g: MUSCLES.includes(r.g) ? r.g : 'other', q: EQUIP[r.q] ? r.q : 'b' } : null; });
    const rest = {}; Object.keys(raw.rest || {}).forEach(k => { const v = Math.round(+raw.rest[k]); if (v >= 0 && v <= 900) rest[str(k, 24)] = v; });
    const ru = {}; Object.keys(raw.ru || {}).forEach(k => { if (rest[k] != null && +raw.ru[k] > 0) ru[k] = +raw.ru[k]; });     // when each rest time was set
    const gone = {}; Object.keys(raw.gone || {}).forEach(k => { if (+raw.gone[k] > 0) gone[k] = +raw.gone[k]; });
    w.sort((a, b) => a.o - b.o || (a.id < b.id ? -1 : 1));
    return { w, r: rt, c, rest, ru, gone };
  }
  function merge(a, b) {
    const W = K.mergeRows(a.w, b.w, a.gone, b.gone), R = K.mergeRows(a.r, b.r, a.gone, b.gone), C = K.mergeRows(a.c, b.c, a.gone, b.gone), gone = {};
    [W.gone, R.gone, C.gone].forEach(g => Object.keys(g).forEach(id => { gone[id] = Math.max(gone[id] || 0, g[id]); }));
    // a rest time: the one set last (a shorter one too); without times the longer
    const rest = Object.assign({}, a.rest), ru = Object.assign({}, a.ru);
    Object.keys(b.rest).forEach(k => { const ta = (a.ru || {})[k] || 0, tb = (b.ru || {})[k] || 0; if (rest[k] == null || tb > ta || (tb === ta && b.rest[k] > rest[k])) { rest[k] = b.rest[k]; if (tb) ru[k] = tb; else delete ru[k]; } });
    return { w: W.rows, r: R.rows, c: C.rows, rest, ru, gone };
  }
  // the workout at hand (this device): { id, o, n, k, ex: [{ e, s: [{ w, r, wu, d (done at), rec }], m }], m, rt: { end, len, e } }
  function cleanLive(v) {
    if (!v || typeof v !== 'object' || !Array.isArray(v.ex) || !(+v.o > 0)) return null;
    const L = { id: str(v.id, 24) || K.uid(), o: +v.o, n: str(v.n, 40), k: v.k ? 1 : 0, m: note(v.m, 600), ex: [] };
    if (v.edit) L.edit = 1;
    if (+v.e > 0) L.e = +v.e;
    v.ex.forEach(x => { if (!x || typeof x.e !== 'string') return; L.ex.push({ e: str(x.e, 24), m: str(x.m, 200), s: (Array.isArray(x.s) ? x.s : []).slice(0, 40).map(s => { const o = { w: num(s && s.w), r: Math.round(num(s && s.r)) }; if (s && s.wu) o.wu = 1; if (s && +s.d > 0) o.d = +s.d; if (s && Array.isArray(s.rec) && s.rec.length) o.rec = s.rec.filter(b => RECNAME[b]); return o; }) }); });
    if (v.rt && +v.rt.end > 0) L.rt = { end: +v.rt.end, len: +v.rt.len || 90, e: str(v.rt.e, 24) };
    return L;
  }
  // the workout at hand → a kept row (done sets only)
  function toRow(L, now) {
    const x = packX(L.ex.map(x => [x.e, x.s.filter(s => s.d)]));
    if (!x) return null;
    const notes = L.ex.filter(x => x.m && x.s.some(s => s.d)).map(x => x.m);
    const o = { id: L.id, u: now, o: L.o, e: L.e || now, x };
    if (L.k) o.k = 1; if (L.n) o.n = L.n; const m = [L.m].concat(notes).filter(Boolean).join('\n'); if (m) o.m = note(m, 600);
    return o;
  }
  // a kept row → a workout at hand again (to correct it): every set done
  function fromRow(r) { return { id: r.id, o: r.o, e: r.e, n: r.n || '', k: r.k ? 1 : 0, m: r.m || '', edit: 1, ex: parseX(r.x).map(([e, s]) => ({ e, m: '', s: s.map(x => Object.assign({}, x, { d: r.o })) })) }; }
  // a new workout from a routine or an old one: the same exercises and set count, the numbers of last time
  function plan(list, workouts, unitKg, now) {
    return { id: K.uid(), o: now, n: '', k: unitKg ? 1 : 0, m: '', ex: list.map(([e, sets]) => {
      const last = lastOf(workouts, e), src = last ? last.sets : sets, k = last ? last.k : unitKg;
      return { e, m: '', s: src.map(s => Object.assign({ w: convW(s.w, k, unitKg), r: s.r }, s.wu ? { wu: 1 } : {})) };
    }) };
  }

  const Lift = { LIB, MUSCLES, EQUIP, KG, packSets, parseSets, packX, parseX, conv, convW, toKg, fmtW, fmtT, e1rm, unitFor, setText, setsOf, records, beats, RECNAME, lastOf, topSet, summary, weekOf, series, plates, BAR, warmups, search, recentIds, csv, text, clean, merge, cleanLive, toRow, fromRow, plan };
  if (NODE) { module.exports = Lift; return; }
  if (typeof window.Cade === 'undefined') return;
  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('liftlog.css');
  const ID = 'liftlog', DEFREST = 90;
  const esc = s => K.esc(String(s == null ? '' : s));
  const dateText = (t, o) => new Date(t).toLocaleDateString('en-US', Object.assign({ weekday: 'short', month: 'short', day: 'numeric' }, o || {}));
  const dur = ms => { const m = Math.round(ms / 60000); return m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : m + ' min'; };

  function open() {
    let F;
    F = K.panel({
      id: ID, title: '💪 Lift Log', size: [430, 720], sound: true,
      html: `<div class="ll-main ck-scroll"></div><div class="ll-rest" hidden></div><div class="ck-bar ll-bar"></div>`,
      head: [{ id: 'hist', icon: 'calendar', title: 'History', run: () => go('hist') }],
      more: () => [
        { label: 'Kilograms', icon: 'scale', on: unit() === 'kg', run: () => setUnit(unit() === 'kg' ? 'lb' : 'kg') },
        { label: 'Put into the note', icon: 'file', off: !noteTarget(), run: intoNote },
        { label: 'Export CSV', icon: 'download', off: !D.state.w.length, run: exportCSV },
        live ? { label: live.edit ? 'Stop correcting' : 'Discard this workout', icon: 'trash', danger: true, run: discard } : null
      ],
      help: `<p>Tap <b>Repeat</b>, a routine or <b>Empty workout</b>. Each exercise comes with the sets of last time.</p>
        <p>Tap the check to log a set: the rest timer starts. −15 / +15 or Skip on the strip.</p>
        <p>Tap a weight or the reps to change them (hold − or + to run, or type). Barbells show the plates for each side.</p>
        <p>Drag an exercise by its grip to move it; ⋯ for warm-up sets, rest time, a note, or to remove it.</p>
        <p>Records (heaviest, best 1RM by Epley, most reps) are marked as they happen.</p>
        <p><kbd>Enter</kbd> log the next set &nbsp; <kbd>A</kbd> add exercise &nbsp; <kbd>H</kbd> history</p>`,
      helpTitle: 'How it works',
      keys, back, layout: () => { if (view === 'ex') drawChart(); },
      save: () => saveLive(), close: () => { saveLive(); }
    });
    if (!F) return;
    const D = K.data(ID, { clean, merge });
    const P = K.prefs(ID, { unit: null, live: null, steps: null });
    const unit = () => P.unit || unitFor(navigator.language);
    let live = cleanLive(P.live), view = live ? 'work' : 'home', stack = [], arg = null, lastRest = 0, scrub = -1, chartKind = 'e';
    const lib = () => { const m = {}; LIB.forEach(e => { m[e.id] = e; }); D.state.c.forEach(e => { m[e.id] = e; }); return m; };
    const exOf = id => lib()[id] || { id, n: 'Exercise', g: 'other', q: 'b' };
    const saveLive = () => P.set('live', live);
    const kgNow = () => unit() === 'kg';
    const steps = () => P.steps || { lb: 5, kg: 2.5 };
    F.follow(D, () => render());

    // ---- moving between pages
    function go(v, a) { if (v === view && a === arg) return; stack.push([view, arg]); view = v; arg = a; scrub = -1; render(true); }
    function back() { if (stack.length) { const [v, a] = stack.pop(); view = v; arg = a; render(true); return true; } if (view !== (live ? 'work' : 'home')) { view = live ? 'work' : 'home'; render(true); return true; } return false; }
    function home() { stack = []; view = live ? 'work' : 'home'; arg = null; render(true); }
    function render(top) {
      const m = F.q('.ll-main');
      m.innerHTML = view === 'work' && live ? workHTML() : view === 'hist' ? histHTML() : view === 'day' ? dayHTML() : view === 'ex' ? exHTML() : homeHTML();
      F.root.dataset.view = view;
      if (top) m.scrollTop = 0;
      bar(); restView();
      if (view === 'ex') drawChart();
      if (view === 'work') bindGrips();
    }
    function bar() {
      const b = F.q('.ll-bar'), t = (act, icon, label, go2) => `<button class="ck-tool${go2 ? ' go' : ''}" data-act="${act}">${K.icon(icon)}<span>${label}</span></button>`;
      b.innerHTML = view === 'work' && live ? t('add', 'plus', 'Add exercise') + t('finish', 'check', live.edit ? 'Save' : 'Finish', true)
        : view === 'home' ? t('empty', 'plus', 'Empty workout') + (lastW() ? t('repeat', 'restart', 'Repeat', true) : '')
        : (live ? t('back', 'dumbbell', 'Workout', true) : t('home', 'left', 'Back'));
    }
    const lastW = () => D.state.w.length ? D.state.w[D.state.w.length - 1] : null;
    const names = x => parseX(x).map(e => exOf(e[0]).n).join(', ');

    // =========================================================================
    // Start
    // =========================================================================
    function homeHTML() {
      const L = lastW(), wk = weekOf(D.state.w, Date.now(), lib()), mx = Math.max(1, ...wk.per.map(p => p[1]));
      const recent = D.state.w.slice(-4).reverse();
      return `${L ? `<button class="ll-repeat" data-act="repeat"><span class="ck-k">Repeat</span><b>${esc(L.n || 'Last workout')}</b><span class="ll-sub">${esc(names(L.x))}</span><span class="ll-sub">${esc(dateText(L.o))}</span></button>`
          : `<div class="ck-empty ll-first">${K.icon('dumbbell')}<p>Start with an empty workout and add exercises. Next time it comes back with your numbers.</p></div>`}
        ${D.state.r.length ? `<h3 class="ck-k ll-h">Routines</h3><div class="ck-list">${D.state.r.map(r => `<div class="ll-rrow"><button class="ck-row" data-do="routine" data-id="${r.id}"><span class="main"><b>${esc(r.n)}</b><span class="sub ck-cut">${esc(names(r.x))}</span></span>${K.icon('play')}</button><button class="ck-b bare sq" data-do="rmenu" data-id="${r.id}" aria-label="${esc(r.n)}: more">${K.icon('more')}</button></div>`).join('')}</div>` : ''}
        ${D.state.w.length ? `<h3 class="ck-k ll-h">This week</h3><div class="ll-week"><div class="ll-wk"><b>${wk.n}</b> ${wk.n === 1 ? 'workout' : 'workouts'} · <b>${wk.sets}</b> sets</div>
          ${wk.per.map(p => `<div class="ll-mbar"><span>${esc(p[0][0].toUpperCase() + p[0].slice(1))}</span><i style="--f:${(p[1] / mx).toFixed(3)}"></i><b>${p[1]}</b></div>`).join('')}</div>
          <h3 class="ck-k ll-h">Recent</h3><div class="ck-list">${recent.map(wRow).join('')}</div>` : ''}`;
    }
    function wRow(w) { const s = summary(w, D.state.w, unit(), lib()); return `<button class="ck-row" data-do="day" data-id="${w.id}"><span class="main"><b>${esc(w.n || 'Workout')}</b><span class="sub">${esc(dateText(w.o))} · ${s.sets} sets · ${K.num(s.vol)} ${unit()}${s.recs.length ? ' · ' + K.plural(s.recs.length, 'record') : ''}</span></span>${K.icon('next')}</button>`; }
    function start(list, name) {
      if (live) { home(); return; }
      live = plan(list, D.state.w, kgNow(), Date.now()); live.n = name || ''; F.coach.done();
      saveLive(); stack = []; view = 'work'; render(true); F.say('Workout started');
      if (!list.length) addExercise();
    }

    // =========================================================================
    // The workout at hand
    // =========================================================================
    const isTimed = q => q === 't', isBW = q => q === 'w';
    function wText(s, q) { if (isTimed(q)) return s.w ? fmtW(s.w) : ''; if (isBW(q)) return s.w ? '+' + fmtW(s.w) : 'BW'; return s.w ? fmtW(s.w) : '–'; }
    function workHTML() {
      const L = live, el = Date.now() - L.o;
      return `<div class="ll-top"><button class="ll-name" data-do="name">${esc(L.n || (L.edit ? 'Workout' : 'Today’s workout'))}${K.icon('edit')}</button><span class="ll-clock" data-v="clock">${L.edit ? esc(dateText(L.o)) : K.clock(el)}</span></div>
        ${L.ex.map((x, i) => exCard(x, i)).join('')}
        ${L.ex.length ? '' : '<div class="ck-empty">' + K.icon('dumbbell') + '<p>Add an exercise to begin.</p></div>'}`;
    }
    function exCard(x, i) {
      const e = exOf(x.e), last = lastOf(D.state.w, x.e, live.id), top = last && topSet(last.sets), rest = restOf(x.e);
      let n = 0;
      return `<section class="ll-ex" data-i="${i}" aria-label="${esc(e.n)}">
        <div class="ll-exh"><button class="ll-grip ck-hold" aria-label="Move ${esc(e.n)}" data-i="${i}">${K.icon('grip')}</button>
          <button class="ll-exn" data-do="info" data-i="${i}"><b>${esc(e.n)}</b><span class="ll-sub">${top ? 'last ' + esc(setText(top, e.q, unit(), last.k)) : esc(EQUIP[e.q])}${rest ? ' · rest ' + fmtT(rest) : ''}</span></button>
          <button class="ck-b bare sq" data-do="exmenu" data-i="${i}" aria-label="${esc(e.n)}: more">${K.icon('more')}</button></div>
        ${x.m ? `<p class="ll-note">${esc(x.m)}</p>` : ''}
        <div class="ll-sets">${x.s.map((s, j) => { const no = s.wu ? 'W' : String(++n); return `<div class="ll-set${s.d ? ' done' : ''}${s.wu ? ' wu' : ''}" data-i="${i}" data-j="${j}">
          <span class="ll-sn" aria-hidden="true">${no}</span>
          ${isTimed(e.q) ? `<button class="ll-v ll-r" data-do="edit" data-f="r" data-i="${i}" data-j="${j}" aria-label="Time, set ${no}">${fmtT(s.r)}</button>${s.w ? `<span class="ll-x">+${fmtW(s.w)}</span>` : ''}`
            : `<button class="ll-v" data-do="edit" data-f="w" data-i="${i}" data-j="${j}" aria-label="Weight, set ${no}">${wText(s, e.q)}${!isBW(e.q) && s.w ? `<small>${unit()}</small>` : ''}</button><span class="ll-x" aria-hidden="true">×</span><button class="ll-v ll-r" data-do="edit" data-f="r" data-i="${i}" data-j="${j}" aria-label="Reps, set ${no}">${s.r}</button>`}
          ${s.rec && s.rec.length ? `<span class="ll-badge" title="${s.rec.map(b => RECNAME[b]).join(', ')}">${K.icon('trophy')}<span>${esc(RECNAME[s.rec[0]])}</span></span>` : '<span class="ll-gap"></span>'}
          <button class="ll-ck" data-do="check" data-i="${i}" data-j="${j}" aria-pressed="${!!s.d}" aria-label="${s.d ? 'Logged' : 'Log'} set ${no}: ${esc(setText(s, e.q, unit(), kgNow()))}">${K.icon('check')}</button></div>`; }).join('')}</div>
        <button class="ck-b bare sm ll-add" data-do="addset" data-i="${i}">${K.icon('plus')}<span>Add set</span></button></section>`;
    }
    // records so far, without this workout, in kg
    function recsBefore(id) { return records(setsOf(D.state.w.filter(w => w.id !== live.id && w.o < live.o + 1), id)); }
    function check(i, j) {
      const x = live.ex[i], s = x.s[j], e = exOf(x.e);
      if (s.d) { delete s.d; delete s.rec; saveLive(); render(); F.say('Set not logged'); return; }
      if (!isBW(e.q) && !isTimed(e.q) && !s.w) { edit(i, j, 'w'); return; }
      if (s.r <= 0) { edit(i, j, 'r'); return; }
      s.d = Date.now();
      // records: against the past and the sets before it today
      if (!s.wu) {
        const R = recsBefore(x.e); x.s.forEach((o, k) => { if (k !== j && o.d && !o.wu) { const kg = toKg(o.w, live.k); R.heavy = Math.max(R.heavy, kg); R.e1rm = Math.max(R.e1rm, e1rm(kg, o.r)); R.most = Math.max(R.most, o.r); R.reps.push([kg, o.r]); } });
        const b = beats(R, toKg(s.w, live.k), s.r, e.q);
        if (b.length) { s.rec = b; F.flash('New record · ' + RECNAME[b[0]]); F.buzz(30); F.play('star'); } else delete s.rec;
      }
      saveLive(); render();
      F.buzz(10); F.play('tick');
      // the rest: unless it was the last set of the workout
      const more = live.ex.some(o => o.s.some(t => !t.d));
      if (more) startRest(x.e); else stopRest();
      F.say('Set logged: ' + setText(s, e.q, unit(), kgNow()));
      const row = F.q(`.ll-set[data-i="${i}"][data-j="${j}"]`); if (row && !K.still()) { row.classList.add('pop'); }
    }
    function addSet(i) {
      const x = live.ex[i], last = x.s[x.s.length - 1] || { w: 0, r: isTimed(exOf(x.e).q) ? 30 : 8 };
      x.s.push({ w: last.w, r: last.r }); saveLive(); render(); F.say('Set added');
    }
    const restOf = id => (D.state.rest[id] != null ? D.state.rest[id] : DEFREST);

    // ---- one set: weight and reps, large steppers, or typed
    function hold(btn, fn) {
      let t = 0; const stop = () => { clearTimeout(t); t = 0; };
      btn.addEventListener('pointerdown', e => { if (e.button) return; let ms = 420; const again = () => { fn(); ms = Math.max(50, ms * 0.8); t = setTimeout(again, ms); }; stop(); t = setTimeout(again, ms); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(n => btn.addEventListener(n, stop));
      btn.addEventListener('click', fn); F.off(stop);
    }
    function edit(i, j, f) {
      const x = live.ex[i], s = x.s[j], e = exOf(x.e), u = unit(), timed = isTimed(e.q);
      const was = { w: s.w, r: s.r }, sts = steps();
      const box = K.el('div', { class: 'll-edit' });
      const row = (key, label, step) => `<div class="ll-erow" data-k="${key}"><span class="ck-k">${label}</span><div class="ll-big"><button type="button" class="ck-b sq ll-pm" data-d="-1" aria-label="Less">${K.icon('minus')}</button>
        <input class="ck-in ll-num" inputmode="decimal" enterkeyhint="done" aria-label="${label}" autocomplete="off"><button type="button" class="ck-b sq ll-pm" data-d="1" aria-label="More">${K.icon('plus')}</button></div></div>`;
      box.innerHTML = (timed ? '' : row('w', isBW(e.q) ? 'Added weight (' + u + ')' : 'Weight (' + u + ')')) + (e.q !== 'w' && !timed ? `<div class="ll-steps"></div>` : '') + (e.q === 'b' ? '<p class="ll-plates" aria-live="polite"></p>' : '') + row('r', timed ? 'Seconds' : 'Reps') + (timed ? row('w', 'Added weight (' + u + ')') : '');
      const st = () => (timed ? 1 : sts[u]);
      const val = { w: s.w, r: s.r };
      const show = k => { const inp = box.querySelector(`[data-k="${k}"] input`); if (inp && document.activeElement !== inp) inp.value = k === 'w' ? fmtW(val.w) : String(val.r); if (k === 'w' && e.q === 'b') { const p = plates(val.w, u); box.querySelector('.ll-plates').textContent = val.w <= p.bar ? 'Just the bar (' + p.bar + ' ' + u + ')' : 'Each side: ' + (p.per.join(' · ') || '–') + (p.left ? ' (' + fmtW(p.left) + ' ' + u + ' short)' : ''); } };
      const set = (k, v) => { val[k] = Math.max(0, Math.min(k === 'w' ? 2000 : 3600, Math.round(v * 100) / 100)); if (k === 'r') val.r = Math.round(val.r); show(k); };
      box.querySelectorAll('.ll-erow').forEach(r => { const k = r.dataset.k;
        r.querySelectorAll('.ll-pm').forEach(b => hold(b, () => { const d = +b.dataset.d, step = k === 'w' ? st() : timed ? 5 : 1; set(k, k === 'w' ? Math.round((val.w + d * step) / step) * step : val[k] + d * step); }));
        const inp = r.querySelector('input'); inp.addEventListener('input', () => { const v = parseFloat(inp.value.replace(',', '.')); if (isFinite(v)) { val[k] = Math.max(0, k === 'r' ? Math.round(v) : v); if (k === 'w') show('w'); } });
        inp.addEventListener('blur', () => show(k)); inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); sh.go && sh.go.click(); } });
      });
      const stepsEl = box.querySelector('.ll-steps');
      if (stepsEl) stepsEl.append(K.seg({ options: (u === 'kg' ? [1, 2.5, 5] : [2.5, 5, 10]).map(v => [v, '±' + v]), value: sts[u], label: 'Step', onChange: v => { P.set('steps', Object.assign({}, steps(), { [u]: v })); } }));
      show('w'); show('r');
      const apply = () => {
        // later sets that were like this one follow it (the same weight, not logged yet)
        x.s.forEach((o, k) => { if (k > j && !o.d && !!o.wu === !!s.wu) { if (o.w === was.w && val.w !== was.w) o.w = val.w; if (o.r === was.r && val.r !== was.r) o.r = val.r; } });
        s.w = val.w; s.r = val.r; if (s.d) { delete s.rec; } saveLive(); render();
      };
      const sh = F.sheet({ title: e.n + ' · ' + (s.wu ? 'warm-up' : 'set ' + (x.s.slice(0, j + 1).filter(o => !o.wu).length)), node: box, cls: 'll-sheet',
        buttons: [{ label: 'Save', run: () => { apply(); } }].concat(s.d ? [] : [{ label: 'Log set', icon: 'check', go: true, run: () => { apply(); check(i, j); } }]) });
      if (!F.touch) { const inp = box.querySelector(`[data-k="${f}"] input`); if (inp) { inp.focus(); inp.select(); } }
    }

    // ---- the rest between sets: an end time, kept; a strip with time left
    function startRest(id) { const len = restOf(id); if (!len) { stopRest(); return; } live.rt = { end: Date.now() + len * 1000, len, e: id }; saveLive(); lastRest = 0; restView(); }
    function stopRest() { if (live && live.rt) { delete live.rt; saveLive(); } restView(); }
    function restView() {
      const box = F.q('.ll-rest'), rt = live && live.rt;
      box.hidden = !rt || view !== 'work';
      if (!rt) return;
      const left = Math.max(0, Math.ceil((rt.end - Date.now()) / 1000)), f = K.clamp(left / rt.len, 0, 1);
      if (!box.firstChild) box.innerHTML = `<button class="ck-b sq" data-act="rminus" aria-label="15 seconds less">−15</button><div class="ll-rbar" role="timer" aria-live="off"><i></i><span></span></div><button class="ck-b sq" data-act="rplus" aria-label="15 seconds more">+15</button><button class="ck-b sm" data-act="rskip">Skip</button>`;
      box.querySelector('span').textContent = left ? 'Rest ' + K.clock(left * 1000) : 'Rest over';
      box.querySelector('i').style.transform = 'scaleX(' + f.toFixed(4) + ')';
      box.classList.toggle('over', !left);
    }
    F.every(() => {
      if (!live) return;
      if (view === 'work' && !live.edit) { const c = F.q('[data-v="clock"]'); if (c) c.textContent = K.clock(Date.now() - live.o); }
      const rt = live.rt; if (!rt) return;
      if (Date.now() >= rt.end && lastRest !== rt.end) {
        lastRest = rt.end; F.play('ring'); F.buzz(300); F.say('Rest over'); if (!F.min) F.flash('Rest over · ' + exOf(rt.e).n);
        F.later(() => { if (live && live.rt && live.rt.end === rt.end) stopRest(); }, 4000);
      }
      restView();
    }, 250);
    function restBy(d) { if (!live || !live.rt) return; live.rt.end = Math.max(Date.now(), live.rt.end + d * 1000); live.rt.len = Math.max(live.rt.len, Math.ceil((live.rt.end - Date.now()) / 1000)); saveLive(); restView(); }

    // ---- exercises: add, menu, move, remove
    function addExercise() {
      const recent = recentIds(D.state.w);
      const box = K.el('div', { class: 'll-pick' });
      box.innerHTML = `<input class="ck-in" type="search" placeholder="Search exercises" aria-label="Search exercises" autocomplete="off" enterkeyhint="search"><div class="ck-list ll-plist"></div>`;
      const inp = box.querySelector('input'), list = box.querySelector('.ll-plist');
      const all = () => LIB.concat(D.state.c);
      const fill = () => {
        const q = inp.value.trim(), hits = search(all(), q, recent).slice(0, 80);
        list.innerHTML = hits.map(e => `<button class="ck-row" data-e="${e.id}"><span class="main"><b>${esc(e.n)}</b><span class="sub">${esc(e.g[0].toUpperCase() + e.g.slice(1))} · ${esc(EQUIP[e.q])}${recent.includes(e.id) ? ' · recent' : ''}</span></span>${K.icon('plus')}</button>`).join('')
          + (q && !all().some(e => e.n.toLowerCase() === q.toLowerCase()) ? `<button class="ck-row ll-new" data-new="1"><span class="main"><b>New exercise “${esc(q)}”</b><span class="sub">Your own, kept with the others</span></span>${K.icon('plus')}</button>` : '');
      };
      inp.addEventListener('input', fill); fill();
      const sh = F.sheet({ title: 'Add exercise', node: box, full: true, cls: 'll-sheet' });
      list.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.new) { sh.close(); newExercise(inp.value.trim()); return; } sh.close(); addEx(b.dataset.e); });
      if (!F.touch) inp.focus();
    }
    function addEx(id) {
      const e = exOf(id), p = plan([[id, isTimed(e.q) ? [{ w: 0, r: 30 }, { w: 0, r: 30 }] : [0, 0, 0].map(() => ({ w: e.q === 'b' ? (kgNow() ? 20 : 45) : 0, r: isBW(e.q) ? 10 : 8 }))]], D.state.w, kgNow(), Date.now());
      live.ex.push(p.ex[0]); saveLive(); render();
      const card = F.q(`.ll-ex[data-i="${live.ex.length - 1}"]`); if (card) card.scrollIntoView({ block: 'nearest', behavior: K.still() ? 'auto' : 'smooth' });
      F.say(e.n + ' added');
    }
    function newExercise(name) {
      const box = K.el('div', { class: 'll-newex' }); let g = 'chest', q = 'b';
      box.innerHTML = `<label class="ck-field"><span class="ck-k">Name</span><input class="ck-in" maxlength="40" autocomplete="off"></label><span class="ck-k">Muscle</span><div class="ck-chips ll-chips"></div><span class="ck-k">Kind</span><div class="ll-kinds"></div>`;
      box.querySelector('input').value = name;
      const chips = box.querySelector('.ll-chips'); MUSCLES.forEach(m => chips.append(K.el('button', { type: 'button', class: 'ck-chip', 'aria-pressed': m === g, onclick: ev => { g = m; chips.querySelectorAll('.ck-chip').forEach(c => c.setAttribute('aria-pressed', c === ev.currentTarget)); } }, m[0].toUpperCase() + m.slice(1))));
      box.querySelector('.ll-kinds').append(K.seg({ options: Object.keys(EQUIP).map(k => [k, EQUIP[k]]), value: q, label: 'Kind', onChange: v => { q = v; } }));
      F.sheet({ title: 'New exercise', node: box, cls: 'll-sheet', buttons: [{ label: 'Cancel' }, { label: 'Add', go: true, run: () => {
        const n = box.querySelector('input').value.trim().slice(0, 40); if (!n) return false;
        const id = 'u' + K.uid().replace(/[^a-z0-9]/gi, '').slice(0, 8).toLowerCase(); D.state.c.push({ id, u: Date.now(), o: D.state.c.length, n, g, q }); D.save(); addEx(id);
      } }] });
    }
    function exMenu(btn, i) {
      const x = live.ex[i], e = exOf(x.e);
      F.menu(btn, [
        { label: 'Add warm-up sets', icon: 'flame', off: isBW(e.q) || isTimed(e.q) || !x.s.some(s => !s.wu && s.w), run: () => { const first = x.s.find(s => !s.wu); x.s = warmups(first.w, unit(), e.q).concat(x.s.filter(s => !s.wu || s.d)); saveLive(); render(); F.say('Warm-up sets added'); } },
        { label: 'Rest time (' + fmtT(restOf(x.e)) + ')', icon: 'timer', run: () => restSheet(x.e) },
        { label: x.m ? 'Edit note' : 'Note', icon: 'edit', run: () => noteSheet('Note · ' + e.n, x.m, v => { x.m = v; saveLive(); render(); }) },
        { label: 'History of ' + e.n, icon: 'chart', run: () => go('ex', x.e) },
        '-',
        { label: 'Move up', icon: 'up', off: !i, run: () => move(i, i - 1) },
        { label: 'Move down', icon: 'down', off: i >= live.ex.length - 1, run: () => move(i, i + 1) },
        { label: 'Remove', icon: 'trash', danger: true, run: () => { const gone = live.ex.splice(i, 1)[0]; saveLive(); render(); F.snack(e.n + ' removed', 'Undo', () => { if (!live) return; live.ex.splice(Math.min(i, live.ex.length), 0, gone); saveLive(); render(); }); } }
      ]);
    }
    function move(i, to) { const [x] = live.ex.splice(i, 1); live.ex.splice(to, 0, x); saveLive(); render(); F.say(exOf(x.e).n + ' moved to place ' + (to + 1)); }
    function restSheet(id) {
      const st = K.stepper({ value: restOf(id), min: 0, max: 600, step: 15, label: 'Rest time', show: v => (v ? fmtT(v) : 'None'), onChange: v => { D.state.rest[id] = v; D.state.ru[id] = Date.now(); D.save(); render(); } });
      F.sheet({ title: 'Rest after ' + exOf(id).n, node: K.el('div', { class: 'll-restset' }, [st]), buttons: [{ label: 'Done', go: true }] });
    }
    function noteSheet(title, v, done2) {
      const box = K.el('div', {}); box.innerHTML = '<textarea class="ck-in" rows="4" maxlength="600" aria-label="Note"></textarea>'; const ta = box.firstChild; ta.value = v || '';
      F.sheet({ title, node: box, cls: 'll-sheet', buttons: [{ label: 'Save', go: true, run: () => done2(ta.value.trim()) }] }); if (!F.touch) ta.focus();
    }
    // drag by the grip: the card follows the finger, the others make room
    function bindGrips() {
      F.qa('.ll-grip').forEach(g => {
        const i = +g.dataset.i; let cards = [], to = i, y0 = 0;           // the grip moves with its card: count from the screen
        K.drag(g, {
          down: (p, e) => { y0 = e.clientY; to = i; cards = F.qa('.ll-ex').map(c => { const r = c.getBoundingClientRect(); return { c, mid: r.top + r.height / 2, h: r.height }; }); },
          move: (p, e) => { if (!p.moved) return; const dy = e.clientY - y0, me = cards[i]; me.c.classList.add('drag'); me.c.style.transform = `translateY(${dy}px)`; const y = e.clientY; to = i; cards.forEach((o, k) => { if (k < i && y < o.mid) to = Math.min(to, k); if (k > i && y > o.mid) to = Math.max(to, k); }); cards.forEach((o, k) => { if (k !== i) o.c.style.transform = k >= Math.min(i, to) && k <= Math.max(i, to) ? `translateY(${(to > i ? -1 : 1) * (me.h + 10)}px)` : ''; }); },
          up: p => { cards.forEach(o => { o.c.style.transform = ''; o.c.classList.remove('drag'); }); if (p.moved && to !== i) move(i, to); else if (!p.moved) F.flash('Drag to move'); },
          cancel: () => cards.forEach(o => { o.c.style.transform = ''; o.c.classList.remove('drag'); })
        });
      });
    }

    // ---- the end of it
    function finish() {
      const row = toRow(live, Date.now());
      if (!row) { if (live.edit) { discard(); return; } F.flash('Log a set first, or Discard behind ⋯'); return; }
      const was = live, list = D.state.w, at = list.findIndex(w => w.id === row.id);
      if (at >= 0) list[at] = row; else list.push(row);
      list.sort((a, b) => a.o - b.o); D.save();
      live = null; saveLive(); stopRest(); F.awake(false);
      const s = summary(row, D.state.w, unit(), lib());
      if (was.edit) { home(); F.snack('Workout corrected'); return; }
      home();
      const recs = s.recs.map(r => `<li>${K.icon('trophy')}<span><b>${esc(exOf(r.id).n)}</b> ${esc(setText(r.s, exOf(r.id).q, unit(), row.k))} · ${r.b.map(b => RECNAME[b]).join(', ')}</span></li>`).join('');
      F.result({ title: 'Workout done', rows: [['Time', dur(s.ms)], ['Sets', String(s.sets)], ['Volume', K.num(s.vol) + ' ' + unit()], ['Records', String(s.recs.length)]], html: recs ? `<ul class="ll-recs">${recs}</ul>` : '', party: s.recs.length > 0,
        buttons: [{ label: 'In the note', icon: 'file', run: () => { intoNote(row); } }, { label: 'Done', go: true }] });
    }
    function discard() {
      if (!live) return;
      const was = live; live = null; saveLive(); stopRest(); home();
      F.snack(was.edit ? 'Not corrected' : 'Workout discarded', was.edit ? null : 'Undo', () => { if (live) return; live = was; saveLive(); home(); });
    }

    // =========================================================================
    // History: a month, a day, one exercise
    // =========================================================================
    function histHTML() {
      const now = new Date(), m = arg && arg.m != null ? arg.m : now.getFullYear() * 12 + now.getMonth(), y = Math.floor(m / 12), mo = m % 12;
      const first = new Date(y, mo, 1), days = new Date(y, mo + 1, 0).getDate(), lead = (first.getDay() + 6) % 7, byDay = {};
      const inMonth = D.state.w.filter(w => { const d = new Date(w.o); return d.getFullYear() === y && d.getMonth() === mo; });
      inMonth.forEach(w => { const d = new Date(w.o).getDate(); byDay[d] = (byDay[d] || 0) + 1; });
      const pick = arg && arg.d, today = now.getFullYear() === y && now.getMonth() === mo ? now.getDate() : 0;
      let cells = ''; for (let i = 0; i < lead; i++) cells += '<span></span>';
      for (let d = 1; d <= days; d++) cells += `<button class="ll-day${byDay[d] ? ' on' : ''}${d === today ? ' today' : ''}" data-do="pickday" data-d="${d}" aria-pressed="${pick === d}" aria-label="${dateText(new Date(y, mo, d).getTime())}${byDay[d] ? ', ' + K.plural(byDay[d], 'workout') : ''}"${byDay[d] ? '' : ' tabindex="-1"'}>${d}${byDay[d] ? '<i></i>' : ''}</button>`;
      const shown = inMonth.filter(w => !pick || new Date(w.o).getDate() === pick).reverse();
      return `<div class="ll-mhead"><button class="ck-b sq bare" data-do="month" data-d="-1" aria-label="Month before">${K.icon('prev')}</button><b>${first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</b><button class="ck-b sq bare" data-do="month" data-d="1" aria-label="Month after" ${m >= now.getFullYear() * 12 + now.getMonth() ? 'disabled' : ''}>${K.icon('next')}</button></div>
        <div class="ll-cal" role="group" aria-label="Days"><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span><span>S</span>${cells}</div>
        <div class="ck-list">${shown.map(wRow).join('') || `<p class="ck-empty">${D.state.w.length ? 'No workouts this month.' : 'Finished workouts show here.'}</p>`}</div>`;
    }
    function dayHTML() {
      const w = D.state.w.find(x => x.id === arg); if (!w) return '<p class="ck-empty">This workout is gone.</p>';
      const s = summary(w, D.state.w, unit(), lib()), recIds = new Set(s.recs.map(r => r.id));
      return `<div class="ll-dtop"><h2>${esc(w.n || 'Workout')}</h2><span class="ll-sub">${esc(dateText(w.o, { year: 'numeric' }))} · ${new Date(w.o).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</span></div>
        <div class="ck-stats"><div class="ck-stat"><span class="ck-k">Time</span><b class="ck-v">${dur(s.ms)}</b></div><div class="ck-stat"><span class="ck-k">Sets</span><b class="ck-v">${s.sets}</b></div><div class="ck-stat"><span class="ck-k">Volume</span><b class="ck-v">${K.num(s.vol)}</b></div><div class="ck-stat"><span class="ck-k">Records</span><b class="ck-v">${s.recs.length}</b></div></div>
        <div class="ck-list">${parseX(w.x).map(([id, ss]) => { const e = exOf(id); return `<button class="ck-row" data-do="ex" data-id="${id}"><span class="main"><b>${esc(e.n)}${recIds.has(id) ? ' ' + K.icon('trophy') : ''}</b><span class="sub">${ss.map(x => (x.wu ? 'W ' : '') + esc(setText(x, e.q, unit(), w.k))).join(' · ')}</span></span>${K.icon('chart')}</button>`; }).join('')}</div>
        ${w.m ? `<p class="ll-note">${esc(w.m)}</p>` : ''}
        <div class="ll-acts"><button class="ck-b" data-do="again" data-id="${w.id}">${K.icon('restart')}<span>Repeat</span></button><button class="ck-b" data-do="correct" data-id="${w.id}">${K.icon('edit')}<span>Correct</span></button>
          <button class="ck-b" data-do="asroutine" data-id="${w.id}">${K.icon('list')}<span>Save as routine</span></button><button class="ck-b" data-do="tonote" data-id="${w.id}">${K.icon('file')}<span>In the note</span></button>
          <button class="ck-b no" data-do="delete" data-id="${w.id}">${K.icon('trash')}<span>Delete</span></button></div>`;
    }
    function exHTML() {
      const e = exOf(arg), q = e.q, all = setsOf(D.state.w, arg), R = records(all), u = unit(), w = v => fmtW(u === 'kg' ? v : v / KG);
      const sessions = []; D.state.w.slice().reverse().forEach(wk => { const x = parseX(wk.x).find(y => y[0] === arg); if (x) sessions.push([wk, x[1]]); });
      const bw = isBW(q) || isTimed(q);
      return `<div class="ll-dtop"><h2>${esc(e.n)}</h2><span class="ll-sub">${esc(e.g[0].toUpperCase() + e.g.slice(1))} · ${esc(EQUIP[q])}</span></div>
        ${all.length ? `<div class="ck-stats">${bw ? `<div class="ck-stat"><span class="ck-k">${isTimed(q) ? 'Longest' : 'Most reps'}</span><b class="ck-v">${isTimed(q) ? fmtT(R.most) : R.most}</b></div>`
          : `<div class="ck-stat"><span class="ck-k">Heaviest</span><b class="ck-v">${w(R.heavy)}</b></div><div class="ck-stat"><span class="ck-k">Best 1RM</span><b class="ck-v">${w(R.e1rm)}</b></div><div class="ck-stat"><span class="ck-k">Sets</span><b class="ck-v">${all.length}</b></div>`}</div>
          <div class="ll-chartbox">${K.seg({ options: [['e', bw ? (isTimed(q) ? 'Longest' : 'Most reps') : 'Best 1RM'], ['v', isTimed(q) ? 'Total time' : 'Volume']], value: chartKind, label: 'Chart' }).outerHTML}
          <div class="ll-chart ck-stage ck-hold"><canvas role="img" aria-label="Chart"></canvas></div><p class="ll-read" aria-live="polite"></p></div>
          ${bw ? '' : `<h3 class="ck-k ll-h">Most reps by weight</h3><div class="ll-reps">${R.reps.slice().reverse().slice(0, 12).map(x => `<span><b>${w(x[0])}</b> × ${x[1]}</span>`).join('')}</div>`}
          <h3 class="ck-k ll-h">Every time</h3><div class="ck-list">${sessions.map(([wk, ss]) => `<button class="ck-row" data-do="day" data-id="${wk.id}"><span class="main"><b>${esc(dateText(wk.o, { year: 'numeric' }))}</b><span class="sub">${ss.map(x => (x.wu ? 'W ' : '') + esc(setText(x, q, u, wk.k))).join(' · ')}</span></span></button>`).join('')}</div>`
        : '<p class="ck-empty">Not logged yet.</p>'}`;
    }
    function drawChart() {
      const st = F.q('.ll-chart'); if (!st) return;
      let cv = st.querySelector('canvas'); const C = st._c || (st._c = F.canvas(cv)), wdt = st.clientWidth, h = st.clientHeight; if (!wdt || !h) return;
      C.size(wdt, h); const g = C.clear(), col = K.colors(), e = exOf(arg), pts = series(D.state.w, arg, unit(), e.q), key = chartKind;
      if (!pts.length) return;
      const ys = pts.map(p => p[key]), lo = Math.min(...ys), hi = Math.max(...ys), pad = (hi - lo) * 0.12 || hi * 0.1 || 1, y0 = lo - pad, y1 = hi + pad;
      const t0 = pts[0].t, t1 = pts[pts.length - 1].t, X = t => 12 + (t1 > t0 ? (t - t0) / (t1 - t0) : 0.5) * (wdt - 24), Y = v => 10 + (1 - (v - y0) / (y1 - y0)) * (h - 30);
      g.strokeStyle = K.alpha(col.text, 0.08); g.lineWidth = 1; [0.25, 0.5, 0.75].forEach(f => { g.beginPath(); g.moveTo(0, 10 + f * (h - 30)); g.lineTo(wdt, 10 + f * (h - 30)); g.stroke(); });
      g.strokeStyle = col.accent; g.lineWidth = 2.5; g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => { i ? g.lineTo(X(p.t), Y(p[key])) : g.moveTo(X(p.t), Y(p[key])); }); g.stroke();
      g.fillStyle = col.accent; pts.forEach(p => { g.beginPath(); g.arc(X(p.t), Y(p[key]), pts.length > 40 ? 2 : 3.5, 0, 7); g.fill(); });
      g.fillStyle = col.muted; g.font = '500 12px ' + col.font; g.textBaseline = 'alphabetic';
      g.textAlign = 'left'; g.fillText(dateText(t0, { weekday: undefined }), 4, h - 4); g.textAlign = 'right'; if (t1 > t0) g.fillText(dateText(t1, { weekday: undefined }), wdt - 4, h - 4);
      const i = scrub >= 0 && scrub < pts.length ? scrub : pts.length - 1, p = pts[i];
      g.strokeStyle = K.alpha(col.text, 0.4); g.lineWidth = 1; g.beginPath(); g.moveTo(X(p.t), 6); g.lineTo(X(p.t), h - 20); g.stroke();
      g.fillStyle = col.text; g.beginPath(); g.arc(X(p.t), Y(p[key]), 5, 0, 7); g.fill();
      const u = unit(), vtxt = key === 'v' ? (isTimed(e.q) ? fmtT(Math.round(p.v)) : K.num(Math.round(p.v)) + ' ' + u) : isTimed(e.q) ? fmtT(p.e) : isBW(e.q) ? p.e + ' reps' : fmtW(p.e) + ' ' + u;
      F.q('.ll-read').textContent = dateText(p.t, { year: 'numeric' }) + ' · ' + vtxt;
      cv.setAttribute('aria-label', (key === 'v' ? 'Volume' : 'Best') + ' over ' + K.plural(pts.length, 'workout') + ', last ' + vtxt);
      if (!st._d) st._d = F.off(K.drag(st, { down: p2 => pickAt(p2.x), move: p2 => pickAt(p2.x), up: () => {} }));
      function pickAt(x) { let best = 0, bd = 1e9; pts.forEach((q2, k) => { const d = Math.abs(X(q2.t) - x); if (d < bd) { bd = d; best = k; } }); if (best !== scrub) { scrub = best; drawChart(); } }
    }

    // ---- out: the note, CSV
    const noteTarget = () => (live && live.ex.some(x => x.s.some(s => s.d)) ? toRow(live, Date.now()) : lastW());
    function intoNote(row) {
      row = row && row.x ? row : view === 'day' ? D.state.w.find(w => w.id === arg) : noteTarget(); if (!row) return;
      const ed = Cade.editor; if (!ed) return;
      if (ed.state.readOnly) { K.toast('The note is read-only', 'error'); return; }            // (a dispatch would still change it)
      const at = ed.state.selection.main.to, t = (at && ed.state.sliceDoc(at - 1, at) !== '\n' ? '\n' : '') + text(row, lib(), unit());
      ed.dispatch({ changes: { from: at, insert: t }, selection: { anchor: at + t.length } });
      K.toast('Workout in the note', 'success');
    }
    function exportCSV() { K.give(new Blob([csv(D.state.w, lib())], { type: 'text/csv' }), 'lift-log-' + K.dayKey() + '.csv'); }
    function setUnit(u) {
      if (u === unit()) return;
      if (live) { const toK = u === 'kg'; live.ex.forEach(x => x.s.forEach(s => { s.w = convW(s.w, live.k, toK); })); live.k = toK ? 1 : 0; saveLive(); }
      P.set('unit', u); render(); F.flash(u === 'kg' ? 'Kilograms' : 'Pounds');
    }

    // ---- taps
    F.on(F.q('.ll-main'), 'click', ev => {
      const b = ev.target.closest('[data-do]'); if (!b || b.disabled) return;
      const i = +b.dataset.i, j = +b.dataset.j, id = b.dataset.id, d = b.dataset.do;
      if (d === 'check') check(i, j); else if (d === 'edit') edit(i, j, b.dataset.f); else if (d === 'addset') addSet(i); else if (d === 'exmenu') exMenu(b, i);
      else if (d === 'info') go('ex', live.ex[i].e);
      else if (d === 'name') { const box = K.el('div', {}); box.innerHTML = '<input class="ck-in" maxlength="40" aria-label="Name" placeholder="Push, Legs, Upper…" autocomplete="off">'; const inp = box.firstChild; inp.value = live.n; F.sheet({ title: 'Name of the workout', node: box, cls: 'll-sheet', buttons: [{ label: 'Note', run: () => { noteSheet('Note', live.m, v => { live.m = v; saveLive(); }); } }, { label: 'Save', go: true, run: () => { live.n = inp.value.trim().slice(0, 40); saveLive(); render(); } }] }); if (!F.touch) inp.focus(); }
      else if (d === 'routine') { const r = D.state.r.find(x => x.id === id); if (r) start(parseX(r.x), r.n); }
      else if (d === 'rmenu') { const r = D.state.r.find(x => x.id === id); F.menu(b, [{ label: 'Rename', icon: 'edit', run: () => renameRoutine(r) }, { label: 'Delete', icon: 'trash', danger: true, run: () => removeRow('r', r, 'Routine deleted') }]); }
      else if (d === 'day') go('day', id); else if (d === 'ex') go('ex', id);
      else if (d === 'pickday') { arg = Object.assign({}, arg, { d: (arg && arg.d) === +b.dataset.d ? null : +b.dataset.d }); render(); }
      else if (d === 'month') { const now = new Date(), m = (arg && arg.m != null ? arg.m : now.getFullYear() * 12 + now.getMonth()) + +b.dataset.d; arg = { m }; render(); }
      else if (d === 'again') { const w = D.state.w.find(x => x.id === id); if (live) { F.flash('Finish the workout at hand first'); return; } if (w) start(parseX(w.x).map(([e, ss]) => [e, ss]), w.n); }
      else if (d === 'correct') { const w = D.state.w.find(x => x.id === id); if (live) { F.flash('Finish the workout at hand first'); return; } live = cleanLive(fromRow(w)); saveLive(); stack = []; view = 'work'; render(true); }
      else if (d === 'asroutine') { const w = D.state.w.find(x => x.id === id); const r = { id: K.uid(), u: Date.now(), o: D.state.r.length, n: w.n || 'Routine', x: packX(parseX(w.x).map(([e, ss]) => [e, ss.filter(s => !s.wu)])) }; if (w.k) r.k = 1; D.state.r.push(r); D.save(); F.snack('Saved as routine “' + r.n + '”', 'Rename', () => renameRoutine(r)); }
      else if (d === 'tonote') intoNote(D.state.w.find(x => x.id === id));
      else if (d === 'delete') { const w = D.state.w.find(x => x.id === id); removeRow('w', w, 'Workout deleted'); back(); }
    });
    F.on(F.q('.ll-main'), 'click', ev => { const b = ev.target.closest('.ll-chartbox .ck-seg button'); if (!b) return; chartKind = [...b.parentNode.children].indexOf(b) ? 'v' : 'e'; scrub = -1; render(); });
    function removeRow(kind, row, said) {
      // by its id: D.state may be a new one since the row was taken (another device or tab)
      if (!row) return; const list = D.state[kind], at = list.findIndex(x => x.id === row.id); if (at < 0) return;
      row = list.splice(at, 1)[0]; D.state.gone[row.id] = Date.now(); D.save(); render();
      F.snack(said, 'Undo', () => { delete D.state.gone[row.id]; if (D.state[kind].some(x => x.id === row.id)) { D.save(); render(); return; } row.u = Date.now(); D.state[kind].splice(Math.min(at, D.state[kind].length), 0, row); if (kind === 'w') D.state.w.sort((a, b) => a.o - b.o); D.save(); render(); });
    }
    function renameRoutine(r) {
      const box = K.el('div', {}); box.innerHTML = '<input class="ck-in" maxlength="40" aria-label="Name" autocomplete="off">'; const inp = box.firstChild; inp.value = r.n;
      F.sheet({ title: 'Rename routine', node: box, cls: 'll-sheet', buttons: [{ label: 'Save', go: true, run: () => { const n = inp.value.trim().slice(0, 40); if (!n) return false; const now = D.state.r.find(x => x.id === r.id); if (!now) return; now.n = n; now.u = Date.now(); D.save(); render(); } }] }); if (!F.touch) { inp.focus(); inp.select(); }
    }
    F.acts({
      add: addExercise, finish, empty: () => start([], ''), back: home, home,
      repeat: () => { const w = lastW(); if (w) start(parseX(w.x), w.n); },
      rminus: () => restBy(-15), rplus: () => restBy(15), rskip: () => { stopRest(); F.say('Rest skipped'); }
    });
    function keys(k) {
      if (view === 'work' && live) {
        if (k === 'Enter') { for (let i = 0; i < live.ex.length; i++) { const j = live.ex[i].s.findIndex(s => !s.d); if (j >= 0) { check(i, j); return true; } } return false; }
        if (k === 'a') { addExercise(); return true; }
      }
      if (k === 'h') { go('hist'); return true; }
      if (view === 'ex' && (k === 'ArrowLeft' || k === 'ArrowRight')) { const n = series(D.state.w, arg, unit(), exOf(arg).q).length; scrub = K.clamp((scrub < 0 ? n - 1 : scrub) + (k === 'ArrowLeft' ? -1 : 1), 0, n - 1); drawChart(); return true; }
      return false;
    }
    F.peek = () => ({ view, arg, live: live && JSON.parse(JSON.stringify(live)), w: D.state.w.map(w => ({ id: w.id, n: w.n, x: w.x, k: w.k })), r: D.state.r.map(r => ({ id: r.id, n: r.n, x: r.x })), c: D.state.c, rest: D.state.rest, unit: unit(), scrub });

    if (live && live.rt && live.rt.end < Date.now()) delete live.rt;
    render(true);
    if (!D.state.w.length && !live) F.coach('Tap Empty workout, add an exercise, log a set');
  }

  Cade.registerWidget({
    name: 'Lift Log',
    description: 'Log workouts set by set between sets: last time’s numbers filled in, one tap logs a set and starts the rest timer, records and history',
    icon: '💪',
    tags: 'gym,workout,strength,weights,sets,reps,exercise,lifting,training,bench,squat,deadlift,rest timer,1rm,records,routine,fitness,log',
    open
  });
})();
