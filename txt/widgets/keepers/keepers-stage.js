/* The Keepers of Forgotten Things: the stage, a live picture of the room you are in, above the story.
 *
 *   var stage = window.__KeepersStage.mount(host, env);
 *   stage.render();            after any change: draws what is different
 *   stage.focus(id);           a thing in the bar under the picture, with what can be done with it
 *   stage.aim(verb, id);       'use' | 'combine' (a thing on something), 'on' (something on this), 'show' | 'give' (to a person, or to '@mate'; of several, '@' and the lane)
 *   stage.did(ev);             a command went out: the bar lets go of a thing the command is not about
 *   stage.shown();             the picture is in sight (the compass and the log's own picture stand down)
 *   stage.destroy();
 *
 * The picture is the room's painting (keepers-img.js), else its drawn scene (keepers-scene.js). The
 * painting looks north, with nobody and nothing loose in it, so the people and the things that matter
 * stand in a row along its foot; in a drawn scene they stand in the room itself. What can be tapped in
 * a painting is in keepers-spots.js. The ways out are where they lead: north at the top, east at the
 * right; what is behind you, or down, at the bottom right.
 *
 * Some things have a picture of their own from close to (img/<story>/closeups/), with what there is in them marked:
 * a tap leans in to it, and one steps back with the pill at the foot, with Escape, or by turning to something else.
 *
 * Under it the bar: what you are after, with a hint beside it; or the thing you tapped; or the person
 * you are talking with; or what to use a thing on.
 *
 * env: see mount(). Everything the stage does goes through it, as the same commands one could type.
 * Plain browser script (UMD), registers window.__KeepersStage. */
