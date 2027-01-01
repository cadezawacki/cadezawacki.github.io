/* Hands for the puzzles of the Keepers: they solve the one that is open in the page with real presses
 * (a finger, or a mouse), from the puzzle's own settings.
 *
 *   const H = await hands(page, { touch: true, way: 'drag' | 'tap', root: '.kpm' });
 *   const r = await H.solve(spec);      // { ok, notes: [what got in the way], swipes: how often it had to scroll }
 *
 * way 'drag' drags where a player might, and taps now and then too; 'tap' never drags where a tap will do.
 * A thing is only pressed where it can be seen: if something lies over it, that goes in the notes. */
'use strict';
const path = require('node:path');
const dir = path.resolve(__dirname, '../../txt/widgets/keepers');
const Mini = require(path.join(dir, 'keepers-games.js'));   // both files' kinds, and what they work out with
const P = Mini._pure;
const mod = (a, n) => ((a % n) + n) % n;
const letters = t => String(t).toUpperCase().replace(/[^A-Z0-9]/g, '');

// The next weighing, such that whichever way it tips the rest can still be told apart: [left, right]. It goes by how many
// may be either, how many are heavy if anything, and how many are light if anything; the sound ones fill up the pans.
function weighing(all, n, tries) {
  const ids = [...new Set(all.map(x => x[0]))], kind = i => { const s = all.filter(x => x[0] === i); return s.length > 1 ? 0 : s[0][1] > 0 ? 1 : 2; }, seen = {};
  const find = (c, t) => {
    const sum = c[0] + c[1] + c[2];
    for (let b = 0; b <= c[0]; b++) for (let B = 0; B + b <= c[0]; B++) for (let h = 0; h <= c[1]; h++) for (let H = 0; H + h <= c[1]; H++) for (let l = 0; l <= c[2]; l++) for (let L = 0; L + l <= c[2]; L++) {
      if (!(b + h + l + B + H + L) || Math.abs(b + h + l - B - H - L) > n - sum) continue;
      if (can([0, b + h, B + L], t - 1) && can([0, B + H, b + l], t - 1) && can([c[0] - b - B, c[1] - h - H, c[2] - l - L], t - 1)) return [[b, h, l], [B, H, L]];
    }
    return null;
  };
  const can = (c, t) => { const k = c + ':' + t; return c[0] + c[1] + c[2] <= 1 || (t > 0 && (k in seen ? seen[k] : (seen[k] = !!find(c, t)))); };
  const pool = [0, 1, 2].map(k => ids.filter(i => kind(i) === k)), sound = Array.from({ length: n }, (_, i) => i).filter(i => !ids.includes(i)), how = find(pool.map(p => p.length), tries);
  const pans = how.map(c => c.flatMap((m, k) => pool[k].splice(0, m)));
  while (pans[0].length !== pans[1].length) pans[pans[0].length < pans[1].length ? 0 : 1].push(sound.shift());
  return pans;
}

