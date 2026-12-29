/* Color Pour — sort the colors: pour the top of one tube onto the same color, or into an empty tube.
 * Every level is made from its number (the same one on every device) and checked by the solver,
 * which also sets the goal and gives the hints. Every sixth level from 18 on hides what is
 * underneath; there is one puzzle a day for everybody.
 * Rules, levels and solver need no page: node txt/widgets/colorpour/colorpour.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;
  const FULL = 4;                                     // units in a tube

  // =========================================================================
  // The game without its looks. A tube is a list of color numbers, bottom first.
  // =========================================================================
  const top = t => t[t.length - 1];
  const run = t => { let n = 0; while (n < t.length && t[t.length - 1 - n] === top(t)) n++; return n; };
  // How many units go from a to b (0: not allowed)
  const flow = (a, b) => (!a.length || b.length >= FULL || (b.length && top(a) !== top(b)) ? 0 : Math.min(run(a), FULL - b.length));
  const done = t => t.length === FULL && run(t) === FULL;
  const solved = tubes => tubes.every(t => !t.length || done(t));

  // The way to the end: best first by moves so far and color changes left, each arrangement
  // of the tubes once whatever their order. → { moves: [[from, to] …] } | { moves: null, sure: true if there is none }
  function solve(tubes, cap) {
    const code = t => t.join(','), key = ts => ts.map(code).sort().join('|');
    const breaks = ts => { let n = 0; for (const t of ts) for (let i = 1; i < t.length; i++) if (t[i] !== t[i - 1]) n++; return n; };
    const apart = ts => { const on = {}; let n = 0; for (const t of ts) for (let i = 0; i < t.length; i++) if (!i || t[i] !== t[i - 1]) { if (on[t[i]]) n++; on[t[i]] = 1; } return n; };   // runs that must still come together
    const seen = new Map(), open = [];                // open[f]: arrangements to look at, best f first
    const put = (f, x) => { (open[f] = open[f] || []).push(x); };
    const h0 = apart(tubes), first = { ts: tubes.map(t => t.slice()), g: 0, up: null, m: null };
    if (solved(tubes)) return { moves: [], sure: true };
    seen.set(key(first.ts), 0); put(h0 * 2 + breaks(tubes), first);
    let left = cap || 20000;
    for (let f = 0; f < open.length; f++) {
      while (open[f] && open[f].length) {
        const s = open[f].pop();
        if (!left--) return { moves: null, sure: false };
        let empty = false, low = f;
        for (let j = 0; j < s.ts.length; j++) {
          const b = s.ts[j];
          if (!b.length) { if (empty) continue; empty = true; }        // one empty tube is like the other
          for (let i = 0; i < s.ts.length; i++) {
            const a = s.ts[i];
            if (i === j || !a.length || done(a)) continue;
            const n = flow(a, b);
            if (!n || (!b.length && run(a) === a.length)) continue;     // moving one color to another empty tube changes nothing
            const ts = s.ts.slice(); ts[i] = a.slice(0, a.length - n); ts[j] = b.concat(a.slice(a.length - n));
            const k = key(ts), g = s.g + 1;
            if (seen.has(k) && seen.get(k) <= g) continue;
            seen.set(k, g);
            const x = { ts, g, up: s, m: [i, j] };
            if (solved(ts)) { const moves = []; for (let y = x; y.up; y = y.up) moves.push(y.m); return { moves: moves.reverse(), sure: true }; }
            const nf = g + apart(ts) * 2 + breaks(ts);
            put(nf, x); if (nf < low) low = nf;
          }
        }
        if (low < f) f = low;
      }
    }
    return { moves: null, sure: true };
  }

  // Colors in level n: more as it goes on, with an easier one now and then.
  const STEPS = [1, 2, 4, 7, 12, 19, 30, 45, 65, 90, 120];
  function colorsOf(n) {
    let c = 1; while (c <= STEPS.length && n >= STEPS[c - 1]) c++;
    return n > 12 && n % 5 === 0 ? Math.max(4, c - 2) : c;
  }
  // → { tubes, par: moves of the solver, colors, veiled }
  function make(seed, colors, veiled) {
    for (let again = 0; ; again++) {
      const r = K.rng(seed + ':' + again), units = [];
      for (let c = 0; c < colors; c++) for (let i = 0; i < FULL; i++) units.push(c);
      r.shuffle(units);
      const names = r.shuffle(Array.from({ length: 12 }, (x, i) => i)), tubes = [];
      for (let i = 0; i < colors; i++) tubes.push(units.slice(i * FULL, (i + 1) * FULL).map(c => names[c]));
      if (tubes.some(done)) continue;                                       // nothing is finished at the start
      tubes.push([], []);
      const s = solve(tubes, 6000);
      if (s.moves) return { tubes, par: s.moves.length, colors, veiled: !!veiled };
    }
  }
  const level = n => make('colorpour:' + n, colorsOf(n), n >= 18 && n % 6 === 0);
  const daily = day => make('colorpour:' + day, 8 + K.rng('pour-size:' + day).int(3), false);
  // Three stars up to goal(par) moves; with the extra tube two at most.
  const goal = par => Math.ceil(par * 1.15) + 1;
  const stars = (moves, par, extra) => (moves <= goal(par) && !extra ? 3 : moves <= Math.ceil(par * 1.5) + 2 ? 2 : 1);

  // What is kept: the level reached, stars and fewest moves of each, the dailies { day: moves }
  function clean(raw) {
    const o = { at: Math.max(1, Math.floor(raw.at) || 1), st: {}, mv: {}, d: {} };
    Object.keys(raw.st || {}).forEach(n => { if (/^\d+$/.test(n)) o.st[n] = K.clamp(raw.st[n] | 0, 1, 3); });
    Object.keys(raw.mv || {}).forEach(n => { if (/^\d+$/.test(n) && raw.mv[n] > 0) o.mv[n] = raw.mv[n] | 0; });
    Object.keys(raw.d || {}).forEach(d => { if (/^\d{4}-\d\d-\d\d$/.test(d) && raw.d[d] > 0) o.d[d] = raw.d[d] | 0; });
    return o;
  }
  function merge(a, b) {
    const o = { at: Math.max(a.at, b.at), st: Object.assign({}, a.st), mv: Object.assign({}, a.mv), d: Object.assign({}, a.d) };
    Object.keys(b.st).forEach(n => { o.st[n] = Math.max(o.st[n] || 0, b.st[n]); });
    Object.keys(b.mv).forEach(n => { o.mv[n] = Math.min(o.mv[n] || 1e9, b.mv[n]); });
    Object.keys(b.d).forEach(n => { o.d[n] = Math.min(o.d[n] || 1e9, b.d[n]); });
    return o;
  }

  const Game = { FULL, flow, run, done, solved, solve, colorsOf, make, level, daily, goal, stars, clean, merge };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('colorpour.css');
  const ID = 'colorpour';

  function open() {
    const today = K.dayKey();
    const F = K.panel({
      id: ID, title: '⚗️ Color Pour', game: true, sound: true, size: [430, 660],
      html: `
        <div class="ck-stats">
          <div class="ck-stat"><span class="ck-k" data-k="what">Level</span><b class="ck-v" data-v="what"></b></div>
          <div class="ck-stat"><span class="ck-k">Moves</span><b class="ck-v" data-v="moves"></b></div>
          <div class="ck-stat"><span class="ck-k">Goal</span><b class="ck-v" data-v="goal"></b></div>
        </div>
        <div class="ck-stage"><canvas class="ck-hold" role="img"></canvas></div>
        <div class="ck-bar">
          <button class="ck-tool" data-act="undo">${K.icon('undo')}Undo</button>
          <button class="ck-tool" data-act="again">${K.icon('restart')}Restart</button>
          <button class="ck-tool" data-act="hint">${K.icon('hint')}Hint</button>
          <button class="ck-tool" data-act="tube">${K.icon('plus')}Tube</button>
        </div>`,
      head: [{ id: 'levels', icon: 'grid', title: 'Levels', run: () => levels() }],
      more: () => [
        G.day ? { label: 'Back to level ' + D.state.at, icon: 'left', run: () => startLevel(D.state.at) } : { label: D.state.d[today] ? 'Daily puzzle: done' : 'Daily puzzle', icon: 'calendar', run: () => startDaily() },
        G.day ? null : { label: 'Skip this level', icon: 'next', off: G.n < D.state.at, run: () => { reach(G.n + 1); startLevel(G.n + 1); } },
        { label: 'Letters on the colors', icon: 'eye', on: !!P.letters, run: () => { P.set('letters', P.letters ? 0 : 1); draw(); } }],
      help: `<p>Tap a tube, then the one to pour into. Color goes onto the <b>same color</b> or into an <b>empty tube</b>.</p>
        <p>You are done when every tube holds a single color.</p>
        <p>Stuck? <b>Tube</b> gives you one more empty tube.</p>`,
      layout, save, back: () => (picked >= 0 ? (pick(-1), true) : false),
      keys(k) {
        if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown') { cursor = near(cursor, k); draw(); return true; }
        if (k === 'Enter' || k === ' ') { if (cursor < 0) cursor = 0; tap(cursor); return true; }
        const act = { u: 'undo', undo: 'undo', r: 'again', h: 'hint', t: 'tube' }[k];
        if (act) { acts[act](); return true; }
        return false;
      }
    });
    if (!F) return;

    const D = F.follow(K.data(ID, { clean, merge }), () => {});
    const P = K.prefs(ID, { letters: 0, game: null });
    const C = F.canvas(F.q('canvas')), L = F.loop(step, false);
    let G = null;                                     // { n | day, tubes, veil, par, moves, past, extra, over }
    let picked = -1, cursor = -1, hinted = null;
    let pose = [], lift = [], pours = [], sparks = [], W = 0;

    // ---- a game
    function setUp(o, was) {
      const start = o.day ? daily(o.day) : level(o.n);
      G = { n: o.n || 0, day: o.day || '', tubes: start.tubes, par: start.par, moves: 0, past: [], extra: 0, over: false,
        veil: start.tubes.map(t => (start.veiled ? Math.max(0, t.length - 1) : 0)) };      // units still hidden, from the bottom
      if (was && Array.isArray(was.past)) { was.past.forEach(m => { if (m === 't') addTube(); else move(m[0], m[1]); }); if (Array.isArray(was.veil) && was.veil.length === G.tubes.length) G.veil = was.veil; }
      picked = -1; hinted = null; pours = []; sparks = []; lift = [];
      F.unsheet(); layout(); hud();
      if (!o.day && o.n <= 2) F.coach('Tap a tube, then the one to pour into'); else F.coach.done();
    }
    const startLevel = n => { setUp({ n }); save(); };
    const startDaily = () => { setUp({ day: today }); save(); };
    function reach(n) { if (n > D.state.at) { D.state.at = n; D.save(); } }
    function save() { if (G && !G.over) P.set('game', { n: G.n, day: G.day, past: G.past.map(m => (m === 't' ? 't' : [m[0], m[1]])), veil: G.veil }); }

    // the rules, applied: → units moved
    function move(i, j) {
      const a = G.tubes[i], b = G.tubes[j];
      if (!a || !b || i === j) return 0;
      const n = Math.min(flow(a, b), a.length - G.veil[i]);           // what is hidden does not flow along
      if (!n) return 0;
      G.past.push([i, j, n]); G.moves++;
      for (let k = 0; k < n; k++) b.push(a.pop());
      G.veil[i] = Math.min(G.veil[i], Math.max(0, a.length - 1));     // the new top shows itself
      return n;
    }
    function addTube() { G.tubes.push([]); G.veil.push(0); G.extra = 1; G.past.push('t'); }

    // ---- what the player does
    function tap(i) {
      if (G.over || i < 0) return;
      settle(i);
      if (picked < 0) { if (G.tubes[i].length && !done(G.tubes[i])) pick(i); else { F.play('bad'); shake(i); } return; }
      if (picked === i) { pick(-1); return; }
      const from = picked, segs = [show(from), show(i)], n = move(from, i);
      if (!n) { if (G.tubes[i].length && !done(G.tubes[i])) pick(i); else { F.play('bad'); shake(i); pick(-1); } return; }
      picked = -1; hinted = null; F.coach.done();
      if (solved(G.tubes)) G.over = true;             // before the pour: with reduced motion it ends at once
      pour(from, i, n, segs); hud(); save();
      F.say(G.moves + ' moves');
      if (G.over) P.set('game', null);
    }
    function pick(i) { settle(i); picked = i; if (i >= 0) { F.play('pick'); F.buzz(6); } L.start(); }
    const acts = {
      undo() {
        if (!G.past.length || G.over) return;
        settle(); const m = G.past.pop();
        if (m === 't') { G.tubes.pop(); G.veil.pop(); G.extra = 0; layout(); }
        else { G.moves--; for (let k = 0; k < m[2]; k++) G.tubes[m[0]].push(G.tubes[m[1]].pop()); }
        picked = -1; hinted = null; F.play('slide'); hud(); save(); L.start();
      },
      again() {
        if (!G.past.length) return;
        const past = G.past, was = { n: G.n, day: G.day }, veil = G.veil;
        setUp(was); save();
        F.snack('Started again', 'Undo', () => { setUp(was, { past, veil }); save(); });
      },
      hint() {
        if (G.over) return;
        settle();
        const s = solve(G.tubes, 20000);
        if (s.moves && s.moves.length) { picked = -1; hinted = s.moves[0]; F.play('tap'); F.say('Pour tube ' + (hinted[0] + 1) + ' into tube ' + (hinted[1] + 1)); L.start(); }
        else if (G.past.length) F.snack('No way out from here', 'Undo', acts.undo);
      },
      tube() { if (G.extra || G.over) return; settle(); addTube(); F.play('go'); layout(); hud(); save(); }
    };
    F.acts(acts);
    F.off(K.drag(C.el, {
      down(p) { p.i = at(p.x, p.y); return p.i >= 0; },
      up(p) {
        cursor = -1;
        const j = at(p.x, p.y);
        if (!p.moved || j === p.i) { tap(p.i); return; }
        if (j >= 0 && G.tubes[p.i].length) { settle(p.i); picked = p.i; tap(j); }        // dragged from one to the other
      },
      cancel() {}
    }));

    function won() {
      const s = stars(G.moves, G.par, G.extra), next = [{ label: 'Next', go: true, icon: 'next', run: () => { startLevel(G.n + 1); return false; } }];
      if (G.day) {
        const best = D.state.d[G.day], better = !best || G.moves < best;
        if (better) { D.state.d[G.day] = G.moves; D.save(); }
        K.daily(ID, D.state.d[G.day] + ' moves', { day: G.day });
        F.result({ title: 'Daily solved', stars: s, rows: [['Moves', G.moves, better && !!best], ['Streak', K.plural(K.streak(D.state.d, today).cur, 'day')]], party: true, buttons: [{ label: 'Share', icon: 'share', run: () => { K.share({ text: 'Color Pour ' + G.day + ': ' + G.moves + ' moves ' + '★'.repeat(s) + '☆'.repeat(3 - s) }); return false; } }, { label: 'Levels', go: true, run: () => startLevel(D.state.at) }] });
      } else {
        const best = D.state.mv[G.n], better = !best || G.moves < best;
        if (better) D.state.mv[G.n] = G.moves;
        D.state.st[G.n] = Math.max(D.state.st[G.n] || 0, s); D.save(); reach(G.n + 1);
        F.result({ title: 'Level ' + G.n + ' solved', stars: s, rows: [['Moves', G.moves, better && !!best], ['Goal', goal(G.par)]], party: s === 3, buttons: [{ label: 'Again', icon: 'restart', run: () => { startLevel(G.n); return false; } }].concat(next) });
      }
      F.play('win');
    }

    function levels() {
      const at = D.state.at, end = Math.max(30, Math.ceil((at + 10) / 5) * 5);
      const s = F.sheet({ title: 'Levels', html: '<div class="ck-cells">' + Array.from({ length: end }, (x, i) => i + 1).map(n => {
        const st = D.state.st[n], locked = n > at;
        return `<button class="ck-cell${st ? ' done' : ''}" data-n="${n}"${n === G.n ? ' aria-current="true"' : ''}${locked ? ' disabled' : ''} aria-label="Level ${n}">${n}${st ? K.stars(st) : locked ? K.icon('lock') : ''}</button>`;
      }).join('') + '</div>' });
      s.body.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b) startLevel(+b.dataset.n); });
      const here = s.q('[aria-current]') || s.q('[data-n="' + at + '"]');
      if (here) here.scrollIntoView({ block: 'center' });
    }

    function hud() {
      F.q('[data-k="what"]').textContent = G.day ? 'Daily' : 'Level';
      F.q('[data-v="what"]').textContent = G.day ? new Date(G.day + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : G.n;
      F.q('[data-v="moves"]').textContent = G.moves;
      F.q('[data-v="goal"]').textContent = goal(G.par);
      F.q('[data-act="undo"]').disabled = !G.past.length;
      F.q('[data-act="again"]').disabled = !G.past.length;
      F.q('[data-act="tube"]').disabled = !!G.extra;
      C.el.setAttribute('aria-label', G.tubes.map((t, i) => 'Tube ' + (i + 1) + ': ' + (t.length ? t.map((c, k) => (k < G.veil[i] ? 'hidden' : 'ABCDEFGHIJKL'[c])).join(' ') : 'empty')).join('. '));
    }

    // ---- where the tubes stand: as many rows as make them largest
    function layout() {
      if (!G) return;
      const st = F.q('.ck-stage'), w = st.clientWidth, h = st.clientHeight, n = G.tubes.length;
      if (!w || !h) return;
      C.size(w, h);
      let best = 0, rows = 1;
      for (let r = 1; r <= 4; r++) { const u = Math.min(w / (Math.ceil(n / r) * 1.42 + 0.1), h / (r * (TALL + 1.05)), 54); if (u > best) { best = u; rows = r; } }
      W = best;
      const pitch = Math.min(W * 1.9, w / Math.ceil(n / rows)), deep = Math.min(W * (TALL + 1.5), h / rows);
      pose = [];
      for (let r = 0, i = 0; r < rows; r++) {
        const m = Math.floor(n / rows) + (r < n % rows ? 1 : 0);
        for (let c = 0; c < m; c++, i++) pose.push({ x: w / 2 + (c - (m - 1) / 2) * pitch, y: h / 2 + (r - (rows - 1) / 2) * deep + W * (TALL + 0.35) / 2, r, pitch, deep });
      }
      draw();
    }
    const at = (x, y) => pose.findIndex(p => Math.abs(x - p.x) <= p.pitch / 2 && y <= p.y + W * 0.4 && y >= p.y + W * 0.4 - p.deep);
    function near(i, k) {
      if (i < 0) return 0;
      const p = pose[i], go = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      let best = i, d = 1e9;
      pose.forEach((q, j) => { const dx = (q.x - p.x) * (go[0] || 0), dy = (q.r - p.r) * (go[1] || 0); if (j === i || (go[0] ? q.r !== p.r || dx <= 0 : dy !== 1)) return; const e = go[0] ? dx : Math.abs(q.x - p.x); if (e < d) { d = e; best = j; } });
      return best;
    }

    // ---- moving pictures. A tube is drawn from pieces { c, h: height in units, v: hidden }
    const TALLU = 0.86;                               // height of a unit, in widths of a tube
    function show(i) { const out = [], v = G.veil[i]; G.tubes[i].forEach((c, k) => { const l = out[out.length - 1], hid = k < v; if (l && l.c === c && !l.v && !hid) l.h++; else out.push({ c, h: 1, v: hid }); }); return out; }
    function pour(i, j, n, segs) {
      const last = segs[0][segs[0].length - 1], c = last.c, to = segs[1];
      if (!to.length || to[to.length - 1].c !== c || to[to.length - 1].v) to.push({ c, h: 0 });
      const p = { i, j, c, n, t: 0, a: segs[0], b: to, a0: last.h, b0: to[to.length - 1].h, fast: 1, run: 0.13 * n + 0.1, y0: lift[i] || 0 };
      lift[i] = 0; pours.push(p);
      if (K.still()) { finish(p); draw(); return; }
      L.start();
    }
    function finish(p) {
      const k = pours.indexOf(p); if (k < 0) return;
      pours.splice(k, 1);
      if (done(G.tubes[p.j])) { F.play('clear'); F.buzz(14); sparkle(p.j); }
      if (G.over && !pours.length) F.later(() => { if (G.over) won(); }, 420);
    }
    // Tapping on while something pours: what that tube is part of is done at once.
    function settle(i) { pours.slice().forEach(p => { if (i == null || p.i === i || p.j === i) finish(p); }); }
    const shakes = {};
    function shake(i) { if (!K.still()) { shakes[i] = 0.3; L.start(); } }
    function sparkle(i) { if (K.still()) return; const p = pose[i]; for (let k = 0; k < 14; k++) sparks.push({ x: p.x + (Math.random() - 0.5) * W, y: p.y - W * (TALL - 0.1), vx: (Math.random() - 0.5) * 160, vy: -60 - Math.random() * 130, t: 0.7, c: K.hues[G.tubes[i][0]] }); L.start(); }

    const IN = 0.2, OUT = 0.2, ease = k => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
    function step(dt) {
      let busy = false;
      pours.slice().forEach(p => { const was = p.t; p.t += dt; if (was < IN && p.t >= IN) F.play('pour'); if (p.t >= IN + p.run + OUT) finish(p); else busy = true; });
      G.tubes.forEach((t, i) => { const want = i === picked ? 1 : 0, now = lift[i] || 0; if (Math.abs(want - now) > 0.01) { lift[i] = K.still() ? want : now + (want - now) * Math.min(1, dt * 18); busy = true; } else lift[i] = want; });
      Object.keys(shakes).forEach(i => { shakes[i] -= dt; if (shakes[i] <= 0) delete shakes[i]; else busy = true; });
      sparks = sparks.filter(s => { s.t -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 420 * dt; return s.t > 0; });
      if (sparks.length || hinted) busy = true;
      draw();
      if (!busy) L.stop();
    }
    F.onTheme(() => draw());

    const TILT = h => Math.atan2(TALL - 0.12 - h * TALLU, 0.5);          // so far that the liquid reaches the lip
    function draw() {
      if (!G || !W) return;
      const g = C.clear(), col = K.colors(), src = {}, dst = {};
      pours.forEach(p => { src[p.i] = p; dst[p.j] = p; });
      G.tubes.forEach((t, i) => { if (!src[i]) tube(g, col, i, dst[i] ? into(dst[i]) : show(i), pose[i].x + (shakes[i] ? Math.sin(shakes[i] * 60) * 3 : 0), pose[i].y - (lift[i] || 0) * W * 0.42, 0, dst[i]); });
      pours.forEach(p => {
        const a = pose[p.i], b = pose[p.j], side = b.x > C.w / 2 ? 1 : -1;      // it leans over from the side with more room
        const out = K.clamp((p.t - IN) / p.run, 0, 1), left = p.a.map(s => Object.assign({}, s)), l = left[left.length - 1];
        l.h = Math.max(0, p.a0 - p.n * out);
        const below = left.slice(0, -1).reduce((s, x) => s + x.h, 0), ang = TILT(below + l.h) * side;
        const lip = { x: b.x - side * W * 0.1, y: b.y - W * (TALL + 0.22) };
        // the axis at the bottom of the tube, so that its lip is where the stream starts
        const s = Math.sin(ang), c = Math.cos(ang), px = side * W / 2, py = -W * TALL;
        const goal2 = { x: lip.x - (px * c - py * s), y: lip.y - (px * s + py * c) };
        const k = p.t < IN ? ease(p.t / IN) : p.t > IN + p.run ? 1 - ease((p.t - IN - p.run) / OUT) : 1;
        const y0 = a.y - p.y0 * W * 0.42 * (p.t < IN ? 1 : 0);
        if (out > 0 && out < 1) { g.fillStyle = K.hues[p.c]; g.fillRect(lip.x - W * 0.07 + side * W * 0.03, lip.y, W * 0.14, W * 0.5); }
        tube(g, col, p.i, left, a.x + (goal2.x - a.x) * k, y0 + (goal2.y - y0) * k, ang * k, null);
      });
      sparks.forEach(s => { g.globalAlpha = Math.min(1, s.t * 2.5); g.fillStyle = s.c; g.beginPath(); g.arc(s.x, s.y, 2.4, 0, 7); g.fill(); }); g.globalAlpha = 1;
    }
    const into = p => { const out = K.clamp((p.t - IN) / p.run, 0, 1), b = p.b.map(s => Object.assign({}, s)); b[b.length - 1].h = p.b0 + p.n * out; return b; };
    function glass(g, w, tall) { const r = w * 0.46; g.beginPath(); g.moveTo(-w / 2, -tall); g.lineTo(-w / 2, -r); g.quadraticCurveTo(-w / 2, 0, 0, 0); g.quadraticCurveTo(w / 2, 0, w / 2, -r); g.lineTo(w / 2, -tall); }
    function tube(g, col, i, segs, x, y, ang, stream) {
      const w = W, tall = W * TALL, inn = w - 5, tan = Math.tan(ang), full = done(G.tubes[i]) && !stream;
      g.save(); g.translate(x, y); g.rotate(ang);
      glass(g, w, tall); g.fillStyle = K.alpha(col.text, col.dark ? 0.07 : 0.045); g.fill();
      g.save(); g.translate(0, -2.5); glass(g, inn, tall - 2); g.clip();
      let h = 0;
      segs.forEach((s, k) => {
        const y0 = -h * w * TALLU, y1 = -(h + s.h) * w * TALLU, e = inn / 2 + 1, lean = e * tan;
        g.fillStyle = s.v ? (col.dark ? '#4a4d50' : '#c3c8c8') : K.hues[s.c];
        g.beginPath(); g.moveTo(-e, (k ? y0 + lean : tall) + 0.6); g.lineTo(e, (k ? y0 - lean : tall) + 0.6); g.lineTo(e, y1 - lean); g.lineTo(-e, y1 + lean); g.closePath(); g.fill();
        if (s.h > 0.05) { g.strokeStyle = K.alpha('#ffffff', k === segs.length - 1 ? 0.42 : 0.16); g.lineWidth = Math.max(1, w * 0.035); g.beginPath(); g.moveTo(-e, y1 + lean + 1); g.lineTo(e, y1 - lean + 1); g.stroke(); }
        if (!ang && (P.letters || s.v)) { g.fillStyle = s.v ? K.alpha(col.dark ? '#ffffff' : '#000000', 0.42) : 'rgba(0,0,0,.52)'; g.font = '700 ' + Math.round(w * 0.42) + 'px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let u = 0; u < Math.round(s.h); u++) g.fillText(s.v ? '?' : 'ABCDEFGHIJKL'[s.c], 0, y0 - (u + 0.5) * w * TALLU + 1); }
        h += s.h;
      });
      if (stream && stream.t > IN && stream.t < IN + stream.run) { g.fillStyle = K.hues[stream.c]; g.fillRect(-w * 0.07, -tall, w * 0.14, tall - h * w * TALLU + 2); }
      // the light on the glass
      g.fillStyle = 'rgba(255,255,255,.2)'; K.rr(g, -inn * 0.36, -tall * 0.9, inn * 0.12, tall * 0.68, inn * 0.06); g.fill();
      g.restore();
      const mark = i === picked || i === cursor || (hinted && (i === hinted[0] || i === hinted[1])), beat = hinted && !K.still() ? 0.62 + 0.38 * Math.sin(performance.now() / 160) : 1;
      g.strokeStyle = mark ? K.alpha(col.accent, beat) : K.alpha(col.text, col.dark ? 0.42 : 0.34); g.lineWidth = mark ? 3 : 2; g.lineJoin = 'round';
      glass(g, w, tall); g.stroke();
      K.rr(g, -w * 0.58, -tall - w * 0.06, w * 1.16, w * 0.13, w * 0.065); g.fillStyle = mark ? K.alpha(col.accent, beat) : K.mix(col.surface, col.text, col.dark ? 0.42 : 0.34); g.fill();
      if (full) { K.rr(g, -w * 0.36, -tall - w * 0.3, w * 0.72, w * 0.36, w * 0.09); g.fillStyle = col.dark ? '#b98f63' : '#c79a6b'; g.fill(); g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(-w * 0.36, -tall - w * 0.06, w * 0.72, w * 0.06); }
      if (hinted && !ang && (i === hinted[0] || i === hinted[1])) { g.fillStyle = K.alpha(col.accent, beat); const u = -tall - w * 0.42, s = i === hinted[0] ? -1 : 1; g.beginPath(); g.moveTo(-w * 0.17, u - s * w * 0.1); g.lineTo(w * 0.17, u - s * w * 0.1); g.lineTo(0, u + s * w * 0.12); g.closePath(); g.fill(); }
      g.restore();
    }

    F.peek = () => ({ G, picked, hinted, busy: pours.length, at: i => { const r = C.el.getBoundingClientRect(); return [r.left + pose[i].x, r.top + pose[i].y - W * 2]; } });   // for tests

    // ---- go on where it was left
    const was = P.game;
    if (was && was.day && was.day === today) setUp({ day: today }, was); else if (was && was.n > 0 && was.n <= D.state.at) setUp({ n: was.n }, was); else setUp({ n: D.state.at });
  }
  const TALL = 4.0;                                   // height of a tube, in widths

  Cade.registerWidget({
    name: 'Color Pour',
    description: 'Pour the tubes until every one holds a single color — levels without end, a daily and hints',
    icon: '⚗️',
    tags: 'game,puzzle,water sort,liquid,tubes,colors,sort,pour,daily,levels,relax',
    open
  });
})();
