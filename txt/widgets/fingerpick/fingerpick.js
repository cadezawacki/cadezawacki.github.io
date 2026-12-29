/* Finger Chooser — everybody puts a finger on the screen, and the phone chooses: one (or two, three),
 * an order, or teams. The rules (who is down, when the countdown runs, a fair choice) need no page and are
 * tested in node: fingerpick.test.js. Several fingers come as touch events, which iOS does not take away
 * for its own gestures as it does pointer events. A mouse puts fingers down by clicking. */
(function () {
  'use strict';
  const K = typeof window !== 'undefined' && window.CadeKit ? window.CadeKit : require('../../core/widget-kit.js');

  // =========================================================================
  // Rules
  // =========================================================================
  const WAIT = 2000, COUNT = 1500, MAX = 10;
  const COLORS = ['#ff5a5f', '#ffb400', '#3ec46d', '#2fa8ff', '#a66cff', '#ff7ac6', '#00c2b8', '#ff8a3d', '#b5d933', '#6c7bff'];
  const NAMES = ['red', 'yellow', 'green', 'blue', 'purple', 'pink', 'teal', 'orange', 'lime', 'indigo'];
  const TEAMS = ['#ff5a5f', '#2fa8ff', '#3ec46d', '#ffb400'], TEAMNAMES = ['red', 'blue', 'green', 'yellow'], LETTERS = ['A', 'B', 'C', 'D'];

  // a fair whole number below n: 32 random bits from the system, numbers past the last whole multiple of n thrown away
  function fair(n, bits) {
    bits = bits || (() => { const a = new Uint32Array(1); (typeof crypto !== 'undefined' ? crypto : require('crypto').webcrypto).getRandomValues(a); return a[0]; });
    const lim = Math.floor(0x100000000 / n) * n;
    for (;;) { const x = bits(); if (x < lim) return x % n; }
  }
  function shuffle(list, bits) { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = fair(i + 1, bits); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  const clean = p => {                                     // what is kept: the mode, and how many for each
    p = p && typeof p === 'object' ? p : {};
    return { mode: ['one', 'order', 'teams'].includes(p.mode) ? p.mode : 'one', k: K.clamp(p.k | 0 || 1, 1, 3), t: K.clamp(p.t | 0 || 2, 2, 4) };
  };
  const need = m => m.mode === 'one' ? m.k + 1 : m.mode === 'teams' ? Math.max(2, m.t) : 2;     // fingers needed for a choice

  // choose for the fingers: { win: [ids] } | { rank: { id: 1… } } | { team: { id: 0… } }
  function choose(ids, m, bits) {
    const s = shuffle(ids, bits);
    if (m.mode === 'one') return { win: s.slice(0, Math.min(m.k, ids.length - 1)) };
    if (m.mode === 'order') { const rank = {}; s.forEach((id, i) => { rank[id] = i + 1; }); return { rank }; }
    const team = {}, order = shuffle([...Array(m.t).keys()], bits);       // dealt in turn: sizes differ by one at most, which team is short is random
    s.forEach((id, i) => { team[id] = order[i % m.t]; });
    return { team };
  }

  // the surface: fingers down, and when what happens next
  //   phase: 'idle' nobody · 'wait' fingers, quiet time running · 'count' the ring runs around · 'done' the choice shows
  function fresh(m) { return { m: clean(m), fingers: [], phase: 'idle', since: 0, shown: null, result: null, at: 0 }; }
  function free(S) { const used = S.fingers.map(f => f.c); for (let c = 0; c < MAX; c++) if (!used.includes(c)) return c; return 0; }
  function changed(S, now) {
    const n = S.fingers.length;
    if (S.phase === 'done' && n === 0) return;             // the choice stays after the fingers go
    if (S.phase === 'done') { S.shown = null; S.result = null; }
    S.phase = n ? 'wait' : 'idle'; S.since = now;
  }
  function add(S, id, x, y, now) {
    if (S.fingers.some(f => f.id === id)) return move(S, id, x, y);
    if (S.fingers.length >= MAX) return null;
    if (S.phase === 'done') { S.shown = null; S.result = null; S.phase = 'idle'; S.fingers.forEach(f => { f.c = -1; }); S.fingers.forEach(f => { f.c = free(S); }); }
    const f = { id, x, y, c: free(S), born: now };
    S.fingers.push(f); changed(S, now);
    return f;
  }
  function move(S, id, x, y) { const f = S.fingers.find(f => f.id === id); if (f) { f.x = x; f.y = y; } return f || null; }
  function lift(S, id, now) {
    const i = S.fingers.findIndex(f => f.id === id);
    if (i < 0) return false;
    S.fingers.splice(i, 1);
    if (S.phase !== 'done') changed(S, now);
    return true;
  }
  function cancel(S) { S.fingers = []; if (S.phase !== 'done') { S.phase = 'idle'; } }
  function ready(S) { return S.fingers.length >= need(S.m); }
  // time goes on; says what happened: 'count' (the ring starts running) or 'chosen'
  function tick(S, now, bits) {
    if (S.phase === 'wait' && ready(S) && now - S.since >= WAIT) { S.phase = 'count'; S.since = now; return 'count'; }
    if (S.phase === 'count' && now - S.since >= COUNT) return decide(S, now, bits);
    return null;
  }
  function hurry(S, now) { if ((S.phase === 'wait' || S.phase === 'count') && ready(S)) { if (S.phase === 'wait') { S.phase = 'count'; S.since = now; } return true; } return false; }
  function decide(S, now, bits) {
    S.result = choose(S.fingers.map(f => f.id), S.m, bits);
    S.shown = S.fingers.map(f => ({ id: f.id, x: f.x, y: f.y, c: f.c, born: f.born }));
    S.phase = 'done'; S.since = now; S.at = now;
    return 'chosen';
  }
  function mode(S, m, now) { S.m = clean(Object.assign({}, S.m, m)); if (S.phase !== 'done') changed(S, now); }

  const api = { WAIT, COUNT, MAX, COLORS, NAMES, TEAMS, fair, shuffle, clean, need, choose, fresh, add, move, lift, cancel, ready, tick, hurry, decide, mode };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('fingerpick.css');
  const ID = 'fingerpick';
  const label = m => m.mode === 'one' ? (m.k === 1 ? 'Pick one' : 'Pick ' + m.k) : m.mode === 'order' ? 'Order' : m.t + ' teams';

  function open() {
    const F = K.panel({
      id: ID, title: '☝️ Finger Chooser', game: true, sound: true, size: [420, 640],
      html: `
        <div class="ck-stage fp-stage"><canvas role="img" aria-label="Surface for fingers"></canvas></div>
        <div class="ck-bar fp-modes" role="group" aria-label="What to choose">
          <button class="ck-tool" data-act="one" aria-label="Pick one; tap again for two or three">${K.icon('star')}<span>Pick one</span></button>
          <button class="ck-tool" data-act="order" aria-label="An order">${K.icon('list')}<span>Order</span></button>
          <button class="ck-tool" data-act="teams" aria-label="Teams; tap again for more teams">${K.icon('grid')}<span>2 teams</span></button>
        </div>`,
      help: `<p>Everyone puts a finger on the screen and keeps it there.</p>
        <p>When no finger comes or goes for two seconds, a ring runs around each finger, then the choice comes.</p>
        <p><b>Pick one</b> chooses one; tap it again to pick two or three.</p>
        <p><b>Order</b> numbers everyone. <b>Teams</b> makes two, three or four teams.</p>
        <p>With a mouse, click to put fingers down, click one to take it away, <kbd>Space</kbd> to choose.</p>`,
      layout, pause: () => { cancel(S); L.start(); }, resume: () => L.start(),
      keys(k) {
        if (k === ' ' || k === 'Enter') { now_(); return true; }
        if (k === '1') { acts.one(); return true; }
        if (k === '2') { acts.order(); return true; }
        if (k === '3') { acts.teams(); return true; }
        if (k === 'Delete' || k === 'Backspace') { cancel(S); S.phase = 'idle'; S.shown = null; S.result = null; L.start(); return true; }
        return false;
      }
    });
    if (!F) return;

    const P = K.prefs(ID, { mode: 'one', k: 1, t: 2 });
    const S = fresh(P), C = F.canvas(F.q('canvas')), L = F.loop(frame, false), stage = F.q('.fp-stage');
    let ring = 44, last = { count: -1 }, gone = [], mice = 0;
    const T = () => performance.now();

    function bar() {
      ['one', 'order', 'teams'].forEach(m => {
        const b = F.q(`[data-act="${m}"]`), on = S.m.mode === m;
        b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
        if (m === 'one') b.querySelector('span').textContent = on ? label(S.m) : 'Pick one';
        if (m === 'teams') b.querySelector('span').textContent = S.m.t + ' teams';
      });
    }
    function setMode(m) {
      const was = S.m;
      if (was.mode === m.mode && m.mode === 'one') m.k = was.k % 3 + 1;
      if (was.mode === m.mode && m.mode === 'teams') m.t = was.t === 4 ? 2 : was.t + 1;
      mode(S, m, T()); P.set('mode', S.m.mode); P.set('k', S.m.k); P.set('t', S.m.t);
      bar(); F.play('tap'); F.say(label(S.m)); L.start();
    }
    const acts = { one: () => setMode({ mode: 'one' }), order: () => setMode({ mode: 'order' }), teams: () => setMode({ mode: 'teams' }) };
    F.acts(acts);

    // ---- fingers: touch events, several at once
    const at = e => { const r = C.el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    function down(e) {
      e.preventDefault();
      const now = T();
      for (const t of e.changedTouches) { const [x, y] = at(t); if (add(S, 't' + t.identifier, x, y, now)) { F.play('pick', { up: S.fingers.length }); F.buzz(6); } }
      L.start();
    }
    function moved(e) { e.preventDefault(); for (const t of e.changedTouches) { const [x, y] = at(t); move(S, 't' + t.identifier, x, y); } L.start(); }
    function up(e) {
      e.preventDefault();
      const now = T();
      for (const t of e.changedTouches) { const f = S.fingers.find(f => f.id === 't' + t.identifier); if (f) gone.push({ x: f.x, y: f.y, c: f.c, t: now }); lift(S, 't' + t.identifier, now); }
      // touches the system dropped without saying so: whatever is not down any more goes
      const live = new Set([...e.touches].map(t => 't' + t.identifier));
      S.fingers.filter(f => f.id[0] === 't' && !live.has(f.id)).forEach(f => lift(S, f.id, now));
      L.start();
    }
    function lost(e) { e.preventDefault(); cancel(S); L.start(); }        // the system took the fingers: start again quietly
    const o = { passive: false };
    stage.addEventListener('touchstart', down, o); stage.addEventListener('touchmove', moved, o);
    stage.addEventListener('touchend', up, o); stage.addEventListener('touchcancel', lost, o);
    F.off(() => { stage.removeEventListener('touchstart', down, o); stage.removeEventListener('touchmove', moved, o); stage.removeEventListener('touchend', up, o); stage.removeEventListener('touchcancel', lost, o); });
    // ---- a mouse: a click puts a finger down, a click on one takes it away
    function click(e) {
      if (e.button !== 0) return;
      e.preventDefault();
      if (S.phase === 'done') S.fingers = S.fingers.filter(f => f.id[0] !== 'm');     // after a choice, a click starts a new round
      const [x, y] = at(e), now = T(), hit = S.fingers.find(f => f.id[0] === 'm' && Math.hypot(f.x - x, f.y - y) < ring * 1.1);
      if (hit && S.phase !== 'done') { gone.push({ x: hit.x, y: hit.y, c: hit.c, t: now }); lift(S, hit.id, now); F.play('put'); }
      else if (add(S, 'm' + (mice++), x, y, now)) F.play('pick', { up: S.fingers.length });
      L.start();
    }
    stage.addEventListener('mousedown', click);
    F.off(() => stage.removeEventListener('mousedown', click));

    function now_() {
      if (hurry(S, T())) { L.start(); return; }
      if (S.fingers.length && !ready(S)) { F.flash(need(S.m) + ' fingers or more'); F.play('bad'); }
    }

    // ---- time
    function frame() {
      const now = T(), e = tick(S, now);
      if (e === 'count') { last.count = -1; F.buzz(4); }
      if (S.phase === 'count') { const n = Math.floor((now - S.since) / 500); if (n !== last.count && n < 3) { last.count = n; F.play('tick', { up: n * 2 }); } }
      if (e === 'chosen') chosen();
      gone = gone.filter(g => now - g.t < 300);
      draw(now);
      const busy = (S.phase === 'wait' && (ready(S) || S.fingers.some(f => now - f.born < 400))) || S.phase === 'count' || gone.length || (S.phase === 'done' && now - S.at < 1800);
      if (!busy) L.stop();             // still: nobody down, or the choice has settled
    }
    function chosen() {
      const r = S.result, of = id => S.shown.find(f => f.id === id);
      F.play('win'); F.buzz(40);
      if (r.win) F.say((r.win.length > 1 ? 'Chosen: ' : 'Chosen: the ') + r.win.map(id => NAMES[of(id).c]).join(', ') + (r.win.length > 1 ? ' fingers' : ' finger'));
      else if (r.rank) F.say('Order: ' + S.shown.slice().sort((a, b) => r.rank[a.id] - r.rank[b.id]).map(f => NAMES[f.c]).join(', '));
      else F.say(S.m.t + ' teams: ' + [...Array(S.m.t).keys()].map(t => 'team ' + LETTERS[t] + ': ' + S.shown.filter(f => r.team[f.id] === t).map(f => NAMES[f.c]).join(' and ')).join('; '));
      C.el.setAttribute('aria-label', 'The choice is made');
    }

    // ---- the looks
    function layout() {
      const w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      C.size(w, h); ring = K.clamp(Math.min(w, h) * 0.105, 32, 50); draw(T());
    }
    F.onTheme(() => draw(T()));
    const ease = x => 1 - Math.pow(1 - K.clamp(x, 0, 1), 3), back = x => { x = K.clamp(x, 0, 1); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
    function glow(g, x, y, r, c, a) {
      const gr = g.createRadialGradient(x, y, r * 0.55, x, y, r * 1.9);
      gr.addColorStop(0, K.alpha(c, 0.42 * a)); gr.addColorStop(1, K.alpha(c, 0));
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 1.9, 0, 7); g.fill();
    }
    function circle(g, x, y, r, c, a, fill) {
      if (!(r > 6) || a <= 0) return;
      glow(g, x, y, r, c, a);
      g.globalAlpha = a;
      g.fillStyle = K.alpha(c, fill == null ? 0.16 : fill); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.lineWidth = Math.max(5, r * 0.15); g.strokeStyle = c; g.beginPath(); g.arc(x, y, r - g.lineWidth / 2, 0, 7); g.stroke();
      g.globalAlpha = 1;
    }
    function text(g, s, x, y, size, c, col) { g.font = '700 ' + size + 'px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(s, x, y + size * 0.04); }
    function draw(now) {
      const g = C.clear(), col = K.colors(), w = C.w, h = C.h, still = K.still();
      g.fillStyle = col.dark ? K.mix(col.surface, '#000000', 0.25) : K.mix(col.surface, col.text, 0.03); g.fillRect(0, 0, w, h);
      const t = now / 1000;
      if (S.phase === 'done' && S.shown) return result(g, col, now);
      if (!S.fingers.length) {
        text(g, 'Everyone puts a finger here', w / 2, h / 2, Math.min(22, w / 16), K.alpha(col.text, 0.55), col);
        g.setLineDash([4, 7]); g.strokeStyle = K.alpha(col.text, 0.2); g.lineWidth = 2; g.beginPath(); g.arc(w / 2, h / 2 + ring + 40, ring * 0.8, 0, 7); g.stroke(); g.setLineDash([]);
      } else if (!ready(S)) {
        const n = need(S.m) - S.fingers.length;
        text(g, n === 1 ? 'One more finger' : n + ' more fingers', w / 2, 34, 16, K.alpha(col.text, 0.55), col);
      }
      gone.forEach(f => { const k = (now - f.t) / 300; circle(g, f.x, f.y, ring * (1 + k * 0.3), COLORS[f.c], 1 - k); });
      S.fingers.forEach((f, i) => {
        const age = (now - f.born) / 280, s = still ? 1 : back(age), breathe = still ? 1 : 1 + Math.sin(t * 3.2 + i * 1.7) * 0.035, r = ring * s * breathe, c = COLORS[f.c];
        circle(g, f.x, f.y, r, c, Math.min(1, age * 2));
        if (S.phase === 'count') {                       // the ring that runs around
          const k = K.clamp((now - S.since) / COUNT, 0, 1), a0 = -Math.PI / 2 + (still ? 0 : t * 2.2);
          g.lineCap = 'round'; g.lineWidth = 5; g.strokeStyle = K.alpha(col.dark ? '#ffffff' : col.text, 0.85);
          g.beginPath(); g.arc(f.x, f.y, r + 13, a0, a0 + Math.max(0.05, k) * Math.PI * 2); g.stroke(); g.lineCap = 'butt';
        }
      });
    }
    function result(g, col, now) {
      const r = S.result, k = still2(now - S.at), w = C.w, h = C.h, t = now / 1000;
      if (r.win) {
        const win = S.shown.filter(f => r.win.includes(f.id)), lose = S.shown.filter(f => !r.win.includes(f.id));
        if (win.length === 1) {                         // the one fills the screen with its color
          const f = win[0], far = Math.max(Math.hypot(f.x, f.y), Math.hypot(w - f.x, f.y), Math.hypot(f.x, h - f.y), Math.hypot(w - f.x, h - f.y));
          const q = K.clamp(k(60, 760), 0, 1), e = q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2;     // slow out of the finger, slow at the edges
          glow(g, f.x, f.y, ring * 1.3, COLORS[f.c], 1 - e);
          g.fillStyle = COLORS[f.c]; g.beginPath(); g.arc(f.x, f.y, ring + (far - ring) * e, 0, 7); g.fill();
        } else { g.fillStyle = 'rgba(0,0,0,' + (0.45 * ease(k(100, 500))) + ')'; g.fillRect(0, 0, w, h); }
        lose.forEach(f => { const e = ease(k(0, 350)); if (e < 1) circle(g, f.x, f.y, ring * (1 - e * 0.5), COLORS[f.c], 1 - e); });
        win.forEach((f, i) => {
          const e = back(k(100, 500)), pulse = 1 + Math.sin(t * 2.4 + i) * 0.03, R = ring * (1 + 0.35 * e) * pulse;
          if (win.length === 1) { g.globalAlpha = ease(k(0, 250)); g.lineWidth = 7; g.strokeStyle = '#ffffff'; g.beginPath(); g.arc(f.x, f.y, R, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,255,255,.22)'; g.fill(); g.globalAlpha = 1; }
          else circle(g, f.x, f.y, R, COLORS[f.c], 1, 0.35);
          check(g, f.x, f.y, R * 0.42, '#ffffff', ease(k(250, 550)));
        });
      } else if (r.rank) {
        S.shown.forEach(f => {
          const n = r.rank[f.id], e = back(k(n * 120, n * 120 + 380)), R = ring * (n === 1 ? 1.25 : 1) * (0.85 + 0.15 * e);
          circle(g, f.x, f.y, R, COLORS[f.c], 1, 0.3);
          g.globalAlpha = ease(k(n * 120, n * 120 + 200)); text(g, String(n), f.x, f.y, R * 0.95 * (0.6 + 0.4 * e), col.dark ? '#ffffff' : K.mix(COLORS[f.c], '#000000', 0.45), col); g.globalAlpha = 1;
        });
      } else {
        S.shown.forEach(f => {
          const tm = r.team[f.id], e = ease(k(tm * 90, tm * 90 + 420)), c = K.mix(COLORS[f.c], TEAMS[tm], e);
          circle(g, f.x, f.y, ring * (1 + 0.12 * back(k(tm * 90, tm * 90 + 420))), c, 1, 0.3);
          g.globalAlpha = e; text(g, LETTERS[tm], f.x, f.y, ring * 0.9, col.dark ? '#ffffff' : K.mix(TEAMS[tm], '#000000', 0.45), col); g.globalAlpha = 1;
        });
      }
      if (S.fingers.length === 0 && now - S.at > 1200) text(g, 'Put a finger down to choose again', w / 2, h - 26, 14, r.win && r.win.length === 1 ? 'rgba(255,255,255,.85)' : K.alpha(col.text, 0.5), col);
    }
    function still2(dt) { return (a, b) => K.still() ? 1 : (dt - a) / (b - a); }
    function check(g, x, y, s, c, a) {
      if (a <= 0) return;
      g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = Math.max(4, s * 0.28); g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(x - s * 0.7, y + s * 0.02); g.lineTo(x - s * 0.2, y + s * 0.5); g.lineTo(x + s * 0.75, y - s * 0.5); g.stroke();
      g.globalAlpha = 1; g.lineCap = 'butt';
    }

    F.peek = () => ({ S, ring });       // for tests
    bar(); layout(); L.start();
  }

  Cade.registerWidget({
    name: 'Finger Chooser',
    description: 'Everyone puts a finger on the screen and the phone picks one, an order, or teams',
    icon: '☝️',
    tags: 'game,party,random,pick,choose,chooser,fingers,who goes first,teams,order,touch,decide',
    open
  });
})();
