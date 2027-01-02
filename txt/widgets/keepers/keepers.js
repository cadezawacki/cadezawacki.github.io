/* The Keepers of Forgotten Things — a two-player story game (the UI).
 *
 * The pieces, all in this folder and loaded on first open (precached):
 *   keepers-engine.js  the event-sourced story engine (no DOM)
 *   keepers-story.js   the story (SPOILERS)
 *   keepers-net.js     links, encryption and syncing the two players' events
 *   keepers-mini.js    the puzzles (mini-games); keepers-mini.css
 *   keepers-games.js   more kinds of puzzle, added to keepers-mini.js; keepers-games.css
 *   keepers-audio.js   procedural music and sound effects
 *   keepers-art.js     the line drawings (people, things, icons)
 *   keepers-voice.js   the narrator and the characters' voices (Read Aloud's HD engine)
 *
 * One person starts a story from the lobby (it needs Sync: the game lives
 * encrypted in their own database) and sends the invite link; whoever opens
 * the link is the second reporter. The core opens #keepers= links and
 * reopens this tab's game after a reload. The list of stories is kept in
 * Cade.syncedBlob('keepers'), so the host sees theirs on every device.
 *
 * Everything either player does is an event; both devices replay the same
 * events into the same story. Offline play goes on — the story calls it the
 * Hush — and is merged when the connection comes back. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || !window.Cade) return;
  var Cade = window.Cade;
  var BASE = Cade.baseURL();
  Cade.loadCSS('keepers.css');
  Cade.loadCSS('keepers-mini.css');
  Cade.loadCSS('keepers-games.css');
  Cade.loadCSS('keepers-tools.css');
  Cade.loadCSS('keepers-board.css');
  Cade.loadCSS('keepers-stage.css');
  Cade.loadCSS('keepers-lobby.css');
  Cade.loadCSS('keepers-seats.css');

  var NAME = 'The Keepers of Forgotten Things';
  var ICON = '🧤';
  var OPEN_KEY = 'cade-keepers-open';
  // What is open, so that it opens again with the page: for this visit, and with the time, for an app on the Home
  // Screen that the phone has put away meanwhile (txt.html, where the page starts).
  var openP = null;
  function keepOpen(p) {
    openP = p;
    try { if (p) sessionStorage.setItem(OPEN_KEY, p); else sessionStorage.removeItem(OPEN_KEY); } catch (e) { /* ignore */ }
    try { if (p) localStorage.setItem(OPEN_KEY, JSON.stringify({ p: p, t: Date.now() })); else localStorage.removeItem(OPEN_KEY); } catch (e) { /* ignore */ }
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden && openP) keepOpen(openP); });
  var PREF_KEY = 'cade-keepers-prefs';
  var DEF = { music: 0.45, sfx: 0.7, speed: 'normal', size: 'm', cA: '#2a9d8f', cB: '#e05d5d', name: '', practice: '', keys: '', feel: 'on', compass: 'on', full: '', narr: 'big', chars: 'off', own: 'off', voice: 'hd', narrator: 'm1', bg: 'off', faces: 'photo', bag: 'cat', room: 'pic', stage: 'normal' };
  var IOS = /iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var HOME = IOS && navigator.standalone === true;   // opened from the Home Screen
  var SPEEDS = { slow: 1.1, normal: 2.6, fast: 7, instant: 0 };   // characters per frame
  var SIZES = { s: 15, m: 16.5, l: 18.5, xl: 21 };
  var esc = function (s) { return Cade.escapeHtml(String(s == null ? '' : s)); };

  // ---------------------------------------------------------------- libraries
  var FILES = [
    ['keepers-engine.js', '__KeepersEngine'], ['keepers-net.js', '__KeepersNet'],
    ['keepers-mini.js', '__KeepersMini'], ['keepers-games.js', '__KeepersGames'], ['keepers-audio.js', '__KeepersAudio'], ['keepers-scene.js', '__KeepersScene'], ['keepers-art.js', '__KeepersArt'], ['keepers-stage.js', '__KeepersStage'], ['keepers-seats.js', '__KeepersSeats'], ['keepers-spots.js', '__KeepersSpots'], ['keepers-purse.js', '__KeepersPurse'], ['keepers-paper.js', '__KeepersPaper'], ['keepers-riddles.js', '__KeepersRiddles'], ['keepers-lobby.js', '__KeepersLobby'], ['keepers-night.js', '__KeepersNight'], ['keepers-cabinet.js', '__KeepersCabinet'], ['keepers-bot.js', '__KeepersBot'], ['keepers-tools.js', '__KeepersTools'], ['keepers-board.js', '__KeepersBoard'],
    ['keepers-keys.js', '__KeepersKeys'], ['keepers-load.js', '__KeepersLoad'], ['keepers-voice.js', '__KeepersVoice'], ['keepers-pics.js', '__KeepersPics'], ['keepers-img.js', '__KeepersImg'],
    // the open world under every story: what things are made of, and how they behave
    ['keepers-catalog.js', '__KeepersCatalog'], ['keepers-world.js', '__KeepersWorld'],
    // a room's floorplan, sketched (needs a pencil)
    ['keepers-plan.js', '__KeepersPlan']
  ];

  // ---------------------------------------------------------------- the stories
  // Each story is its own file, loaded the first time it is needed; a story can
  // also have an art file that adds its people and things to keepers-art.js
  // under the story's id. The lobby only needs what is here.
  // hero: the room whose painting stands for the story; heroAt: how far down it to look, in
  // percent, where only a strip of it fits.
  var STORIES = [
    { id: 'ambry', file: 'keepers-story.js', hero: 'gate', title: 'The Keepers of Forgotten Things', kicker: 'A village that isn’t on any map',
      blurb: 'Two reporters are invited to a village that isn’t on any map — to write its first story. Then the man with the scoop is found at the foot of the clock tower.',
      art: { item: 'glove' }, length: 'About 4–6 hours', level: 3, players: 2, pair: ['Quill', 'Marlowe'] },
    { id: 'linden', file: 'keepers-story-linden.js', hero: 'bridge_gate', artFile: 'keepers-art-linden.js', title: 'The Linden Bridge', kicker: 'A frozen river and a gate that opens at dawn',
      blurb: 'Velde, deep winter: an old city split by a frozen river, and a bridge that opens for a few minutes at first light. Two couriers from two services, each carrying half of everything, have come to bring a cryptographer out — and on the first night she vanishes from a room bolted on the inside.',
      art: { item: 'postcard' }, length: 'About 3–4 hours', level: 4, players: 2, pair: ['Heron', 'Magpie'] },
    { id: 'aurelia', file: 'keepers-story-aurelia.js', hero: 'corvane_front', artFile: 'keepers-art-aurelia.js', title: 'Eleven Carriages to Morning', kicker: 'The last night train over the Gray Mountains',
      blurb: 'Two night inspectors ride the Aurelia sleeper on its very last run to the sea. Somewhere after the Long Tunnel, a quiet young woman vanishes from compartment seven — and the Company’s strongbox is found nearly empty.',
      art: { portrait: 'ilse' }, length: 'About 3–4 hours', level: 4, players: 2, pair: ['Brandt', 'Falk'] },
    { id: 'vigil', file: 'keepers-story-vigil.js', hero: 'causeway', artFile: 'keepers-art-vigil.js', title: 'The Salt Vigil', kicker: 'A dead sin-eater, a drowned bell, a wake at Christmas',
      blurb: 'Winter, 1893: you cross the causeway alone into Hask, a fen parish half under water, to look into a young man’s death before his burial. The sin-eater who wrote to your Court is dead in his hut with his mouth full of salt — and at night the drowned church’s bell rings for somebody.',
      art: { portrait: 'tansy' }, length: 'About 1–2 hours', level: 4, players: 1 },
    { id: 'deadair', file: 'keepers-story-deadair.js', hero: 'studio', artFile: 'keepers-art-deadair.js', title: 'Dead Air', kicker: 'A poisoning on the midnight broadcast',
      blurb: 'Midnight at Radio Wexley, eighteen floors above a city buried in snow. The star of the station’s mystery serial goes down at the microphone in the middle of the show — and while Midge keeps the station on the air from the booth, it’s up to you to find out who put him there.',
      art: { portrait: 'desmond' }, length: 'About 1–2 hours', level: 3, players: 1, cpu: true },
    { id: 'beacon', file: 'keepers-story-beacon.js', hero: 'landing', artFile: 'keepers-art-beacon.js', title: 'The Lamp Still Turning', kicker: 'A gale, a lighthouse, and a keeper gone missing',
      blurb: 'Fennick Rock, October 1936. You’re the relief keeper, rowed out at dusk ahead of a gale — and the principal keeper is gone, the lamp still turning, the last page of the log torn out. Merryn, the assistant keeper, can’t climb on her broken ankle: the rock is yours, the machinery is hers.',
      art: { item: 'fennicklight' }, length: 'About 1–2 hours', level: 3, players: 1, cpu: true },
    { id: 'numbers', file: 'keepers-story-numbers.js', hero: 'jetty', artFile: 'keepers-art-numbers.js', title: 'The Three O’Clock Voice', kicker: 'A numbers station at the edge of the map, 1974',
      blurb: 'Winter, 1974: you are rowed out to Skarth, a gray island at the edge of the map, to relieve the operator of a station whose voice reads numbers into the dark at three every morning. The operator is gone, the islanders are lying, and tonight the voice will read something new.',
      art: { portrait: 'tova' }, length: 'About 1–2 hours', level: 3, players: 1 },
    { id: 'likeness', file: 'keepers-story-likeness.js', hero: 'nave', artFile: 'keepers-art-likeness.js', title: 'The Likeness', kicker: 'A night at the Grand Exposition, 1889',
      blurb: 'Brannock, 1889: on the night before the Grand Exposition of Marvels opens, its most famous exhibit vanishes from a plinth in the Glass Palace, and nobody saw it go. You wake on a bench in the cloakroom, in a gray coat and gloves, with no memory of coming in. The watchman needs all the help he can get.',
      art: { portrait: 'dimity' }, length: 'About 2–3 hours', level: 4, players: 1 },
    { id: 'longquiet', file: 'keepers-story-longquiet.js', hero: 'garden', heroAt: 40, artFile: 'keepers-art-longquiet.js', title: 'The Long Quiet', kicker: 'Aboard the sleeper ship Perennial, 2391',
      blurb: 'Four thousand people are asleep between the stars, and one is awake to look after them. This morning it’s your turn. The old caretaker should be sitting by your cradle with a blanket and a flask of soup; instead there is an empty chair, and a ship’s mind that has never told a lie and has just lost forty-one minutes. Then you weigh the ship’s air, and two people are breathing.',
      art: { portrait: 'juniper' }, length: 'About 2–3 hours', level: 4, players: 1, cpu: true, isNew: true },
    { id: 'meridian', file: 'keepers-story-meridian.js', hero: 'terrace', heroAt: 14, artFile: 'keepers-art-meridian.js', title: 'Midnight at the Meridian', kicker: 'One evening at a grand hotel, over and over',
      blurb: 'New Year’s Eve, 1929. The Hotel Meridian closes for good at midnight, and you are the night clerk, hired for its last night only. At two minutes to twelve somebody falls from the clock gallery. Then the great clock strikes, and it is seven o’clock again, and only you remember.',
      art: { portrait: 'abel' }, length: 'About 2–3 hours', level: 4, players: 1, isNew: true },
    { id: 'nutshell', file: 'keepers-story-nutshell.js', hero: 'workshop', heroAt: 40, artFile: 'keepers-art-nutshell.js', title: 'A Murder in Miniature', kicker: 'One house, built twice. One of them is lying',
      blurb: 'November, 1947: Cornelia Thrale, who built crime scenes the size of a hatbox and taught the police to look at them, has fallen from her library steps, and the town wants it signed by Monday at nine. Her last model, of her own house, stands on its table with every light on, and an envelope for you. You were her student once, and you’re three days late.',
      art: { item: 'nut_tinychair' }, length: 'About 2–3 hours', level: 4, players: 1, isNew: true },
    { id: 'vanishing', file: 'keepers-story-vanishing.js', hero: 'stalls-show', heroAt: 50, artFile: 'keepers-art-vanishing.js', title: 'The Vanishing Act', kicker: 'A conjurer steps into a box, and does not come out',
      blurb: 'London, November 1912. The Great Zephyrin steps into his Cabinet in front of four hundred people, and is gone; and when the two doors at the back of the stalls swing open for him, nobody is standing there. Then the iron curtain sticks, with one half of an old double act in front of it and the other half behind. You are both of them.',
      art: { portrait: 'cosmo' }, length: 'About 2–3 hours', level: 4, players: 1, both: true, pair: ['Alma', 'Reuben'], isNew: true },
    { id: 'knell', file: 'keepers-story-knell.js', hero: 'a_nave', heroAt: 62, artFile: 'keepers-art-knell.js', title: 'Ring for No One Living', kicker: 'Three places, three years, and one bell that got there early',
      blurb: 'New Year’s Eve. A clerk in 1893, a young lighthouse keeper in 1936 and a radio operator in 1974 each have a piece of the same old bell, and at nine o’clock all three pieces ring for somebody who has died. Nobody has. Not yet. You can hear one another through the bronze, and you have until midnight.',
      art: { portrait: 'tansy' }, length: 'About 3–4 hours', level: 4, players: 3, isNew: true },
    { id: 'quartet', file: 'keepers-story-quartet.js', hero: 'stalls-iron', heroAt: 46, artFile: 'keepers-art-quartet.js', title: 'Quartet for an Empty House', kicker: 'Four chairs, and nobody in the seats',
      blurb: 'A Sunday night in a shut theater, 1912. Four strangers have been hired to play a famous quartet, once, to nobody. It stops in the dark before the end, as it always has; and when somebody strikes a match, the iron curtain is down between you, and someone in this house knows why. You each have a quarter of the music. It was never going to be enough.',
      art: { portrait: 'felix' }, length: 'About 3–4 hours', level: 4, players: 4, isNew: true }
  ];
  // The practice case: for two people (an invite link), or one, with Sam (keepers-bot.js) as the
  // partner — played on this device, never touching the network.
  var PRACTICE = { id: 'practice', file: 'keepers-story-practice.js', hero: 'front', artFile: 'keepers-art-practice.js', title: 'Practice Night', kicker: 'New here? Learn the ropes',
    blurb: 'A short practice case at the Lamplight Office. It teaches how to look around, how partners work together, and how the board and puzzles work. Play it with a friend, or with Sam, a practice partner.',
    art: { item: 'lantern' }, length: 'About 15 minutes', level: 1, players: 2, cpu: true };
  // Who a story is for: players 2 (two people, by invite link) or 1; cpu: a scripted partner plays
  // the other half on this device (for a story for two, that's the choice to play it alone).
  var LIBRARY = STORIES.concat([PRACTICE]);
  var PRACTICE_KEY = 'cade-keepers-practice';
  function storyInfo(id) { for (var i = 0; i < LIBRARY.length; i++) if (LIBRARY[i].id === id) return LIBRARY[i]; return null; }
  function forTwo(x) { return !!x && (x.players !== 1 || !!x.both); }
  // played on this device, a story for two with nobody to play the other half is played as both
  // of them, one at a time (e.both in Play)
  function alone(x) { return !!x && forTwo(x) && !x.cpu; }
  // for three or four (keepers-seats.js): each has a part of their own; whoever plays several turns from one to the other
  function crowd(x) { return !!x && x.players > 2; }
  function playersKind(x) { return x.players > 2 ? (x.players === 3 ? 'three' : 'four') : x.players === 1 ? (x.cpu ? 'cpu' : x.both ? 'pair' : 'solo') : (x.cpu ? 'either' : x.pair ? 'pair' : 'two'); }
  var PLAYERS = { three: '1–3 players', four: '1–4 players', two: '2 players', either: '1–2 players', pair: '1–2 players', cpu: '1 player + CPU partner', solo: '1 player' };
  var PLAYERS_LONG = { three: 'For three people, each on their own device, by one invite link. Fewer can play it too: whoever likes takes more than one part.', four: 'For four people, each on their own device, by one invite link. Fewer can play it too: whoever likes takes more than one part.', two: 'For two people, each on their own device, by invite link.', either: 'With a friend by invite link, or on your own with a practice partner.', pair: 'On your own, as both of them, or with a friend by invite link.', cpu: 'For one player. A CPU partner plays the other half.', solo: 'For one player, alone.' };
  // One-player games (and the practice with Sam) are kept on this device, as many as you like
  // per story. A game is kept under cade-keepers-solo-<story>[.<slot>] (the practice:
  // cade-keepers-practice[.<slot>]; a game from before slots has none), with <key>-meta beside it
  // (chapter, place, when, the app's version and how the game came out: see playPrint) and
  // <key>-bot (the scripted partner's progress).
  var LOCAL_RE = /^cade-keepers-(?:solo-([a-z0-9]+)|(practice))(?:\.([a-z0-9]+))?$/;
  function localKey(sid, slot) { return (sid === PRACTICE.id ? PRACTICE_KEY : 'cade-keepers-solo-' + sid) + (slot ? '.' + slot : ''); }
  function localId(sid, slot) { return (sid === PRACTICE.id ? 'practice' : 'solo-' + sid) + (slot ? '.' + slot : ''); }
  function hasMoves(key) { try { var x = JSON.parse(Cade.store.get(key) || 'null'); return Array.isArray(x) && x.length > 0; } catch (e) { return false; } }
  function metaOf(key) { try { return JSON.parse(Cade.store.get(key + '-meta') || 'null') || {}; } catch (e) { return {}; } }
  // Every game kept on this device (of one story, if sid), the latest played first:
  // { local, key, s, slot, ch, ended, last, where, v, fp }
  function localGames(sid) {
    var keys = [];
    try { keys = Cade.store.keys() || []; } catch (e) { keys = []; }
    var out = [];
    keys.forEach(function (k) {
      var m = LOCAL_RE.exec(k); if (!m) return;
      var s = m[1] || PRACTICE.id, info = storyInfo(s);
      if (!info || (sid && s !== sid) || !hasMoves(k)) return;
      var mt = metaOf(k);
      out.push({ local: true, key: k, s: s, slot: m[3] || '', ch: mt.ch || 0, ended: !!mt.ended, last: mt.last || 0, where: mt.where || '', at: mt.at || '', role: /^[A-D]$/.test(mt.role) ? mt.role : 'A', v: mt.v || '', fp: mt.fp || '' });
    });
    return out.sort(function (x, y) { return y.last - x.last; });
  }
  function dropLocal(sid, slot) {
    var key = localKey(sid, slot), id = localId(sid, slot);
    var own = []; ['A', 'B', 'C', 'D'].forEach(function (x) { own.push('cade-keepers-heard-' + id + '-' + x, 'cade-keepers-tools-' + id + '-' + x); });
    [key, key + '-bot', key + '-meta'].concat(own).forEach(function (k) {
      try { Cade.store.remove(k); } catch (e) { /* ignore */ }
    });
  }
  // Open a game kept on this device: the one named (slot '' is a game from before slots), else the
  // story's latest, else a new one. fresh: forget what was in it first.
  function startLocal(sid, slot, fresh) {
    if (slot == null) { var last = localGames(sid)[0]; slot = last ? last.slot : null; }
    if (slot == null) slot = Date.now().toString(36);
    if (fresh) dropLocal(sid, slot);
    var key = localKey(sid, slot), many = crowd(storyInfo(sid)), both = !many && alone(storyInfo(sid)), was = metaOf(key).role;
    openGame({ id: localId(sid, slot), role: many ? (/^[A-D]$/.test(was) ? was : 'A') : both && was === 'B' ? 'B' : 'A', both: both, m: 'free', s: sid, local: true, slot: slot, storeKey: key, me: both || many ? '' : prefs().name || '' }, { created: !hasMoves(key) });
  }
  function newLocal(sid) { startLocal(sid, Date.now().toString(36)); }
  function startPractice() { startLocal(PRACTICE.id); }
  // How a game came out, in a few characters: which moves worked, the chapter, where everyone is,
  // where every thing is, what is solved. Kept with the game; the same moves give the same print
  // only if this version of the story plays them the same way.
  function playPrint(game) {
    var S = game.state, r = game.results || {}, P = S.p || {};
    var txt = game.events.map(function (ev) { return r[ev.by + ':' + ev.n] ? 1 : 0; }).join('') + '|' + S.ch + '|' + (S.ended ? 1 : 0) + '|' +
      Object.keys(P).sort().map(function (k) { return k + '@' + (P[k] && P[k].room); }).join(',') + '|' +
      Object.keys(S.items || {}).sort().map(function (k) { return k + '@' + S.items[k]; }).join(',') + '|' +
      Object.keys(S.solved || {}).filter(function (k) { return S.solved[k]; }).sort().join(',');
    var h = 0x811c9dc5;
    for (var i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(36) + '.' + game.events.length;
  }
  // The saved moves of a game on this device, as the session reads them (moves of a scripted
  // partner's join from before those were marked are marked).
  function savedMoves(key, story) {
    var raw = null;
    try { raw = JSON.parse(Cade.store.get(key) || 'null'); } catch (e) { raw = null; }
    var who = story && story.bot ? (story.bot.player || 'B') : null;
    var lanes = story ? window.__KeepersEngine.lanes(story) : ['A', 'B'];
    return (Array.isArray(raw) ? raw : []).filter(function (ev) { return ev && lanes.indexOf(ev.by) >= 0 && typeof ev.n === 'number'; })
      .map(function (ev) { if (who && ev.by === who && ev.type === 'join' && !ev.bot) ev.bot = true; return ev; });
  }
  // The app's version (its manifest's), for the games to note which version they were played on.
  var appVP = null;
  function appVersion() {
    if (!appVP) appVP = fetch(BASE + '../../manifest.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (m) { return (m && m.version) || ''; }, function () { return ''; });
    return appVP;
  }
  appVersion();
  // -1, 0 or 1, as version a is before, the same as, or after b ("2026.12.16-10")
  function vCmp(a, b) {
    var x = String(a).split(/\D+/).map(Number), y = String(b).split(/\D+/).map(Number);
    for (var i = 0; i < Math.max(x.length, y.length); i++) { var d = (x[i] || 0) - (y[i] || 0); if (d) return d < 0 ? -1 : 1; }
    return 0;
  }
  var storyP = {}, artP = {};
  function loadArt(id) {
    var info = storyInfo(id);
    if (!info || !info.artFile) return Promise.resolve();
    if (!artP[id]) artP[id] = (Art() && Art().sets().indexOf(id) >= 0 ? Promise.resolve() : addScript(BASE + info.artFile)).catch(function (e) { artP[id] = null; throw e; });
    return artP[id];
  }
  function worldFile(id) { return 'keepers-world-' + id + '.js'; }
  // A story and its world: what playing it needs, without the pictures.
  var codeP = {};
  function loadStoryCode(id) {
    var info = storyInfo(id), have = window.__KeepersStories && window.__KeepersStories[id];
    if (!info && !have) return Promise.reject(new Error('unknown story ' + id));
    if (!codeP[id]) {
      codeP[id] = libs().then(function () {
        var world = window.__KeepersWorlds && window.__KeepersWorlds[id] ? null : addScript(BASE + worldFile(id)).then(null, function () { return null; });
        return Promise.all([have ? null : addScript(BASE + info.file), world]);
      }).then(function () {
        var S = window.__KeepersStories && window.__KeepersStories[id];
        if (!S) throw new Error('story ' + id + ' did not load');
        return S;
      }).catch(function (e) { codeP[id] = null; throw e; });
    }
    return codeP[id];
  }
  function loadStory(id) {
    if (!storyP[id]) {
      storyP[id] = Promise.all([loadStoryCode(id), loadArt(id), libs().then(function () {
        // the photographs and postcards that have been painted come with the story (the rest come as they're shown)
        return imgs().then(function () {
          var I = Img();
          if (I && I.offline) I.offline.soon(id);   // and the rest of its pictures, quietly, for playing offline later
          return I && I.warmAll(id + '/pictures/', 3000);
        });
      })]).then(function (r) { return r[0]; }).catch(function (e) { storyP[id] = null; throw e; });
    }
    return storyP[id];
  }
  // A story's own wording for the page, with plain defaults.
  function UI(story, k, d) { var u = story && story.ui; return u && typeof u[k] === 'string' ? u[k] : d; }
  var LEVELS = ['', 'Very gentle', 'Gentle', 'Moderate', 'Challenging', 'Hard'];
  function storyArt(info, size, bare) {
    var A = Art(), a = info && info.art, I = Img();
    var drawn = function () { return !A || !a ? '' : a.portrait ? A.portrait(a.portrait, { size: size, set: info.id }) : A.item(a.item, { size: size, set: info.id }); };
    return ((info && I && I.tag(I.cover(info.id), size, 'kp-img-cover', drawn)) || drawn()) + (bare ? '' : storyMark(info));
  }
  // Each story's mark over its cover, so the covers tell apart even when small: a ring and a badge
  // in the story's own color, with a sign of what it is about.
  var MARKS = {
    ambry: ['#6b56c9', '<circle cx="7.5" cy="7.5" r="3.6"/><path d="M10.1 10.1l9.4 9.4M15.6 15.6l2.2-2.2M18.2 18.2l2.2-2.2"/>'],   // a key
    linden: ['#2c6fbf', '<path d="M2.5 9h19M5 9v8.5M19 9v8.5M5 17.5c2-5.5 12-5.5 14 0M3 21h18"/>'],   // a bridge
    aurelia: ['#b83a3a', '<rect x="6" y="3" width="12" height="14" rx="3"/><path d="M6 10h12M9.5 13.6h.01M14.5 13.6h.01M8.5 21l2-4M15.5 21l-2-4"/>'],   // a train
    vigil: ['#1f7f73', '<path d="M6.5 16v-5a5.5 5.5 0 0 1 11 0v5l1.5 2h-14z"/><path d="M10.2 20.6a2 2 0 0 0 3.6 0M12 3v2.4"/>'],   // a bell
    deadair: ['#c2386f', '<rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>'],   // a microphone
    beacon: ['#cf6a12', '<path d="M9 20.5l1.4-10.5h3.2L15 20.5zM9.6 10h4.8V7.6L12 5.6 9.6 7.6zM3.5 5.6l4.4 1.9M20.5 5.6l-4.4 1.9M6.5 20.5h11"/>'],   // a lighthouse
    numbers: ['#4a8526', '<path d="M12 11l-3.5 10M12 11l3.5 10M9.7 17.4h4.6"/><circle cx="12" cy="9" r="1.6"/><path d="M8.3 5.7a5 5 0 0 0 0 6.6M15.7 5.7a5 5 0 0 1 0 6.6M5.6 3.2a8.5 8.5 0 0 0 0 11.6M18.4 3.2a8.5 8.5 0 0 1 0 11.6"/>'],   // a radio mast
    likeness: ['#a07a14', '<ellipse cx="12" cy="12" rx="7" ry="9.2"/><circle cx="12" cy="9.8" r="2.5"/><path d="M8 17.6a4 4 0 0 1 8 0"/>'],   // a likeness in a frame
    longquiet: ['#0e7c9b', '<path d="M2 19.6C2 10.4 6.4 5.6 12 5.6s10 4.8 10 14zM12 19.6v-8.4M12 16.2l-3.6-3M12 14.6l3.6-3M19.6 1.8v3.6M17.8 3.6h3.6"/>'],
    meridian: ['#7a2f38', '<path d="M5.2 6.6a8.4 8.4 0 1 1-1.5 5.6M5.6 2.6l-.5 4.2 4.2.4M12 7v5l-2.3 3.9M6.5 22h11"/>'],
    nutshell: ['#8a4b32', '<path d="M8 3v18M16 3v10.6M8 6.2h8M8 9.9h8M6.4 14h11.2M15.6 14l2.9 7"/>'],
    vanishing: ['#8a2f7d', '<path d="M3.4 17.4c3 2.2 14.2 2.2 17.2 0M7 18.4L6 6.2c3.4-1.7 8.6-1.7 12 0l-1 12.2M6.6 13.8c3.2 1.3 7.6 1.3 10.8 0"/>'],
    knell: ['#3d4f8f', '<circle cx="8.2" cy="14.8" r="4.7"/><circle cx="15.8" cy="14.8" r="4.7"/><circle cx="12" cy="8.4" r="4.7"/>'],   // three rings that meet
    quartet: ['#bb7f06', '<circle cx="12" cy="12" r="1.7"/><path d="M8.8 3.4h6.4M9.4 3.4v3.4h5.2V3.4M8.8 20.6h6.4M9.4 20.6v-3.4h5.2v3.4M3.4 8.8v6.4M3.4 9.4h3.4v5.2H3.4M20.6 8.8v6.4M20.6 9.4h-3.4v5.2h3.4"/>'],   // four chairs around a lamp
    practice: ['#56667a', '<path d="M10 3.8a2 2 0 0 1 4 0M8 6h8M9 6v11M15 6v11M7.5 17h9M8.5 20.5h7M12 9.5v3.6"/>']   // a lantern
  };
  function storyMark(info) {
    var m = info && MARKS[info.id];
    if (!m) return '';
    return '<span class="kp-mark" style="--kp-mk:' + m[0] + '" aria-hidden="true"><span class="kp-mark-b"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">' + m[1] + '</svg></span></span>';
  }
  var libP = null;
  function addScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.async = true; s.onload = res;
      s.onerror = function () { rej(new Error('Could not load ' + src.split('/').pop())); };
      document.head.appendChild(s);
    });
  }
  function libs() {
    if (!libP) {
      libP = Promise.all(FILES.map(function (f) { return window[f[1]] ? null : addScript(BASE + f[0]); })).then(function () {
        FILES.forEach(function (f) { if (!window[f[1]]) throw new Error(f[0] + ' did not load'); });
      }).catch(function (e) { libP = null; throw e; });
    }
    return libP;
  }
  function Art() { return window.__KeepersArt; }
  // The pictures made for the stories (keepers-img.js): used where there is one, the drawings where not.
  function Img() { return window.__KeepersImg; }
  var imgP = null;
  function imgs() {   // → Promise, never rejected: the list of pictures there are
    // (nothing to be had: the next one to ask tries again)
    if (!imgP) imgP = libs().then(function () { return Img().load(BASE); }).then(function (f) { if (!f || !Object.keys(f).length) imgP = null; }, function () { imgP = null; });
    return imgP;
  }
  // A session that never leaves this device: the practice case, where the
  // partner is played by keepers-bot.js. Same shape as N().connect's session,
  // plus pushAs(role, ev) for the bot's lane. Its events are kept in the store
  // under storeKey so a reload picks up where it left off.
  function localSession(o) {
    var lanes = o.lanes || ['A', 'B'], role = lanes.indexOf(o.role) >= 0 ? o.role : 'A', evs = [], t = 0, closed = false, saveT = 0;
    // o.bot: the lane the scripted partner plays. Saves from before joins were marked keep working.
    var mark = function (ev) { if (o.bot && ev && ev.by === o.bot && ev.type === 'join' && !ev.bot) ev.bot = true; return ev; };
    // Written at most 250 ms after a move (a steady stream of moves can't put it off), and at once
    // when the page goes away.
    function write() { saveT = 0; try { Cade.store.set(o.storeKey, JSON.stringify(evs)); } catch (e) { /* full */ } }
    function save() { if (!saveT) saveT = setTimeout(write, 250); }
    function onHide() { if (saveT) { clearTimeout(saveT); write(); } }
    window.addEventListener('pagehide', onHide);
    function mk(by, partial) {
      var ev = {};
      for (var x in partial) if (Object.prototype.hasOwnProperty.call(partial, x)) ev[x] = partial[x];
      ev.by = by; ev.t = ++t; ev.n = ev.t * 1000 + lanes.indexOf(by) + 1;
      evs.push(ev); save();
      return ev;
    }
    return {
      status: 'online', partner: { on: true, at: Date.now() }, gone: null, role: role, local: true,
      now: function () { return Date.now(); },
      pendingCount: function () { return 0; },
      synced: function () { return Promise.resolve(true); },
      // The saved moves come once the game has finished setting itself up, as a network
      // session's do: never in the middle of it.
      start: function () {
        return Promise.resolve().then(function () {
          if (closed) return;
          var raw = null;
          try { raw = JSON.parse(Cade.store.get(o.storeKey) || 'null'); } catch (e) { raw = null; }
          if (Array.isArray(raw) && raw.length) {
            evs = raw.filter(function (ev) { return ev && lanes.indexOf(ev.by) >= 0 && typeof ev.n === 'number'; }).map(mark);
            evs.forEach(function (ev) { t = Math.max(t, ev.t || 0); });
            if (evs.length) o.onEvents(evs.slice(), 'cache');
          }
          if (o.onStatus) o.onStatus('online');
          if (o.onPresence) o.onPresence({ on: true, at: Date.now() });
        });
      },
      push: function (partial, lane) { if (closed) return null; var ev = mk(lane || role, partial); o.onEvents([ev], 'self'); return ev; },
      pushAs: function (by, partial) { if (closed) return null; var ev = mk(by, partial); o.onEvents([ev], by === role ? 'self' : 'net'); return ev; },
      reset: function () { evs = []; t = 0; clearTimeout(saveT); saveT = 0; try { Cade.store.remove(o.storeKey); } catch (e) { /* ignore */ } },
      flush: function () { clearTimeout(saveT); write(); },
      close: function () { if (closed) return; closed = true; this.flush(); window.removeEventListener('pagehide', onHide); }
    };
  }
  function N() { return window.__KeepersNet; }
  // The connection of a game for three or four. It outlives the page that shows it: from choosing a part into the
  // story, and from one part to another played on the same device. What it tells goes to whoever is shown now (to).
  function wire(e, lanes) {
    var cb = {}, w = { to: function (x) { cb = x || {}; }, sess: null, start: null, close: null }, begun = null;
    var tell = function (k) { return function () { if (cb[k]) cb[k].apply(null, arguments); }; };
    w.sess = N().connect({
      db: e.d, id: e.id, key: e.k, lanes: lanes, mine: e.seats || [], who: e.who, root: rootFor(e.d),
      onEvents: tell('onEvents'), onStatus: tell('onStatus'), onPresence: tell('onPresence'), onGone: tell('onGone'), onSeats: tell('onSeats')
    });
    w.start = function () { return begun || (begun = w.sess.start()); };
    w.close = function () { w.sess.close(); };
    return w;
  }
  // whose game it is: of two, the first is the host; of more, whoever made the link
  function hosts(g) { return g.seats ? !!g.host : g.role === 'A'; }
  function icon(name, size) { var A = Art(); return A ? A.icon(name, { size: size || 18 }) : ''; }

  // ---------------------------------------------------------------- small helpers
  function h(tag, cls, html) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (html != null) el.innerHTML = html;
    return el;
  }
  // live: what is set apart and could be done as it stands (*read the note*) can be tapped to do it, or, where
  // `live` is a function, those of them it is true of
  function rich(text, live) {
    var E = live && window.__KeepersEngine;
    // a whole list of commands (help) is there to be read, and stays as it is
    if (E && (String(text).match(/\*[^*\n]+\*/g) || []).filter(function (w) { return E.isOrder(w.slice(1, -1)); }).length > 6) E = null;
    return esc(String(text == null ? '' : text).replace(FX_MARK, '')).replace(/([(“‘]*)\*([^*\n]+)\*([)”’.,;:!?…]*)/g, function (all, b, w, a) {
      var c = E && plain(w);
      if (!c || !E.isOrder(c) || (typeof live === 'function' && !live(c))) return b + '<em>' + w + '</em>' + a;
      var x = '<span class="kp-w is-do" role="button" tabindex="0" data-do="cmd" data-v="' + esc(c) + '">' + w + '</span>';
      return b || a ? '<span class="kp-wn">' + b + x + a + '</span>' : x;   // a bracket or a full stop stays on its line
    });
  }
  function plain(html) { return String(html).replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); }
  // a sound's mark in a story's words ({fx:bark}): the engine takes it out of what is said; one met
  // anywhere else (a description shown as it is written) is never shown
  var FX_MARK = /\{(?:fx:[a-z0-9_-]+|@[a-z0-9_]+)\}/g;
  // A closer look at a picture or a floorplan in its frame (box, its first child the picture):
  // two fingers pinch it closer (or ctrl + the wheel, or a trackpad's pinch), a double tap or a
  // double click goes in to there or back out, and once closer, a finger or the mouse moves it about.
  // Taps and clicks that were a drag go nowhere. o.at {s, x, y}: where to start; o.keep(at): each change.
  var ZMAX = 4, ZTAP = 2.5;
  function zoomPan(box, o) {
    o = o || {};
    var kid = box && box.firstElementChild;
    if (!kid || box._zp) return box && box._zp;
    box.classList.add('kp-zoom');
    var fit = h('button', 'kp-zoom-fit', icon('minus', 16));
    fit.type = 'button'; fit.setAttribute('aria-label', 'Back to the whole of it'); fit.title = 'Back to the whole of it';
    box.appendChild(fit);
    var z = { s: 1, x: 0, y: 0 }, W = 0, H = 0, raf = 0, ease = 0;
    var size = function () { W = box.clientWidth; H = box.clientHeight; };
    var paint = function () {
      z.s = Math.max(1, Math.min(ZMAX, z.s));
      if (W && H) { z.x = Math.min(0, Math.max(W - W * z.s, z.x)); z.y = Math.min(0, Math.max(H - H * z.s, z.y)); }
      if (z.s < 1.01) z = { s: 1, x: 0, y: 0 };
      kid.style.transform = z.s === 1 ? '' : 'translate(' + z.x.toFixed(1) + 'px,' + z.y.toFixed(1) + 'px) scale(' + z.s.toFixed(4) + ')';
      box.classList.toggle('is-zoomed', z.s > 1);
      if (o.keep) o.keep({ s: z.s, x: z.x, y: z.y });
    };
    var later = function () { if (!raf) raf = requestAnimationFrame(function () { raf = 0; paint(); }); };
    // scale s with the point (cx, cy) on screen staying where it is
    var to = function (s, cx, cy, smooth) {
      var r = box.getBoundingClientRect(), px = cx - r.left, py = cy - r.top;
      size();
      s = Math.max(1, Math.min(ZMAX, s));
      z.x = px - (px - z.x) * s / z.s; z.y = py - (py - z.y) * s / z.s; z.s = s;
      if (smooth) { kid.classList.add('is-easing'); clearTimeout(ease); ease = setTimeout(function () { kid.classList.remove('is-easing'); }, 260); }
      paint();
    };
    var toggle = function (cx, cy) { to(z.s > 1 ? 1 : ZTAP, cx, cy, true); };
    size();
    if (o.at && o.at.s > 1) { z = { s: +o.at.s, x: +o.at.x || 0, y: +o.at.y || 0 }; paint(); }
    // a drag is not a tap: the click after it goes nowhere
    var dragged = 0;
    box.addEventListener('click', function (e) { if (Date.now() - dragged < 400) { e.preventDefault(); e.stopPropagation(); } }, true);
    fit.addEventListener('click', function (e) { e.stopPropagation(); var r = box.getBoundingClientRect(); to(1, r.left, r.top, true); });
    // fingers
    var tp = null, tap = null;
    var pts = function (e) { return Array.prototype.slice.call(e.touches, 0, 2).map(function (t) { return [t.clientX, t.clientY]; }); };
    var start = function (e) {
      var t = pts(e), r = box.getBoundingClientRect();
      size();
      if (t.length === 2) {
        var m = [(t[0][0] + t[1][0]) / 2, (t[0][1] + t[1][1]) / 2];
        tp = { two: true, s0: z.s, d0: Math.max(12, Math.hypot(t[0][0] - t[1][0], t[0][1] - t[1][1])), u: [(m[0] - r.left - z.x) / z.s, (m[1] - r.top - z.y) / z.s], moved: true };
        tap = null;
      } else if (t.length === 1) tp = { two: false, sx: t[0][0], sy: t[0][1], x0: z.x, y0: z.y, moved: false };
      else tp = null;
    };
    box.addEventListener('touchstart', start, { passive: true });
    box.addEventListener('touchmove', function (e) {
      if (!tp) return;
      var t = pts(e), r = box.getBoundingClientRect();
      if (tp.two && t.length === 2) {
        if (e.cancelable) e.preventDefault();   // the fingers move the picture, not the page
        var m = [(t[0][0] + t[1][0]) / 2, (t[0][1] + t[1][1]) / 2], d = Math.hypot(t[0][0] - t[1][0], t[0][1] - t[1][1]);
        z.s = Math.max(1, Math.min(ZMAX, tp.s0 * d / tp.d0));
        z.x = m[0] - r.left - tp.u[0] * z.s; z.y = m[1] - r.top - tp.u[1] * z.s;
        later();
      } else if (!tp.two && t.length === 1) {
        var dx = t[0][0] - tp.sx, dy = t[0][1] - tp.sy;
        if (Math.abs(dx) + Math.abs(dy) > 8) tp.moved = true;
        if (z.s > 1) { if (e.cancelable) e.preventDefault(); z.x = tp.x0 + dx; z.y = tp.y0 + dy; later(); }
      }
    }, { passive: false });
    box.addEventListener('touchend', function (e) {
      if (!tp) return;
      if (tp.moved) dragged = Date.now();
      if (e.touches.length) { if (tp.two) start(e); if (tp) tp.moved = true; return; }   // a finger still down: it carries on moving it
      var was = tp; tp = null;
      if (was.two || was.moved) { tap = null; return; }
      var c = e.changedTouches[0], now = Date.now();
      if (!o.noTap && tap && now - tap.t < 320 && Math.hypot(c.clientX - tap.x, c.clientY - tap.y) < 30) {
        if (e.cancelable) e.preventDefault();
        tap = null; dragged = now;
        toggle(c.clientX, c.clientY);
      } else tap = { t: now, x: c.clientX, y: c.clientY };
    }, { passive: false });
    box.addEventListener('touchcancel', function () { tp = null; tap = null; });
    // a mouse: drag once closer, double click, ctrl + wheel (a trackpad's pinch)
    var md = null;
    box.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button || z.s <= 1 || e.target === fit || fit.contains(e.target) || (e.target.closest && e.target.closest('.kp-view-x, .kp-view-take'))) return;
      md = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x0: z.x, y0: z.y, moved: false };
    });
    box.addEventListener('pointermove', function (e) {
      if (!md || e.pointerId !== md.id) return;
      var dx = e.clientX - md.sx, dy = e.clientY - md.sy;
      if (!md.moved && Math.abs(dx) + Math.abs(dy) > 5) { md.moved = true; box.classList.add('is-dragging'); try { box.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } }
      if (md.moved) { z.x = md.x0 + dx; z.y = md.y0 + dy; later(); }
    });
    var up = function (e) { if (!md || e.pointerId !== md.id) return; if (md.moved) dragged = Date.now(); md = null; box.classList.remove('is-dragging'); };
    box.addEventListener('pointerup', up);
    box.addEventListener('pointercancel', up);
    box.addEventListener('dblclick', function (e) { if (o.noTap || e.target === fit || fit.contains(e.target) || (e.target.closest && e.target.closest('.kp-view-x, .kp-view-take'))) return; e.preventDefault(); toggle(e.clientX, e.clientY); });
    box.addEventListener('wheel', function (e) { if (!e.ctrlKey) return; e.preventDefault(); to(z.s * Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY); }, { passive: false });
    var gz = null;
    box.addEventListener('gesturestart', function (e) { e.preventDefault(); if (!tp || !tp.two) gz = z.s; });
    box.addEventListener('gesturechange', function (e) { e.preventDefault(); if (gz != null && !(tp && tp.two)) to(gz * e.scale, e.clientX, e.clientY); });
    box.addEventListener('gestureend', function (e) { e.preventDefault(); gz = null; });
    box._zp = { reset: function () { z = { s: 1, x: 0, y: 0 }; paint(); }, at: function () { return { s: z.s, x: z.x, y: z.y }; } };
    return box._zp;
  }
  function ago(ms) {
    if (!ms) return '';
    var s = Math.max(0, (Date.now() - ms) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' h ago';
    return Math.round(s / 86400) + ' d ago';
  }
  function dur(ms) {
    var m = Math.round(Math.max(0, ms) / 60000);
    if (m < 60) return m + ' min';
    var hrs = Math.floor(m / 60);
    if (hrs < 48) return hrs + ' h ' + (m % 60) + ' min';
    return Math.round(hrs / 24) + ' days';
  }
  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(function () { return true; }, function () { return fallbackCopy(t); });
    return Promise.resolve(fallbackCopy(t));
  }
  function fallbackCopy(t) {
    var ta = h('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }
  function toast(msg, type) { try { Cade.showToast(msg, type || 'info', 2600); } catch (e) { /* ignore */ } }
  // A pulse (Android; on an iPhone only the keys can be felt: keepers-keys.js). From what length on one is felt differs from
  // motor to motor, so that can be chosen: 20, 40 or 65 ms for a key.
  var PULSE = { light: 10, on: 30, strong: 55 };
  function vibrate(ms) { var f = prefs().feel; if (f !== 'off') Cade.haptic(ms, PULSE[f]); }
  function keyPulse() { var f = prefs().feel; return f !== 'off' && 10 + PULSE[f]; }

  // ---------------------------------------------------------------- the purse (keepers-purse.js): coins, buttons, keepsakes
  var PURSE = null;
  function purse() {
    if (!PURSE && window.__KeepersPurse) PURSE = window.__KeepersPurse.create({ getItem: function (k) { return Cade.store.get(k); }, setItem: function (k, v) { Cade.store.set(k, v); } });
    return PURSE;
  }
  function buttonIc(size) { return '<svg class="kp-ic-btn" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#4f9c86" stroke="#1f6f61" stroke-width="1.6"/><circle cx="12" cy="12" r="6.6" fill="none" stroke="#c7e7dd" stroke-width="1.3" opacity=".8"/><g fill="#173f37"><circle cx="9.8" cy="9.8" r="1.35"/><circle cx="14.2" cy="9.8" r="1.35"/><circle cx="9.8" cy="14.2" r="1.35"/><circle cx="14.2" cy="14.2" r="1.35"/></g></svg>'; }
  function coinIc(size) { return '<svg class="kp-ic-coin" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#d9a441" stroke="#8a5f17" stroke-width="1.5"/><path d="M12 6.6l1.7 3.4 3.7.5-2.7 2.6.7 3.7-3.4-1.8-3.4 1.8.7-3.7-2.7-2.6 3.7-.5z" fill="#f7e3ac"/></svg>'; }
  function many(n, one) { return n + ' ' + one + (n === 1 ? '' : 's'); }

  // ---------------------------------------------------------------- prefs (this device)
  function prefs() {
    var p = {};
    try { p = JSON.parse(Cade.store.get(PREF_KEY) || '{}') || {}; } catch (e) { p = {}; }
    var o = {};
    for (var k in DEF) o[k] = p[k] != null ? p[k] : DEF[k];
    if (!SPEEDS.hasOwnProperty(o.speed)) o.speed = DEF.speed;
    if (!SIZES[o.size]) o.size = DEF.size;
    if (!/^#[0-9a-f]{6}$/i.test(o.cA)) o.cA = DEF.cA;
    if (!/^#[0-9a-f]{6}$/i.test(o.cB)) o.cB = DEF.cB;
    // Typing on a phone: 'own', the built-in keys, or 'phone', its own keyboard. Not chosen, it is the phone's, with its
    // suggestions, its swiping and its ticks (Firefox on Android lets no page vibrate); on an iPhone, whose keyboard
    // leaves the window too short, the built-in ones.
    if (!/^(own|phone)$/.test(o.keys)) o.keys = IOS ? 'own' : 'phone';
    if (!/^(off|light|strong)$/.test(o.feel)) o.feel = 'on';   // the keys, and on Android every pulse: felt, and how much
    if (o.compass !== 'off') o.compass = 'on';
    if (!/^(on|off)$/.test(o.full)) o.full = o.keys === 'phone' ? 'off' : 'on';   // (in full screen, Firefox on Android doesn't say that its keyboard covers the page)
    if (o.narr !== 'on' && o.narr !== 'off') o.narr = 'big';   // the narrator reads everything, nothing, or the big scenes (keepers-voice.js: scene)
    if (o.chars !== 'on') o.chars = 'off';
    if (o.bg !== 'on') o.bg = 'off';
    if (o.faces !== 'drawn') o.faces = 'photo';   // (what was 'graphic' once, when that was what everybody had)
    if (o.bag !== 'az') o.bag = 'cat';   // the bag: by kind, or A–Z
    if (o.room !== 'plan') o.room = 'pic';   // the map's room card: its picture, or its floorplan
    if (o.voice !== 'device') o.voice = 'hd';
    if (!/^[mf][12]$/.test(o.narrator)) o.narrator = DEF.narrator;
    o.music = Math.max(0, Math.min(1, +o.music || 0));
    o.sfx = Math.max(0, Math.min(1, +o.sfx || 0));
    return o;
  }
  function setPref(k, v) {
    var p = {};
    try { p = JSON.parse(Cade.store.get(PREF_KEY) || '{}') || {}; } catch (e) { p = {}; }
    p[k] = v;
    Cade.store.set(PREF_KEY, JSON.stringify(p));
    applyPrefs();
  }
  function applyPrefs() {
    var p = prefs();
    if (L && L.el) {
      L.el.style.setProperty('--kp-fs', SIZES[p.size] + 'px');
      L.el.style.setProperty('--kp-cA', p.cA);
      L.el.style.setProperty('--kp-cB', p.cB);
    }
    if (AU) { AU.setVolume('music', p.music * (VO_ON ? 0.4 : 1)); AU.setVolume('sfx', p.sfx); }
    if (VO) VO.set({ narr: p.narr === 'on', big: p.narr !== 'off', chars: p.chars === 'on', engine: p.voice, narrator: p.narrator });
    if (G && G.prefsChanged) G.prefsChanged();
    bgSync();
  }

  // ---------------------------------------------------------------- voices (keepers-voice.js)
  // A narrator and a voice for each person in the story; never one for your partner.
  var VO = null, VO_ON = false;
  function voice() {
    if (!VO && window.__KeepersVoice) {
      var p = prefs();
      VO = window.__KeepersVoice.create({
        workerUrl: BASE + '../tts/tts-worker.js?v=5',
        recUrl: BASE + 'vo/',
        onChange: voPaint,
        // a sound in the words, as the voice gets to it
        onCue: function (name, surface) { sfx(name, { surface: surface }); },
        // the music steps back while somebody is speaking
        // which message is being read, and that the story's recordings are known
        onLine: function (mi) { if (G && G.voLine) G.voLine(mi); },
        onRec: function () { if (G && G.voRec) G.voRec(); },
        onSpeaking: function (on) { VO_ON = on; if (AU) AU.setVolume('music', prefs().music * (on ? 0.4 : 1)); if (!on && G && G.voQuiet) G.voQuiet(); },
        onError: function (msg) { toast('HD voices unavailable — ' + (navigator.onLine === false ? 'they need one download while online' : msg), 'error'); }
      });
      VO.set({ narr: p.narr === 'on', big: p.narr !== 'off', chars: p.chars === 'on', engine: p.voice, narrator: p.narrator });
    }
    return VO;
  }
  function voHtml() {
    var v = voice(), p = prefs();
    if (!v || p.voice !== 'hd' || !(p.narr === 'on' || p.chars === 'on')) return '';
    var s = v.hd();
    if (!s.supported || s.state === 'ready' || (s.cached && s.state !== 'error')) return '';
    if (s.state === 'loading') {
      var pc = s.total ? Math.min(100, Math.round(100 * s.loaded / s.total)) : 0;
      return '<div class="kp-vo-bar"><i style="width:' + pc + '%"></i></div><span class="kp-small kp-muted">' + (pc >= 100 ? 'Starting…' : 'Downloading · ' + pc + '%') + '</span>';
    }
    return '<button type="button" class="kp-btn" data-a="vo-get">' + icon('down', 14) + (s.state === 'error' ? ' Try again' : ' Download HD voices · ' + s.mb + ' MB') + '</button>';
  }
  function voPaint() {
    var n = L && L.el && L.el.querySelector('.kp-vo-hd');
    if (n) { var html = voHtml(); if (n._html !== html) { n._html = html; n.innerHTML = html; n.hidden = !html; } }
  }

  // ---------------------------------------------------------------- audio
  var AU = null, unlocked = false;
  function audio() {
    if (!AU && window.__KeepersAudio) { var p = prefs(); AU = window.__KeepersAudio.create({ music: p.music, sfx: p.sfx }); }
    return AU;
  }
  function unlockAudio() {
    var a = audio();
    if (a && !unlocked) { unlocked = true; a.unlock(); bgSync(); if (a.preload) a.preload(Object.keys(SFX_REC).map(function (n) { return BASE + 'sfx/' + n + '.mp3'; })); }
  }
  // the recorded sounds of things done (sfx/<name>.mp3, tools/keepers-sfx), each with the built-in
  // sound to play in its place where the file can't be had
  var SFX_REC = { flip: 'page', unfold: 'paper', cloth: 'paper', bite: 'paper', sip: 'water', unwrap: 'paper', match: 'whoosh', blow: 'hush', switch: 'click', weight: 'coin', balance: 'creak', rope: 'slide', cap: 'click', tin: 'cork', pluck: 'string', untangle: 'string', flag: 'whoosh', spin: 'whoosh', wipe: 'hush', telescope: 'slide', police: 'ping', bark: 'drop', growl: 'hush', steam: 'hush', train: 'chime', foghorn: 'hush', deskbell: 'bell', laugh: 'chat', winding: 'tick',
    purr: 'hush', drawer: 'slide', folder: 'paper', buttons: 'coin', globe: 'glass', applause: 'hush', crowd: 'hush', gasp: 'hush', curtain: 'whoosh', trapdoor: 'door', drumroll: 'tick', dove: 'whoosh', gaslight: 'whoosh', rewind: 'clock', elevator: 'gate', plug: 'click', fizz: 'cork', flashbulb: 'click', thimble: 'drop', typewriter: 'tick', airlock: 'gate', console: 'ping' };
  // The words that say a sound is happening: a sound the story makes with a line (sfx:whistle) is
  // heard where that line says it, not before the line is begun ("…and Tolley fumbles for his
  // whistle" — then the whistle). A sound with none of its words in the line is heard at once.
  var FX_WORDS = {
    whistle: /whistl/i, police: /whistl/i, train: /whistl/i, foghorn: /fog ?horn|fog signal|\bgroan|\bmoan|\bbellow/i,
    bell: /\bbells?\b|\bgong\b|\bring(s|ing)?\b|\brang\b|\btoll/i, bells2: /\bbells?\b|\bpeal|\bring(s|ing)?\b|\brang\b/i,
    phone: /telephone|\bphone|\bring(s|ing)?\b|\brang\b/i,
    thunder: /thunder/i, door: /\bdoors?\b|\bslam/i, knock: /knock/i, creak: /creak|groan/i, gate: /\bgate/i,
    splash: /splash|\bwave|\bplunge|\bwater/i, water: /\bdrips?\b|trickl|\bwater|\bpour|\bhiss/i, steam: /\bhiss|steam|\broar/i,
    glass: /\bglass|shatter|smash|\bclink/i, coin: /\bcoins?\b|penny|pennies|shilling|sixpence/i,
    clock: /\bclock|\bstrik|\bchim|\btick/i, tick: /\btick/i, unlock: /\bunlock|\block|\bclick|\bkey\b/i, lock: /\block|\bclick/i,
    key: /\bkey\b|\block/i, click: /\bclick/i, slide: /\bslid|\bdrawer|\bpanel/i, dial: /\bdial/i, stamp: /\bstamp/i,
    whoosh: /\bwhoosh|\brush|\bgust/i, hush: /\bhush|\bwhisper/i, bark: /\bbark|\byap|\bwoof/i, growl: /\bgrowl|\bsnarl/i,
    crowd: /\bcrowd|audience|\bhouse|murmur|\bcheer|\bapplau/i, laugh: /\blaugh/i, deskbell: /\bting\b|\bbell/i, winding: /\bwind|\bwound|\bturns?\b|\bclick/i,
    purr: /purr/i, drawer: /drawer/i, folder: /folder|\bfile/i, buttons: /button/i, applause: /applau|\bclap|\bcheer/i, gasp: /\bgasp|breath/i, curtain: /curtain/i, trapdoor: /\btrap/i, drumroll: /\bdrum/i, dove: /\bdove|\bwing|flutter|\bflap/i,
    gaslight: /\bgas|\blamp|\blight|\bflame/i, rewind: /backward|unwind|rewind|\bagain\b|\bclock/i, elevator: /elevator|\bcage|\bgate/i, plug: /\bplug|\bjack|\bcord|\bline/i, fizz: /champagne|\bcork|\bfizz|\bpour/i,
    flashbulb: /\bflash|camera|shutter|\bbulb/i, thimble: /\bset|\bput|\btap|tiny|\blittle/i, typewriter: /typewriter|\btyp(?:es|ed|ing)\b|\bkeys/i, airlock: /\bhiss|\bdoor|\block|\bseal/i, console: /\btone|\bnote|\bchirp|\bbeep|\bchime/i
  };
  function sfx(name, o) {
    var a = audio(); if (!a || !unlocked) return;
    if (Object.prototype.hasOwnProperty.call(SFX_REC, name)) { if (a.sample) a.sample(BASE + 'sfx/' + name + '.mp3', Object.assign({ like: SFX_REC[name] }, o)); else a.sfx(SFX_REC[name], o); return; }
    a.sfx(name, o);
  }
  function music(name, amb) {
    var a = audio(); if (!a) return;
    a.music(name || null);
    if (amb !== undefined) a.ambience(amb || null);
  }
  // Keep playing with the screen locked (opt-in). iOS: Web Audio follows the ring / silent
  // switch and stops with the page; the Audio Session API (iOS 17+) or a silent looping
  // <audio> element moves the page to "playback". A hidden page's timers fire about once a
  // second, so the music plans a few seconds ahead until the page is back.
  var BG = { on: false, prev: null, silent: null, url: '', paused: false, title: '' };
  var IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function bgWanted() { return !!(AU && L && unlocked && prefs().bg === 'on'); }
  function silentWav() {
    var n = 4000, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
    function s4(o, x) { for (var j = 0; j < 4; j++) v.setUint8(o + j, x.charCodeAt(j)); }
    s4(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); s4(8, 'WAVE'); s4(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true);
    v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s4(36, 'data'); v.setUint32(40, n * 2, true);
    return new Blob([buf], { type: 'audio/wav' });
  }
  function playbackSession(on) {
    var s = navigator.audioSession;
    if (s) {
      try {
        if (on && s.type !== 'playback') { if (BG.prev == null) BG.prev = s.type || 'auto'; s.type = 'playback'; }
        if (!on && BG.prev != null) { s.type = BG.prev; BG.prev = null; }
      } catch (e) { /* ignore */ }
      return;
    }
    if (!IS_IOS) return;
    if (on) {
      if (!BG.silent) {
        if (!BG.url) BG.url = URL.createObjectURL(silentWav());
        var el = document.createElement('audio');
        el.setAttribute('x-webkit-airplay', 'deny'); el.setAttribute('playsinline', '');
        el.preload = 'auto'; el.loop = true; el.src = BG.url;
        BG.silent = el;
      }
      if (BG.silent.paused) { try { var pr = BG.silent.play(); if (pr && pr.catch) pr.catch(function () { }); } catch (e) { /* ignore */ } }
    } else if (BG.silent) { try { BG.silent.pause(); } catch (e) { /* ignore */ } }
  }
  // the lock screen and headphones: what is playing, and play / pause
  function bgMedia(on) {
    var ms = navigator.mediaSession;
    if (!ms) return;
    var acts = ['play', 'pause', 'stop'];
    try {
      if (!on) {
        acts.forEach(function (a) { try { ms.setActionHandler(a, null); } catch (e) { /* ignore */ } });
        ms.metadata = null; ms.playbackState = 'none';
        return;
      }
      if (typeof window.MediaMetadata === 'function') ms.metadata = new window.MediaMetadata({ title: BG.title || NAME, artist: NAME, album: NAME });
      var h = {
        play: function () { BG.paused = false; if (AU) AU.resume(); playbackSession(true); ms.playbackState = 'playing'; },
        pause: function () { BG.paused = true; if (AU) AU.suspend(); ms.playbackState = 'paused'; },
        stop: function () { BG.paused = true; if (AU) AU.suspend(); ms.playbackState = 'paused'; }
      };
      acts.forEach(function (a) { try { ms.setActionHandler(a, h[a]); } catch (e) { /* ignore */ } });
      ms.playbackState = BG.paused ? 'paused' : 'playing';
    } catch (e) { /* ignore */ }
  }
  function bgSync() {
    var on = bgWanted();
    if (on === BG.on) { if (on) bgMedia(true); return; }
    BG.on = on;
    playbackSession(on);
    bgMedia(on);
    if (!on) { BG.paused = false; ahead(null); }
  }
  function ahead(sec) { if (AU && AU.lookahead) AU.lookahead(sec); } // an older cached engine has none
  function bgTitle(t) { BG.title = t || ''; if (BG.on) bgMedia(true); }
  document.addEventListener('visibilitychange', function () {
    if (!AU) return;
    if (document.hidden) {
      if (BG.on && !BG.paused) ahead(5);
      else AU.suspend();
    } else {
      ahead(null);
      BG.paused = false;
      if (L) { AU.resume(); if (BG.on) { playbackSession(true); bgMedia(true); } }
    }
  });

  // ---------------------------------------------------------------- the list of stories
  var blob = null;
  function gstore() {
    if (!blob) blob = Cade.syncedBlob('keepers', { onChange: function () { if (L && L.screen === 'lobby') renderLobby(); } });
    return blob;
  }
  function games() {
    var d = gstore().get(), n = N();
    var list = d && Array.isArray(d.games) ? d.games : [];
    return list.filter(function (g) { return g && n.validId(g.id) && n.validKey(g.k) && n.validDb(g.d) && /^[A-D]$/.test(g.role); });
  }
  function putGames(list) { gstore().set({ v: 1, games: list.slice(0, 40) }); }
  function findGame(id) { return games().filter(function (g) { return g.id === id; })[0] || null; }
  function upsertGame(e) { var list = games().filter(function (g) { return g.id !== e.id; }); list.unshift(e); putGames(list); }
  function patchGame(id, patch) {
    var list = games(), changed = false;
    list.forEach(function (g) { if (g.id === id) for (var k in patch) if (g[k] !== patch[k]) { g[k] = patch[k]; changed = true; } });
    if (changed) putGames(list);
  }
  function dropGame(id) { putGames(games().filter(function (g) { return g.id !== id; })); }
  function linkOf(e) { return N().encodeLink(location.origin + location.pathname, { db: e.d, id: e.id, key: e.k, mode: e.m, story: e.s }); }
  function payloadOf(e) { return linkOf(e).split('#keepers=')[1]; }

  function syncUrl() { return Cade.store.get('cade-firebase-url') || ''; }
  function localMode() { return Cade.store.get('cade-keepers-local') === '1'; }
  function canHost() { return localMode() || (Cade.cloud.configured() && !!syncUrl()); }
  // The host's own sync connection when the game is in their sync database; otherwise keepers-net opens its own.
  function rootFor(db) {
    if (db === 'local' || db !== syncUrl() || !Cade.cloud.configured()) return Promise.resolve(null);
    return Cade.cloud.ref('keepers').then(function (r) { return r ? r.root : null; }).catch(function () { return null; });
  }

  // ---------------------------------------------------------------- the full-page shell
  var L = null;   // { el, screen, offs }
  var G = null;   // the open game (Play)
  // A picture that won't load (no connection, and not on this device): its drawing instead.
  function onImgError(ev) {
    var t = ev.target, I = Img();
    if (!I || !I.failed || !t || t.tagName !== 'IMG' || !t.classList.contains('kp-img') || !t.parentNode) return;
    var alt = I.failed(t), box = t.closest('.kp-dialed') || t;   // (the hands of a clock go with its picture)
    if (alt != null) box.outerHTML = alt;
  }
  function shell() {
    if (L && L.el && L.el.isConnected) return L;
    var el = h('div', 'kp');
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', NAME);
    el.setAttribute('data-cade-full', '');   // (shown when the page was opened by the mysteries' own link)
    document.body.appendChild(el);
    L = { el: el, screen: null, offs: [] };
    // a note that is typed in on a phone lets go of the keyboard, which would stay up over the game
    var note = document.activeElement;
    if (note && note !== document.body && note.blur && window.matchMedia && window.matchMedia('(pointer: coarse)').matches) note.blur();
    el.addEventListener('error', onImgError, true);
    document.documentElement.classList.add('kp-open');
    applyPrefs();
    // What is seen of the page is the game's: all of it, or what the phone's own keyboard leaves (keepers-keys.js, frame).
    // Told of a change, a phone may not have the new measures yet, and may not tell again: so they are looked at for a
    // while after each, and now and then.
    var vv = window.visualViewport;
    if (vv) {
      var raf = 0, was = '', later = [], low = 0;
      var apply = function () {
        raf = 0;
        var K = window.__KeepersKeys, a = document.activeElement;
        if (!K || !L || L.el !== el) return;
        var f = K.frame({ ih: window.innerHeight, vh: vv.height, vt: vv.offsetTop, scale: vv.scale, tall: tallest(vv, el), app: HOME, typing: !!a && el.contains(a) && takesText(a) });
        // (nothing on the page is there to be scrolled to: where it has moved, that was for a keyboard, and it may stay like that)
        if (!f.kb && vv.scale < 1.05 && (window.scrollY > 0.5 || vv.offsetTop > 0.5)) window.scrollTo(0, 0);
        if (!f.kb && (f.low || low)) under(el, low = f.low);
        var sig = [f.kb, f.h, f.top, f.low, window.innerWidth, window.innerHeight].join();
        if (sig === was) return;
        was = sig;
        el.style.height = f.h ? f.h + 'px' : '';
        el.style.transform = f.top ? 'translateY(' + f.top + 'px)' : '';
        el.classList.toggle('kp-kb', f.kb);
        if (L.onFit) L.onFit();
      };
      var fit = function () { if (!raf) raf = requestAnimationFrame(apply); };
      var fits = function () { later.forEach(clearTimeout); later = [0, 80, 250, 500, 900, 1600].map(function (ms) { return setTimeout(fit, ms); }); };
      var beat = setInterval(function () { if (!document.hidden) fit(); }, 1500);
      vv.addEventListener('resize', fits); vv.addEventListener('scroll', fit); window.addEventListener('resize', fits);
      document.addEventListener('visibilitychange', fits); el.addEventListener('focusin', fits); el.addEventListener('focusout', fits);
      L.fit = fits; fits();
      el.addEventListener('click', function () { if (low) { fit(); setTimeout(fit, 260); } });   // (another page, a sheet: another color under it)
      L.offs.push(function () {
        vv.removeEventListener('resize', fits); vv.removeEventListener('scroll', fit); window.removeEventListener('resize', fits); document.removeEventListener('visibilitychange', fits);
        clearInterval(beat); later.forEach(clearTimeout); if (raf) cancelAnimationFrame(raf);
        under(el, 0);
      });
    }
    // The boxes the page is made of have nothing to scroll to either; the browser can move what is in them all the same, to show a field.
    el.addEventListener('scroll', function (e) { var b = e.target; if (b && b.scrollTop && b.classList && (b === el || FIXED.test(' ' + b.className + ' '))) b.scrollTop = 0; }, true);
    el.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Escape') {
        if (G && G.escape()) { e.preventDefault(); return; }
        if (closeSheet('user')) { e.preventDefault(); return; }
        if (G && G.unpick && G.unpick()) { e.preventDefault(); return; }
        if (L && L.screen === 'lobby') { e.preventDefault(); closeAll(); }
        else if (L && (L.screen === 'night' || L.screen === 'cabinet')) { e.preventDefault(); openLobby(); }
      }
    });
    el.addEventListener('pointerdown', unlockAudio, true);
    el.addEventListener('keydown', unlockAudio, true);
    var voUnlock = function () { if (VO) VO.unlock(); };
    el.addEventListener('pointerdown', voUnlock, true);
    el.addEventListener('keydown', voUnlock, true);
    // The browser's Back steps back inside the game instead of leaving the page.
    histPush();
    window.addEventListener('popstate', onPop);
    L.offs.push(function () { window.removeEventListener('popstate', onPop); });
    // On a phone the page goes full screen at the first tap (where the browser can).
    FS.declined = false;
    el.addEventListener('click', fsAuto, true);
    el.addEventListener('focusin', fsYield);
    document.addEventListener('fullscreenchange', onFs);
    L.offs.push(function () { document.removeEventListener('fullscreenchange', onFs); });
    return L;
  }

  var FIXED = / kp-(canvas|body|story|logwrap|side|stage|top|sheet-wrap) /;
  // a box that has the phone's own keyboard
  function takesText(a) { return (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && /^(text|search|number|tel|url|email|password|)$/.test(a.getAttribute('type') || ''))) && a.getAttribute('inputmode') !== 'none'; }
  // How tall the window is when all is well: the tallest it was at this width, since the page was opened
  // (txt.html keeps count, __cadeTall); opened from the Home Screen, where the page goes up under the clock, as tall as the screen.
  var TALL = {};
  function tallest(vv, el) {
    var w = Math.round(window.innerWidth), h = window.innerHeight, a = Math.min(screen.width, screen.height), b = Math.max(screen.width, screen.height);
    if (vv.scale < 1.05) TALL[w] = Math.max(TALL[w] || 0, h);
    var t = Math.max(TALL[w] || h, (window.__cadeTall || {})[w] || 0);
    if (HOME && Math.abs(w - a) < 2 && parseFloat(getComputedStyle(el).getPropertyValue('--kp-clock')) > 20) t = Math.max(t, b);
    return t;
  }

  // Under a window that is too low (by so much) the phone shows the page's own color, and nothing else: it gets the one
  // of what stands at the game's lower edge, the tabs or a sheet, so that this goes on down to the edge of the screen.
  function under(el, by) {
    var d = document.documentElement, c = '';
    d.classList.toggle('kp-low', !!by);
    if (!by) { el.style.removeProperty('--kp-low'); d.style.removeProperty('--kp-under'); return; }
    el.style.setProperty('--kp-low', by + 'px');
    for (var a = document.elementFromPoint(window.innerWidth / 2, window.innerHeight - 2); a && el.contains(a); a = a.parentElement) {
      var b = getComputedStyle(a).backgroundColor;
      if (/^rgb\(/.test(b) && b.indexOf('/') < 0) { c = b; break; }
    }
    c = c || getComputedStyle(el).backgroundColor;
    if (d.style.getPropertyValue('--kp-under') !== c) d.style.setProperty('--kp-under', c);
  }

  // ---------------------------------------------------------------- the browser's Back, and full screen
  var HS = { skip: false };
  function histPush() {
    if (HOME) return;   // there is no Back there but a swipe from the edge; with nothing behind the page, there is none at all
    try { if (!(window.history.state && window.history.state.kp)) window.history.pushState({ kp: 1 }, ''); } catch (e) { /* ignore */ }
  }
  // One step back: a sheet, a list, a panel; from a story only when asked and told to; then out of the game.
  function backStep() {
    if (G && G.escape()) return true;
    if (closeSheet('user')) return true;
    if (!L) return false;
    if (L.screen === 'game') { askLeave(); return true; }
    if (L.screen !== 'lobby') { openLobby(); return true; }
    return false;
  }
  function onPop() {
    if (HS.skip) { HS.skip = false; return; }
    if (!L) return;
    if (backStep()) histPush(); else closeAll(true);
  }
  // A thumb comes to the corner of the screen, and to its edge, by itself: so a story is never just gone.
  function askLeave() {
    if (!G || G.told()) { openLobby(); return; }
    var body = h('div', 'kp-ask', '<button type="button" class="kp-btn is-primary" data-a="stay">Keep playing</button><button type="button" class="kp-btn" data-a="go">Leave</button>'), t0 = Date.now();
    var sh = openSheet({ title: 'Leave the story?', kicker: G.title, body: body, cls: 'is-ask' });
    body.addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b || (ev.detail && touchedAt(ev) - t0 < 350)) return;   // (the second half of a double tap)
      sh.close('user');
      if (b.getAttribute('data-a') === 'go') openLobby();
    });
  }
  var FS = { declined: false, mine: false, want: false };   // want: asked for with the button
  function fsCan() { var d = document.documentElement; return !!(d.requestFullscreen && document.fullscreenEnabled !== false); }
  function fsIs() { return !!document.fullscreenElement; }
  function fsEnter() {
    if (!fsCan() || fsIs()) return;
    try {
      var r = document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      FS.mine = true;
      if (r && r.catch) r.catch(function () { FS.mine = false; });
    } catch (e) { FS.mine = false; }
  }
  function fsExit() {
    var mine = FS.mine; FS.mine = false;
    if (mine && fsIs() && document.exitFullscreen) { try { var r = document.exitFullscreen(); if (r && r.catch) r.catch(function () {}); } catch (e) { /* ignore */ } }
  }
  function fsToggle() {
    if (fsIs()) { FS.declined = true; FS.want = false; FS.mine = true; fsExit(); }
    else { FS.declined = false; FS.want = true; fsEnter(); }
  }
  function fsAuto() {
    if (FS.declined || fsIs() || (!FS.want && prefs().full === 'off') || phoneKeys()) return;
    if (!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches)) return;
    fsEnter();
  }
  // the phone's own keyboard is up, as far as one can tell
  function phoneKeys() { var a = document.activeElement; return !!(a && L && L.el.contains(a) && takesText(a) && window.matchMedia && window.matchMedia('(pointer: coarse)').matches); }
  // It covers the foot of a page in full screen, and Firefox on Android doesn't tell the page: so there is none while one types.
  function fsYield() { if (fsIs() && phoneKeys()) { FS.mine = true; fsExit(); } }
  // Leaving full screen by the browser's own way is respected until the game is opened again.
  function onFs() {
    if (!fsIs() && FS.mine) { FS.mine = FS.want = false; FS.declined = true; }
    if (L && L.el) L.el.classList.toggle('is-fs', fsIs());
  }
  var FS_IC = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';

  function closeAll(fromBack) {
    leaveGame();
    closeSheet();
    fsExit();
    if (VO) { VO.destroy(); VO = null; VO_ON = false; }
    if (L) { L.offs.forEach(function (f) { try { f(); } catch (e) { /* ignore */ } }); if (L.el) L.el.remove(); }
    // the game's own step in the browser's history goes with it
    if (L && fromBack !== true) { try { if (window.history.state && window.history.state.kp) { HS.skip = true; window.history.back(); } } catch (e) { /* ignore */ } }
    L = null;
    document.documentElement.classList.remove('kp-open');
    keepOpen(null);
    if (AU) { AU.music(null); AU.ambience(null); }
    bgSync();
  }
  function leaveGame() { if (VO) VO.stop(); bgTitle(''); if (G) { var g = G; G = null; g.close(); } }
  function topBar(left, title, right) {
    return '<div class="kp-top">' + left + '<div class="kp-where">' + title + '</div>' + right + '</div>';
  }
  function ib(a, ic, label, extra) {
    return '<button type="button" class="kp-ib' + (extra ? ' ' + extra : '') + '" data-a="' + a + '" aria-label="' + esc(label) + '" title="' + esc(label) + '">' + icon(ic, 18) + '</button>';
  }
  function message(text, sub) {
    var el = shell().el;
    L.screen = 'msg';
    el.className = 'kp kp-msg-screen';
    el.innerHTML = topBar(ib('lobby', 'back', 'Your stories'), '<b>The Keepers</b>', ib('close', 'close', 'Close')) +
      '<div class="kp-canvas"><div class="kp-center"><p class="kp-big">' + esc(text) + '</p>' + (sub ? '<p class="kp-muted">' + esc(sub) + '</p>' : '') + '</div></div>';
    el.querySelector('[data-a="lobby"]').onclick = openLobby;
    el.querySelector('[data-a="close"]').onclick = closeAll;
  }

  // ---------------------------------------------------------------- sheets (bottom sheet on phones, dialog on desktop)
  var SH = null;
  // when a finger really came down: a page that is busy gets to it later
  function touchedAt(e) { var late = performance.now() - e.timeStamp; return Date.now() - (late > 0 && late < 5000 ? late : 0); }
  function openSheet(o) {
    closeSheet();
    var root = L && L.el; if (!root) return null;
    var wrap = h('div', 'kp-sheet-wrap' + (o.cls ? ' ' + o.cls : ''));
    var sheet = wrap.appendChild(h('div', 'kp-sheet'));
    sheet.setAttribute('role', 'dialog');
    var head = sheet.appendChild(h('div', 'kp-sheet-head'));
    head.innerHTML = '<div class="kp-sheet-t">' + (o.kicker ? '<span class="kp-micro">' + esc(o.kicker) + '</span>' : '') + '<b>' + esc(o.title || '') + '</b></div>' + ib('x', 'close', 'Close', 'is-quiet');
    var body = sheet.appendChild(h('div', 'kp-sheet-body'));
    if (o.body) body.appendChild(o.body);
    var foot = null;
    if (o.foot) { foot = sheet.appendChild(h('div', 'kp-sheet-foot')); foot.appendChild(o.foot); }
    root.appendChild(wrap);
    requestAnimationFrame(function () { wrap.classList.add('is-in'); });
    var me = { wrap: wrap, body: body, foot: foot, o: o, close: function (how) { if (SH === me) closeSheet(how); } };
    head.querySelector('[data-a="x"]').onclick = function () { me.close('user'); };
    var t0 = Date.now();   // (the second half of a double tap on what opened it is no tap outside it)
    wrap.addEventListener('pointerdown', function (e) { if (e.target === wrap && !o.modal && touchedAt(e) - t0 > 350) me.close('user'); });
    SH = me;
    return me;
  }
  // how: 'user' when the person closed it (its close button, a tap outside it, Escape, Back)
  function closeSheet(how) {
    if (!SH) return false;
    var s = SH; SH = null;
    try { if (s.o.onClose) s.o.onClose(how); } catch (e) { /* ignore */ }
    s.wrap.classList.remove('is-in');
    setTimeout(function () { s.wrap.remove(); }, 180);
    return true;
  }
  // ---------------------------------------------------------------- puzzles, and what is around every one of them
  var PENCIL_IC = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1.2-4.6L16.4 4.2a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L8.6 18.8z"/><path d="M14.5 6.1l3.4 3.4"/></svg>';
  function worthOf(spec, given) { var P = window.__KeepersPurse; return P ? P.worthOf(spec, given) : 0; }
  // What every puzzle has around it, the story's own and the ones people ask you: what it is worth
  // in buttons, hints (the first is free, the next ones cost a coin), and scratch paper.
  // o: { id, base, host, notes, hints() → how many are shown, most, hint() → show one more }
  function pzLayer(o) {
    var bag = purse(), P = window.__KeepersPaper, paper = null, pill = null, sheet = null;
    var hb = o.notes.querySelector('[data-a="hint"]'), pb = o.notes.querySelector('[data-a="paper"]');
    function paint() {
      var won = bag ? bag.won(o.id) : null;
      if (pill) { pill.innerHTML = buttonIc(16) + '<b>' + (won != null ? '+' + won : bag ? bag.worth(o.id, o.base) : o.base) + '</b>'; pill.classList.toggle('is-won', won != null); pill.title = won != null ? many(won, 'button') + ' won' : 'Worth ' + many(bag ? bag.worth(o.id, o.base) : o.base, 'button'); }
      var n = o.hints(), out = o.most && n >= o.most;
      hb.hidden = won != null || !!out;
      hb.innerHTML = icon('hint', 14) + ' Hint' + (n && bag ? '<span class="kp-cost">' + (bag.coins() ? coinIc(14) + '1' : buttonIc(14) + '−5') + '</span>' : '');
      hb.title = n && bag ? (bag.coins() ? 'Costs one coin. You have ' + bag.coins() + '.' : 'No coins left. They are hidden in the pictures of the rooms.') : '';
      if (pb) pb.hidden = won != null || !P;
    }
    hb.onclick = function () {
      if (o.hints() && bag) { if (bag.pay()) sfx('coin'); else bag.dock(o.id, 5); }
      o.hint(); paint();
    };
    if (pb) pb.onclick = function () {
      if (!paper) {
        paper = P.mount(o.host, { onDraw: function (n) { o.host.classList.toggle('has-ink', n > 0); } });
        var bar = o.host.appendChild(h('div', 'kp-paper-bar', '<button type="button" data-p="undo">Undo</button><button type="button" data-p="wipe">Wipe</button><button type="button" data-p="done">Done</button>'));
        bar.addEventListener('click', function (ev) { var k = ev.target.closest('button'); if (!k) return; k = k.getAttribute('data-p'); if (k === 'done') set(false); else paper[k](); });
      }
      set(!paper.on());
    };
    function set(on) { paper.toggle(on); o.host.classList.toggle('is-paper', on); pb.classList.toggle('is-on', on); if (on) (o.host.querySelector('.kpm-pin') || o.host).scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    return {
      paint: paint,
      head: function (sh) { sheet = sh; if (!sh) return; pill = h('span', 'kp-worth'); sh.wrap.querySelector('.kp-sheet-head').insertBefore(pill, sh.wrap.querySelector('.kp-sheet-head > button')); paint(); },
      wrong: function () { if (!bag) return; bag.miss(o.id); paint(); if (pill) { pill.classList.remove('is-less'); void pill.offsetWidth; pill.classList.add('is-less'); } },
      // solved: the buttons go to the jar, and one button leads back to the story
      solved: function (html, quiet) {
        if (paper) { paper.wipe(); set(false); }
        if (bag && !quiet) bag.earn(o.id, o.base);
        paint();
        if (quiet || !sheet) return;
        if (pill) pill.classList.add('is-in');
        var won = bag ? bag.won(o.id) : 0, d = h('div', 'kp-pz-won', (html || '') + '<div class="kp-row-btns">' + (won ? '<span class="kp-won">' + buttonIc(22) + '<b>+' + won + '</b></span>' : '') + '<button type="button" class="kp-btn is-primary">Go on</button></div>');
        o.notes.parentNode.insertBefore(d, o.notes);
        o.notes.hidden = true;
        var b = d.querySelector('.kp-btn');
        b.onclick = function () { closeSheet('user'); };
        setTimeout(function () { d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); try { b.focus({ preventScroll: true }); } catch (x) { /* ignore */ } }, 60);
      },
      destroy: function () { if (paper) paper.destroy(); }
    };
  }
  // A puzzle that belongs to no story's log: a brain teaser, a case at the Night Desk.
  // o: { id (in the purse), base, spec, title, kicker, intro (html), hints: ['…'], end() → html for when it is solved,
  //      then(host, next): something more to do between the last move and the end, won(), cls, sfx, onClose }
  function puzzleSheet(o) {
    var Mini = window.__KeepersMini, bag = purse(); if (!Mini) return null;
    var body = h('div', 'kp-pz kp-rid', o.intro || ''), hostEl = body.appendChild(h('div', 'kp-pz-host')), list = o.hints || [], given = bag ? bag.hints(o.id) : 0, done = !!bag && bag.won(o.id) != null;
    var notes = body.appendChild(h('div', 'kp-pz-notes', '<div class="kp-row-btns"><button type="button" class="kp-btn is-sm" data-a="hint"></button><button type="button" class="kp-btn is-sm" data-a="paper">' + PENCIL_IC + ' Scratch paper</button></div><div class="kp-pz-hints"></div>'));
    var hintsEl = notes.querySelector('.kp-pz-hints');
    var drawHints = function () { hintsEl.innerHTML = list.slice(0, given).map(function (t, i) { return '<div class="kp-hint"><span class="kp-micro">Hint ' + (i + 1) + ' of ' + list.length + '</span><div>' + rich(t) + '</div></div>'; }).join(''); };
    var layer = pzLayer({ id: o.id, base: o.base, host: hostEl, notes: notes, most: list.length, hints: function () { return given; }, hint: function () { if (given < list.length) { given = bag ? bag.hint(o.id) : given + 1; sfx('hint'); drawHints(); } } });
    var finish = function () { sfx(o.sfx || 'solve'); layer.solved(o.end()); if (o.won) o.won(); };
    var api = {
      solved: function () { if (o.then) { notes.hidden = true; var box = h('div', 'kp-pz-then'); body.insertBefore(box, notes); o.then(box, function () { box.remove(); finish(); }, layer); } else finish(); },
      wrong: function () { layer.wrong(); },
      sfx: function (n) { sfx(n); }, haptic: function (ms) { vibrate(ms); },
      note: function (n, d, v) { var a = audio(); if (a && unlocked) a.note(n, d, v); },
      soundOn: function () { var a = audio(); return !!(a && unlocked && a.available && prefs().sfx > 0); }
    };
    var spec = {}; for (var k in o.spec) if (k !== 'title') spec[k] = o.spec[k];
    var ctl; try { ctl = Mini.open(hostEl, spec, api); } catch (x) { console.error('[keepers]', x); return null; }
    drawHints();
    sfx('reveal');
    var sh = openSheet({ title: o.title, kicker: o.kicker, body: body, cls: 'is-puzzle' + (o.cls ? ' ' + o.cls : ''), onClose: function (how) { try { ctl.destroy(); } catch (x) { /* ignore */ } layer.destroy(); if (o.onClose) o.onClose(how); } });
    layer.head(sh);
    if (done) { ctl.markSolved(); hostEl.insertAdjacentHTML('afterend', '<div class="kp-pz-won">' + o.end() + '</div>'); notes.hidden = true; }
    return { sheet: sh, ctl: ctl, layer: layer };
  }

  function confirmSheet(title, text, okLabel, danger, noLabel) {
    return new Promise(function (res) {
      var body = h('div', 'kp-confirm', '<p>' + esc(text) + '</p>');
      var foot = h('div', 'kp-row-btns');
      var no = foot.appendChild(h('button', 'kp-btn', esc(noLabel || 'Keep it')));
      var yes = foot.appendChild(h('button', 'kp-btn ' + (danger ? 'is-danger' : 'is-primary'), esc(okLabel)));
      var done = false;
      var s = openSheet({ title: title, body: body, foot: foot, onClose: function () { if (!done) res(false); } });
      no.onclick = function () { s.close(); };
      yes.onclick = function () { done = true; s.close(); res(true); };
    });
  }

  // ---------------------------------------------------------------- stories kept on this device
  // To be played with no connection a story needs its pictures (keepers-img.js), its recorded voices
  // (keepers-voice.js) and its scripts. Its own sheet has a button for it (offButton), openDownloads lists
  // every story, and a story's cover tells that it is here (offMarks). A download goes on when the sheet it
  // was started from is closed, and when the mysteries are.
  var offNow = {}, offQueue = null, offViews = [];   // under way, by story; what 'Download all' has still to do; what shows them now
  var sharedScripts = ['keepers.js'].concat(FILES.map(function (f) { return f[0]; }));
  function storyScripts(id) {
    var info = storyInfo(id);
    return [info.file, info.artFile, worldFile(id)].filter(Boolean);
  }
  function offCache() {
    if (!navigator.serviceWorker || !navigator.serviceWorker.controller || !window.caches) return Promise.resolve(null);
    return window.caches.keys().then(function (names) {
      // Only the active worker's app cache serves scripts. Don't mix versions during an update.
      var app = names.filter(function (n) { return /^cade-v\d+$/.test(n); });
      return app.length === 1 ? window.caches.open(app[0]) : null;
    }).catch(function () { return null; });
  }
  // A normal fetch can finish before the worker's cache write. Like the app's cache
  // manager, save missing files directly and wait for put. Status checks only read (no run).
  function offCode(cache, files, run) {
    if (!cache) return Promise.resolve({ unavailable: true });   // (between two versions of the app, say)
    return Promise.all(files.map(function (file) {
      var url = BASE + file;
      return cache.match(url).then(function (hit) {
        if (hit && hit.ok) return true;
        return !!run && window.__KeepersLoad.file(run.job, cache, url).then(function () { return true; });
      }).catch(function (e) { return e && e.name === 'QuotaExceededError' ? 0 : false; });
    })).then(function (saved) { return { failed: !saved.every(Boolean), full: saved.indexOf(0) >= 0 }; });
  }
  // (a voice of its own, that never speaks: the one that reads the story goes when the mysteries are closed)
  var offVoice = null;
  function offVo() {
    if (!offVoice && window.__KeepersVoice) offVoice = window.__KeepersVoice.create({ recUrl: BASE + 'vo/' });
    return offVoice && offVoice.offline;
  }
  function offCan() { return !!(window.caches && navigator.serviceWorker && ((Img() && Img().offline) || offVo())); }
  function offParts(id) {   // where a story's things are kept: its pictures; its voices, when it has them
    var I = Img(), V = offVo(), ps = [];
    if (I && I.offline) ps.push(I.offline);
    if (V && V.stories().indexOf(id) >= 0) ps.push(V);
    return ps;
  }
  function offIds() { return LIBRARY.map(function (x) { return x.id; }).filter(function (id) { return offParts(id).length; }); }
  // megabytes, known at once; null while the list of pictures is still on its way
  function offSize(id) { return offParts(id).reduce(function (n, p) { var m = p.mb(id); return n == null || m == null ? null : n + m; }, 0); }
  // The stories that were here when they were last looked at: shown so until the next look is done.
  var HERE_KEY = 'cade-keepers-here', offHere = null;
  function offWas(id) {
    if (!offHere) offHere = String(Cade.store.get(HERE_KEY) || '').split(' ').filter(Boolean);
    return offHere.indexOf(id) >= 0;
  }
  function offNote(id, here) {
    if (offWas(id) === here) return;
    offHere = offHere.filter(function (x) { return x !== id; }).concat(here ? id : []);
    Cade.store.set(HERE_KEY, offHere.join(' '));
  }
  // A phone's storage can take its time over an answer, or never give one.
  function offSoon(p, ms) { return Promise.race([p, new Promise(function (ok, no) { setTimeout(no, ms || 20000, new Error('no answer')); })]); }
  // → Promise<{ story, have, total, mb, left, media, lost, ready }>. Pictures and recorded voices are counted
  // (media: all of them are here), not the scripts (lost: they alone aren't); left: the megabytes still to come.
  // The network is not asked: a story whose list of voices is not kept here isn't here whole.
  function offStatus(id, cache, shared) {
    var ps = offParts(id), no = function () { return { unavailable: true }; };
    return Promise.all(ps.map(function (p) { return offSoon(p.status(id, true)).catch(no); }).concat(shared, offSoon(offCode(cache, storyScripts(id))).catch(no))).then(function (rs) {
      var x = { story: id, have: 0, total: 0, mb: 0, left: 0 }, sure = true, code = true, told = true;
      rs.forEach(function (r, i) {
        if (r.unavailable) told = false;
        if (i >= ps.length) { if (r.failed) code = false; return; }
        var mb = ps[i].mb(id) || 0, known = r.total && !r.offline && !r.unavailable;
        x.have += r.have || 0; x.total += r.total || 0; x.mb += mb;
        x.left += known ? mb * (1 - r.have / r.total) : mb;
        if (r.offline || r.unavailable) sure = false;
      });
      x.media = sure && x.total > 0 && x.have >= x.total; x.lost = told && x.media && !code;
      x.ready = told ? x.media && code : offWas(id);
      if (told) offNote(id, x.ready);
      return x;
    });
  }
  // each story by itself: each(row) is told as soon as it is known
  function offRows(ids, each) {
    return offSoon(imgs()).catch(function () { /* no list of pictures */ }).then(function () { return offSoon(offCache()).catch(function () { return null; }); }).then(function (cache) {
      var shared = offSoon(offCode(cache, sharedScripts)).catch(function () { return { failed: true }; });
      return Promise.all(ids.map(function (id) { return offStatus(id, cache, shared).then(function (x) { if (each) each(x); return x; }); }));
    });
  }
  // A view: { el, ids, rows (by story, as last looked at), draw(id, or nothing for all), tick(id) }. It is drawn
  // at once, before anything has been looked at, and dropped when its element has gone.
  function offSeen() { offViews = offViews.filter(function (v) { return v.el.isConnected; }); return offViews; }
  function offDraw() { offSeen().forEach(function (v) { v.draw(); }); }
  function offView(v) { v.rows = {}; offViews.push(v); v.draw(); imgs().then(offDraw); offLook(); }
  // Look at what is stored now, for id and for everything on screen. → Promise<{ id: row }>
  var offTurn = 0;
  function offLook(id) {
    var ids = id ? [id] : [], by = {}, turn = ++offTurn;
    offSeen().forEach(function (v) { v.ids.forEach(function (x) { if (ids.indexOf(x) < 0) ids.push(x); }); });
    return offRows(ids, function (x) {
      by[x.story] = x; x.turn = turn; offMark(x);
      offSeen().forEach(function (v) {
        var was = v.rows[x.story];
        if (v.ids.indexOf(x.story) < 0 || (was && was.turn > turn)) return;   // (a later look was quicker)
        v.rows[x.story] = x; v.draw(x.story);
      });
    }).then(function () { return by; });
  }
  // A phone that goes dark puts a download to sleep: it is kept awake for as long as one is under way.
  var offLock = null;
  function offAwake() {
    var on = Object.keys(offNow).length > 0, lock = offLock;
    if (on && !lock && navigator.wakeLock && document.visibilityState === 'visible') {
      lock = offLock = {};
      lock.p = navigator.wakeLock.request('screen').then(function (w) {
        w.addEventListener('release', function () { if (offLock === lock) offLock = null; });   // (it goes with the page out of sight)
        return w;
      }).catch(function () { if (offLock === lock) offLock = null; return null; });
    } else if (!on && lock) { offLock = null; lock.p.then(function (w) { if (w) w.release(); }); }
  }
  document.addEventListener('visibilitychange', offAwake);
  // While anything is under way, how fast it goes is looked at twice a second (over the last few seconds), and shown.
  var offClock = 0;
  function offTick() {
    var ids = Object.keys(offNow), now = Date.now();
    if (!ids.length) { clearInterval(offClock); offClock = 0; return; }
    ids.forEach(function (id) {
      var run = offNow[id], m = run.marks;
      m.push([now, run.bytes]);
      while (m.length > 2 && now - m[1][0] >= 3000) m.shift();
      run.rate = now > m[0][0] ? (run.bytes - m[0][1]) / (now - m[0][0]) * 1000 : 0;
      offSeen().forEach(function (v) { if (v.ids.indexOf(id) >= 0) v.tick(id); });
    });
  }
  // The stories somebody asked for and that aren't here yet: a phone may put the whole app away meanwhile, so
  // what was under way then goes on when the mysteries are opened again.
  var WANT_KEY = 'cade-keepers-want', offResumed = false;
  function offWant(ids, on) {
    var was = String(Cade.store.get(WANT_KEY) || '').split(' ').filter(Boolean), now = was.filter(function (x) { return ids.indexOf(x) < 0; }).concat(on ? ids : []);
    if (now.join(' ') !== was.join(' ')) { if (now.length) Cade.store.set(WANT_KEY, now.join(' ')); else Cade.store.remove(WANT_KEY); }
  }
  function offResume() {
    if (offResumed) return;
    offResumed = true;
    var all = offIds(), ids = String(Cade.store.get(WANT_KEY) || '').split(' ').filter(function (x) { return all.indexOf(x) >= 0 && !offNow[x]; });
    if (ids.length && !offQueue) offAll(ids);
  }
  // → Promise<'ready' | 'failed' | 'full' | 'stopped'>
  function offGet(id) {
    if (offNow[id]) return offNow[id].done;
    var L = window.__KeepersLoad, ps = offParts(id), prog = ps.map(function () { return [0, 0]; }), came = function (n) { if (n) { run.bytes += n; run.last = Date.now(); } };
    var run = offNow[id] = { stopped: false, job: L.job(came), mb: offSize(id) || 0, got: 0, media: false, have: 0, files: 0, bytes: 0, rate: 0, marks: [[Date.now(), 0]], last: Date.now() };
    var halt = new Promise(function (ok) { run.halt = function () { setTimeout(ok, 1500, [[{ stopped: true }], {}]); }; });
    if (!offClock) offClock = setInterval(offTick, 500);
    offWant([id], true);
    try { navigator.storage.persist().catch(function () { /* as it was */ }); } catch (e) { /* no such thing here */ }   // (so that the device doesn't clear it away by itself)
    var tick = function () {
      run.mb = run.got = run.have = run.files = 0;
      prog.forEach(function (q, i) { var mb = ps[i].mb(id) || 0; run.mb += mb; run.got += q[1] ? mb * q[0] / q[1] : 0; run.have += q[0]; run.files += q[1]; });
      run.media = prog.every(function (q) { return q[1] && q[0] >= q[1]; });
    };
    // The list of pictures first, if it couldn't be had before: waited for until the server answers.
    var listed = function (n) {
      return imgs().then(function () {
        if (run.stopped || !n || !Img() || !Img().offline || Img().offline.mb(id) != null) return;
        return L.back(run.job).then(function () { return listed(n - 1); });
      });
    };
    // What a connection lost on the way is asked for again (keepers-load.js), for as long as it takes.
    var pass = function () {
      return listed(3).then(function () {
        return run.stopped ? [{ stopped: true }] : Promise.all(ps.map(function (p, i) {
          return p.get(id, function (have, total, n) { came(n); prog[i] = [have, total]; tick(); }).catch(function () { return { failed: true }; });
        }));
      });
    };
    var code = offCache().then(function (cache) { return offCode(cache, sharedScripts.concat(storyScripts(id)), run); }).catch(function () { return { failed: true }; });
    offDraw(); offAwake();
    // Every part is waited for, even when one is refused: late progress mustn't bring a failed download back to life.
    // (Not for long once it is stopped: a server that never answers would hold it.)
    return (run.done = Promise.race([Promise.all([pass(), code]), halt]).then(function (r) {
      var rs = r[0].concat(r[1]);
      // What is stored is looked at again: the app's cache may have changed during a long download.
      return offSoon(offLook(id), run.stopped ? 1500 : 0).catch(function () { return {}; }).then(function (by) {
        delete offNow[id];
        offWant([id], false);
        offDraw(); offAwake();
        if (run.stopped || rs.some(function (x) { return x && x.stopped; })) return 'stopped';
        if (by[id] && by[id].ready && !rs.some(function (x) { return !x || x.failed || x.have < x.total; })) return 'ready';
        return rs.some(function (x) { return x && x.full; }) ? 'full' : 'failed';
      });
    }));
  }
  function offStop(id) {
    var run = offNow[id]; if (!run) return;
    run.stopped = true; run.halt(); run.job.stop();
    offParts(id).forEach(function (p) { p.stop(id); });
  }
  function offRemove(id) {
    var look = function () { return offLook(id).then(offDraw); };
    return Promise.all(offParts(id).map(function (p) { return p.remove(id); })).then(look, look);
  }
  function offSay(id, how) {
    var name = (storyInfo(id) || {}).title;
    if (how === 'ready') { if (!offSeen().some(function (v) { return v.ids.indexOf(id) >= 0 && v.el.getClientRects().length; })) toast(name + ' is ready to play offline.', 'success'); }   // (else it can be seen)
    else if (how === 'full') toast('There is no room left on this device for ' + name + '.', 'error');
    else if (how === 'failed') toast(navigator.onLine === false ? 'No connection. Try again to finish the download.' : 'Part of ' + name + ' could not be saved. Try again to finish the download.', 'error');
  }
  // every story, one after the other
  function offAll(ids) {
    offQueue = ids.slice(); offWant(ids, true); offDraw();
    (function next() {
      var id = offQueue && offQueue.shift();
      if (!id) {
        var done = !!offQueue; offQueue = null; offDraw();
        if (done) offRows(ids).then(function (rows) {
          if (rows.every(function (x) { return x.ready; })) toast(offIds().every(offWas) ? 'Every story is ready to play offline.' : ids.length === 1 ? storyInfo(ids[0]).title + ' is ready to play offline.' : ids.length + ' stories are ready to play offline.', 'success');
        });
        return;
      }
      offGet(id).then(function (how) {
        if (how === 'ready' || how === 'stopped') { next(); return; }
        offWant(offQueue || [], false); offQueue = null; offDraw(); offSay(id, how);
      });
    })();
  }
  function offMb(n) { return Math.max(0.1, Math.round(n * 10) / 10).toFixed(1); }
  function offRate(n) { return n >= 1e6 ? (n / 1e6).toFixed(1) + ' MB/s' : Math.round(n / 1e3) + ' KB/s'; }
  // How a story stands: is ('run', 'queue', 'here', 'get', or 'look' while that isn't known yet), the share of it
  // that is here, whether some of it is, and the same in words (note; for one under way: the files and how fast
  // it goes, or what it waits for; size: its megabytes). x: its row, as last looked at.
  function offHow(id, x) {
    var run = offNow[id], size = offSize(id), here = x ? x.ready : offWas(id), some = !!x && !here && (x.media || x.left < x.mb - .05);
    var wait = !run || run.media || Date.now() - run.last < 4000 ? '' : navigator.onLine === false ? 'Waiting for a connection' : 'Waiting for the server';
    var rate = run && !run.media && !wait && run.rate ? offRate(run.rate) : '', files = run && run.files ? run.have.toLocaleString('en-US') + ' of ' + run.files.toLocaleString('en-US') + ' files' : '';
    return {
      wait: wait, rate: rate, size: run && run.files && run.mb ? offMb(run.got) + ' of ' + offMb(run.mb) + ' MB' : '',
      is: run ? 'run' : offQueue && offQueue.indexOf(id) >= 0 ? 'queue' : here ? 'here' : x ? 'get' : 'look', some: some,
      pc: run && run.mb ? Math.min(99, Math.floor(100 * run.got / run.mb)) : 0, left: x ? x.left : size,
      note: run ? (run.media ? 'Checking files…' : wait || (files ? files + (rate ? ' · ' + rate : '') : 'Starting…'))
        : x && x.lost ? 'Story files missing' : some && !x.media ? offMb(x.left) + ' MB left' : size ? offMb(size) + ' MB' : ''
    };
  }

  // The list of all stories.
  function openDownloads() {
    var ids = offIds(), foot = h('div', 'kp-off-foot', '<button type="button" class="kp-btn is-big"></button>'), all = foot.firstChild;
    var title = function (id) { return esc((storyInfo(id) || { title: id }).title); };
    var body = h('div', 'kp-off', ids.map(function (id) {
      return '<div class="kp-off-row" data-s="' + esc(id) + '"><div class="kp-off-t"><span>' + title(id) + '</span><span class="kp-off-n"></span><span class="kp-off-n is-size" hidden></span><div class="kp-vo-bar" hidden><i></i></div></div><button type="button" class="kp-btn is-sm" data-v="' + esc(id) + '"></button></div>';
    }).join(''));
    var todo = function () { return ids.filter(function (id) { var is = offHow(id, view.rows[id]).is; return is === 'get' || is === 'look'; }); };
    // The rows and their buttons stay, only what they say changes: a button that is put in anew slips away under a finger.
    var show = function (id) {
      var row = body.querySelector('[data-s="' + id + '"]'), d = offHow(id, view.rows[id]), b = row.lastChild, bar = row.querySelector('.kp-vo-bar');
      var act = { run: ['off-stop', 'Stop'], here: ['off-del', 'Remove'] }[d.is] || ['off-get', d.some ? 'Finish' : 'Download'];
      row.className = 'kp-off-row is-' + d.is;
      row.querySelector('.kp-off-n').innerHTML = d.is === 'here' ? icon('check', 13) + ' On this device' + (d.note ? ' · ' + d.note : '') : d.is === 'queue' ? 'Waiting' : d.note;
      var size = row.querySelector('.is-size');
      bar.hidden = d.is !== 'run'; bar.firstChild.style.width = d.pc + '%';
      size.hidden = !d.size; size.textContent = d.size;
      if (b.getAttribute('data-a') + b.textContent.trim() === act.join('')) return;
      b.setAttribute('data-a', act[0]); b.className = 'kp-btn is-sm' + (act[0] === 'off-get' ? '' : ' is-ghost');
      b.innerHTML = (act[0] === 'off-get' ? icon('down', 14) + ' ' : '') + act[1]; b.setAttribute('aria-label', act[1] + ' ' + (storyInfo(id) || { title: id }).title);
    };
    var view = {
      el: body, ids: ids, tick: show,
      draw: function (one) {
        (one ? [one] : ids).forEach(show);
        var rest = todo(), left = rest.reduce(function (n, id) { var m = offHow(id, view.rows[id]).left; return n == null || m == null ? null : n + m; }, 0), go = !offQueue;
        foot.parentNode.hidden = go && rest.length < 2;
        all.setAttribute('data-a', go ? 'off-all' : 'off-halt');
        all.innerHTML = go ? icon('down', 16) + ' Download all' + (left ? ' · ' + Math.round(left) + ' MB' : '') : 'Stop';
      }
    };
    openSheet({ title: 'Stories on this device', body: body, foot: foot });
    foot.parentNode.parentNode.addEventListener('click', function (e) {
      var b = e.target.closest('button'), a = b && b.getAttribute('data-a'), id = b && b.getAttribute('data-v');
      if (a === 'off-get') offGet(id).then(function (how) { offSay(id, how); });
      else if (a === 'off-stop') offStop(id);
      else if (a === 'off-del') offRemove(id);
      else if (a === 'off-all') offAll(todo());
      else if (a === 'off-halt') { offWant(offQueue || [], false); offQueue = null; Object.keys(offNow).forEach(offStop); offDraw(); }
    });
    offView(view);
  }

  // The button on a story's own sheet: download it; how far it is (a tap stops it); it is here (a tap asks whether to remove it).
  function offButton(b, id, again) {
    if (!offCan() || !offParts(id).length) { b.remove(); return; }
    b.className = 'kp-btn kp-dl'; b.innerHTML = '<i></i><span></span>';
    var fill = b.firstChild, text = b.lastChild, is = '';
    var view = {
      el: b, ids: [id],
      draw: function () {
        var d = offHow(id, view.rows[id]), size = d.is === 'get' || d.is === 'look' ? d.left : null;
        is = d.is;
        b.className = 'kp-btn kp-dl is-' + is;
        fill.style.width = is === 'run' ? d.pc + '%' : '0';
        text.innerHTML = is === 'run' ? (d.wait || 'Downloading') + ' · ' + d.pc + '%' + (d.rate ? ' · ' + d.rate : '') + icon('close', 14) : is === 'here' ? icon('check', 15) + ' On this device' : is === 'queue' ? 'Waiting to download'
          : icon('down', 15) + (d.some ? ' Finish the download' : ' Download for offline') + (size > .05 ? ' · ' + offMb(size) + ' MB' : '');
        b.title = is === 'run' ? 'Stop' : ''; b.setAttribute('aria-label', is === 'run' ? 'Downloading, ' + d.pc + '%. Stop' : text.textContent.trim());
      }
    };
    view.tick = view.draw;
    b.onclick = function (e) {
      e.stopPropagation();
      if (is === 'run') offStop(id);
      else if (is === 'here') confirmSheet('Remove this story from the device?', 'Its pictures and voices take ' + offMb(offSize(id) || 0) + ' MB. Your games stay, and you can download it again.', 'Remove', true).then(function (y) { (y ? offRemove(id) : Promise.resolve()).then(again); });
      else offGet(id).then(function (how) { offSay(id, how); });
    };
    offView(view);
  }

  // The covers of the stories that are whole on this device get a mark.
  function offMark(x) {
    if (L && L.el) L.el.querySelectorAll('[data-ondev="' + x.story + '"]').forEach(function (n) { n.hidden = !x.ready; });
  }
  function offMarks() {
    if (!offCan() || !Img() || !Img().offline) return;
    imgs().then(function () {
      offResume();
      return Promise.all(LIBRARY.map(function (x) { return Img().offline.status(x.id); }));
    }).then(function (rows) {
      // (the rest is only looked at where every picture is here)
      var ids = [];
      rows.forEach(function (x) {
        if (x.total && x.have >= x.total) ids.push(x.story);
        else if (x.total && !x.unavailable) { offNote(x.story, false); offMark({ story: x.story, ready: false }); }
      });
      return ids.length ? offRows(ids, offMark) : [];
    }).catch(function () { /* the marks stay as they are */ });
  }

  // ---------------------------------------------------------------- settings
  function openSettings() {
    var p = prefs(), vo = voice(), NV = window.__KeepersVoice ? window.__KeepersVoice.NARRATORS : [], how = window.__KeepersKeys ? window.__KeepersKeys.feel() : '';
    if (how === 'tick' && p.feel !== 'off') p.feel = 'on';
    var body = h('div', 'kp-settings');
    var seg = function (key, opts) {
      return '<div class="kp-seg" data-k="' + key + '">' + opts.map(function (o) { return '<button type="button" data-v="' + o[0] + '"' + (p[key] === o[0] ? ' class="is-on"' : '') + '>' + esc(o[1]) + '</button>'; }).join('') + '</div>';
    };
    body.innerHTML =
      (offCan() ? '<div class="kp-field"><button type="button" class="kp-btn kp-off-open" data-a="downloads">' + icon('down', 15) + ' Download stories for offline</button></div>' : '') +
      '<label class="kp-field"><span class="kp-micro">Music</span><input type="range" min="0" max="1" step="0.05" data-k="music" value="' + p.music + '"></label>' +
      '<label class="kp-field"><span class="kp-micro">Sound effects</span><input type="range" min="0" max="1" step="0.05" data-k="sfx" value="' + p.sfx + '"></label>' +
      '<div class="kp-field"><span class="kp-micro">Keep playing with the screen locked</span>' + seg('bg', [['off', 'Off'], ['on', 'On']]) + '</div>' +
      (vo ? '<div class="kp-field"><span class="kp-micro">Narrator</span>' + seg('narr', [['off', 'Off'], ['big', 'Big scenes'], ['on', 'Everything']]) + '</div>' +
        '<div class="kp-field"><span class="kp-micro">Character voices</span>' + seg('chars', [['off', 'Off'], ['on', 'On']]) + '</div>' +
        '<div class="kp-field"><span class="kp-micro">Your own lines, read on request</span>' + seg('own', [['off', 'Off'], ['on', 'On']]) + '</div>' +
        '<div class="kp-field"><span class="kp-micro">Narrator’s voice</span>' + seg('narrator', NV.map(function (n) { return [n.id, n.label]; })) + '</div>' +
        (vo.hd().supported ? '<div class="kp-field"><span class="kp-micro">Voices</span>' + seg('voice', [['hd', 'HD'], ['device', 'This device’s']]) + '<div class="kp-vo-hd" hidden></div></div>' : '') : '') +
      '<div class="kp-field"><span class="kp-micro">Text speed</span>' + seg('speed', [['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast'], ['instant', 'Instant']]) + '</div>' +
      '<div class="kp-field"><span class="kp-micro">Text size</span>' + seg('size', [['s', 'S'], ['m', 'M'], ['l', 'L'], ['xl', 'XL']]) + '</div>' +
      '<div class="kp-field"><span class="kp-micro">Typing on a phone</span>' + seg('keys', [['phone', 'Phone’s keyboard'], ['own', 'Built-in keys']]) +
      '</div>' +
      (how === 'buzz' ? '<div class="kp-field"><span class="kp-micro">Haptics</span>' + seg('feel', [['off', 'Off'], ['light', 'Light'], ['on', 'Medium'], ['strong', 'Strong']]) + '</div>' :
        how ? '<div class="kp-field"><span class="kp-micro">Key haptics</span>' + seg('feel', [['on', 'On'], ['off', 'Off']]) + '</div>' : '') +
      (fsCan() ? '<div class="kp-field"><span class="kp-micro">Full screen on a phone</span>' + seg('full', [['on', 'On'], ['off', 'Off']]) + '</div>' : '') +
      '<div class="kp-field"><span class="kp-micro">The room, in a picture</span><div class="kp-seg" data-k="stage">' + [['normal', 'Show'], ['off', 'Hide']].map(function (o) { return '<button type="button" data-v="' + o[0] + '"' + ((p.stage === 'off') === (o[0] === 'off') ? ' class="is-on"' : '') + '>' + o[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="kp-field"><span class="kp-micro">Compass, without the picture</span>' + seg('compass', [['on', 'Show'], ['off', 'Hide']]) +
      '</div>' +
      '<div class="kp-field"><span class="kp-micro">Faces of the characters</span>' + seg('faces', [['photo', 'Photo'], ['drawn', 'Graphic']]) + '</div>' +
      '<div class="kp-field"><span class="kp-micro">String colors on the case board</span><div class="kp-colors">' +
      '<label><input type="color" data-k="cA" value="' + p.cA + '"> Player one</label>' +
      '<label><input type="color" data-k="cB" value="' + p.cB + '"> Player two</label>' +
      '<button type="button" class="kp-btn is-ghost" data-a="reset-colors">Reset</button></div></div>' +
      (G ? '<label class="kp-field"><span class="kp-micro">Your name in this story</span><div class="kp-inline"><input class="kp-text-in" maxlength="24" data-a="name" value="' + esc(G.myName()) + '"><button type="button" class="kp-btn" data-a="save-name">Save</button></div></label>' : '') +
      '';
    body.addEventListener('input', function (e) {
      var k = e.target.getAttribute('data-k');
      if (k === 'music' || k === 'sfx') { setPref(k, +e.target.value); if (k === 'sfx') sfx('click'); }
      if (k === 'cA' || k === 'cB') setPref(k, e.target.value);
    });
    body.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var sg = b.closest('.kp-seg');
      if (sg) {
        setPref(sg.getAttribute('data-k'), b.getAttribute('data-v'));
        if (sg.getAttribute('data-k') === 'feel') vibrate(10);   // this is how much
        if (sg.getAttribute('data-k') === 'narrator' && VO && prefs().narr === 'on') VO.preview('The rain had only just begun, and the lamp in the window was still lit.');
        voPaint();
        if (sg.getAttribute('data-k') === 'full') { if (b.getAttribute('data-v') === 'off') { FS.mine = true; fsExit(); } else { FS.declined = false; fsAuto(); } }
        sg.querySelectorAll('button').forEach(function (x) { x.classList.toggle('is-on', x === b); });
        return;
      }
      var a = b.getAttribute('data-a');
      if (a === 'vo-get' && VO) VO.download();
      if (a === 'downloads') { openDownloads(); return; }
      if (a === 'reset-colors') {
        setPref('cA', DEF.cA); setPref('cB', DEF.cB);
        body.querySelector('[data-k="cA"]').value = DEF.cA; body.querySelector('[data-k="cB"]').value = DEF.cB;
      }
      if (a === 'save-name' && G) { var v = body.querySelector('[data-a="name"]').value; G.rename(v); setPref('name', v.trim().slice(0, 24)); closeSheet(); }
    });
    openSheet({ title: 'Settings', body: body });
    voPaint();
  }

  // ---------------------------------------------------------------- lobby
  function openLobby() {
    shell();
    leaveGame();
    closeSheet();
    L.screen = 'lobby';
    keepOpen(null);
    L.el.className = 'kp kp-lobby-screen';
    L.el.innerHTML = '<div class="kp-loading">Opening the stories…</div>';
    libs().then(function () { if (L && L.screen === 'lobby') { renderLobby(); music('title', null); } }, function () {
      message('The story couldn’t load.', 'It needs one visit while online before it can be played offline.');
    });
  }
  var VFLAG = {
    older: ['Older version', 'Played on an older version: some of it may have changed since.'],
    newer: ['Newer version', 'Played on a newer version than this one. Reload the page to update.']
  };
  // The rooms outside the stories: the lobby and a story's own sheet (keepers-lobby.js), the Night Desk
  // (keepers-night.js) and the cabinet (keepers-cabinet.js). This is what they are handed.
  var KIT = {
    L: function () { return L; }, h: h, esc: esc, icon: icon, ib: ib, topBar: topBar, buttonIc: buttonIc, coinIc: coinIc, many: many, ago: ago, toast: toast, vibrate: vibrate,
    sfx: function (n, o) { sfx(n, o); }, music: function (n, a) { music(n, a); }, purse: function () { return purse(); }, prefs: prefs, setPref: setPref,
    STORIES: STORIES, PRACTICE: PRACTICE, storyInfo: storyInfo, forTwo: forTwo, crowd: crowd, hosts: hosts, playersKind: playersKind, PLAYERS: PLAYERS, PLAYERS_LONG: PLAYERS_LONG, LEVELS: LEVELS,
    storyArt: storyArt, storyMark: storyMark, imgs: imgs, Img: Img, Art: Art, loadArt: loadArt, brand: function (size) { var A = Art(); return A ? A.item('magnifier', { size: size }) : ''; },
    games: games, localGames: localGames, findGame: findGame, startLocal: startLocal, newLocal: newLocal, dropLocal: dropLocal, dropGame: dropGame, openGame: openGame, openLink: openLink, shareLink: shareLink, linkOf: linkOf, createGame: createGame, copyText: copyText,
    canHost: canHost, N: N, rootFor: rootFor, openSheet: openSheet, closeSheet: closeSheet, confirmSheet: confirmSheet, puzzleSheet: puzzleSheet, closeAll: closeAll, openSettings: openSettings, openDownloads: openDownloads, offWas: offWas, offButton: offButton, offMarks: offMarks, offCan: offCan, checkVersions: checkVersions, VFLAG: VFLAG,
    jar: function (act) { return window.__KeepersLobby.jar(KIT, act); }, openLobby: openLobby, openNight: openNight, openCabinet: openCabinet, openStory: function (id) { window.__KeepersLobby.sheet(KIT, id); },
    refreshLobby: function () { if (!L || L.screen !== 'lobby') return; var up = SH && SH.wrap; window.__KeepersLobby.render(KIT); if (up) L.el.appendChild(up); }   // (an open sheet stays: the page under it is made anew)
  };
  function renderLobby() { KIT.night = window.__KeepersNight; window.__KeepersCabinet.keepAll(KIT); window.__KeepersLobby.render(KIT); }
  function openNight(date) {
    var go = function () { if (L) { closeSheet(); window.__KeepersNight.screen(KIT, date); } };
    if (window.__KeepersNightBank) { go(); return; }
    addScript(BASE + 'keepers-night-bank.js').then(go, function () { toast('Tonight’s cases couldn’t load.', 'error'); });
  }
  function openCabinet() { closeSheet(); window.__KeepersCabinet.screen(KIT); }
  // A game kept on this device that was played on another version of the app is played again
  // here, out of sight, up to where its note was made: if it comes out differently, or it is from
  // before games noted their version, its row is flagged. One that comes out the same is noted as
  // played on this version.
  function checkVersions(el, locals) {
    appVersion().then(function (cur) {
      if (!cur) return;
      var q = locals.filter(function (g) { return !(g.fp && g.v === cur); });
      (function next() {
        var g = q.shift();
        if (!g || !el.isConnected || L.screen !== 'lobby') return;
        var row = el.querySelector('[data-local="' + g.key + '"]');
        if (!g.fp || !g.v) { flagRow(row, g, cur, 'older'); setTimeout(next, 0); return; }
        loadStoryCode(g.s).then(function (story) {
          var E = window.__KeepersEngine, n = +String(g.fp).split('.')[1] || 0;
          var game = new E.Game(story, { mode: 'free' });
          game.add(savedMoves(g.key, story).sort(E.order).slice(0, n));
          if (playPrint(game) === g.fp) {
            var m = metaOf(g.key); m.v = cur;
            try { Cade.store.set(g.key + '-meta', JSON.stringify(m)); } catch (x) { /* full */ }
          } else flagRow(row, g, cur, vCmp(g.v, cur) > 0 ? 'newer' : 'older');
        }).catch(function (err) { console.warn('[keepers] could not check a kept game', g.key, err); }).then(function () { setTimeout(next, 30); });
      })();
    });
  }
  function flagRow(row, g, cur, how) {
    var f = row && row.querySelector('.kp-vflag');
    if (!f) return;
    f.hidden = false;
    f.className = 'kp-vflag is-' + how;
    f.textContent = VFLAG[how][0];
    f.title = (g.v ? 'Played on ' + g.v + '; this is ' + cur + '. ' : '') + VFLAG[how][1];
    row.setAttribute('data-vflag', how);
  }
  function shareLink(g) {
    var url = linkOf(g);
    if (navigator.share && /iPhone|iPad|Android/.test(navigator.userAgent)) {
      navigator.share({ url: url }).catch(function () {});
      return;
    }
    copyText(url).then(function (ok) { toast(ok ? 'Invite link copied' : 'Couldn’t copy the link', ok ? 'success' : 'error'); });
  }
  function createGame(name, mode, sid) {
    var db = localMode() ? 'local' : syncUrl();
    var many = crowd(storyInfo(sid)), g = N().newGame({ db: db, mode: many ? 'free' : mode, story: storyInfo(sid) ? sid : STORIES[0].id });
    var e = { id: g.id, k: g.key, d: g.db, m: g.mode, s: g.story, role: 'A', created: Date.now(), last: Date.now(), me: name, mate: '', ch: 0, fresh: true };
    if (many) { e.host = true; e.seats = []; e.who = N().newId().slice(0, 10); }
    upsertGame(e);
    rootFor(db).then(function (r) { return N().createNode(g, r); }).catch(function () { /* written when back online */ });
    return e;
  }

  // ---------------------------------------------------------------- invite (the guest's first visit)
  function openLink(payload, opts) {
    if (payload === 'practice') { startPractice(); return; }
    var lm = /^local:([a-z0-9_-]+)(?:\.([a-z0-9]+))?$/.exec(String(payload || ''));
    if (lm) { if (storyInfo(lm[1])) startLocal(lm[1], lm[2] || ''); else openLobby(); return; }
    shell();
    L.screen = 'invite';
    L.el.className = 'kp';
    L.el.innerHTML = '<div class="kp-loading">Opening the invitation…</div>';
    libs().then(function () {
      var d = N().decodeLink(payload);
      if (!d) { message('This invite link is damaged or incomplete.', 'Ask for the link again — all of it, including the part after the #.'); return; }
      var e = findGame(d.id);
      if (e) { openGame(e); return; }
      if (!storyInfo(d.story)) { message('This story needs a newer version of the app.', 'Reload the page to update it.'); return; }
      if (crowd(storyInfo(d.story))) {
        keepOpen(N().encodeLink('', d).split('#keepers=')[1]);
        return loadStory(d.story).then(function (story) {
          if (L && L.screen === 'invite') pickSeat({ id: d.id, k: d.key, d: d.db, m: 'free', s: d.story, role: 'A', seats: [], who: N().newId().slice(0, 10), created: Date.now(), last: Date.now(), me: '', mate: '', ch: 0 }, story);
        });
      }
      return loadStory(d.story).then(function (story) { if (L && L.screen === 'invite') renderInvite(d, story); });
    }).catch(function () {
      message('The story couldn’t load.', 'Check your connection and reload the page.');
    });
  }
  function renderInvite(d, story) {
    var el = L.el, A = Art(), p = prefs();
    L.screen = 'invite';
    keepOpen(N().encodeLink('', d).split('#keepers=')[1]);
    el.className = 'kp kp-invite-screen';
    el.innerHTML = topBar('<span class="kp-brand-mark">' + (A ? A.item('envelope', { size: 26 }) : '') + '</span>', '<b>An invitation</b>', ib('close', 'close', 'Close')) +
      '<div class="kp-canvas"><div class="kp-invite">' +
      '<div class="kp-invite-card"><div class="kp-story-pic"><span class="kp-story-in" data-pic="' + esc(d.story + ':') + '"></span><div class="kp-story-t"><span class="kp-micro">' + esc(UI(story, 'inviteKicker', 'You are invited')) + '</span><h2>' + esc(story.title) + '</h2></div></div>' +
      '<div class="kp-invite-b"><p>' + esc(story.blurb) + '</p>' +
      '<p class="kp-muted">' + esc(UI(story, 'inviteBody', 'Someone has asked you to play this story with them. It’s a mystery for two: you’ll each find things the other can’t, and some things only work when you do them together.')) +
      (d.mode === 'turns' ? ' You’ll take turns — three actions each; looking, talking and examining are always free.' : ' You can both act whenever you like.') + '</p>' +
      '<label class="kp-field"><span class="kp-micro">Your name</span><input class="kp-text-in" data-a="myname" maxlength="24" placeholder="How the story will know you" value="' + esc(p.name) + '"></label>' +
      '<button type="button" class="kp-btn is-primary is-big" data-a="join">Accept the invitation</button>' +
      '<p class="kp-muted kp-small">Your story is kept on this device and, encrypted, in your partner’s database. Sound is on — turn it down in Settings.</p>' +
      '</div></div></div></div>';
    window.__KeepersLobby.hang(KIT, el);
    el.onclick = function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      var a = b.getAttribute('data-a');
      if (a === 'close') closeAll();
      if (a === 'join') {
        var nm = el.querySelector('[data-a="myname"]').value.replace(/\s+/g, ' ').trim().slice(0, 24) || 'Player Two';
        setPref('name', nm);
        var e = { id: d.id, k: d.key, d: d.db, m: d.mode, s: d.story, role: 'B', created: Date.now(), last: Date.now(), me: nm, mate: '', ch: 0 };
        upsertGame(e);
        openGame(e, { join: nm });
      }
    };
    music('title', null);
  }

  // Three or four: who plays whom is chosen live (keepers-seats.js); the connection then goes on into the story.
  function pickSeat(e, story, note) {
    leaveGame(); closeSheet();
    var E = window.__KeepersEngine, w = wire(e, E.lanes(story)), game = new E.Game(story, { mode: 'free' }), P = null, draw = function () { if (P) P.draw(); };
    L.screen = 'pick';
    w.to({
      onEvents: function (evs) { try { game.add(evs); } catch (x) { console.error('[keepers]', x); } draw(); }, onStatus: draw, onPresence: draw, onSeats: draw,
      onGone: function () { patchGame(e.id, { gone: true }); message('The host has ended this story.'); }
    });
    P = window.__KeepersSeats.pick(KIT, {
      el: L.el, story: game.story, game: game, who: e.who, guest: !e.host,
      seats: function () { return w.sess.seats; }, online: function () { return w.sess.status === 'online'; },
      claim: function (lane, force) { return w.sess.claim(lane, force); }, invite: function () { shareLink(e); },
      done: function (lane, name) {
        var e2 = {}; for (var k in e) e2[k] = e[k];
        e2.seats = [lane]; e2.role = lane; e2.me = name; e2.last = Date.now(); delete e2.fresh; delete e2.gone;
        upsertGame(e2);
        w.sess.sit(e2.seats);
        P.close(); G = null;
        enter(e2, story, { wire: w, game: game, join: name });
      }
    });
    G = { title: story.title, told: function () { return true; }, escape: function () { return false; }, close: function () { P.close(); w.close(); } };
    w.start();
    music('title', null);
    if (note) toast(note);
  }
  function enter(e, story, opts) {
    closeSheet();
    L.screen = 'game'; L.opening = {}; L.el.className = 'kp';
    G = Play(e, story, opts);
    bgTitle(story.title);
  }

  // ---------------------------------------------------------------- a game
  function openGame(e, opts) {
    shell();
    leaveGame();
    closeSheet();
    if (!storyInfo(e.s) && !(window.__KeepersStories && window.__KeepersStories[e.s])) { message('This story needs a newer version of the app.', 'Reload the page to update it.'); return; }
    keepOpen(e.local ? 'local:' + e.s + (e.slot ? '.' + e.slot : '') : payloadOf(e));
    L.screen = 'game';
    var token = L.opening = {};
    L.el.className = 'kp';
    L.el.innerHTML = '<div class="kp-loading">Opening the story…</div>';
    loadStory(e.s).then(function (story) {
      if (!L || L.opening !== token || L.screen !== 'game') return;
      if (e.seats && !e.seats.length && !e.gone) { pickSeat(e, story); return; }
      try { G = Play(e, story, opts || {}); } catch (err) {
        console.error('[keepers]', err);
        G = null;
        message('The story couldn’t open.', 'Your progress is kept. Reload the page to get the newest version, then try again.');
        return;
      }
      bgTitle(story.title);
    }, function () {
      if (L && L.opening === token) message('The story couldn’t load.', 'It needs one visit while online before it can be played offline.');
    });
  }

  // The other of the two, in a story one player plays both people of: the same game, their side of it.
  // (of several: keep.lane, and the connection stays as it is)
  function turnTo(e, story, game, keep) {
    var e2 = {}; for (var k in e) e2[k] = e[k];
    e2.role = keep.lane || (e.role === 'A' ? 'B' : 'A');
    if (VO) VO.stop();
    var g = G; G = null; if (g) g.close(!!keep.wire);
    closeSheet();
    L.screen = 'game'; L.opening = {}; L.el.className = 'kp';
    G = Play(e2, story, { turned: true, game: game, pane: keep.pane, story: keep.story, seen: keep.seen, wire: keep.wire });
  }

  var TOOLS_IC = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8.5" width="18" height="11" rx="2"/><path d="M8.5 8.5V6.8A1.8 1.8 0 0 1 10.3 5h3.4a1.8 1.8 0 0 1 1.8 1.8v1.7"/><path d="M3 13.5h7M14 13.5h7"/><rect x="10" y="12" width="4" height="3" rx=".8"/></svg>';
  var NAV = [['story', 'text', 'Story'], ['map', 'map', 'Map'], ['bag', 'bag', 'Bag'], ['board', 'board', 'Board'], ['notes', 'notebook', 'Notes'], ['tools', TOOLS_IC, 'Tools'], ['chat', 'chat', 'Chat']];
  // [id, icon, what your partner sees, button label, what you see]
  var EMOTES = [['wave', 'wave', 'waves to you', 'Wave', 'You wave to {them}.'], ['heart', 'heart', 'sends you a heart', 'Heart', 'You send {them} a heart.'],
    ['question', 'question', 'is puzzled', 'Puzzled', 'You tell {them} you’re puzzled.'], ['exclaim', 'exclaim', 'wants your attention', 'Look!', 'You ask for {them}’s attention.'],
    ['sparkle', 'sparkle', 'has an idea', 'Idea!', 'You tell {them} you have an idea.']];
  var SEARCH_IC = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>';
  var DV = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0], ne: [0.7, -0.7], nw: [-0.7, -0.7], se: [0.7, 0.7], sw: [-0.7, 0.7], u: [0.35, -0.65], d: [-0.35, 0.65], in: [0.55, -0.35], out: [-0.55, 0.35] };
  var KIND_LABEL = { person: 'Person', thing: 'Evidence', word: 'Words', time: 'Time', lie: 'A lie' };

  function Play(e, story, opts) {
    var E = window.__KeepersEngine, Mini = window.__KeepersMini, A = Art();
    var SET = story.id;
    // ---- the pictures made for this story (keepers-img.js), else the drawings
    var I = Img();
    // a person's face, small (the chat, the suspects, the end): graphic or photo as the player
    // chose in Settings, the other one if it is missing, else the drawing
    function faceKey(set, npcId) {
      var g = I.avatar(set, npcId), ph = I.person(set, npcId);
      return I.pick(prefs().faces === 'photo' ? [ph, g] : [g, ph]);
    }
    function faceArt(npcId, size) {
      var n = story.npcs[npcId], art = (n && n.art) || npcId;
      var own = A && (A.hasPortrait ? A.hasPortrait(art, SET) : A.portraits.indexOf(art) >= 0);
      var drawn = function () { return !A ? '' : A.portrait(own ? art : 'stranger', { size: size, set: SET }); };
      if (I) {
        var big = I.pick([I.person(SET, npcId), I.avatar(SET, npcId)]);
        if (big) I.warm(big);   // for the image editor
        var t = I.tag(faceKey(SET, npcId), size, 'kp-img-face', drawn);
        if (t) return t;
      }
      if (!A) return '';
      if (own) return drawn();
      return (I && I.tag(faceKey('shared', 'stranger'), size, 'kp-img-face', drawn)) || drawn();
    }
    // a thing of the story: painted as it is just now (open, lit, eaten down …), else its drawing
    function thingArt(id, size) {
      var it = story.items[id], drawn = function () { return A ? A.item((it && it.art) || 'box', { size: size, set: SET, min: dialMins(id) }) : ''; };
      // (or, of a framed picture or a photograph on the wall, its painting)
      var k = ownKey(id) || picKey(id);
      var t = k && I.tag(k, size, 'kp-img-thing', drawn);
      if (t) { I.warm(k); return dialed(t, k, id); }
      return drawn();
    }
    // ---- the clocks in the pictures: a dial is painted without hands, and has them put on, at the hour it is
    // (the story’s dials say where: story.dials.at { picture: { c, up, side … } or the picture it is the same as })
    function dialMins(id) {
      var D = story.dials, t = null, c, m;
      try { t = D && D.time ? D.time(game.state, id || null) : null; } catch (x) { t = null; }
      if (t == null) { c = game.clock(MANY ? pl : undefined); m = c && /^(\d+):(\d+)/.exec(c.time || ''); t = m ? +m[1] * 60 + +m[2] : null; }
      return t;
    }
    function dialOf(key) {
      var at = story.dials && story.dials.at, k = String(key || '').slice(SET.length + 1), d = at && String(key).indexOf(SET + '/') === 0 && Object.prototype.hasOwnProperty.call(at, k) ? at[k] : null;
      return (typeof d === 'string' ? at[d] : d) || null;
    }
    function dialed(html, key, id, cls) {
      var d = html && dialOf(key), h9 = d ? I.hands(d, dialMins(id)) : '';
      return h9 ? '<span class="kp-dialed' + (cls ? ' ' + cls : '') + '">' + html + h9 + '</span>' : html;
    }
    // its own picture, as long as what that shows is true; null when it has none that is
    function ownKey(id, got) {
      var test = got && got.length ? function (c) { return holds(String(c).replace(/\b(held|has):([a-z0-9_]+)/g, function (t, k, v) { return got.indexOf(v) >= 0 ? k + ':-' : t; })); } : holds;
      var F = (story.features || {})[id];   // (a number to ring has no picture of its own: it is like the telephone one rings it on)
      return I && id ? I.thingNow(SET, id, looksOf(id), test) || (F && F.like ? I.thingNow(SET, F.like, [], test) : null) : null;
    }
    function holds(c) { return game.cond(pl, c); }
    // what can be carried, or what is part of the room
    function thingOf(id) { return id ? story.items[id] || (story.features || {})[id] || null : null; }
    function looksOf(id) { var W = game.world; try { return W && W.looks && story.items[id] && story.items[id].w ? W.looks(game.state, id) : []; } catch (x) { return []; } }
    // the end: the story's own choice of face (an npc, or the art of one)
    function endFace(who, size) {
      var id = story.npcs[who] ? who : Object.keys(story.npcs).filter(function (k) { return story.npcs[k].art === who; })[0];
      var drawn = function () { return A ? A.portrait(who, { size: size, set: SET }) : ''; };
      return (I && id && I.tag(faceKey(SET, id), size, 'kp-img-face', drawn)) || drawn();
    }
    // the thing a drawing is of (a clue's icon is the art of a thing), for its painted picture
    function thingFor(art) {
      if (!art) return null;
      if (story.items[art]) return art;
      return Object.keys(story.items).filter(function (k) { return story.items[k].art === art; })[0] || null;
    }
    // a painted picture for the image editor, which wants an svg it can show as an image
    function framed(k) {
      var d = I && I.data(k);
      return d ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><image href="' + d + '" x="0" y="0" width="240" height="240" preserveAspectRatio="xMidYMid meet"/></svg>' : null;
    }
    function U(k, d) { return UI(story, k, d); }
    function cap(x) { x = String(x || ''); return x.charAt(0).toUpperCase() + x.slice(1); }
    // Three or four (MANY): the lanes of the story are its parts; seats: the ones played on this device, pl: the one being played now.
    // (them is of use for two only: of several, others())
    var LANES = E.lanes(story), MANY = LANES.length > 2, SE = window.__KeepersSeats;
    if (MANY && LANES.indexOf(e.role) < 0) e.role = 'A';
    var seats = !MANY ? [e.role] : e.local ? LANES.slice() : (e.seats && e.seats.length ? e.seats : [e.role]).slice();
    var pl = e.role, them = pl === 'A' ? 'B' : 'A';
    var both = !!e.both && !MANY, game = opts.game || new E.Game(story, { mode: e.m });
    story = game.story;
    // who the two of them are: the story's own { A: { name, art }, B: … }, else the library's names
    var pair = !both ? null : (function () {
      var n = (storyInfo(SET) || {}).pair || [], o = story.pair || {};
      return { A: { name: (o.A || {}).name || n[0] || U('nameA', 'Player One'), art: (o.A || {}).art }, B: { name: (o.B || {}).name || n[1] || U('nameB', 'Player Two'), art: (o.B || {}).art } };
    })();
    // A story for one with no partner at all: everything about a partner stays out of sight.
    var solo = !!(E.isSolo && E.isSolo(story));
    var el = L.el;
    var st = {
      pane: null, story: true, status: 'connecting', partner: { on: false, at: 0 }, gone: null, loaded: false,
      hist: [], hi: -1, sugg: [], sa: -1, unread: 0, pulse: {}, typer: [], raf: 0, hold: null, holdNext: false, free: false, lastSet: -1, glide: 0,
      zoom: 1, selRoom: null, sep: { me: false, them: false }, hushT: null,
      shown: {}, pz: null, lastMine: null, closed: false, refreshQ: false, lastPatch: 0, wide: false, synced: false
    };
    var stage = null;
    var mq = window.matchMedia ? window.matchMedia('(min-width: 900px)') : null, mqLow = mq ? window.matchMedia('(orientation: landscape) and (max-height: 500px) and (min-width: 560px)') : null;
    // a phone on its side (however wide): the picture beside the story, one view at a time
    // st.touch: played with fingers; st.thumb: on a phone, where what one does most is down by the thumb
    var coarse = window.matchMedia ? window.matchMedia('(pointer: coarse)') : null;
    function measure() { st.side = !!(mqLow && mqLow.matches); st.wide = !!(mq && mq.matches) && !st.side; st.touch = !!(coarse && coarse.matches); st.thumb = st.touch && !st.wide; }
    measure();
    if (st.wide) st.pane = opts.pane || 'map';
    else if (opts.turned && opts.pane && !opts.story) { st.pane = opts.pane; st.story = false; }
    // playing both: what has happened to the other one that you haven't seen (how many of their messages you had)
    var seen = opts.seen || (MANY ? {} : { A: 0, B: 0 });
    function ours(x) { return seats.indexOf(x) >= 0; }
    // everybody else who is in the story; of those, whom somebody else plays
    function others() { return LANES.filter(function (x) { return x !== pl && S().p[x].joined; }); }
    function friends() { return others().filter(function (x) { return !ours(x); }); }
    // nobody but you plays (so there is nobody to talk to, to call, or to keep anything from)
    function lone() { return MANY ? !friends().length : both; }
    // the one of your parts that votes for all of them
    function myVoice() { return !MANY ? pl : seats.filter(function (x) { return S().p[x].joined && !S().p[x].co; })[0] || pl; }
    function asks(rule) { return rule && (!rule.if || game.cond(pl, rule.if)); }
    // is there somebody to talk to, and a way to (story.chat.if)?
    function talks() { return !solo && !lone() && !(MANY && story.chat && story.chat.if && !game.cond(pl, story.chat.if)); }
    // whom a thing could go to from here: into the hand of whoever stands beside you, or sent where the story lets you
    function takers() { var far = !asks(story.noSend); return MANY ? game.view(pl).others.filter(function (q) { return q.joined && (q.same || far); }) : []; }
    function lookers() { return friends().length > 0 && !asks(story.noShow); }
    // who stands beside you
    function near4() { return MANY ? game.view(pl).others.filter(function (q) { return q.joined && q.same; }) : []; }
    function callable() { return MANY && game.view(pl).others.some(function (q) { return q.joined && q.mine && !ours(q.lane); }); }

    el.className = 'kp kp-game' + (solo ? ' is-solo' : '') + (both ? ' is-both' : '') + (MANY ? ' is-many' : '') + (e.local ? ' is-local' : '') + (fsIs() ? ' is-fs' : '') + (prefs().narr === 'on' ? ' is-narr' : '') + (prefs().narr !== 'off' ? ' is-big' : '') + (prefs().chars === 'on' ? ' is-chars' : '') + (prefs().own === 'on' ? ' is-own' : '');
    el.onclick = null;
    el.innerHTML =
      '<div class="kp-top">' + ib('lobby', 'back', 'Your stories') +
      '<div class="kp-where"><span class="kp-ch"></span><span class="kp-rn"></span></div>' +
      '<button type="button" class="kp-wx" data-a="wx" hidden></button>' +
      (both ? '<div class="kp-pair" role="group" aria-label="Who you are"></div>' : '') +
      (MANY ? '<div class="kp-seats" role="group" aria-label="Who is who"></div>' : '<button type="button" class="kp-mate" data-a="mate" title="Your partner"><span class="kp-mate-dot"></span><span class="kp-mate-txt"><span class="kp-mate-l"><span class="kp-mate-k">Partner</span><span class="kp-mate-n"></span></span><span class="kp-mate-s"></span></span></button>') +
      '<span class="kp-net" title=""></span>' + (fsCan() ? '<button type="button" class="kp-ib kp-fs-btn" data-a="fs" aria-label="Full screen" title="Full screen">' + FS_IC + '</button>' : '') + ib('menu', 'menu', 'Menu') + '</div>' +
      '<div class="kp-canvas"><div class="kp-banners"></div><div class="kp-body">' +
      '<section class="kp-story"><div class="kp-stage"></div><div class="kp-logwrap"><div class="kp-log" role="log"></div>' +
      '<button type="button" class="kp-below" aria-label="Read on" hidden><i>' + icon('down', 18) + '</i></button></div><div class="kp-compass" hidden></div>' +
      '<div class="kp-dockbar"></div><div class="kp-ref" hidden></div>' +
      '<div class="kp-chipbar"><button type="button" class="kp-ref-btn" data-a="ref" aria-expanded="false" title="What can I type?">' + icon('help', 18) + '</button><div class="kp-chips"></div></div>' +
      '<form class="kp-cmd" autocomplete="off"><div class="kp-sugg" role="listbox" hidden></div>' +
      '<input class="kp-in" type="text" enterkeyhint="send" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="What do you do?" aria-label="Command">' +
      '<button type="submit" class="kp-send" aria-label="Do it">' + icon('right', 18) + '</button></form></section>' +
      '<aside class="kp-side"><nav class="kp-tabs"></nav><div class="kp-pane"></div></aside>' +
      '</div></div><div class="kp-kbd" hidden></div><nav class="kp-nav"></nav><div class="kp-toasts"></div>';
    var $ = function (s) { return el.querySelector(s); };
    var ui = {
      log: $('.kp-log'), chips: $('.kp-chips'), ref: $('.kp-ref'), refBtn: $('.kp-ref-btn'), form: $('.kp-cmd'), input: $('.kp-in'), sugg: $('.kp-sugg'),
      side: $('.kp-side'), pane: $('.kp-pane'), tabs: $('.kp-tabs'), nav: $('.kp-nav'), banners: $('.kp-banners'),
      ch: $('.kp-ch'), rn: $('.kp-rn'), wx: $('.kp-wx'), mate: $('.kp-mate'), net: $('.kp-net'), toasts: $('.kp-toasts'),
      kbd: $('.kp-kbd'), dockbar: $('.kp-dockbar'), compass: $('.kp-compass'), below: $('.kp-below'), faces: prefs().faces
    };
    ui.log.innerHTML = '<div class="kp-m kp-sys kp-wait-msg">' + esc(U('finding', 'Opening the story…')) + '</div>';
    L.onFit = function () { follow(true); };
    // Read aloud as it arrives: the narration, and what the story's people say. Never the partner.
    if (voice()) VO.story(story.id, Object.keys(story.npcs || {}));
    // The narrator reads what a place is like (arriving, or on a look: coming
    // back to a place, only what has changed) and what happens in the story,
    // never the answer to an ordinary command ("Taken: umbrella.").
    // What a place is like is read the first time you find it so, and a note
    // the first time you read it; never again on its own (the speaker by it
    // reads it again). Kept on this device, for this game.
    var heardKey = 'cade-keepers-heard-' + e.id + '-' + pl, heard = null;
    function heardOnce(k) {
      if (!heard) { try { heard = JSON.parse(Cade.store.get(heardKey) || '{}') || {}; } catch (x) { heard = {}; } }
      var hk = hash36(k);
      if (heard[hk]) return false;
      heard[hk] = 1;
      try { Cade.store.set(heardKey, JSON.stringify(heard)); } catch (x) { /* full: it is only said again */ }
      return true;
    }
    function hash36(t) { var x = 5381; for (var i = 0; i < t.length; i++) x = ((x * 33) ^ t.charCodeAt(i)) >>> 0; return x.toString(36); }
    // Read out as it comes, if it is: → null when no voice reads it, otherwise the sounds in it
    // that no voice will get to (in a piece whose voice is off), [{ sfx, f }]: those are heard
    // as the words are typed out, the rest as the voice gets to them.
    function voiceMsg(m, mi) {
      if (!VO || !VO.on()) return null;
      if (m.k === 'narr' && m.vo === 'look' && !m.doc && !heardOnce('look\n' + m.room + '\n' + m.text)) return null;
      var big = bigPieces(m, mi);
      // (a scene may turn out not to be recorded, once that is known: then it is read like anything
      // else, and the sounds in it that no voice gets to are heard there and then)
      var others = function () { (readMsg(m, mi) || cueFr(m)).forEach(function (c) { sfx(c.sfx, { surface: c.surface }); }); };
      var play = function () { return VO.scene(big, voNames(), others, mi); };
      if (!big || prefs().narr === 'off' || (VO.rec().state !== 'loading' && !VO.has(big, voNames()))) return readMsg(m, mi);
      // read with everything else, in its turn; alone, when you come to it
      if (prefs().narr === 'on') play(); else bigs.push({ mi: mi, go: function () { if (!play()) others(); } });
      return [];
    }
    // The big scenes of what has just been told, each run of them read when its first line is in
    // front of you: never over the words before it, that you are still reading.
    var bigs = [];
    function watchBigs() {
      var ms = game.msgsFor(pl), run = null;
      bigs.splice(0).forEach(function (b) {
        var i = run ? run.last + 1 : 0;
        while (run && i < b.mi && (ms[i].k === 'fx' || ms[i].k === 'clue')) i++;
        if (run && i === b.mi) { run.go.push(b.go); run.last = b.mi; return; }
        var me = run = { last: b.mi, go: [b.go] };
        whenSeen(ui.log.querySelector('[data-mi="' + b.mi + '"]'), function () { me.go.forEach(function (f) { f(); }); });
      });
    }
    // Something to do once a message is really in front of you: on the page, in view, nothing over it.
    // What you haven't come to by your next command is let go (unseen).
    var eyes = { io: null, wait: [], t: 0 };
    function whenSeen(node, go) {
      if (!node || !window.IntersectionObserver) { go(); return; }
      node._seen = go;
      if (!eyes.io) eyes.io = new IntersectionObserver(function (xs) {
        xs.forEach(function (x) { if (x.isIntersecting && x.target._seen) { eyes.io.unobserve(x.target); eyes.wait.push(x.target); } });
        seenNow();
      }, { root: ui.log, rootMargin: '0px 0px -8% 0px' });
      eyes.io.observe(node);
    }
    function seenNow() {
      clearTimeout(eyes.t);
      if (st.closed || !eyes.wait.length) return;
      if (SH || document.hidden || eyes.wait.some(function (n) { return n.classList.contains('kp-hold'); })) { eyes.t = setTimeout(seenNow, 350); return; }   // (or it isn't written yet)
      eyes.wait.splice(0).forEach(function (n) { var go = n._seen; n._seen = null; if (go) go(); });
    }
    function unseen() { clearTimeout(eyes.t); eyes.wait = []; if (eyes.io) { eyes.io.disconnect(); eyes.io = null; } }
    // The last page, once you have read down to it (and have heard it out)
    function endSoon() {
      setTimeout(function () { if (SH || st.closed) return; if (VO_ON) endSoon(); else openEnd(); }, 2500);
    }
    // A big scene's pieces, each in its speaker's own voice, or null for any other message. Of some
    // stories the big scenes are what is recorded; of those recorded whole, they are how a chapter
    // (and the story) opens and how it ends: what is told right after the card.
    function bigPieces(m, mi) {
      var KV = window.__KeepersVoice, some = KV && KV.SCENES[story.id];
      if (!KV || !m || (m.k === 'narr' && m.doc) || !(some || (KV.REC[story.id] && opens(m, mi)))) return null;
      var ps = KV.piecesOf(withCues(m), story.npcs, some ? some.who : null);
      return ps.length ? ps : null;
    }
    function opens(m, mi) {
      if (m.k === 'chapter') return true;
      if (!told(m)) return false;
      var ms = game.msgsFor(pl), i = mi - 1;
      while (i >= 0 && (told(ms[i]) || ms[i].k === 'fx' || ms[i].k === 'clue')) i--;
      return i < 0 || ms[i].k === 'chapter';
    }
    function told(m) { return m.k === 'npc' || (m.k === 'narr' && m.vo === 'scene'); }
    // a message whose recording a big scene is played from carries the small speaker, whatever is switched on
    function voiced(n, m, mi) {
      var big = VO && bigPieces(m, mi);
      n.classList.toggle('is-voiced', !!big && VO.has(big, voNames()));
    }
    function readMsg(m, mi) {
      if (m.k === 'narr' && m.doc) {
        if (!heardOnce('doc\n' + m.doc.id + '\n' + m.text)) return null;
        docLines(m, mi).forEach(function (l) { VO.say(l.who, l.text, voNames(), false, null, false, mi); });
        return null;
      }
      var said = false, left = [];
      voicePieces(m).forEach(function (l) {
        if (VO.say(l.who, l.text, voNames(), false, l.cues, false, mi)) said = true;
        else (l.cues || []).forEach(function (c) { left.push({ sfx: c.sfx, surface: c.surface, f: c.F }); });
      });
      return said ? left : null;
    }
    // The pieces it is read in: a quote in the narration in its speaker's voice while people's
    // voices are on (otherwise the narrator reads it all, as one), with its sounds.
    function voicePieces(m) {
      var KV = window.__KeepersVoice, x = withCues(m);
      if (!KV) return [];
      if (x.voices && prefs().chars !== 'on') x = Object.assign({}, x, { voices: null });
      return KV.piecesOf(x, story.npcs);
    }
    // ---- sounds in the words
    // A line's sounds: those marked in its words (m.cues, from the engine) and those the story made
    // beside it that the line says (placeFx). The latter are this page's, never part of the game.
    var CUES = new WeakMap(), CUED = new WeakSet(), TEXTY = { narr: 1, npc: 1, tell: 1 };
    function cuesOf(m) { var a = (m && m.cues) || [], b = m && CUES.get(m); return b ? a.concat(b) : a; }
    function withCues(m) { var c = cuesOf(m); return c.length && c !== m.cues ? Object.assign({}, m, { cues: c }) : m; }
    function cueFr(m) { var n = String(m.text || '').length; return cuesOf(m).map(function (c) { return { sfx: c.sfx, surface: c.surface, f: n ? Math.max(0, Math.min(1, c.at / n)) : 0 }; }); }
    // A sound the story makes with some words (sfx:whistle) goes just after the word in them that
    // says it, in the nearest line that does; one that no line says is heard at once, as always.
    function placeFx(msgs) {
      msgs.forEach(function (m, i) {
        var re = m.k === 'fx' && m.sfx && !CUED.has(m) ? FX_WORDS[m.sfx] : null;
        if (!re) return;
        for (var d = 1; d < msgs.length; d++) {
          var near = [msgs[i - d], msgs[i + d]];
          for (var j = 0; j < 2; j++) {
            var t = near[j], x = t && TEXTY[t.k] && t.text ? re.exec(t.text) : null;
            if (!x) continue;
            var end = x.index + x[0].length;
            while (end < t.text.length && /[A-Za-z’'-]/.test(t.text.charAt(end))) end++;
            CUES.set(t, (CUES.get(t) || []).concat([{ sfx: m.sfx, at: end, surface: m.surface }]));
            CUED.add(m);
            return;
          }
        }
      });
    }
    // the sounds of a line typed out on the page as it gets to them (when no voice reads it)
    function typedCues(t, upto) {
      (t.cues || []).forEach(function (c) { if (!c.done && (upto == null || c.f * t.plain.length <= upto)) { c.done = true; sfx(c.sfx, { surface: c.surface }); } });
    }
    // A piece of writing, as its three parts: the lead-in, the words written, what follows.
    function docParts(m) { var KV = window.__KeepersVoice; return KV && KV.docParts && m.doc ? KV.docParts(m.text, m.doc) : { lead: m.text, body: '', after: '' }; }
    // What is read aloud of it is the writing itself (the thing it is on is there to read on the
    // page): in the writer's own voice when you have heard that voice before this and people's
    // voices are on, otherwise the narrator's.
    function docLines(m, mi) {
      var p = docParts(m), who = m.doc.hand && story.npcs[m.doc.hand] && prefs().chars === 'on' ? m.doc.hand : null;
      if (who) {
        var msgs = game.msgsFor(pl), met = false;
        // heard: a line of their own, or their words quoted in the telling
        var by = function (x) { return x.who === who; };
        for (var i = 0; i < Math.min(mi, msgs.length); i++) if (msgs[i].k === 'npc' && msgs[i].npc === who || (msgs[i].voices || []).some(by)) { met = true; break; }
        if (!met) who = null;
      }
      // what is written (the slip says where it came from), then what follows it, which can matter
      // ("And at the bottom, underlined twice: …")
      return [{ who: who, text: p.body }, { who: null, text: p.after }].filter(function (x) { return aloud(x.text); });
    }
    // the players' names, for a recorded line that has one in it
    function voNames() { return { me: nameOf(pl), them: MANY ? themName() : nameOf(them) }; }
    // A narrated passage carries a small speaker (while the narrator is on):
    // it reads the passage again, or, tapped while that is being read, stops.
    function aloud(t) { var KV = window.__KeepersVoice; return KV ? KV.clean(t) : ''; }
    // kind: '' the narrator's, 'chr' a person's (shown while their voices are on), 'own' what you typed
    function sayBtn(kind) {
      var lab = kind === 'own' ? 'Hear what you typed, and what came of it' : 'Hear this again';
      return '<button type="button" class="kp-say' + (kind ? ' is-' + kind : '') + '" data-do="say" aria-label="' + lab + '" title="' + lab + '">' + icon('sound', 15) + '</button>';
    }
    function saying(b) {
      if (st.saying) st.saying.classList.remove('is-on');
      st.saying = b || null;
      if (b) b.classList.add('is-on');
    }
    // What came of a command: everything said to you after it, up to your next one
    var REPLY = { narr: 1, npc: 1, tell: 1, sys: 1, hint: 1, room: 1, chapter: 1 };
    function replyLines(mi) {
      var msgs = game.msgsFor(pl), out = [], KV = window.__KeepersVoice;
      for (var i = mi + 1; i < msgs.length && msgs[i].k !== 'cmd'; i++) {
        var m = msgs[i];
        if (!REPLY[m.k] || !aloud(m.text)) continue;
        if (m.k === 'narr' && m.doc) { out.push.apply(out, docLines(m, i)); continue; }
        if (m.k === 'npc') { if (story.npcs[m.npc]) out.push({ who: m.npc, text: m.text, cues: cueFr(m) }); continue; }
        var l = (m.k === 'room' || m.k === 'chapter') && KV ? KV.lineOf(m, story.npcs) : null;
        if (m.k === 'room' || m.k === 'chapter') { if (l) out.push(l); continue; }
        if ((m.cut || m.voices) && KV) { out.push.apply(out, voicePieces(m)); continue; }
        out.push({ who: null, text: m.text, cues: cueFr(m) });
      }
      return out;
    }
    function replay(b) {
      var row = b.closest('[data-mi]'), m = row && game.msgsFor(pl)[+row.getAttribute('data-mi')];
      if (!m || !voice()) return;
      var stop = st.saying === b && VO_ON;
      VO.stop();
      if (stop) return;
      VO.unlock();
      var mi = +row.getAttribute('data-mi'), big = prefs().narr !== 'off' && bigPieces(m, mi), KV = window.__KeepersVoice;
      if (big && VO.has(big, voNames())) VO.lines(big, voNames());
      else if (m.k === 'chapter') VO.lines([KV.lineOf(m, story.npcs)], voNames());
      else if (m.k === 'cmd') VO.own(m.text, replyLines(+row.getAttribute('data-mi')), voNames());
      else if (m.doc) VO.lines(docLines(m, +row.getAttribute('data-mi')), voNames());
      else if (m.cut || m.voices) VO.lines(voicePieces(m), voNames());
      else VO.replay(m.k === 'npc' ? m.npc : null, m.text, voNames(), cueFr(m));
      if (VO_ON) saying(b);
    }

    // ---------------------------------------------------------- names, colors
    function S() { return game.state; }
    function nameOf(p) { return MANY && !S().p[p].joined ? SE.the(story.seats[p]) : S().p[p].name; }
    // (of several: the only other one, or all of them in two words)
    function themName() { if (!MANY) return nameOf(them); var r = friends(); if (!r.length) r = others(); return r.length === 1 ? nameOf(r[0]) : 'the others'; }
    function fmt(t) { return String(t || '').replace(/\{them\}/g, themName()).replace(/\{me\}/g, nameOf(pl)); }
    function colorVar(p) { return 'var(--kp-c' + p + ')'; }
    // (each part has the color the story gives it)
    function tint() { if (MANY) { var c = SE.colors(story); for (var k in c) el.style.setProperty('--kp-c' + k, c[k]); } }
    tint();
    el.style.setProperty('--kp-me', colorVar(pl));
    el.style.setProperty('--kp-them', MANY ? 'var(--kp-accent)' : colorVar(them));

    // ---------------------------------------------------------- the session
    var W4 = MANY && !e.local ? opts.wire || wire(e, LANES) : null;
    if (W4) W4.to({ onEvents: onEvents, onStatus: onStatus, onPresence: onPresence, onGone: onGone, onSeats: onSeats });
    var sess = W4 ? W4.sess : e.local ? localSession({ role: pl, lanes: LANES, storeKey: e.storeKey, bot: story.bot ? (story.bot.player || 'B') : null, onEvents: onEvents, onStatus: onStatus, onPresence: onPresence })
      : N().connect({
        db: e.d, id: e.id, key: e.k, role: pl, root: rootFor(e.d),
        onEvents: onEvents, onStatus: onStatus, onPresence: onPresence, onGone: onGone
      });
    // told: what is left is to read it again, to look at the map and the notes, and to talk with your partner
    var AFTER = { chat: 1, ping: 1, board: 1, name: 1, color: 1, note: 1, presence: 1 };
    function send(ev, as) {
      if (st.gone || st.closed) return null;
      if (S().ended && !AFTER[ev.type]) { popToast(h('div', 'kp-turned-t', '<b>' + esc(U('told', 'The story is told.')) + '</b>'), 1800); return null; }
      var x = MANY ? sess.push(ev, as || pl) : sess.push(ev);
      if (x) st.lastMine = x.by + ':' + x.n;
      // what was held up for you has been seen, or is gone; and where you are, nobody need call you
      if (x && (ev.type === 'act' || ev.type === 'go')) dropToasts('[data-read], [data-do="goto"][data-v="' + S().p[pl].room + '"]');
      return x;
    }
    // what the two of them decide together, one player decides for both
    function sendBoth(ev) { if (MANY) { send(ev, myVoice()); return; } if (send(ev) && both && !S().ended) sess.pushAs(them, ev); }
    // The practice partner: after every change, ask the bot for its due moves.
    var botFace = (e.local && story.bot && story.bot.face) || '';
    var bot = e.local && story.bot && window.__KeepersBot ? { fired: {}, timers: [], who: story.bot.player || 'B' } : null;
    if (bot) {
      try { bot.fired = JSON.parse(Cade.store.get(e.storeKey + '-bot') || '{}') || {}; } catch (x) { bot.fired = {}; }
      if (window.__KeepersBot.resume) window.__KeepersBot.resume(bot.fired);   // moves cut off by a reload come again
    }
    function botSave() { try { Cade.store.set(e.storeKey + '-bot', JSON.stringify(bot.fired)); } catch (x) { /* full */ } }
    function botTick() {
      if (!bot || st.closed || !st.synced || S().ended || !S().p[bot.who].joined) return;
      var B = window.__KeepersBot, moves;
      try { moves = B.next(game, story, bot.fired, { onError: function (r, err) { console.warn('[keepers] practice partner', r && r.id, err); } }); } catch (x) { console.error('[keepers]', x); return; }
      if (moves.length) botSave();
      moves.forEach(function (mv) {
        var t = setTimeout(function () {
          bot.timers = bot.timers.filter(function (x) { return x !== t; });
          if (st.closed) return;
          if (!B.ok(game, story, mv, bot.fired)) { botSave(); botTick(); return; }
          // “look at this”, when you have: no need any more
          if (mv.ev.type === 'ping' && mv.ev.what === 'look' && mv.ev.target && touched(mv.ev.target.id)) { botSave(); botTick(); return; }
          sess.pushAs(bot.who, mv.ev);
        }, mv.delay || 0);
        bot.timers.push(t);
      });
    }
    (W4 ? W4.start() : sess.start()).then(function () {
      st.loaded = true;
      if (W4) st.status = sess.status;   // (it has been going for a while, and tells only of changes)
      if (MANY && !opts.seen) { var w4 = (e.local && metaOf(e.storeKey).seen) || {}; LANES.forEach(function (p) { seen[p] = w4[p] != null ? w4[p] : e.local ? 0 : game.msgsFor(p).length; }); }
      if (both && !opts.seen) { var was = metaOf(e.storeKey).seen, all = function (p) { return game.msgsFor(p).length; }; seen = was && was.A != null ? { A: was.A, B: was.B } : { A: all('A'), B: game.events.length ? all('B') : 0 }; }
      var had = both || MANY ? seen[pl] || 0 : 0;
      // (the first time you are the other of the two, their opening is told as yours was)
      renderAll(game.events.length === 0 || (!!opts.turned && !had));
      if (both) {
        seen[pl] = game.msgsFor(pl).length;
        if (opts.turned) turnedTo(had);
      }
      if (MANY) { seen[pl] = game.msgsFor(pl).length; if (opts.turned) turnedTo(had); }
      return sess.synced(pl === 'B' && opts.join ? 7000 : 4000);
    }).then(function () {
      if (st.closed) return;
      st.synced = true;
      if (MANY) sitDown();
      if (both) {
        if (!S().p.B.joined) { sess.pushAs('A', { type: 'name', name: pair.A.name }); sess.pushAs('B', { type: 'join', name: pair.B.name }); }
        if (!purse().seen('both')) { st.coach = true; setTimeout(function () { st.coach = false; if (!st.closed) renderPair(); }, 9000); }
      } else if (opts.created && pl === 'A' && !MANY) send({ type: 'name', name: e.me || U('nameA', 'Player One') });
      if (pl === 'B' && !both && !MANY && !S().p.B.joined) send({ type: 'join', name: opts.join || e.me || U('nameB', 'Player Two') });
      if (bot && !S().p[bot.who].joined) setTimeout(function () { if (!st.closed) sess.pushAs(bot.who, window.__KeepersBot.join(story)); }, 900);
      else botTick();
      if (e.fresh) patchGame(e.id, { fresh: false });
      refresh();
    });

    // Three or four: whoever sits down comes into the story; played by one, all of them do (co: the part that votes for them).
    function seatName(x) { var s = (story.seats || {})[x] || {}; return s.name || s.role || x; }
    function sitDown() {
      if (e.local) LANES.forEach(function (x, i) { if (!S().p[x].joined) sess.push(i ? { type: 'join', name: seatName(x), co: LANES[0] } : { type: 'join', name: seatName(x) }, x); });
      else if (!S().p[pl].joined || (opts.join && (S().p[pl].co || S().p[pl].name !== opts.join))) send({ type: 'join', name: opts.join || e.me || seatName(pl) });
      if (seats.length > 1 && !purse().seen('seats')) { st.coach = true; setTimeout(function () { st.coach = false; if (!st.closed) renderTop(); }, 9000); }
    }
    // a part nobody plays, or whose player has gone: played here as well
    function takeSeat(x) {
      if (!W4 || ours(x)) return;
      sess.claim(x, S().p[x].joined).then(function (ok) {
        if (st.closed) return;
        if (!ok) { toast(ok === false ? 'Somebody has just taken that part.' : 'Taking a part needs a connection for a moment.', 'error'); return; }
        var main = myVoice();
        seats.push(x); e.seats = seats.slice(); patchGame(e.id, { seats: e.seats });
        sess.sit(seats.slice());
        if (seen[x] == null) seen[x] = game.msgsFor(x).length;
        sess.push({ type: 'join', name: S().p[x].joined ? S().p[x].name : seatName(x), co: main }, x);
        st.coach = true; setTimeout(function () { st.coach = false; if (!st.closed) renderTop(); }, 9000);
        refresh();
      });
    }
    // one of ours is played on another device now
    function onSeats(v) {
      var gone = seats.filter(function (x) { return v[x] && v[x].w && v[x].w !== e.who; });
      if (gone.length && !st.closed && e.who) {
        var left = seats.filter(function (x) { return gone.indexOf(x) < 0; }), note = names4(gone.map(nameOf)) + (gone.length > 1 ? ' are' : ' is') + ' played on another device now.';
        seats = left; e.seats = left.slice(); patchGame(e.id, { seats: e.seats });
        sess.sit(left.slice());
        if (!left.length) { setTimeout(function () { if (!st.closed) pickSeat(e, story, note); }, 0); return; }
        if (left.indexOf(pl) < 0) { setTimeout(function () { if (!st.closed) { turnOver(left[0]); toast(note); } }, 0); return; }
        toast(note);
      }
      refresh();
    }
    function names4(list) { return SE.names(list); }

    function onEvents(evs, src) {
      if (st.closed) return;
      var before = { items: mine().length, ended: S().ended, ch: S().ch };
      var r;
      try { r = game.add(evs); } catch (err) { console.error('[keepers]', err); return; }
      if (src === 'cache') { renderAll(false); }
      else if (r.full) {
        renderAll(false);
        if (st.sep.me || st.sep.them) hushFound();
        r.msgs.forEach(function (m) { if (m.to === pl && m.k === 'solved' && st.pz && st.pz.pid === m.pid) st.pz.ctl.markSolved(); });
      } else {
        appendMsgs(r.msgs.filter(function (m) { return m.to === pl; }), true);
      }
      if ((both || MANY) && src !== 'cache') seen[pl] = game.msgsFor(pl).length;
      if (mine().length > before.items && src !== 'cache') pulse('bag');
      if (src !== 'cache' && evs.some(function (x) { return x && x.type === 'board' && (MANY ? x.by !== pl : x.by === them); })) pulse('board');
      refresh();
      if (bot) {
        if (S().ended && !before.ended && story.id === PRACTICE.id) setPref('practice', 'done');
        setTimeout(botTick, 0);
      }
    }
    function mine() { var s = S(); return Object.keys(s.items).filter(function (id) { return s.items[id] === pl; }); }
    // A game on this device: the library card shows how far it got.
    var playedOn = '';
    appVersion().then(function (v) { playedOn = v; });
    function noteLocal(s) {
      if (!st.loaded) return;   // not before the saved moves are back in
      var at = S().p[pl] && S().p[pl].room, r = at && story.rooms[at];
      try { Cade.store.set(e.storeKey + '-meta', JSON.stringify({ ch: s.ch, ended: !!s.ended, last: Date.now(), where: (r && r.name) || '', at: at || '', role: pl, seen: both || MANY ? seen : undefined, v: playedOn, fp: playPrint(game) })); } catch (x) { /* full */ }
    }

    function onStatus(s) {
      var was = st.status;
      st.status = s;
      if (s === 'offline' && was !== 'offline' && st.synced && (MANY ? !lone() : S().p[them].joined) && !st.sep.me) {
        st.sep.me = true;
        hushLine(story.hush && story.hush.lost);
      }
      if (s === 'online' && st.sep.me) {
        setTimeout(function () { if (st.sep.me && st.status === 'online') hushFound(); }, 1500);
      }
      refresh();
    }
    function onPresence(p) {
      if (MANY) { refresh(); return; }   // (the row of parts says who is there)
      var was = st.partner.on;
      st.partner = p;
      clearTimeout(st.hushT);
      if (was && !p.on && st.status === 'online' && S().p[them].joined) {
        st.hushT = setTimeout(function () {
          if (!st.partner.on && !st.sep.them && !st.closed) { st.sep.them = true; hushLine(story.hush && story.hush.alone); }
        }, 20000);
      }
      if (p.on && !was && st.sep.them) hushFound();
      refresh();
    }
    function onGone(t) {
      st.gone = t || { why: 'cancelled' };
      patchGame(e.id, { gone: true });
      ui.input.disabled = true;
      refresh();
    }
    function hushLine(text) {
      if (!text) return;
      var d = h('div', 'kp-m kp-hush', rich(fmt(text)));
      ui.log.appendChild(d);
      follow();
      sfx('hush');
    }
    function hushFound() {
      if (!st.sep.me && !st.sep.them) return;
      st.sep.me = false; st.sep.them = false;
      hushLine(story.hush && story.hush.found);
    }

    // ---------------------------------------------------------- transcript
    var LIMIT = 320;
    function renderAll(animate) {
      finishTyping();
      var msgs = game.msgsFor(pl);
      ui.log.innerHTML = '';
      st.lastSet = 0;   // emptied, it is back at its top: that is not the player scrolling
      if (!msgs.length) {
        ui.log.innerHTML = '<div class="kp-m kp-sys kp-wait-msg">' + ((MANY ? !S().p[pl].joined : pl === 'B' && !S().p.B.joined) ? esc(U('finding', 'Opening the story…')) : '') + '</div>';
        return;
      }
      var from = Math.max(0, msgs.length - LIMIT);
      if (from > 0) {
        var more = h('button', 'kp-more', 'Show earlier');
        more.type = 'button';
        more.onclick = function () { LIMIT += 400; renderAll(false); ui.log.scrollTop = 0; };
        ui.log.appendChild(more);
      }
      appendMsgs(msgs.slice(from), !!animate, true, from);
      follow(true);
    }
    var ELSEWHERE = { cmd: 1, chat: 1, ping: 1, xfer: 1, clue: 1, note: 1 };   // your own words, and what has a page or a note of its own
    function appendMsgs(msgs, animate, quiet, base) {
      if (base == null) base = game.msgsFor(pl).length - msgs.length;
      var w = ui.log.querySelector('.kp-wait-msg');
      if (w && msgs.length) w.remove();
      var caughtUp = logMax() - ui.log.scrollTop < 90, first = null, away = animate && !quiet && !st.wide && !st.story;
      if (animate && !quiet) placeFx(msgs);
      msgs.forEach(function (m, mi) {
        if (animate && !quiet) effects(m);
        var left = animate ? voiceMsg(m, base + mi) : null;
        var x = null;
        if (MANY && quiet4(m)) { seen4(m, first); return; }
        try { x = msgEl(m); } catch (err) { console.error('[keepers] a line could not be shown', m && m.k, err); }   // one bad line never takes the story with it
        // its sounds that no voice will get to: as the words are typed out, or now
        var cs = animate && !quiet ? left || cueFr(m) : [];
        if (cs.length && x && x.text != null) { x.cues = cs; x.plain = String(x.text).replace(/\*/g, ''); }
        else cs.forEach(function (c) { sfx(c.sfx, { surface: c.surface }); });
        if (!x) return;
        if (!(base + mi)) {   // the prologue has no card of its own: its picture is what the story begins with
          var op = plate('chapter-0');
          if (op) ui.log.appendChild(h('div', 'kp-m kp-opening', op));
        }
        if (away && !ELSEWHERE[m.k]) st.pulse.story = 1;   // the story goes on behind the page you are on
        if (m.k === 'end' && animate && !quiet) whenSeen(x.el, endSoon);
        x.el.setAttribute('data-mi', base + mi);
        voiced(x.el, m, base + mi);
        if (!first) first = x.el;
        if (animate) {
          x.el.classList.add('kp-hold');
          st.typer.push(x);
          (x.more || []).forEach(function (y) { y.el = x.el; st.typer.push(y); });
          if (!st.raf) { st.cps = SPEEDS[prefs().speed]; st.raf = requestAnimationFrame(typeStep); }
        }
        ui.log.appendChild(x.el);
        if (x.text != null) { x.node = x.node || x.el; x.node.innerHTML = rich(x.text, 1); }
        (x.more || []).forEach(function (y) { y.node.innerHTML = rich(y.text, 1); });
      });
      // What just happened starts at the top of the page: after your own command, or when you'd
      // read everything before it. A part that's still unread keeps its place.
      if (first) {
        var op0 = first.previousElementSibling, at0 = { el: op0 && op0.classList.contains('kp-opening') ? op0 : first, dy: 14 };   // (with the picture over it)
        if (quiet ? animate : st.holdNext || (!st.free && (!st.hold || caughtUp))) { st.hold = at0; st.free = false; if (!quiet) { st.holdNext = false; past(at0.el); } }   // (quiet: the first page of all begins at its top)
      }
      if (bigs.length) watchBigs();
      if (!st.typer.length) linkWords();
      if (away) renderNav();
      follow();
    }
    // What the others are about, in a story for three or four: one quiet line each, with the last thing they did and
    // what they solved and pinned meanwhile (by name while it is one, then how many). So however much happens around
    // you, your page does not run away with it.
    var NEWS4 = { clue: 1, solved: 1 };
    function small4(m) { return !!m.by && m.by !== pl && (!!NEWS4[m.k] || ((m.k === 'act' || m.k === 'move') && !m.item)); }
    function row4(d, m) {
      var r = d.querySelector('[data-by="' + m.by + '"]');
      if (!r) { r = h('div', 'kp-acts-r'); r.setAttribute('data-by', m.by); r._n = { act: '', solved: [], clue: [] }; }
      var n = r._n;
      if (!NEWS4[m.k]) n.act = m.text; else if (n[m.k].indexOf(m.text) < 0) n[m.k].push(m.text);
      if (m.k === 'clue') n.card = m.clue;
      r.innerHTML = '<i style="background:' + colorVar(m.by) + '"></i><span>' + (n.act ? rich(n.act) : '<b>' + esc(nameOf(m.by)) + '</b>') +
        (n.solved.length ? ' <em>' + icon('check', 12) + '<span>' + esc(n.solved.length > 1 ? n.solved.length + ' puzzles' : n.solved[0]) + '</span></em>' : '') +
        (n.clue.length ? ' <button type="button" data-do="card" data-v="' + esc(n.card) + '" aria-label="' + esc((n.clue.length > 1 ? n.clue.length + ' cards' : n.clue[0]) + ' on the case board') + '"><span class="kp-pin" style="background:' + colorVar(m.by) + '"></span><span>' + esc(n.clue.length > 1 ? n.clue.length + ' cards' : n.clue[0]) + '</span></button>' : '') + '</span>';
      d.appendChild(r);
      return r;
    }
    function quiet4(m) {
      if (!small4(m)) return false;
      var d = ui.log.lastElementChild;
      if (!d || !d.classList.contains('kp-acts')) return false;
      var r = row4(d, m);
      r.classList.remove('is-new'); void r.offsetWidth; r.classList.add('is-new');
      return true;
    }
    function seen4() { follow(); }
    // ---- writing it out
    // What is new is there at once, whole and in its final place, but unseen (kp-hold); its words then show
    // one after another. So nothing on the page moves while it is written.
    function veil(t) {
      var tw = document.createTreeWalker(t.node, 4, null), n, all = [];
      t.words = []; t.n = t.i = t.len = 0;
      while ((n = tw.nextNode())) all.push(n);
      all.forEach(function (n) {
        var pill = n.parentNode.closest('.kp-w');
        if (pill) { pill.classList.add('kp-u'); t.words.push([pill, t.len]); t.len += n.data.length; return; }
        var f = document.createDocumentFragment();
        (n.data.match(/\s*\S+\s*|\s+/g) || []).forEach(function (w) { var s = f.appendChild(h('span', 'kp-u')); s.textContent = w; t.words.push([s, t.len]); t.len += w.length; });
        n.parentNode.replaceChild(f, n);
      });
    }
    function unveil(t) { if (t.words) { t.node.innerHTML = rich(t.text, 1); t.words = null; } typedCues(t); }
    function typeStep() {
      st.raf = 0;
      if (!st.cps || document.hidden) { finishTyping(); return; }
      var budget = st.cps, last = null;
      while (st.typer.length && budget > 0) {
        var t = st.typer[0];
        if (t.el.classList.contains('kp-hold')) { last = t.el; last.classList.remove('kp-hold'); last.classList.add('is-writing'); st.typer.forEach(function (x) { if (x.el === last && x.text != null) veil(x); }); }
        if (t.text == null) { st.typer.shift(); t.el.classList.remove('is-writing'); continue; }
        t.i += budget;
        while (t.n < t.words.length && t.words[t.n][1] < t.i) { last = t.words[t.n++][0]; last.classList.add('is-on'); }
        budget = t.i - t.len;
        if (budget >= 0) { if (t.node.contains(last)) last = t.el; unveil(t); st.typer.shift(); if (!st.typer.length || st.typer[0].el !== t.el) t.el.classList.remove('is-writing'); } else typedCues(t, t.i);
      }
      // what is beyond the foot of the page can't be seen being written
      if (last && (last.nodeName === 'SPAN' ? last.getBoundingClientRect().top > ui.log.getBoundingClientRect().bottom - 6 : last.getBoundingClientRect().top > ui.log.getBoundingClientRect().bottom)) { finishTyping(); return; }
      if (st.typer.length) st.raf = requestAnimationFrame(typeStep); else { linkWords(); paintBelow(); }
    }
    function finishTyping() {
      if (st.raf) { cancelAnimationFrame(st.raf); st.raf = 0; }
      if (!st.typer.length) return;
      st.typer.forEach(function (t) { t.el.classList.remove('kp-hold', 'is-writing'); if (t.text != null) unveil(t); });
      st.typer = [];
      linkWords();
      paintBelow();
    }
    // ---- names in the story you can tap: things and people that are here, and the ways out, in
    // everything told since you came into this room. They go when you do.
    var LINKS = '.kp-narr, .kp-npc-q, .kp-sub, .kp-tell, .kp-meta-t';
    function unlink(root_) { Array.prototype.forEach.call(root_.querySelectorAll('.kp-w:not(.is-do)'), function (w) { var p = w.parentNode; p.replaceChild(document.createTextNode(w.textContent), w); p.normalize(); }); }
    function linkNames() {
      var a = around(), v = game.view(pl), out = [], used = {};
      var bare = function (nm) { return String(nm || '').trim().toLowerCase().replace(/^(the|a|an) /, ''); }, here = bare(v.roomName);
      var add = function (nm, to) { nm = bare(nm); if (nm.length < 3 || used[nm] || nm === here) return; used[nm] = 1; out.push([nm, to]); };
      v.npcs.forEach(function (n) { if (story.npcs[n]) { add(story.npcs[n].name, 'n:' + n); } });
      var ids = {}; (a ? a.things : []).forEach(function (t) { if (!t.person) ids[t.id] = t.name; }); (v.features || []).forEach(function (id) { ids[id] = ids[id] || story.features[id].name; });
      var own = Object.keys(ids).sort(function (x, y) { var it = function (i) { return story.items[i] || (story.features || {})[i] || {}; }; return (it(x).w ? 1 : 0) - (it(y).w ? 1 : 0); });
      own.forEach(function (id) { add(ids[id], 't:' + id); });
      // the last word of a name ("mirror" for the long mirror), and the other words the story knows it by
      own.forEach(function (id) {
        var it = story.items[id] || (story.features || {})[id] || {}, last = String(ids[id]).split(' ').pop();
        if (last.length > 3) add(last, 't:' + id);
        if (!it.w) String(it.nouns || '').split(',').forEach(function (n) { if (n.trim().length > 3) add(n, 't:' + id); });
      });
      v.exits.forEach(function (x) { if (x.known) add(x.name, 'd:' + x.dir); });
      return out.sort(function (x, y) { return y[0].length - x[0].length; });
    }
    function linkWords() {
      var kids = ui.log.children, i = kids.length - 1, from = 0, list = [];
      for (; i >= 0; i--) if (kids[i].classList.contains('kp-room') || kids[i].classList.contains('kp-chapter')) { from = i; break; }
      if (st.linkFrom && st.linkFrom !== kids[from]) { var k0 = Array.prototype.indexOf.call(kids, st.linkFrom); if (k0 >= 0) for (i = k0; i < from; i++) unlink(kids[i]); }
      st.linkFrom = kids[from] || null;
      if (S().ended) return;
      for (i = from; i < kids.length; i++) if (!kids[i]._linked && !kids[i].classList.contains('kp-hold')) { list.push(kids[i]); kids[i]._linked = 1; }
      if (!list.length) return;
      var names = null; try { names = linkNames(); } catch (e) { names = []; }
      list.forEach(function (box) {
        var spots = box.matches(LINKS) ? [box] : Array.prototype.slice.call(box.querySelectorAll(LINKS)), n = 0, seen = {};
        spots.forEach(function (sp) {
          names.forEach(function (nm) {
            if (n >= 9 || seen[nm[1]]) return;
            var tw = document.createTreeWalker(sp, 4, null), t, re = new RegExp('(^|[^\\w’\'])(' + nm[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['’]/g, '[\'’]') + ')(?=$|[^\\w])', 'i'), m;
            while ((t = tw.nextNode())) {
              if (t.parentNode.closest('.kp-w, button, .kp-doc')) continue;
              if (!(m = re.exec(t.nodeValue))) continue;
              var at = m.index + m[1].length, word = t.splitText(at); word.splitText(m[2].length);
              var w = document.createElement('span');
              w.className = 'kp-w'; w.setAttribute('role', 'button'); w.tabIndex = 0; w.setAttribute('data-do', 'word'); w.setAttribute('data-v', nm[1]); w.textContent = word.nodeValue;
              word.parentNode.replaceChild(w, word);
              n++; seen[nm[1]] = 1;
              return;
            }
          });
        });
      });
    }
    function tapWord(v) {
      var k = v.charAt(0), id = v.slice(2);
      if (k === 'd') submit('go ' + CDIR[id]);
      else if (k === 'n') { if (stage) stage.person(id); else submit('talk to ' + story.npcs[id].name.toLowerCase()); }
      else if (stage) stage.tap(id); else tapThing(id);
    }
    [ui.log, ui.pane].forEach(function (box) { box.addEventListener('keydown', function (ev) { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.classList.contains('kp-w')) { ev.preventDefault(); ev.target.click(); } }); });
    // ---------------------------------------------------------- reading: where the story stands
    // What is new begins at the top of the page (st.hold: { el, dy }, this stands dy under its top), a long
    // reply's rest a tap away (readOn); without that, the end of the story stands at the foot. Only a hand
    // on it moves it from there: a finger, with what rolls on after it, the wheel, the keys, the bar at its
    // side. Whatever else moves it (the keys that come and go, a picture that has loaded, a row of topics,
    // the browser of itself) it goes back. st.free: the reader has gone back; what is new doesn't move the page.
    // hand.at: where it stood as the hand came down; hand.sel: some of the story is selected, to be copied, and
    // nothing moves the page then; hand.was: so it was as the finger came down
    var hand = { on: false, till: 0, t: 0, at: 0, sel: false, was: false, long: 0 };
    function byHand() { return hand.on || hand.sel || Date.now() < hand.till; }
    function grab() { if (!byHand()) hand.at = ui.log.scrollTop; }
    function handOn(ev) {
      grab(); hand.on = true; hand.was = hand.sel; stopGlide();
      // a finger that stays on the words is about to take some: they are all there then, and stay as they are
      clearTimeout(hand.long);
      if (st.typer.length && !(ev && ev.target.closest && ev.target.closest('[data-do]'))) hand.long = setTimeout(function () { if (hand.on && Math.abs(ui.log.scrollTop - hand.at) < 3) finishTyping(); }, ev && ev.type === 'mousedown' ? 0 : 200);
    }
    function handOff() { if (!hand.on) return; clearTimeout(hand.long); rolls(300); hand.on = false; }
    function rolls(ms) { grab(); hand.till = Math.max(hand.till, Date.now() + ms); clearTimeout(hand.t); hand.t = setTimeout(rest, ms + 20); }
    // the hand is off it, and it has come to rest: what stands at the top now stays there
    function rest() {
      if (byHand() || st.closed || !ui.log.clientHeight) return;
      if (Math.abs(ui.log.scrollTop - hand.at) > 2) st.hold = st.free ? topmost() : null;
      follow();
    }
    function onPick() {
      var s = document.getSelection ? document.getSelection() : null, on = !!s && !s.isCollapsed && ui.log.contains(s.anchorNode);
      if (on === hand.sel) return;
      if (on) grab(); else rolls(250);
      hand.sel = on;
    }
    document.addEventListener('selectionchange', onPick);
    L.offs.push(function () { document.removeEventListener('selectionchange', onPick); });
    // the first thing in sight, and how far under the top it begins (above it, mostly)
    function topmost() {
      var kids = ui.log.children, top = ui.log.getBoundingClientRect().top, lo = 0, hi = kids.length - 1;
      while (hi > 0 && !kids[hi].offsetParent) hi--;
      while (lo < hi) { var m = (lo + hi) >> 1; if (kids[m].getBoundingClientRect().bottom > top + 1) hi = m; else lo = m + 1; }
      return kids[lo] ? { el: kids[lo], dy: kids[lo].getBoundingClientRect().top - top } : null;
    }
    ui.log.addEventListener('touchstart', handOn, { passive: true });
    ['touchend', 'touchcancel'].forEach(function (k) { ui.log.addEventListener(k, function (ev) { if (!ev.touches || !ev.touches.length) handOff(); }, { passive: true }); });
    ui.log.addEventListener('wheel', function () { stopGlide(); rolls(250); }, { passive: true });
    ui.log.addEventListener('keydown', function (ev) { if (/^(Page|Arrow|Home|End| )/.test(ev.key)) { stopGlide(); rolls(300); } });
    ui.log.addEventListener('mousedown', function () { handOn(); window.addEventListener('mouseup', handOff, { once: true }); });
    ui.log.addEventListener('scroll', function () {
      if (byHand()) {
        st.free = logMax() - ui.log.scrollTop > 24;
        if (!hand.on) rolls(180);
      } else if (!st.glide && Math.abs(ui.log.scrollTop - st.lastSet) > 2) follow(true);
      paintBelow();
    }, { passive: true });
    // the page's own size, and a picture in it that has loaded
    if (window.ResizeObserver) { var logRo = new ResizeObserver(function () { if (st.closed) logRo.disconnect(); else follow(true); }); logRo.observe(ui.log); }
    ui.log.addEventListener('load', function () { follow(true); }, true);
    // On: a page further, with the last lines of this one at the top of it. → false when there is no more
    function readOn() {
      finishTyping();
      var max = logMax(), at = ui.log.scrollTop;
      if (max - at < 8) return false;
      stopRoll();
      st.free = false; st.hold = null;
      glide(Math.min(max, at + Math.max(60, ui.log.clientHeight - 62)), function () { st.hold = logMax() - ui.log.scrollTop > 24 ? topmost() : null; paintBelow(); });
      return true;
    }
    function glide(to, then) {
      stopGlide();
      var from = ui.log.scrollTop, t0 = 0, ms = calm() ? 0 : Math.min(360, 180 + Math.abs(to - from) * 0.4);
      if (!ms || document.hidden) { setTop(to); then(); return; }
      var step = function (t) {
        t0 = t0 || t;
        var k = Math.min(1, (t - t0) / ms);
        setTop(from + (to - from) * (1 - Math.pow(1 - k, 3)));
        if (k < 1 && !st.closed) st.glide = requestAnimationFrame(step); else { st.glide = 0; then(); }
      };
      st.glide = requestAnimationFrame(step);
    }
    function stopGlide() { if (st.glide) { cancelAnimationFrame(st.glide); st.glide = 0; if (!st.hold) st.hold = topmost(); } }
    function calm() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
    // a page that is still rolling after a finger goes on over whatever it is told, unless it is stopped first
    function stopRoll() {
      if (!byHand()) return;
      if (hand.sel) { hand.sel = false; try { document.getSelection().removeAllRanges(); } catch (x) { /* ignore */ } }
      hand.on = false; hand.till = 0; clearTimeout(hand.t);
      ui.log.style.overflowY = 'hidden'; void ui.log.offsetHeight; ui.log.style.overflowY = '';
    }
    ui.below.addEventListener('click', readOn);
    ui.log.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-do]');
      // a tap on the words: all of them at once; else the keys make way for the picture. (The page is turned at its foot.)
      // One that lets go of what was selected does nothing else.
      if (!b) { if (hand.was) return; if (st.typer.length) finishTyping(); else if (st.touch) tuckKeys(); return; }
      var a = b.getAttribute('data-do'), v = b.getAttribute('data-v');
      if (a === 'puzzle') openPuzzle(v);
      else if (a === 'cmd') submit(v);
      else if (a === 'word') tapWord(v);
      else if (a === 'goto') send({ type: 'go', to: v, text: 'go to ' + (story.rooms[v] ? story.rooms[v].name.toLowerCase() : v) });
      else if (a === 'pane') showPane(v);
      else if (a === 'card') showCard(v);
      else if (a === 'insert') { setInput(v); }
      else if (a === 'end') openEnd();
      else if (a === 'say') replay(b);
      else if (a === 'pic') openViewer(v, b);
      else if (a === 'tview') viewThing(v, b.getAttribute('data-t'), b, { id: b.getAttribute('data-id') });
    });
    function logMax() { return Math.max(0, ui.log.scrollHeight - ui.log.clientHeight); }
    function setTop(v) { ui.log.scrollTop = Math.max(0, Math.round(v)); st.lastSet = ui.log.scrollTop; }
    // exact: back to where it stood, wherever it is now; otherwise on, to what has come
    function follow(exact) {
      if (!ui.log.clientHeight) return;   // the story isn't on screen (a phone showing a panel)
      if (!byHand() && !st.glide) {
        var a = st.hold && st.hold.el, to = logMax(), at = ui.log.scrollTop;
        if (a && !a.isConnected) st.hold = a = null;
        if (a) to = Math.min(a.getBoundingClientRect().top - ui.log.getBoundingClientRect().top + at - st.hold.dy, to);
        if (exact) setTop(to);
        else if (!st.free && to > at + 1) glide(to, function () { follow(true); });
      }
      paintBelow();
    }
    function paintBelow() {
      var show = logMax() - ui.log.scrollTop > 26 && !st.typer.length;
      if (ui.below.hidden === show) ui.below.hidden = !show;
    }
    function scrollDown(force) {
      if (force) { stopRoll(); stopGlide(); st.free = false; st.hold = null; }
      follow();
    }
    // what was told before steps back a little
    function past(from) { for (var n = from.previousElementSibling; n && !n.classList.contains('is-past'); n = n.previousElementSibling) n.classList.add('is-past'); }
    function face(npcId, size) {
      var f = faceArt(npcId, size || 40);
      return f ? '<span class="kp-face" data-npc="' + esc(npcId) + '" data-size="' + (size || 40) + '">' + f + '</span>' : '';
    }
    // the faces already shown, after the player switches between graphic and photo
    function refaces() {
      el.querySelectorAll('.kp-face[data-npc]').forEach(function (f) {
        var id = f.getAttribute('data-npc');
        if (story.npcs[id]) f.innerHTML = faceArt(id, +f.getAttribute('data-size') || 40);
      });
    }
    function msgEl(m) {
      var d, k = m.k;
      if (MANY && small4(m)) { d = h('div', 'kp-m kp-acts'); row4(d, m); return { el: d }; }
      switch (k) {
        case 'room':
          if (m.why === 'pass') return { el: h('div', 'kp-m kp-pass', '<span>' + icon('right', 12) + '</span> ' + esc(m.text)) };
          d = h('div', 'kp-m kp-room', esc(m.text));
          // the first time you come in: the place's painted picture, under its name (a tap shows it large)
          var sk = m.why === 'first' && m.room && I && I.scene && prefs().stage === 'off' ? I.scene(story.id, m.room, function (c) { return game.cond(pl, c); }) : null;
          if (sk) {
            var sb = h('button', 'kp-scene kp-scene-log', dialed(I.tag(sk, 960, 'kp-scene-img'), sk, null, 'is-fill'));
            sb.type = 'button'; sb.setAttribute('data-do', 'tview'); sb.setAttribute('data-v', sk); sb.setAttribute('data-t', m.text);
            sb.setAttribute('aria-label', 'Look at ' + m.text);
            var si = sb.querySelector('img');
            if (si) si.addEventListener('error', function () { I.failed(si); sb.remove(); }, { once: true });
            d.appendChild(sb);
          }
          return { el: d };
        case 'narr':
          d = h('div', 'kp-m kp-narr' + (m.clue ? ' is-clue' : ''));
          var dp = m.doc ? docParts(m) : null;
          if (dp && dp.body) {
            // what is written on a thing, on its own slip of paper (or board, or brass)
            d.classList.add('is-doc');
            d.innerHTML = (dp.lead ? '<span class="kp-doc-lead"></span>' : '') + '<div class="kp-doc is-' + esc(m.doc.look || 'hand') + '"><div class="kp-doc-t"></div>' + sayBtn('doc') + '</div>' + (dp.after ? '<span class="kp-doc-after"></span>' : '') + (picBtn(m.of) || momentBtn(m.pic) || thingBtn(m.of, m.got));
            var parts = [];
            if (dp.lead) parts.push({ node: d.querySelector('.kp-doc-lead'), text: dp.lead });
            parts.push({ node: d.querySelector('.kp-doc-t'), text: dp.body });
            if (dp.after) parts.push({ node: d.querySelector('.kp-doc-after'), text: dp.after });
            return { el: d, node: parts[0].node, text: parts[0].text, more: parts.slice(1) };
          }
          var pb = picBtn(m.of) || momentBtn(m.pic) || thingBtn(m.of, m.got), sb = m.vo && aloud(m.text) ? sayBtn() : '';
          if (pb || sb) { d.innerHTML = '<span></span>' + sb + pb; return { el: d, node: d.firstChild, text: m.text }; }
          return { el: d, text: m.text };
        case 'meta':
          // the ways out, as buttons
          if (m.ways && m.ways.length && /(^|\n)Exits: [^\n]*$/.test(m.text)) {
            var rest = m.text.replace(/(^|\n)Exits: [^\n]*$/, '');
            d = h('div', 'kp-m kp-meta' + (rest ? '' : ' is-xits'), (rest ? '<span class="kp-meta-t"></span>' : '') + '<div class="kp-xits">' + m.ways.map(function (x) { return '<button type="button" class="kp-xit" data-do="cmd" data-v="go ' + esc(CDIR[x[0]] || x[0]) + '">' + esc(cap(CDIR[x[0]] || x[0])) + (x[1] ? ' · ' + esc(x[1]) : '') + '</button>'; }).join('') + '</div>');
            return rest ? { el: d, node: d.firstChild, text: rest } : { el: d };
          }
          d = h('div', 'kp-m kp-meta'); return { el: d, text: m.text };
        case 'npc': {
          var npc = story.npcs[m.npc] || { name: m.npc };
          d = h('div', 'kp-m kp-npc', face(m.npc, 40) + '<div class="kp-npc-b"><div class="kp-npc-h"><span class="kp-micro">' + esc(npc.name) + '</span>' + (aloud(m.text) ? sayBtn('chr') : '') + '</div><div class="kp-npc-q"></div></div>');
          return { el: d, node: d.querySelector('.kp-npc-q'), text: m.text };
        }
        case 'cmd': return { el: h('div', 'kp-m kp-echo', '<span>›</span> ' + esc(m.text) + (aloud(m.text) ? sayBtn('own') : '')) };
        case 'sys': if (m.duo && lone()) return null; d = h('div', 'kp-m kp-sys' + (m.tip ? ' is-tip' : '')); return { el: d, text: m.text };
        case 'sub': d = h('div', 'kp-m kp-sub'); return { el: d, text: m.text };
        case 'att': return attEl(m);
        case 'act': d = h('div', 'kp-m kp-act'); d.style.borderColor = colorVar(m.by); return { el: d, text: m.text };
        case 'move': return { el: h('div', 'kp-m kp-move', esc(m.text)) };
        case 'talk': return null;   // who you turned to: their own words say so
        case 'chat': return null;   // what's said lives in the Chat panel; the story shows signals only
        case 'ping': return { el: pingEl(m) };
        case 'pingout': return { el: h('div', 'kp-m kp-move', esc(signalText(m))) };
        case 'xfer': return null;
        case 'clue': {
          var c = story.clues[m.clue] || {};
          return { el: h('div', 'kp-m kp-cluemsg', '<button type="button" data-do="card" data-v="' + esc(m.clue) + '"><span class="kp-pin" style="background:' + colorVar(m.by) + '"></span><span class="kp-micro">Pinned to the case board · ' + esc(KIND_LABEL[c.kind] || 'Clue') + '</span><b>' + esc(m.text) + '</b></button>') };
        }
        case 'note': return { el: h('div', 'kp-m kp-notemsg', '<button type="button" data-do="pane" data-v="notes">' + icon('notebook', 14) + ' <span>In your notebook: <b>' + esc(m.text) + '</b></span></button>') };
        case 'chapter': {
          var chn = (m.ch || 0);
          return { el: h('div', 'kp-m kp-chapter', plate('chapter-' + chn) + '<span class="kp-micro">' + (chn ? 'Chapter ' + chn : 'Prologue') + (aloud(m.text) ? sayBtn() : '') + '</span><b>' + esc(m.text) + '</b>' + (m.sub ? '<span class="kp-muted">' + esc(m.sub) + '</span>' : '')) };
        }
        case 'hint': d = h('div', 'kp-m kp-hint', '<span class="kp-micro">Hint ' + m.tier + ' of ' + m.of + '</span><div></div>'); return { el: d, node: d.lastChild, text: m.text };
        case 'tell': d = h('div', 'kp-m kp-tell', '<span class="kp-tell-i">' + icon('eye', 16) + '</span><div></div>' + (aloud(m.text) ? sayBtn() : '')); return { el: d, node: d.querySelector('div'), text: m.text };
        case 'puzzle': return { el: h('div', 'kp-m kp-pzmsg', '<button type="button" data-do="puzzle" data-v="' + esc(m.pid) + '">' + icon('grid', 16) + '<span><span class="kp-micro">' + (S().solved[m.pid] ? 'Solved' : m.theory ? 'Work it out' : 'Puzzle') + '</span><b>' + esc(m.text) + '</b></span></button>') };
        case 'solved': return { el: h('div', 'kp-m kp-solvedmsg', icon('check', 14) + ' <span>Solved — <b>' + esc(m.text) + '</b>' + (m.by !== pl ? ' (by ' + esc(nameOf(m.by)) + ')' : '') + '</span>' + (purse() && purse().won(SET + ':' + m.pid) ? '<span class="kp-won is-sm">' + buttonIc(15) + '<b>+' + purse().won(SET + ':' + m.pid) + '</b></span>' : '')) };
        case 'turn': return { el: h('div', 'kp-m kp-turnmsg', esc(m.text)) };
        case 'end': return { el: h('div', 'kp-m kp-endmsg', plate('end-' + chosen()) + '<button type="button" class="kp-btn is-primary" data-do="end">The end · see how you did</button>') };
        case 'fx': return null;
      }
      if (m.text) return { el: h('div', 'kp-m kp-narr'), text: m.text };
      return null;
    }
    // what was decided in the end
    function chosen() { return !MANY ? S().choice.A : ((story.choices || {}).options || []).filter(function (o) { return S().flags['chose:' + o.id]; }).map(function (o) { return o.id; })[0]; }
    // The picture of a chapter as it opens, and of how it ended; '' for one without
    function plate(what) { var I = Img(); return I && I.plate ? I.plate(SET, what) : ''; }
    // What somebody in the story makes of you: five steps from hostile to fond, or not yet known.
    var ATT_WORD = ['hostile', 'wary', 'neutral', 'warm', 'fond'];
    var ATT_SAY = ['wants nothing to do with you', 'is wary of you', 'has no strong feelings about you', 'has warmed to you', 'is fond of you'];
    function gauge(lvl, known) {
      var out = '';
      for (var i = -2; i <= 2; i++) out += '<i class="' + (known && i === lvl ? 'is-on' : '') + '"></i>';
      return '<span class="kp-gauge' + (known ? ' is-l' + (lvl + 2) : ' is-unknown') + '" role="img" aria-label="' + (known ? cap(ATT_WORD[lvl + 2]) : 'Not known yet') + '">' + out + '</span>';
    }
    function attEl(m) {
      var npc = story.npcs[m.npc]; if (!npc) return null;
      var up = m.delta > 0, down = m.delta < 0;
      if (!up && !down && !m.known) return null;
      var say = m.known ? (up ? 'thinks better of you · ' + m.word : down ? 'thinks less of you · ' + m.word : ATT_SAY[m.lvl + 2] || m.word)
        : up ? 'liked that' : 'did not like that';
      return { el: h('div', 'kp-m kp-att' + (up ? ' is-up' : down ? ' is-down' : ''), gauge(m.lvl, m.known) + '<span><b>' + esc(npc.name) + '</b> ' + esc(say) + '</span>') };
    }
    // The sky, in the top bar: what it is doing, and the time of day. Tapping it says more.
    var WX_IC = {
      clear: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>',
      moon: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>',
      cloud: '<path d="M7 18h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 9.5 4.3 4.3 0 0 0 7 18z"/>',
      rain: '<path d="M7 14h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 5.5 4.3 4.3 0 0 0 7 14z"/><path d="M9 17l-1 3M13 17l-1 3M17 17l-1 3"/>',
      snow: '<path d="M7 13h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 4.5 4.3 4.3 0 0 0 7 13z"/><path d="M8.5 17.5h.01M12 19.5h.01M15.5 17.5h.01M10.2 21h.01M13.8 21h.01"/>',
      wind: '<path d="M3 9h10a2.5 2.5 0 1 0-2.5-2.5M3 13h15a2.5 2.5 0 1 1-2.5 2.5M3 17h7"/>',
      fog: '<path d="M4 9h16M6 13h14M4 17h12"/>',
      storm: '<path d="M7 13h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 4.5 4.3 4.3 0 0 0 7 13z"/><path d="M12.5 14l-2 3.5h3l-2 3.5"/>',
      roof: '<path d="M4 11l8-6 8 6M6.5 10v9h11v-9"/>'
    };
    var WX_OF = { clear: 'clear', fair: 'clear', heat: 'clear', frost: 'clear', overcast: 'cloud', mist: 'fog', fog: 'fog', drizzle: 'rain', rain: 'rain', downpour: 'rain', storm: 'storm', gale: 'wind', wind: 'wind', snow: 'snow', blizzard: 'snow' };
    function renderWx(w) {
      if (!ui.wx) return;
      if (!w || !w.weather) { ui.wx.hidden = true; return; }
      var x = w.weather, sig = [x.id, x.part, x.open, x.under].join('|');
      ui.wx.hidden = false;
      if (ui.wx._sig === sig) return;
      ui.wx._sig = sig;
      var night = x.part === 'night', ic = x.under ? 'roof' : (WX_OF[x.id] === 'clear' && night ? 'moon' : WX_OF[x.id] || 'cloud');
      ui.wx.className = 'kp-wx' + (x.open ? ' is-out' : '') + (night ? ' is-night' : '');
      ui.wx.title = x.label + ' · ' + (x.part === 'day' ? 'daytime' : x.part) + (x.open ? '' : x.under ? ' · underground' : ' · indoors');
      ui.wx.setAttribute('aria-label', 'The weather: ' + ui.wx.title);
      ui.wx.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + WX_IC[ic] + '</svg>';
    }
    // a card of the players' own: what it is (a clue's card has its title)
    function cardKind(id) { var B = S().board; return B.q && B.q[id] ? 'question' : B.sk && B.sk[id] ? 'sketch' : 'note'; }
    function thingName(t) {
      if (!t) return 'something';
      if (t.t === 'item' && story.items[t.id]) return story.items[t.id].name;
      if (t.t === 'clue' && story.clues[t.id]) return '“' + story.clues[t.id].title + '”';
      if (t.t === 'card') return 'a ' + cardKind(t.id) + ' on the board';
      if (t.t === 'room' && story.rooms[t.id]) return story.rooms[t.id].name;
      if (t.t === 'feat' && (story.features || {})[t.id]) return 'the ' + story.features[t.id].name.replace(/^the /i, '');
      if (t.t === 'npc' && story.npcs[t.id]) return story.npcs[t.id].name;
      return 'something';
    }
    function signalText(m) {
      var w = m.text || 'here', mineS = m.by === pl, who = mineS ? 'You' : nameOf(m.by), other = !mineS ? 'you' : m.whom ? nameOf(m.whom) : themName();
      if (w.indexOf('emote:') === 0) {
        var em = EMOTES.filter(function (x) { return 'emote:' + x[0] === w; })[0] || EMOTES[0];
        return mineS ? em[4].replace('{them}', other).replace('others’s', 'others’') : nameOf(m.by) + ' ' + em[2] + '.';
      }
      if (w === 'look') return mineS ? 'You ask ' + other + ' to look at ' + thingName(m.target) + '.' : nameOf(m.by) + ' asks you to look at ' + thingName(m.target) + '.';
      var rn = story.rooms[m.room] ? story.rooms[m.room].name : 'where they are';
      return mineS ? 'You call ' + other + ' to ' + rn + '.' : who + ' is calling you to ' + rn + '.';
    }
    function xferText(m) {
      var nm = story.items[m.item] ? story.items[m.item].name : m.text;
      if (m.by === pl) return (m.how === 'send' ? 'You sent ' : 'You handed ') + (MANY && m.whom ? nameOf(m.whom) : themName()) + ' the ' + nm + '.';
      return nameOf(m.by) + (m.how === 'send' ? ' sent you the ' : ' handed you the ') + nm + '.';
    }
    function canRead(id) { var s = S(); return s.items[id] === pl || (s.p[pl].peek === id && (MANY ? LANES.indexOf(s.items[id]) >= 0 : s.items[id] === them)); }
    function pingEl(m) {
      var w = m.text || 'here', who = esc(nameOf(m.by));
      if (w.indexOf('emote:') === 0) {
        var em = EMOTES.filter(function (x) { return 'emote:' + x[0] === w; })[0] || EMOTES[0];
        return h('div', 'kp-m kp-pingmsg', '<span class="kp-emote">' + icon(em[1], 20) + '</span><span><b>' + who + '</b> ' + em[2] + '.</span>');
      }
      if (w === 'look' && m.target) {
        var t = m.target, nm = t.t === 'card' ? thingName(t) : t.t === 'item' && story.items[t.id] ? story.items[t.id].name : t.t === 'clue' && story.clues[t.id] ? story.clues[t.id].title : t.t === 'room' && story.rooms[t.id] ? story.rooms[t.id].name : t.t === 'feat' && (story.features || {})[t.id] ? story.features[t.id].name : t.t === 'npc' && story.npcs[t.id] ? story.npcs[t.id].name : '';
        var act = t.t === 'feat' ? '<button type="button" class="kp-btn is-sm" data-do="cmd" data-v="examine ' + esc(nm.toLowerCase()) + '">Look</button>'
          : t.t === 'npc' ? '<button type="button" class="kp-btn is-sm" data-do="cmd" data-v="talk to ' + esc(nm.toLowerCase()) + '">Talk</button>'
          : t.t === 'clue' || t.t === 'card' ? '<button type="button" class="kp-btn is-sm" data-do="card" data-v="' + esc(t.id) + '">See it</button>'
          : t.t === 'room' ? '<button type="button" class="kp-btn is-sm" data-do="goto" data-v="' + esc(t.id) + '">Go there</button>'
            : t.t === 'item' && canRead(t.id) ? '<button type="button" class="kp-btn is-sm" data-read="' + esc(t.id) + '" data-do="cmd" data-v="examine ' + esc(nm.toLowerCase()) + '">Read it</button>' : '';
        return h('div', 'kp-m kp-pingmsg', '<span class="kp-emote">' + icon('eye', 20) + '</span><span><b>' + who + '</b>: “Look at this — ' + esc(nm) + '.”</span>' + act);
      }
      var rid = m.room, rn = story.rooms[rid] ? story.rooms[rid].name : 'somewhere';
      return h('div', 'kp-m kp-pingmsg', '<span class="kp-emote">' + icon('ping', 20) + '</span><span><b>' + who + '</b> is calling you to ' + esc(rn) + '.</span>' +
        (rid && rid !== S().p[pl].room ? '<button type="button" class="kp-btn is-sm" data-do="goto" data-v="' + esc(rid) + '">Go there</button>' : ''));
    }
    // Sounds, pulses and pop-ups for new lines.
    function effects(m) {
      switch (m.k) {
        case 'fx': if (m.sfx && !CUED.has(m)) sfx(m.sfx, { surface: m.surface }); break;
        case 'chat':
          if (m.by !== pl) sfx('chat');
          if (!paneVisible('chat')) {
            if (m.by !== pl) { st.unread++; renderNav(); }
            popToast(chatToast(m), 3200 + Math.min(9000, String(m.text || '').length * 55));
          }
          break;
        case 'xfer': if (m.by !== pl && !paneVisible('chat')) { st.unread++; renderNav(); } break;
        case 'ping': sfx('ping'); vibrate(30); popToast(pingEl(m)); if (stage && m.text === 'look' && m.target) stage.point(m.target.id);
          if (m.text === 'look' && m.target && /^(clue|card)$/.test(m.target.t) && paneVisible('board') && boardOf() && !boardOf().busy()) showCard(m.target.id);
          break;
        case 'clue': if (!(MANY && small4(m))) sfx('pin'); pulse('board'); break;
        case 'note': sfx('page'); pulse('notes'); break;
        case 'chapter': sfx('reveal'); break;
        case 'solved': if (!(MANY && small4(m)) || (st.pz && st.pz.pid === m.pid)) sfx('solve'); award(m.pid); if (st.pz && st.pz.pid === m.pid) { st.pz.ctl.markSolved(); st.pz.layer.solved(); } break;
        case 'hint': sfx('hint'); if (st.pz && m.key === 'p:' + st.pz.pid) pzHints(); break;
        case 'turn': sfx('chime'); break;
        case 'act': if (m.item) { sfx('pickup'); pulse('bag'); } break;
        case 'puzzle': if (m.theory) { pulse('notes'); break; } if (m.ev && m.ev.split(':')[0] === pl) setTimeout(function () { if (!SH) openPuzzle(m.pid); }, 600); break;
      }
    }
    function award(pid) { var b = purse(), pz = story.puzzles[pid]; if (b && pz) b.earn(SET + ':' + pid, worthOf(game.puzzleSpec(pl, pid) || pz.spec, pz.worth)); }
    // What is said, as it was said; a partner whom the story plays can say what to do (*watch Teddy*), to tap
    function saidHtml(m) { return m.by !== pl && S().pf[m.by] && S().pf[m.by].bot ? rich(m.text, !S().ended) : esc(m.text); }
    function chatToast(m) {
      var d = h('div', 'kp-m kp-saidmsg' + (m.by === them && botFace ? ' has-face' : ''), (m.by === them && botFace ? '<span class="kp-mate-dot is-face">' + mateFace(32) + '</span>' : '<span class="kp-pin" style="background:' + colorVar(m.by) + '"></span>') + '<span><b>' + esc(m.by === pl ? 'You' : nameOf(m.by)) + '</b> ' + saidHtml(m) + '</span>' + (talks() ? '<button type="button" class="kp-btn is-sm kp-reply" data-do="reply">Reply</button>' : ''));
      d.setAttribute('data-do', 'pane'); d.setAttribute('data-v', 'chat');
      return d;
    }
    // notices: on a phone one after the other, over the title, so that the picture stays free
    var toastQ = [];
    // never over a banner's button: that is what the player is asked to press
    function placeToasts() {
      var b = !st.wide && ui.banners.querySelector('.kp-btn') ? ui.banners.getBoundingClientRect() : null;
      ui.toasts.style.top = b && b.height ? Math.round(b.bottom - el.getBoundingClientRect().top + 6) + 'px' : '';
    }
    function popToast(node, ms) {
      var said = node.classList.contains('kp-saidmsg'), up = ui.toasts.lastChild;
      // somebody goes on talking: in the same notice, which has the last two things said (the chat has them all)
      if (said && up && up._more && up.querySelector('.kp-saidmsg')) { up._more(node, ms); return; }
      if (!st.wide && up) {
        if (said) { toastQ = toastQ.filter(function (x) { return !x[0].classList.contains('kp-saidmsg'); }); toastQ.unshift([node, ms, Date.now()]); }   // (people go first)
        else toastQ.push([node, ms, Date.now()]);
        if (toastQ.length > 4) toastQ.pop();
        if (up._stay) up._stay();
        return;
      }
      while (ui.toasts.children.length > 1) ui.toasts.firstChild.remove();
      var t = h('div', 'kp-toast');
      if (node.classList.contains('kp-coin-t') || node.classList.contains('kp-turned-t')) t.classList.add('is-small');
      if (node.classList.contains('kp-turned-t')) t.classList.add('is-through');   // only a label: what lies under it can be tapped
      t.appendChild(node);
      placeToasts();
      ui.toasts.appendChild(t);
      t.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-do]');
        if (b) { var a = b.getAttribute('data-do'), v = b.getAttribute('data-v'); if (a === 'goto') send({ type: 'go', to: v, text: 'go to ' + story.rooms[v].name.toLowerCase() }); if (a === 'pane') showPane(v); if (a === 'reply') typeChat(); if (a === 'card') showCard(v); if (a === 'cmd') submit(v); }
        gone();
      });
      var gone = function () {
        if (!t.parentNode) return;
        t.remove();
        while (toastQ.length && Date.now() - toastQ[0][2] > 9000) toastQ.shift();   // no longer news
        if (toastQ.length && !ui.toasts.children.length) popToast.apply(null, toastQ.shift());
      };
      // it stays as long as it was meant to, or three seconds in all if another waits
      var since = t._at = Date.now(), tm = 0;
      t._more = function (n, for4) {
        t.appendChild(n); while (t.children.length > 2) t.firstChild.remove();
        t.classList.remove('is-out'); since = t._at = Date.now(); ms = for4; t._stay();
      };
      t._stay = function () { clearTimeout(tm); clearTimeout(t._off); tm = setTimeout(function () { t.classList.add('is-out'); t._off = setTimeout(gone, 300); }, Math.max(0, since + (toastQ.length ? Math.min(ms || 4200, 3000) : ms || 4200) - Date.now())); };
      t._stay();
    }
    // notices that are no longer news: gone, whether they wait or show (read: only what has been there for so long)
    function dropToasts(sel, read) {
      var is = function (n) { return n.matches(sel) || !!n.querySelector(sel); };
      if (!read) toastQ = toastQ.filter(function (x) { return !is(x[0]); });
      Array.prototype.slice.call(ui.toasts.children).forEach(function (t) { if (is(t) && (!read || Date.now() - t._at > read)) t.remove(); });
      if (toastQ.length && !ui.toasts.children.length) popToast.apply(null, toastQ.shift());
    }
    function localLine(text, options) {
      var d = h('div', 'kp-m kp-sys kp-err', esc(text));
      if (options && options.length) {
        var row = d.appendChild(h('div', 'kp-opts'));
        options.forEach(function (o) { var b = h('button', 'kp-chip', esc(o.label)); b.type = 'button'; b.setAttribute('data-do', 'cmd'); b.setAttribute('data-v', o.insert); row.appendChild(b); });
      }
      ui.log.appendChild(d);
      scrollDown(true);
    }

    // ---------------------------------------------------------- commands
    function submit(text, rest) {
      text = String(text || '').trim();
      if (!text || st.gone) return;
      finishTyping();
      unlockAudio();
      if (!rest) {
        if (st.hist[st.hist.length - 1] !== text) st.hist.push(text);
        if (st.hist.length > 60) st.hist.shift();
        st.hi = -1;
      }
      var turn = both || seats.length > 1 ? beWhom(text) : null;
      if (turn) { if (turn === pl) localLine('You are ' + nameOf(pl) + ' already.'); else turnOver(turn); return; }
      var r = game.parse(pl, text);
      // "take the lamp, then go north": one thing at a time, each once the last has happened
      var more = (r.then || []).concat(rest || []);
      if (r.ev && more.length) setTimeout(function () { if (!st.closed && !st.gone) submit(more[0], more.slice(1)); }, 450);
      if (r.ui) {
        if (r.ui === 'hint') askHint();
        else if (r.ui === 'accuse') openAccuse();
        else if (r.ui === 'plan') { st.selRoom = S().p[pl].room; showPane('map'); }
        else showPane(r.ui === 'journal' ? 'notes' : r.ui);
        return;
      }
      if (r.error != null) { if (r.error) { ui.log.appendChild(h('div', 'kp-m kp-echo', '<span>›</span> ' + esc(text))); localLine(r.error, r.options); sfx('fail'); } return; }
      if (r.ev) {
        if (r.ev.type === 'act' && game.world) r.ev.w = Date.now();   // a distraction runs out by the clock, the same on every replay
        turnPage(); if (stage) stage.did(r.ev); send(r.ev); showStory();
      }
    }
    // you act: what was being read aloud stops, and the page goes to what comes of it
    function turnPage() { if (VO) VO.stop(); unseen(); dropToasts('.kp-turned-t, .kp-coin-t, .kp-mys-t', 1500); stopRoll(); stopGlide(); st.holdNext = true; st.free = false; }
    // the hint is what you asked for: the page goes to it, whatever was still to read
    function askHint() { turnPage(); send({ type: 'hint' }); showStory(); }
    // a command that was tapped, not typed: it goes out as it is
    function submitEv(ev) {
      if (st.gone) return;
      finishTyping(); unlockAudio();
      if (game.world) ev.w = Date.now();
      turnPage();
      if (stage) stage.did(ev);
      send(ev); showStory();
    }
    function setInput(v, focus) {
      ui.input.value = v;
      showStory();
      if (focus !== false) typeHere();
      renderSugg();
    }
    // The line is there, and what is typed goes into it: with the built-in keys nothing has the focus (keepers-keys.js, line);
    // with the phone's keyboard, focusing the box is what brings that up, and only right in the tap that asked for it.
    function typeHere() {
      if (builtIn()) { if (kb.tucked) { kb.tucked = false; syncKeys(); } return; }
      try { ui.input.focus({ preventScroll: true }); } catch (x) { ui.input.focus(); }
      var n = ui.input.value.length;
      ui.input.scrollLeft = ui.input.scrollWidth;
      try { ui.input.setSelectionRange(n, n); } catch (x) { /* ignore */ }
    }
    ui.form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (st.sa >= 0 && st.sugg[st.sa]) { acceptSugg(st.sugg[st.sa]); return; }
      var v = ui.input.value;
      ui.input.value = '';
      hideSugg();
      submit(v);
      renderChips();
      paintLine();
    });
    // Typing comes first: the story stops writing itself out, and the suggestions follow a moment later.
    var suggT = 0;
    ui.input.addEventListener('input', function () {
      st.sa = -1;
      if (st.typer.length) finishTyping();
      if (VO && VO.busy) VO.busy();   // (the HD narrator, which works hard on its next words, waits for a pause in the typing)
      clearTimeout(suggT);
      suggT = setTimeout(renderSugg, st.thumb ? 180 : 70);
      if (!ui.input.value) hideSugg();
      paintLine();
    });
    // what one may be typing: worked out once for a text, as long as nothing happens in the story
    var said4 = { v: null, n: -1, list: [] };
    function suggest(v) {
      if (said4.v !== v || said4.n !== game.log.length) { said4 = { v: v, n: game.log.length, list: [] }; try { said4.list = game.suggest(pl, v) || []; } catch (x) { said4.list = []; } }
      return said4.list;
    }
    ui.input.addEventListener('focus', function () { paintLine(); renderSugg(); });
    ui.input.addEventListener('blur', function () { setTimeout(function () { if (!typingIn(ui.input)) hideSugg(); paintLine(); }, 160); });
    ui.input.addEventListener('keydown', function (ev) {
      var open = !ui.sugg.hidden && st.sugg.length;
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        if (open) {
          ev.preventDefault();
          var n = st.sugg.length;
          if (ev.key === 'ArrowDown') st.sa = st.sa + 1 >= n ? -1 : st.sa + 1;
          else st.sa = st.sa <= -1 ? n - 1 : st.sa - 1;
          paintSugg();
        } else if (st.hist.length) {
          ev.preventDefault();
          if (ev.key === 'ArrowUp') st.hi = st.hi < 0 ? st.hist.length - 1 : Math.max(0, st.hi - 1);
          else st.hi = st.hi < 0 ? -1 : st.hi + 1 >= st.hist.length ? -1 : st.hi + 1;
          ui.input.value = st.hi < 0 ? '' : st.hist[st.hi];
        }
      } else if (ev.key === 'Tab' && open) {
        ev.preventDefault();
        acceptSugg(st.sugg[st.sa >= 0 ? st.sa : 0], true);
      } else if (ev.key === 'Escape' && open) {
        ev.preventDefault(); ev.stopPropagation(); hideSugg();
      }
    });
    function renderSugg() {
      var v = ui.input.value;
      if (!v.trim() || !typingIn(ui.input)) { hideSugg(); return; }
      st.sugg = suggest(v).slice(0, st.thumb ? 8 : 12);   // the list scrolls: room for what you carry after what is here
      if (!st.sugg.length) { hideSugg(); return; }
      if (st.sa >= st.sugg.length) st.sa = -1;
      ui.sugg.innerHTML = st.sugg.map(function (s, i) {
        return '<button type="button" role="option" data-i="' + i + '" class="kp-sg is-' + esc(s.kind || 'word') + (s.at ? ' is-' + esc(s.at) : '') + (i === st.sa ? ' is-on' : '') + '"><span>' + esc(s.label) + '</span><span class="kp-sg-k">' + esc(s.at ? AT_NAME[s.at] : kindName(s.kind)) + '</span></button>';
      }).join('');
      ui.sugg.hidden = false; ui.sugg.scrollLeft = 0;
    }
    // a thing's place, by its suggestion: on you, here, or your partner's
    var AT_NAME = { mine: 'yours', here: 'here', theirs: 'theirs' };
    function kindName(k) { return { verb: 'verb', dir: 'way', place: 'place', npc: 'person', item: 'thing', feat: 'here', topic: 'topic', prep: '', partner: MANY ? 'player' : 'partner', clue: 'clue', room: 'place' }[k] || ''; }
    function paintSugg() { ui.sugg.querySelectorAll('.kp-sg').forEach(function (b, i) { b.classList.toggle('is-on', i === st.sa); }); }
    function hideSugg() { clearTimeout(suggT); ui.sugg.hidden = true; st.sa = -1; }
    ui.sugg.addEventListener('pointerdown', function (ev) { ev.preventDefault(); });
    ui.sugg.addEventListener('click', function (ev) {
      var b = ev.target.closest('.kp-sg'); if (!b) return;
      acceptSugg(st.sugg[+b.getAttribute('data-i')]);
    });
    // A suggestion that completes a command runs it; one that needs more (ends in a space) is inserted.
    function acceptSugg(s, insertOnly) {
      if (!s) return;
      var t = s.insert;
      if (insertOnly || /\s$/.test(t) || s.kind === 'verb') { ui.input.value = t; st.sa = -1; typeHere(); renderSugg(); return; }
      var r = game.parse(pl, t);
      if (r.ev || r.ui) { ui.input.value = ''; hideSugg(); submit(t); renderChips(); paintLine(); }
      else { ui.input.value = t + ' '; st.sa = -1; typeHere(); renderSugg(); }
    }

    // ---------------------------------------------------------- chips (quick actions)
    // What there is to ask somebody, in an order that stays for as long as the talk goes on: what has been asked only turns
    // pale where it is, and what comes up in the talk comes last. (The next time, what is still to ask is first again.)
    function topicChips(v) {
      var T = st.tops, by = {}, late = !!T && T.who === v.talking;
      if (!late) T = st.tops = { who: v.talking, keys: [], up: {} };
      v.topics.forEach(function (t) { by[t.key] = t; });
      [true, false].forEach(function (fresh) { v.topics.forEach(function (t) { if (!!t.fresh === fresh && T.keys.indexOf(t.key) < 0) { T.keys.push(t.key); if (late) T.up[t.key] = 1; } }); });
      return T.keys.filter(function (k) { return by[k]; }).map(function (k) { var t = by[k]; return { label: t.label, insert: 'ask about ' + t.label.toLowerCase(), kind: t.fresh ? 'topic' : 'topic-old', send: true, up: t.fresh && T.up[k] }; });
    }
    function renderChips() {
      if (S().ended) { ui.chips._html = ui.chips.innerHTML = ''; return; }
      hintLine(S().p[pl].talking);
      if (ui.input.value.trim()) return;
      var list = [];
      try { list = game.chips(pl) || []; } catch (x) { list = []; }
      // the picture has the ways out and the people, and the bar under it the hint and the rest of a talk
      var pic = !!(stage && stage.shown());
      if (pic) list = list.filter(function (c) { return c.kind !== 'dir' && c.kind !== 'npc' && c.kind !== 'item' && c.insert !== 'bye' && c.insert !== 'show ' && !(c.kind === 'feat' && /^(examine|look at|look in|x) /.test(c.insert)); });
      var s = S(), me = s.p[pl], Q = !MANY ? s.p[them] : near4().map(function (q) { return s.p[q.lane]; }).filter(function (q) { return q.talking && q.talking !== me.talking; })[0] || { joined: false };
      // Watch whoever your partner is questioning: that's how tells are caught.
      if (Q.joined && Q.room === me.room && Q.talking && Q.talking !== me.talking && me.watching !== Q.talking && story.npcs[Q.talking]) {
        list.splice(1, 0, { label: 'Watch ' + story.npcs[Q.talking].name, insert: 'watch ' + story.npcs[Q.talking].name.toLowerCase(), kind: 'watch', send: true });
      }
      if (s.mode === 'turns' && s.turn === pl && Q.joined) list.push({ label: 'Pass the turn', insert: 'pass', kind: 'verb', send: true });
      if (MANY && me.hold) seats.forEach(function (x) { if (x !== pl && s.p[x].joined && !s.p[x].hold) list.unshift({ label: 'Be ' + nameOf(x), insert: 'be ' + nameOf(x).toLowerCase(), kind: 'watch', send: true }); });
      if (both && me.hold) list.unshift({ label: 'Be ' + themName(), insert: 'be ' + themName().toLowerCase(), kind: 'watch', send: true });   // one of them holds it, the other does the rest
      if (!pic && me.talking && story.npcs[me.talking] && Q.talking !== me.talking && watchable(me.talking) === 1) list.unshift({ label: 'Watch ' + story.npcs[me.talking].name, insert: 'watch ' + story.npcs[me.talking].name.toLowerCase(), kind: 'watch', send: true });
      if (!pic) list.push({ label: 'Hint', insert: 'hint', kind: 'hint', send: true });
      var wv = game.view(pl);
      if (wv.talking) list = topicChips(wv).concat(list.filter(function (c) { return !/^topic/.test(c.kind); })); else st.tops = null;
      // while one types, how most of it begins
      if (el.classList.contains('is-typing') && !wv.talking) {
        ['Take', 'Open', 'Use'].concat(wv.npcs.length ? ['Talk to', 'Show'] : [], 'Go to', 'Search').forEach(function (w) { if (!list.some(function (c) { return c.label === w; })) list.push({ label: w, insert: w.toLowerCase() + ' ', kind: 'verb' }); });
      }
      var wp = wv.talking && wv.world ? wv.world.people[wv.talking] : null;
      var pill = wp && !pic ? '<button type="button" class="kp-chip kp-att-chip" data-att="1" title="' + esc(wp.known ? story.npcs[wv.talking].name + ' is ' + wp.word + ' toward you' : 'What does ' + story.npcs[wv.talking].name + ' make of you? Ask.') + '">' + gauge(wp.lvl, wp.known) + '<span>' + (wp.known ? esc(cap(wp.word)) : '?') + '</span></button>' : '';
      // what is in your hands, always in sight while there is anything: a tap opens the bag
      var held = wv.world && wv.world.load ? (wv.world.load.held || []).filter(function (id) { return story.items[id]; }) : [];
      if (held.length) {
        var hn = held.map(function (id) { return story.items[id].name; }), full = wv.world.load.hands >= wv.world.load.maxHands;
        pill = '<button type="button" class="kp-chip kp-hands-chip' + (full ? ' is-full' : '') + '" data-hands="1" title="' + esc('In your hands: ' + hn.join(', ')) + '" aria-label="' + esc('In your hands: ' + hn.join(', ') + '. Open the bag.') + '">' + icon('hand', 15) +
          '<span>' + esc(hn.map(function (n) { return n.length > 16 ? n.slice(0, 15) + '…' : n; }).join(' · ')) + '</span></button>' + pill;
      }
      // while someone is distracted (DISTRACT): whom, and a purple ring running down; a tap starts a TAKE
      var dv = wv.world && wv.world.dis, dleft = dv ? disLeft(dv) : null;
      if (dv && dleft !== false) {
        pill = '<button type="button" class="kp-chip kp-dis-chip' + (dv.deep ? ' is-deep' : '') + '" data-dis="1" data-until="' + (dv.until || 0) + '" data-ms="' + (dv.ms || 0) + '" style="--dis:' + (dv.until && dv.ms ? Math.max(0, Math.min(1, (dv.until - Date.now()) / dv.ms)).toFixed(3) : 1) + '" title="' + esc(listText(dv.names) + (dv.names.length > 1 ? ' are' : ' is') + ' looking the other way. Take something while it lasts.') + '" aria-label="' + esc(listText(dv.names) + ' distracted. Take something.') + '">' +
          '<span class="kp-dis-ring" aria-hidden="true"></span><span>' + esc(dv.names.length > 2 ? dv.names.length + ' people' : dv.names.join(' & ')) + '</span><b class="kp-dis-t">' + esc(dleft) + '</b></button>' + pill;
      }
      disTimer(!!(dv && dleft !== false && dv.until));
      var rq = wv.talking ? ridFor('by', wv.talking) : null;
      if (rq) pill += '<button type="button" class="kp-chip kp-ask-chip" data-ask="' + esc(rq.id) + '"><i>?</i><span>' + esc(rq.title) + '</span></button>';
      // what is here: a look round the room, a tap away
      if (!pic && game.world && game.around) pill += '<button type="button" class="kp-chip kp-here-chip" data-here="1" title="What’s here" aria-label="What’s here: the people and things around you">' + icon('eye', 15) + '<span>Here</span></button>';
      var html = pill + list.map(function (c, i) {
        return '<button type="button" class="kp-chip is-' + esc(c.kind || 'verb') + (c.up ? ' is-up' : '') + '" data-i="' + i + '" data-k="' + esc(c.insert) + '" title="' + esc(c.send ? 'Do it: ' + c.insert : 'Start typing: ' + c.insert) + '">' + esc(c.label) + '</button>';
      }).join('');
      ui.chips._list = list;
      ui.chips.classList.toggle('is-talk', !!wv.talking);
      // on a phone the row makes way for the words when it would only say "Look"
      ui.chips.parentNode.classList.toggle('is-bare', !pill && !list.some(function (c) { return c.insert !== 'look'; }));
      if (html === ui.chips._html) return;   // nothing changed: the row stays where it was scrolled
      // A row that only reorders (a topic asked goes to the back) slides into its new order.
      var was = {}, kept = 0;
      Array.prototype.forEach.call(ui.chips.querySelectorAll('.kp-chip[data-k]'), function (b) { was[b.getAttribute('data-k')] = b.getBoundingClientRect().left; });
      var had = ui.chips.querySelectorAll('.is-up').length, same = wv.talking && ui.chips._who === wv.talking, x0 = ui.chips.scrollLeft, y0 = ui.chips.scrollTop;
      ui.chips._html = html; ui.chips._who = wv.talking;
      ui.chips.innerHTML = html;
      requestAnimationFrame(moreChips);
      ui.chips.scrollLeft = same ? x0 : 0; ui.chips.scrollTop = same ? y0 : 0;
      var now = ui.chips.querySelectorAll('.kp-chip[data-k]'), up = ui.chips.querySelectorAll('.is-up');
      // something new to ask: it comes into view
      if (same && up.length > had) { var u = up[up.length - 1]; ui.chips.scrollTop = Math.max(0, u.offsetTop + u.offsetHeight - ui.chips.clientHeight + 4); ui.chips.scrollLeft = Math.max(0, u.offsetLeft + u.offsetWidth - ui.chips.clientWidth + 12); }
      Array.prototype.forEach.call(now, function (b) { if (was[b.getAttribute('data-k')] != null) kept++; });
      if (!now.length || kept < now.length / 2 || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
      Array.prototype.forEach.call(now, function (b) {
        var x = was[b.getAttribute('data-k')];
        if (x == null) { b.classList.add('is-new'); return; }
        var dx = x - b.getBoundingClientRect().left;
        if (Math.abs(dx) < 1) return;
        b.style.transition = 'none'; b.style.transform = 'translateX(' + Math.round(dx) + 'px)';
      });
      void ui.chips.offsetWidth;
      Array.prototype.forEach.call(now, function (b) {
        if (!b.style.transform) return;
        b.style.transition = 'transform .26s cubic-bezier(.2,.7,.2,1)'; b.style.transform = '';
        b.addEventListener('transitionend', function () { b.style.transition = ''; }, { once: true });
      });
    }
    function listText(xs) { return xs.length < 2 ? (xs[0] || '') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1]; }
    // what is left of a distraction: seconds by the clock, else moves; false once it is over
    function disLeft(dv) {
      if (!dv.until) return dv.left + (dv.left === 1 ? ' move' : ' moves');
      var ms = dv.until - Date.now();
      return ms <= 0 ? false : Math.ceil(ms / 1000) + 's';
    }
    // the ring and the seconds run down between commands; at the end the pill goes
    var disT = 0;
    function disTimer(on) {
      if (!on) { if (disT) { clearInterval(disT); disT = 0; } return; }
      if (disT) return;
      disT = setInterval(function () {
        var b = ui.chips.querySelector('.kp-dis-chip');
        if (!b || st.closed) { clearInterval(disT); disT = 0; return; }
        var until = +b.getAttribute('data-until'), ms = +b.getAttribute('data-ms') || 1, left = until - Date.now();
        if (left <= 0) { ui.chips._html = null; renderChips(); return; }
        b.style.setProperty('--dis', Math.max(0, Math.min(1, left / ms)).toFixed(3));
        var t = b.querySelector('.kp-dis-t'); if (t) t.textContent = Math.ceil(left / 1000) + 's';
      }, 250);
    }
    // more to ask about than there is room for: the last row in sight fades
    function moreChips() { var c = ui.chips; c.classList.toggle('is-more', c.scrollHeight - c.clientHeight - c.scrollTop > 6); }
    ui.chips.addEventListener('scroll', moreChips, { passive: true });
    if (window.ResizeObserver) { var chipRo = new ResizeObserver(moreChips); chipRo.observe(ui.chips); L.offs.push(function () { chipRo.disconnect(); }); }
    ui.chips.addEventListener('click', function (ev) {
      var b = ev.target.closest('.kp-chip'); if (!b) return;
      if (b.hasAttribute('data-dis')) { setInput('take '); return; }
      if (b.hasAttribute('data-ask')) { openRiddle(b.getAttribute('data-ask')); return; }
      if (b.hasAttribute('data-att')) { submit('ask about me'); renderChips(); return; }
      if (b.hasAttribute('data-hands')) { showPane('bag'); return; }
      if (b.hasAttribute('data-here')) { hereSheet(); return; }
      var c = (ui.chips._list || [])[+b.getAttribute('data-i')]; if (!c) return;
      if (c.send) { submit(c.insert); renderChips(); }
      else setInput(c.insert);
    });

    // ---------------------------------------------------------- the keys (keepers-keys.js)
    // On a phone most of it is tapped; the round button in the bar by the thumb brings up the line to type in,
    // with the built-in keys (shorter than the phone's, no suggestion bar, no emoji or microphone, and they never
    // shove the page), or with the phone's own. They stay up between commands, for as long as one types.
    var kb = { k: null, tucked: true, pref: prefs().keys, hard: false };
    function builtIn() { return kb.pref !== 'phone' && !!window.__KeepersKeys && st.thumb; }
    function keysOn(inp) { return !!(kb.k && kb.k.isTarget(inp)); }
    function typingIn(inp) { return keysOn(inp) || document.activeElement === inp || (kb.hard && inp === ui.input); }
    function chatIn() { return ui.pane._for === 'chat' && ui.pane._cur ? ui.pane._cur.querySelector('.kp-chat-form input') : null; }
    function sendForm(f) {
      if (!f) return;
      if (f.requestSubmit) f.requestSubmit();
      else f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    }
    // the line the keys type into, in the place of a box; on: that, or the box itself
    function keyLine(inp, on) {
      if (!inp || (!inp._line && !on)) return null;
      if (!inp._line) { inp._line = window.__KeepersKeys.line(inp); inp._line.onTap = function () { if (kb.tucked) { kb.tucked = false; syncKeys(); } }; }
      inp._line.use(on);
      return inp._line;
    }
    function syncKeys() {
      if (st.closed) return;
      var on = builtIn(), ci = chatIn(), a = keyLine(ui.input, on), b = keyLine(ci, on), t = null, o = null;
      manners(ui.input); manners(ci, true);
      if (on && st.story) { t = a; o = { label: 'Go', enter: function () { sendForm(ui.form); } }; }
      else if (on && st.pane === 'chat' && ci) { t = b; o = { label: 'Send', autoCap: true, enter: function () { sendForm(ci.form); } }; }
      if (t && !kb.k) kb.k = window.__KeepersKeys.mount(ui.kbd, { onHide: tuckKeys, haptics: keyPulse(), next: nextKeys });
      if (kb.k) { kb.k.target(t, o); kb.k.show(!!t && !kb.tucked); }
      el.classList.toggle('has-kbd', !!t && !kb.tucked);
      paintLine();
    }
    // While one types on a phone the rest of the foot makes room: what there is to ask or do is one row.
    function paintLine() {
      var up = st.story && (keysOn(ui.input) || document.activeElement === ui.input), c = el.classList;
      c.toggle('is-thumb', st.thumb);
      var was = c.contains('is-typing'), on = st.thumb && up;
      if (on === was) return;
      if (on && st.hold && logMax() - ui.log.scrollTop <= 26) st.hold = null;   // the end was in sight: with the keys up it still is
      c.toggle('is-typing', on);
      renderChips();
    }
    // what the line is for just now: whom one talks to
    function hintLine(who) {
      var t = who && story.npcs[who] ? 'Ask ' + story.npcs[who].name + ' about…' : 'What do you do?', i = ui.input;
      if (i.placeholder === t) return;
      i.placeholder = t;
      if (i._line) i._line.hint(t);
    }
    // A box for the phone's own keyboard is an ordinary one: with its corrections, its suggestions, and writing by
    // sliding over the keys. (Firefox leaves corrections out at autocorrect="off", Chrome suggestions at autocomplete="off".)
    function manners(inp, caps) {
      var own = st.touch && !builtIn(), set = function (n, k, v) { if (v == null) n.removeAttribute(k); else n.setAttribute(k, v); };
      if (!inp || inp._own === own) return;
      inp._own = own;
      set(inp, 'autocomplete', own ? null : 'off'); set(inp.form, 'autocomplete', own ? null : 'off');
      set(inp, 'autocorrect', own ? 'on' : 'off'); set(inp, 'spellcheck', own ? null : 'false');
      set(inp, 'autocapitalize', own && caps ? 'sentences' : 'none');
    }
    // which letters may come next, for a touch between two keys: by the words that go on from here
    function nextKeys(text, at, line) {
      if (line.input !== ui.input || at !== text.length || S().ended) return null;
      var v = text.toLowerCase(), words = suggest(text).map(function (s) { return String(s.insert).toLowerCase(); }).filter(function (w) { return w.lastIndexOf(v, 0) === 0; });
      return v ? window.__KeepersKeys.likely(words, v) : null;
    }
    function tuckKeys() {
      kb.tucked = true; kb.hard = false;
      var a = document.activeElement;
      if (a && el.contains(a) && /^(INPUT|TEXTAREA)$/.test(a.tagName)) a.blur();
      hideSugg();
      syncKeys();
    }
    // A keyboard of keys, beside a phone or a tablet: it types into the line too, which then has no need of the keys on the screen.
    // Where there are none, what is typed with nothing else to go to goes into the box. (The note behind the story never gets it.)
    function onHard(ev) {
      var a = document.activeElement;
      if (a && !el.contains(a) && a.closest && a.closest('.cm-editor')) { a.blur(); a = null; }
      if (st.closed || ev.defaultPrevented || !st.story || SH || ev.metaKey || ev.ctrlKey || ev.altKey || (a && a !== document.body && (takesText(a) || a.isContentEditable || (/^( |Enter)$/.test(ev.key) && el.contains(a) && a !== ui.input._line.el && a !== ui.log)))) return;
      var k = ev.key;
      if (!builtIn()) { if ((k.length === 1 && (k !== ' ' || ui.input.value)) || k === 'ArrowUp') ui.input.focus({ preventScroll: true }); return; }
      if (k === 'Enter') { if (!ui.input.value.trim()) return; sendForm(ui.form); }
      else if (k === 'Backspace' && ui.input.value) kb.k.type(null);
      else if (/^(ArrowUp|ArrowDown|Tab)$/.test(k) && (kb.hard || ui.input.value)) ui.input.dispatchEvent(new KeyboardEvent('keydown', { key: k, cancelable: true }));
      else if (/^Arrow(Left|Right)$/.test(k) && ui.input.value) ui.input._line.go(ui.input._line.at() + (k === 'ArrowLeft' ? -1 : 1));
      else if (k.length === 1 && (k !== ' ' || ui.input.value)) kb.k.type(k);
      else return;
      kb.hard = true;
      ev.preventDefault(); ev.stopPropagation();
      paintLine();
    }
    document.addEventListener('keydown', onHard);
    L.offs.push(function () { document.removeEventListener('keydown', onHard); });
    // in the chat, as in the story: a tap on what was said puts the keys away, scrolling through it doesn't
    ui.pane.addEventListener('click', function (ev) { if (!kb.tucked && builtIn() && ev.target.closest('.kp-chat-list') && !ev.target.closest('button, a, .kp-w')) tuckKeys(); });
    if (coarse) {
      var onCoarse = function () { measure(); renderNav(); if (stage) stage.layout(); };
      if (coarse.addEventListener) coarse.addEventListener('change', onCoarse); else if (coarse.addListener) coarse.addListener(onCoarse);
    }
    // With the phone's keyboard up, a tap on a button, a chip or the story
    // around it doesn't close it: the keyboard stays until it's dismissed.
    el.addEventListener('mousedown', function (ev) {
      if (!st.touch) return;
      var a = document.activeElement;
      if (!a || !el.contains(a) || !/^(INPUT|TEXTAREA)$/.test(a.tagName) || a.readOnly) return;
      var t = ev.target;
      if (!t.closest || t === a || t.closest('input, textarea, select, [contenteditable]')) return;
      if (!t.closest('.kp-story, .kp-pane.is-chat')) return;
      if (!a.closest('.kp-story, .kp-pane.is-chat')) return;
      if (t.closest('.kp-log, .kp-chat-list') && !t.closest('button, [data-do], .kp-w')) return;   // (the words can be selected, and copied)
      ev.preventDefault();
    }, true);

    // ---------------------------------------------------------- the compass
    // The ways out of the room, in the story's corner; tap one to go.
    var CDIR = { n: 'north', ne: 'northeast', e: 'east', se: 'southeast', s: 'south', sw: 'southwest', w: 'west', nw: 'northwest', u: 'up', d: 'down', in: 'in', out: 'out' };
    var CVEC = { n: [0, -1], ne: [0.7071, -0.7071], e: [1, 0], se: [0.7071, 0.7071], s: [0, 1], sw: [-0.7071, 0.7071], w: [-1, 0], nw: [-0.7071, -0.7071] };
    var CXTRA = [['u', 'Up'], ['d', 'Down'], ['in', 'In'], ['out', 'Out']];
    function compassSvg(by) {
      var f = function (n) { return Math.round(n * 100) / 100; };
      var out = '<svg class="kp-cp-rose" viewBox="-32 -32 64 64" width="64" height="64" aria-hidden="true">' +
        '<circle class="kp-cp-disc" r="30.5"/>';
      Object.keys(CVEC).forEach(function (d) {
        var v = CVEC[d], card = d.length === 1, R = card ? 21.5 : 16.5, w = card ? 5.2 : 4.2, m = card ? 8 : 7;
        var px = -v[1], py = v[0], x = by[d], cls = 'kp-cp-p' + (x ? (x.open ? ' is-go' : ' is-shut') : '');
        out += '<path class="' + cls + '" d="M' + f(v[0] * 2.5) + ' ' + f(v[1] * 2.5) +
          'L' + f(v[0] * m + px * w) + ' ' + f(v[1] * m + py * w) + 'L' + f(v[0] * R) + ' ' + f(v[1] * R) +
          'L' + f(v[0] * m - px * w) + ' ' + f(v[1] * m - py * w) + 'Z"/>';
      });
      ['n', 'e', 's', 'w'].forEach(function (d) {
        var v = CVEC[d], x = by[d];
        out += '<text class="kp-cp-l' + (x && x.open ? ' is-go' : '') + '" x="' + f(v[0] * 26.5) + '" y="' + f(v[1] * 26.5) + '">' + d.toUpperCase() + '</text>';
      });
      return out + '<circle class="kp-cp-hub" r="3.4"/></svg>';
    }
    function renderCompass() {
      var on = prefs().compass !== 'off', v = null;
      try { v = on ? game.view(pl) : null; } catch (x) { v = null; }
      var xs = (v && v.exits) || [];
      var sig = on ? xs.map(function (x) { return x.dir + (x.open ? '+' : '-') + (x.known ? x.name : ''); }).join('|') : '';
      if (ui.compass._sig === sig) return;
      ui.compass._sig = sig;
      if (!xs.length) { ui.compass.hidden = true; ui.compass.innerHTML = ''; return; }
      var by = {};
      xs.forEach(function (x) { by[x.dir] = x; });
      var tip = function (x) { return cap(CDIR[x.dir]) + ' — ' + (x.known ? x.name : 'somewhere new') + (x.open ? '' : ' (no way through yet)'); };
      // Tap targets: a wedge of the disc for each way out, and a pill for up, down, in and out.
      var hits = Object.keys(CVEC).filter(function (d) { return by[d]; }).map(function (d) {
        var a = Math.atan2(CVEC[d][1], CVEC[d][0]) * 180 / Math.PI;
        return '<button type="button" class="kp-cp-hit" data-dir="' + d + '" style="--a:' + Math.round(a + 90) + 'deg" title="' + esc(tip(by[d])) + '" aria-label="' + esc(tip(by[d])) + '"></button>';
      }).join('');
      var pills = CXTRA.filter(function (c) { return by[c[0]]; }).map(function (c) {
        var x = by[c[0]];
        return '<button type="button" class="kp-cp-x' + (x.open ? '' : ' is-shut') + '" data-dir="' + c[0] + '" title="' + esc(tip(x)) + '">' + c[1] + '</button>';
      }).join('');
      ui.compass.innerHTML = '<div class="kp-cp-face" role="group" aria-label="Ways out">' + compassSvg(by) + hits +
        '<button type="button" class="kp-cp-look" data-look="1" title="Look around" aria-label="Look around"></button></div>' +
        (pills ? '<div class="kp-cp-xs">' + pills + '</div>' : '');
      ui.compass.hidden = false;
    }
    // Small in its corner. With a finger, the first tap opens it up; then a tap on a way goes there.
    function compassOpen(on) { ui.compass.classList.toggle('is-open', !!on); }
    ui.compass.addEventListener('click', function (ev) {
      var touch = st.touch;
      if (touch && !ui.compass.classList.contains('is-open')) { compassOpen(true); return; }
      var b = ev.target.closest('button');
      compassOpen(false);
      if (!b) return;
      if (b.getAttribute('data-look')) { submit('look'); return; }
      var d = b.getAttribute('data-dir');
      if (d && CDIR[d]) submit('go ' + CDIR[d]);
    });
    el.addEventListener('pointerdown', function (ev) {
      if (ui.compass.classList.contains('is-open') && !(ev.target.closest && ev.target.closest('.kp-compass'))) compassOpen(false);
    }, true);

    // ---------------------------------------------------------- the stage: the room in a picture (keepers-stage.js)
    // What you have looked at or handled: the rest of what the story made is marked as new.
    var touch = { n: 0, at: {} };
    function touched(id) {
      var evs = game.events;
      if (touch.n > evs.length) touch = { n: 0, at: {} };
      for (; touch.n < evs.length; touch.n++) { var x = evs[touch.n]; if (x && x.by === pl) { if (x.o && x.o.id) touch.at[x.o.id] = 1; if (x.o2 && x.o2.id) touch.at[x.o2.id] = 1; } }
      return !!touch.at[id] || S().items[id] === pl;
    }
    // look at this very thing, whatever else goes by its name
    function examine(id) {
      var a = around(), t = a && a.by[id], it = story.items[id] || (story.features || {})[id]; if (!it) return;
      var nm = String((t && t.name) || it.name).toLowerCase(), r = game.parse(pl, 'examine ' + nm);
      if (r.ev && r.ev.o && r.ev.o.id === id) { submit('examine ' + nm); return; }
      submitEv({ type: 'act', v: 'examine', o: { t: story.items[id] ? 'item' : 'feat', id: id }, text: 'examine ' + nm });
    }
    // a tap on a thing: what the story says is done with it ("Open the fuse box"), else a look at it.
    // Where the evening's minutes count, a tap only ever looks.
    // (tap: 'look' for what moves the story on, a bed, a sleeper's cradle: you see it first, and the bar offers it)
    function tapThing(id) {
      var it = (story.features || {})[id] || story.items[id];
      if (it && it.chipCmd && it.tap !== 'look' && !story.evening) submit(it.chipCmd); else examine(id);
    }
    // what the bar under the picture offers for it: the things you reach for, the rest under More
    function dockActs(id) {
      var it = story.items[id], nm = String(it ? it.name : '').toLowerCase();
      if (it && S().items[id] === pl) {
        return itemActs(id).filter(function (a) { return /^(view|read|solve|cap|use|combine|wear|open|light|eat|drink|form|inside|fist|closely|examine)$/.test(a[0]); }).slice(0, 9).map(function (a) {
          if (a[0] === 'use' || a[0] === 'combine') return { label: a[1], aim: a[0], main: a[0] === 'use' };
          if (a[0] === 'view') return { label: a[1], main: true, run: function () { if (!openViewer(id, null)) { submit('read ' + nm); openViewer(id, null); } } };
          if (a[0] === 'cap' && !a[2]) return { label: a[1], run: function () { setInput(a[3]); } };
          return { label: a[1], cmd: a[2], main: a[0] === 'read' || a[0] === 'solve' };
        });
      }
      var a = around(), list = hereActs(id, a).filter(function (x) { return !/^(Touch|Smell) it$/.test(x[0]); }), look = list.shift();
      list = list.map(function (x) { return { label: x[0], cmd: x[1], main: !/^(Look closely|Search it|Sit on it|Close it|Put it out)$/.test(x[0]) }; });
      if (mine().length) list.push({ label: 'Use something on it…', aim: 'on' });
      if (look) list.push({ label: 'Look again', run: function () { examine(id); } });
      return list;
    }
    function mountStage() {
      var SG = window.__KeepersStage, box = $('.kp-stage'), SP = window.__KeepersSpots;
      if (!SG || !box) return null;
      return SG.mount(box, {
        story: story, set: SET, me: pl, them: them, many: MANY, section: $('.kp-story'), Scene: window.__KeepersScene || null, I: I,
        spots: SP ? function (set, room, picture) { return SP.get(set, room, picture); } : null,
        closeIds: SP && SP.closeIds ? SP.closeIds : null, close: SP && SP.close ? SP.close : null,
        esc: esc, icon: icon, rich: function (t) { return rich(t); }, goal: goalHtml, wide: function () { return st.wide; }, side: function () { return st.side; },
        pref: function (k) { return prefs()[k]; }, setPref: setPref, sfx: function (n) { sfx(n); },
        relayout: function () { el.classList.toggle('has-stage', !!stage && stage.shown()); follow(true); },
        bar: function () { return st.thumb && !st.side ? ui.dockbar : null; }, talks: function () { return st.thumb && !st.side; },
        view: function () { return game.view(pl); }, around: around, cond: function (c) { return game.cond(pl, c); }, mins: function () { return dialMins(null); }, dial: dialOf,
        fresh: function (n) { return S().ended ? 0 : game.fresh(pl, n); }, touched: touched,
        face: faceArt, art: tileArt, look: function (n, say) { var v = game.view(pl), w = v.world && v.world.people[n]; return w ? '<button type="button" class="kp-dk-mood' + (w.known ? '' : ' is-new') + '" data-dk="mood" title="' + esc(w.known ? story.npcs[n].name + ' is ' + w.word + ' toward you' : 'What does ' + story.npcs[n].name + ' make of you?') + '">' + gauge(w.lvl, w.known) + (say ? '<span>' + (w.known ? esc(cap(w.word)) : 'What do they make of you?') + '</span>' : '') + '</button>' : ''; },
        mood: function (n) { submit('ask ' + story.npcs[n].name.toLowerCase() + ' about me'); },
        watch: watchable,
        act: tapThing, acts: dockActs, say: function (c) { submit(c); }, go: function (d) { submit('go ' + CDIR[d]); }, talk: function (n) { submit('talk to ' + story.npcs[n].name.toLowerCase()); },
        mate: function () { mateTap(); }, mateName: function (x) { return MANY && x ? nameOf(x) : themName(); }, mateFace: mateFace, all: hereSheet,
        other: function () { if (MANY) return next4(); if (!both) return null; var g = goalNow(game.view(them).goals.filter(function (q) { return !q.done; })); return g ? { name: themName(), text: g.text } : null; }, goalNow: goalNow,
        more: function (id) { if (S().items[id] === pl) itemSheet(id); else hereThing(id); },
        hint: function () { submit('hint'); }, notes: function () { showPane('notes'); }, bag: mine,
        ask: ridFor, asked: openRiddle, coin: coinAt,
        clock: function () { var v = game.evening ? game.evening(pl) : null; return v ? { label: hourOf(v.now), title: 'The evening' } : null; }, clockTap: eveningSheet
      });
    }
    // a small picture of a thing, or '' when it has none of its own
    function tileArt(id, size) {
      var it = story.items[id];
      return ownKey(id) || picKey(id) || (it && it.art) ? thingArt(id, size) : (stage && stage.crop(id, size)) || ((story.features || {})[id] ? icon('eye', Math.round(size * 0.55)) : '');
    }
    // a face for one of the two people the player is: their picture (you_a, you_b), their drawing, else a letter in their color
    function pairFace(p, size) {
      var id = 'you_' + p.toLowerCase(), art = pair && pair[p].art;
      var mono = function () { return art && A && A.hasPortrait && A.hasPortrait(art, SET) ? A.portrait(art, { size: size, set: SET }) : '<span class="kp-sv-mono" style="background:' + colorVar(p) + ';font-size:' + Math.round(size * 0.42) + 'px">' + esc(nameOf(p).charAt(0).toUpperCase()) + '</span>'; };
      return (I && I.tag(faceKey(SET, id), size, 'kp-img-face', mono)) || mono();
    }
    // "switch", "be Magpie", "play as the other one" → which of the two, or null when it isn't about that
    function beWhom(text) {
      var m = /^(?:(?:switch|swap|change)(?: (?:places|sides|over))?(?: (?:to|with) (.+))?|(?:be|become|play|play as|turn into) (.+))$/i.exec(text.trim().replace(/[.!]+$/, ''));
      if (!m) return null;
      var w = (m[1] || m[2] || 'the other').toLowerCase().replace(/^the /, ''), is = function (p) { var n = nameOf(p).toLowerCase(); return n === w || n.split(' ').indexOf(w) >= 0; };
      if (MANY) {
        var as4 = function (p) { var q = (story.seats || {})[p] || {}; return [q.role, q.place, q.name].some(function (n) { n = String(n || '').toLowerCase().replace(/^the /, ''); return n && (n === w || n.split(' ').indexOf(w) >= 0); }); };
        var it = seats.filter(function (p) { return S().p[p].joined && (is(p) || as4(p)); })[0];
        return it || (/^(?:other|next)(?: one| person)?$/.test(w) ? seats[(seats.indexOf(pl) + 1) % seats.length] : w === 'me' || w === 'myself' ? pl : null);
      }
      return is(them) || /^other(?: one| person)?$|^partner$/.test(w) ? them : is(pl) || w === 'me' || w === 'myself' ? pl : null;
    }
    function turnOver(to) {
      if (!(both || MANY) || st.closed || !st.synced) return;
      if (MANY && (!ours(to) || to === pl || !S().p[to].joined)) return;
      purse().seen(MANY ? 'seats' : 'both', true);
      sfx('page');
      turnTo(e, story, game, { pane: st.pane, story: st.story, seen: seen, lane: MANY ? to : null, wire: W4 });
    }
    // nothing left to do in this part for now: the next of yours that has something, and what (a tap on it makes you them)
    function next4() {
      st.next4 = null;
      for (var i = 1; i < seats.length; i++) {
        var x = seats[(seats.indexOf(pl) + i) % seats.length], g = S().p[x].joined && goalNow(game.view(x).goals.filter(function (q) { return !q.done; }));
        if (g) { st.next4 = x; return { name: nameOf(x), text: g.text }; }
      }
      return null;
    }
    // the chat, with the line ready to type in (the phone's keyboard only comes up right in the tap that asked for it)
    function typeChat() {
      showPane('chat');
      var i = chatIn(); if (!i) return;
      if (builtIn()) { if (kb.tucked) { kb.tucked = false; syncKeys(); } return; }
      try { i.focus({ preventScroll: true }); } catch (x) { i.focus(); }
    }
    // just turned to: what has happened to them since is at the top of the page, and their face says who you are
    function turnedTo(had) {
      var canvas = el.querySelector('.kp-canvas');
      canvas.classList.add('is-turned-' + pl); setTimeout(function () { canvas.classList.remove('is-turned-' + pl); }, 320);
      if (had && had < seen[pl]) {
        var first = [].slice.call(ui.log.querySelectorAll('[data-mi]')).filter(function (n) { return +n.getAttribute('data-mi') >= had; })[0];
        if (first) { st.free = false; st.hold = { el: first, dy: 14 }; follow(true); }
      }
      popToast(h('div', 'kp-turned-t', (MANY ? SE.disc(story, pl, 'is-toast') : '<span class="kp-pair-f" style="--c:' + colorVar(pl) + '">' + pairFace(pl, 34) + '</span>') + '<b>' + esc(nameOf(pl)) + '</b>'), 1500);
    }
    // the two of them at the top: the one you are is lit, and a tap makes you the other
    function renderPair() {
      var box = el.querySelector('.kp-pair'); if (!box) return;
      var v = game.view(pl), html = ['A', 'B'].map(function (p) {
        var on = p === pl, news = on ? 0 : news4(p);
        return '<button type="button" class="kp-pair-b' + (on ? ' is-on' : '') + '" style="--c:' + colorVar(p) + '" data-a="' + (on ? 'who' : 'mate') + '" aria-pressed="' + on + '" title="' + esc(on ? 'You are ' + nameOf(p) : 'Be ' + nameOf(p)) + '" aria-label="' + esc(on ? 'You are ' + nameOf(p) : 'Be ' + nameOf(p) + ', ' + v.partner.roomName) + '">' +
          '<span class="kp-pair-f">' + pairFace(p, 30) + '</span><span class="kp-pair-t"><b>' + esc(nameOf(p)) + '</b><span>' + esc(on ? v.roomName : v.partner.same ? 'here with you' : v.partner.roomName) + '</span></span>' +
          (news ? '<i class="kp-badge">' + Math.min(9, news) + '</i>' : '') + '</button>';
      }).join('');
      if (st.coach && !S().ended) html += '<span class="kp-pair-tip">Tap to be ' + esc(themName()) + '</span>';
      if (box._html !== html) { box._html = html; box.innerHTML = html; }
    }
    // things said or shown to the other of the two since you were last them
    function news4(p) { return game.msgsFor(p).slice(seen[p] || 0).filter(function (m) { return m.k === 'npc' || m.k === 'tell' || m.k === 'narr' || m.k === 'clue'; }).length; }
    // your partner: a story that plays them itself says whose face (S.bot.face); a friend is a letter
    function mateFace(size) {
      if (MANY) return SE.disc(story, st.next4 || others()[0] || them);
      if (both) return pairFace(them, size);
      var id = botFace, mono = '<span class="kp-sv-mono" style="background:' + colorVar(them) + ';font-size:' + Math.round(size * 0.42) + 'px">' + esc((themName() || '?').charAt(0).toUpperCase()) + '</span>';
      var drawn = function () { return id && A && A.hasPortrait && A.hasPortrait(id, SET) ? A.portrait(id, { size: size, set: SET }) : mono; };
      return (id && I && I.tag(faceKey(SET, id), size, 'kp-img-face', drawn)) || drawn();
    }
    // A goal, with what it says to do there to tap, as long as it would work where you stand
    function goalHtml(text) { return rich(text, canDo); }
    // of the goals still open, the one to be about now: as a rule the first, in some stories the last
    function goalNow(open) { return open[story.goalNow === 'last' ? open.length - 1 : 0] || null; }
    function canDo(c) { var r = null; try { r = game.parse(pl, c); } catch (x) { /* it can't */ } return !!r && !!(r.ev || r.ui); }
    // Can you watch this person's face as they answer? 0: no; 1: yes; 2: you are. (Alone you can where the story
    // lets you; with a partner, while the two of you stand together, and one of you asks.)
    function watchable(n) { var s = S(); return !(story.selfWatch || (MANY ? near4().length : s.p[them].joined && game.view(pl).partner.same)) ? 0 : s.p[pl].watching === n ? 2 : 1; }
    function mateTap() { if (MANY) { if (st.next4) turnOver(st.next4); } else if (both) turnOver(); else if (ui.mate) ui.mate.click(); }
    function renderStage() {
      if (!stage) stage = mountStage();
      if (!stage) return;
      stage.render();
      el.classList.toggle('has-stage', stage.shown());
    }

    // ---------------------------------------------------------- header, banners, nav
    // the row of everybody (keepers-seats.js)
    var host4 = !MANY ? null : {
      story: story, lanes: LANES, EMOTES: EMOTES, away: U('partnerAway', 'away'), me: function () { return pl; }, mine: function () { return seats; }, view: function () { return game.view(pl); }, name: nameOf,
      pres: function (x) { return (sess.pres || {})[x] || { on: !!e.local, at: 0 }; }, online: function () { return !e.local && st.status === 'online' && st.synced; }, news: news4, tip: function () { return st.coach && !S().ended; },
      turn: turnOver, take: takeSeat, invite: function () { shareLink(e); }, send: send, path: function (room) { return game.path(pl, room); }, go: function (room, name) { send({ type: 'go', to: room, text: 'go to ' + name.toLowerCase() }); showStory(); },
      aim: function (what, x) { if (stage && stage.shown()) { showStory(); stage.aim(what, '@' + x); } else showPane('bag'); }, chat: function () { showPane('chat'); }, canChat: talks,
      canPass: function (x) { return takers().some(function (q) { return q.lane === x; }); }, canShow: function () { return lookers(); }, free: function () { return !e.local && !st.gone && LANES.some(function (x) { return !S().p[x].joined; }); }
    };
    var strip = MANY ? SE.strip(KIT, $('.kp-seats'), host4) : null;
    // A chapter as this player has it: with several players its name and its date can be different for each.
    function chap(n) {
      var c = (story.chapters || [])[n], mine4 = function (x) { return x && typeof x === 'object' ? (x[pl] != null ? x[pl] : x.any) : x; };
      return c ? { title: mine4(c.title) || '', sub: mine4(c.sub) || '', music: c.music, time: c.time } : null;
    }
    function renderTop() {
      if (both) renderPair();
      if (MANY && strip) strip.draw();
      var v = game.view(pl), s = S();
      el.classList.toggle('is-told', !!s.ended);
      var c = chap(s.ch);
      ui.ch.textContent = c ? (s.ch ? 'Chapter ' + s.ch + ' · ' : '') + c.title : '';
      ui.rn.textContent = v.roomName;
      renderWx(v.world);
      var Q = s.p[them], p = st.partner;
      if (!MANY) {
      var line = !Q.joined ? 'not here yet' : (!p.on && st.status === 'online' && st.synced) ? U('partnerAway', 'out of reach') + (p.at ? ' · ' + ago(p.at) : '') : v.partner.same ? 'here with you' : v.partner.roomName;
      ui.mate.querySelector('.kp-mate-n').textContent = Q.joined ? Q.name : 'Your partner';
      if (botFace && Q.joined && !ui.mate.classList.contains('has-face')) { ui.mate.classList.add('has-face'); ui.mate.querySelector('.kp-mate-dot').innerHTML = mateFace(28); }
      ui.mate.querySelector('.kp-mate-s').textContent = line;
      var says = (Q.joined ? Q.name : 'Your partner') + ', ' + line; if (ui.mate.title !== says) { ui.mate.title = says; ui.mate.setAttribute('aria-label', says); }
      ui.mate.classList.toggle('is-away', !Q.joined || !p.on);
      ui.mate.classList.toggle('is-here', !!v.partner.same && Q.joined);
      }
      var nt = st.status === 'online' ? 'Connected' : st.status === 'offline' ? U('offlineDot', 'No connection. Your moves are kept and sent later.') : 'Connecting…';
      ui.net.className = 'kp-net is-' + st.status + (sess.pendingCount() ? ' is-pending' : '');
      ui.net.hidden = st.status === 'online' && !sess.pendingCount();
      ui.net.title = nt + (sess.pendingCount() ? ' (' + sess.pendingCount() + ' waiting to send)' : '');
    }
    function renderBanners() {
      var s = S(), out = [], Q = s.p[them];
      if (st.gone) out.push('<div class="kp-ban is-neg">The host has ended this story. <button type="button" class="kp-btn is-sm" data-b="lobby">Back to your stories</button></div>');
      else {
        if (st.status === 'offline' && st.synced) out.push('<div class="kp-ban is-hush"><span>' + esc(U('offlineBanner', 'No connection. Keep playing; {them} will catch up when it comes back.')).replace(/\{them\}/g, esc(MANY || Q.joined ? themName() : 'your partner')) + '</span></div>');
        if (MANY && !s.ended) banners4(out, s);
        if (!MANY && pl === 'A' && !Q.joined && st.synced && !solo && !e.local) out.push('<div class="kp-ban">Waiting for ' + esc(U('partnerRole', 'your partner')) + '. <button type="button" class="kp-btn is-sm" data-b="invite">' + icon('link', 14) + ' Copy invite link</button></div>');
        if (s.mode === 'turns' && Q.joined && !s.ended) {
          out.push(s.turn === pl ? '<div class="kp-ban is-turn">Your turn · ' + s.turnLeft + ' action' + (s.turnLeft === 1 ? '' : 's') + ' left <button type="button" class="kp-btn is-sm" data-b="pass">Pass</button></div>'
            : '<div class="kp-ban">' + esc(themName()) + '’s turn — you can still look, examine and talk.</div>');
        }
        var acc = story.accuse;
        if (acc && !s.accuse[myVoice()] && (!acc.if || game.cond(pl, acc.if))) out.push('<div class="kp-ban is-accent">' + esc(U('accuseBanner', 'Time to name who did it.')) + ' <button type="button" class="kp-btn is-sm is-commit" data-b="accuse">' + esc(U('accuseButton', 'Make your accusation')) + '</button></div>');
        var ch = story.choices;
        if (ch && MANY && !s.ended && (!ch.if || game.cond(pl, ch.if))) out.push('<div class="kp-ban is-accent">' + esc(ch.title || 'Decide') + (s.choice[myVoice()] ? ' <span class="kp-small">' + esc(unsaid4()) + '</span>' : '') + ' <button type="button" class="kp-btn is-sm is-commit" data-b="choose">' + (s.choice[myVoice()] ? 'Change' : 'Decide') + '</button></div>');
        else if (ch && !s.ended && (!ch.if || game.cond(pl, ch.if))) {
          out.push('<div class="kp-ban is-accent">' + esc(ch.title || 'Decide') + (s.choice[pl] && !solo ? ' <span class="kp-small">You’ve signed; ' + esc(themName()) + (s.choice[them] ? ' signed for something else.' : ' hasn’t yet.') + '</span>' : '') + ' <button type="button" class="kp-btn is-sm is-commit" data-b="choose">' + (s.choice[pl] ? 'Change' : 'Decide') + '</button></div>');
        }
        if (s.ended) out.push('<div class="kp-ban is-accent">' + esc(U('told', 'The story is told.')) + ' <button type="button" class="kp-btn is-sm" data-b="end">' + esc(U('endButton', 'The epilogue')) + '</button></div>');
      }
      var html = out.join('');
      if (ui.banners._html !== html) { ui.banners.innerHTML = html; ui.banners._html = html; placeToasts(); }
    }
    // three or four: which parts are still free; and what the story waits for, and for whom (story.gather)
    function banners4(out, s) {
      var open = LANES.filter(function (x) { return !s.p[x].joined; }), ga = game.view(pl).gather;
      if (open.length && st.synced && s.p[pl].joined) out.push('<div class="kp-ban is-free"><span>Still free: ' + esc(SE.names(open.map(nameOf))) + '.</span><span class="kp-ban-b"><button type="button" class="kp-btn is-sm" data-b="invite">' + icon('link', 14) + ' Invite link</button>' +
        (open.length > 1 ? '<button type="button" class="kp-btn is-sm" data-b="table">Play one too…</button>' : '<button type="button" class="kp-btn is-sm" data-b="take" data-v="' + open[0] + '">Play it too</button>') + '</span></div>');
      if (ga && ga.done.length && ga.left.length && !open.length) {
        var me = ga.left.indexOf(pl) >= 0, own = ga.left.filter(function (x) { return x !== pl && ours(x); });
        out.push('<div class="kp-ban is-gather"><span><b>' + esc(ga.label) + '</b> ' + esc(me ? (ga.left.length === 1 ? 'Only you are left.' : ga.hint || '') : 'Waiting for ' + SE.names(ga.left.map(nameOf)) + '.') + '</span>' + (!me && own.length ? ' <button type="button" class="kp-btn is-sm" data-b="turn" data-v="' + own[0] + '">Be ' + esc(nameOf(own[0])) + '</button>' : '') + '</div>');
      }
    }
    function unsaid4() { var s = S(), v = LANES.filter(function (x) { return s.p[x].joined && !s.p[x].co; }), left = v.filter(function (x) { return !s.choice[x]; }); return left.length ? 'Still to decide: ' + SE.names(left.map(nameOf)) + '.' : 'You don’t agree yet.'; }
    ui.banners.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-b]'); if (!b) return;
      var a = b.getAttribute('data-b');
      if (a === 'take') takeSeat(b.getAttribute('data-v'));
      if (a === 'turn') turnOver(b.getAttribute('data-v'));
      if (a === 'table') SE.table(KIT, host4);
      if (a === 'invite') shareLink(e);
      if (a === 'pass') send({ type: 'pass' });
      if (a === 'accuse') openAccuse();
      if (a === 'choose') openChoice();
      if (a === 'end') openEnd();
      if (a === 'lobby') openLobby();
    });
    function renderNav() {
      var items = NAV.filter(function (n) { return !(st.wide && n[0] === 'story') && !((solo || both || (MANY && !talks() && !st.chatted)) && n[0] === 'chat'); });
      if (MANY && talks()) st.chatted = true;   // (once there, it stays)
      var cur = st.wide ? st.pane : (st.story ? 'story' : st.pane);
      var html = items.map(function (n) {
        var badge = n[0] === 'chat' && st.unread ? '<span class="kp-badge">' + Math.min(9, st.unread) + '</span>' : (st.pulse[n[0]] ? '<span class="kp-dotb"></span>' : '');
        return '<button type="button" data-tab="' + n[0] + '" class="' + (cur === n[0] ? 'is-on' : '') + (st.pulse[n[0]] ? ' is-pulse' : '') + '" aria-label="' + n[2] + '">' + (n[1].charAt(0) === '<' ? n[1] : icon(n[1], 20)) + '<span>' + n[2] + '</span>' + badge + '</button>';
      }).join('');
      var target = st.wide ? ui.tabs : ui.nav;
      (st.wide ? ui.nav : ui.tabs).innerHTML = '';
      target.innerHTML = html;
      el.classList.toggle('is-wide', st.wide); el.classList.toggle('is-side', !!st.side);
      el.classList.toggle('is-pane', !st.wide && !st.story);
      el.setAttribute('data-pane', st.pane || '');
      syncKeys();
    }
    function navClick(ev) {
      var b = ev.target.closest('[data-tab]'); if (!b) return;
      var t = b.getAttribute('data-tab');
      if (t === 'story') showStory(); else showPane(t);
    }
    ui.nav.addEventListener('click', navClick);
    ui.tabs.addEventListener('click', navClick);
    function showStory() {
      if (st.wide || st.story) return;
      st.story = true;
      delete st.pulse.story;
      renderNav();
      st.free = false;
      follow(true);
    }
    function showPane(p) {
      st.pane = p; st.story = false;
      delete st.pulse[p];
      if (p === 'chat') { st.unread = 0; dropToasts('.kp-saidmsg'); }   // its notes are done with once it is open
      renderNav();
      renderPane();
    }
    function paneVisible(p) { return st.pane === p && (st.wide || !st.story); }
    // the case board, at one of its cards
    function boardOf() { return ui.pane._for === 'board' && ui.pane._cur ? ui.pane._cur._mod : null; }
    function showCard(id) {
      if (!paneVisible('board')) showPane('board');
      var b = boardOf();
      if (b && b.show) b.show(id);
    }
    function pulse(p) {
      if (paneVisible(p)) return;
      st.pulse[p] = 1;
      renderNav();
    }
    if (mq) {
      var onMq = function () { measure(); if (st.wide && !st.pane) st.pane = 'map'; if (!st.wide) st.story = true; renderNav(); renderPane(); if (stage) stage.layout(); };
      [mq, mqLow].forEach(function (q) { if (q.addEventListener) q.addEventListener('change', onMq); else q.addListener(onMq); });
    }

    // ---------------------------------------------------------- refresh after any change
    function refresh() {
      if (st.refreshQ || st.closed) return;
      st.refreshQ = true;
      requestAnimationFrame(function () {
        st.refreshQ = false;
        if (st.closed) return;
        mysteryNews(); renderTop(); renderBanners(); renderStage(); renderChips(); renderNav(); renderCompass();
        // "Read it" lasts as long as the look does
        el.querySelectorAll('[data-read]').forEach(function (b) { b.hidden = !canRead(b.getAttribute('data-read')); });
        if (!st.wide && st.story) { /* pane hidden */ } else renderPane();
        if (SH && SH.o.live) SH.o.live();
        soundscape();
        autoOpen();
        var now = Date.now();
        if (now - st.lastPatch > 4000) {
          st.lastPatch = now;
          var s = S();
          if (e.local) noteLocal(s);
          else if (MANY) { if (s.p[pl].joined) patchGame(e.id, { last: s.t || now, ch: s.ch, mate: SE.names(friends().map(nameOf)), me: s.p[pl].name, role: pl, ended: !!s.ended }); }
          else patchGame(e.id, { last: s.t || now, ch: s.ch, mate: s.p[them].joined ? s.p[them].name : '', me: s.p[pl].name, ended: !!s.ended });
        }
      });
    }
    function soundscape() {
      var s = S(), c = chap(s.ch) || {};
      var rm = story.rooms[s.p[pl].room] || {};
      var acc = story.accuse, finale = acc && acc.if && game.cond(pl, acc.if) && !(MANY ? LANES.every(function (x) { return !s.p[x].joined || s.p[x].co || s.accuse[x]; }) : s.accuse && s.accuse.A && s.accuse.B);
      var theme = s.ended ? 'epilogue' : finale ? 'finale' : (MANY ? !s.p[pl].joined : pl === 'B' && !s.p.B.joined) ? 'title' : (c.music || 'village');
      var amb = rm.amb || (c.time === 'night' ? 'night' : null);
      music(theme, amb);
    }
    function autoOpen() {
      var s = S(), ch = story.choices;
      if (ch && !st.shown.choice && !s.ended && (!ch.if || game.cond(pl, ch.if)) && !s.choice[myVoice()] && !SH) { st.shown.choice = 1; setTimeout(openChoice, 2500); }
    }

    // ---------------------------------------------------------- panes
    function renderPane() {
      if (!st.pane) return;
      var p0 = ui.pane;
      if (p0._for !== st.pane || !p0._cur) {
        if (p0._cur && p0._cur._mod) { try { p0._cur._mod.destroy(); } catch (x) { /* ignore */ } p0._cur._mod = null; }
        p0.innerHTML = ''; p0._for = st.pane; p0.className = 'kp-pane is-' + st.pane; p0._cur = p0.appendChild(h('div', 'kp-pane-in'));
      }
      var p = p0._cur;
      if (st.pane === 'map') renderMap(p);
      else if (st.pane === 'bag') renderBag(p);
      else if (st.pane === 'board') renderBoard(p);
      else if (st.pane === 'notes') renderNotes(p);
      else if (st.pane === 'chat') renderChat(p);
      else if (st.pane === 'tools') renderTools(p);
      if (st.pane === 'chat') syncKeys();
    }

    // ---- the photographs and postcards (keepers-pics.js): under the words that describe them, in the viewer, and in the image editor
    // A photograph of the open world's (keepers-world-<id>.js) has no drawing: it is shown once its
    // painted file (img/<story>/pictures/<id>) is there, as it is
    var worldPics = {};
    function picOf(id) {
      var P = window.__KeepersPics;
      try {
        var pc = P && id ? P.get(story.id, id, I && P.fileOf(story.id, id) ? I.data(I.picture(story.id, P.fileOf(story.id, id))) : null) : null;
        if (pc || !id || !I) return pc;
        var it = story.items[id] || (story.features || {})[id], k = it && it.w && I.picture(story.id, id), d = k && I.has(k) ? I.data(k) : null;
        if (!d) { if (k && I.has(k)) I.warm(k); return null; }
        return worldPics[id] || (worldPics[id] = { title: it.name.charAt(0).toUpperCase() + it.name.slice(1), w: 480, h: 360,
          svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 360" width="480" height="360"><image href="' + d + '" width="480" height="360" preserveAspectRatio="xMidYMid slice"/></svg>' });
      } catch (x) { return null; }
    }
    function picUri(pc) { return pc.uri || (pc.uri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(pc.svg)); }
    function picBtn(id) {
      var pc = picOf(id);
      return pc ? '<button type="button" class="kp-pic" data-do="pic" data-v="' + esc(id) + '" aria-label="Look at ' + esc(pc.title) + '" title="Look at it"><img alt="" draggable="false" src="' + esc(picUri(pc)) + '"></button>' : '';
    }
    // the picture of a moment (the inside of the tin, the last of the tea), small at the end of its line
    function momentBtn(keys) {
      var k = I && I.moment && keys ? I.moment(SET, keys) : null;
      if (!k) return '';
      var p = k.split('/'), id = p[2], base = Object.keys(story.items).filter(function (x) { return id === x || (id.indexOf(x) === 0 && id.charAt(x.length) === '_'); }).sort(function (a, b) { return b.length - a.length; })[0];
      var t = viewTitle(base, base ? id.slice(base.length + 1) : '', p[1]);
      return '<button type="button" class="kp-pic' + (p[1] === 'things' ? ' is-thing' : '') + '" data-do="tview" data-v="' + esc(k) + '" data-t="' + esc(t) + '"' + (base ? ' data-id="' + esc(base) + '"' : '') + ' aria-label="Look at ' + esc(t) + '" title="Look at it"><img alt="" draggable="false" src="' + esc(I.url(k)) + '"></button>';
    }
    // a thing looked at: its painted picture as it is now (lit, open, spent …), under what is said of it
    // (got: what you had from it only then: the words, and so the picture, are of before that)
    function thingBtn(id, got) {
      var k = thingOf(id) ? ownKey(id, got) : null;
      if (!k) return '';
      var t = viewTitle(id, '', 'things');
      return '<button type="button" class="kp-pic is-thing is-look" data-do="tview" data-v="' + esc(k) + '" data-t="' + esc(t) + '" data-id="' + esc(id) + '" aria-label="Look at ' + esc(t) + '" title="Look at it">' + dialed(I.tag(k, 240, 'kp-look-img'), k, id) + '</button>';
    }
    // what a closer look is called: one of them, a part of it, the inside …
    function viewTitle(id, v, kind) {
      var it = thingOf(id), name = it ? String(it.name).replace(/^(a|an|some|the|one|two|three|four|five|six) /i, '') : '';
      var nm = cap(name), group = it && (it.many || / of /.test(name)), each = name.replace(/^.* of /, '');
      if (!it) return 'A closer look';
      if (kind === 'pictures' && v === 'back') return nm + ', the back';
      if (v === 'single') return group ? 'One of the ' + each : 'From the ' + name;
      if (v === 'unwrapped') return group ? 'One of the ' + each + ', unwrapped' : nm + ', unwrapped';
      if (/^single_[a-z_]+$/.test(v)) return cap(v.slice(7).replace(/_/g, ' ')) + ', from the ' + name;
      if (v === 'inside') return 'Inside the ' + name;
      if (/^inside_[a-z_]+$/.test(v)) return 'Inside the ' + v.slice(7).replace(/_/g, ' ') + ', from the ' + name;
      if (/^[a-z_]+_back$/.test(v)) return cap(v.slice(0, -5).replace(/_/g, ' ')) + ', the back';
      return nm;
    }
    // a closer look, large: a thing's other view
    // o: { id: the thing it is of (a magnifier on it examines that), back: what a close goes back to }
    function viewThing(k, title, from, o) {
      if (!I || !I.has(k)) return;
      o = o || {};
      var body = h('div', 'kp-view'), left = false;
      var th = k.split('/')[1] === 'things' ? ' is-thing' : '';
      body.innerHTML = '<div class="kp-view-zoom' + th + '">' + dialed('<img class="kp-view-img' + th + '" alt="' + esc(title || '') + '" draggable="false" src="' + esc(I.url(k)) + '">', k, o.id) + '</div>';
      zoomPan(body.firstChild);
      var va = o.id ? viewActs(o.id) : [], foot = va.length ? h('div', 'kp-row-btns', actsRow(va)) : null;
      var sh = openSheet({ cls: 'is-viewer', title: title || 'A closer look', body: body, foot: foot, onClose: function (how) {
        if (how === 'user' && o.back && !left) { setTimeout(o.back, 0); return; }
        if (from && from.isConnected) { try { from.focus({ preventScroll: true }); } catch (x) { /* ignore */ } }
      } });
      if (!sh) return;
      if (o.id) {
        examineBtn(body.firstChild, o.id, function () { left = true; sh.close(); });
        takeBtn(body.firstChild, o.id, function () { left = true; sh.close(); });
      }
      if (foot) foot.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-va]'); if (!b) return;
        left = true; sh.close(); submit(va[+b.getAttribute('data-va')][1]); showStory();
      });
      var dlg = sh.wrap.querySelector('.kp-sheet');
      dlg.setAttribute('aria-label', title || 'A closer look'); dlg.setAttribute('aria-modal', 'true');
      setTimeout(function () { var x = sh.wrap.querySelector('.kp-sheet-head [data-a="x"]'); if (SH === sh && x) x.focus({ preventScroll: true }); }, 30);
    }
    // The other ways to see a thing, as buttons under its picture: its puzzle (the Gazette's crossword),
    // its back, its inside, what is written on it, a search of it. [label, command]. `skip`: what the
    // viewer already does itself ({ flip, read }).
    function viewActs(id, skip) {
      var it = story.items[id] || (story.features || {})[id]; if (!it) return [];
      skip = skip || {};
      var nm = String(it.name).toLowerCase(), th = worldThing(id), s = S(), out = [];
      var vs = it.verbs || (th && th.o && th.o.verbs) || {};
      var pa = game.puzzleAct ? game.puzzleAct(id) : null;
      if (pa) out.push(pa);
      var mine = s.items[id] === pl, paper = th ? th.cls === 'Readable' || th.cls === 'Picture' || /^(card|paper)$/.test(th.o.of || '') : !!story.items[id] && kindOf(id, []) === 'paper';
      // a back that is only its puzzle (the Gazette's crossword) is the puzzle's button, not a second one
      if (!skip.flip && !it.part && !(pa && JSON.stringify(vs.turn || '').indexOf('puzzle:') >= 0) && (vs.turn || (paper && (mine || (th && th.portable))))) out.push(['Turn it over', 'turn over ' + nm]);
      if (th && th.holds) {
        var open = typeof th.isOpen !== 'function' || th.isOpen(s);
        if (open) out.push(['Look inside', 'look in ' + nm]);
        else if (th.lidded) out.push(['Open it', 'open ' + nm]);
      }
      if (vs.search) out.push(['Search it', 'search ' + nm]);
      if (!skip.read && th && th.cls === 'Readable') out.push(['Read it', 'read ' + nm]);
      return out;
    }
    function actsRow(acts) { return acts.map(function (a, i) { return '<button type="button" class="kp-btn is-sm" data-va="' + i + '">' + esc(a[0]) + '</button>'; }).join(''); }
    // a magnifier on a picture made large: examine the thing, and back to the story to hear it
    var LOOK_IC = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/></svg>';
    function examineBtn(box, id, leave) {
      var it = story.items[id] || (story.features || {})[id];
      if (!box || !it || box.querySelector('.kp-view-x')) return;
      var nm = String(it.name).toLowerCase(), b = h('button', 'kp-view-x', LOOK_IC);
      b.type = 'button'; b.setAttribute('aria-label', 'Examine the ' + nm); b.title = 'Examine it';
      b.addEventListener('click', function (e) { e.stopPropagation(); leave(); submit('examine ' + nm); showStory(); });
      box.appendChild(b);
    }
    // a hand beside it, for a thing lying here that you could carry off: take it
    var TAKE_IC = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11"/><path d="M11 10.5V4a1.5 1.5 0 0 1 3 0v6.5"/><path d="M14 10.5V5.5a1.5 1.5 0 0 1 3 0V13"/><path d="M8 11.5a1.5 1.5 0 0 0-3 0V14a7 7 0 0 0 7 7h1a6 6 0 0 0 4-1.6c.8-.8 1.3-2 1.3-3.2V8.5a1.5 1.5 0 0 0-3 0"/></svg>';
    function canTakeHere(id) {
      var it = story.items[id], s = S(), at = s.items[id];
      if (!it || at == null || at === pl || String(at).indexOf('npc:') === 0 || (MANY ? LANES.indexOf(at) >= 0 : at === them)) return false;
      var a = around(); if (!a || !a.by[id]) return false;
      var th = worldThing(id);
      if (th ? !th.plot && (!th.portable || th.o.take === false) : it.scenery) return false;
      return true;
    }
    function takeBtn(box, id, leave) {
      var it = story.items[id];
      if (!box || !it || box.querySelector('.kp-view-take') || !canTakeHere(id)) return;
      var nm = String(it.name).toLowerCase(), b = h('button', 'kp-view-take', TAKE_IC);
      b.type = 'button'; b.setAttribute('aria-label', 'Take the ' + nm); b.title = 'Take it';
      b.addEventListener('click', function (e) { e.stopPropagation(); leave(); submit('take ' + nm); showStory(); });
      box.appendChild(b);
    }
    function editPic(id) {
      if (!picOf(id)) return;
      showPane('tools');
      var mod = ui.pane._cur && ui.pane._cur._mod;
      if (mod && mod.open) mod.open('image', 'pic:' + id);
    }
    // its painted file, when it has one (a photograph of the open world has nothing else)
    function picKey(id) {
      var P = window.__KeepersPics, it = story.items[id] || (story.features || {})[id];
      if (!I || !it) return null;
      var f = P && P.fileOf(story.id, id), k = f ? I.picture(story.id, f) : it.w ? I.picture(story.id, id) : null;
      if (k && I.has(k)) return k;
      // a card or a photograph of the open world, painted front and back as a thing: looked at as a picture
      var t = it.w && I.thing ? I.thing(story.id, id) : null, th = t ? worldThing(id) : null;
      return th && (th.cls === 'Picture' || /^(card|paper)$/.test(th.o.of || '')) && I.has(t) && I.has(t + '_back') ? t : null;
    }
    // ---- what is written on a thing: as the story last showed it to you (see docParts), else what
    // a book or a paper of the open world has printed in it
    var docIx = { log: null, n: -1, at: {}, of: {} };
    var PRINTED = /\b(news\w*|tickets?|labels?|calendars?|timetables?|tables?|books?|casebooks?|forms?|recipes?|clippings?|cards?|printed|typed)\b/i;
    var TYPED = /\b(typed|typescript|typewriter|telegra\w*|printed|stencil\w*|stamped)\b|^[A-Z0-9 .,:;’'“”"—–-]{10,}$/m;
    function docFor(id) {
      var lg = game.log || [];
      if (docIx.log !== lg || docIx.n !== lg.length) {
        docIx = { log: lg, n: lg.length, at: {}, of: {} };
        lg.forEach(function (m) {
          if (m.to !== pl || m.k !== 'narr') return;
          if (m.doc && m.doc.id) docIx.at[m.doc.id] = m;
          if (m.of) docIx.of[m.of] = m;
        });
      }
      var m = docIx.at[id], p = m ? docParts(m) : null;
      if (p && p.body) return { look: m.doc.look || 'hand', lead: p.lead, body: p.body, after: p.after };
      var th = worldThing(id), t = th && !th.plot && th.cls === 'Readable' ? th.o.text : null;
      if (typeof t === 'string' && E && E.unmark) t = E.unmark(t);   // the spec's own words: no place marks
      return typeof t === 'string' && t.trim() ? { look: PRINTED.test(th.name) ? 'type' : 'hand', lead: '', body: t.trim(), after: '' } : null;
    }
    // A paper whose words the story did not mark as writing (orders that are all writing, say):
    // what reading it last said, laid out as the paper
    function paperFor(id) {
      var d = docFor(id);
      if (d || !story.items[id] || kindOf(id, null) !== 'paper') return d;
      var m = docIx.of[id], t = m ? String(m.text || '').trim() : '';
      return t ? { look: TYPED.test(t) || PRINTED.test(story.items[id].name) ? 'type' : 'hand', lead: '', body: t, after: '' } : null;
    }
    // ---- the viewer: a picture, or what is written on a thing, large over the game (the image editor is a step further)
    function canView(id) { return !!(picOf(id) || picKey(id) || paperFor(id)); }
    // a picture with a back to it: an open-world photograph or postcard (or any with a painted back).
    // The back as painted, if it is, and what is written there, in its ink, from the world's own words
    var INKS = { green: '#2f6b3a', blue: '#2c4a8a', black: '#26231f', red: '#8f2a22', brown: '#6b4425', violet: '#5b3a7a', purple: '#5b3a7a', pencil: '#6d6a66' };
    function flipOf(id) {
      var th = worldThing(id), bk = I && story.id ? [story.id + '/pictures/' + id + '_back', story.id + '/things/' + id + '_back'].filter(function (x) { return I.has(x); })[0] || null : null;
      if (!bk && !(th && th.cls === 'Picture')) return null;
      var said = th && typeof th.o.back === 'string' ? th.o.back : '', q = /[“"]([^”"]{2,160})[”"]/.exec(said);
      var ink = /\b(green|blue|black|red|brown|violet|purple)\s+ink\b/i.exec(said) || (/\bpencil\b/i.test(said) ? [0, 'pencil'] : null);
      return { back: bk, ink: q ? q[1] : '', color: INKS[ink ? ink[1].toLowerCase() : 'black'] };
    }
    // turning a card over in the hand: a swipe turns it with your finger (and on over, past a quarter
    // of the way), a double tap or Enter turns it at once; done(back) after each turn
    function flipper(card, done) {
      var inner = card.querySelector('.kp-flip-in'), deg = 0, drag = null, lastTap = 0;
      var face = function () { var back = Math.round(deg / 180) % 2 !== 0; card.classList.toggle('is-flipped', back); card.setAttribute('aria-pressed', back ? 'true' : 'false'); return back; };
      var turn = function (by) { inner.style.transition = ''; deg += by; inner.style.transform = 'rotateY(' + deg + 'deg)'; done(face()); };
      card._flip = function () { turn(180); };
      // a second finger (a pinch), or a card brought closer: the fingers move it, they don't turn it
      var downs = 0, settle = function () { if (drag && drag.moved) { inner.style.transition = ''; inner.style.transform = 'rotateY(' + deg + 'deg)'; } drag = null; lastTap = 0; };
      card.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button) return;
        if (e.pointerType !== 'mouse') downs++;
        if (downs > 1 || card.closest('.is-zoomed')) { settle(); return; }
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, w: card.clientWidth || 300, moved: false };
      });
      var lift = function (e) { if (e.pointerType !== 'mouse') downs = Math.max(0, downs - 1); };
      card.addEventListener('pointermove', function (e) {
        if (!drag || e.pointerId !== drag.id) return;
        var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!drag.moved && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.2) { drag.moved = true; try { card.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } inner.style.transition = 'none'; }
        if (drag.moved) { e.preventDefault(); inner.style.transform = 'rotateY(' + (deg + Math.max(-180, Math.min(180, dx / drag.w * 180))) + 'deg)'; }
      });
      var up = function (e, cancel) {
        if (!drag || e.pointerId !== drag.id) return;
        var d = drag; drag = null;
        if (d.moved) { var dx = e.clientX - d.x; if (!cancel && Math.abs(dx) > d.w * 0.25) turn(dx < 0 ? -180 : 180); else { inner.style.transition = ''; inner.style.transform = 'rotateY(' + deg + 'deg)'; } lastTap = 0; return; }
        if (cancel) return;
        var now = Date.now();
        if (now - lastTap < 340) { lastTap = 0; turn(180); } else lastTap = now;
      };
      card.addEventListener('pointerup', function (e) { lift(e); up(e, false); });
      card.addEventListener('pointercancel', function (e) { lift(e); up(e, true); });
      card.addEventListener('dblclick', function (e) { e.preventDefault(); });
      card.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); turn(180); } });
    }
    function openViewer(id, from, back) {
      var it = story.items[id] || (story.features || {})[id];
      if (!it || !canView(id)) return false;
      var k = picKey(id), body = h('div', 'kp-view'), foot = null, editing = false, left = false, sh = null;
      // a photograph or a postcard of the open world turns over: a swipe, a double tap, or the button
      var fl = flipOf(id), turned = false;
      var va = viewActs(id, { flip: !!fl, read: !!paperFor(id) });
      if (picOf(id) || k || fl || va.length) foot = h('div', 'kp-row-btns', actsRow(va) + (fl ? '<button type="button" class="kp-btn is-sm" data-a="flip">Turn it over</button>' : '') + (picOf(id) || k ? '<button type="button" class="kp-btn is-sm" data-a="edit" aria-label="Edit it in the image editor">Edit</button>' : ''));
      function paint() {
        var pc = picOf(id), d = paperFor(id), src = pc ? picUri(pc) : k ? I.url(k) : '';
        var img = src ? '<img class="kp-view-img" alt="' + esc(pc ? pc.title : cap(it.name)) + '" draggable="false" style="aspect-ratio: ' + ((pc && pc.w) || 480) + ' / ' + ((pc && pc.h) || 360) + '" src="' + esc(src) + '">' : '';
        if (img && fl) img = '<div class="kp-flip" tabindex="0" role="button" aria-pressed="false" aria-label="' + esc(cap(it.name)) + ': swipe, double tap or press Enter to turn it over"><div class="kp-flip-in">' +
          '<div class="kp-flip-face is-front">' + img + '</div><div class="kp-flip-face is-back' + (fl.back ? '' : ' is-plain') + '" style="aspect-ratio: ' + ((pc && pc.w) || 480) + ' / ' + ((pc && pc.h) || 360) + '">' +
          (fl.back ? '<img class="kp-view-img" alt="" draggable="false" src="' + esc(I.url(fl.back)) + '">' : '') + (fl.ink ? '<p class="kp-flip-ink" style="color:' + esc(fl.color) + '">' + esc(fl.ink) + '</p>' : '') + '</div></div></div>';
        body.innerHTML = (img ? '<div class="kp-view-zoom' + (fl ? ' is-card' : '') + '">' + img + '</div>' : '') +
          (d ? '<div class="kp-view-doc">' + (d.lead ? '<p class="kp-view-note">' + rich(d.lead) + '</p>' : '') + '<div class="kp-doc is-' + esc(d.look) + '"><div class="kp-doc-t">' + rich(d.body) + '</div></div>' + (d.after ? '<p class="kp-view-note">' + rich(d.after) + '</p>' : '') + '</div>' : '');
        body.classList.toggle('has-both', !!(src && d));   // a picture with writing on it: a smaller picture, so both are in sight
        // two fingers bring it closer; a card keeps its double tap to turn it over
        var zb = body.querySelector('.kp-view-zoom');
        if (zb) { zoomPan(zb, { noTap: !!fl }); examineBtn(zb, id, function () { left = true; if (sh) sh.close(); }); }
        var eb = foot && foot.querySelector('[data-a="edit"]'); if (eb) eb.disabled = !pc;
        var card = body.querySelector('.kp-flip');
        if (card) flipper(card, function (back) {
          // the first time over, the story hears of it (what is on the back is said there, and its sound
          // comes with it); after that it is only turned in the hand
          if (back && !turned) { turned = true; submit('turn over ' + it.name.toLowerCase()); } else sfx('flip');
        });
      }
      paint();
      var pc0 = picOf(id), nm = cap(it.name), title = pc0 ? pc0.title : nm;
      sh = openSheet({
        cls: 'is-viewer' + (pc0 || k ? '' : ' is-doc'), kicker: title.toLowerCase() !== it.name.toLowerCase() ? nm : '', title: title, body: body, foot: foot,
        onClose: function (how) {
          if (editing || left) return;
          // opened from the thing's menu in the bag: closed, it is the menu again
          if (how === 'user' && back) { setTimeout(back, 0); return; }
          // back to what opened it: the picture in the story, or the thing in the bag
          var t = from && from.isConnected ? from : ui.pane.querySelector('.kp-tile[data-item="' + id + '"]');
          if (t && t.offsetParent) { try { t.focus({ preventScroll: true }); } catch (x) { /* ignore */ } }
        }
      });
      if (!sh) return false;
      var dlg = sh.wrap.querySelector('.kp-sheet');
      dlg.setAttribute('aria-label', title); dlg.setAttribute('aria-modal', 'true');
      if (foot) foot.addEventListener('click', function (ev) {
        var vb = ev.target.closest('[data-va]');
        if (vb) { left = true; sh.close(); submit(va[+vb.getAttribute('data-va')][1]); showStory(); return; }
        if (ev.target.closest('[data-a="edit"]')) { editing = true; sh.close(); editPic(id); }
        var c = ev.target.closest('[data-a="flip"]') && body.querySelector('.kp-flip'); if (c && c._flip) c._flip();
      });
      // the painted file, once it's here (the drawing, or the plain file, until then)
      if (k && !I.data(k)) I.warm(k).then(function () { if (SH === sh) paint(); });
      setTimeout(function () { var x = sh.wrap.querySelector('.kp-sheet-head [data-a="x"]'); if (SH === sh && x) x.focus({ preventScroll: true }); }, 30);
      return true;
    }
    // ---- art for a picture someone works on: the image editor's photos, and sketches on the board
    function baseSvg(base, by) {
      if (!base) return null;
      var id = base.id;
      if (base.t === 'pic') { var pc = picOf(id); return pc && (story.items[id] || (story.features || {})[id]) ? pc.svg : null; }
      if (!A) return null;
      if (base.t === 'item' && story.items[id]) { var ia = story.items[id].art; return framed(I && I.thing(SET, id)) || (ia && (!A.hasItem || A.hasItem(ia, SET)) ? A.item(ia, { size: 240, set: SET }) : null); }
      if (base.t === 'npc' && story.npcs[id]) { var art = story.npcs[id].art || id; return (I && framed(I.pick([I.person(SET, id), I.avatar(SET, id)]))) || A.portrait(A.hasPortrait && A.hasPortrait(art, SET) ? art : 'stranger', { size: 240, set: SET }); }
      if (base.t === 'clue' && story.clues[id]) {
        var c = story.clues[id];
        if (c.kind === 'person' && c.npc) return baseSvg({ t: 'npc', id: c.npc }, by);
        var tf = thingFor(c.icon);
        return (tf && framed(I && I.thing(SET, tf))) || (c.icon && A.hasItem && A.hasItem(c.icon, SET) ? A.item(c.icon, { size: 240, set: SET }) : null);
      }
      if (base.t === 'pz' && story.puzzles[id]) { var sp = game.puzzleSpec(by || pl, id); return sp && sp.svg ? String(sp.svg) : null; }
      return null;
    }
    // ---- tools
    var toolsKey = 'cade-keepers-tools-' + e.id + '-' + pl;
    var toolsStore = {
      get: function (k) { try { var d = JSON.parse(Cade.store.get(toolsKey) || '{}') || {}; return d[k] == null ? null : d[k]; } catch (x) { return null; } },
      set: function (k, v) {
        var d; try { d = JSON.parse(Cade.store.get(toolsKey) || '{}') || {}; } catch (x) { d = {}; }
        if (v == null) delete d[k]; else d[k] = String(v);
        try { Cade.store.set(toolsKey, JSON.stringify(d)); } catch (x) { toast('There’s no room left to keep this on your device.', 'warning'); }
      }
    };
    function toolImages() {
      var out = [], seen = {}, s = S();
      function add(group, base, label) {
        var k = base.t + ':' + base.id; if (seen[k]) return;
        var svg = baseSvg(base, pl); if (!svg) return;
        seen[k] = 1; out.push({ id: k, group: group, label: label, base: base, svg: svg });
      }
      game.msgsFor(pl).forEach(function (m) {
        if (m.k !== 'puzzle' || !m.pid || !story.puzzles[m.pid]) return;
        var sp = game.puzzleSpec(pl, m.pid);
        if (sp && sp.svg) add('Puzzles', { t: 'pz', id: m.pid }, sp.title || story.puzzles[m.pid].title || 'A puzzle');
      });
      // photographs and postcards: what you've looked at, and what you carry
      game.msgsFor(pl).forEach(function (m) { if (m.of && picOf(m.of)) add('Pictures', { t: 'pic', id: m.of }, picOf(m.of).title); });
      mine().forEach(function (id) { if (picOf(id)) add('Pictures', { t: 'pic', id: id }, picOf(id).title); });
      mine().forEach(function (id) { if (!picOf(id)) add('Your things', { t: 'item', id: id }, story.items[id].name); });
      if (MANY) near4().forEach(function (q) { q.items.forEach(function (id) { if (story.items[id]) add(q.name + '’s things', { t: 'item', id: id }, story.items[id].name); }); });
      else Object.keys(s.items).forEach(function (id) { if (s.items[id] === them && story.items[id]) add(cap(themName()) + '’s things', { t: 'item', id: id }, story.items[id].name); });
      Object.keys(story.npcs || {}).forEach(function (id) { if (s.flags['met:' + id]) add('People', { t: 'npc', id: id }, story.npcs[id].name); });
      paintedSoon(out);
      return out;
    }
    // The editor shows a painted picture once it has it as a data: address; any it hasn't yet
    // are fetched now, and the picker is shown again when they're in.
    var painting = false;
    function paintedSoon(list) {
      if (!I || painting) return;
      var keys = [];
      list.forEach(function (x) {
        var b = x.base, k = b.t === 'item' ? I.thing(SET, b.id) : b.t === 'npc' ? I.pick([I.person(SET, b.id), I.avatar(SET, b.id)]) : null;
        if (k && I.has(k) && !I.data(k)) keys.push(k);
      });
      if (!keys.length) return;
      painting = true;
      Promise.all(keys.map(I.warm)).then(function () {
        painting = false;
        var pane = ui.pane && ui.pane._cur, mod = pane && pane._mod;
        if (ui.pane._for === 'tools' && mod && mod.update && keys.some(function (k) { return I.data(k); })) mod.update();
      });
    }
    function toolsHost() {
      return {
        story: story, set: SET, art: A, me: pl,
        name: function () { return nameOf(pl); }, partnerName: function () { return MANY || S().p[them].joined ? themName() : 'your partner'; }, alone: function () { return !!(solo || lone() || bot); },
        clock: function () { return game.clock(MANY ? pl : undefined); },
        calendar: function () {
          var c = game.clock(MANY ? pl : undefined), marks = (story.calendar || []).filter(function (m) { return m && m.date && (!m.if || game.cond(pl, m.if)); })
            .map(function (m) { return { date: m.date, label: fmt(m.label || '') }; });
          return c.date || marks.length ? { today: c.date, marks: marks } : null;
        },
        images: toolImages,
        pin: function (sk) { return send({ type: 'board', op: 'sketch', x: 0, y: 0, sketch: sk }) ? true : false; },
        store: toolsStore,
        sfx: function (n) { sfx(n); },
        toast: function (m) { toast(m); },
        run: function (text) { submit(text); showStory(); }
      };
    }
    function renderTools(p) {
      var T = window.__KeepersTools;
      if (!T) { p.innerHTML = '<div class="kp-empty">The tools didn’t load. Reload the page to try again.</div>'; return; }
      if (!p._mod) p._mod = T.mount(p, toolsHost());
      else p._mod.update();
    }

    // ---- map
    // ---- map zoom: the buttons, pinch, ctrl+wheel and Safari's trackpad pinch
    var MAPZ = [0.5, 2];
    function mapSvg(box) { return box && box.querySelector('svg.kp-map'); }
    // the map point (in drawing units) under a point on screen
    function mapAt(box, cx, cy) { var r = mapSvg(box).getBoundingClientRect(); return [(cx - r.left) / st.zoom, (cy - r.top) / st.zoom]; }
    // zoom to z, keeping map point u under the screen point (cx, cy)
    function mapZoomTo(box, z, u, cx, cy) {
      var sv = mapSvg(box); if (!sv) return;
      z = Math.max(MAPZ[0], Math.min(MAPZ[1], Math.round(z * 100) / 100));
      st.zoom = z;
      var vb = sv.viewBox.baseVal;
      sv.setAttribute('width', Math.round(vb.width * z));
      sv.setAttribute('height', Math.round(vb.height * z));
      var r = sv.getBoundingClientRect();
      box.scrollLeft += r.left + u[0] * z - cx;
      box.scrollTop += r.top + u[1] * z - cy;
    }
    function mapGestures(box) {
      var pz = null;
      var two = function (e) { return [[e.touches[0].clientX, e.touches[0].clientY], [e.touches[1].clientX, e.touches[1].clientY]]; };
      var mid = function (t) { return [(t[0][0] + t[1][0]) / 2, (t[0][1] + t[1][1]) / 2]; };
      var dist = function (t) { return Math.hypot(t[0][0] - t[1][0], t[0][1] - t[1][1]); };
      box.addEventListener('touchstart', function (e) {
        if (e.touches.length !== 2 || !mapSvg(box)) return;
        var t = two(e), m = mid(t);
        pz = { z0: st.zoom, d0: Math.max(12, dist(t)), u: mapAt(box, m[0], m[1]), t: t, raf: 0 };
      }, { passive: true });
      box.addEventListener('touchmove', function (e) {
        if (!pz || e.touches.length < 2) return;
        if (e.cancelable) e.preventDefault();   // the fingers move the map, not the page's own scroll
        pz.t = two(e);
        if (pz.raf) return;
        var P0 = pz;
        P0.raf = requestAnimationFrame(function () {
          P0.raf = 0;
          if (pz !== P0) return;
          var m = mid(P0.t);
          mapZoomTo(box, P0.z0 * dist(P0.t) / P0.d0, P0.u, m[0], m[1]);
        });
      }, { passive: false });
      var end = function (e) { if (pz && e.touches.length < 2) { if (pz.raf) cancelAnimationFrame(pz.raf); pz = null; } };
      box.addEventListener('touchend', end);
      box.addEventListener('touchcancel', end);
      box.addEventListener('wheel', function (e) {
        if (!e.ctrlKey || !mapSvg(box)) return;
        e.preventDefault();
        mapZoomTo(box, st.zoom * Math.exp(-e.deltaY * 0.01), mapAt(box, e.clientX, e.clientY), e.clientX, e.clientY);
      }, { passive: false });
      var gz = null, gu = null;
      box.addEventListener('gesturestart', function (e) { e.preventDefault(); if (pz || !mapSvg(box)) return; gz = st.zoom; gu = mapAt(box, e.clientX, e.clientY); });
      box.addEventListener('gesturechange', function (e) { e.preventDefault(); if (gz == null || pz) return; mapZoomTo(box, gz * e.scale, gu, e.clientX, e.clientY); });
      box.addEventListener('gestureend', function (e) { e.preventDefault(); gz = null; });
    }
    function mapRoomW(label) { return Math.min(88 * 1.3, Math.max(44, label.length * 6.3 + 14)); }
    // The columns stand as far apart as the names of neighbors need: of all the story's rooms, found or
    // not, so that the map doesn't stretch while it is filling in.
    var mapUx = 0;
    function mapColumn() {
      if (mapUx) return mapUx;
      var R = Object.keys(story.rooms).map(function (k) { return story.rooms[k]; }).filter(function (r) { return r.pos; });
      mapUx = 88;
      R.forEach(function (a) {
        R.forEach(function (b) {
          var dx = b.pos[0] - a.pos[0];
          if (dx > 0.4 && Math.abs(b.pos[1] - a.pos[1]) * 88 < 34) mapUx = Math.max(mapUx, ((mapRoomW(a.short || a.name) + mapRoomW(b.short || b.name)) / 2 + 10) / dx);
        });
      });
      return mapUx = Math.min(mapUx, 150);
    }
    function mapAreaName(k) { return String((story.areas || {})[k] || k || '').toUpperCase(); }
    function mapAreaW(k) { return mapAreaName(k).length * 7.5 + 6; }
    // Where the areas' names go: over the middle of their rooms if there is room for them there, or else
    // over (or under) one of the rooms, wherever they cover no other room and no other name.
    function mapAreas(md, P, W) {
      var by = {}, taken = [], lines = [], ids = {};
      md.rooms.forEach(function (r) {
        (by[r.area] = by[r.area] || []).push(r); ids[r.id] = r;
        var q = P(r.pos), w = mapRoomW(r.short || r.name) / 2;
        taken.push([q[0] - w - 3, q[1] - 15, q[0] + w + 3, q[1] + (r.npcs.length ? 21 : 14)]);
      });
      md.links.forEach(function (l) { if (ids[l.a] && ids[l.b]) lines.push([P(ids[l.a].pos), P(ids[l.b].pos)]); });
      var over = function (a, b) { return Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])); };
      // how far a line runs through a box, in steps
      var through = function (a, l) { var n = 0; for (var i = 0; i <= 24; i++) { var x = l[0][0] + (l[1][0] - l[0][0]) * i / 24, y = l[0][1] + (l[1][1] - l[0][1]) * i / 24; if (x > a[0] && x < a[2] && y > a[1] && y < a[3]) n++; } return n; };
      return Object.keys(by).sort(function (a, b) { return by[a].length - by[b].length; }).map(function (k) {
        var R = by[k], text = mapAreaName(k), half = mapAreaW(k) / 2, sum = 0;
        var tops = R.map(function (r) { sum += r.pos[0]; return r.pos[1]; }), top = Math.min.apply(0, tops), at = P([sum / R.length, top]);
        var spots = [[at[0], at[1] - 26]];
        R.slice().sort(function (a, b) { return a.pos[1] - b.pos[1]; }).forEach(function (r) { var q = P(r.pos); spots.push([q[0], q[1] - 26]); });
        R.forEach(function (r) { var q = P(r.pos); spots.push([q[0], q[1] + 34]); });
        var best = null;
        spots.forEach(function (s, i) {
          var x = Math.max(half, Math.min(W - half, s[0])), box = [x - half, s[1] - 9, x + half, s[1] + 3], bad = i * 2;
          taken.forEach(function (t) { bad += over(box, t) * 4; });
          lines.forEach(function (l) { bad += through(box, l) * 3; });
          if (!best || bad < best.bad) best = { x: x, y: s[1], box: box, bad: bad };
        });
        taken.push(best.box);
        return { x: best.x, y: best.y, text: text };
      });
    }
    function renderMap(p) {
      var md = game.map(pl);
      if (!p._built) {
        p.innerHTML = '<div class="kp-ptools"><span class="kp-micro">Map</span><span class="kp-sp"></span>' + ib('zout', 'minus', 'Zoom out') + ib('zin', 'plus', 'Zoom in') + '</div>' +
          '<div class="kp-map-scroll"></div><div class="kp-map-card" hidden></div>';
        p._built = true;
        p.addEventListener('click', function (ev) {
          var b = ev.target.closest('[data-a]');
          if (b && (b.getAttribute('data-a') === 'zin' || b.getAttribute('data-a') === 'zout')) {
            var bx = p.querySelector('.kp-map-scroll'), br = bx.getBoundingClientRect(), cx = br.left + br.width / 2, cy = br.top + br.height / 2;
            if (mapSvg(bx)) mapZoomTo(bx, st.zoom * (b.getAttribute('data-a') === 'zin' ? 1.25 : 0.8), mapAt(bx, cx, cy), cx, cy);
            return;
          }
          if (b && b.getAttribute('data-a') === 'go') { var rid = b.getAttribute('data-v'); send({ type: 'go', to: rid, text: 'go to ' + story.rooms[rid].name.toLowerCase() }); st.selRoom = null; showStory(); return; }
          if (b && b.getAttribute('data-a') === 'call') { send({ type: 'ping', what: 'look', target: { t: 'room', id: b.getAttribute('data-v') } }); return; }
          if (b && b.getAttribute('data-a') === 'rview') { if (b.getAttribute('data-v') !== prefs().room) { setPref('room', b.getAttribute('data-v')); p._sig = ''; renderMap(p); sfx('click'); } return; }
          // a thing on the floorplan of the room you are in: a closer look
          var th = ev.target.closest('[data-thing]');
          if (th && st.selRoom === S().p[pl].room) { hereThing(th.getAttribute('data-thing'), null); return; }
          var r = ev.target.closest('[data-room]');
          if (r) { st.selRoom = r.getAttribute('data-room'); p._sig = ''; renderMap(p); sfx('click'); }
        });
        mapGestures(p.querySelector('.kp-map-scroll'));
      }
      var pd = st.selRoom && game.plan ? game.plan(pl, st.selRoom) : null;
      // the room's painted picture, as it looks now (night, a lamp in hand, the flood …), if there is one
      var I = Img(), sk = st.selRoom && I && I.scene ? I.scene(story.id, st.selRoom, function (c) { return game.cond(pl, c); }) : null;
      var who4 = md.who || [], has4 = function (id) { return who4.filter(function (w) { return w.room === id; }); };
      var sig = JSON.stringify([md.me, MANY ? who4 : md.them, md.rooms.length, md.links.length, md.links.filter(function (l) { return l.shut; }).length, st.selRoom, md.rooms.map(function (r) { return r.npcs.length; }), pd, sk, prefs().room]);
      if (p._sig === sig) return;
      var first = !p._sig;
      p._sig = sig;
      var box = p.querySelector('.kp-map-scroll'), card = p.querySelector('.kp-map-card');
      if (!md.rooms.length) { box.innerHTML = '<div class="kp-empty">Nowhere yet.</div>'; return; }
      // Laid out at one size and drawn at st.zoom (width/height against a fixed viewBox), so zooming is a true, crisp magnification.
      var U = 88, z = st.zoom, xs = md.rooms.map(function (r) { return r.pos[0]; }), ys = md.rooms.map(function (r) { return r.pos[1]; });
      var Ux = mapColumn();
      var x0 = Math.min.apply(0, xs) - 1, y0 = Math.min.apply(0, ys) - 0.8, W = (Math.max.apply(0, xs) - x0 + 1) * Ux, H = (Math.max.apply(0, ys) - y0 + 0.8) * U;
      // (and never narrower than the longest name on it)
      var longest = Math.max.apply(0, md.rooms.map(function (r) { return mapAreaW(r.area); })) + 12;
      if (W < longest) { x0 -= (longest - W) / 2 / Ux; W = longest; }
      var P = function (q) { return [(q[0] - x0) * Ux, (q[1] - y0) * U]; };
      var by = {}; md.rooms.forEach(function (r) { by[r.id] = r; });
      W = Math.round(W); H = Math.round(H);
      var svg = '<svg class="kp-map" width="' + Math.round(W * z) + '" height="' + Math.round(H * z) + '" viewBox="0 0 ' + W + ' ' + H + '">';
      md.links.forEach(function (l) {
        var a = by[l.a], b = by[l.b]; if (!a) return;
        var pa = P(a.pos);
        if (b) {
          var pb = P(b.pos), vert = l.d === 'u' || l.d === 'd';
          svg += '<line class="kp-map-link' + (vert ? ' is-vert' : '') + '" x1="' + pa[0].toFixed(1) + '" y1="' + pa[1].toFixed(1) + '" x2="' + pb[0].toFixed(1) + '" y2="' + pb[1].toFixed(1) + '"/>';
          // a way that’s shut just now: a bar across it
          if (l.shut) { var dx4 = pb[0] - pa[0], dy4 = pb[1] - pa[1], n4 = 15 / (Math.sqrt(dx4 * dx4 + dy4 * dy4) || 1), mx4 = (pa[0] + pb[0]) / 2, my4 = (pa[1] + pb[1]) / 2; svg += '<line class="kp-map-shut" x1="' + (mx4 - dy4 * n4).toFixed(1) + '" y1="' + (my4 + dx4 * n4).toFixed(1) + '" x2="' + (mx4 + dy4 * n4).toFixed(1) + '" y2="' + (my4 - dx4 * n4).toFixed(1) + '"/>'; }
        } else {
          var v = DV[l.d] || [0, 0];
          svg += '<line class="kp-map-link is-stub" x1="' + pa[0].toFixed(1) + '" y1="' + pa[1].toFixed(1) + '" x2="' + (pa[0] + v[0] * Ux * 0.5).toFixed(1) + '" y2="' + (pa[1] + v[1] * U * 0.5).toFixed(1) + '"/>';
        }
      });
      mapAreas(md, P, W).forEach(function (t) { svg += '<text class="kp-map-area" x="' + t.x.toFixed(1) + '" y="' + t.y.toFixed(1) + '">' + esc(t.text) + '</text>'; });
      md.rooms.forEach(function (r) {
        var q = P(r.pos), label = r.short || r.name, w = mapRoomW(label), hgt = 24;
        var cls = 'kp-mr' + (r.id === md.me ? ' is-me' : '') + ((MANY ? has4(r.id).length : r.id === md.them) ? ' is-them' : '') + (r.id === st.selRoom ? ' is-sel' : '');
        svg += '<g class="' + cls + '" data-room="' + r.id + '" transform="translate(' + q[0].toFixed(1) + ' ' + q[1].toFixed(1) + ')">' +
          '<rect x="' + (-w / 2).toFixed(1) + '" y="-12" width="' + w.toFixed(1) + '" height="' + hgt + '" rx="7"/>' +
          '<text y="4">' + esc(label.length > 18 ? label.slice(0, 17) + '…' : label) + '</text>';
        if (r.npcs.length) svg += '<g class="kp-mr-npc">' + r.npcs.slice(0, 4).map(function (n, i) { return '<circle cx="' + (-w / 2 + 6 + i * 7) + '" cy="17" r="2.6"/>'; }).join('') + '</g>';
        if (r.id === md.me) svg += '<circle class="kp-mk is-me" cx="' + (-w / 2 + 1) + '" cy="-12" r="7"/><text class="kp-mk-t" x="' + (-w / 2 + 1) + '" y="-8.6">' + esc(nameOf(pl).charAt(0).toUpperCase()) + '</text>';
        if (MANY) has4(r.id).forEach(function (m4, i) { var cx = w / 2 - 1 - i * 11; svg += '<circle class="kp-mk" style="fill:' + colorVar(m4.lane) + '" cx="' + cx + '" cy="-12" r="7"/><text class="kp-mk-t" x="' + cx + '" y="-8.6">' + esc(m4.name.charAt(0).toUpperCase()) + '</text>'; });
        else if (r.id === md.them) svg += '<circle class="kp-mk is-them" cx="' + (w / 2 - 1) + '" cy="-12" r="7"/><text class="kp-mk-t" x="' + (w / 2 - 1) + '" y="-8.6">' + esc(themName().charAt(0).toUpperCase()) + '</text>';
        svg += '</g>';
      });
      svg += '</svg>';
      var sl = box.scrollLeft, stp = box.scrollTop;
      box.innerHTML = svg;
      // it stays where it was, also when a new place makes it wider to the left; but the place you go to always comes into view
      var me = by[md.me], q = me && P(me.pos), was = p._at || [x0, y0];
      box.scrollLeft = sl + (was[0] - x0) * Ux * z; box.scrollTop = stp + (was[1] - y0) * U * z;
      if (q && (first || p._me !== md.me)) {
        var mx = q[0] * z - box.scrollLeft, my = q[1] * z - box.scrollTop;
        if (first || mx < 56 || mx > box.clientWidth - 56 || my < 32 || my > box.clientHeight - 32) { box.scrollLeft = q[0] * z - box.clientWidth / 2; box.scrollTop = q[1] * z - box.clientHeight / 2; }
      }
      p._at = [x0, y0]; p._me = md.me;
      // the selected room
      var sel = st.selRoom && by[st.selRoom];
      card.hidden = !sel;
      if (sel) {
        var s = S(), here = sel.npcs.map(function (n) { return story.npcs[n].name; });
        if (MANY) here = has4(sel.id).map(function (m4) { return m4.name; }).concat(here);
        else if (md.them === sel.id && s.p[them].joined) here.unshift(themName());
        var path = sel.id === md.me ? [] : game.path(pl, sel.id);
        card.innerHTML = '<div><span class="kp-micro">' + esc((story.areas || {})[sel.area] || '') + '</span><b>' + esc(sel.name) + '</b>' +
          '<span class="kp-muted kp-small">' + (here.length ? 'Here: ' + esc(here.join(', ')) : 'Nobody here that you know of') + '</span></div>' +
          '<div class="kp-row-btns">' + ((MANY ? callable() : s.p[them].joined && !both) ? '<button type="button" class="kp-btn is-sm" data-a="call" data-v="' + sel.id + '">' + icon('ping', 14) + ' Call ' + esc(themName()) + ' here</button>' : '') +
          (sel.id === md.me ? '<span class="kp-muted kp-small">You are here</span>' : path ? '<button type="button" class="kp-btn is-sm is-primary" data-a="go" data-v="' + sel.id + '">Go here</button>' : '<span class="kp-muted kp-small">No way there yet</span>') + '</div>' +
          roomView(sel, pd, sk);
        var im = card.querySelector('.kp-scene img');
        if (im) { im.alt = sel.name; im.addEventListener('error', function () { if (I.failed(im) != null) { p._sig = ''; renderMap(p); } }, { once: true }); }
        // closer in on the picture or the floorplan, kept there while the card is drawn again (things move, you come and go)
        var zb = card.querySelector('.kp-plan, .kp-scene');
        if (zb) {
          var zk = sel.id + '|' + (zb.classList.contains('kp-plan') ? 'plan' : 'pic');
          zoomPan(zb, { at: st.rz && st.rz.k === zk ? st.rz : null, keep: function (a) { st.rz = { k: zk, s: a.s, x: a.x, y: a.y }; } });
        }
      }
    }

    // The room card's look at the place: its painted picture, or its floorplan (sketched in pencil, so
    // only with a pencil or a pen to hand), with a switch between them when there are both.
    function roomView(sel, pd, sk) {
      var I = Img();
      var plan = pd && pd.need ? '<div class="kp-muted kp-small kp-plan-need">With a pencil or a pen, you could sketch this room.</div>' : pd && window.__KeepersPlan ? '<div class="kp-plan">' + window.__KeepersPlan.svg(pd) + '</div>' : '';
      var pic = sk && I ? '<div class="kp-scene">' + dialed(I.tag(sk, 960, 'kp-scene-img'), sk, null, 'is-fill') + '</div>' : '';
      if (!pic || !plan) return pic || plan;
      var v = prefs().room === 'plan' ? 'plan' : 'pic';
      return '<div class="kp-seg kp-room-view" role="group" aria-label="Show">' +
        '<button type="button" data-a="rview" data-v="pic" class="' + (v === 'pic' ? 'is-on' : '') + '" aria-pressed="' + (v === 'pic') + '">Picture</button>' +
        '<button type="button" data-a="rview" data-v="plan" class="' + (v === 'plan' ? 'is-on' : '') + '" aria-pressed="' + (v === 'plan') + '">Floorplan</button></div>' +
        (v === 'pic' ? pic : plan);
    }

    // ---- bag
    var drag = null;
    // What a thing you carry lets you do (a tape measure: measuring), and how: a command to start
    // (ending in a space: you say what to do it to) or to run. Such things are tinted in the bag.
    var CAPS = {
      measure: ['measures', 'Measure something', 'measure '], weigh: ['weighs', 'Weigh something', 'weigh '], magnify: ['magnifies', 'Look closely at something', 'examine '],
      far: ['sees far', 'Look at something far off', 'examine '], light: ['makes light', 'Light something', 'light '], cut: ['cuts', 'Cut something', 'cut '],
      tie: ['ties', 'Tie something', 'tie '], write: ['writes', 'Write something', 'write '], dig: ['digs', 'Dig here', 'dig'], north: ['finds north', 'Find north', 'find north'],
      time: ['tells time', 'Tell the time', 'time'], warmth: ['reads the cold', 'How cold is it?', 'weather'], dry: ['keeps dry', null, null]
    };
    // the open world's thing for an item (the story's own things have one too, marked plot), or null
    function worldThing(id) { var W = game.world; try { return W && W.thing ? W.thing(id) || null : null; } catch (x) { return null; } }
    function givesOf(id) {
      var th = worldThing(id);
      return th && th.gives ? th.gives.filter(function (g) { return CAPS[g]; }) : [];
    }
    // The bag by kind, in this order (a kind with nothing in it is left out), or A–Z: prefs().bag.
    // A thing's kind is what is known of it: its class in the open world, what it is good for, a
    // picture or writing on it, and for the story's own things, the words it goes by.
    var BAG_KINDS = [['self', 'Part of you'], ['paper', 'Papers'], ['pic', 'Pictures'], ['keep', 'Keepsakes'], ['tool', 'Keys and tools'], ['worn', 'Clothes and bags'], ['food', 'Food and drink'], ['other', 'Other']];
    var KIND_W = {
      paper: /\b(notes?|notebook|pocketbook|letters?|envelopes?|cards?|sheets?|pages?|papers?|maps?|orders|log|logbook|ledger|register|book|script|typescript|tickets?|telegram|tape|slips?|chits?|tract|writ|forms?|copy|carbon|score|tables?|timetable|scraps|pad|rota|drawing|alphabet|flashes|tags?|diary|journal|list|receipt|newspapers?|clipping|recipes?|calendar|labels?)\b/i,
      tool: /\b(keys?|keyring|flashlight|torch|lamp|lantern|pliers|rope|ladder|line|handle|crank|lens|loupe|reader|viewer|pole|knife|scissors|compass|umbrella|matches|candle)\b/i,
      worn: /\b(scarf|coat|overcoat|hat|gloves?|cap|shawl|boots?|skates)\b/i,
      food: /\b(cake|loaf|bread|biscuits?|honey|sweets?|toffees?|mints?|tea|thermos|flask|sandwich|apple|chocolate)\b/i
    };
    var SEARCH_IC = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/></svg>';
    function kindOf(id, worn) {
      var it = story.items[id] || {}, th = worldThing(id), C = th ? th.cls : '', own = !th || th.plot;
      var words = (it.art || '') + ' ' + (it.name || ''), clue = it.clue && story.clues && story.clues[it.clue];
      if (it.part) return 'self';
      if (worn && worn.indexOf(id) >= 0) return 'worn';
      if (C === 'Picture' || picOf(id)) return 'pic';
      if (C === 'Readable' || (own && ((clue && clue.kind === 'word') || docFor(id) || KIND_W.paper.test(words)))) return 'paper';
      if ((th && th.gives && th.gives.length) || C === 'Tool' || C === 'Light' || (own && KIND_W.tool.test(words))) return 'tool';
      if (C === 'Wearable' || C === 'Bag' || (own && KIND_W.worn.test(words))) return 'worn';
      if (C === 'Food' || C === 'Drink' || (th && !th.holds && (th.material.food || th.material.drink)) || (own && KIND_W.food.test(words))) return 'food';
      return own ? 'keep' : 'other';
    }
    function kindLabel(k) { for (var i = 0; i < BAG_KINDS.length; i++) if (BAG_KINDS[i][0] === k) return BAG_KINDS[i][1]; return ''; }
    function nameKey(id) { return String((story.items[id] || {}).name || id).toLowerCase().replace(/^(the|a|an|some)\s+/, ''); }
    function byName(a, b) { return nameKey(a).localeCompare(nameKey(b)); }
    // the search: every word of it in the thing's name or the words it goes by
    function bagHit(id, q) {
      if (!q) return true;
      var it = story.items[id] || {}, hay = (String(it.name || '') + ' ' + String(it.nouns || '')).toLowerCase().replace(/[’']/g, '');
      return q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; });
    }
    // Where a thing you carry is: in your hands (a bulky one takes both), in a pocket, worn, or in
    // a bag or a box you carry (the open world's load: held, pocketed). The story's own things are
    // with you and take no room, and say nothing.
    var WHERE_LONG = { 'in hand': 'In your hand', 'both hands': 'In both hands', pocket: 'In a pocket', worn: 'Worn', 'on shoulder': 'On your shoulder' };
    function whereOf(id, wl, worn) {
      var s = S(), at = String(s.items[id] || ''), th = worldThing(id);
      if (at.indexOf('in:') === 0) { var box = worldThing(at.slice(3)), bi = story.items[at.slice(3)]; return box ? 'in ' + box.the : bi ? 'in the ' + bi.name : ''; }
      if (at !== pl) return '';
      if (worn && worn.indexOf(id) >= 0) return th && th.cls === 'Bag' ? 'on shoulder' : 'worn';
      if (wl && (wl.held || []).indexOf(id) >= 0) return th && th.bulky ? 'both hands' : 'in hand';
      if (wl && (wl.pocketed || []).indexOf(id) >= 0) return 'pocket';
      return '';
    }
    // What you can carry: your two hands (each naming what is in it), your pockets, and the weight.
    function loadStrip(wl) {
      var W = game.world;
      if (!wl || !W || !W.weightText || !(wl.kg > 0.05 || wl.hands || (wl.pocketed || []).length)) return '';
      var slots = [], used = 0, full = wl.hands >= wl.maxHands;
      (wl.held || []).forEach(function (id) {
        var it = story.items[id], th = worldThing(id), two = !!(th && th.bulky); if (!it) return;
        used += two ? 2 : 1;
        slots.push('<button type="button" class="kp-hand' + (two ? ' is-both' : '') + '" data-hand="' + esc(id) + '" aria-label="' + (two ? 'In both hands: ' : 'In your hand: ') + esc(it.name) + '"><span>' + esc(it.name) + '</span>' + (two ? '<i>both hands</i>' : '') + '</button>');
      });
      for (; used < wl.maxHands; used++) slots.push('<span class="kp-hand is-free">free</span>');
      var pf = wl.maxL ? wl.liters / wl.maxL : 0;
      var pw = !(wl.pocketed || []).length ? 'empty' : pf < 0.3 ? 'a little in them' : pf < 0.7 ? 'half full' : pf < 0.95 ? 'nearly full' : 'full';
      var bar = function (f, hot) { return '<div class="kp-load-bar' + (hot ? ' is-hot' : '') + '"><i style="width:' + Math.round(Math.max(0, Math.min(1, f)) * 100) + '%"></i></div>'; };
      return '<div class="kp-load' + (full ? ' is-full' : '') + '">' +
        '<span class="kp-load-k">Hands</span><div class="kp-load-v kp-hands">' + slots.join('') + '</div>' +
        '<span class="kp-load-k">Pockets</span><div class="kp-load-v">' + bar(pf, pf >= 0.95) + '<span>' + pw + '</span></div>' +
        '<span class="kp-load-k">Weight</span><div class="kp-load-v">' + bar(wl.pct, wl.pct >= 0.85) + '<span>' + esc(W.weightText(wl.kg)) + ' of ' + esc(W.weightText(wl.max)) + '</span></div>' +
        (full ? '<p class="kp-load-note">Hands full. Small things go in pockets; a bag carries the rest.</p>' : '') + '</div>';
    }
    // What you have on, place by place (keepers-world.js: a Wearable's slot; a bag goes on the
    // shoulder): a column beside the bag. Drag a thing onto it to put it on (what was there comes
    // off), or a worn thing back into the bag to take it off.
    // head to foot; each empty place says what goes there (a bag goes over the shoulder)
    var OUTFIT = [['head', 'Head', 'a hat'], ['face', 'Face', 'spectacles'], ['neck', 'Neck', 'a scarf'], ['shoulder', 'Shoulder', 'a bag'], ['body', 'Coat', 'a coat'], ['lapel', 'Lapel', 'a pin'],
      ['hands', 'Hands', 'gloves'], ['wrist', 'Wrist', 'a watch'], ['feet', 'Feet', 'boots'], ['', 'Also', '']];
    var OUTFIT_ALWAYS = { head: 1, neck: 1, shoulder: 1, body: 1, hands: 1, feet: 1 };
    // where on you a thing goes ('' anywhere), or null for a thing you can't wear
    function slotOf(id) { var th = worldThing(id); return th && 'slot' in th ? (th.slot || '') : null; }
    function outfitCol(worn) {
      var by = {};
      worn.forEach(function (id) { var sl = slotOf(id); (by[sl || ''] = by[sl || ''] || []).push(id); });
      return '<div class="kp-outfit" role="group" aria-label="What you have on"><h3 class="kp-micro">Wearing</h3>' + OUTFIT.map(function (o) {
        var ids = by[o[0]] || [];
        if (!ids.length && !OUTFIT_ALWAYS[o[0]]) return '';
        return '<div class="kp-slot' + (ids.length ? ' is-on' : '') + '" data-slot="' + o[0] + '"><b>' + o[1] + '</b>' + (ids.length ? '' : '<em>' + esc(o[2]) + '</em>') + ids.map(function (id) {
          var it = story.items[id], n = game.world.inside ? game.world.inside(S(), id).length : 0;
          return '<button type="button" class="kp-wear' + (st.pulse['item:' + id] ? ' is-new' : '') + '" data-item="' + esc(id) + '" aria-label="' + esc(o[1] + ': ' + it.name) + '">' + thingArt(id, 34) + '<span>' + esc(it.name) + '</span>' + (n ? '<i>' + n + ' inside</i>' : '') + '</button>';
        }).join('') + '</div>';
      }).join('') + '</div>';
    }
    // put on or take off from the bag, without leaving it: what happened, in a word
    function wearIt(id, on) {
      var it = story.items[id]; if (!it) return;
      var r = game.parse(pl, (on ? 'wear ' : 'take off ') + it.name.toLowerCase());
      if (!r.ev) { if (r.error) toast(r.error); return; }
      var from = game.log.length;
      send(r.ev);
      var said = game.log.slice(from).filter(function (m) { return m.to === pl && m.k === 'narr'; }).map(function (m) { var d = document.createElement('div'); d.innerHTML = rich(m.text); return d.textContent; }).join(' ');
      if (said) toast(said.length > 140 ? said.slice(0, 137).replace(/\s+\S*$/, '') + '…' : said);
    }
    function renderBag(p) {
      var v = game.view(pl), s = S(), az = prefs().bag === 'az';
      var W = game.world, wl = v.world ? v.world.load : null, worn = v.world ? v.world.worn : [];
      var inside = function (id) { return W && story.items[id].w ? W.inside(s, id) : []; };
      // what you carry: in your hands and pockets, and in the open bags and boxes among it
      var have = (W && W.carried ? W.carried(s, pl) : v.items).filter(function (id) { return !!story.items[id]; });
      // (of several: what each of those beside you carries)
      var by4 = near4().filter(function (x) { return x.items.length; }), T4 = takers();
      var near = MANY ? [].concat.apply([], by4.map(function (x) { return x.items; })) : v.partnerItems;
      var any = have.length + near.length > 0, q = any ? String(st.bagQ || '').toLowerCase().replace(/[’']/g, '').replace(/\s+/g, ' ').trim() : '';
      var kinds = {};
      have.forEach(function (id) { kinds[id] = kindOf(id, worn); });
      near.forEach(function (id) { kinds[id] = kindOf(id, null); });
      var sig = JSON.stringify([have, have.map(function (id) { return s.items[id]; }), MANY ? by4 : v.partnerItems, MANY ? T4.map(function (x) { return [x.name, x.same]; }) : s.p[them].joined, v.partner.same, v.npcs, v.talking, wl, worn, have.map(inside), kinds, az, q]);
      if (p._sig === sig) return;
      p._sig = sig;
      // the search and the order are made once (typing in the box is never interrupted); what is in the bag, each time
      if (!p._bag) {
        p.innerHTML = '<div class="kp-ptools kp-bag-tools"><span class="kp-micro">Your bag</span>' +
          '<label class="kp-bag-q">' + SEARCH_IC + '<input type="search" placeholder="Search" aria-label="Search the bag" enterkeyhint="search" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false"></label>' +
          '<div class="kp-seg kp-bag-sort" role="group" aria-label="Order"><button type="button" data-sort="cat" aria-label="By kind">Kind</button><button type="button" data-sort="az" aria-label="A to Z">A–Z</button></div></div>' +
          '<div class="kp-bag-all"></div>';
        p._bag = p.querySelector('.kp-bag-all');
        var qin = p.querySelector('.kp-bag-q input');
        qin.value = st.bagQ || '';
        qin.addEventListener('input', function () { st.bagQ = qin.value; renderBag(p); });
        qin.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter') { ev.preventDefault(); qin.blur(); return; }
          if (ev.key !== 'Escape' || !qin.value) return;
          ev.preventDefault(); ev.stopPropagation();
          qin.value = ''; st.bagQ = ''; renderBag(p);
        });
        p.querySelector('.kp-bag-sort').addEventListener('click', function (ev) {
          var b = ev.target.closest('[data-sort]');
          if (b && (b.getAttribute('data-sort') === 'az') !== (prefs().bag === 'az')) setPref('bag', b.getAttribute('data-sort'));
        });
      }
      p.querySelector('.kp-bag-q').hidden = p.querySelector('.kp-bag-sort').hidden = !any;
      p.querySelectorAll('.kp-bag-sort [data-sort]').forEach(function (b) {
        var on = (b.getAttribute('data-sort') === 'az') === az;
        b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      var tile = function (id, mineT) {
        var it = story.items[id], n = inside(id).length, gv = givesOf(id), at = mineT ? whereOf(id, wl, worn) : '', boxed = /^in /.test(at) && at !== 'in hand';
        var tag = n ? n + ' inside' : gv.length ? CAPS[gv[0]][0] : '';
        return '<button type="button" class="kp-tile' + (mineT ? '' : ' is-theirs') + (boxed ? ' is-in' : '') + (gv.length ? ' is-tool' : '') + (st.pulse['item:' + id] ? ' is-new' : '') + '" data-item="' + id + '">' + thingArt(id, 40) + '<span>' + esc(it.name) + '</span>' +
          (at ? '<span class="kp-tile-at">' + esc(at) + '</span>' : '') + (tag ? '<span class="kp-tile-tag">' + tag + '</span>' : '') + '</button>';
      };
      var mineTile = function (id) { return tile(id, true); };
      var rank = {}; BAG_KINDS.forEach(function (k, i) { rank[k[0]] = i; });
      // the outfit, while you have something on or something you could put on
      var dressy = !!W && (worn.length > 0 || have.some(function (id) { return s.items[id] === pl && slotOf(id) != null; }));
      var mine = have.filter(function (id) { return bagHit(id, q) && !(dressy && worn.indexOf(id) >= 0); }).sort(byName);
      var theirs = near.filter(function (id) { return bagHit(id, q); }).sort(az ? byName : function (a, b) { return (rank[kinds[a]] - rank[kinds[b]]) || byName(a, b); });
      var list = !have.length ? '<div class="kp-empty">Nothing yet.</div>'
        : !mine.length ? (q ? (theirs.length ? '' : '<div class="kp-empty">Nothing matches “' + esc(String(st.bagQ || '').trim()) + '”.</div>') : '<div class="kp-empty">Nothing else.</div>')
          : az ? '<div class="kp-bag">' + mine.map(mineTile).join('') + '</div>'
            : BAG_KINDS.map(function (k) {
              var ids = mine.filter(function (id) { return kinds[id] === k[0]; });
              return ids.length ? '<h3 class="kp-micro kp-bag-h">' + esc(k[1]) + '<span class="kp-bag-n">' + ids.length + '</span></h3><div class="kp-bag">' + ids.map(mineTile).join('') + '</div>' : '';
            }).join('');
      p._bag.innerHTML = loadStrip(wl) + (dressy ? '<div class="kp-bag-body">' : '') + '<div class="kp-bag-mine' + (az ? ' is-az' : '') + '">' + list + '</div>' + (dressy ? outfitCol(worn) + '</div>' : '') +
        (MANY ? (T4.length ? '<div class="kp-give-zone">' + icon('send', 16) + ' <span>' + (T4.length === 1 ? 'Drop here to ' + (T4[0].same ? 'hand' : 'send') + ' it to ' + esc(T4[0].name) : 'Drop here to pass it on') + '</span></div>' : '') +
          by4.map(function (x) { var ids = theirs.filter(function (id) { return x.items.indexOf(id) >= 0; }); return ids.length ? '<div class="kp-ptools"><span class="kp-micro">' + esc(x.name) + ' carries</span></div><div class="kp-bag is-theirs">' + ids.map(function (id) { return tile(id, false); }).join('') + '</div>' : ''; }).join('')
        : s.p[them].joined ? '<div class="kp-give-zone">' + icon('send', 16) + ' <span>' + (v.partner.same ? 'Drop here to hand it to ' + esc(themName()) : 'Drop here to send it to ' + esc(themName()) + (U('sendZone', '') ? ' — ' + esc(U('sendZone', '')) : '')) + '</span></div>' : '') +
        (theirs.length && !MANY ? '<div class="kp-ptools"><span class="kp-micro">' + esc(themName()) + ' carries</span></div><div class="kp-bag is-theirs">' + theirs.map(function (id) { return tile(id, false); }).join('') + '</div>' : '') +
        '<p class="kp-muted kp-small kp-pad">Tap a thing for what you can do with it.' + (dressy ? ' Hold clothes a moment, then drag them onto you to put them on, or back into the bag to take them off.' : '') + (solo || (MANY && !T4.length) ? '' : ' Hold and drag it onto ' + esc(MANY ? (T4.length === 1 ? T4[0].name : 'somebody at the top') : s.p[them].joined ? themName() : 'your partner') + ' to pass it over.') + '</p>';
      Object.keys(st.pulse).forEach(function (k) { if (k.indexOf('item:') === 0) delete st.pulse[k]; });
    }
    ui.pane.addEventListener('pointerdown', function (ev) {
      var t = ev.target.closest('.kp-tile:not(.is-theirs), .kp-wear[data-item]');
      if (!t || ui.pane._for !== 'bag') return;
      var id = t.getAttribute('data-item'), sl = slotOf(id);
      // a thing inside a bag or a box is taken out first: it is tapped, never dragged
      drag = { id: id, x: ev.clientX, y: ev.clientY, el: t, on: false, pid: ev.pointerId, timer: null, touch: ev.pointerType !== 'mouse', still: t.classList.contains('is-in'),
        worn: t.classList.contains('kp-wear'), slot: sl };
      if (drag.touch && !drag.still) drag.timer = setTimeout(function () { if (drag && !drag.on) startDrag(); }, 260);
    });
    function startDrag() {
      if (!drag) return;
      drag.on = true;
      vibrate(12);
      var it = story.items[drag.id];
      drag.ghost = h('div', 'kp-ghost', thingArt(drag.id, 40) + '<span>' + esc(it.name) + '</span>');
      el.appendChild(drag.ghost);
      el.classList.add('is-dragging');
      // where it would go: its place in the outfit, or back in the bag
      if (drag.worn) el.classList.add('is-drag-worn');
      else if (drag.slot != null) {
        el.classList.add('is-drag-wear');
        var aim = ui.pane.querySelector('.kp-slot[data-slot="' + drag.slot + '"]') || ui.pane.querySelector('.kp-outfit');
        if (aim) aim.classList.add('is-aim');
      }
      if (MANY) { var T4 = takers(); el.querySelectorAll('.kp-seats [data-seat]').forEach(function (b) { b.classList.toggle('is-can', T4.some(function (q) { return q.lane === b.getAttribute('data-seat'); })); }); }
      moveGhost(drag.x, drag.y);
    }
    function moveGhost(x, y) { if (drag && drag.ghost) { drag.ghost.style.left = x + 'px'; drag.ghost.style.top = y + 'px'; } }
    function dropTarget(x, y) {
      var t = document.elementFromPoint(x, y);
      if (!t) return null;
      if (MANY && drag && !drag.worn) { var s4 = t.closest('.kp-seats [data-seat]'), x4 = s4 && s4.getAttribute('data-seat'); if (x4 && takers().some(function (q) { return q.lane === x4; })) return '@' + x4; }
      if (t.closest('.kp-mate') || t.closest('.kp-give-zone')) return 'partner';
      if (!drag) return null;
      if (!drag.worn && drag.slot != null && t.closest('.kp-outfit')) return 'wear';
      if (drag.worn && t.closest('.kp-bag-all') && !t.closest('.kp-outfit')) return 'off';
      return null;
    }
    function dragDone() {
      el.classList.remove('is-dragging', 'is-drop-over', 'is-drop-wear', 'is-drop-off', 'is-drag-wear', 'is-drag-worn');
      if (MANY) el.querySelectorAll('.kp-seats [data-seat]').forEach(function (b) { b.classList.remove('is-can', 'is-over'); });
      ui.pane.querySelectorAll('.kp-slot.is-aim').forEach(function (x) { x.classList.remove('is-aim'); });
      var o = ui.pane.querySelector('.kp-outfit.is-aim'); if (o) o.classList.remove('is-aim');
    }
    window.addEventListener('pointermove', onDragMove, { passive: false });
    // on a touch screen a finger that moves is a scroll, unless a long press has already picked the
    // thing up: then the page must not scroll away under it (that ends the drag), and the phone's own
    // long-press menu has no business opening
    function onTouchMove(ev) { if (drag && drag.on && ev.cancelable) ev.preventDefault(); }
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    ui.pane.addEventListener('contextmenu', function (ev) { if (ev.target.closest('.kp-tile, .kp-wear')) ev.preventDefault(); });
    window.addEventListener('pointerup', onDragEnd);
    window.addEventListener('pointercancel', onDragCancel);
    function onDragMove(ev) {
      if (!drag) return;
      var dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
      if (!drag.on) {
        if (Math.abs(dx) + Math.abs(dy) > 8) {
          if (drag.touch || drag.still) { clearTimeout(drag.timer); drag = null; return; }   // a scroll, not a drag
          startDrag();
        } else return;
      }
      ev.preventDefault();
      moveGhost(ev.clientX, ev.clientY);
      var over = dropTarget(ev.clientX, ev.clientY);
      el.classList.toggle('is-drop-over', over === 'partner');
      if (MANY) el.querySelectorAll('.kp-seats [data-seat]').forEach(function (b) { b.classList.toggle('is-over', over === '@' + b.getAttribute('data-seat')); });
      el.classList.toggle('is-drop-wear', over === 'wear');
      el.classList.toggle('is-drop-off', over === 'off');
    }
    function onDragEnd(ev) {
      if (!drag) return;
      var d = drag, tg = d.on ? dropTarget(ev.clientX, ev.clientY) : null; drag = null;
      clearTimeout(d.timer);
      if (d.ghost) d.ghost.remove();
      dragDone();
      if (d.on) {
        dragAt = Date.now();
        if (tg === 'partner') passItem(d.id);
        else if (tg && tg.charAt(0) === '@') passItem(d.id, tg.slice(1));
        else if (tg === 'wear' || tg === 'off') wearIt(d.id, tg === 'wear');
      }
      // a tap opens the thing's menu on its click (see below): opened here, at the finger's lifting,
      // the click that follows would land on a button in it
    }
    var dragAt = 0;
    function onDragCancel() { if (drag) { clearTimeout(drag.timer); if (drag.ghost) drag.ghost.remove(); drag = null; dragDone(); } }
    ui.pane.addEventListener('click', function (ev) {
      var mt = ev.target.closest('.kp-tile:not(.is-theirs), .kp-wear[data-item]');
      if (mt && ui.pane._for === 'bag') { if (Date.now() - dragAt > 400) itemSheet(mt.getAttribute('data-item')); return; }
      var hd = ev.target.closest('.kp-hand[data-hand]');
      if (hd && ui.pane._for === 'bag') { itemSheet(hd.getAttribute('data-hand')); return; }
      var t = ev.target.closest('.kp-tile.is-theirs');
      if (t && ui.pane._for === 'bag') toast((MANY ? nameOf(S().items[t.getAttribute('data-item')]) : themName()) + ' has that. Ask them to pass it over — or drag it from their bag.');
    });
    // (of several: to, or whoever could have it; when that could be more than one, you are asked)
    function passItem(id, to) {
      var s = S(), Q = s.p[them];
      if (MANY) {
        var T4 = takers().filter(function (q) { return !to || q.lane === to; }), over = function (q) { send({ type: q.same ? 'give' : 'send', item: id, to: q.lane }); sfx('send'); };
        if (T4.length === 1) { over(T4[0]); return; }
        if (!T4.length) { submit('send ' + story.items[id].name.toLowerCase()); return; }   // (the story says why not)
        var bd = h('div', 'kp-table', T4.map(function (q) { return '<button type="button" class="kp-pick-s" data-seat="' + q.lane + '" style="--c:' + colorVar(q.lane) + '">' + SE.disc(story, q.lane) + '<span class="kp-pick-t"><b>' + esc(q.name) + '</b><span>' + esc(q.same ? 'Here with you' : q.roomName) + '</span></span></button>'; }).join(''));
        var sh = openSheet({ title: 'Who gets it?', kicker: story.items[id].name, body: bd });
        bd.addEventListener('click', function (ev) { var b = ev.target.closest('[data-seat]'), q = b && T4.filter(function (y) { return y.lane === b.getAttribute('data-seat'); })[0]; if (q) { sh.close(); over(q); showStory(); } });
        return;
      }
      if (!Q.joined) { toast('Your partner hasn’t joined yet.'); return; }
      if (Q.room === s.p[pl].room) send({ type: 'give', item: id, to: 'partner' });
      else send({ type: 'send', item: id });
      sfx('send');
    }
    // What is known of a thing, label and value: what the open world knows of it (its weight and
    // size exactly, what it is made of and good for, whose it is, how it is now, what is in it),
    // and the clue it is.
    // what is known of a thing, briefly: its weight and stuff in a line ("5 ounces · wool"), and
    // what matters beside: what it is good for, whose it is, open or lit, what is in it
    // its weight (what it is made of is in its facts, Made of)
    // (a story may keep either back for a while: what your own hand weighs, or is made of)
    function hidden(th, fact) { return !!th && typeof th.concealed === 'function' && th.concealed(S(), fact, pl); }
    function lineOf(id) {
      var th = worldThing(id); if (!th) return '';
      var wt = !hidden(th, 'weight') && typeof th.exactWeight === 'function' ? th.exactWeight() : '', mn = !hidden(th, 'made') && th.material && th.material.name;
      return th.madeOf ? wt : [wt, mn ? String(mn).replace(/[_-]+/g, ' ') : ''].filter(Boolean).join(' · ');
    }
    function factsOf(id) {
      var th = worldThing(id), it = story.items[id] || {}, s = S(), v = game.view(pl), out = [];
      if (th) {
        var USES = (window.__KeepersWorld && window.__KeepersWorld.USES) || {};
        // what it is made of, and roughly what it would fetch (the story's own things are beyond price, or beside the point)
        if (th.madeOf && !hidden(th, 'made')) out.push(['Made of', cap(String(th.madeOf).replace(/[_-]+/g, ' '))]);
        if (th.worthWord && !hidden(th, 'worth') && (!th.plot || (th.o && th.o.value != null))) out.push(['Worth', cap(th.worthWord) + (th.dear ? ', and dear to its owner' : '')]);
        if (th.gives && th.gives.length) out.push(['Good for', th.gives.map(function (g) { return USES[g] || g; }).join(', ')]);
        if (th.owner && !th.plot && story.npcs[th.owner] && (!game.world.ownerKnown || game.world.ownerKnown(s, pl, id))) out.push(['Belongs to', story.npcs[th.owner].name]);
        var how = [], open = th.holds && th.isOpen ? th.isOpen(s) : true;
        if (typeof th.lit === 'function') how.push(th.lit(s) ? 'lit' : 'not lit');
        if (th.holds && th.lidded) how.push(open ? 'open' : 'shut');
        if (how.length) out.push(['State', cap(how.join(', '))]);
        if (th.holds && open) {
          var ins = (game.world.inside ? game.world.inside(s, id) : []).map(function (x) { var t = worldThing(x), i = story.items[x]; return t ? t.the : i ? 'the ' + i.name : ''; }).filter(Boolean);
          out.push(['Inside', ins.length ? cap(ins.join(', ')) : 'Nothing']);
        }
      }
      var c = it.clue && story.clues && story.clues[it.clue];
      if (c && s.clues && s.clues[it.clue]) out.push(['Clue', c.title]);
      return out;
    }
    // a lens in hand, for a close look at something else (the lens only looks when asked)
    function lensFor(id) { var v = game.view(pl), k = v.world && (v.world.kit || []).filter(function (x) { return x.cap === 'magnify' && x.have && x.item !== id; })[0]; return k || null; }
    // a thing's actions: the ones you reach for, two to a row, and the rest (touch, smell, weigh,
    // give …) folded under More, which stays as you left it
    var ITEM_MAIN = { fist: 1, examine: 1, closely: 1, view: 1, cap: 1, solve: 1, wear: 1, open: 1, eat: 1, drink: 1, light: 1, form: 1, read: 1, use: 1, drop: 1, out: 1, take: 1, sit: 1, inside: 1, pass: 1 };
    var moreOpen = false;
    function actionsHtml(list) {
      var btn = function (a) { return '<button type="button" class="kp-act-btn' + (a.tool ? ' is-tool' : '') + '" data-i="' + a.i + '">' + esc(a.label) + '</button>'; };
      var main = list.filter(function (a) { return a.main; }), rest = list.filter(function (a) { return !a.main; });
      // with so few, nothing is worth folding away
      if (rest.length < 2) { main = list; rest = []; }
      return '<div class="kp-actions is-grid">' + main.map(btn).join('') + '</div>' +
        (rest.length ? '<button type="button" class="kp-act-more" data-more="1" aria-expanded="' + moreOpen + '">' + (moreOpen ? 'Less' : 'More') + '</button>' +
          '<div class="kp-actions is-grid is-more"' + (moreOpen ? '' : ' hidden') + '>' + rest.map(btn).join('') + '</div>' : '');
    }
    function moreToggle(ev) {
      var m = ev.target.closest('[data-more]'); if (!m) return false;
      var box = m.nextElementSibling; moreOpen = box.hidden;
      box.hidden = !moreOpen; m.textContent = moreOpen ? 'Less' : 'More'; m.setAttribute('aria-expanded', String(moreOpen));
      return true;
    }
    // a thing you carry: what you can do with it, [key, label, command or null, words to start typing]
    function itemActs(id) {
      var it = story.items[id], s = S(), v = game.view(pl), nm = it.name.toLowerCase();
      var acts = [['examine', 'Examine it', 'examine ' + nm], ['use', 'Use it on…', null], ['combine', 'Put it together with…', null]];
      var people = v.npcs.slice();
      people.forEach(function (n) { acts.push(['show', 'Show it to ' + story.npcs[n].name, 'show ' + nm + ' to ' + story.npcs[n].name.toLowerCase()]); });
      // (of several: to whoever could have it)
      var T4 = takers(), pass4 = T4.length === 1 ? (T4[0].same ? 'Hand it to ' : 'Send it to ') + T4[0].name : 'Pass it on…';
      if (MANY) {
        if (T4.length) acts.push(['pass', pass4, null]);
        if (lookers()) acts.push(['look', 'Ask ' + themName() + ' to look at it', null]);
      } else if (s.p[them].joined) {
        acts.push(['pass', v.partner.same ? 'Hand it to ' + themName() : 'Send it to ' + themName(), null]);
        if (!both) acts.push(['look', 'Ask ' + themName() + ' to look at it', null]);
      }
      var th = it.w && game.world ? game.world.thing(id) : null;
      if (th) {
        var isWorn = v.world && v.world.worn.indexOf(id) >= 0, C = th.cls;
        acts = [['examine', 'Examine it', 'examine ' + nm]];
        if (lensFor(id)) acts.push(['closely', 'Look closely', 'look closely at ' + nm]);
        if (C === 'Wearable' || C === 'Bag') acts.push(['wear', isWorn ? 'Take it off' : (C === 'Bag' ? 'Sling it over your shoulder' : 'Put it on'), (isWorn ? 'take off ' : 'wear ') + nm]);
        if (th.holds && th.lidded) acts.push(['open', th.isOpen(s) ? 'Close it' : 'Open it', (th.isOpen(s) ? 'close ' : 'open ') + nm]);
        if (C === 'Food') acts.push(['eat', 'Eat it', 'eat ' + nm]);
        if (C === 'Drink') acts.push(['drink', 'Drink it', 'drink ' + nm]);
        if (C === 'Light') acts.push(['light', th.lit(s) ? 'Put it out' : 'Light it', (th.lit(s) ? 'put out ' : 'light ') + nm]);
        // a thing that takes another shape (see `forms` in keepers-world.js): put it in it, or back
        var fm = th.o && th.o.forms ? String(th.o.forms).split(/\s+/)[0] : '', fa = FORM_ACTS[fm];
        if (fa) { var fon = th.state(s, 'form') === fm; if (fon ? fa[0] : fa[2]) acts.push(['form', fon ? fa[0] : fa[2], (fon ? fa[1] : fa[3]) + nm]); }
        if (C === 'Readable') acts.push(['read', 'Read it', 'read ' + nm]);
        // a puzzle on it (a crossword): do it (below, with its other views)
        acts.push(['feel', 'Touch it', 'touch ' + nm], ['smell', 'Smell it', 'smell ' + nm], ['weigh', 'Weigh it', 'weigh ' + nm]);
        acts.push(['use', 'Use it on…', null]);
        people.forEach(function (n) { acts.push(['give', 'Give it to ' + story.npcs[n].name, 'give ' + nm + ' to ' + story.npcs[n].name.toLowerCase()]); });
        v.items.forEach(function (bid) { var b = bid !== id && story.items[bid].w ? game.world.thing(bid) : null; if (b && b.holds && b.isOpen(s) && String(s.items[id]) !== 'in:' + bid) acts.push(['put', 'Put it in the ' + b.name, 'put ' + nm + ' in ' + b.name.toLowerCase()]); });
        if (MANY) { if (T4.length) acts.push(['pass', pass4, null]); } else if (s.p[them].joined) acts.push(['pass', v.partner.same ? 'Hand it to ' + themName() : 'Send it to ' + themName(), null]);
      }
      // a thing in a bag or a box you carry: taken out, not put down (and only handed over, never sent, from there)
      var inBox = String(s.items[id] || '').indexOf('in:') === 0 ? worldThing(String(s.items[id]).slice(3)) : null;
      if (inBox) acts = acts.filter(function (a) { return a[0] !== 'wear' && !(a[0] === 'pass' && !(MANY ? near4().length : v.partner.same)); });
      // what it lets you do comes first, after a look at it: a picture, or what is written on it, in the viewer
      var gv = givesOf(id), ci = 1, kind = kindOf(id, v.world ? v.world.worn : []), pc = picOf(id);
      var look = pc || picKey(id) ? 'Look at it' : kind === 'paper' || docFor(id) ? 'Read it' : '';
      if (look) { acts = acts.filter(function (a) { return a[0] !== 'read'; }); acts.splice(ci++, 0, ['view', look, null]); }
      gv.forEach(function (g) { var c = CAPS[g]; if (c[1]) acts.splice(ci++, 0, ['cap', c[1], /\s$/.test(c[2]) ? null : c[2], c[2]]); });
      acts.push(inBox ? ['out', 'Take it out of ' + inBox.the, 'take ' + nm] : ['drop', 'Put it down here', 'drop ' + nm]);
      // its other views: its puzzle, its back, its inside, a search of it (an open box's "Open it" is already there)
      viewActs(id, { read: acts.some(function (a) { return a[0] === 'read' || a[0] === 'view'; }) }).filter(function (x) { return !/^Open it$/.test(x[0]); }).reverse().forEach(function (x) { acts.splice(ci, 0, [/^Do the|^Try /.test(x[0]) ? 'solve' : 'inside', x[0], x[1]]); });
      // a part of you: looked at, touched, used as a hand is; never weighed, given away or put down
      if (it.part) acts = acts.filter(function (a) { return /^(examine|closely|view|solve)$/.test(a[0]); }).concat([['fist', 'Make a fist', 'close ' + nm], ['feel', 'Touch it', 'touch ' + nm], ['smell', 'Smell it', 'smell ' + nm]]);
      return acts;
    }
    function itemSheet(id) {
      var it = story.items[id], s = S(), v = game.view(pl), nm = it.name.toLowerCase();
      var body = h('div', 'kp-item-sheet');
      var acts = itemActs(id), kind = kindOf(id, v.world ? v.world.worn : []), pc = picOf(id);
      var at = whereOf(id, v.world ? v.world.load : null, v.world ? v.world.worn : []), facts = factsOf(id), line = lineOf(id), tileEl = ui.pane.querySelector('.kp-tile[data-item="' + id + '"]');
      // a thing that takes a shape changes it at a tap on its picture: [what the tap does, its command]
      function shape() {
        var t = worldThing(id), fm = t && t.o && t.o.forms ? String(t.o.forms).split(/\s+/)[0] : '', fa = FORM_ACTS[fm];
        if (!fa) return null;
        var on = t.state(S(), 'form') === fm;
        return (on ? fa[0] : fa[2]) ? [on ? fa[0] : fa[2], (on ? fa[1] : fa[3]) + nm] : null;
      }
      var with4 = near4().map(function (q) { return q.name; });
      var with_ = MANY ? (with4.length ? esc(SE.names(with4)) + (with4.length > 1 ? ' are' : ' is') + ' here with you.' : '') : v.partner.same && s.p[them].joined ? esc(themName()) + ' is here with you.' : '';
      var mine = it.w ? ownKey(id) : null;
      body.innerHTML = '<div class="kp-item-head">' +
        (pc ? '<button type="button" class="kp-pic kp-item-pic" data-view="1" aria-label="Look at ' + esc(pc.title) + '" title="Look at it"><img alt="" draggable="false" src="' + esc(picUri(pc)) + '"></button>'
          : shape() ? '<button type="button" class="kp-item-shape" data-shape="1" aria-label="' + esc(shape()[0]) + '" title="' + esc(shape()[0]) + '">' + thingArt(id, 56) + '</button>'
          : picKey(id) ? '<button type="button" class="kp-item-shape" data-view="1" aria-label="Look at it" title="Look at it">' + thingArt(id, 56) + '</button>'
          : mine ? '<button type="button" class="kp-item-shape" data-tv="' + esc(mine) + '" data-t="' + esc(viewTitle(id, '', 'things')) + '" aria-label="Look at it" title="Look at it">' + thingArt(id, 56) + '</button>' : thingArt(id, 56)) +
        '<div class="kp-item-meta">' + (line ? '<p class="kp-item-line">' + esc(line) + '</p>' : '') +
        (facts.length ? '<dl class="kp-facts">' + facts.map(function (f) { return '<dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd>'; }).join('') + '</dl>' : '') +
        (with_ ? '<p class="kp-muted kp-small kp-item-with">' + with_ + '</p>' : '') + '</div></div>' +
        viewsOf(id) + actionsHtml(acts.map(function (a, i) { return { i: i, label: a[1], tool: a[0] === 'cap', main: !!ITEM_MAIN[a[0]] || !!it.part }; }));
      var SL = (window.__KeepersWorld && window.__KeepersWorld.SLOTS) || {}, onYou = at === 'worn' && SL[slotOf(id)] ? cap(SL[slotOf(id)]) : '';
      var sh = openSheet({ title: it.name.charAt(0).toUpperCase() + it.name.slice(1), kicker: kind === 'self' ? kindLabel(kind) : (onYou || WHERE_LONG[at] || (at ? cap(at) : 'In your bag')) + (kind ? ' · ' + kindLabel(kind) : ''), body: body });
      // what is written on it: shown once it has been read (reading it now, if it hasn't)
      var again = function () { if (!st.closed && story.items[id] && game.view(pl).items.indexOf(id) >= 0) itemSheet(id); };
      var readIt = function () {
        if (openViewer(id, tileEl, again)) return;
        submit('read ' + nm);
        if (!openViewer(id, tileEl, again)) showStory();
      };
      body.addEventListener('click', function (ev) {
        if (ev.target.closest('[data-view]')) { openViewer(id, tileEl, again); return; }
        var sb = ev.target.closest('[data-shape]');
        if (sb) {
          var sp = shape(); if (!sp) return;
          // the sheet stays: the picture turns to its new shape where it is
          sb.classList.add('is-changing'); submit(sp[1]);
          setTimeout(function () { var n = shape(); sb.innerHTML = thingArt(id, 56); sb.classList.remove('is-changing'); if (n) { sb.setAttribute('aria-label', n[0]); sb.title = n[0]; } }, 180);
          return;
        }
        var tv = ev.target.closest('[data-tv]');
        if (tv) { viewThing(tv.getAttribute('data-tv'), tv.getAttribute('data-t'), tileEl, { id: id, back: again }); return; }
        if (moreToggle(ev)) return;
        var b = ev.target.closest('[data-i]'); if (!b) return;
        var a = acts[+b.getAttribute('data-i')];
        // weighing, with scales to hand: the thing goes in one pan, and you put weights in the other
        if (a[0] === 'weigh' && openScales(id, nm)) return;
        sh.close();
        if (a[2]) { submit(a[2]); showStory(); }
        else if (a[0] === 'cap') setInput(a[3]);
        else if (a[0] === 'view') readIt();
        else if (a[0] === 'use' || a[0] === 'combine') { if (stage) { showStory(); stage.aim(a[0], id); } else setInput(a[0] === 'use' ? 'use ' + nm + ' on ' : 'combine ' + nm + ' with '); }
        else if (a[0] === 'pass') { if (!MANY || takers().length < 2) showStory(); passItem(id); }
        else if (a[0] === 'look') { send({ type: 'ping', what: 'look', target: { t: 'item', id: id } }); toast('Sent to ' + themName()); }
      });
    }

    // ---- what is here, where you stand: who, what lies about, what is on what, and the room's
    // furniture, each a tap from what you can do with it (no need to type to find out)
    var HOW_ON = { on: 'On ', in: 'In ', under: 'Under ', by: 'By ' };
    // what is around, each thing with what it is in or on or by (at), what is on it (kids), and
    // whether you could take it (a thing of the story's own lying here, or a portable one)
    function around() {
      var a = null; try { a = game.around ? game.around(pl) : null; } catch (x) { a = null; }
      if (!a || !a.things) return null;
      var by = {};
      a.things.forEach(function (t) {
        by[t.id] = t; t.kids = [];
        var th = worldThing(t.id);
        t.take = !!story.items[t.id] && (!th || th.plot ? !(th && th.o && th.o.take === false) : !!t.take);
      });
      a.things.forEach(function (t) { var at = t.on && by[t.on] ? t.on : t.near && by[t.near] ? t.near : null; if (at && at !== t.id) { t.at = at; by[at].kids.push(t); } });
      a.by = by;
      return a;
    }
    // a picture of it only where there is one (painted, or drawn for the story): no stand-in box
    function hereTile(t) {
      var it = story.items[t.id], art = ownKey(t.id) || picKey(t.id) || (it && it.art) ? thingArt(t.id, 30) : '';
      return '<button type="button" class="kp-here-t' + (t.take ? ' is-take' : '') + (art ? '' : ' is-bare') + '" data-th="' + esc(t.id) + '">' + art + '<span>' + esc(t.name) + '</span></button>';
    }
    function hereSheet() {
      var a = around(), v = game.view(pl); if (!a) return;
      var body = h('div', 'kp-here');
      var people = v.npcs.filter(function (n) { return story.npcs[n]; });
      var loose = a.things.filter(function (t) { return t.k === 'small' && !t.at; });
      var holders = a.things.filter(function (t) { return t.kids.length && !t.at; });
      var rest = a.things.filter(function (t) { return t.k !== 'small' && !t.kids.length && !t.at && t.shape !== 'door'; });
      var html = '';
      if (people.length) html += '<h3 class="kp-micro">People</h3><div class="kp-here-row">' + people.map(function (n) { return '<button type="button" class="kp-here-t is-who" data-npc="' + esc(n) + '">' + faceArt(n, 30) + '<span>' + esc(story.npcs[n].name) + '</span></button>'; }).join('') + '</div>';
      if (loose.length) html += '<h3 class="kp-micro">About the room</h3><div class="kp-here-row">' + loose.map(hereTile).join('') + '</div>';
      holders.forEach(function (b) {
        var how = HOW_ON[b.kids[0].on ? 'in' : (b.kids[0].how || 'on')] || 'On ';
        html += '<h3 class="kp-micro kp-here-at">' + esc(how) + '<button type="button" class="kp-here-link" data-th="' + esc(b.id) + '">' + esc((/^(the|an?|your|my|his|her|its|our|their|\S+[’']s?)\s/i.test(b.name) ? '' : 'the ') + b.name) + '</button></h3><div class="kp-here-row">' + b.kids.map(hereTile).join('') + '</div>';
      });
      if (rest.length) html += '<h3 class="kp-micro">The room</h3><div class="kp-here-row is-quiet">' + rest.map(hereTile).join('') + '</div>';
      body.innerHTML = html || '<p class="kp-muted">Nothing here that you can see.</p>';
      var sh = openSheet({ title: story.rooms[S().p[pl].room].name, kicker: 'What’s here', body: body });
      body.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-th]'), n = ev.target.closest('[data-npc]');
        if (n) { sh.close(); submit('talk to ' + story.npcs[n.getAttribute('data-npc')].name.toLowerCase()); showStory(); return; }
        if (b) hereThing(b.getAttribute('data-th'), hereSheet);
      });
    }
    // a thing where you are, not carried: what you can do with it, [label, command]
    function hereActs(id, a) {
      var t = a ? a.by[id] : null, it = story.items[id] || (story.features || {})[id]; if (!it) return [];
      var th = worldThing(id), s = S(), nm = String((t && t.name) || it.name).toLowerCase(), C = th ? th.cls : '';
      var acts = [['Examine it', 'examine ' + nm]];
      // what the story itself would have you do with it ("Open the fuse box")
      if (it.chipCmd && it.chipLabel && !/^(examine|look at|x) /.test(it.chipCmd)) acts.push([it.chipLabel, it.chipCmd]);
      if (lensFor(id) && (!t || t.k === 'small' || !t.person)) acts.push(['Look closely', 'look closely at ' + nm]);
      var pa = game.puzzleAct ? game.puzzleAct(id) : null;
      if (pa) acts.push([pa[0], pa[1]]);
      if (canTakeHere(id)) acts.push(['Take it', 'take ' + nm]);
      if (th && th.holds) { var open = !th.isOpen || th.isOpen(s); if (th.lidded) acts.push([open ? 'Close it' : 'Open it', (open ? 'close ' : 'open ') + nm]); if (open) acts.push(['Look inside', 'look in ' + nm]); }
      if (C === 'Seat') acts.push(['Sit on it', 'sit on ' + nm]);
      if (C === 'Readable') acts.push(['Read it', 'read ' + nm]);
      if (C === 'Light' && th.lit) acts.push([th.lit(s) ? 'Put it out' : 'Light it', (th.lit(s) ? 'put out ' : 'light ') + nm]);
      if (C === 'Food') acts.push(['Eat it', 'eat ' + nm]);
      if (C === 'Drink') acts.push(['Drink it', 'drink ' + nm]);
      if (t && t.k !== 'small') acts.push(['Search it', 'search ' + nm]);
      acts.push(['Touch it', 'touch ' + nm], ['Smell it', 'smell ' + nm]);
      return acts;
    }
    // back: what a close goes back to
    function hereThing(id, back) {
      var a = around(), t = a ? a.by[id] : null;
      var it = story.items[id] || (story.features || {})[id]; if (!it) return;
      var th = worldThing(id), acts = hereActs(id, a);
      var where = t && t.at ? (HOW_ON[t.on ? 'in' : (t.how || 'on')] || 'On ') + 'the ' + (a.by[t.at].name || '') : t && t.k === 'small' ? 'About the room' : 'Here';
      var key = ownKey(id) || picKey(id);
      // what it is made of, what it would fetch, and whose it is: what you weigh before you take or trade it
      var facts = th ? factsOf(id).filter(function (f) { return /^(Made of|Worth|Belongs to|State)$/.test(f[0]); }) : [];
      var body = h('div', 'kp-item-sheet');
      body.innerHTML = '<div class="kp-item-head">' + (key ? '<button type="button" class="kp-item-shape" data-tv="1" aria-label="Look at it" title="Look at it">' + thingArt(id, 56) + '</button>' : tileArt(id, 56)) +
        '<div class="kp-item-meta">' + (lineOf(id) ? '<p class="kp-item-line">' + esc(lineOf(id)) + '</p>' : '') +
        (facts.length ? '<dl class="kp-facts">' + facts.map(function (f) { return '<dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd>'; }).join('') + '</dl>' : '') + '</div></div>' +
        actionsHtml(acts.map(function (x, i) { return { i: i, label: x[0], main: !/^(Touch|Smell|Search) it$/.test(x[0]) }; }));
      var left = false;
      var sh = openSheet({ title: cap((t && t.name) || it.name), kicker: where, body: body, onClose: function (how) { if (how === 'user' && back && !left) setTimeout(back, 0); } });
      body.addEventListener('click', function (ev) {
        if (ev.target.closest('[data-tv]')) { left = true; viewThing(key, viewTitle(id, '', 'things'), null, { id: id, back: function () { hereThing(id, back); } }); return; }
        if (moreToggle(ev)) return;
        var b = ev.target.closest('[data-i]'); if (!b) return;
        left = true; sh.close(); submit(acts[+b.getAttribute('data-i')][1]); showStory();
      });
    }

    // Weighing at the scales (carried, or to hand where you are): the thing in one pan, and the
    // weights dragged into the other until the beam rides level; then the world says what it weighs.
    var OZ_KG = 35.27396195;
    function scalesFor(id) {
      var W = game.world, th = worldThing(id);
      if (!W || !W.toolFor || !th || !Mini || !Mini.kinds || Mini.kinds.indexOf('scales') < 0) return null;
      var sc = null; try { sc = W.toolFor(S(), pl, 'weigh'); } catch (x) { return null; }
      // a spring balance has a hook and a dial, not pans and weights: it answers in words
      if (!sc || sc === th || /spring/.test(sc.name) || th.o.bolted || !th.liftable || !(th.kg > 0)) return null;
      var oz = th.kg * OZ_KG;
      if (oz > 63) return null;      // more than the box of weights can balance: the plain answer will do
      return { sc: sc, th: th, load: oz < 1 ? Math.max(0.25, Math.round(oz * 4) / 4) : Math.round(oz) };
    }
    function openScales(id, nm) {
      var w = scalesFor(id); if (!w) return false;
      var body = h('div', 'kp-pz kp-weigh');
      var hostEl = body.appendChild(h('div', 'kp-pz-host'));
      var out = body.appendChild(h('div', 'kp-pz-out')); out.hidden = true;
      var spec = { kind: 'scales', load: w.load, loadThe: w.th.the, loadArt: thingArt(id, 64), doneText: 'Level', coolKey: 'scales:' + id, startText: 'Drag weights into the empty pan.' };
      var api = {
        solved: function () {
          var r = game.parse(pl, 'weigh ' + nm); if (!r.ev) return;
          var from = game.log.length;
          send(r.ev);
          game.log.slice(from).forEach(function (m) {
            if (m.to !== pl || (m.k !== 'narr' && m.k !== 'sys')) return;
            out.hidden = false;
            var d = h('p', m.k === 'sys' ? 'kp-muted' : ''); d.innerHTML = rich(m.text); out.appendChild(d);
          });
        },
        sfx: function (n) { sfx(n); },
        haptic: function (ms) { vibrate(ms); }
      };
      var ctl;
      try { ctl = Mini.open(hostEl, spec, api); } catch (x) { console.error('[keepers]', x); return false; }
      openSheet({ title: cap(w.sc.name), kicker: 'Weighing ' + w.th.the, body: body, cls: 'is-puzzle', onClose: function () { try { ctl.destroy(); } catch (x) { /* ignore */ } } });
      return true;
    }

    // a shape and the way back: [undo it, its command, do it, its command]
    var FORM_ACTS = {
      open: ['Close it', 'close ', 'Open it', 'open '], closed: ['Open it', 'open ', 'Close it', 'close '],
      folded: ['Unfold it', 'unfold ', 'Fold it up', 'fold '], unfolded: ['Fold it up', 'fold ', 'Unfold it', 'unfold '],
      extended: ['Wind it in', 'close ', 'Draw it out', 'extend '], collapsed: ['Draw it out', 'extend ', 'Close it up', 'collapse '],
      capped: ['Take the cap off', 'uncap ', 'Put the cap on', 'cap '], uncoiled: ['Coil it up', 'coil ', 'Uncoil it', 'uncoil '], unwound: ['Wind it up', 'wind ', 'Unwind it', 'unwind '], unrolled: ['Roll it up', 'roll up ', 'Unroll it', 'unroll '],
      uncovered: ['Cover it', 'cover ', 'Uncover it', 'uncover '], untied: ['Tie it up', 'tie ', 'Untie it', 'untie '], unwrapped: [null, null, 'Unwrap it', 'unwrap ']
    };
    // a thing's closer looks, in its sheet: one of them, a part of it, its inside, the back of it
    function viewsOf(id) {
      var vw = I && I.views && story.items[id] && story.items[id].w ? I.views(SET, id) : [];
      if (!vw.length) return '';
      return '<div class="kp-views" role="group" aria-label="Closer looks">' + vw.map(function (x) {
        var t = viewTitle(id, x.v, x.v === 'back' ? 'pictures' : 'things');
        return '<button type="button" class="kp-view-btn' + (x.v === 'back' ? ' is-pic' : '') + '" data-tv="' + esc(x.key) + '" data-t="' + esc(t) + '" aria-label="' + esc(t) + '" title="' + esc(t) + '"><img alt="" draggable="false" src="' + esc(I.url(x.key)) + '"></button>';
      }).join('') + '</div>';
    }
    // ---- case board
    // ---- the case board (keepers-board.js)
    function renderBoard(p) {
      var Bd = window.__KeepersBoard;
      if (!Bd) { p.innerHTML = '<div class="kp-empty">The case board didn’t load. Reload the page to try again.</div>'; return; }
      if (!p._mod) p._mod = Bd.mount(p, boardHost());
      else p._mod.update();
    }
    function boardHost() {
      return {
        story: story, set: SET, me: pl, them: them, lanes: LANES, art: A,
        state: function () { return S(); },
        names: function () { var o = {}; LANES.forEach(function (x) { o[x] = nameOf(x); }); return o; },
        colors: function () { var pr = prefs(); return MANY ? SE.colors(story) : { A: pr.cA, B: pr.cB }; },
        faces: function () { return prefs().faces; },
        send: send,
        sfx: function (n) { sfx(n); }, haptic: function (ms) { vibrate(ms); },
        canAccuse: function () { var s = S(), acc = story.accuse; return !!(acc && !s.ended && !s.accuse[myVoice()] && (!acc.if || game.cond(pl, acc.if))); },
        onAccuse: function () { openAccuse(); },
        talkingTo: function () { return game.view(pl).talking || null; },
        get alone() { return solo || lone(); }, get shared() { return !(solo || lone() || bot); },
        // what you know of a person once you have spoken: their opinion of you, and what they like (keepers-world.js Person.profile)
        profile: function (nid) { var W = game.world, p = W && W.person ? W.person(nid) : null; return p && p.profile ? p.profile(S(), pl) : null; },
        onShowClue: function (cid, npc) {
          var c = story.clues[cid], n = story.npcs[npc]; if (!c || !n) return;
          submit('show ' + c.title.toLowerCase() + ' to ' + n.name.toLowerCase()); showStory();
        },
        onAskLook: function (cid) {
          if (!MANY && !S().p[them].joined) { toast('Your partner hasn’t joined yet.'); return; }
          send({ type: 'ping', what: 'look', target: { t: story.clues[cid] ? 'clue' : 'card', id: cid } }); toast('Shown to ' + themName());
        },
        baseSvg: function (base, by) { return baseSvg(base, by) || ''; }
      };
    }

    // ---- notebook
    function renderNotes(p) {
      var v = game.view(pl), s = S(), c = chap(s.ch) || {};
      var seenPz = {}, pzs = [];
      game.msgsFor(pl).forEach(function (m) { if (m.k === 'puzzle' && !seenPz[m.pid]) { seenPz[m.pid] = 1; pzs.push(m.pid); } });
      var shared = (s.notes && s.notes.shared) || {};
      var mys = mysteries().filter(function (x) { return x[1]; }), th = game.theories ? game.theories().filter(function (id) { return story.puzzles[id]; }) : [], bag = purse();
      var rid = RID.filter(function (r) { return ridDone(r) || (bag && bag.seen('riddle:' + ridId(r))); });
      pzs = pzs.filter(function (id) { return th.indexOf(id) < 0; });
      var goals = v.goals.map(function (g) { return '<li class="' + (g.done ? 'is-done' : '') + '">' + icon(g.done ? 'check' : 'flag', 14) + '<span>' + (g.done ? rich(g.text) : goalHtml(g.text)) + '</span></li>'; }).join('');
      var sig = JSON.stringify([s.ch, goals, v.notes, pzs, s.solved, shared, mys.map(function (x) { return x[1]; }), th, rid.map(ridDone), bag ? [bag.coins(), bag.buttons(SET)] : 0, MANY && talks() ? themName() : 0]);
      if (p._sig === sig) return;
      p._sig = sig;
      var notes = v.notes.map(function (id) { var n = story.notes && story.notes[id]; return n ? '<details class="kp-nb"><summary><b>' + esc(n.title) + '</b></summary><p>' + rich(n.text || '') + '</p></details>' : ''; }).join('');
      p.innerHTML = '<div class="kp-notes">' +
        '<div class="kp-nb-ch"><span class="kp-micro">' + (s.ch ? 'Chapter ' + s.ch : 'Prologue') + '</span><b>' + esc(c.title || '') + '</b><span class="kp-muted">' + esc(c.sub || '') + '</span></div>' +
        '<div class="kp-micro">What you’re after</div><ul class="kp-goals">' + (goals || '<li class="kp-muted">Look around.</li>') + '</ul>' +
        '<button type="button" class="kp-btn" data-a="hint">' + icon('hint', 16) + ' A nudge, please</button>' +
        (bag ? '<div class="kp-purse"><span title="Wishing coins: each buys a hint in a puzzle">' + coinIc(18) + '<b>' + bag.coins() + '</b></span><span title="Buttons won in this story">' + buttonIc(18) + '<b>' + bag.buttons(SET) + '</b></span></div>' : '') +
        (mys.length ? '<div class="kp-micro">Mysteries</div><div class="kp-mys">' + mys.map(function (x) { return '<details class="kp-mys-i' + (x[1] === 2 ? ' is-done' : '') + '"><summary><span class="kp-mys-q">' + (x[1] === 2 ? icon('check', 13) : '?') + '</span><b>' + esc(x[0].title) + '</b>' + (x[1] === 2 ? '<em>Solved</em>' : '') + '</summary><p>' + rich(x[0].text || '') + '</p>' + (x[1] === 2 && x[0].answer ? '<p class="kp-mys-a">' + rich(x[0].answer) + '</p>' : '') + '</details>'; }).join('') + '</div>' : '') +
        (th.length ? '<div class="kp-micro">Work it out</div><div class="kp-pzlist">' + th.map(function (id) { return '<button type="button" class="kp-act-btn is-theory" data-pz="' + id + '">' + icon('hint', 14) + ' ' + esc(story.puzzles[id].title) + '</button>'; }).join('') + '</div>' : '') +
        (pzs.length ? '<div class="kp-micro">Puzzles</div><div class="kp-pzlist">' + pzs.map(function (pid) { var pz = story.puzzles[pid]; return '<button type="button" class="kp-act-btn" data-pz="' + pid + '">' + (s.solved[pid] ? icon('check', 14) : icon('grid', 14)) + ' ' + esc(pz ? pz.title : pid) + (shared[pid] ? ' <span class="kp-muted kp-small">· notes</span>' : '') + '</button>'; }).join('') + '</div>' : '') +
        (rid.length ? '<div class="kp-micro">Brain teasers</div><div class="kp-pzlist">' + rid.map(function (r) { return '<button type="button" class="kp-act-btn" data-ask="' + esc(r.id) + '">' + (ridDone(r) ? icon('check', 14) : '<i class="kp-askdot">?</i>') + ' ' + esc(r.title) + '</button>'; }).join('') + '</div>' : '') +
        (notes ? '<div class="kp-micro">Notebook</div>' + notes : '') +
        '<details class="kp-nb"><summary><b>How to play</b></summary><p>' + rich(story.help || '') + '</p>' + (solo || (MANY ? !talks() : both) ? '' : '<p>Start a line with a quote mark — "like this — to say it to ' + esc(themName()) + '.</p>') + '</details>' +
        '</div>';
    }
    ui.pane.addEventListener('click', function (ev) {
      if (ui.pane._for !== 'notes') return;
      var w = ev.target.closest('.kp-w');
      if (w && !S().ended) { showStory(); submit(w.getAttribute('data-v')); return; }
      var b = ev.target.closest('button'); if (!b) return;
      if (b.getAttribute('data-a') === 'hint') askHint();
      var pid = b.getAttribute('data-pz'); if (pid) openPuzzle(pid);
      if (b.getAttribute('data-ask')) openRiddle(b.getAttribute('data-ask'));
    });

    // ---- chat
    function renderChat(p) {
      var msgs = game.msgsFor(pl).filter(function (m) { return m.k === 'chat' || m.k === 'ping' || m.k === 'pingout' || m.k === 'xfer'; });
      if (!p._built) {
        p._built = true;
        p.innerHTML = '<div class="kp-chat-list"></div><div class="kp-emotes"><span class="kp-micro kp-emotes-k">Send a signal</span>' + EMOTES.map(function (em) { return '<button type="button" class="kp-emote-btn" data-em="' + em[0] + '" title="' + esc(MANY ? em[4].replace('{them}', 'the others').replace('others’s', 'others’') : em[4].replace('{them}', 'your partner')) + '">' + icon(em[1], 16) + '<span>' + esc(em[3]) + '</span></button>'; }).join('') +
          '<button type="button" class="kp-emote-btn" data-a="here" title="Ask ' + (MANY ? 'the others' : 'your partner') + ' to come to where you are">' + icon('ping', 16) + '<span>Come here</span></button></div>' +
          '<form class="kp-chat-form" autocomplete="off"><input class="kp-text-in" maxlength="500" placeholder="Say something to ' + (MANY ? esc(themName()) : 'your partner') + '" enterkeyhint="send" autocomplete="off" autocorrect="off" spellcheck="false"><button type="submit" class="kp-send" aria-label="Send">' + icon('send', 16) + '</button></form>';
        p.querySelector('form').addEventListener('submit', function (ev) {
          ev.preventDefault();
          var inp = p.querySelector('input'), t = inp.value.trim();
          if (t) { send({ type: 'chat', text: t }); inp.value = ''; sfx('send'); }
        });
        p.addEventListener('click', function (ev) {
          var b = ev.target.closest('button, .kp-w'); if (!b) return;
          var dd = b.getAttribute('data-do'), dv = b.getAttribute('data-v');
          if (dd === 'goto') { send({ type: 'go', to: dv, text: 'go to ' + story.rooms[dv].name.toLowerCase() }); showStory(); return; }
          if (dd === 'cmd') { submit(dv); showStory(); return; }
          if (dd === 'pane') { showPane(dv); return; }
          if (dd === 'card') { showCard(dv); return; }
          var em = b.getAttribute('data-em');
          if (em) { send({ type: 'ping', what: 'emote:' + em }); sfx('ping'); }
          if (b.getAttribute('data-a') === 'here') { send({ type: 'ping', what: 'here' }); sfx('ping'); }
        });
      }
      var list = p.querySelector('.kp-chat-list');
      if (!list._on) {
        // the last of it stays in sight when the keyboard takes its room; whoever reads further up is left there
        list._on = true; list._low = true;
        list.addEventListener('scroll', function () { list._low = list.scrollHeight - list.scrollTop - list.clientHeight < 60; }, { passive: true });
        if (window.ResizeObserver) new ResizeObserver(function () { if (list._low) list.scrollTop = list.scrollHeight; }).observe(list);
      }
      if (MANY) { p.querySelector('.kp-emotes').hidden = !friends().length || !talks(); p.querySelector('.kp-emotes [data-a="here"]').hidden = !callable(); p.querySelector('.kp-chat-form').hidden = !talks(); p.querySelector('.kp-text-in').placeholder = 'Say something to ' + themName(); }
      // What is drawn stays, so that it can be selected, and read, in peace. Only what comes after it is new; or, when something
      // that was said earlier comes in late, all from there on.
      var keys = msgs.map(function (m) { return [m.ev, m.k, m.text].join(' '); }), had = list._keys || [], from = 0;
      while (from < keys.length && had[from] === keys[from]) from++;
      if (list._keys && from === keys.length && from === had.length) return;
      var low = list._low || !had.length, last = msgs[msgs.length - 1], mine = !!last && last.by === pl && had[had.length - 1] !== keys[keys.length - 1];
      list._keys = keys;
      while (list.children.length > from) list.lastElementChild.remove();
      list.insertAdjacentHTML('beforeend', msgs.length ? msgs.slice(from).map(function (m, i) {
        var was = msgs[from + i - 1], run = !!was && was.k === 'chat' && was.by === m.by;   // whose words they are is said once
        if (m.k === 'chat') return '<div class="kp-chat' + (m.by === pl ? ' is-mine' : '') + (run ? ' is-run' : '') + '">' + (m.by === pl || run ? '' : '<span class="kp-micro" style="color:' + colorVar(m.by) + '">' + esc(nameOf(m.by)) + '</span>') + '<div class="kp-bubble">' + saidHtml(m) + '</div></div>';
        var txt = m.k === 'xfer' ? xferText(m) : signalText(m), ic = m.k === 'xfer' ? (m.how === 'send' ? 'send' : 'hand') : m.text.indexOf('emote:') === 0 ? (EMOTES.filter(function (x) { return 'emote:' + x[0] === m.text; })[0] || EMOTES[0])[1] : m.text === 'look' ? 'eye' : 'ping';
        var act = '';
        if (m.k === 'ping' && m.text === 'here' && m.room && m.room !== S().p[pl].room) act = '<button type="button" class="kp-btn is-sm" data-do="goto" data-v="' + esc(m.room) + '">Go there</button>';
        if (m.k === 'ping' && m.text === 'look' && m.target && m.target.t === 'item' && canRead(m.target.id)) act = '<button type="button" class="kp-btn is-sm" data-read="' + esc(m.target.id) + '" data-do="cmd" data-v="examine ' + esc(thingName(m.target).toLowerCase()) + '">Read it</button>';
        if (m.k === 'ping' && m.text === 'look' && m.target && /^(clue|card)$/.test(m.target.t)) act = '<button type="button" class="kp-btn is-sm" data-do="card" data-v="' + esc(m.target.id) + '">See it</button>';
        return '<div class="kp-chat-ev' + (m.by === pl ? ' is-mine' : '') + '">' + icon(ic, 14) + '<span>' + esc(txt) + '</span>' + act + '</div>';
      }).join('') : '<div class="kp-empty">Nothing said yet. Typing a line that starts with " in the story box says it, too.</div>');
      if (low || mine) { list.scrollTop = list.scrollHeight; list._low = true; }
      if (!MANY) p.querySelector('.kp-emotes').hidden = !S().p[them].joined;
    }

    // ---------------------------------------------------------- puzzles
    function openPuzzle(pid) {
      var pz = story.puzzles[pid]; if (!pz) return;
      var spec = game.puzzleSpec(pl, pid);
      if (!spec) return;
      if (spec.layout && Mini.layouts && Mini.layouts[spec.layout]) {
        var base = Mini.layouts[spec.layout], m = {};
        for (var k in base) m[k] = base[k];
        for (var k2 in spec) if (k2 !== 'layout') m[k2] = spec[k2];
        spec = m;
      }
      // who says what, in a puzzle of who was where: under their own faces
      if (spec.kind === 'alibi' && (spec.notes || []).some(function (n) { return n.who; }) && spec.who.every(function (w) { return !w.face && story.npcs[w.id]; })) {
        var q = {}; for (var k3 in spec) q[k3] = spec[k3];
        q.who = spec.who.map(function (w) { var x = {}; for (var k4 in w) x[k4] = w[k4]; x.face = faceArt(w.id, 40); return x; }); spec = q;
      }
      var body = h('div', 'kp-pz');
      var hostEl = body.appendChild(h('div', 'kp-pz-host'));
      var commit = body.appendChild(h('div', 'kp-pz-commit')); commit.hidden = true;
      var out = body.appendChild(h('div', 'kp-pz-out')); out.hidden = true;
      var notes = body.appendChild(h('div', 'kp-pz-notes'));
      var shared = (S().notes.shared || {})[pid] || '';
      notes.innerHTML = '<label class="kp-field"><span class="kp-micro">' + (solo || lone() || bot ? 'Your notes' : MANY ? 'Shared notes · everyone sees these' : 'Shared notes · ' + esc(S().p[them].joined ? themName() + ' sees these' : 'your partner will see these')) + '</span><textarea class="kp-text-in" rows="2" maxlength="2000" placeholder="' + (solo || lone() || bot ? 'Jot what you know.' : MANY ? 'Jot what you know. The others may know the rest.' : 'Jot what you know — your partner may know the other half.') + '">' + esc(shared) + '</textarea></label>' +
        '<div class="kp-row-btns"><button type="button" class="kp-btn is-sm" data-a="hint"></button><button type="button" class="kp-btn is-sm" data-a="paper">' + PENCIL_IC + ' Scratch paper</button></div><div class="kp-pz-hints"></div>';
      var ta = notes.querySelector('textarea'), noteT = null;
      ta.addEventListener('input', function () {
        clearTimeout(noteT);
        noteT = setTimeout(function () { send({ type: 'note', pid: pid, text: ta.value }); }, 1200);
      });
      ta.addEventListener('blur', function () { if (noteT) { clearTimeout(noteT); noteT = null; send({ type: 'note', pid: pid, text: ta.value }); } });
      var PID = SET + ':' + pid, base = worthOf(spec, pz.worth), layer = pzLayer({ id: PID, base: base, host: hostEl, notes: notes, hints: function () { return pzHintMsgs(pid).length; }, most: (pz.hints || []).length, hint: function () { send({ type: 'hint', pid: pid }); } });
      var api = {
        solved: function () { if (!S().solved[pid]) send({ type: 'solve', pid: pid }); },
        wrong: function () { layer.wrong(); },
        change: function (val) {
          if (!spec.cmd) return;
          commit.hidden = val == null;   // (nothing that could be sent yet)
          if (val == null) return;
          commit.innerHTML = '<button type="button" class="kp-btn is-primary">' + esc(spec.commitLabel || 'Set it to ' + val) + '</button>';
          commit.firstChild.onclick = function () {
            var cmd = spec.cmd.replace('{time}', val).replace('{value}', val);
            var r = game.parse(pl, cmd);
            if (!r.ev) return;
            var from = game.log.length;
            out.innerHTML = '';
            send(r.ev);
            // The engine applied it at once: show what it said, right here in the puzzle.
            game.log.slice(from).forEach(function (m) { if (m.to === pl && (m.k === 'narr' || m.k === 'npc' || m.k === 'sys')) pzOut(m); });
          };
        },
        sfx: function (n) { sfx(n); },
        note: function (n, d, v) { var a = audio(); if (a && unlocked) a.note(n, d, v); },
        tune: function (notes2) { var a = audio(); return a && unlocked ? a.playTune(notes2, { voice: 'whistle' }) : null; },
        soundOn: function () { var a = audio(); return !!(a && unlocked && a.available && prefs().sfx > 0); },
        haptic: function (ms) { vibrate(ms); }
      };
      var ctl;
      try { ctl = Mini.open(hostEl, spec, api); } catch (x) { console.error('[keepers]', x); return; }
      var tl = hostEl.querySelector('.kpm-title'), bare = function (x) { return String(x || '').toLowerCase().replace(/^(the |[ivx]+\. )|[^a-z0-9]+/g, ''); };
      if (tl && bare(pz.title).indexOf(bare(tl.textContent)) === 0) tl.hidden = true;   // the sheet has said it
      st.pz = { pid: pid, ctl: ctl, ta: ta, out: out, hints: notes.querySelector('.kp-pz-hints'), layer: layer };
      if (S().solved[pid]) ctl.markSolved();
      pzHints();
      var sh = openSheet({
        title: pz.title, kicker: spec.theory || pz.theory ? 'Work it out' : 'Puzzle', body: body, cls: 'is-puzzle',
        onClose: function () { if (noteT) { clearTimeout(noteT); send({ type: 'note', pid: pid, text: ta.value }); } try { ctl.destroy(); } catch (x) { /* ignore */ } layer.destroy(); st.pz = null; },
        live: function () {
          if (!st.pz) return;
          var sv = (S().notes.shared || {})[pid] || '';
          if (document.activeElement !== st.pz.ta && st.pz.ta.value !== sv) st.pz.ta.value = sv;
        }
      });
      layer.head(sh);
      if (S().solved[pid]) layer.solved(null, true);
    }
    function pzHintMsgs(pid) { return game.msgsFor(pl).filter(function (m) { return m.k === 'hint' && m.key === 'p:' + pid; }); }

    // ---------------------------------------------------------- what people ask you: puzzles with nothing to do
    // with the story (story.riddles, or keepers-riddles.js), kept in the purse, not in the story's log
    var RID = story.riddles || (window.__KeepersRiddles && window.__KeepersRiddles.of(SET)) || [];
    function ridId(r) { return SET + ':~' + r.id; }
    function ridDone(r) { var b = purse(); return !!b && b.won(ridId(r)) != null; }
    // one that this person has for you, or that is to be found on this thing: how 'by' | 'on'
    function ridFor(how, id) {
      if (!RID.length || S().ended) return null;
      for (var i = 0; i < RID.length; i++) if (RID[i][how] === id && !ridDone(RID[i]) && (!RID[i].if || game.cond(pl, RID[i].if))) return RID[i];
      return null;
    }
    function openRiddle(id) {
      var r = RID.filter(function (x) { return x.id === id; })[0], bag = purse(); if (!r || !Mini) return;
      if (bag) bag.seen('riddle:' + ridId(r), true);
      var says = function (text) { return '<div class="kp-rid-ask">' + (r.by ? face(r.by, 52) : '<span class="kp-rid-q">?</span>') + '<div class="kp-rid-say">' + (r.by ? '<span class="kp-micro">' + esc(story.npcs[r.by].name) + '</span>' : '') + '<p>' + rich(text) + '</p></div></div>'; };
      puzzleSheet({
        id: ridId(r), base: worthOf(r.spec, r.worth), spec: r.spec, title: r.title, kicker: 'Brain teaser', intro: r.ask ? says(r.ask) : '', hints: r.hints || [], won: refresh,
        end: function () { return says(r.done || 'That’s it.') + (r.why ? '<div class="kp-rid-why"><span class="kp-micro">How it works</span><p>' + rich(r.why) + '</p></div>' : ''); }
      });
    }

    // ---------------------------------------------------------- the mysteries: what the story is really asking
    // story.mysteries: [{ id, title, if, text, done, answer }]: 0 not come up yet, 1 open, 2 solved
    function mysteries() {
      return (story.mysteries || []).map(function (m) { return [m, m.done && game.cond(pl, m.done) ? 2 : !m.if || game.cond(pl, m.if) ? 1 : 0]; });
    }
    function mysteryNews() {
      if (!story.mysteries) return;
      var was = st.mys, now = {}; mysteries().forEach(function (x) { now[x[0].id] = x[1]; });
      st.mys = now;
      if (!was) return;
      story.mysteries.forEach(function (m) {
        var a = was[m.id], b = now[m.id]; if (b <= a) return;
        var d = h('div', 'kp-m kp-mys-t' + (b === 2 ? ' is-done' : ''), '<span class="kp-mys-q">' + (b === 2 ? icon('check', 15) : '?') + '</span><span><span class="kp-micro">' + (b === 2 ? 'Mystery solved' : 'A new mystery') + '</span><b>' + esc(m.title) + '</b></span>');
        d.setAttribute('data-do', 'pane'); d.setAttribute('data-v', 'notes');
        popToast(d, 5200); pulse('notes');
        if (b === 2) sfx('stamp');
      });
    }

    // ---------------------------------------------------------- coins, hidden in the pictures
    function coinAt(x, y, rx, ry) {
      var b = purse(), SP = window.__KeepersSpots, room = S().p[pl].room; if (!b) return false;
      var spots = SP ? (SP.get(SET, room) || [])[0] : null, first = room === ((story.start || {})[pl] || story.start), i = b.near(SET, room, x, y, rx, ry, spots, first);
      if (i < 0 || !b.take(SET, room, i)) return false;
      sfx('coin'); vibrate(20);
      var told = b.seen('coin'), d = h('div', 'kp-m kp-coin-t', coinIc(26) + '<span><b>A wishing coin</b> ' + (told ? 'You have ' + b.coins() + '.' : 'It buys a hint in any puzzle. You have ' + b.coins() + '.') + '</span>');
      b.seen('coin', true);
      popToast(d, told ? 2200 : 5200);
      return true;
    }

    // ---------------------------------------------------------- the evening (a story whose hours count)
    function hourOf(m) { m = ((Math.floor(m) % 1440) + 1440) % 1440; var h12 = Math.floor(m / 60) % 12 || 12; return h12 + ':' + ('0' + m % 60).slice(-2); }
    function eveningSheet() {
      var body = h('div', 'kp-eve'), sig = '';
      function draw() {
        var v = game.evening(pl); if (!v) return;
        var s2 = JSON.stringify(v); if (s2 === sig) return; sig = s2;
        var span = v.to - v.from, pc = function (m) { return Math.max(0, Math.min(100, (m - v.from) / span * 100)).toFixed(1); }, hrs = '';
        for (var q = Math.ceil(v.from / 60) * 60; q <= v.to; q += 60) hrs += '<i style="left:' + pc(q) + '%"><b>' + (Math.floor(q / 60) % 12 || 12) + '</b></i>';
        body.innerHTML = '<div class="kp-eve-now">' + hourOf(v.now) + '</div><div class="kp-eve-line"><span class="kp-eve-run" style="width:' + pc(v.now) + '%"></span>' + hrs +
          v.events.map(function (e2) { return '<u class="' + (e2.past ? 'is-past' : e2.on ? 'is-on' : '') + '" style="left:' + pc(e2.at) + '%"></u>'; }).join('') + '<s style="left:' + pc(v.now) + '%"></s></div>' +
          (v.events.length ? '<div class="kp-eve-list">' + v.events.map(function (e2) {
            var there = e2.room && story.rooms[e2.room], here = e2.room === S().p[pl].room;
            return '<div class="kp-eve-e' + (e2.past ? ' is-past' : e2.on ? ' is-on' : '') + '"><b>' + hourOf(e2.at) + '</b><span>' + rich(e2.label) + (there ? '<small>' + esc(there.name) + '</small>' : '') + '</span>' +
              (S().ended ? '' : (there && !here ? '<button type="button" class="kp-btn is-sm" data-go="' + esc(e2.room) + '">Go there</button>' : '') + (!e2.past && !e2.on ? '<button type="button" class="kp-btn is-sm" data-until="' + hourOf(e2.at) + '">Wait</button>' : '')) + '</div>';
          }).join('') + '</div>' : '<p class="kp-muted">Nothing noted yet.</p>');
      }
      draw();
      body.addEventListener('click', function (ev) {
        var b = ev.target.closest('button'); if (!b) return;
        var g = b.getAttribute('data-go'), u = b.getAttribute('data-until');
        closeSheet();
        if (g) submit('go to ' + story.rooms[g].name.toLowerCase()); else if (u) submit('wait until ' + u);
      });
      openSheet({ title: 'The evening', body: body, live: draw });
    }
    function pzOut(m) {
      if (!st.pz) return;
      st.pz.out.hidden = false;
      var d = h('p', m.k === 'sys' ? 'kp-muted' : '');
      d.innerHTML = (m.k === 'npc' && story.npcs[m.npc] ? '<b>' + esc(story.npcs[m.npc].name) + ':</b> ' : '') + rich(m.text);
      st.pz.out.appendChild(d);
    }
    function pzHints() {
      if (!st.pz) return;
      var hs = pzHintMsgs(st.pz.pid);
      st.pz.layer.paint();
      st.pz.hints.innerHTML = hs.map(function (m) { return '<div class="kp-hint"><span class="kp-micro">Hint ' + m.tier + ' of ' + m.of + '</span><div>' + rich(m.text) + '</div></div>'; }).join('');
    }

    // ---------------------------------------------------------- the accusation, the choice, the end
    function openAccuse() {
      var acc = story.accuse; if (!acc) return;
      var s = S();
      if (acc.if && !game.cond(pl, acc.if)) {
        openSheet({ title: 'Not yet', kicker: U('accuseRow', 'Accusation'), body: h('div', '', '<p>' + rich(acc.notYet || 'Not yet.') + '</p>') });
        return;
      }
      if (s.accuse[myVoice()]) {
        var a0 = s.accuse[myVoice()], left4 = MANY ? LANES.filter(function (x) { return s.p[x].joined && !s.p[x].co && !s.accuse[x]; }) : [];
        openSheet({ title: U('accuseMine', 'Your accusation'), kicker: 'Written down', body: h('div', '', '<p>You named <b>' + esc(story.npcs[a0.who] ? story.npcs[a0.who].name : a0.who) + '</b>.</p><p class="kp-muted">' + (solo ? 'It’s written down.' : MANY ? (left4.length ? 'Waiting for ' + esc(SE.names(left4.map(nameOf))) + '.' : 'Everybody has written theirs.') : s.accuse[them] ? 'Both accusations are made.' : 'It needs two witnesses — waiting for ' + esc(themName()) + '.') + '</p>') });
        return;
      }
      var pick = { who: null, how: null, why: null };
      var body = h('div', 'kp-accuse');
      var foot = h('div', 'kp-row-btns', '<span class="kp-muted kp-small">You can’t change it once it’s written.</span><button type="button" class="kp-btn is-commit" disabled>Write it down</button>');
      var go = foot.querySelector('button');
      function draw() {
        var lab = acc.labels || {};   // what the three lists are called, where the question is another one
        body.innerHTML = '<div class="kp-micro">' + esc(lab.who || 'Who') + '</div><div class="kp-suspects">' + acc.suspects.map(function (id) {
          var n = story.npcs[id];
          return '<button type="button" class="kp-suspect' + (pick.who === id ? ' is-on' : '') + '" data-who="' + id + '">' + face(id, 48) + '<span>' + esc(n.name) + '</span></button>';
        }).join('') + '</div>' +
          (!acc.hows ? '' : '<div class="kp-micro">' + esc(lab.how || 'How') + '</div><div class="kp-opts-col">' + acc.hows.map(function (o) { return '<button type="button" class="kp-opt' + (pick.how === o.id ? ' is-on' : '') + '" data-how="' + o.id + '">' + esc(o.label) + '</button>'; }).join('') + '</div>') +
          (!acc.whys ? '' : '<div class="kp-micro">' + esc(lab.why || 'Why') + '</div><div class="kp-opts-col">' + acc.whys.map(function (o) { return '<button type="button" class="kp-opt' + (pick.why === o.id ? ' is-on' : '') + '" data-why="' + o.id + '">' + esc(o.label) + '</button>'; }).join('') + '</div>') +
          ((MANY ? lone() : both) || (solo && !U('accuseNote', '')) ? '' : '<p class="kp-muted kp-small">' + (solo ? '' : MANY ? 'Everybody makes their own. ' : esc(themName()) + ' makes their own. ') + esc(U('accuseNote', 'You don’t have to agree.')) + '</p>');
        go.disabled = !(pick.who && (pick.how || !acc.hows) && (pick.why || !acc.whys));
      }
      body.addEventListener('click', function (ev) {
        var b = ev.target.closest('button'); if (!b) return;
        ['who', 'how', 'why'].forEach(function (k) { if (b.hasAttribute('data-' + k)) pick[k] = b.getAttribute('data-' + k); });
        sfx('click');
        draw();
      });
      draw();
      var sh = openSheet({ title: U('accuseButton', 'Make your accusation'), kicker: U('accuseKicker', 'Accusation'), body: body, foot: foot, cls: 'is-wide' });
      go.onclick = function () { turnPage(); if (stage) stage.clear(); sendBoth({ type: 'accuse', who: pick.who, how: pick.how, why: pick.why }); sfx('stamp'); sh.close(); showStory(); };
    }
    function openChoice() {
      var ch = story.choices, s = S(); if (!ch || s.ended) return;
      if (ch.if && !game.cond(pl, ch.if)) return;
      var body = h('div', 'kp-choice');
      function draw() {
        var s2 = S();
        body.innerHTML = ch.options.map(function (o) {
          if (MANY) {
            var by4 = LANES.filter(function (x) { return s2.p[x].joined && !s2.p[x].co && s2.choice[x] === o.id; }), on4 = s2.choice[myVoice()] === o.id;
            return '<button type="button" class="kp-opt is-tall' + (on4 ? ' is-on' : '') + '" data-c="' + o.id + '"><b>' + esc(o.label) + '</b><span class="kp-muted">' + esc(o.sub || '') + '</span>' +
              (by4.length ? '<span class="kp-signs">' + by4.map(function (x) { return '<i style="background:' + colorVar(x) + '"></i>' + esc(x === myVoice() ? 'You' : nameOf(x)); }).join('') + '</span>' : '') + '</button>';
          }
          var mineO = s2.choice[pl] === o.id, theirs = s2.choice[them] === o.id;
          return '<button type="button" class="kp-opt is-tall' + (mineO ? ' is-on' : '') + '" data-c="' + o.id + '"><b>' + esc(o.label) + '</b><span class="kp-muted">' + esc(o.sub || '') + '</span>' +
            (mineO || theirs ? '<span class="kp-signs">' + (mineO ? '<i style="background:' + colorVar(pl) + '"></i>You' : '') + (theirs ? '<i style="background:' + colorVar(them) + '"></i>' + esc(themName()) : '') + '</span>' : '') + '</button>';
        }).join('') + '<p class="kp-muted kp-small">' + esc(both || (MANY && lone()) ? 'Choose carefully: it can’t be undone.' : MANY ? 'What most of you choose is done. You can change your mind until everybody has chosen.' : U('chooseNote', solo ? 'Choose carefully: it can’t be undone.' : 'Nothing is settled until you both choose the same.')) + '</p>';
      }
      draw();
      openSheet({ title: ch.title || 'Decide', kicker: solo || (MANY && lone()) ? 'Your choice' : 'Together', body: body, cls: 'is-wide', live: function () { if (S().ended) closeSheet(); else draw(); } });
      body.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-c]'); if (!b) return;
        turnPage(); if (stage) stage.clear(); sendBoth({ type: 'choose', choice: b.getAttribute('data-c') }); sfx('stamp');
      });
    }
    function openEnd() {
      var s = S(), stx = game.stats(), acc = story.accuse || {}, ans = acc.answer || {}, one = solo || lone(), CB = window.__KeepersCabinet, bag = purse(), keep = CB && bag && CB.KEEPS[story.id];
      if (keep) bag.keep(story.id);
      var rows = [['steps', 'Steps taken'], ['solved', 'Puzzles solved'], ['clues', 'Clues found'], ['tells', 'Tells caught'], ['talks', 'Conversations'], ['hints', 'Hints taken'], ['chats', 'Things said'], ['pings', 'Signals']];
      var label = function (list, id) { var o = (list || []).filter(function (x) { return x.id === id; })[0]; return o ? o.label : '—'; };
      var accLine = function (p) {
        var a = s.accuse[p]; if (!a) return '<td class="kp-muted">—</td>';
        var mk = function (ok) { return ok ? ' <span class="kp-ok">' + icon('check', 12) + '</span>' : ''; };
        return '<td>' + esc(story.npcs[a.who] ? story.npcs[a.who].name : a.who) + mk(a.who === ans.who) + '<br><span class="kp-muted kp-small">' + esc(label(acc.hows, a.how)) + mk(a.how === ans.how) + '<br>' + esc(label(acc.whys, a.why)) + mk(a.why === ans.why) + '</span></td>';
      };
      var nClues = Object.keys(story.clues).length, nPz = Object.keys(story.puzzles).filter(function (k) { return story.puzzles[k].spec || story.puzzles[k].specs; }).length;
      var opt = (story.choices && story.choices.options || []).filter(function (o) { return o.id === chosen(); })[0];
      // of several: a column for everybody
      var in4 = MANY ? LANES.filter(function (x) { return s.p[x].joined; }) : [];
      // and what they said of it once, over the whole width, with the names only where they differ
      var acc4 = function () {
        var by = {}, all = [];
        in4.forEach(function (x) { var c = accLine(s.p[x].co || x); if (!by[c]) { by[c] = []; all.push(c); } by[c].push(nameOf(x)); });
        return all.map(function (c, i) { return '<tr><td>' + (i ? '' : esc(U('accuseRow', 'Accusation'))) + (all.length > 1 ? '<span class="kp-small kp-acc-by">' + esc(SE.names(by[c])) + '</span>' : '') + '</td>' + c.replace('<td', '<td colspan="' + in4.length + '"') + '</tr>'; }).join('');
      };
      var body = h('div', 'kp-end' + (MANY ? ' is-many' : ''));
      body.innerHTML = '<div class="kp-end-hero">' + endFace(U('endPortrait', 'stranger'), 72) + '<div><b>' + esc(story.title) + '</b><span class="kp-muted">' + (MANY ? esc(SE.names(in4.map(nameOf))) : esc(nameOf('A')) + (solo ? '' : ' and ' + esc(nameOf('B')))) + (opt ? ' · ' + esc(opt.label) : '') + '</span></div></div>' +
        '<div class="kp-readouts' + (bag ? ' is-4' : '') + '"><div><span class="kp-micro">' + (one ? 'Played for' : 'Together for') + '</span><b>' + dur(stx.ms) + '</b></div><div><span class="kp-micro">Clues</span><b>' + Object.keys(s.clues).length + '<small>/' + nClues + '</small></b></div><div><span class="kp-micro">Puzzles</span><b>' + Object.keys(s.solved).length + '<small>/' + nPz + '</small></b></div>' + (bag ? '<div><span class="kp-micro">Buttons</span><b>' + bag.buttons(SET) + '</b></div>' : '') + '</div>' + (keep ? CB.offer(KIT, story.id) : '') +
        '<table class="kp-stats"><thead><tr><th></th>' + (MANY ? in4.map(function (x) { return '<th style="color:' + colorVar(x) + '">' + esc(nameOf(x)) + '</th>'; }).join('') : '<th style="color:' + colorVar('A') + '">' + esc(nameOf('A')) + '</th>' + (solo ? '' : '<th style="color:' + colorVar('B') + '">' + esc(nameOf('B')) + '</th>')) + '</tr></thead><tbody>' +
        rows.filter(function (r) { return !one || (r[0] !== 'chats' && r[0] !== 'pings'); }).map(function (r) { return '<tr><td>' + r[1] + '</td>' + (MANY ? in4.map(function (x) { return '<td>' + (stx[x][r[0]] || 0) + '</td>'; }).join('') : '<td>' + (stx.A[r[0]] || 0) + '</td>' + (solo ? '' : '<td>' + (stx.B[r[0]] || 0) + '</td>')) + '</tr>'; }).join('') +
        (story.accuse && MANY && !one ? acc4() : story.accuse ? '<tr><td>' + esc(U('accuseRow', 'Accusation')) + '</td>' + (MANY ? accLine(myVoice()).replace('<td', '<td colspan="' + in4.length + '"') : both ? accLine('A').replace('<td', '<td colspan="2"') : accLine('A') + (solo ? '' : accLine('B'))) + '</tr>' : '') + '</tbody></table>' +
        '<div class="kp-row-btns"><button type="button" class="kp-btn" data-a="stay">' + esc(U('stay', 'Stay a while')) + '</button><button type="button" class="kp-btn' + (keep ? '' : ' is-primary') + '" data-a="lobby">Your stories</button>' + (keep ? '<button type="button" class="kp-btn is-primary" data-a="keep">Put it in the cabinet</button>' : '') + '</div>';
      var sh = openSheet({ title: 'The end', kicker: 'Epilogue', body: body, cls: 'is-wide' });
      body.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-a]'); if (!b) return;
        var a = b.getAttribute('data-a');
        if (a === 'lobby') openLobby();
        else if (a === 'keep') { leaveGame(); sfx('chime'); openCabinet(); setTimeout(function () { if (L && L.screen === 'cabinet') CB.card(KIT, story.id); }, 450); }
        else sh.close();
      });
    }

    // ---------------------------------------------------------- menu, search, commands
    function gameMenu() {
      var body = h('div', 'kp-actions',
        '<button type="button" class="kp-act-btn" data-m="search">' + SEARCH_IC + ' Search the story and chat</button>' +
        '<button type="button" class="kp-act-btn" data-m="ref">' + icon('help', 16) + ' What can I type?</button>' +
        (MANY ? '<button type="button" class="kp-act-btn" data-m="who">' + icon('person', 16) + ' Who is who</button>' : '') +
        ((MANY ? LANES.some(function (x) { return !S().p[x].joined; }) : pl === 'A' && !S().p[them].joined) && !e.local ? '<button type="button" class="kp-act-btn" data-m="invite">' + icon('link', 16) + ' Copy the invite link</button>' : '') +
        (e.local ? '<button type="button" class="kp-act-btn" data-m="redo">' + icon('refresh', 16) + (story.id === PRACTICE.id ? ' Start the practice over' : ' Start this story over') + '</button>' : '') +
        (fsCan() ? '<button type="button" class="kp-act-btn" data-m="fs">' + FS_IC + (fsIs() ? ' Leave full screen' : ' Full screen') + '</button>' : '') +
        '<button type="button" class="kp-act-btn" data-m="settings">' + icon('gear', 16) + ' Settings</button>' +
        '<button type="button" class="kp-act-btn" data-m="lobby">' + icon('back', 16) + ' Back to your stories</button>');
      var sh = openSheet({ title: story.title || 'Menu', kicker: 'Menu', body: body });
      body.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-m]'); if (!b) return;
        var m = b.getAttribute('data-m');
        sh.close();
        if (m === 'fs') { fsToggle(); return; }   // inside the tap: the browser asks for that
        setTimeout(function () {
          if (m === 'who') SE.table(KIT, host4);
          if (m === 'search') searchSheet();
          if (m === 'ref') { showStory(); toggleRef(true); }
          if (m === 'invite') shareLink(e);
          if (m === 'settings') openSettings();
          if (m === 'lobby') openLobby();
          if (m === 'redo') confirmSheet(story.id === PRACTICE.id ? 'Start the practice over?' : 'Start this story over?', 'Everything you’ve done in it on this device is forgotten.', 'Start over', true).then(function (y) { if (y) startLocal(story.id, e.slot || '', true); });
        }, 60);
      });
    }
    function plainOf(m) {
      switch (m.k) {
        case 'chat': return nameOf(m.by) + ': ' + m.text;
        case 'npc': return ((story.npcs[m.npc] || {}).name || '') + ': ' + m.text;
        case 'ping': case 'pingout': return signalText(m);
        case 'xfer': return xferText(m);
        case 'narr': case 'meta': case 'sys': case 'sub': case 'act': case 'hint': case 'tell': case 'room': case 'clue': case 'chapter': case 'cmd': case 'move': case 'note': return String(m.text || '').replace(/\*/g, '');
      }
      return '';
    }
    function searchSheet() {
      var body = h('div', 'kp-search',
        '<input class="kp-text-in" type="search" enterkeyhint="search" placeholder="Search what you’ve read and said" aria-label="Search">' +
        '<div class="kp-seg kp-seg-wide" data-k="f"><button type="button" data-v="all" class="is-on">Everything</button><button type="button" data-v="story">Story</button><button type="button" data-v="chat">Chat</button></div>' +
        '<div class="kp-search-res"><p class="kp-muted kp-small">Type at least two letters.</p></div>');
      var sh = openSheet({ title: 'Search', kicker: story.title || '', body: body });
      var inp = body.querySelector('input'), res = body.querySelector('.kp-search-res'), filt = 'all', t0 = 0;
      setTimeout(function () { inp.focus(); }, 60);
      function run() {
        var q = inp.value.trim().toLowerCase();
        if (q.length < 2) { res.innerHTML = '<p class="kp-muted kp-small">Type at least two letters.</p>'; return; }
        var msgs = game.msgsFor(pl), ch = 0, found = [];
        msgs.forEach(function (m, i) {
          if (m.k === 'chapter') ch = m.ch || 0;
          var isChat = m.k === 'chat' || m.k === 'ping' || m.k === 'pingout' || m.k === 'xfer';
          if ((filt === 'chat' && !isChat) || (filt === 'story' && isChat)) return;
          var t = plainOf(m); if (!t) return;
          var at = t.toLowerCase().indexOf(q); if (at < 0) return;
          found.push({ i: i, t: t, at: at, ch: ch });
        });
        if (!found.length) { res.innerHTML = '<p class="kp-muted kp-small">Nothing matches “' + esc(q) + '”.</p>'; return; }
        var shown = found.slice(-80).reverse();
        res.innerHTML = '<p class="kp-micro">' + found.length + ' match' + (found.length === 1 ? '' : 'es') + (found.length > 80 ? ' · newest 80' : '') + '</p>' + shown.map(function (f) {
          var a = Math.max(0, f.at - 50), b = Math.min(f.t.length, f.at + q.length + 70);
          var snip = (a ? '…' : '') + esc(f.t.slice(a, f.at)) + '<mark>' + esc(f.t.slice(f.at, f.at + q.length)) + '</mark>' + esc(f.t.slice(f.at + q.length, b)) + (b < f.t.length ? '…' : '');
          var c = chap(f.ch);
          return '<button type="button" class="kp-search-hit" data-i="' + f.i + '"><span class="kp-micro">' + esc((f.ch ? 'Chapter ' + f.ch : 'Prologue') + (c ? ' · ' + c.title : '')) + '</span><span>' + snip + '</span></button>';
        }).join('');
      }
      inp.addEventListener('input', function () { clearTimeout(t0); t0 = setTimeout(run, 120); });
      body.addEventListener('click', function (ev) {
        var sb = ev.target.closest('.kp-seg button');
        if (sb) { filt = sb.getAttribute('data-v'); body.querySelectorAll('.kp-seg button').forEach(function (x) { x.classList.toggle('is-on', x === sb); }); run(); return; }
        var hit = ev.target.closest('.kp-search-hit'); if (!hit) return;
        sh.close();
        jumpTo(+hit.getAttribute('data-i'));
      });
    }
    function jumpTo(i) {
      showStory();
      var n = game.msgsFor(pl).length;
      if (i < n - LIMIT) { LIMIT = n - i + 30; renderAll(false); }
      finishTyping();
      var node = ui.log.querySelector('[data-mi="' + i + '"]');
      if (!node) return;
      node.scrollIntoView({ block: 'center' });
      st.free = true; st.lastSet = -1;
      node.classList.remove('is-found'); void node.offsetWidth; node.classList.add('is-found');
      setTimeout(function () { node.classList.remove('is-found'); }, 2400);
    }
    function toggleRef(on) {
      var open = on == null ? ui.ref.hidden : !!on;
      if (open && (MANY || !ui.ref._built)) { ui.ref.innerHTML = refHtml(); ui.ref._built = true; }
      ui.ref.hidden = !open;
      ui.refBtn.classList.toggle('is-on', open);
      ui.refBtn.setAttribute('aria-expanded', String(open));
      if (open) ui.ref.scrollTop = 0;
    }
    function refHtml() {
      var themW = 'partner';
      var groups = [
        ['Looking', [['look', 'look', 'Describe where you are again. (Short: l)'], ['examine <thing>', 'examine ', 'Look closely at something or someone. (Short: x)'], ['read <thing>', 'read ', 'A letter, a sign, a page.'], ['search <thing>', 'search ', 'Look through, under or inside.'], ['listen · smell', 'listen', 'Notice what you can’t see.']]],
        ['Moving', [['north · south · east · west', 'north', 'Walk that way. (Short: n, s, e, w, ne, nw, se, sw)'], ['up · down · in · out', 'up', 'Stairs, ladders, doors.'], ['go to <place>', 'go to ', 'Straight there by any open way, even somewhere you haven’t been. Or tap a room on the Map.']]],
        ['Things', [['take <thing>', 'take ', 'Pick it up. (drop puts it down)'], ['inventory', 'inventory', 'What you’re carrying. (Short: i) Or open the Bag.'], ['open · close <thing>', 'open ', 'Doors, boxes, drawers.'], ['use <thing> on <thing>', 'use ', 'A key on a lock, a lamp on the dark.'], ['put <thing> in <thing>', 'put ', 'Or on, under, into.'], ['combine <thing> with <thing>', 'combine ', 'Fit two things together.'], ['push · pull · turn · ring · light <thing>', 'push ', 'Most things do something.'], ['unlock <thing> with <key>', 'unlock ', '']]],
        ['People', [['talk to <person>', 'talk to ', 'Start a conversation; its topics appear as chips.'], ['ask <person> about <topic>', 'ask about ', 'While talking, just “ask about …”.'], ['show <thing> to <person>', 'show ', 'Things and case-board cards both work.'], ['give <thing> to <person>', 'give ', ''], ['watch <person>', 'watch ', MANY && !lone() ? 'While somebody else asks the questions, to catch a lie.' : solo || MANY ? 'Watch their face and hands as they answer, to catch a lie.' : 'While your partner asks the questions, to catch a lie.'], ['bye', 'bye', 'End the conversation.']]],
        MANY ? [lone() ? 'All of them' : 'Together', [
          seats.length > 1 && ['be <name>', 'be ', 'Turn to another of your parts. Or tap their sign at the top.'],
          talks() && ['"hello', '"', 'Start with a quote mark to say it to the others.'],
          !(story.noSend && !story.noSend.if) && ['give <thing> to <name>', 'give ', 'Hand it over when you’re in the same place.'],
          !(story.noSend && !story.noSend.if) && ['send <thing> to <name>', 'send ', 'It finds them wherever they are.'],
          !(story.noShow && !story.noShow.if) && !lone() && ['show <thing> to <name>', 'show ', 'They can read it until they move on.'],
          ['hold <thing>', 'hold ', 'Some things need more than one of you at once.'],
          callable() && ['signal', 'signal', 'Call the others to where you are (or use the Chat tab).']
        ].filter(Boolean)] : both ? ['The two of you', [['be ' + themName(), 'be ' + themName().toLowerCase(), 'Or tap the other face at the top.'], ['give <thing> to ' + themName(), 'give ', 'Hand it over when you’re in the same place.'], ['send <thing>', 'send ', 'It finds ' + themName() + ' anywhere.'], ['hold <thing>', 'hold ', 'Some things need both: one holds, then be the other.']]] : ['Together', [['"hello', '"', 'Start with a quote mark to say it to your partner.'], ['give <thing> to ' + themW, 'give ', 'Hand it over when you’re in the same place.'], ['send <thing>', 'send ', 'It finds your partner wherever they are.'], ['show <thing> to ' + themW, 'show ', 'They can read it until they move on.'], ['hold <thing>', 'hold ', 'Some things need both of you at once.'], ['signal', 'signal', 'Call your partner to where you are (or use the Chat tab).']]],
        ['Help', [['hint', 'hint', 'A nudge. Ask again for a bigger one.'], ['wait', 'wait', 'Let a moment pass.'], ['map · board · notes', 'map', 'Open a panel.']]],
        ['Just to see what happens', [['jump · dance · shout · sing', 'jump', 'Try anything. The story answers.'], ['touch <thing> · kick <thing>', 'touch ', '']].concat(solo || MANY ? [] : [['hug ' + themW, 'hug ' + themW, '']])]
      ].filter(function (g) { return !(solo && g[0] === 'Together'); });
      return '<div class="kp-ref-head"><span class="kp-micro">What can I type?</span><span class="kp-sp"></span><button type="button" class="kp-ib" data-a="ref-x" aria-label="Close">' + icon('close', 16) + '</button></div>' +
        '<p class="kp-small kp-muted">Short sentences that start with a verb. Words in <i>&lt;angle brackets&gt;</i> stand for a thing, person or place. Tap a line to try it.</p>' +
        groups.map(function (g) {
          return '<div class="kp-ref-g"><div class="kp-micro">' + esc(g[0]) + '</div>' + g[1].map(function (r) {
            return '<button type="button" class="kp-ref-row" data-ins="' + esc(r[1]) + '"><code>' + esc(r[0]).replace(/&lt;([^&]+)&gt;/g, '<i>&lt;$1&gt;</i>') + '</code>' + (r[2] ? '<span>' + esc(r[2]) + '</span>' : '') + '</button>';
          }).join('') + '</div>';
        }).join('');
    }
    ui.refBtn.addEventListener('click', function () { toggleRef(); });
    ui.ref.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-a="ref-x"]')) { toggleRef(false); return; }
      var r = ev.target.closest('[data-ins]'); if (!r) return;
      var v = r.getAttribute('data-ins');
      toggleRef(false);
      if (/\s$|^"$/.test(v)) setInput(v); else { submit(v); renderChips(); }
    });

    // ---------------------------------------------------------- partner menu
    function mateMenu() {
      var s = S(), Q = s.p[them], v = game.view(pl);
      var body = h('div', 'kp-mate-sheet');
      if (!Q.joined) {
        body.innerHTML = '<p>' + esc(cap(U('partnerRole', 'your partner'))) + ' hasn’t joined yet.</p>' + (pl === 'A' ? '<button type="button" class="kp-btn is-primary" data-a="invite">' + icon('link', 16) + ' Copy the invite link</button>' : '');
      } else {
        var path = v.partner.same ? null : game.path(pl, Q.room);
        body.innerHTML = '<div class="kp-mate-head"><span class="kp-mate-dot is-big' + (botFace ? ' is-face' : '') + '">' + (botFace ? mateFace(52) : '') + '</span><div><b>' + esc(Q.name) + '</b><span class="kp-muted">' + (st.partner.on ? (v.partner.same ? 'Here with you' : 'At ' + esc(v.partner.roomName)) : esc(cap(U('partnerAway', 'out of reach'))) + (st.partner.at ? ' · last seen ' + ago(st.partner.at) : '')) +
          (Q.talking && story.npcs[Q.talking] ? ' · talking to ' + esc(story.npcs[Q.talking].name) : '') + '</span></div></div>' +
          '<div class="kp-actions">' + (path ? '<button type="button" class="kp-act-btn" data-a="goto">Go to ' + esc(v.partner.roomName) + '</button>' : '') +
          '<button type="button" class="kp-act-btn" data-a="here">Call ' + esc(Q.name) + ' to where you are</button>' +
          (game.view(pl).items.length ? '<button type="button" class="kp-act-btn" data-a="give">' + (v.partner.same ? 'Hand' : 'Send') + ' them something…</button><button type="button" class="kp-act-btn" data-a="show">Show them something…</button>' : '') +
          '<button type="button" class="kp-act-btn" data-a="chat">Say something</button></div>' +
          '<div class="kp-emotes">' + EMOTES.map(function (em) { return '<button type="button" class="kp-emote-btn" data-em="' + em[0] + '">' + icon(em[1], 16) + '<span>' + esc(em[3]) + '</span></button>'; }).join('') + '</div>';
      }
      var sh = openSheet({ title: Q.joined ? Q.name : 'Your partner', kicker: 'Partner', body: body });
      body.addEventListener('click', function (ev) {
        var b = ev.target.closest('button'); if (!b) return;
        var a = b.getAttribute('data-a'), em = b.getAttribute('data-em');
        sh.close();
        if (em) { send({ type: 'ping', what: 'emote:' + em }); sfx('ping'); }
        if (a === 'invite') shareLink(e);
        if (a === 'goto') { send({ type: 'go', to: Q.room, text: 'go to ' + story.rooms[Q.room].name.toLowerCase() }); showStory(); }
        if (a === 'here') { send({ type: 'ping', what: 'here' }); sfx('ping'); }
        if (a === 'give' || a === 'show') { if (stage && stage.shown()) { showStory(); stage.aim(a, '@mate'); } else showPane('bag'); }
        if (a === 'chat') showPane('chat');
      });
    }

    // ---------------------------------------------------------- top bar
    el.querySelector('.kp-top').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-a]'); if (!b) return;
      var a = b.getAttribute('data-a');
      if (a === 'lobby') askLeave();
      if (a === 'settings') openSettings();
      if (a === 'menu') gameMenu();
      if (a === 'fs') fsToggle();
      if (a === 'mate') { if (both) turnOver(); else mateMenu(); }
      if (a === 'wx') { submit('weather'); showStory(); }
    });

    renderNav();
    renderTop();
    if (st.wide) renderPane();
    var ageT = setInterval(function () { renderTop(); }, 30000);

    return {
      title: story.title || NAME, told: function () { return !!S().ended || !!st.gone; },
      // (turning: to another of your parts; the connection goes on)
      close: function (turning) {
        st.closed = true;
        clearInterval(ageT);
        clearTimeout(st.hushT);
        finishTyping();
        window.removeEventListener('pointermove', onDragMove);
        window.removeEventListener('pointerup', onDragEnd);
        window.removeEventListener('touchmove', onTouchMove);
        window.removeEventListener('pointercancel', onDragCancel);
        var s = S();
        if (e.local) noteLocal(s);
        else if (MANY) { if (s.p[pl].joined) patchGame(e.id, { last: s.t || Date.now(), ch: s.ch, mate: SE.names(friends().map(nameOf)), ended: !!s.ended }); }
        else patchGame(e.id, { last: s.t || Date.now(), ch: s.ch, mate: s.p[them].joined ? s.p[them].name : '', ended: !!s.ended });
        if (bot) bot.timers.forEach(clearTimeout);
        if (kb.k) kb.k.destroy();
        [ui.input, chatIn()].forEach(function (x) { if (x && x._line) x._line.destroy(); });
        el.classList.remove('has-kbd');
        if (W4) W4.to(null);
        if (!(W4 && turning)) sess.close();
        if (MANY) applyPrefs();   // (the two colors of the other stories come back)
      },
      escape: function () {
        if (!ui.sugg.hidden) { hideSugg(); return true; }
        if (ui.compass.classList.contains('is-open')) { compassOpen(false); return true; }
        if (!ui.ref.hidden) { toggleRef(false); return true; }
        if (SH) return false;
        var pm = ui.pane && ui.pane._cur && ui.pane._cur._mod;
        if (pm && paneVisible(st.pane) && pm.escape && pm.escape()) return true;
        if (!st.wide && !st.story) { showStory(); return true; }
        if (kb.k && !kb.tucked && builtIn()) { tuckKeys(); return true; }
        return false;
      },
      myName: function () { return nameOf(pl); },
      rename: function (v) { v = String(v || '').replace(/\s+/g, ' ').trim().slice(0, 24); if (v) send({ type: 'name', name: v }); },
      voQuiet: function () { saying(null); },
      voLine: function (mi) { saying(ui.log.querySelector('[data-mi="' + mi + '"] .kp-say:not(.is-own)')); },
      voRec: function () { ui.log.querySelectorAll('[data-mi]').forEach(function (n) { voiced(n, game.msgsFor(pl)[+n.getAttribute('data-mi')], +n.getAttribute('data-mi')); }); },
      prefsChanged: function () {
        tint();
        if (ui.faces !== prefs().faces) { ui.faces = prefs().faces; if (ui.mate) ui.mate.classList.remove('has-face'); refaces(); refresh(); }
        el.classList.toggle('is-narr', prefs().narr === 'on');
        el.classList.toggle('is-big', prefs().narr !== 'off');
        el.classList.toggle('is-chars', prefs().chars === 'on');
        el.classList.toggle('is-own', prefs().own === 'on');
        if (ui.pane && ui.pane._cur) { ui.pane._cur._sig = ''; renderPane(); }
        kb.pref = prefs().keys; kb.tucked = true; syncKeys();
        if (kb.k) kb.k.haptics(keyPulse());
        ui.compass._sig = null; renderCompass();
      },
      unpick: function () { return !!stage && !!stage.clear(); },
      _game: game, _sess: sess, _submit: submit, _stage: function () { return stage; }, _riddle: openRiddle, _puzzle: openPuzzle
    };
  }

  // ---------------------------------------------------------------- entry points
  function open() { openLobby(); }
  window.__cadeKeepers = {
    open: open, openLink: openLink, close: closeAll,
    // for tests
    _games: function () { return games(); }, _current: function () { return G; }, _sheet: function () { return SH; }, _closeSheet: closeSheet
  };
  Cade.registerWidget({
    name: NAME,
    description: 'Mysteries to look around in and tap through, with puzzles, brain teasers and voices: most for one player, some for two or three by invite link, and small cases every evening',
    icon: ICON,
    tags: 'game,two player,2 player,three player,3 player,one player,1 player,single player,solo,cpu,multiplayer,co-op,coop,together,mystery,detective,text adventure,interactive fiction,zork,story,puzzle,invite,occult,horror,keepers,brain teaser,riddle,logic,daily',
    open: open
  });
})();
