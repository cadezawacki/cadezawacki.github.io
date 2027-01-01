/* The Keepers — stories for three or four: whose seat is whose.
 * (a UMD script: window.__KeepersSeats; needs the kit keepers.js hands it; the pure parts are tested by keepers-seats.test.js)
 *
 *   colors(story)            { A: '#2a9d8f', … }  each seat's color
 *   disc(story, lane, cls)   the seat's sign (story.seats[lane].icon, the inside of a 24×24 svg; else its first letter)
 *   stateOf(o, lane)         how a seat stands: { how: 'free' | 'ours' | 'co' | 'taken', by }
 *   names(list)              'Ann', 'Ann and Ben', 'Ann, Ben and Cleo'
 *   pick(K, o)               "Who will you be?": the seats as they are taken, live → { draw(), close() }
 *                            o: { el, story, game, who, guest, seats(), online(), claim(lane, force), done(lane, name) }
 *   strip(K, box, o)         the row of everybody under the title: who is where → { draw() }
 *   sheet(K, o, lane)        one of them; table(K, o) all of them. What o has is with strip().
 */
(function (root) {
  'use strict';
  var COLORS = { A: '#2a9d8f', B: '#e05d5d', C: '#5a85e3', D: '#c98a1b' };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  function seat(story, lane) { return (story.seats && story.seats[lane]) || {}; }
  function colors(story) { var o = {}; for (var k in COLORS) o[k] = seat(story, k).color || COLORS[k]; return o; }
  function disc(story, lane, cls) {
    var s = seat(story, lane), c = s.color || COLORS[lane];
    return '<span class="kp-disc' + (cls ? ' ' + cls : '') + '" style="--c:' + esc(c) + '" aria-hidden="true">' +
      (s.icon ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + s.icon + '</svg>' : '<b>' + esc(String(s.role || lane).replace(/^the /i, '').charAt(0).toUpperCase()) + '</b>') + '</span>';
  }
  function names(list) { return list.length < 2 ? list[0] || '' : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1]; }
  // How a seat stands, from who has sat down in the game and what the connection says of the seats
  function stateOf(o, lane) {
    var p = o.game.state.p[lane], s = (o.seats() || {})[lane];
    if (p.joined && p.co) return { how: s && s.w === o.who ? 'ours' : 'co', by: o.game.state.p[p.co].name };
    if (s && s.w) return { how: s.w === o.who ? 'ours' : 'taken', by: p.joined ? p.name : 'somebody' };
    return p.joined ? { how: 'taken', by: p.name } : { how: 'free', by: '' };
  }

  // ------------------------------------------------------------------ who will you be?
  function pick(K, o) {
    var story = o.story, el = o.el, E = root.__KeepersEngine, lanes = E.lanes(story), sel = null, busy = false, was = '';
    el.className = 'kp kp-pick-screen';
    el.innerHTML = K.topBar(K.ib('lobby', 'back', 'Your stories'), '<b>' + esc(story.title) + '</b>', K.ib('close', 'close', 'Close')) +
      '<div class="kp-canvas"><div class="kp-pick"><div class="kp-pick-in">' +
      '<div class="kp-story-pic"><span class="kp-story-in" data-pic="' + esc(story.id + ':') + '"></span><div class="kp-story-t"><span class="kp-micro">' + esc(story.ui && story.ui.pickKicker || (o.guest ? 'You are invited' : 'A story for ' + (lanes.length > 3 ? 'four' : 'three'))) + '</span><h2>Who will you be?</h2></div></div>' +
      '<div class="kp-pick-b">' + (o.guest && story.blurb ? '<p class="kp-pick-blurb">' + esc(story.blurb) + '</p>' : '') +
      '<div class="kp-pick-seats" role="radiogroup" aria-label="Who will you be?"></div>' +
      '<label class="kp-field"><span class="kp-micro">Your name</span><input class="kp-text-in" data-a="myname" maxlength="24" autocomplete="off" placeholder="How the others will know you" value="' + esc(K.prefs().name) + '"></label>' +
      '<button type="button" class="kp-btn is-primary is-big" data-a="sit" disabled>Take this part</button>' +
      (o.guest ? '' : '<button type="button" class="kp-btn is-big" data-a="invite">' + K.icon('link', 16) + ' Invite link for the others</button>') +
      '</div></div></div></div>';
    if (root.__KeepersLobby) root.__KeepersLobby.hang(K, el);
    var box = el.querySelector('.kp-pick-seats'), go = el.querySelector('[data-a="sit"]'), inp = el.querySelector('[data-a="myname"]');
    function draw() {
      var sts = lanes.map(function (x) { return stateOf(o, x); }), sig = JSON.stringify([sts, sel, o.online()]);
      if (sig === was) return;
      was = sig;
      if (sel && sts[lanes.indexOf(sel)].how === 'taken' && !busy) sel = null;
      var at = root.document.activeElement, had = at && box.contains(at) ? at.getAttribute('data-seat') : null;
      box.innerHTML = lanes.map(function (x, i) {
        var s = seat(story, x), t = sts[i], on = sel === x;
        return '<button type="button" class="kp-pick-s' + (on ? ' is-on' : '') + (t.how === 'taken' ? ' is-taken' : '') + '" role="radio" aria-checked="' + on + '" data-seat="' + x + '" style="--c:' + esc(s.color || COLORS[x]) + '">' + disc(story, x) +
          '<span class="kp-pick-t"><b>' + esc(s.role || x) + '</b><span>' + esc(s.line || '') + '</span></span>' +
          '<span class="kp-pick-w">' + (t.how === 'taken' ? esc(t.by) : t.how === 'co' ? esc(t.by + ' too') : on ? K.icon('check', 18) : '') + '</span></button>';
      }).join('');
      if (had) { var b = box.querySelector('[data-seat="' + had + '"]'); if (b) b.focus({ preventScroll: true }); }
      go.disabled = !sel || busy;
      go.textContent = sel ? 'Be ' + the(seat(story, sel)) : 'Take this part';
    }
    function sit(lane, force) {
      if (busy) return;
      busy = true; go.disabled = true;
      o.claim(lane, force).then(function (ok) {
        busy = false;
        if (ok) { var nm = inp.value.replace(/\s+/g, ' ').trim().slice(0, 24) || seat(story, lane).name || seat(story, lane).role; if (inp.value.trim()) K.setPref('name', nm); o.done(lane, nm); return; }
        K.toast(ok === false ? 'Somebody has just taken that part.' : 'Taking a part needs a connection for a moment.', 'error');
        was = ''; draw();
      });
    }
    el.onclick = function (ev) {
      var b = ev.target.closest('button'); if (!b || !el.contains(b)) return;
      var a = b.getAttribute('data-a'), x = b.getAttribute('data-seat');
      if (a === 'close') K.closeAll();
      else if (a === 'lobby') K.openLobby();
      else if (a === 'invite') o.invite();
      else if (x) {
        var t = stateOf(o, x);
        if (t.how === 'taken') {
          K.confirmSheet('Are you ' + t.by + '?', t.by + ' has this part. If that is you, go on with it on this device.', 'That’s me', false, 'No').then(function (y) { if (y) { inp.value = t.by === 'somebody' ? inp.value : t.by; sit(x, true); } });
          return;
        }
        sel = x; K.sfx('click'); draw();
      } else if (a === 'sit' && sel) sit(sel, stateOf(o, sel).how === 'co');
    };
    inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); inp.blur(); if (sel) sit(sel, stateOf(o, sel).how === 'co'); } });
    draw();
    return { draw: draw, close: function () { el.onclick = null; } };
  }
  // 'the second violin', from 'Second Violin' (a story whose role has a name in it says how: seat.the)
  function the(seat) { var r = String((seat && seat.role) || seat || ''); return (seat && seat.the) || (/^(the|a|an) /i.test(r) ? '' : 'the ') + r.toLowerCase(); }

  // ------------------------------------------------------------------ the row of everybody
  /* o: { story, lanes, me(), mine(), view(), name(lane), pres(lane) → { on, at }, local, online(), news(lane), tip(),
   *      turn(lane), take(lane), invite(), send(ev), go(room, name), path(room), aim(what, lane), chat(), canChat(), canPass(lane),
   *      canShow(), EMOTES, away, free() }   see keepers.js, seatHost */
  // where somebody is, in a word or two
  function whereIs(o, v, x) {
    var q = v.others.filter(function (y) { return y.lane === x; })[0], s = seat(o.story, x);
    if (x === o.me()) return 'you';
    if (!q || !q.joined) return 'free';
    if (o.mine().indexOf(x) < 0 && o.online() && !o.pres(x).on) return o.away;
    if (s.place) return s.place;
    return q.same ? 'here' : ((o.story.rooms[q.room] || {}).short || q.roomName);
  }
  function strip(K, box, o) {
    var was = '';
    function draw() {
      var v = o.view(), mine = o.mine(), me = o.me(), ga = v.gather;
      var html = o.lanes.map(function (x) {
        var q = v.others.filter(function (y) { return y.lane === x; })[0], on = x === me, own = mine.indexOf(x) >= 0, joined = on || (q && q.joined), w = whereIs(o, v, x);
        var away = joined && !own && o.online() && !o.pres(x).on, news = own && !on && joined ? o.news(x) : 0, done = ga && ga.done.indexOf(x) >= 0;
        var nm = joined ? o.name(x) : seat(o.story, x).short || seat(o.story, x).role || x, full = on ? 'You are ' + nm : !joined ? nm + ': nobody plays this part yet' : own ? 'Be ' + nm + ', ' + w : nm + ', ' + w;
        return '<button type="button" class="kp-seat' + (on ? ' is-on' : '') + (own ? ' is-mine' : '') + (!joined ? ' is-free' : '') + (away ? ' is-away' : '') + (q && q.same ? ' is-here' : '') + '" data-seat="' + x + '" style="--c:' + esc(seat(o.story, x).color || COLORS[x]) + '" title="' + esc(full) + '" aria-label="' + esc(full) + '"' + (own ? ' aria-pressed="' + on + '"' : '') + '>' +
          '<span class="kp-seat-d">' + disc(o.story, x) + (done ? '<i class="kp-seat-ok">' + K.icon('check', 10) + '</i>' : '') + '</span>' +
          '<span class="kp-seat-t"><b>' + esc(nm.length > 9 && nm === seat(o.story, x).name && seat(o.story, x).short || nm) + '</b><span>' + esc(w) + '</span></span>' + (news ? '<i class="kp-badge">' + Math.min(9, news) + '</i>' : '') + '</button>';
      }).join('') + (o.tip() ? '<span class="kp-seat-tip">Tap a part to play it</span>' : '');
      if (html === was) return;
      was = html;
      var at = root.document.activeElement, had = at && box.contains(at) ? at.getAttribute('data-seat') : null;
      box.innerHTML = html;
      if (had) { var b = box.querySelector('[data-seat="' + had + '"]'); if (b) b.focus({ preventScroll: true }); }
    }
    box.style.setProperty('--n', o.lanes.length);
    box.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-seat]'); if (!b) return;
      ev.stopPropagation();
      var x = b.getAttribute('data-seat');
      if (x === o.me()) table(K, o);
      else if (o.mine().indexOf(x) >= 0) o.turn(x);
      else sheet(K, o, x);
    });
    return { draw: draw };
  }

  // one of the others, or a seat nobody has taken
  function sheet(K, o, x) {
    var v = o.view(), q = v.others.filter(function (y) { return y.lane === x; })[0], s = seat(o.story, x), icon = K.icon; if (!q) return;
    var body = K.h('div', 'kp-mate-sheet kp-seat-sheet'), own = o.mine().indexOf(x) >= 0, pr = o.pres(x), away = q.joined && !own && o.online() && !pr.on, as = function (a, ic, t) { return '<button type="button" class="kp-act-btn" data-a="' + a + '">' + (ic ? icon(ic, 16) + ' ' : '') + esc(t) + '</button>'; };
    var nm = q.joined ? o.name(x) : s.role, at = s.place || q.roomName;
    var line = !q.joined ? 'Nobody plays this part yet' : away ? cap(o.away) + (pr.at ? ' · last seen ' + K.ago(pr.at) : '') : q.same ? 'Here with you' : at;
    var path = q.joined && !q.same && q.mine ? o.path(q.room) : null;
    body.innerHTML = '<div class="kp-mate-head">' + disc(o.story, x, 'is-big') + '<div><b>' + esc(s.role || nm) + '</b><span class="kp-muted">' + esc(s.line || '') + '</span><span class="kp-muted">' + esc(line) + (q.joined && q.talking && o.story.npcs[q.talking] ? esc(' · talking to ' + o.story.npcs[q.talking].name) : '') + '</span></div></div>' +
      '<div class="kp-actions">' + (!q.joined ? as('invite', 'link', 'Copy the invite link') + as('take', 'person', 'Play this part as well')
        : (own ? as('turn', 'person', 'Be ' + nm) : '') + (path ? as('goto', '', 'Go to ' + q.roomName) : '') + (q.mine && !own ? as('here', 'ping', 'Call ' + nm + ' to where you are') : '') +
          (v.items.length && o.canPass(x) ? as('give', q.same ? 'hand' : 'send', (q.same ? 'Hand ' : 'Send ') + nm + ' something…') : '') + (v.items.length && !own && o.canShow() ? as('show', 'eye', 'Show ' + nm + ' something…') : '') +
          (!own && o.canChat() ? as('chat', 'chat', 'Say something') : '') + (away ? as('over', 'person', 'Play this part until they’re back') : '')) + '</div>' +
      (q.joined && !own && o.canChat() ? '<div class="kp-emotes">' + o.EMOTES.map(function (em) { return '<button type="button" class="kp-emote-btn" data-em="' + em[0] + '">' + icon(em[1], 16) + '<span>' + esc(em[3]) + '</span></button>'; }).join('') + '</div>' : '');
    var sh = K.openSheet({ title: nm, kicker: q.joined && nm !== s.role ? 'Plays ' + the(s) : 'A free part', body: body });
    body.addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      var a = b.getAttribute('data-a'), em = b.getAttribute('data-em');
      sh.close();
      if (em) { o.send({ type: 'ping', what: 'emote:' + em, to: x }); K.sfx('ping'); }
      if (a === 'invite') o.invite();
      if (a === 'take' || a === 'over') o.take(x);
      if (a === 'turn') o.turn(x);
      if (a === 'goto') o.go(q.room, q.roomName);
      if (a === 'here') { o.send({ type: 'ping', what: 'here', to: x }); K.sfx('ping'); }
      if (a === 'give' || a === 'show') o.aim(a, x);
      if (a === 'chat') o.chat();
    });
  }
  function cap(x) { x = String(x || ''); return x.charAt(0).toUpperCase() + x.slice(1); }

  // everybody at once
  function table(K, o) {
    var v = o.view(), me = o.me(), mine = o.mine(), body = K.h('div', 'kp-table');
    body.innerHTML = o.lanes.map(function (x) {
      var s = seat(o.story, x), q = v.others.filter(function (y) { return y.lane === x; })[0], joined = x === me || (q && q.joined), w = whereIs(o, v, x);
      return '<button type="button" class="kp-pick-s' + (x === me ? ' is-on' : '') + (joined ? '' : ' is-taken') + '" data-seat="' + x + '" style="--c:' + esc(s.color || COLORS[x]) + '">' + disc(o.story, x) +
        '<span class="kp-pick-t"><b>' + esc(s.role || x) + '</b><span>' + esc(s.line || '') + '</span></span><span class="kp-pick-w">' + esc(x === me ? 'You' : !joined ? 'Free' : mine.indexOf(x) >= 0 ? 'You too' : o.name(x)) + (x !== me && joined && w !== o.away && !s.place ? '<small>' + esc(w) + '</small>' : w === o.away ? '<small>' + esc(w) + '</small>' : '') + '</span></button>';
    }).join('') + (o.free() ? '<button type="button" class="kp-btn is-big" data-a="invite">' + K.icon('link', 16) + ' Copy the invite link</button>' : '');
    var sh = K.openSheet({ title: 'Who is who', kicker: o.story.title, body: body });
    body.addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      var x = b.getAttribute('data-seat');
      if (b.getAttribute('data-a') === 'invite') { o.invite(); return; }
      if (!x || x === me) return;
      sh.close();
      if (mine.indexOf(x) >= 0) o.turn(x); else setTimeout(function () { sheet(K, o, x); }, 60);
    });
  }

  var api = { colors: colors, disc: disc, stateOf: stateOf, names: names, pick: pick, strip: strip, sheet: sheet, table: table, the: the };
  root.__KeepersSeats = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