(function (root) {
  'use strict';
  var TURN = { n: 0, ne: 45, e: 90, se: 135, s: 180, sw: 225, w: 270, nw: 315 };
  var SAY = { n: 'North', ne: 'Northeast', e: 'East', se: 'Southeast', s: 'South', sw: 'Southwest', w: 'West', nw: 'Northwest', u: 'Up', d: 'Down', in: 'In', out: 'Out' };
  var SIDE = { nw: 'left', w: 'left', sw: 'left', ne: 'right', e: 'right', se: 'right', n: 'top', u: 'top', in: 'top', s: 'foot', d: 'foot', out: 'foot' };
  // where the new room comes in from
  var FROM = { n: [0, -1], ne: [1, 0], e: [1, 0], se: [1, 0], s: [0, 1], sw: [-1, 0], w: [-1, 0], nw: [-1, 0], u: [0, -1], d: [0, 1] };
  var EDGE = { n: [180, 22], ne: [318, 30], e: [344, 96], se: [328, 170], s: [180, 188], sw: [32, 170], w: [16, 96], nw: [42, 30], u: [290, 26], d: [290, 184], in: [180, 48], out: [180, 188] };
  var WET = { snow: 'snow', blizzard: 'snow', rain: 'rain', drizzle: 'rain', downpour: 'rain', storm: 'rain', fog: 'fog', mist: 'fog' };

  function arrow(d) {
    var a = TURN[d];
    var p = a != null ? '<path d="M8 13V3.4M4 7.2L8 3.2l4 4"' + (a ? ' transform="rotate(' + a + ' 8 8)"' : '') + '/>'
      : d === 'u' ? '<path d="M2.5 13.5h3v-3h3v-3h3v-3h2"/>' : d === 'd' ? '<path d="M2.5 3.5h3v3h3v3h3v3h2"/>'
        : '<path d="M9.5 2.5h3.5v11H9.5"/><path d="' + (d === 'in' ? 'M2 8h7M6.4 5.4L9 8l-2.6 2.6' : 'M9 8H2M4.6 5.4L2 8l2.6 2.6') + '"/>';
    return '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  }

  // How tall the picture is, by the room there is for it: { slim, normal, full }
  function sizes(w, h, ratio, wide) {
    if (h < 330) return { slim: 0, normal: 0, full: Math.round(Math.min(w / ratio, h * 0.5)) };
    var full = Math.round(Math.min(w / ratio, h * (wide ? 0.62 : 0.56)));
    var normal = Math.round(Math.min(full, Math.max(128, Math.min(wide ? 380 : 214, h * (wide ? 0.42 : 0.31)))));
    return { slim: 0, normal: normal, full: Math.max(full, normal) };
  }
  // Where the picture lies in a box of w × h: over all of it (cropped at the top and bottom), or, in a
  // box much wider than it is, whole and in the middle (whole: with its own soft copy behind it).
  // A drawn room goes on past its sides, so it is always whole.
  function fit(w, h, ratio, drawn, pan) {
    if (!w || !h) return { x: 0, y: 0, w: w, h: h, whole: true };
    if (drawn || w / h > 2.3) { var pw = h * ratio, k = drawn && pw > w ? 1 : 0; return { x: (w - pw) / 2, y: 0, w: pw, h: h, whole: !k }; }
    var ph = w / ratio;
    if (ph < h) return { x: (w - h * ratio) / 2, y: 0, w: h * ratio, h: h, whole: false };
    return { x: 0, y: -(ph - h) * (pan == null ? 0.55 : pan), w: w, h: ph, whole: ph - h < 1 };
  }

  // How far across a picture wider than its box to look, 0 (its left edge) to 1: so that as much as can be of what
  // matters in it is to be seen. marks: [[the middle of it, room to its either side, how much it matters]] in px of the picture.
  // (Beyond the picture's own edge there is nothing to keep clear of.)
  function across(marks, pw, w) {
    var over = pw - w, best = 0.5, top = -1e9, i, a, sum;
    for (i = 0; i <= 20; i++) {
      a = i / 20; sum = -Math.abs(a - 0.5) * 1.5;
      marks.forEach(function (m) { if ((!i || m[0] - m[1] >= over * a) && (i === 20 || m[0] + m[1] <= over * a + w)) sum += m[2]; });
      if (sum > top + 1e-9) { top = sum; best = a; }
    }
    return best;
  }

  // The things for the row at the picture's foot: what is not to be found in the picture itself,
  // the story's own first, then what could be picked up; the rest is in the list of everything here.
  // o: { items, features, hot: {id: 1}, most: how many of the world's own }
  function rowThings(things, o) {
    var own = function (id) { var it = o.items[id] || o.features[id]; return !!it && !it.w; }, n = 0, out = [], left = 0;
    var rank = function (t) {
      if (o.hot[t.id] || t.person || t.shape === 'door') return -1;
      if (own(t.id)) return o.items[t.id] ? (t.take ? 0 : 1) : (o.features[t.id] || {}).chip === false ? 9 : 1;
      return t.take ? (t.at ? 4 : 3) : 9;
    };
    var list = things.map(function (t, i) { return [rank(t), i, t]; }).filter(function (x) { return x[0] >= 0; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    list.forEach(function (x) {
      if (x[0] < 3) { out.push(x[2]); return; }
      if (x[0] < 9 && n < o.most) { n++; out.push(x[2]); return; }
      left++;
    });
    return { show: out, left: left };
  }

  // env: { story, set (the story's id), me, them, section (the story column), Scene, I (pictures),
  //   spots(set, room, picture) → [{ thing: [x, y, w, h] }, { dir: [x, y] }] in percent of the painting, or null,
  //   closeIds(set) → [things one can lean in to], close(set, thing, picture) → the spots in that, and third where it is in the painting,
  //   esc, icon(name, size), rich(text), wide(), side() (it stands beside the story, not above it), pref(k), setPref(k, v), sfx(name), relayout(),
  //   view(), around() → { things, by }, cond(c), mins(), dial(picture) → where a clock is in it (keepers-img.js, hands) or null, fresh(npc) → how many new things to ask them,
  //   touched(id) → you have looked at it, face(npc, size), art(id, size), look(npc) → { word, lvl, known } or null,
  //   act(id) → the first thing to do with it { cmd }, acts(id) → [{ label, cmd } or { label, aim } or { label, run }],
  //   say(cmd), go(dir), talk(npc), mate() (the partner was tapped), mateFace(size), all() (the list of everything here),
  //   more(id) (its own sheet), hint(), notes(), bag() → [ids],
  //   bar() → where the bar goes on a phone, under the story by the thumb, or null: above it,
  //   talks() → on a phone held upright, where a talk has a low header of its own in the place of the picture,
  //   ask(kind, id) → a riddle they have for you, or null, asked(riddle), coin(x, y, r) → true when one is there, clock() → { label, title } or null, clockTap() }
  var LENS = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.6"/><path d="M10.5 10.5L14 14M7 5.2v3.6M5.2 7h3.6"/></svg>';
  var COIN = '<svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#d9a441" stroke="#8a5f17" stroke-width="1.4"/><circle cx="12" cy="12" r="7" fill="none" stroke="#f3d58a" stroke-width="1.2"/><path d="M12 7.4l1.5 3 3.3.5-2.4 2.3.6 3.3-3-1.6-3 1.6.6-3.3-2.4-2.3 3.3-.5z" fill="#f7e3ac"/></svg>';
  var HEAD = 72;   // how high the header of a talk is
  var ROOM = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.8"/><path d="M2.2 11.2l3.4-3.3 2.5 2.3 2-1.8 3.6 3.2"/><circle cx="10.6" cy="6" r="1"/></svg>';
  function mount(host, env) {
    var esc = env.esc, S = env.story, I = env.I, Sc = env.Scene, reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)');
    var st = { size: env.pref('stage') || 'normal', focus: null, aim: null, lean: null, near: {}, parts: {}, lost: [], pan: 0.55, room: null, sig: {}, exits: [], drawn: false, pic: null, flashT: 0, dead: false, h: -1, talk: null };
    host.className = 'kp-stage';
    host.innerHTML = '<div class="kp-sv" role="group" aria-label="The room"><div class="kp-sv-pics"></div><div class="kp-sv-wx" hidden></div>' +
      '<div class="kp-sv-ways"><div class="kp-sv-g is-left"></div><div class="kp-sv-g is-top"></div><div class="kp-sv-g is-right"></div></div><div class="kp-sv-free"></div>' +
      '<div class="kp-sv-foot"><div class="kp-sv-row"></div><div class="kp-sv-g is-foot"></div></div><div class="kp-sv-talk" hidden></div>' +
      '<button type="button" class="kp-sv-clock" hidden></button>' +
      ['left', 'right'].map(function (d) { return '<button type="button" class="kp-sv-on is-' + d + '" data-on="' + (d === 'left' ? -1 : 1) + '" aria-label="More of the room to the ' + d + '" hidden><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + (d === 'left' ? 'M10 3L5 8l5 5' : 'M6 3l5 5-5 5') + '"/></svg></button>'; }).join('') +
      '<div class="kp-sv-tools"><button type="button" class="kp-sv-b kp-sv-more" data-sv="all" aria-label="Everything here" title="Everything here" hidden></button><button type="button" class="kp-sv-b" data-sv="eye" aria-label="Show what can be tapped" title="Show what can be tapped">' + env.icon('eye', 17) + '</button></div></div>' +
      '<button type="button" class="kp-sv-grip" aria-label="Make the picture bigger or smaller" title="Bigger or smaller"><i></i></button><div class="kp-dock"><div class="kp-dk-in"></div></div>';
    var $ = function (s) { return host.querySelector(s); };
    var view = $('.kp-sv'), pics = $('.kp-sv-pics'), row = $('.kp-sv-row'), dock = $('.kp-dock'), inner = $('.kp-dk-in'), wx = $('.kp-sv-wx'), free = $('.kp-sv-free'), grip = $('.kp-sv-grip'), clock = $('.kp-sv-clock'), talkBox = $('.kp-sv-talk');
    var side = { left: $('.kp-sv-g.is-left'), top: $('.is-top'), right: $('.kp-sv-g.is-right'), foot: $('.is-foot') }, ons = host.querySelectorAll('.kp-sv-on');

    function off() { return st.size === 'off'; }
    function shown() { return !off() && st.h > 0; }   // (also while it makes way for the keys, or for a page over the story)
    function nameOf(id, by) { var t = by && by[id], it = S.items[id] || (S.features || {})[id]; return String((t && t.name) || (it && it.name) || id); }
    // as a label: no article, a capital
    // the story's own, not the world's
    function own(id) { var it = S.items[id] || (S.features || {})[id]; return !!it && !it.w; }
    function capital(x) { x = String(x || '').replace(/^the /i, ''); return x.charAt(0).toUpperCase() + x.slice(1); }

    // ------------------------------------------------------------------ the size of it
    function layout() {
      if (st.dead) return;
      var w = host.clientWidth, sec = env.section, h = sec ? sec.clientHeight : 600;
      if (!w || !h) return;
      var z = sizes(w, h, st.drawn ? 1.8 : 1.5, env.wide()), to = off() ? 0 : st.head ? HEAD : z[st.size] == null ? z.normal : z[st.size];
      berth();
      if (env.side && env.side() && !off()) to = Math.max(0, h - dock.offsetHeight);   // a phone on its side: the picture has the left half to itself
      if (st.drag != null) to = Math.max(0, Math.min(z.full, st.drag));
      host.classList.toggle('is-slim', !to);
      host.classList.toggle('is-off', off());
      host.classList.toggle('is-low', to > 0 && to < 150);
      if (to !== st.h) { st.h = to; view.style.height = to + 'px'; env.relayout(); }
      place();
    }
    // the bar is under the picture, or where the page wants it (on a phone, by the thumb)
    function berth() {
      var to = (env.bar && env.bar()) || host;
      if (dock.parentNode !== to) to.appendChild(dock);
    }
    // While one talks to somebody on a phone held upright, the words need the room more than the picture does: of the
    // picture a low strip is left, with their face, their name and what they make of you. A tap on it, or on the grip,
    // brings the room back for as long as the talk goes on (st.room4: with whom), and a tap on their face this.
    function heads(v) { return !off() && !v.ended && !!v.talking && !!S.npcs[v.talking] && !!(env.talks && env.talks()) && st.room4 !== v.talking; }
    function roomy() { st.room4 = st.head ? st.talk : null; render(); }
    function header(v) {
      var n = v.talking, nm = esc(S.npcs[n].name);
      return '<span class="kp-sv-tf">' + env.face(n, 60) + '</span><div class="kp-sv-tb"><b>' + nm + '</b>' + (env.look(n, true) || '') + '</div><button type="button" class="kp-sv-b" data-dk="room" aria-label="Show the room" title="Show the room">' + ROOM + '</button>';
    }
    function place() {
      if (!st.pic || !st.h) return;
      var w = view.clientWidth;
      // from close to: as much as can be of what is in the picture is to be seen, what is new in it first
      if (st.pan == null && !st.head) st.pan = w / 1.5 - st.h < 8 ? 0.55 : across(Object.keys(st.hot || {}).map(function (id) { var q = st.hot[id], ph = w / 1.5; return [(q.y + q.h / 2) / 100 * ph, q.h / 200 * ph, env.touched(id) ? 2 : 4]; }), w / 1.5, st.h);
      var b = fit(w, st.h, st.drawn ? 1.8 : 1.5, st.drawn, st.pan == null ? 0.4 : st.pan), p = st.pic.style;
      if (b.w - w > 8) b.x = (w - b.w) * look(b, w); else st.on = null;
      // an arrow, where a good deal of the picture is beyond the edge, or something of the story's own is
      Array.prototype.forEach.call(ons, function (x, i) { x.hidden = !(st.on != null && ((i ? b.x + b.w - w : -b.x) > 36 || st.past[i])); });
      p.left = b.x + 'px'; p.top = b.y + 'px'; p.width = b.w + 'px'; p.height = b.h + 'px';
      host.classList.toggle('is-whole', b.whole && !st.drawn && b.x > 1);
      st.box = b;
      if (row.clientWidth !== st.rowW) peek();
      freeWays();
    }

    // A phone on its side has a box narrower than the picture: how far across it one is looking (st.on, 0 to 1). It is
    // where the people are and most of what is the story's own, until it is moved by hand (st.held); and whoever is
    // talked to, or whatever is looked at, is brought in from beyond the edge.
    function look(b, w) {
      var k = b.w / 360, marks = {}, was = st.on, want = st.talk || st.focus, m;
      if (st.scene && st.stood) Object.keys(st.stood.at).forEach(function (n) { marks[n] = [st.stood.at[n][0] * k, 15 * k + 26, 60]; });   // people first, and clear of the arrows
      Object.keys(st.hot || {}).forEach(function (id) { var q = st.hot[id]; marks[id] = [(q.x + q.w / 2) / 100 * b.w, Math.min(20, q.w / 200 * b.w) + 10, !own(id) ? .5 : env.touched(id) ? 2 : 4]; });
      if (st.on == null || !st.held) st.on = across(Object.keys(marks).map(function (n) { return marks[n]; }), b.w, w);
      if (want !== st.want) {
        st.want = want; m = want && marks[want];
        if (m && (m[0] - m[1] < (b.w - w) * st.on || m[0] + m[1] > (b.w - w) * st.on + w)) { st.on = Math.max(0, Math.min(1, (m[0] - w / 2) / (b.w - w))); st.held = true; }
      }
      st.past = [0, 0]; m = (b.w - w) * st.on;
      Object.keys(marks).forEach(function (n) { if (marks[n][2] < 2) return; if (marks[n][0] < m + 14) st.past[0]++; if (marks[n][0] > m + w - 14) st.past[1]++; });
      if (was != null && was !== st.on && !st.moving) glide();
      return st.on;
    }
    function glide() { host.classList.add('is-gliding'); clearTimeout(st.glideT); st.glideT = setTimeout(function () { host.classList.remove('is-gliding'); }, 340); }
    function along(d) {
      var w = view.clientWidth, over = st.box ? st.box.w - w : 0; if (over <= 8) return;
      st.on = Math.max(0, Math.min(1, st.on + d * w * 0.7 / over)); st.held = true; glide(); place();
    }

    // ------------------------------------------------------------------ the picture
    // what one can lean in to here, as it is now: st.near { thing: { key, spots, at } }, and st.parts { what is in it: the thing }
    function nearBy(v, by) {
      st.near = {}; st.parts = {};
      if (!v.ended && env.closeIds && I && I.closeup) env.closeIds(env.set).forEach(function (id) {
        if (!by[id] && (v.features || []).indexOf(id) < 0) return;
        var key = I.closeup(env.set, id, env.cond), m = key && env.close(env.set, id, key); if (!m) return;
        st.near[id] = { key: key, spots: m[0], at: m[2] };
        Object.keys(m[0]).forEach(function (t) { st.parts[t] = id; });
      });
      if (st.lean && !st.near[st.lean]) st.lean = null;
    }
    // the picture goes where a thing is to be seen: in, for what one can lean in to and what is in it; back, for the rest of the room
    function bring(id) {
      var bag = env.bag();
      if (st.near[id]) st.lean = id; else if (st.parts[id]) st.lean = st.lean && st.near[st.lean] && st.near[st.lean].spots[id] ? st.lean : st.parts[id];
      else if (bag.indexOf(id) < 0) st.lean = null;
    }
    // from a key press, too: what has the focus goes along with the picture
    function lean(id) {
      var was = st.lean, at = document.activeElement, mine = at && at !== document.body && view.contains(at);
      if (!id && (st.focus === was || st.parts[st.focus] === was)) st.focus = null;
      host.classList.remove('is-flash');
      st.lean = id; st.sig.hots = st.sig.row = null; render();
      var to = mine && (id ? view.querySelector('[data-sv="back"]') : view.querySelector('.kp-sv-pic:last-child [data-th="' + was + '"]')); if (to) to.focus({ preventScroll: true });
    }
    function picture(v, by) {
      var near = st.lean ? st.near[st.lean] : null;
      var room = v.room, dr = Sc && !near ? Sc.get(env.set, room) : null, key = near ? near.key : I && I.scene ? I.scene(env.set, room, env.cond, !!dr) : null, sc = key ? null : dr, html = '', sig;
      if (key) sig = 'i:' + key;
      else if (sc) { html = Sc.draw(sc, sceneCtx(by)); sig = 'd:' + html; }
      else sig = 'none:' + room;
      st.scene = sc; st.drawn = !!sc; st.key = key;
      if (sig === st.sig.pic) return;
      var moved = st.room != null && st.room !== room, was = st.exits.filter(function (x) { return x.to === room; })[0], old = st.pic;
      st.sig.pic = sig;
      host.classList.toggle('is-drawn', !!sc); host.classList.toggle('is-bare', !key && !sc);
      // the same drawn room with something changed in it: only the drawing is new
      if (sc && old && !moved && old._drawn) { old.querySelector('.kp-sv-art').innerHTML = html; return; }
      var el = document.createElement('div');
      el.className = 'kp-sv-pic'; el._drawn = !!sc;
      if (key) {
        var src = esc(I.url(key));
        el.innerHTML = '<div class="kp-sv-art"><img class="kp-sv-img" alt="" draggable="false" decoding="async" src="' + src + '"></div><div class="kp-sv-hots"></div>';
        el.querySelector('img').addEventListener('error', function () { if (I.failed) I.failed(this); st.sig.pic = null; render(); }, { once: true });
      } else el.innerHTML = '<div class="kp-sv-art">' + html + '</div><div class="kp-sv-hots"></div>';
      var back = document.createElement('div');
      back.className = 'kp-sv-back';
      if (key) back.innerHTML = '<img alt="" draggable="false" src="' + esc(I.url(key)) + '">';
      var at0 = st.at, at = near ? near.at : null, calm = reduced && reduced.matches;
      if (at && !at0) st.stood0 = [st.pan, st.on, st.held];
      if (moved || (at && !at0)) { st.pan = at ? null : 0.55; st.on = null; st.held = false; }
      else if (!at && at0 && st.stood0) { st.pan = st.stood0[0]; st.on = st.stood0[1]; st.held = st.stood0[2]; }
      st.at = at;
      pics.appendChild(back); pics.appendChild(el);
      var go = moved && was && FROM[was.dir];
      if (old && !calm && !moved && !at !== !at0) {
        // leaning in: what is close now grows out of its place in the room, and the room with it; stepping back, the same the other way
        var z = at || at0, small = 'translate(' + z[0] + '%, ' + z[1] + '%) scale(' + z[2] / 100 + ')', big = 'translate(' + (-z[0] / z[2] * 100).toFixed(2) + '%, ' + (-z[1] / z[2] * 100).toFixed(2) + '%) scale(' + (100 / z[2]).toFixed(4) + ')';
        el.style.setProperty('--from', at ? small : big); old.style.setProperty('--to', at ? big : small);
        el.classList.add('is-lean'); old.classList.add('is-leant'); back.classList.add('is-in');
      } else if (old && !calm) {
        el.style.setProperty('--fx', (go ? go[0] : 0) * 26 + 'px'); el.style.setProperty('--fy', (go ? go[1] : 0) * 18 + 'px');
        el.classList.add('is-in'); back.classList.add('is-in');
      }
      var gone = Array.prototype.slice.call(pics.children, 0, -2);
      setTimeout(function () { gone.forEach(function (x) { x.remove(); }); el.classList.remove('is-in', 'is-lean'); back.classList.remove('is-in'); }, old && !calm ? 320 : 0);
      st.pic = el; st.back = back; st.sig.hots = null;
    }
    // the clock in a painting: its hands go on, where the painting cannot
    function clocks() {
      var art = st.pic && !st.scene && st.key && env.dial ? st.pic.querySelector('.kp-sv-art') : null, d = art ? env.dial(st.key) : null, t = d ? env.mins() : null;
      if (!d || t == null || art._mins === t) return;
      var on = art.querySelector('.kp-dial');
      art._mins = t;
      if (on) I.turn(on, d, t); else art.insertAdjacentHTML('beforeend', I.hands(d, t));
    }
    function sceneCtx(by) {
      return { cond: env.cond, min: env.mins ? env.mins() : null, pre: 'stg', here: function (id) { return !S.items[id] || !!by[id]; } };
    }

    // ------------------------------------------------------------------ what can be tapped in it
    function hotsOf(v, by) {
      var out = [];
      if (v.ended) return out;   // the story is told: the picture is only to look at
      var can = function (id) { return !!by[id] || (v.features || []).indexOf(id) >= 0; };
      if (st.scene) {
        Sc.hots(st.scene, sceneCtx(by)).forEach(function (q) { if (can(q.id)) out.push({ id: q.id, x: q.x / 3.6, y: q.y / 2, w: q.w / 3.6, h: q.h / 2, small: q.small }); });
      } else if (st.lean || env.spots) {
        var m = st.lean ? st.near[st.lean].spots : (env.spots(env.set, v.room, st.key) || [])[0] || {};
        Object.keys(m).forEach(function (id) { var q = m[id]; if (can(id) && (!q[4] || env.cond(q[4]))) out.push({ id: id, x: q[0], y: q[1], w: q[2], h: q[3] }); });
        out.sort(function (a, b) { return b.w * b.h - a.w * a.h; });
      }
      return out;
    }
    // the thing as it is in the picture: a square of it, size px; of a drawn room only its own pieces
    function crop(id, size) {
      var q = st.hot && st.hot[id];
      if (q && st.scene && st.pic) {
        var own9 = Array.prototype.filter.call(st.pic.querySelectorAll('.kp-sv-art .kps-hot'), function (g) { return g.getAttribute('data-th') === id; });
        if (!own9.length) return '';
        var s9 = Math.max(24, Math.min(100, Math.max(q.w * 3.6, q.h * 2) * 1.08)), cx = (q.x + q.w / 2) * 3.6, cy = (q.y + q.h / 2) * 2;
        return '<span class="kp-crop" style="width:' + size + 'px;height:' + size + 'px"><svg viewBox="' + [cx - s9 / 2, cy - s9 / 2, s9, s9].map(function (n) { return n.toFixed(1); }).join(' ') + '" width="' + size + '" height="' + size + '" aria-hidden="true">' +
          own9.map(function (g) { return g.outerHTML.replace(/<rect class="kps-hit"[^>]*>(<\/rect>)?/g, '').replace(/ data-th="[^"]*"/g, '').replace('class="kps-hot"', ''); }).join('') + '</svg></span>';
      }
      // of what is in something one can lean in to, from close to; and what is in the room, while one leans in
      var key = st.key, inner = !q && st.near[st.parts[id]], m = inner && inner.spots[id];
      if (m) { q = { x: m[0], y: m[1], w: m[2], h: m[3] }; key = inner.key; } else if (!q && st.lean && st.base && st.base.room === st.room) { q = st.base.hot[id]; key = st.base.key; }
      if (!q || !key) return '';
      var side = Math.max(0.14, Math.min(1, Math.max(q.w * 1.5, q.h) / 100 * 1.06)), H = size / side, W = H * 1.5;
      var x = Math.max(0, Math.min(W - size, (q.x + q.w / 2) / 100 * W - size / 2)), y = Math.max(0, Math.min(H - size, (q.y + q.h / 2) / 100 * H - size / 2));
      var d = env.dial ? env.dial(key) : null, k = d ? d.w / W : 0;
      return '<span class="kp-crop" style="width:' + size + 'px;height:' + size + 'px;background-image:url(&quot;' + esc(I.url(key)) + '&quot;);background-size:' + W.toFixed(1) + 'px ' + H.toFixed(1) + 'px;background-position:-' + x.toFixed(1) + 'px -' + y.toFixed(1) + 'px">' + (d ? I.hands(d, env.mins(), [x * k, y * k, size * k, size * k]) : '') + '</span>';
    }
    function hots(v, by) {
      if (!st.pic) return;
      var box = st.pic.querySelector('.kp-sv-hots'), list = hotsOf(v, by), html = '';
      st.hot = {};
      list.forEach(function (q) {
        st.hot[q.id] = q;
        var nm = capital(nameOf(q.id, by)), it = S.items[q.id] || (S.features || {})[q.id] || {}, fresh = !it.w && !env.touched(q.id), r = env.ask ? env.ask('on', q.id) : null, into = !st.lean && st.near[q.id];
        // what is in it counts as well: something there not looked at yet, or somebody's puzzle
        if (into) Object.keys(into.spots).forEach(function (t) { if (!by[t] && (v.features || []).indexOf(t) < 0) return; if (own(t) && !env.touched(t)) fresh = true; r = r || (env.ask ? env.ask('on', t) : null); });
        html += '<button type="button" class="kp-sv-h' + (fresh ? ' is-new' : '') + (st.focus === q.id ? ' is-on' : '') + (q.small ? ' is-small' : '') + '" data-th="' + esc(q.id) + '" aria-label="' + esc(nm) + '" style="left:' + q.x.toFixed(2) + '%;top:' + q.y.toFixed(2) + '%;width:' + q.w.toFixed(2) + '%;height:' + q.h.toFixed(2) + '%">' +
          (q.small ? env.art(q.id, 40) : '') + '<span class="kp-sv-hl">' + (into ? LENS : '') + esc(nm) + '</span></button>' +
          (r ? '<button type="button" class="kp-sv-q" data-ask="' + esc(r.id) + '" aria-label="A puzzle: ' + esc(r.title) + '" style="left:' + (q.x + q.w).toFixed(2) + '%;top:' + q.y.toFixed(2) + '%">?</button>' : '');
      });
      if (st.scene) html += figures(v);
      if (!st.lean) st.base = { room: v.room, key: st.key, hot: st.hot };
      if (html === st.sig.hots) return;
      st.sig.hots = html;
      var at = document.activeElement, was = at && box.contains(at) ? at.getAttribute('data-th') : null;
      box.innerHTML = html;
      if (was && (at = box.querySelector('[data-th="' + was + '"]'))) at.focus({ preventScroll: true });   // (reached with the Tab key: it stays there)
    }
    // in a drawn room the people stand in it
    function figures(v) {
      var ids = v.npcs.filter(function (n) { return S.npcs[n] && Sc.person(env.set, n); }), withYou = !env.many && v.partner.same && v.partner.joined && Sc.person(env.set, v.them) ? [v.them] : [];   // (of three or four, the row at the top says who is here)
      var spots = Object.keys(st.hot || {}).map(function (k) { return st.hot[k]; });
      var at = Sc.place(st.scene, ids.concat(withYou), {
        was: st.stood && st.stood.room === v.room ? st.stood.at : null,
        lying: spots.filter(function (q) { return q.small; }).map(function (q) { return [(q.x + q.w / 2) * 3.6, (q.y + q.h) * 2]; }),
        mind: spots.filter(function (q) { return !q.small && own(q.id); }).map(function (q) { return [q.x * 3.6, q.y * 2, q.w * 3.6, q.h * 2]; })
      });
      st.stood = { room: v.room, at: at };
      return ids.concat(withYou).sort(function (a, b) { return at[a][1] - at[b][1]; }).map(function (n) {
        var q = at[n], cut = q[2] ? Math.max(0, (q[1] + 2 - q[2]) / 96 * 100) : 0, mate = !S.npcs[n], nm = mate ? v.partner.name : S.npcs[n].name;
        var r = !mate && env.ask ? env.ask('by', n) : null, news = !mate && v.talking !== n ? env.fresh(n) : 0;
        if (v.ended) return '<span class="kp-sv-fig" style="left:' + ((q[0] - 15) / 3.6).toFixed(2) + '%;top:' + ((q[1] - 94) / 2).toFixed(2) + '%;width:' + (30 / 3.6).toFixed(2) + '%;height:48%"><svg viewBox="-4 -10 48 96" aria-hidden="true"' + (cut ? ' style="clip-path:inset(0 0 ' + cut.toFixed(1) + '% 0)"' : '') + '>' + Sc.figure(Sc.person(env.set, n)) + '</svg></span>';
        return '<button type="button" class="kp-sv-fig' + (v.talking === n ? ' is-on' : '') + (mate ? ' is-mate' : '') + '" ' + (mate ? 'data-mate="1"' : 'data-npc="' + esc(n) + '"') + ' aria-label="' + esc(mate ? nm : 'Talk to ' + nm) + '" style="left:' + ((q[0] - 15) / 3.6).toFixed(2) + '%;top:' + ((q[1] - 94) / 2).toFixed(2) + '%;width:' + (30 / 3.6).toFixed(2) + '%;height:48%">' +
          '<svg viewBox="-4 -10 48 96" aria-hidden="true"' + (cut ? ' style="clip-path:inset(0 0 ' + cut.toFixed(1) + '% 0)"' : '') + '>' + Sc.figure(Sc.person(env.set, n)) + '</svg>' + (news ? '<i class="kp-sv-new"></i>' : '') + '<span class="kp-sv-hl">' + esc(capital(nm)) + '</span></button>' +
          (r ? '<button type="button" class="kp-sv-q" data-ask="' + esc(r.id) + '" aria-label="A puzzle from ' + esc(nm) + '" style="left:' + ((q[0] + 9) / 3.6).toFixed(2) + '%;top:' + ((q[1] - 88) / 2).toFixed(2) + '%">?</button>' : '');
      }).join('');
    }

    // ------------------------------------------------------------------ the row at its foot
    function rows(v, a) {
      var html = '', by = a ? a.by : {}, drawn = st.scene, tiles = [];
      if (v.ended || st.lean) { $('.kp-sv-more').hidden = true; if (st.sig.row !== html) row.innerHTML = html; st.sig.row = html; return; }   // (from close to there is nobody and nothing in between)
      var people = v.npcs.filter(function (n) { return S.npcs[n]; });
      // whoever you are talking with is first, and large; in a drawn room the others stand in it
      if (v.talking && people.indexOf(v.talking) >= 0) people = [v.talking].concat(people.filter(function (n) { return n !== v.talking; }));
      people.forEach(function (n) {
        var on = v.talking === n, inRoom = drawn && Sc.person(env.set, n);
        if (inRoom && !on) return;
        tiles.push(n);
        var r = env.ask && !inRoom ? env.ask('by', n) : null, news = on ? 0 : env.fresh(n), nm = S.npcs[n].name;
        html += '<div class="kp-sv-c is-who' + (on ? ' is-on' : '') + '"><button type="button" class="kp-sv-who" data-npc="' + esc(n) + '" aria-label="' + esc((on ? 'Talking with ' : 'Talk to ') + nm) + '" title="' + esc(nm) + '"><span class="kp-sv-face">' + env.face(n, on ? 78 : 46) + '</span>' + (news ? '<i class="kp-sv-new"></i>' : '') + '<span class="kp-sv-n">' + esc(capital(nm)) + '</span></button>' +
          (on && env.side && env.side() && env.look(n) ? '<div class="kp-sv-md">' + env.look(n) + '</div>' : '') +   // (there the bar has no room for it)
          (r ? '<button type="button" class="kp-sv-q" data-ask="' + esc(r.id) + '" aria-label="A puzzle from ' + esc(nm) + '">?</button>' : '') + '</div>';
      });
      if (!env.many && v.partner.joined && v.partner.same && !(drawn && (Sc.person(env.set, v.them) || !env.wide()))) {
        tiles.push('@mate');
        html += '<div class="kp-sv-c is-who is-mate"><button type="button" class="kp-sv-who" data-mate="1" aria-label="' + esc(v.partner.name) + ', your partner" title="' + esc(v.partner.name) + '"><span class="kp-sv-face">' + env.mateFace(46) + '</span><span class="kp-sv-n">' + esc(v.partner.name) + '</span></button></div>';
      }
      // on a phone the world's own things are behind the number in the corner: there they would lie on what is in the picture
      var corner = !env.wide() && !!(st.key || st.scene), left = 0;
      if (a && !v.talking) {
        var o = { items: S.items, features: S.features || {}, hot: Object.assign({}, st.parts, st.hot), most: corner ? 0 : env.wide() ? 6 : 3 }, t = rowThings(a.things, o);
        while (o.most > 0 && buried(tiles.length + t.show.length + (t.left && !corner ? 1 : 0))) { o.most--; t = rowThings(a.things, o); }
        t.show.forEach(function (x) { tiles.push(x.id); });
        st.lost.forEach(function (id) { if (st.hot[id] && tiles.indexOf(id) < 0) t.show.push(by[id] || { id: id, name: nameOf(id, by) }); });
        t.show.forEach(function (x) {
          var it = S.items[x.id] || (S.features || {})[x.id] || {}, r = env.ask ? env.ask('on', x.id) : null, nm = capital(x.name);
          if (r && st.lost.indexOf(x.id) >= 0) r = null;   // (its question mark is in the picture)
          html += '<div class="kp-sv-c"><button type="button" class="kp-sv-t' + (st.focus === x.id ? ' is-on' : '') + (x.take ? ' is-take' : '') + '" data-th="' + esc(x.id) + '" aria-label="' + esc(nm) + '" title="' + esc(nm) + '"><span class="kp-sv-ti">' + env.art(x.id, 34) + '</span>' + (!it.w && !env.touched(x.id) ? '<i class="kp-sv-new"></i>' : '') + '<span class="kp-sv-n">' + esc(nm) + '</span></button>' +
            (r ? '<button type="button" class="kp-sv-q" data-ask="' + esc(r.id) + '" aria-label="A puzzle: ' + esc(r.title) + '">?</button>' : '') + '</div>';
        });
        left = t.left;
        if (left && !corner) html += '<div class="kp-sv-c"><button type="button" class="kp-sv-t is-all" data-sv="all" aria-label="Everything here" title="Everything here"><span class="kp-sv-ti">+' + t.left + '</span><span class="kp-sv-n">More</span></button></div>';
      }
      st.tiles = tiles;
      var more = $('.kp-sv-more'); more.hidden = !(corner && left); if (corner && left) more.textContent = '+' + left;
      if (html === st.sig.row) return;
      st.sig.row = html;
      var x0 = row.scrollLeft; row.innerHTML = html; peek(); row.scrollLeft = x0;
    }
    // more of them than fit: the last one in sight is cut in half, which shows that there are more
    function peek() {
      row.style.gap = '';
      var w = st.rowW = row.clientWidth, x = row.children, sum = 0, k, gap;
      if (row.scrollWidth > w + 4) for (k = 0; k < x.length; sum += x[k++].offsetWidth) if (k && (gap = (w - sum - x[k].offsetWidth / 2) / k) < 12) { row.style.gap = Math.max(1, gap).toFixed(1) + 'px'; break; }
    }

    // would so many tiles leave nothing to tap of a thing of the story's own?
    function buried(n) {
      if (!st.box || !n) return false;
      var w = n * 64 + 8, h = 66, y0 = st.h - h, b = st.box;
      return Object.keys(st.hot || {}).some(function (id) {
        if (!own(id)) return false;
        var q = st.hot[id], x = Math.max(0, b.x + q.x / 100 * b.w), y = b.y + q.y / 100 * b.h, r = Math.min(view.clientWidth, b.x + (q.x + q.w) / 100 * b.w), d = Math.min(st.h, b.y + (q.y + q.h) / 100 * b.h);
        var all = Math.max(0, r - x) * Math.max(0, d - y), over = Math.max(0, Math.min(r, w) - x) * Math.max(0, d - Math.max(y, y0));
        return over > 0 && all - over < Math.min(1600, all * .6);
      });
    }
    // what of the story's own cannot be tapped in the picture, or hardly: it is beyond the edge of it, or under the faces and
    // things along its foot, the ways out, the buttons, or something else that is in it
    function hidden() {
      var b = st.box, w = view.clientWidth, h = st.h, over = b.w - w, roam = over > 8, v0 = view.getBoundingClientRect(), foot = row.parentNode, on = [], ids = Object.keys(st.hot);
      var each = function (l, f) { Array.prototype.forEach.call(l, f); }, hits = function (x, y, l) { return l.some(function (r) { return x > r[0] && x < r[2] && y > r[1] && y < r[3]; }); };
      each(host.querySelectorAll('.kp-sv-tools > *, .kp-sv-clock, .kp-sv-g > *'), function (x) { var r = x.getBoundingClientRect(); if (r.width) on.push([r.left - v0.left, r.top - v0.top, r.right - v0.left, r.bottom - v0.top]); });
      each(row.children, function (x) { var l = x.offsetLeft - row.scrollLeft, t = foot.offsetTop + x.offsetTop; on.push([l, t, Math.min(l + x.offsetWidth, row.offsetLeft + row.offsetWidth), t + x.offsetHeight]); });
      if (!roam) each(free.children, function (x) { var l = parseFloat(x.style.left), t = parseFloat(x.style.top); on.push([l, t, l + x.offsetWidth, t + x.offsetHeight]); });
      var all = ids.map(function (id) { var q = st.hot[id]; return [q.x / 100 * b.w, b.y + q.y / 100 * b.h, (q.x + q.w) / 100 * b.w, b.y + (q.y + q.h) / 100 * b.h]; });
      each(st.pic.querySelectorAll('.kp-sv-hots > .kp-sv-q'), function (x) { var l = parseFloat(x.style.left) / 100 * b.w, t = b.y + parseFloat(x.style.top) / 100 * b.h; all.push([l - 20, t - 20, l + 20, t + 20]); });
      return ids.filter(function (id, i) {
        if (!own(id)) return false;
        // room for a finger, 20 by 20, or most of what is smaller; and a picture wider than its box can be moved: wherever it is
        var r = all[i], upon = all.slice(i + 1), some = function (a, b) { return Math.min(4, Math.ceil((b - a) / 5 * .7)); }, wide = some(r[0], r[2]), tall = some(r[1], r[3]);
        return (roam ? [0, -over / 4, -over / 2, -over * .75, -over] : [b.x]).every(function (bx) {
          var up = [], x0 = Math.max(0, r[0] + bx) + 2.5, x1 = Math.min(w, r[2] + bx), y, x, k, run;
          for (y = Math.max(0, r[1]) + 2.5; y < Math.min(h, r[3]); y += 5) for (x = x0, k = run = 0; x < x1; x += 5, k++) {
            up[k] = hits(x, y, on) || hits(x - bx, y, upon) ? 0 : (up[k] || 0) + 1;
            run = up[k] >= tall ? run + 1 : 0; if (run >= wide) return false;
          }
          return true;
        });
      });
    }
    // and has a tile of its own in the row: worked out again when something is not where it was
    function spare(v, a) {
      var b = st.box, w = view.clientWidth, more = $('.kp-sv-more');
      var sig = JSON.stringify([st.room, st.key, st.lean, v.talking, st.h, w, b.w, b.h, b.y, b.w - w > 8 ? 0 : b.x, st.hot, st.tiles, st.sig.ways, more.hidden ? 0 : more.textContent.length, clock.hidden, st.pic ? st.pic.querySelectorAll('.kp-sv-hots > .kp-sv-q').length : 0]);
      if (sig === st.sig.lost) return;
      st.sig.lost = sig;
      var had = st.lost.length; st.lost = [];
      if (st.lean || v.talking || v.ended || !st.pic || !st.h) return;
      if (had) { rows(v, a); freeWays(); }
      for (var k = 0, l; k < 4; k++) {
        l = hidden().filter(function (id) { return st.lost.indexOf(id) < 0; });
        if (!l.length) break;
        st.lost = st.lost.concat(l); rows(v, a); freeWays();
      }
    }

    // ------------------------------------------------------------------ the ways out
    function wayHtml(x) {
      var rm = S.rooms && S.rooms[x.to], nm = capital(!x.known ? SAY[x.dir] : !env.wide() && x.name.length > 14 && rm && rm.short ? rm.short : x.name);
      return '<button type="button" class="kp-sv-way' + (x.open ? '' : ' is-shut') + (x.known ? '' : ' is-unknown') + '" data-dir="' + esc(x.dir) + '" aria-label="' + esc(SAY[x.dir] + ': ' + (x.known ? x.name : 'somewhere new') + (x.open ? '' : ', no way through yet')) + '" title="' + esc(SAY[x.dir] + (x.known ? ' · ' + x.name : '')) + '">' + arrow(x.dir) + '<span>' + esc(nm) + '</span></button>';
    }
    function ways(v) {
      if (st.lean) {
        st.exits = v.exits;
        if (st.sig.ways === 'lean') return;
        st.sig.ways = 'lean'; free.innerHTML = '';
        Object.keys(side).forEach(function (k) { side[k].innerHTML = k === 'foot' ? '<button type="button" class="kp-sv-way is-back" data-sv="back" title="Back to the room (Esc)">' + arrow('s') + '<span>Step back</span></button>' : ''; });
        return;
      }
      var g = { left: [], top: [], right: [], foot: [] }, loose = [], own;
      // where each one's door is, in percent: a drawn room knows its own, a painting has them marked
      if (st.scene) { own = {}; var sw = st.scene.ways || {}; Object.keys(EDGE).forEach(function (d) { var q = sw[d] || EDGE[d]; own[d] = [q[0] / 3.6, q[1] / 2]; }); }
      else own = (env.spots && (env.spots(env.set, v.room, st.key) || [])[1]) || {};
      var order = ['nw', 'w', 'sw', 'u', 'n', 'in', 'ne', 'e', 'se', 'out', 'd', 's'];
      var exits = v.ended ? [] : v.exits;
      exits.slice().sort(function (a, b) { return order.indexOf(a.dir) - order.indexOf(b.dir); }).forEach(function (x) {
        if (own[x.dir]) loose.push([x, own[x.dir]]); else g[SIDE[x.dir] || 'top'].push(x);
      });
      var sig = JSON.stringify([exits, loose.map(function (l) { return l[1]; }), env.wide()]);
      st.exits = exits;
      if (sig === st.sig.ways) return;
      st.sig.ways = sig;
      Object.keys(side).forEach(function (k) { side[k].innerHTML = g[k].map(wayHtml).join(''); });
      free.innerHTML = loose.map(function (l) { return wayHtml(l[0]).replace('<button ', '<button data-at="' + l[1][0] + ',' + l[1][1] + '" '); }).join('');
    }
    // a way out is at its own door: kept inside the picture, off the people and things along its foot, off
    // each other, and not on the only place where something of the story's own could be tapped
    function freeWays() {
      if (!st.box || !free.children.length) return;
      var w = view.clientWidth, h = st.h, b = st.box, taken = [], v0 = view.getBoundingClientRect();
      var add = function (x) { if (x && x.offsetWidth) { var r = x.getBoundingClientRect(); if (r.width && r.right > v0.left && r.left < v0.right) taken.push([r.left - v0.left - 3, r.top - v0.top - 2, r.width + 6, r.height + 4]); } };
      [host.querySelector('.kp-sv-tools'), clock, ons[0], ons[1]].concat(Object.keys(side).map(function (k) { return side[k]; }), Array.prototype.slice.call(row.children), Array.prototype.slice.call(host.querySelectorAll('.kp-sv-c > .kp-sv-q'))).forEach(add);
      var hit = function (x, y, bw, bh) { return taken.some(function (t) { return x < t[0] + t[2] && t[0] < x + bw && y < t[1] + t[3] && t[1] < y + bh; }); };
      // the question marks in the picture, from where they are put: the picture itself may still be sliding in
      if (st.pic) Array.prototype.forEach.call(st.pic.querySelectorAll('.kp-sv-q'), function (x) {
        var th = x.previousElementSibling, q = th && st.hot && st.hot[th.getAttribute('data-th')], px = function (c) { return b.x + c[0] / 100 * b.w; }, py = function (c) { return b.y + c[1] / 100 * b.h; };
        // on a thing at the edge of the picture, or under the buttons: another corner of it, one that can be seen
        var c = q && [[q.x + q.w, q.y], [q.x, q.y], [q.x + q.w, q.y + q.h / 2], [q.x, q.y + q.h / 2], [q.x + q.w / 2, q.y + q.h / 2]].filter(function (c) { return px(c) > 13 && px(c) < w - 13 && py(c) > 13 && py(c) < h - 13 && !hit(px(c) - 12, py(c) - 12, 24, 24); })[0];
        if (c) { x.style.left = c[0].toFixed(2) + '%'; x.style.top = c[1].toFixed(2) + '%'; }
        c = [parseFloat(x.style.left), parseFloat(x.style.top)]; taken.push([px(c) - 15, py(c) - 14, 30, 28]);
      });
      var spots = Object.keys(st.hot || {}).filter(own).map(function (id) { var q = st.hot[id]; return [b.x + q.x / 100 * b.w, b.y + q.y / 100 * b.h, q.w / 100 * b.w, q.h / 100 * b.h]; });
      // faces, and the puzzles people have for you
      var k = b.w / 360, heads = st.scene && st.stood ? Object.keys(st.stood.at).map(function (n) { var q = st.stood.at[n]; return [b.x + (q[0] - 10) * k, b.y + (q[1] - 90) * k, 28 * k, 30 * k]; }) : [];
      var hides = function (x, y, bw, bh) { return heads.filter(function (s) { return x < s[0] + s[2] && s[0] < x + bw && y < s[1] + s[3] && s[1] < y + bh; }).length + spots.filter(function (s) { var ow = Math.min(s[0] + s[2], x + bw) - Math.max(s[0], x), oh = Math.min(s[1] + s[3], y + bh) - Math.max(s[1], y); return ow > 0 && oh > 0 && s[2] * s[3] - ow * oh < Math.max(500, s[2] * s[3] * .35); }).length + spots.reduce(function (n, s) { var ow = Math.min(s[0] + s[2], x + bw) - Math.max(s[0], x), oh = Math.min(s[1] + s[3], y + bh) - Math.max(s[1], y); return n + (ow > 0 && oh > 0 && s[2] * s[3] < 9000 ? ow * oh / (s[2] * s[3]) * (s[2] * s[3] < 5000 ? 1.2 : .5) : 0); }, 0); };
      Array.prototype.forEach.call(free.children, function (el) {
        var q = el.getAttribute('data-at').split(','), bw = el.offsetWidth, bh = el.offsetHeight, mx = Math.max(5, w - bw - 5), my = Math.max(5, h - 5 - bh);
        var x0 = Math.max(5, Math.min(mx, b.x + q[0] / 100 * b.w - bw / 2)), y0 = Math.max(5, Math.min(my, b.y + q[1] / 100 * b.h - bh / 2)), best = [x0, y0], cost = 1e9, dx, dy, x, y, c;
        for (dy = -90; dy <= 90; dy += 5) for (dx = -160; dx <= 160; dx += 10) {
          x = Math.max(5, Math.min(mx, x0 + dx)); y = Math.max(5, Math.min(my, y0 + dy)); c = Math.abs(y - y0) + Math.abs(x - x0) * 1.3;
          if (c >= cost || hit(x, y, bw, bh)) continue;
          c += hides(x, y, bw, bh) * 34;
          if (c < cost) { cost = c; best = [x, y]; }
        }
        taken.push([best[0], best[1], bw, bh]);
        el.style.left = Math.round(best[0]) + 'px'; el.style.top = Math.round(best[1]) + 'px';
      });
    }

    // ------------------------------------------------------------------ the bar under it
    function tile(o) {
      return '<button type="button" class="kp-dk-t" data-cmd="' + esc(o.cmd) + '" title="' + esc(o.name) + '"><span class="kp-dk-ti' + (o.face ? ' is-face' : '') + '">' + o.art + '</span><span>' + esc(o.name) + '</span></button>';
    }
    function bar(v, by) {
      var html = '', mode = 'goal', bag = env.bag();
      if (st.aim && st.aim.id && !(by[st.aim.id] || bag.indexOf(st.aim.id) >= 0)) st.aim = null;
      if (st.aim && st.aim.npc && v.npcs.indexOf(st.aim.npc) < 0) st.aim = null;
      if (st.focus && !(by[st.focus] || bag.indexOf(st.focus) >= 0 || (v.features || []).indexOf(st.focus) >= 0)) st.focus = null;
      if (v.ended) mode = 'told';
      else if (st.aim) {
        mode = 'aim';
        var m = aims(v, by);
        html = '<div class="kp-dk-aim"><span class="kp-dk-say">' + esc(m.title) + '</span><div class="kp-dk-ts">' + (m.list.length ? m.list.map(tile).join('') : '<span class="kp-muted">' + esc(m.none) + '</span>') + '</div></div>' + x('Never mind');
      } else if (st.focus) {
        mode = 'thing';
        var id = st.focus, acts = env.acts(id), nm = capital(nameOf(id, by));
        html = '<button type="button" class="kp-dk-pic" data-dk="more" aria-label="' + esc(nm) + ': more" title="' + esc(nm) + '">' + env.art(id, 38) + '</button><div class="kp-dk-b"><b class="kp-dk-n">' + esc(nm) + '</b><div class="kp-dk-acts">' +
          acts.map(function (a, i) { return '<button type="button" class="kp-dk-a' + (a.main ? ' is-main' : '') + '" data-act="' + i + '">' + esc(a.label) + '</button>'; }).join('') + '<button type="button" class="kp-dk-a is-more" data-dk="more">More</button></div></div>' + x('Close');
        dock._acts = acts;
      } else if (v.talking && S.npcs[v.talking]) {
        mode = 'talk';
        var n = v.talking, lk = env.look(n), wt = env.watch ? env.watch(n) : 0;   // 1: could be watched as they answer, 2: is
        html = '<div class="kp-dk-b"><b class="kp-dk-n">' + esc(S.npcs[n].name) + '</b><div class="kp-dk-acts">' + (env.talks && env.talks() || env.side && env.side() ? '' : lk || '') +
          (wt ? '<button type="button" class="kp-dk-a is-watch' + (wt > 1 ? ' is-on' : '') + '" data-dk="watch" aria-pressed="' + (wt > 1) + '" title="' + (wt > 1 ? 'You are watching their face and hands' : 'Watch their face and hands as they answer') + '">' + env.icon('eye', 14) + (wt > 1 ? 'Watching' : 'Watch') + '</button>' : '') +
          (bag.length ? '<button type="button" class="kp-dk-a" data-dk="show">Show…</button><button type="button" class="kp-dk-a" data-dk="give">Give…</button>' : '') +
          '</div></div><button type="button" class="kp-dk-hint is-icon" data-dk="hint" aria-label="Hint" title="Hint">' + env.icon('hint', 15) + '</button>' +
          '<button type="button" class="kp-dk-a is-bye" data-dk="bye">Goodbye</button>';   // (never cut off, whatever else there is)
      } else {
        var open = v.goals.filter(function (g) { return !g.done; }), g = env.goalNow(open), ot = !g && env.other ? env.other() : null;
        // nothing left for this one of the two to do: what the other is after, and a tap makes you them
        html = ot ? '<button type="button" class="kp-dk-goal is-mate" data-dk="mate">' + env.mateFace(24) + '<span><b>' + esc(ot.name) + '</b> ' + env.rich(ot.text) + '</span></button><button type="button" class="kp-dk-hint" data-dk="hint">' + env.icon('hint', 15) + '<span>Hint</span></button>' : '<button type="button" class="kp-dk-goal" data-dk="notes" title="What you’re after">' + env.icon('flag', 14) + '<span>' + (g ? (env.goal || env.rich)(g.text).replace(/ role="button" tabindex="0"/g, '') : 'Look around.') + '</span>' + (open.length > 1 ? '<i>+' + (open.length - 1) + '</i>' : '') + '</button>' +
          '<button type="button" class="kp-dk-hint" data-dk="hint">' + env.icon('hint', 15) + '<span>Hint</span></button>';
      }
      var hd = st.head ? header(v) : '';
      if (hd !== st.sig.talk) { st.sig.talk = hd; talkBox.innerHTML = hd; talkBox.hidden = !hd; }
      if (html === st.sig.dock) return;
      st.sig.dock = html;
      dock.className = 'kp-dock is-' + mode;
      host.classList.toggle('is-aiming', mode === 'aim' && !!st.aim.id && st.aim.verb !== 'on');   // the room's things light up when one of them is what it is for
      inner.innerHTML = html;
      env.relayout();
    }
    function x(label) { return '<button type="button" class="kp-dk-x" data-dk="x" aria-label="' + label + '" title="' + label + '">' + env.icon('close', 15) + '</button>'; }
    // what a thing could be used on, or what could be shown to somebody: { title, list: [{ name, cmd, art }], none }
    function aims(v, by) {
      var m = st.aim, low = function (id) { return nameOf(id, by).toLowerCase(); }, list = [], bag = env.bag();
      var ofBag = function (cmd) { bag.forEach(function (id) { if (id !== m.id && !(S.items[id] || {}).part) list.push({ name: capital(nameOf(id, by)), cmd: cmd(low(id)), art: env.art(id, 30) }); }); };
      if (m.npc) {
        var who = S.npcs[m.npc].name;
        ofBag(function (nm) { return m.verb + ' ' + nm + ' to ' + who.toLowerCase(); });
        return { title: (m.verb === 'give' ? 'Give ' : 'Show ') + who, list: list, none: 'There is nothing in your bag.' };
      }
      if (m.mate) {
        var mn = env.mateName(m.who), near = env.many ? (v.others || []).some(function (q) { return q.lane === m.who && q.same; }) : !!(v.partner && v.partner.same), how = m.verb === 'show' ? 'Show ' : near ? 'Hand ' : 'Send ';
        ofBag(function (nm) { return (m.verb === 'show' ? 'show ' : near ? 'give ' : 'send ') + nm + ' to ' + mn.toLowerCase(); });
        return { title: how + mn, list: list, none: 'There is nothing in your bag.' };
      }
      var nm0 = low(m.id);
      if (m.verb === 'on') { ofBag(function (nm) { return 'use ' + nm + ' on ' + nm0; }); return { title: 'On the ' + nm0 + ', use', list: list, none: 'There is nothing in your bag.' }; }
      var cmd = function (nm) { return m.verb === 'combine' ? 'combine ' + nm0 + ' with ' + nm : 'use ' + nm0 + ' on ' + nm; };
      if (m.verb !== 'combine') {
        v.npcs.forEach(function (n) { if (S.npcs[n]) list.push({ name: S.npcs[n].name, cmd: cmd(S.npcs[n].name.toLowerCase()), art: env.face(n, 30), face: true }); });
        var own = [], rest = [];
        Object.keys(by).forEach(function (id) { if (id === m.id) return; var it = S.items[id] || (S.features || {})[id]; (it && !it.w ? own : rest).push(id); });
        (v.features || []).forEach(function (id) { if (own.indexOf(id) < 0 && rest.indexOf(id) < 0) own.push(id); });
        own.concat(rest).slice(0, 40).forEach(function (id) { list.push({ name: capital(nameOf(id, by)), cmd: cmd(low(id)), art: env.art(id, 30) }); });
      }
      ofBag(cmd);
      return { title: m.verb === 'combine' ? 'Put the ' + nm0 + ' together with' : 'Use the ' + nm0 + ' on', list: list, none: 'There is nothing to use it on here.' };
    }

    // ------------------------------------------------------------------ all of it
    function render() {
      if (st.dead) return;
      var v = null; try { v = env.view(); } catch (e) { return; }
      var a = env.around(), by = a ? a.by : {};
      if (st.room !== v.room) { st.lean = null; if (st.room != null) { st.aim = null; if (env.bag().indexOf(st.focus) < 0) st.focus = null; } }
      if (v.talking && v.talking !== st.talk) { st.focus = null; st.aim = null; st.lean = null; }
      st.talk = v.talking;
      if (v.talking !== st.room4) st.room4 = null;
      var hd = heads(v);
      if (hd !== !!st.head) {
        // at once: a page of words that is laid out anew for a fifth of a second is no help to anybody
        st.head = hd; host.classList.toggle('is-talking', hd); host.classList.add('is-still'); clearTimeout(st.stillT); st.stillT = setTimeout(function () { host.classList.remove('is-still'); }, 60);
      }
      if (v.ended) st.focus = st.aim = null;
      host.classList.toggle('is-told', !!v.ended);
      nearBy(v, by); host.classList.toggle('is-near', !!st.lean);
      if (!off()) {
        picture(v, by); st.room = v.room;
        hots(v, by); rows(v, a); ways(v); sky(v); clocks();
        var c = env.clock ? env.clock() : null, ch = c ? env.icon('clock', 14) + '<b>' + esc(c.label) + '</b>' : '';
        clock.hidden = !c; host.classList.toggle('is-timed', !!c);
        if (ch !== st.sig.clock) { st.sig.clock = ch; clock.innerHTML = ch; if (c) { clock.title = c.title || ''; clock.setAttribute('aria-label', c.title || c.label); } }
      } else st.room = v.room;
      bar(v, by);
      var b0 = JSON.stringify(st.box); layout();
      if (!off() && st.box && JSON.stringify(st.box) !== b0) { rows(v, a); freeWays(); }   // the row fits the size it has now
      if (!off() && st.box) spare(v, a);
    }
    // the weather over an open place: it moves, where the painting cannot
    function sky(v) {
      var w = v.world && v.world.weather, k = w && w.open ? WET[w.id] || '' : '';
      if (st.sig.wx === k) return;
      st.sig.wx = k; wx.hidden = !k; wx.className = 'kp-sv-wx' + (k ? ' is-' + k : '');
    }

    // ------------------------------------------------------------------ taps
    function focus(id) { st.focus = id; st.aim = null; st.sig.hots = st.sig.row = null; render(); }
    function aim(verb, id) { st.aim = id.charAt(0) === '@' ? { verb: verb, mate: 1, who: id === '@mate' ? null : id.slice(1) } : S.npcs[id] ? { verb: verb, npc: id } : { verb: verb, id: id }; render(); if (st.size === 'slim' && !off()) layout(); }
    // the bar lets go of what is in it; with nothing in it but what one leans in to, one steps back
    function clear() {
      var had = st.focus || st.aim, back = st.lean && !st.aim && (!st.focus || st.focus === st.lean);
      st.focus = st.aim = null;
      if (back) lean(null); else if (had) { st.sig.hots = st.sig.row = null; render(); }
      return !!(had || back);
    }
    function thing(id) {
      var a = env.around(), nm = nameOf(id, a ? a.by : {}).toLowerCase();
      if (st.aim && st.aim.id && st.aim.verb !== 'on' && st.near[id] && st.lean !== id && id !== st.aim.id) { lean(id); return; }   // something in hand: closer first, to see what in there it is for
      if (st.aim && st.aim.id && st.aim.verb !== 'on') { var m = st.aim; if (id === m.id) return; clearAim(); env.say(m.verb === 'combine' ? 'combine ' + nameOf(m.id, a && a.by).toLowerCase() + ' with ' + nm : 'use ' + nameOf(m.id, a && a.by).toLowerCase() + ' on ' + nm); return; }
      st.aim = null; if (st.near[id] && st.lean !== id) lean(id);
      st.focus = id; bring(id); st.sig.hots = st.sig.row = null;
      env.act(id);
      render();
    }
    function clearAim() { st.aim = null; }
    function person(n) {
      if (n === st.talk && env.talks && env.talks() && !st.aim) { roomy(); return; }   // (whom one talks to already: their header again)
      if (st.aim && st.aim.id && st.aim.verb === 'use') { var m = st.aim, a = env.around(); clearAim(); env.say('use ' + nameOf(m.id, a && a.by).toLowerCase() + ' on ' + S.npcs[n].name.toLowerCase()); return; }
      st.focus = st.aim = null;
      env.talk(n);
    }
    function flash() {
      clearTimeout(st.flashT);
      var on = !host.classList.contains('is-flash');
      host.classList.toggle('is-flash', on);
      if (!on) return;
      spread();
      if (!host.querySelector('.kp-sv-h, .kp-sv-fig')) { host.classList.remove('is-flash'); env.all(); return; }
      st.flashT = setTimeout(function () { host.classList.remove('is-flash'); }, 3200);
    }
    // somebody points at it: it is ringed a moment, with its name
    function point(id) {
      if (!st.lean && st.parts[id] && !st.hot[id]) id = st.parts[id];
      [].forEach.call(host.querySelectorAll('.kp-sv [data-th], .kp-sv [data-npc]'), function (b) {
        if (b.getAttribute('data-th') !== id && b.getAttribute('data-npc') !== id) return;
        b.classList.add('is-point'); setTimeout(function () { b.classList.remove('is-point'); }, 3600);
      });
    }
    // the names, all at once: off each other
    function spread() {
      var done = [];
      Array.prototype.slice.call(host.querySelectorAll('.kp-sv-hl')).map(function (l) { l.style.transform = ''; return [l, l.getBoundingClientRect()]; }).sort(function (a, b) { return a[1].top - b[1].top; }).forEach(function (q) {
        var r = q[1], dy = 0, n = 0, hit = function () { return done.filter(function (d) { return r.left < d[2] && d[0] < r.right && r.top + dy < d[3] && d[1] < r.bottom + dy; })[0]; }, d;
        while ((d = hit()) && n++ < 8) dy = d[3] - r.top + 3;
        done.push([r.left, r.top + dy, r.right, r.bottom + dy]);
        if (dy) q[0].style.transform = 'translate(-50%, calc(-50% + ' + Math.round(dy) + 'px))';
      });
    }
    // an empty spot: a ring where you touched, and perhaps something small that somebody hid there
    // a touch of the picture itself: a ring where it was; a coin, when there was one (env.coin). Things
    // and people can have a coin on them, too: that one is found, and they are looked at all the same
    function poke(ev, found) {
      if (!st.box || !st.h || (found && !ev.detail)) return;
      var r = view.getBoundingClientRect(), px = ev.clientX - r.left, py = ev.clientY - r.top, b = st.box;
      var x = (px - b.x) / b.w * 100, y = (py - b.y) / b.h * 100;
      var coin = !!env.coin && !st.lean && x >= 0 && x <= 100 && y >= 0 && y <= 100 && env.coin(x, y, 24 / b.w * 100, 24 / b.h * 100);
      if (found && !coin) return;
      var ring = document.createElement('i');
      ring.className = coin ? 'kp-sv-coin' : 'kp-sv-ring'; ring.style.left = px + 'px'; ring.style.top = py + 'px';
      if (coin) ring.innerHTML = COIN;
      view.appendChild(ring); setTimeout(function () { ring.remove(); }, coin ? 1100 : 600);
    }
    view.addEventListener('click', function (ev) {
      if (st.panned) { st.panned = false; return; }
      var t = ev.target, b = t.closest('[data-ask]');
      if (b) { env.asked(b.getAttribute('data-ask')); return; }
      if ((b = t.closest('.kp-sv-md button'))) { does(b); return; }
      if ((b = t.closest('.kp-sv-talk'))) { if ((b = t.closest('button')) && b.getAttribute('data-dk') !== 'room') does(b); else roomy(); return; }
      if ((b = t.closest('[data-sv]'))) { var what = b.getAttribute('data-sv'); if (what === 'eye') flash(); else if (what === 'back') lean(null); else env.all(); return; }
      if ((b = t.closest('.kp-sv-clock'))) { env.clockTap(); return; }
      if ((b = t.closest('[data-on]'))) { along(+b.getAttribute('data-on')); return; }
      if ((b = t.closest('[data-dir]'))) { st.focus = st.aim = null; env.go(b.getAttribute('data-dir')); return; }
      if ((b = t.closest('[data-npc]'))) { person(b.getAttribute('data-npc')); return; }
      if ((b = t.closest('[data-mate]'))) { env.mate(); return; }
      if ((b = t.closest('[data-th]'))) { host.classList.remove('is-flash'); if (b.closest('.kp-sv-g') || !b.closest('.kp-sv-row')) poke(ev, true); thing(b.getAttribute('data-th')); return; }
      if (host.classList.contains('is-flash')) { host.classList.remove('is-flash'); return; }
      poke(ev);
    });
    dock.addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      var w = ev.target.closest('.kp-w'); if (w) { env.say(w.getAttribute('data-v')); return; }   // something to do, written in the goal
      var cmd = b.getAttribute('data-cmd');
      if (cmd) { clearAim(); env.say(cmd); render(); return; }
      does(b);
    });
    function does(b) {
      var k = b.getAttribute('data-dk'), i = b.getAttribute('data-act');
      if (i != null) {
        var a = (dock._acts || [])[+i], id = st.focus; if (!a) return;
        if (a.aim) aim(a.aim, id); else if (a.run) a.run(); else env.say(a.cmd);
        return;
      }
      if (k === 'x') clear();
      else if (k === 'more') env.more(st.focus);
      else if (k === 'hint') env.hint();
      else if (k === 'notes') env.notes();
      else if (k === 'mate') env.mate();
      else if (k === 'bye') env.say('bye');
      else if (k === 'mood') env.mood(st.talk);
      else if (k === 'watch') { if (env.watch(st.talk) === 1) env.say('watch ' + S.npcs[st.talk].name.toLowerCase()); }
      else if (k === 'show' || k === 'give') aim(k, st.talk);
    }
    // a drag on a picture bigger than its box moves it: up and down, or from side to side
    view.addEventListener('pointerdown', function (ev) {
      if (!st.box || st.head || (ev.pointerType === 'mouse' && ev.button) || ev.target.closest('.kp-sv-row')) return;
      var tall = st.drawn ? 0 : st.box.h - st.h, wide = st.box.w - view.clientWidth, moved = false, a0 = st.on, p0 = st.pan, x0 = ev.clientX, y0 = ev.clientY;
      if (tall < 8 && wide <= 8) return;
      var at = function (v0, d, over) { return Math.max(0, Math.min(1, v0 - d / over)); };
      var mv = function (e) {
        var dx = wide > 8 ? e.clientX - x0 : 0, dy = tall >= 8 ? e.clientY - y0 : 0;
        if (!moved && Math.max(Math.abs(dx), Math.abs(dy)) < 7) return;
        moved = st.moving = true;
        if (wide > 8) { st.on = at(a0, dx, wide); st.held = true; }
        if (tall >= 8) st.pan = at(p0, dy, tall);
        place();
      };
      var up = function (e) { st.moving = false; root.removeEventListener('pointermove', mv); root.removeEventListener('pointerup', up); root.removeEventListener('pointercancel', up); if (moved && e.type === 'pointerup') { st.panned = true; setTimeout(function () { st.panned = false; }, 60); } };
      root.addEventListener('pointermove', mv); root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
    });
    // the grip: a tap makes it bigger, or as it was; a drag sets it
    function setSize(z) { st.size = z; env.setPref('stage', z); layout(); }
    grip.addEventListener('pointerdown', function (ev) {
      if (ev.pointerType === 'mouse' && ev.button) return;
      ev.preventDefault();
      var y0 = ev.clientY, h0 = st.h, moved = false;
      host.classList.add('is-drag');
      var mv = function (e) { var d = e.clientY - y0; if (!moved && Math.abs(d) < 5) return; moved = true; st.drag = h0 + d; layout(); };
      var up = function (e) {
        root.removeEventListener('pointermove', mv); root.removeEventListener('pointerup', up); root.removeEventListener('pointercancel', up);
        host.classList.remove('is-drag');
        if (!moved) { if (e.type === 'pointerup') bigger(); return; }
        if (st.head) { var far = st.drag > HEAD + 24; st.drag = null; st.skip = Date.now(); if (far) roomy(); else layout(); return; }
        var z = sizes(host.clientWidth, env.section.clientHeight, st.drawn ? 1.8 : 1.5, env.wide()), at = st.drag; st.drag = null; st.skip = Date.now();
        setSize(at < z.normal * 0.55 ? 'slim' : at > (z.normal + z.full) / 2 ? 'full' : 'normal');
      };
      root.addEventListener('pointermove', mv); root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
      st.skip = Date.now();
    });
    function bigger() {
      if (st.talk && env.talks && env.talks()) { roomy(); return; }
      var z = sizes(host.clientWidth, env.section.clientHeight, st.drawn ? 1.8 : 1.5, env.wide());
      setSize(st.size === 'normal' && z.full > z.normal + 12 ? 'full' : st.size === 'normal' ? 'slim' : 'normal');
    }
    // Enter or Space on it (a pointer has had its say already)
    grip.addEventListener('click', function (ev) { if (ev.detail === 0) bigger(); });
    var ro = root.ResizeObserver ? new root.ResizeObserver(function () { root.requestAnimationFrame(layout); }) : null;
    if (ro && env.section) ro.observe(env.section); else root.addEventListener('resize', layout);

    return {
      render: render, focus: focus, aim: aim, clear: clear, layout: layout, flash: flash, point: point, shown: shown,
      focused: function () { return st.focus; },
      size: function (z) { if (z) { st.size = z; st.sig = {}; render(); } return st.size; },
      tap: thing, person: person, crop: crop, box: function () { return st.box; },
      did: function (ev) { var id = st.focus; st.aim = null; if (id && !((ev.o && ev.o.id === id) || (ev.o2 && ev.o2.id === id))) st.focus = null; var to = [ev.o2, ev.o].filter(function (o) { return o && o.id && (st.near[o.id] || st.parts[o.id]); })[0] || ev.o; if (to && to.id) bring(to.id); st.sig.hots = st.sig.row = null; },
      redraw: function () { st.sig = {}; render(); },
      destroy: function () { st.dead = true; dock.remove(); clearTimeout(st.flashT); clearTimeout(st.glideT); clearTimeout(st.stillT); if (ro) ro.disconnect(); root.removeEventListener('resize', layout); }
    };
  }

  var api = { mount: mount, sizes: sizes, fit: fit, across: across, rowThings: rowThings, SIDE: SIDE };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.__KeepersStage = api;
})(typeof window !== 'undefined' ? window : null);
