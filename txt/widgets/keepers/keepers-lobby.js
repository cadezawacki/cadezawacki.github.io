/* The Keepers' front room: what you were in the middle of, tonight's cases, the cabinet, and the shelf of stories.
 * (a UMD script: window.__KeepersLobby; needs the kit keepers.js hands it; the pure parts are tested by keepers-lobby.test.js)
 *
 *   render(K)          the lobby
 *   sheet(K, id)       a story's own sheet: what it is, the games you have kept of it, play, play with a friend
 *   order(stories, seen)  the shelf's order; first(games, …)  what the big card is about; short(length)
 */
(function (root) {
  'use strict';
  // ------------------------------------------------------------------ the pure parts
  // 'About 4–6 hours' → '4–6 h'
  function short(length) { return String(length || '').replace(/^About /, '').replace(/ hours?$/, ' h').replace(/ minutes?$/, ' min'); }
  // who can play it: 'one', 'two' (with a friend), or both; 'more' for three or four
  function fits(x) { return x.players > 2 ? 'more' : [x.players === 1 || x.cpu ? 'one' : '', x.both || x.players !== 1 ? 'two' : ''].filter(Boolean).join(' '); }
  // the shelf: a new one for three or four, new one-player stories, the other one-player ones, the ones for two, for more, and the practice case last
  function order(stories) {
    var rank = function (x) { return x.id === 'practice' ? 9 : x.players > 2 ? (x.isNew ? -1 : 4) : (x.players === 1 ? 0 : 2) + (x.isNew ? 0 : 1); };
    return stories.map(function (x, i) { return [rank(x), i, x]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (a) { return a[2]; });
  }
  // what the big card is about: { game } the latest one that isn't finished, { practice } for somebody new,
  // else { story }: the first on the shelf that has not been played
  function first(games, shelf, practice) {
    var open = games.filter(function (g) { return !g.ended && !g.gone; });
    if (open.length) return { game: open[0] };
    if (!games.length && practice) return { practice: true };
    var played = {}; games.forEach(function (g) { played[g.s] = 1; });
    var next = shelf.filter(function (x) { return !played[x.id] && x.id !== 'practice' && !(x.players > 2); })[0] || shelf[0];
    return { story: next };
  }

  // ------------------------------------------------------------------ pictures
  // A painting of the place (or its drawing, for a story that has no paintings): html that fills its box.
  function place(K, id, room) {
    var I = K.Img(), x = K.storyInfo(id), at = I && room ? I.scene(id, room) : null, k = at || (I && x && x.hero ? I.scene(id, x.hero) : null);
    if (k) return '<img class="kp-fill" alt="" src="' + K.esc(I.url(k)) + '"' + (!at && x.heroAt != null ? ' style="object-position:50% ' + (+x.heroAt) + '%"' : '') + ' decoding="async">';
    var S = root.__KeepersScene, sc = S && ((room && S.get(id, room)) || (x && x.hero && S.get(id, x.hero)) || S.get(id, 'cover'));
    return sc ? S.draw(sc, { pre: 'lb' + id }).replace('xMidYMax meet', 'xMidYMid slice') : '';
  }
  // fills [data-pic="<story>:<room>"] once the pictures are listed, or the story's drawings are in
  function hang(K, el) {
    K.imgs().then(function () {
      el.querySelectorAll('[data-pic]').forEach(function (n) {
        var p = n.getAttribute('data-pic').split(':'), html = place(K, p[0], p[1]);
        if (html) { n.innerHTML = html; n.classList.add('is-hung'); return; }
        K.loadArt(p[0]).then(function () { var d = place(K, p[0], p[1]); if (d) { n.innerHTML = d; n.classList.add('is-hung'); } }, function () { /* offline before it was kept: the card stays plain */ });
      });
      el.querySelectorAll('[data-cover]').forEach(function (n) {
        var x = K.storyInfo(n.getAttribute('data-cover')), I = K.Img(), S = root.__KeepersScene; if (!x) return;
        var size = +n.getAttribute('data-size') || 170;
        if (I && I.has(I.cover(x.id))) { n.innerHTML = '<img class="kp-fill" alt="" src="' + K.esc(I.url(I.cover(x.id))) + '" decoding="async" loading="lazy">'; return; }
        K.loadArt(x.id).then(function () { var c = S && S.get(x.id, 'cover'); n.innerHTML = c ? S.draw(c, { pre: 'cv' + x.id }).replace('xMidYMax meet', 'xMidYMid slice') : K.storyArt(x, size, true); }, function () { /* the same */ });
      });
    });
  }
  function mark(K, x) { return K.storyMark(x); }
  function dots(K, lv) { var o = ''; for (var i = 1; i <= 5; i++) o += '<i class="' + (i <= lv ? 'is-on' : '') + '"></i>'; return '<span class="kp-level" title="' + K.esc(K.LEVELS[lv]) + '" role="img" aria-label="Difficulty: ' + K.esc(K.LEVELS[lv]) + '">' + o + '</span>'; }

  // the moon as it is on a night: x 0 new … .5 full … 1; drawn in a box of 2r
  function moon(x, r) {
    var k = Math.cos(x * 2 * Math.PI), wax = x < 0.5, rx = Math.abs(k) * r, big = x > 0.25 && x < 0.75;
    // the lit half, and the terminator bulging one way or the other
    var d = 'M0 ' + -r + 'A' + r + ' ' + r + ' 0 0 ' + (wax ? 1 : 0) + ' 0 ' + r + 'A' + rx.toFixed(2) + ' ' + r + ' 0 0 ' + ((wax ? big : !big) ? 1 : 0) + ' 0 ' + -r + 'Z';
    return '<circle r="' + r + '" fill="#33465a"/><path d="' + d + '" fill="#f4ecd2"/>';
  }

  // what a game with friends still waits for, while nobody has joined
  function waits(g) { return !g.seats ? 'Waiting for your partner' : g.seats.length ? 'Waiting for the others' : 'Choose your part'; }

  // ------------------------------------------------------------------ the lobby
  var UI = { filter: 'all', more: false };
  function render(K) {
    var L = K.L(); if (!L) return;
    var el = L.el, p = K.prefs(), esc = K.esc, icon = K.icon, bag = K.purse();
    el.className = 'kp kp-lobby-screen';
    var locals = K.localGames(), all = K.games().concat(locals).map(function (g, i) { return [g, i]; }).sort(function (a, b) { return ((b[0].last || 0) - (a[0].last || 0)) || (a[1] - b[1]); }).map(function (a) { return a[0]; });
    var shelf = order(K.STORIES.concat([K.PRACTICE])), top = first(all, shelf, !p.practice), head = top.game;
    var info = K.storyInfo;

    // the big card
    var card = head ? big(head.id || head.key, head.s, head.at || '', [head.ch ? 'Chapter ' + head.ch : head.s === 'practice' ? 'Practice' : 'Just begun', head.where].filter(Boolean).join(' · '), info(head.s) ? info(head.s).title : 'A newer story', [head.mate ? 'With ' + head.mate : !head.local ? waits(head) : '', head.last ? K.ago(head.last) : ''].filter(Boolean).join(' · '), 'game', 'Continue')
      : top.practice ? big('practice', 'practice', 'front', 'New here?', K.PRACTICE.title, short(K.PRACTICE.length), 'practice', 'Play')
        : big(top.story.id, top.story.id, '', top.story.kicker, top.story.title, short(top.story.length), 'story', 'Open');
    function big(key, sid, room, kicker, title, sub, act, say) {
      return '<div class="kp-now-w"><button type="button" class="kp-now" data-a="' + act + '" data-key="' + esc(key) + '"' + (head && head.local ? ' data-local="' + esc(head.key) + '"' : '') + ' aria-label="' + esc(say + ': ' + title) + '">' +
        '<span class="kp-now-pic" data-pic="' + esc(sid + ':' + room) + '"></span><span class="kp-now-b"><span class="kp-micro">' + esc(kicker) + '</span><b>' + esc(title) + '</b><span class="kp-now-s">' + esc(sub) + '<span class="kp-vflag" hidden></span></span></span>' +
        '<span class="kp-now-go">' + icon('play', 22) + '</span></button>' + (act === 'practice' ? '<button type="button" class="kp-now-x" data-a="practice-skip" aria-label="Not now" title="Not now">' + icon('close', 16) + '</button>' : '') + '</div>';
    }

    // the other games you have kept: two of them, and the rest a tap away
    var rest = all.filter(function (g) { return g !== head; }), live = rest.filter(function (g) { return !g.ended && !g.gone; }), old = rest.filter(function (g) { return g.ended || g.gone; });
    var kept = live.concat(old), shown = UI.more ? kept.length : Math.min(2, live.length);
    var rows = kept.slice(0, shown).map(function (g) { return row(K, g); }).join('') + (kept.length > shown ? '<button type="button" class="kp-older" data-a="more">' + icon('down', 14) + (kept.length - shown) + (shown ? ' more' : kept.length - shown === 1 ? ' finished game' : ' finished games') + '</button>' : '');

    // tonight's cases and the cabinet
    var N = K.night, day = N.tonight(), done = [0, 1, 2].filter(function (i) { return bag && bag.won('night:' + day + '/' + i) != null; }).length;
    var have = bag ? K.STORIES.filter(function (x) { return bag.kept(x.id); }) : [], total = K.STORIES.length;
    var nooks = '<button type="button" class="kp-nook is-night" data-a="night"><span class="kp-nook-pic" aria-hidden="true">' + nightPic(N.moon(day)) + '</span><span class="kp-nook-b"><b>The Night Desk</b><span class="kp-nook-s">' +
      (done === 3 ? 'All three solved' : done ? done + ' of 3 solved' : 'Three cases tonight') + '</span></span><span class="kp-nook-d" aria-hidden="true">' + [0, 1, 2].map(function (i) { return '<i class="' + (bag && bag.won('night:' + day + '/' + i) != null ? 'is-on' : '') + '"></i>'; }).join('') + '</span></button>' +
      '<button type="button" class="kp-nook is-cab" data-a="cabinet"><span class="kp-nook-pic" aria-hidden="true">' + cabPic(total, have.length) + '</span><span class="kp-nook-b"><b>The Cabinet</b><span class="kp-nook-s">' + (have.length ? have.length + ' of ' + total + ' kept' : 'Nothing kept yet') + '</span></span></button>';

    // the shelf
    var mine = {}; all.forEach(function (g) { var m = mine[g.s] = mine[g.s] || { n: 0, done: false, ch: 0 }; m.n++; if (g.ended) m.done = true; else m.ch = m.ch || g.ch || 1; });
    var covers = shelf.map(function (x) {
      var m = mine[x.id], kept_ = bag && bag.kept(x.id), tag = (m && m.done) || kept_ ? '<span class="kp-tag is-done">' + icon('check', 12) + 'Solved</span>' : m ? '<span class="kp-tag is-on">' + (x.id === 'practice' ? 'Begun' : 'Ch. ' + m.ch) + '</span>' : x.isNew && !(bag && bag.seen('story:' + x.id)) ? '<span class="kp-tag is-new">New</span>' : '';
      return '<button type="button" class="kp-cover" data-a="story" data-key="' + esc(x.id) + '" data-for="' + fits(x) + '" title="' + esc(x.title) + '"><span class="kp-cover-pic"><span class="kp-cover-in" data-cover="' + esc(x.id) + '"></span>' + mark(K, x) + tag + '</span>' +
        '<b>' + esc(x.title) + '</b><span class="kp-cover-m">' + icon(x.players === 1 ? 'person' : 'people', 13) + '<span>' + esc(short(x.length)) + '</span>' + dots(K, x.level) + '<span class="kp-ondev" data-ondev="' + esc(x.id) + '" role="img" aria-label="On this device" title="On this device"' + (K.offWas(x.id) ? '' : ' hidden') + '>' + icon('down', 11) + '</span></span></button>';
    }).join('');

    el.innerHTML = K.topBar('<span class="kp-brand-mark">' + K.brand(26) + '</span>', '<b>Mysteries</b>', jar(K, 'cabinet') + K.ib('settings', 'gear', 'Settings') + K.ib('close', 'close', 'Close')) +
      '<div class="kp-canvas"><div class="kp-lobby"><section class="kp-front">' + card + '<div class="kp-nooks">' + nooks + '</div></section>' +
      (rows ? '<section class="kp-list">' + rows + '</section>' : '') +
      '<section class="kp-shelf"><div class="kp-shelf-h"><h2>Stories</h2><div class="kp-seg" role="group" aria-label="Which stories">' + [['all', 'All'], ['one', 'For one'], ['two', 'For two'], ['more', 'For 3–4']].map(function (f) { return '<button type="button" data-f="' + f[0] + '" aria-pressed="' + (UI.filter === f[0]) + '" class="' + (UI.filter === f[0] ? 'is-on' : '') + '">' + f[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="kp-covers" data-show="' + UI.filter + '">' + covers + '</div></section>' +
      '<section class="kp-join">' + (K.offCan() ? '<button type="button" class="kp-btn is-quiet" data-a="downloads">' + icon('down', 15) + ' Download stories</button>' : '') + '<button type="button" class="kp-btn is-quiet" data-a="join-open">' + icon('link', 15) + ' Open an invite link</button><div class="kp-inline" hidden><input class="kp-text-in" data-a="paste" placeholder="Paste the link" aria-label="Invite link" inputmode="url" autocomplete="off"><button type="button" class="kp-btn is-primary" data-a="join">Open</button></div></section>' +
      '</div></div>';
    hang(K, el);
    K.checkVersions(el, locals);
    setTimeout(function () { if (K.L() === L && L.screen === 'lobby') K.offMarks(); }, 300);

    var $ = function (q) { return el.querySelector(q); };
    el.onclick = function (e) {
      var b = e.target.closest('button'); if (!b || !el.contains(b)) return;
      var f = b.getAttribute('data-f');
      if (f) { UI.filter = f; $('.kp-covers').setAttribute('data-show', f); el.querySelectorAll('.kp-shelf .kp-seg button').forEach(function (x) { var on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on); }); K.sfx('tick'); return; }
      var a = b.getAttribute('data-a'), key = b.getAttribute('data-key'), r = b.closest('.kp-game-row'), id = r && r.getAttribute('data-id'), lk = (r && r.getAttribute('data-local')) || b.getAttribute('data-local');
      var lg = lk ? locals.filter(function (x) { return x.key === lk; })[0] : null, g = id ? K.findGame(id) : a === 'game' && !lg ? K.findGame(key) : null;
      if (a === 'close') K.closeAll();
      else if (a === 'settings') K.openSettings();
      else if (a === 'downloads') K.openDownloads();
      else if (a === 'night') K.openNight();
      else if (a === 'cabinet') K.openCabinet();
      else if (a === 'practice') K.startLocal('practice');
      else if (a === 'practice-skip') { K.setPref('practice', 'skip'); render(K); }
      else if (a === 'more') { UI.more = true; render(K); }
      else if (a === 'story') sheet(K, key);
      else if ((a === 'game' || a === 'open') && lg) play(K, lg, (r || b).getAttribute('data-vflag'));
      else if ((a === 'game' || a === 'open') && g) K.openGame(g);
      else if (a === 'copy' && g) K.shareLink(g);
      else if (a === 'remove' && lg) forgetLocal(K, lg, function () { render(K); });
      else if (a === 'remove' && g) forgetShared(K, g, function () { render(K); });
      else if (a === 'join-open') { b.hidden = true; var box = $('.kp-join .kp-inline'); box.hidden = false; box.querySelector('input').focus(); }
      else if (a === 'join') join();
    };
    $('[data-a="paste"]').addEventListener('keydown', function (e) { if (e.key === 'Enter') join(); });
    function join() {
      var N2 = K.N(), d = N2.decodeLink($('[data-a="paste"]').value);
      if (!d) { K.toast('That doesn’t look like an invite link.', 'error'); return; }
      K.openLink(N2.encodeLink('', d).split('#keepers=')[1]);
    }
  }
  function play(K, g, flag) { K.startLocal(g.s, g.slot); if (flag) setTimeout(function () { K.toast(K.VFLAG[flag][1], 'warning'); }, 600); }
  // coins and buttons, wherever you are outside a story; a tap leads to the cabinet
  function jar(K, act) {
    var bag = K.purse(); if (!bag) return '';
    return '<button type="button" class="kp-jar" data-a="' + act + '" aria-label="' + K.esc(K.many(bag.buttons(), 'button') + ' and ' + K.many(bag.coins(), 'coin')) + '" title="' + K.esc(K.many(bag.buttons(), 'button') + ', ' + K.many(bag.coins(), 'coin')) + '">' + K.buttonIc(17) + '<b>' + bag.buttons() + '</b>' + K.coinIc(17) + '<b>' + bag.coins() + '</b></button>';
  }

  // a game you have kept, as a row; title: false where the story's name is already above it
  function row(K, g, title) {
    var info = K.storyInfo(g.s), esc = K.esc, name = title === false ? '' : info ? info.title : 'A newer story';
    var sub = g.gone ? 'Ended by the host' : g.ended ? 'Finished' + (g.mate ? ' with ' + g.mate : '') : !g.local && !g.mate && (g.seats || g.role === 'A') ? waits(g) + (g.seats && !g.seats.length ? '' : ' to join') : [g.mate ? 'With ' + g.mate : '', g.ch ? 'Chapter ' + g.ch : g.local ? 'Just begun' : '', g.where].filter(Boolean).join(' · ');
    var when = g.last ? K.ago(g.last) : '';
    return '<div class="kp-game-row' + (g.gone ? ' is-gone' : '') + (g.local ? ' is-local' : '') + '"' + (g.local ? ' data-local="' + esc(g.key) + '"' : ' data-id="' + esc(g.id) + '"') + '>' +
      (title === false ? '' : '<span class="kp-game-art" data-cover="' + esc(g.s) + '" data-size="40"></span>') +
      '<button type="button" class="kp-game-main" data-a="open"><span class="kp-game-t"><span>' + esc(name || sub) + '</span><span class="kp-vflag" hidden></span></span><span class="kp-game-s">' + esc((name ? [sub, when] : [when]).filter(Boolean).join(' · ') + (g.m === 'turns' ? ' · taking turns' : '')) + '</span></button>' +
      (!g.local && (g.seats || g.role === 'A') && !g.gone ? K.ib('copy', 'link', 'Copy the invite link') : '') + K.ib('remove', 'trash', g.local ? 'Forget this game' : K.hosts(g) && !g.gone ? 'End this story for ' + (g.seats ? 'everybody' : 'both of you') : 'Remove from your list') + '</div>';
  }
  function forgetLocal(K, g, then) {
    var info = K.storyInfo(g.s);
    K.confirmSheet('Forget this game of ' + (info ? info.title : 'the story') + '?', 'Everything you’ve done in it on this device is forgotten. Your other games stay.', 'Forget it', true).then(function (y) { if (y) K.dropLocal(g.s, g.slot); if (y || then.always) then(y); });
  }
  function forgetShared(K, g, then) {
    var mine = K.hosts(g) && !g.gone;
    K.confirmSheet(mine ? 'End this story?' : 'Remove it from your list?', mine ? (g.seats ? 'It ends for everybody and can’t be continued. The others will see that you closed it.' : 'It ends for both of you and can’t be continued. Your partner will see that you closed it.') : 'You can open it again from the invite link, as long as the story is still running.', mine ? 'End the story' : 'Remove', true).then(function (y) {
      if (!y) return;
      var N = K.N();
      if (mine) K.rootFor(g.d).then(function (r) { return N.cancelNode({ db: g.d, id: g.id }, r); }).catch(function () { /* queued */ });
      N.dropCache(g.id); K.dropGame(g.id); then(true);
    });
  }

  // ------------------------------------------------------------------ a story's own sheet
  function sheet(K, id) {
    var x = K.storyInfo(id), esc = K.esc, icon = K.icon, bag = K.purse(); if (!x) return;
    if (bag) bag.seen('story:' + id, true);
    var shared = K.games().filter(function (g) { return g.s === id; }), locals = K.localGames(id), kept = shared.concat(locals).sort(function (a, b) { return (b.last || 0) - (a.last || 0); });
    var open = locals.filter(function (g) { return !g.ended; })[0], two = K.forTwo(x), more = K.crowd(x), kind = K.playersKind(x);
    // for three or four: with friends first, or every part yourself
    var all = 'Play all ' + (x.players === 4 ? 'four' : 'three') + ' parts', friends = '<button type="button" class="kp-btn' + (more && !open ? ' is-primary is-big' : '') + '" data-a="friend">' + icon('people', more && !open ? 18 : 15) + (more ? ' With friends' : ' With a friend') + '</button>';
    var body = K.h('div', 'kp-story');
    var chip = function (fam, ic, t, title) { return '<span class="kp-chip2 is-' + fam + '"' + (title ? ' title="' + esc(title) + '"' : '') + '>' + icon(ic, 13) + esc(t) + '</span>'; };
    var solo = x.players === 1 || x.cpu || x.pair;
    body.innerHTML = '<div class="kp-story-pic"><span class="kp-story-in" data-pic="' + esc(id + ':') + '"></span><button type="button" class="kp-story-x" data-a="x" aria-label="Close">' + icon('close', 18) + '</button><div class="kp-story-t"><span class="kp-micro">' + esc(x.kicker) + '</span><h2>' + esc(x.title) + '</h2></div>' + K.storyMark(x) + '</div>' +
      '<div class="kp-story-b"><div class="kp-chips2">' + chip(x.players === 1 ? 'pos' : 'info', x.players === 1 ? 'person' : 'people', K.PLAYERS[kind], K.PLAYERS_LONG[kind]) + chip('acc', 'clock', short(x.length)) + chip('caut', 'star', K.LEVELS[x.level]) + '</div>' +
      '<p class="kp-story-s">' + esc(x.blurb) + '</p>' +
      (kept.length ? '<div class="kp-story-kept">' + kept.slice(0, 6).map(function (g) { return row(K, g, false); }).join('') + '</div>' : '') +
      '<div class="kp-story-go">' + (more && !open ? friends + '<button type="button" class="kp-btn is-big" data-a="go">' + icon('play', 18) + ' ' + all + '</button>'
        : '<button type="button" class="kp-btn is-primary is-big" data-a="go">' + icon('play', 18) + (open ? ' Continue' : ' Play') + '</button>') +
      (open ? '<button type="button" class="kp-btn" data-a="fresh">' + icon('plus', 15) + ' New game</button>' : '') +
      ((more ? open : two) ? friends : '') + '<button type="button" data-a="off"></button></div><div class="kp-story-two" hidden></div></div>';
    var sh = K.openSheet({ title: x.title, body: body, cls: 'is-story' });
    hang(K, body);
    K.checkVersions(body, locals);
    K.offButton(body.querySelector('[data-a="off"]'), id, function () { sheet(K, id); });
    var mode = 'free', box = body.querySelector('.kp-story-two');
    body.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      e.stopPropagation();
      var a = b.getAttribute('data-a'), r = b.closest('.kp-game-row'), lk = r && r.getAttribute('data-local'), lg = lk ? locals.filter(function (g) { return g.key === lk; })[0] : null, g = r && r.getAttribute('data-id') ? K.findGame(r.getAttribute('data-id')) : null;
      var again = function () { K.refreshLobby(); sheet(K, id); };
      if (a === 'x') sh.close('user');
      else if (a === 'go') { sh.close(); if (open) play(K, open, flagOf(open)); else K.startLocal(id, locals.length ? Date.now().toString(36) : null); }
      else if (a === 'fresh') { sh.close(); K.newLocal(id); }
      else if (a === 'open' && lg) { sh.close(); play(K, lg, r.getAttribute('data-vflag')); }
      else if (a === 'open' && g) { sh.close(); K.openGame(g); }
      else if (a === 'copy' && g) K.shareLink(g);
      else if (a === 'remove' && lg) forgetLocal(K, lg, Object.assign(again, { always: true }));
      else if (a === 'remove' && g) forgetShared(K, g, again);
      else if (a === 'friend' && more && K.canHost()) { sh.close(); K.openGame(K.createGame('', 'free', id), { created: true }); }   // (names and parts are chosen there)
      else if (a === 'friend') { box.hidden = !box.hidden; if (!box.hidden) friend(); }
      else if (a === 'mode') { mode = b.getAttribute('data-v'); box.querySelectorAll('[data-a="mode"]').forEach(function (n) { n.classList.toggle('is-on', n === b); n.setAttribute('aria-pressed', n === b); }); }
      else if (a === 'sync') { K.closeAll(); if (window.openSettings) window.openSettings('devices'); }
      else if (a === 'create') {
        var nm = box.querySelector('input').value.replace(/\s+/g, ' ').trim().slice(0, 24) || 'Player One';
        K.setPref('name', nm); made(K.createGame(nm, mode, id)); K.refreshLobby();
      }
    });
    function flagOf(g) { var n = body.querySelector('[data-local="' + g.key + '"]'); return n && n.getAttribute('data-vflag'); }
    function friend() {
      box.innerHTML = K.canHost() ? '<label class="kp-field"><span class="kp-micro">Your name</span><input class="kp-text-in" maxlength="24" autocomplete="off" value="' + esc(K.prefs().name) + '"></label>' +
        '<div class="kp-seg kp-seg-wide" role="group" aria-label="How you’ll play">' + [['free', 'Together'], ['turns', 'Taking turns']].map(function (m) { return '<button type="button" data-a="mode" data-v="' + m[0] + '" class="' + (mode === m[0] ? 'is-on' : '') + '" aria-pressed="' + (mode === m[0]) + '">' + m[1] + '</button>'; }).join('') + '</div>' +
        '<button type="button" class="kp-btn is-primary" data-a="create">' + icon('link', 15) + ' Make the invite link</button>'
        : '<p>Playing with ' + (more ? 'friends' : 'a friend') + ' goes through your own Sync.</p><button type="button" class="kp-btn is-primary" data-a="sync">Set up Sync</button>';
      box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      var i = box.querySelector('input'); if (i && !i.value) i.focus({ preventScroll: true });
    }
    function made(e2) {
      var url = K.linkOf(e2);
      box.innerHTML = '<div class="kp-micro">Send this to your partner</div><div class="kp-link-box"><input class="kp-text-in" readonly aria-label="Invite link" value="' + esc(url) + '"></div><div class="kp-row-btns is-left"><button type="button" class="kp-btn is-primary" data-b="copy">' + icon('copy', 15) + ' Copy the link</button>' +
        (navigator.share ? '<button type="button" class="kp-btn" data-b="share">' + icon('send', 15) + ' Share</button>' : '') + '<button type="button" class="kp-btn" data-b="play">Begin</button></div>';
      box.querySelector('input').onfocus = function () { this.select(); };
      box.onclick = function (ev) {
        var bb = ev.target.closest('[data-b]'); if (!bb) return;
        ev.stopPropagation();
        var k = bb.getAttribute('data-b');
        if (k === 'copy') K.copyText(url).then(function (ok) { K.toast(ok ? 'Invite link copied' : 'Couldn’t copy: select the link and copy it', ok ? 'success' : 'error'); });
        if (k === 'share') navigator.share({ url: url }).catch(function () { /* changed their mind */ });
        if (k === 'play') { sh.close(); K.openGame(e2, { created: true }); }
      };
      box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }

  // ------------------------------------------------------------------ the two small pictures
  // both are drawn wider than they are shown, so that they fill a narrow box and a wide one alike
  function nightPic(x) {
    var st = [[-70, 14], [-44, 36], [-28, 9], [-8, 27], [12, 12], [26, 28], [78, 10], [88, 26], [62, 36], [108, 12], [126, 31], [148, 9], [166, 24]];
    return '<svg viewBox="0 0 96 72" preserveAspectRatio="xMidYMid meet" overflow="visible"><rect x="-200" y="-40" width="500" height="112" fill="#1d2b3a"/><rect x="-200" y="50" width="500" height="60" fill="#4a3426"/><rect x="-200" y="50" width="500" height="2" fill="#6b4d37"/>' +
      '<g fill="#e9e3cc">' + st.map(function (p, i) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (i % 2 ? 0.8 : 1.2) + '" opacity=".8"/>'; }).join('') + '</g>' +
      '<g transform="translate(46 19)">' + moon(x, 10) + '</g>' +
      '<path d="M71 38h16l7 13H64z" fill="#f2cf73" opacity=".35"/><path d="M69 38q8-9 20 0z" fill="#3f7d62"/><path d="M79 38v13M73 52h12" stroke="#c9a24a" stroke-width="2" stroke-linecap="round"/>' +
      '<g><rect x="6" y="44" width="30" height="20" rx="1.5" fill="#d9bd84" transform="rotate(-6 21 54)"/><rect x="10" y="41" width="30" height="20" rx="1.5" fill="#e8d3a2"/><path d="M10 43h10l2-3h9l1 3" fill="#e8d3a2"/><path d="M15 49h19M15 53h14" stroke="#9b7b46" stroke-width="1.2"/></g></svg>';
  }
  function cabPic(total, have) {
    var o = '<svg viewBox="0 0 132 72" preserveAspectRatio="xMidYMid meet" overflow="visible"><rect x="-200" y="-40" width="540" height="160" fill="#51655c"/><rect x="-200" y="60" width="540" height="60" fill="#3f5049"/><rect x="1" y="3" width="130" height="80" rx="2" fill="#5b3f2d"/><rect x="6" y="8" width="120" height="70" fill="#f1e6cd"/>';
    var tone = ['#8b3440', '#3f6f7f', '#c9a24a', '#5f7f52', '#6c5a86', '#b4693a'], per = 6;
    for (var r = 0; r < 2; r++) {
      o += '<rect x="6" y="' + (34 + r * 28) + '" width="120" height="3.5" fill="#8a6444"/>';
      for (var c = 0; c < per; c++) {
        var i = r * per + c, x = 16.5 + c * 19.8, y = 34 + r * 28; if (i >= total) break;
        o += i < have ? '<rect x="' + (x - 6) + '" y="' + (y - 14 - i % 3 * 1.5) + '" width="12" height="' + (14 + i % 3 * 1.5) + '" rx="' + (i % 2 ? 6 : 1.5) + '" fill="' + tone[i % 6] + '"/>' : '<rect x="' + (x - 5.5) + '" y="' + (y - 14) + '" width="11" height="12" rx="2" fill="none" stroke="#b9a27c" stroke-dasharray="2 2"/>';
      }
    }
    return o + '<path d="M12 8h30L20 78H6z" fill="#fff" opacity=".22"/><path d="M66 8v70" stroke="#5b3f2d" stroke-width="2.5"/></svg>';
  }

  var api = { render: render, sheet: sheet, order: order, first: first, short: short, fits: fits, moon: moon, jar: jar, row: row, hang: hang, place: place };
  root.__KeepersLobby = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