module.exports = async function hands(page, o) {
  o = o || {};
  const touch = !!o.touch, way = o.way || 'drag', root = o.root || '.kpm';
  const cdp = touch ? await page.context().newCDPSession(page) : null;
  let notes = [], turn = 0, swipes = 0;
  const sleep = ms => page.waitForTimeout(ms);
  const drags = () => way === 'drag' && turn++ % 2 === 0;   // every other time, so that both ways are tried

  // the page's side: helpers under window.__hands (put there again after a reload)
  const help = () => page.evaluate(root => {
    if (window.__hands) return;
    const R = () => [...document.querySelectorAll(root)].filter(e => e.offsetWidth).pop();
    const svgOf = sel => { const e = R().querySelector(sel); return e && (e.viewBox ? e : e.querySelector('svg')); };
    const client = (svg, x, y) => { const r = svg.getBoundingClientRect(), v = svg.viewBox.baseVal; return [r.left + (x - v.x) * r.width / v.width, r.top + (y - v.y) * r.height / v.height]; };
    const find = q => {
      if (q.svg) return svgOf(q.svg);
      let all = [...R().querySelectorAll(q.sel)];
      if (q.text != null) all = all.filter(e => e.textContent.trim().toUpperCase() === String(q.text).toUpperCase());
      return all[q.n || 0];
    };
    const point = (q, e) => {
      if (q.svg) return client(e, q.x, q.y);
      const r = e.getBoundingClientRect();
      return [r.left + r.width * (q.fx == null ? .5 : q.fx), r.top + r.height * (q.fy == null ? .5 : q.fy)];
    };
    const inside = (el, q, over) => {   // what is under the finger belongs to the thing
      if (over === el || el.contains(over) || over.contains(el)) return true;
      const w = !q.svg && el.closest('[data-i],[data-p],[data-w],[data-k]');
      return !!w && w.contains(over);
    };
    window.__hands = { R, svgOf, client, find, point, inside };
  }, root);

  // Where a finger goes: the middle of a thing ({ sel, n, text }, or a share of it across and down: fx, fy), or a
  // point of a picture ({ svg, x, y }). Several at once: they must all be on the screen together, or it can't be dragged.
  // What can't be seen is scrolled to: with a finger by swiping, from wherever the sheet lets itself be pulled.
  async function place(qs) {
    await help();
    let r;
    for (let k = 0; k < 9; k++) {
      r = await page.evaluate(look, qs);
      if (r.bad) throw new Error(r.bad);
      if (r.moving && k < 8) { await sleep(40); continue; }   // (the sheet is still on its way somewhere)
      if (!r.by || k === 8) break;
      if (!touch) { await page.evaluate(([by]) => { const s = window.__hands.box.sc; if (s) s.scrollTop += by; else window.scrollBy(0, by); }, [r.by]); await sleep(60); } else await swipe(r.by);
    }
    r.over.forEach((x, i) => { if (x) notes.push('covered: ' + JSON.stringify(qs[i]).slice(0, 70) + ' by ' + x); });
    if (r.far) notes.push('too far to drag: ' + r.far);
    return r.ps;
  }
  // in the page: where the things are, what lies over them, and how far the sheet must go for them to be seen (by)
  async function look(qs) {
    const H = window.__hands, up = (e, ok) => { for (; e && e !== document.body && e !== document.documentElement; e = e.parentElement) if (ok(e)) return e; return null; };
    if (!H.R()) return { bad: 'no puzzle on the screen' };
    const els = qs.map(H.find), no = els.findIndex(e => !e), hid = els.findIndex(e => e && !e.getClientRects().length);
    if (no >= 0) return { bad: 'there is no ' + JSON.stringify(qs[no]) };
    if (hid >= 0) return { bad: 'not to be seen: ' + JSON.stringify(qs[hid]) };
    // what lies off to the side, in something that scrolls sideways
    up(els[0].parentElement, e => {
      if (e.scrollWidth <= e.clientWidth + 1 || !/(auto|scroll)/.test(getComputedStyle(e).overflowX)) return false;
      const r = e.getBoundingClientRect(), x = H.point(qs[0], els[0])[0];
      if (x < r.left + 14 || x > r.right - 14) e.scrollLeft += x - (r.left + r.right) / 2;
      return false;
    });
    const sc = up(els[0].parentElement, e => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1), all = sc || document.scrollingElement;
    const b = sc ? sc.getBoundingClientRect() : { top: 0, bottom: innerHeight, left: 0, right: innerWidth }, T = Math.max(0, b.top), B = Math.min(innerHeight, b.bottom);
    H.box = { sc, top: T, bottom: B, left: Math.max(0, b.left), right: Math.min(innerWidth, b.right) };
    // what is pinned (the foot with the button, a board above its clues) covers what goes by under it
    const pinned = e => up(e, x => getComputedStyle(x).position === 'sticky');
    let top = T, bottom = B;
    H.R().querySelectorAll('.kpm-foot, .kpm-pin, .kpm-dock').forEach(e => {
      const c = getComputedStyle(e), r = e.getBoundingClientRect(); if (c.position !== 'sticky' || !r.height) return;
      if (c.top !== 'auto' && Math.abs(r.top - T - parseFloat(c.top)) < 2) top = Math.max(top, r.bottom);
      if (c.bottom !== 'auto' && Math.abs(B - r.bottom - parseFloat(c.bottom)) < 2) bottom = Math.min(bottom, r.top);
    });
    top += 14; bottom -= 14;
    const was = sc && [sc.scrollTop, await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => ok(sc.scrollTop))))];
    const ps = els.map((e, i) => H.point(qs[i], e)), loose = ps.map(p => p[1]).filter((y, i) => !(pinned(els[i]) && y > T && y < B)), out = { ps, by: 0, moving: !!was && Math.abs(was[0] - was[1]) > .5 };
    if (loose.length) {
      const lo = Math.min(...loose), hi = Math.max(...loose);
      if (lo < top || hi > bottom) {
        const most = all.scrollHeight - all.clientHeight - all.scrollTop, by = Math.max(-all.scrollTop, Math.min(most, (lo + hi) / 2 - (top + bottom) / 2));
        if (Math.abs(by) >= 12 || (Math.abs(by) >= 2 && hi - lo <= bottom - top)) out.by = by;
        if (hi - lo > bottom - top + 20) out.far = Math.round(hi - lo) + ' px apart, ' + Math.round(bottom - top) + ' to be seen';
      }
    }
    out.over = els.map((e, i) => {
      const h = document.elementFromPoint(ps[i][0], ps[i][1]);
      if (!h) return 'the edge of the screen, at ' + ps[i].map(Math.round);
      return H.inside(e, qs[i], h) ? '' : h.outerHTML.replace(/\s+/g, ' ').slice(0, 110);
    });
    return out;
  }
  // pull the sheet by a finger: from the lowest place that lets itself be pulled, or the highest
  async function swipe(by) {
    swipes++;
    const at = await page.evaluate(by => {
      const { sc, top, bottom, left, right } = window.__hands.box, end = sc || document.documentElement;
      const lets = e => { for (let x = e; x; x = x.parentElement) { if (/^(none|pan-x)$/.test(getComputedStyle(x).touchAction) || /^(INPUT|TEXTAREA|SELECT)$/.test(x.tagName)) return false; if (x === end) return true; } return false; };
      let best = null, n = 0, ok = 0;
      for (let y = top + 6; y < bottom - 4; y += 14) for (let x = left + 6; x < right - 4; x += 18) {
        const e = document.elementFromPoint(x, y); if (!e) continue;
        n++; if (!lets(e)) continue; ok++;
        // (well inside the sheet, not in its margins, if there is a choice)
        const m = Math.min(x - left, right - x) > 22 ? 0 : 40, w = (by > 0 ? y : -y) - m;
        if (!best || w > best.w) best = { w, p: [x, y] };
      }
      return { p: best && best.p, share: ok / n, top, bottom, was: sc ? sc.scrollTop : scrollY };
    }, by);
    if (!at.p) {
      notes.push('nowhere to scroll with a finger');
      await page.evaluate(by => { const s = window.__hands.box.sc; if (s) s.scrollTop += by; else window.scrollBy(0, by); }, by);
      return;
    }
    if (at.share < .12) notes.push('hardly anywhere to scroll with a finger: ' + Math.round(at.share * 100) + ' % of the sheet');
    const y0 = at.p[1], y1 = by > 0 ? Math.max(8, y0 - by - 12) : Math.min(size().height - 8, y0 - by + 12);   // (the first few pixels only take hold)
    await down(at.p); await glide(at.p, [at.p[0], y1], Math.max(4, Math.ceil(Math.abs(y1 - y0) / 22))); await rest();
    const now = await page.evaluate(() => { const s = window.__hands.box.sc; return s ? s.scrollTop : scrollY; });
    if (Math.abs(now - at.was) < 2) { notes.push('a swipe from ' + at.p.map(Math.round) + ' did not scroll'); await page.evaluate(by => { const s = window.__hands.box.sc; if (s) s.scrollTop += by; else window.scrollBy(0, by); }, by); }
  }
  const size = () => page.viewportSize() || { width: 390, height: 844 };
  // points of a picture, on the screen (no scrolling: for what follows once the finger is down)
  const points = async (svg, list) => { await help(); return page.evaluate(([svg, list]) => { const s = window.__hands.svgOf(svg); return list.map(p => window.__hands.client(s, p[0], p[1])); }, [svg, list]); };
  const ask = async (fn, arg) => { await help(); return page.evaluate(fn, arg); };

  // ------------------------------------------------------------------ the finger
  const send = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1], id: 1 }] : [] });
  const down = async p => { if (touch) await send('touchStart', p); else { await page.mouse.move(p[0], p[1]); await page.mouse.down(); } };
  const move = async p => { if (touch) { await send('touchMove', p); await sleep(6); } else await page.mouse.move(p[0], p[1]); };
  const up = async () => { if (touch) await send('touchEnd'); else await page.mouse.up(); };
  // lifted at rest, as after a drag that has got where it was going (a finger lifted on the move is a flick, and the
  // browser gives no click for a tap that comes right after one)
  const rest = async () => { if (touch) await sleep(90); await up(); await sleep(touch ? 230 : 60); };
  const thing = q => typeof q === 'string' ? { sel: q } : q;
  const tap = async q => { const [p] = await place([thing(q)]); await down(p); await sleep(25); await up(); await sleep(touch ? 45 : 20); };
  const glide = async (a, b, n) => { for (let i = 1; i <= n; i++) await move([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); };
  const drag = async (q, z, n) => { const [a, b] = await place([thing(q), thing(z)]); await down(a); await glide(a, b, n || 10); await rest(); };
  const go = () => tap('.kpm-btn-p');

  // ------------------------------------------------------------------ the eyes
  const has = (sel, cls) => ask(([sel, cls]) => { const e = window.__hands.R().querySelector(sel); return !!e && (!cls || e.classList.contains(cls)); }, [sel, cls]);
  const say = () => ask(() => { const R = window.__hands.R(), s = R && R.querySelector('.kpm-status'); return s ? s.textContent : ''; });
  const texts = (sel, attr) => ask(([sel, attr]) => [...window.__hands.R().querySelectorAll(sel)].map(e => attr ? e.getAttribute(attr) : e.textContent), [sel, attr]);
  const solved = () => ask(() => { const R = window.__hands.R(); return !R || R.classList.contains('kpm-is-solved') || !!R.querySelector('.kpm-is-solved'); });
  const ends = async ms => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await solved()) return true; await sleep(60); } return false; };
  const heard = async (right, name) => { const q = await say(); if (q && !right.test(q)) notes.push(name + ': ' + q); };

  // a slider: its knob, drawn to where the value is, and put right with the hand still down
  async function slide(n, v) {
    const now = () => ask(n => { const e = window.__hands.R().querySelectorAll('.kpm-range')[n], r = e.getBoundingClientRect(); return { v: +e.value, min: +e.min, max: +e.max, l: r.left, w: r.width, y: r.top + r.height / 2 }; }, n);
    await place([{ sel: '.kpm-range', n }]);
    const k = await now(), knob = 20, x = val => k.l + knob / 2 + (val - k.min) / (k.max - k.min) * (k.w - knob);
    await down([x(k.v), k.y]);
    await glide([x(k.v), k.y], [x(v), k.y], 12);
    let c = await now(), at = x(v);
    for (let i = 0; i < 60 && Math.abs(c.v - v) > 1e-6; i++) { at += Math.sign(v - c.v); await move([at, k.y]); c = await now(); }
    if (Math.abs(c.v - v) > 1e-6) notes.push('slider ' + n + ' stops at ' + c.v + ', not ' + v);
    await rest();
  }
  // round a dial: from one angle to another (degrees, 0 at the top), with the finger down
  async function wind(svg, cx, cy, r, from, to) {
    const spot = a => [cx + r * Math.sin(a * Math.PI / 180), cy - r * Math.cos(a * Math.PI / 180)], n = Math.max(2, Math.ceil(Math.abs(to - from) / 8)), way = [];
    for (let i = 0; i <= n; i++) way.push(spot(from + (to - from) * i / n));
    await place([{ svg, x: cx, y: cy }]);
    const ps = await points(svg, way);
    await down(ps[0]);
    for (const p of ps.slice(1)) await move(p);
    await rest();
  }

  // ------------------------------------------------------------------ how each kind is done
  const HOW = {
    // ---- keepers-mini.js
    async slider(s) {
      const S = P.sliderNorm(s), at = P.sliderStart(S);
      for (const m of P.sliderSolvePath(s)) {
        const i = S.blocks.findIndex(b => b.id === m.id), b = S.blocks[i], to = b.hz ? m.x : m.y, x = b.hz ? to : b.x, y = b.vt ? to : b.y;
        const spot = (x, y) => ({ sel: '.kpm-sb', fx: x / S.W, fy: y / S.H });
        if (drags()) await drag({ sel: '.kpm-blk', n: i }, spot(x + b.w / 2, y + b.h / 2));
        else {   // the block, then the square it should reach to
          await tap({ sel: '.kpm-blk', n: i });
          const far = to > at[i] ? (b.hz ? b.w : b.h) - 1 : 0;
          await tap(b.hz ? spot(to + far + .5, b.y + .5) : spot(b.x + .5, to + far + .5));
        }
        at[i] = to;
      }
    },
    async dials(s) {
      for (let i = 0; i < s.wheels.length; i++) {
        const w = s.wheels[i].map(String), n = w.length, goal = w.indexOf(String(s.answer[i]));
        const now = async () => w.indexOf((await texts('.kpm-wcur'))[i]), short = c => { const d = mod(goal - c, n); return d > n / 2 ? d - n : d; };
        let c = await now();
        if (way === 'drag' && i % 2 === 0) {
          const [p] = await place([{ sel: '.kpm-wwin', n: i }]), d = short(c);
          await down(p); await glide(p, [p[0], p[1] - d * 30.5], Math.max(6, Math.abs(d) * 2)); await rest();
          c = await now();
        }
        for (let g = 0; g < n && c !== goal; g++) {
          await tap('.kpm-wheel:nth-child(' + (i + 1) + ') [aria-label="Turn wheel ' + (i + 1) + ' ' + (short(c) > 0 ? 'up' : 'down') + '"]');
          c = await now();
        }
      }
    },
    async cipher(s) { await tap('.kpm-answer .kpm-in'); await page.keyboard.type(String(s.answer)); await go(); },
    async word(s) { await tap('.kpm-answer .kpm-in'); await page.keyboard.type(String(s.answer != null ? s.answer : s.text)); await go(); },
    async sequence(s) {
      for (const id of s.answer) await tap('.kpm-pad[data-id="' + id + '"]');
      if (s.check === 'end' || (!s.check && !s.demo)) await go();
    },
    async toggles(s) {
      const goal = s.goal || new Array(s.n || s.start.length).fill(1);
      for (const i of P.toggleSolve(Object.assign({}, s, { goal }))) await tap('.kpm-lamp[data-i="' + i + '"]');
      if (s.confirm) await go();
    },
    async order(s) {
      const now = () => texts('.kpm-orow', 'data-id'), row = id => '.kpm-orow[data-id="' + id + '"] ';
      for (let i = 0; i < s.answer.length; i++) {
        const cur = await now();
        if (cur[i] === s.answer[i]) continue;
        if (drags()) await drag(row(s.answer[i]) + '.kpm-grip', row(cur[i]) + '.kpm-grip', 14);
        else { await tap(row(cur[i]) + '.kpm-otxt'); await tap(row(s.answer[i]) + '.kpm-otxt'); }
        await sleep(60);
      }
      const end = await now();
      if (end.join() !== s.answer.join()) notes.push('the rows ended up as ' + end.join(' '));
      await go();
    },
    async jigsaw(s) {
      const n = (s.rows || 3) * (s.cols || 3);
      for (let p = 0; p < n; p++) {
        if (+(await texts('.kpm-jt', 'data-t'))[p] === p) continue;
        await tap('.kpm-jt[data-p="' + p + '"]'); await tap('.kpm-jt[data-t="' + p + '"]');
      }
    },
    async match(s) {
      for (const l in s.answer) { await tap('.kpm-mcard[data-side="l"][data-id="' + l + '"]'); await tap('.kpm-mcard[data-side="r"][data-id="' + s.answer[l] + '"]'); }
      await go();
    },
    async clock(s) {
      const step = s.step || 5, from = P.clockParse(s.start || '12:00') || 0;
      let d = mod((s.answer == null ? from + 95 : P.clockParse(s.answer)) - from, 720);
      if (d > 360) d -= 720;
      if (way === 'drag') await wind('.kpm-ck', 110, 110, 66, (from % 60) * 6, (from % 60 + d) * 6);
      else for (let i = 0; i < Math.abs(d) / step; i++) await tap({ sel: '.kpm-ck-ctrl button', n: d < 0 ? 0 : 1 });
      const want = P.clockFormat(from + d), got = (await texts('.kpm-ck-digits'))[0];
      if (want !== got) notes.push('the hands stand at ' + got + ', not ' + want);
      if (s.answer != null) await go();
    },
    async safe(s) {
      const max = s.max || 40, deg = 360 / max;
      let v = s.start || 0, a = 0;
      for (let i = 0; i < s.answer.length; i++) {
        const [dir, n] = s.answer[i], k = mod(dir === 'R' ? v - n : n - v, max) || max, by = dir === 'R' ? 1 : -1;
        if (drags()) { await wind('.kpm-sf', 120, 120, 76, a, a + by * (k + .4) * deg); a = 0; }
        else for (let j = 0; j < k; j++) await tap('[aria-label="Turn ' + (dir === 'R' ? 'right' : 'left') + '"]');
        const got = +(await texts('.kpm-sf-val'))[0];
        if (got !== n) notes.push('the dial stands at ' + got + ', not ' + n);
        v = got;
        if (i === s.answer.length - 1 || s.answer[i + 1][0] === dir) await tap({ sel: '.kpm-sf-ctrl button', text: 'Enter number' });
      }
    },
    async rotate(s) {
      const r = P.rotateScramble(s);
      for (let i = 0; i < s.tiles.length; i++) while (mod(r[i] - (s.tiles[i].r | 0), 4)) {
        await tap('.kpm-rt[data-i="' + i + '"]'); r[i]++;
        if (P.rotateSolved(s, r)) return;
      }
    },
    async pick(s) { for (const id of s.answer) await tap('.kpm-pcard[data-id="' + id + '"]'); await go(); },
    async grid(s) {
      const want = P.gridSolution(s), marks = {};
      for (const k in want) {
        if (want[k] !== 2) continue;
        await tap('td.kpm-gc[data-k="' + k + '"]'); await tap('td.kpm-gc[data-k="' + k + '"]'); marks[k] = 2;
        if (P.gridCheck(s, marks)) return;
      }
    },
    async anagram(s) { for (const c of letters(s.answer)) await tap({ sel: '.kpm-atile:not(.is-used)', text: c }); },
    async tangle(s) {
      const now = () => ask(() => [...window.__hands.R().querySelectorAll('.kpm-tpin')].map(e => [parseFloat(e.style.left), parseFloat(e.style.top)]));
      const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
      let pos = await now();
      for (let g = 0; g < s.pins.length * 3 && P.tangleCrossings(pos, s.strings).length; g++) {
        const off = s.pins.map((p, i) => i).filter(i => gap(pos[i], s.pins[i]) > 5), free = q => i => pos.every((p, j) => j === i || gap(p, q || s.pins[i]) >= 9.5);
        let i = off.find(free()), to = i == null ? null : s.pins[i];
        if (i == null) {   // each in another's place: one steps aside
          i = off[0];
          for (let y = 8; y < 95 && !to; y += 12) for (let x = 8; x < 95 && !to; x += 12) if (free([x, y])(i)) to = [x, y];
        }
        const pin = { sel: '.kpm-tpin', n: i }, spot = { sel: '.kpm-tboard', fx: to[0] / 100, fy: to[1] / 100 };
        if (drags()) await drag(pin, spot); else { await tap(pin); await tap(spot); }
        pos = await now();
      }
    },
    async scales(s) {
      const w = s.weights || P.SCALE_WEIGHTS;
      for (const i of P.scaleMake(s.load, w)) { const b = '.kpm-sw[data-i="' + i + '"]'; if (drags()) await drag(b, '.kpm-sdish-w'); else await tap(b); await sleep(80); }
      await heard(/Level/, 'the scales');
    },
    async crossword(s) {
      const given = P.xwGiven(s), done = {};
      for (const slot of P.xwSlots(s.rows)) for (let i = 0; i < slot.cells.length; i++) {
        const [r, c] = slot.cells[i], k = r + ',' + c, sq = '.kpm-xw-c[data-r="' + r + '"][data-c="' + c + '"]';
        if (done[k] || given[r].charAt(c) !== ' ') continue;
        if (!(await has(sq, 'is-cur'))) await tap(sq);
        const letter = String(s.rows[r]).charAt(c); done[k] = 1;
        if (touch) await tap({ sel: '.kpm-xw-k', text: letter }); else await page.keyboard.press(letter);   // (with a mouse there are no letters to click)
      }
    },

    // ---- keepers-games.js
    async deduce(s) {
      const a = P.deduceAnswer(s);
      let first = true;
      for (const b of Object.keys(a)) {
        const gap = '.kpm-ded-gap[data-b="' + b + '"]', word = '.kpm-ded-chip[data-w="' + a[b] + '"]';
        if (way === 'drag' && (first || !(await has(gap, 'is-on')))) {
          await drag(word, gap); first = false;
          if (await has(gap, 'is-full')) continue;
          notes.push('a word dragged to its gap did not stay: ' + b);
        }
        if (!(await has(gap, 'is-on'))) await tap(gap);
        await tap(word);
      }
    },
    async diorama(s) {
      const scenes = s.scenes && s.scenes.length ? s.scenes : [{ answer: s.answer }], given = s.given || {}, room = id => s.zones.find(z => z.id === id), doll = id => '.kpm-dio-p[data-p="' + id + '"] .kpm-dio-pi';
      let was = {};
      for (let i = 0; i < scenes.length; i++) {
        const want = scenes[i].answer;
        // whoever was carried over from the scene before, and isn't in this one, goes back in the box
        for (const id in was) if (!want[id] && !given[id]) await drag(doll(id), { svg: '.kpm-dio', x: (s.w || 360) / 2, y: (s.h || 230) + 30 });
        for (const id in want) {
          if (given[id] || was[id] === want[id]) continue;
          const z = room(want[id]);
          if (drags()) await drag(doll(id), { svg: '.kpm-dio', x: z.x + z.w / 2, y: (z.floor || z.y + z.h) - 8 });
          else { await tap(doll(id)); await tap({ svg: '.kpm-dio', x: z.x + z.w / 2, y: z.y + Math.min(12, z.h / 4) }); }
          await sleep(120);
        }
        await go();
        await heard(/That is how it was/, 'scene ' + (i + 1));
        was = Object.assign({}, want);
        if (i < scenes.length - 1) await sleep(2900);
      }
    },
    async beam(s) {
      const a = P.beamSolve(s, 1).first, t = P.beamStart(s);
      for (let i = 0; i < s.cells.length; i++) {
        const n = s.cells[i].t === 'stand' ? (a[i] == null ? 0 : a[i] + 1) - (t[i] == null ? 0 : t[i] + 1) : a[i] == null || a[i] === t[i] ? 0 : 1;
        for (let k = 0; k < mod(n, 3); k++) await tap('.kpm-beam-c[data-i="' + i + '"] .kpm-beam-hit');
      }
    },
    async lockpick(s) {
      for (const i of s.order) {
        const x = 48 + i * 40, [a, b] = await place([{ svg: '.kpm-lock', x, y: 128 }, { svg: '.kpm-lock', x, y: 132 - s.pins[i] * 40 }]);
        await down(a); await glide(a, b, 8);
        for (let k = 0; k < 14; k++) { await move([b[0] + (k % 2 ? .6 : -.6), b[1]]); await sleep(8); }   // held there, as steadily as a hand can
        await up(); await sleep(60);
        await heard(/set\. Another/, 'pin ' + (i + 1));
      }
    },
    async wave(s) { for (let i = 0; i < s.knobs.length; i++) await slide(i, s.parts[s.knobs[i].part || 0][s.knobs[i].key]); },
    async gears(s) {
      const a = P.gearSolve(s, 1)[0], used = {};
      for (const peg in a) {
        const i = s.tray.findIndex((r, j) => r === a[peg] && !used[j]), g = '.kpm-gear[data-i="' + i + '"] .kpm-gear-s', z = { svg: '.kpm-gears', x: s.pegs[peg][0], y: s.pegs[peg][1] };
        used[i] = 1;
        if (drags()) await drag(g, z); else { await tap(g); await tap(z); }
        await sleep(80);
      }
      await heard(/^$/, 'the gears');
    },
    async pour(s) {
      const jug = k => k === 'tap' ? '.kpm-jug.is-tap' : k === 'drain' ? '.kpm-jug.is-drain' : { sel: '.kpm-jug.is-glass', n: k };
      for (const m of P.pourSolve(s)) { await tap(jug(m[0])); await sleep(40); await tap(jug(m[1])); await sleep(120); }
    },
    async lens(s) {
      const R0 = s.r || 44, W = s.w || 360, H = s.h || 240, lift = touch ? R0 * .55 : 0;   // the glass sits above a finger
      let at = s.at || [W / 2, H / 2];
      for (const f of s.finds.slice(0, s.need || s.finds.length)) {
        const y0 = Math.min(H - 4, at[1] + lift), y1 = Math.min(H - 2, f.y + lift);
        const [a, b] = await place([{ svg: '.kpm-lens', x: Math.min(W - 4, Math.max(4, at[0])), y: y0 }, { svg: '.kpm-lens', x: f.x, y: y1 }]);
        await down(a); await glide(a, b, 10);
        if (f.y + lift > y1) await move([b[0], b[1] + (f.y + lift - y1) * (b[1] - a[1]) / Math.max(1, y1 - y0)]);   // past the picture's edge
        await rest(); at = [f.x, f.y];
        await go(); await sleep(80);
        await heard(/found/, 'the glass on “' + f.id + '”');
      }
    },
    async film(s) {
      const n = P.filmCount(s) || (s.labels || []).length;
      let cur = 0;
      for (const f of s.spots) {
        if (n === 2) { if (cur !== f.from) await tap({ sel: '.kpm-film-pair button', n: f.from }); cur = f.from; }
        else {
          if (Math.abs(f.from - cur) > 3) { await slide(0, f.from); cur = f.from; }
          while (cur !== f.from) { const d = f.from > cur ? 1 : -1; await tap('[aria-label="One frame ' + (d > 0 ? 'on' : 'back') + '"]'); cur += d; }
        }
        await sleep(60);
        if (f.x == null) await go(); else await tap({ svg: '.kpm-film', x: f.x, y: f.y });
        await sleep(120);
        await heard(/more to find/, 'frame ' + f.from);
      }
    },
    async overlay(s) {
      const W = s.w || 340, H = s.h || 260, at = s.start, cx = s.cx || W / 2, cy = s.cy || H / 2, arm = Math.min(W, H) * .42;
      let r = s.turn === false ? 0 : at.r || 0;
      const grip = d => [cx + at.x + arm * Math.sin(d * Math.PI / 180), cy + at.y - arm * Math.cos(d * Math.PI / 180)];
      if (r && way === 'drag') {   // by its handle, round the middle of the sheet
        const h = grip(r);
        if (h[0] < 8 || h[0] > W - 8 || h[1] < 8 || h[1] > H - 8) notes.push('the handle starts outside the picture, at ' + h.map(Math.round));
        else { await wind('.kpm-over', cx + at.x, cy + at.y, arm, r, 0); r = 0; }
      }
      for (let i = 0; i < Math.round(Math.abs(r) / 5); i++) await tap('[aria-label="Turn it ' + (r > 0 ? 'left' : 'right') + '"]');
      // then slid into place, by a part of it that a finger can get hold of
      const g = [Math.max(24, Math.min(W - 24, cx + at.x / 2 + 20)), Math.max(24, Math.min(H - 24, cy + at.y / 2 + 30))];
      await place([{ svg: '.kpm-over', x: g[0], y: g[1] }]);
      const [a, b] = await points('.kpm-over', [g, [g[0] - at.x, g[1] - at.y]]);
      await down(a); await glide(a, b, 14); await rest();
    },
    async stars(s) {
      const lines = s.lines || Object.keys(P.starsSolve(s, 1)[0]).map(e => e.split('-').map(Number)), dot = i => ({ svg: '.kpm-stars', x: s.dots[i][0], y: s.dots[i][1] });
      for (const [a, z] of lines) if (drags()) await drag(dot(a), dot(z)); else { await tap(dot(a)); await tap(dot(z)); }
    },
    async weave(s) {
      const sq = (x, y) => '.kpm-wv-x[data-x="' + x + '"][data-y="' + y + '"]';
      for (let y = 0; y < s.rows.length; y++) for (let x = 0; x < s.rows[y].length; x++) {
        if (s.rows[y][x] === '.') continue;
        let z = x;
        while (z + 1 < s.rows[y].length && s.rows[y][z + 1] !== '.') z++;
        if (way === 'drag' && z > x) await drag(sq(x, y), sq(z, y), z - x + 1); else for (let q = x; q <= z; q++) await tap(sq(q, y));
        x = z;
      }
    },
    async alibi(s) {
      const a = s.answer || P.alibiSolve(s, 1)[0], given = s.given || {};
      for (const k in a) {
        if (given[k]) continue;
        const sq = '.kpm-al-x[data-k="' + k + '"]';
        if (!(await has(sq, 'is-sel'))) await tap(sq);
        await tap('.kpm-al-p[data-p="' + a[k] + '"]');
      }
      await heard(/^$/, 'the evening');
    },
    async answer(s) {
      const a = String([].concat(s.answer)[0]), type = s.type || (s.options ? 'choice' : s.spots ? 'spot' : typeof s.answer === 'number' ? 'number' : 'word');
      if (type === 'number') for (const c of a) await tap({ sel: '.kpm-ans-k', text: c === '-' ? '−' : c });
      if (type === 'word') for (const c of a) await tap({ sel: '.kpm-ans-k:not(.is-used)', text: c });
      if (type === 'choice') await tap('[data-o="' + a + '"]');
      if (type === 'spot') await tap('.kpm-ans-spot[data-s="' + a + '"]');
      await go();
    },
    async keys(s) {
      for (const c of letters([].concat(s.answer == null ? 'moon' : s.answer)[0])) await tap({ sel: '.kpm-ky-k', text: c });
      if (s.answer != null) await go();
    },
    async walk(s) { for (const k of P.walkSolve(s, 1)[0].slice(1)) await tap('.kpm-wk-c[data-k="' + k + '"]'); },
    async matches(s) {
      const k = P.matchesOff(s).findIndex(n => n != null && n <= s.moves), goal = s.goals[k], off = s.on.filter(i => !goal.includes(i)), to = goal.filter(i => !s.on.includes(i));
      const mid = i => ({ svg: '.kpm-mt', x: (s.slots[i][0] + s.slots[i][2]) / 2, y: (s.slots[i][1] + s.slots[i][3]) / 2 });
      for (let i = 0; i < off.length; i++) if (s.take) await tap(mid(off[i])); else if (drags()) await drag(mid(off[i]), mid(to[i])); else { await tap(mid(off[i])); await tap(mid(to[i])); }
    },
    async ferry(s) { for (const trip of P.ferrySolve(s).trips) { for (const id of trip) await tap('.kpm-fy-p[data-p="' + id + '"]'); await go(); await sleep(500); } },
    async blocks(s) {
      const S = P.blocksOf(s), at = S.pieces.map(p => [p.x, p.y]), mid = i => ({ svg: '.kpm-bl', x: 12 + (at[i][0] + (S.pieces[i].w || 1) / 2) * 48, y: 12 + (at[i][1] + (S.pieces[i].h || 1) / 2) * 48 });
      // (worked out in the page: it takes half a second, and here it would hold up the fingers on the other pages)
      for (const [i, dx, dy] of await page.evaluate(s => window.__KeepersMini._pure.blocksSolve(s).path, s)) { const from = mid(i); at[i] = [at[i][0] + dx, at[i][1] + dy]; await drag(from, mid(i)); }
    },
    async trace(s) {
      const P0 = P.traceSolve(s), used = {};
      if (way === 'tap') { for (const i of P0) await tap({ svg: '.kpm-tr', x: s.pts[i][0], y: s.pts[i][1] }); return; }
      // without lifting the finger, along the lines themselves
      const line = (a, b) => { const k = s.lines.findIndex((e, i) => !used[i] && ((e[0] === a && e[1] === b) || (e[0] === b && e[1] === a))); used[k] = 1; return [k, s.lines[k][0] === a]; };
      const [p0] = await place([{ svg: '.kpm-tr', x: s.pts[P0[0]][0], y: s.pts[P0[0]][1] }]);
      await down(p0);
      for (let i = 1; i < P0.length; i++) {
        const [k, on] = line(P0[i - 1], P0[i]);
        for (const p of await ask(([k, on]) => { const e = window.__hands.R().querySelector('.kpm-tr-l[data-l="' + k + '"]'), L = e.getTotalLength(), s = window.__hands.svgOf('.kpm-tr'), o = []; for (let j = 1; j <= 12; j++) { const q = e.getPointAtLength(L * (on ? j / 12 : 1 - j / 12)); o.push(window.__hands.client(s, q.x, q.y)); } return o; }, [k, on])) await move(p);
      }
      await rest();
    },
    async weigh(s) {
      let all = P.weighAll(s);
      for (let t = s.tries; t; t--) {
        const [L, R] = weighing(all, s.n, t), put = (k, w) => { const coin = '.kpm-wg-c[data-c="' + k + '"]'; return drags() ? drag(coin, '.kpm-wg-pan[data-w="' + w + '"]') : tap(coin); };
        for (let i = 0; i < L.length; i++) { await put(L[i], 'L'); await put(R[i], 'R'); }
        const pans = await ask(() => ['L', 'R'].map(w => window.__hands.R().querySelectorAll('.kpm-wg-pan[data-w="' + w + '"] .kpm-wg-c').length));
        if (pans[0] !== L.length || pans[1] !== R.length) notes.push('in the pans: ' + pans + ', not ' + L.length + ' and ' + R.length);
        await go(); await sleep(1500);
        all = P.weighTry(all, L, R).cands;
      }
      await tap('.kpm-wg-c[data-c="' + all[0][0] + '"]'); await go();
    },
    async divide(s) {
      const map = P.divSolve(s, 1)[0], by = {};
      for (const k in map) (by[map[k]] = by[map[k]] || []).push(k.split(',').map(Number));
      const mid = c => [3 + c[0] * 40 + 20, 3 + c[1] * 40 + 20], next = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;
      const longest = cs => { let best = []; const walk = p => { if (p.length > best.length) best = p; cs.forEach(c => { if (!p.includes(c) && next(p[p.length - 1], c)) walk(p.concat([c])); }); }; cs.forEach(c => walk([c])); return best; };
      for (const p in by) {
        if (!(await has('.kpm-dv-p:nth-child(' + (+p + 1) + ')', 'is-on'))) await tap('.kpm-dv-p:nth-child(' + (+p + 1) + ')');
        const run = way === 'drag' ? longest(by[p]) : [];
        if (run.length > 1) {
          await place([{ svg: '.kpm-dv', x: mid(run[0])[0], y: mid(run[0])[1] }]);
          const ps = await points('.kpm-dv', run.map(mid));
          await down(ps[0]); for (let i = 1; i < ps.length; i++) await glide(ps[i - 1], ps[i], 4); await rest();
        }
        for (const c of by[p]) if (!run.includes(c)) await tap({ svg: '.kpm-dv', x: mid(c)[0], y: mid(c)[1] });
      }
    }
  };

  return {
    kinds: Object.keys(HOW),
    async solve(spec, ms) {
      notes = []; turn = 0; swipes = 0;
      if (spec.layout) { const s = Object.assign({}, Mini.layouts[spec.layout], spec); delete s.layout; spec = s; }
      if (!HOW[spec.kind]) return { ok: false, notes: ['no hand for the kind ' + spec.kind] };
      try { await HOW[spec.kind](spec); } catch (e) { notes.push('gave up: ' + String(e.message).split('\n')[0]); }
      const ok = await ends(ms || 2600);
      if (!ok) notes.push('it says: ' + (await say() || 'nothing'));
      return { ok, notes: notes.slice(), swipes };
    }
  };
};
