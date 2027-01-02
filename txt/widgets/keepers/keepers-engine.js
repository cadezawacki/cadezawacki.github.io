/* The Keepers — story engine for one to four players (story-agnostic, no DOM).
 *
 * Event-sourced and deterministic: the whole game is a list of player events
 * (each player appends to their own lane: { by: 'A'|'B'|'C'|'D', n, t, type, … }),
 * merged in (t, by, n) order and replayed from the start. Replaying the same
 * events always gives the same state and the same transcript, so two devices
 * that have seen the same events agree, and a player who was offline simply
 * has their events merged in when they come back.
 *
 * A story is plain data (rooms, items, features, people, puzzles, clues,
 * triggers) with small rule lists: { if, say, see, all, them, do, lie, tell }.
 *   if   — condition: space-separated tokens, all must hold; a|b = either;
 *          !x = not. See cond() for the vocabulary.
 *   say  — text to the acting player ({A: …, B: …, C: …, D: …} for per-player text);
 *          a line "@npc: …" renders as that person speaking.
 *   see  — text for the partner if in the same room ("{me} rings the bell.");
 *          with more than two players, for everyone else who is in the room.
 *   them — text for the partner (for everyone else) wherever they are; all — for everyone.
 *   do   — actions: space-separated tokens, see act().
 *
 * UMD: window.__KeepersEngine in the page, module.exports in node. */
(function (root) {
  'use strict';

  var DIRN = { n: 'north', s: 'south', e: 'east', w: 'west', ne: 'northeast', nw: 'northwest', se: 'southeast', sw: 'southwest', u: 'up', d: 'down', in: 'in', out: 'out' };
  var DIRW = {
    n: 'n', north: 'n', s: 's', south: 's', e: 'e', east: 'e', w: 'w', west: 'w',
    ne: 'ne', northeast: 'ne', nw: 'nw', northwest: 'nw', se: 'se', southeast: 'se', sw: 'sw', southwest: 'sw',
    u: 'u', up: 'u', upstairs: 'u', upward: 'u', d: 'd', down: 'd', downstairs: 'd', downward: 'd',
    in: 'in', inside: 'in', enter: 'in', out: 'out', outside: 'out', exit: 'out', leave: 'out'
  };
  var DIR_ORDER = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw', 'u', 'd', 'in', 'out'];
  var OTHER = { A: 'B', B: 'A' };
  // Stories for one or two people have the lanes A and B, where each is the other's "them". A story
  // for three or four has A, B, C (and D); its state carries them as S.lanes, and nothing else tells
  // the two kinds apart, so a saved game for two replays exactly as it always has.
  var LANES = ['A', 'B', 'C', 'D'], TWO = ['A', 'B'];
  function lanesOf(story) { var n = playersOf(story); return n > 2 ? LANES.slice(0, n) : TWO; }
  function lanes(S) { return S.lanes || TWO; }
  function rest(S, pl) { return lanes(S).filter(function (x) { return x !== pl; }); }              // every other lane, taken or not
  function here4(S) { return lanes(S).filter(function (x) { return S.p[x].joined; }); }            // everyone who is in the game
  function others(S, pl) { return rest(S, pl).filter(function (x) { return S.p[x].joined; }); }    // … but this one
  function near(S, pl, room) { return others(S, pl).filter(function (x) { return S.p[x].room === room; }); }
  function present(S, pl) { return near(S, pl, S.p[pl].room); }                                    // who else is in the room with them
  // "them", where one other person is meant: the partner; of several, whoever is in the room, or else whoever is in the game
  function otherOf(S, pl) {
    if (!S.lanes) return OTHER[pl];
    return present(S, pl)[0] || others(S, pl)[0] || rest(S, pl)[0];
  }
  function be(ctx, pl) { ctx.me = pl; ctx.them = otherOf(ctx.S, pl); }
  // the other player who has this thing on them, if any
  function keeperOf(S, pl, id) { var at = S.items[id]; return at !== pl && typeof at === 'string' && S.p[at] ? at : null; }
  // the player a command names ({ t: 'partner', id })
  function mate(ctx, o) { return ctx.S.lanes && o && o.id !== ctx.me && ctx.S.p[o.id] ? o.id : ctx.them; }
  // Where the players are in different places (a room says whose it is: of: 'A', of: ['A', 'B']), each knows only
  // their own, and wherever they have been themselves; from the chapter story.open on, all of it is everybody's.
  function ofMine(S, st, pl, rid) {
    var o = st.rooms[rid] && st.rooms[rid].of;
    return !o || arr(o).indexOf(pl) >= 0 || !!S.p[pl].seen[rid] || (st.open != null && S.ch >= st.open);
  }
  function seatOf(st, pl) { return (st.seats && st.seats[pl]) || {}; }
  // Story-supplied wording for the few engine lines that speak in the story's voice.
  function uiText(st, k, d) { return (st && st.ui && typeof st.ui[k] === 'string') ? st.ui[k] : d; }

  // Verb phrases → canonical verb. Longer phrases are tried first.
  var VERB_SRC = {
    look: ['look', 'l', 'look around', 'where am i', 'look round', 'look about', 'look about you', 'look at the room', 'look at room', 'examine the room', 'examine room', 'x room', 'x the room', 'examine surroundings', 'look at surroundings', 'examine here', 'look here'],
    examine: ['examine', 'x', 'inspect', 'check', 'study', 'observe', 'look at', 'look in', 'look inside', 'look into', 'look under', 'look behind', 'look through', 'describe', 'view', 'look closely at', 'peer at', 'peer into', 'peer under', 'peer behind', 'gaze at', 'stare at', 'glance at', 'peek at', 'peek in', 'peek into', 'peek under', 'look over', 'look beneath', 'investigate', 'scrutinize', 'scrutinise', 'regard', 'eye'],
    read: ['read'],
    search: ['search', 'rummage', 'search through', 'feel around', 'rummage in', 'rummage through', 'frisk', 'ransack', 'rifle through'],
    take: ['take', 'get', 'grab', 'pick up', 'pick', 'collect', 'pocket', 'snatch', 'seize', 'nab', 'fetch', 'gather', 'acquire', 'steal', 'pinch', 'borrow', 'take out'],
    drop: ['drop', 'put down', 'discard', 'leave behind', 'dump', 'throw away', 'get rid of', 'ditch'],
    go: ['go', 'walk', 'run', 'head', 'move', 'travel', 'go to', 'walk to', 'head to', 'travel to', 'return to', 'visit', 'go back to', 'run to', 'head for', 'make for', 'wander', 'wander to', 'stroll', 'stroll to', 'hurry', 'hurry to', 'proceed', 'proceed to'],
    climb: ['climb', 'climb up', 'climb down', 'scale'],
    open: ['open', 'unseal', 'pry open', 'prise open', 'force open', 'uncork', 'unfasten', 'undo', 'open up', 'unwrap', 'uncap', 'unroll', 'extend', 'uncoil', 'unwind', 'untie', 'uncover'],
    close: ['close', 'shut', 'fasten', 'seal', 'close up', 'cap', 'recap', 'collapse', 'coil', 'coil up', 'cover'],
    unlock: ['unlock'],
    lock: ['lock'],
    push: ['push', 'shove', 'nudge', 'budge'],
    pull: ['pull', 'tug', 'yank', 'drag', 'heave', 'stretch'],
    turn: ['turn', 'twist', 'rotate', 'spin', 'crank', 'flip', 'turn over', 'flip over'],
    use: ['use', 'apply', 'try', 'operate', 'employ', 'utilize', 'utilise'],
    put: ['put', 'place', 'insert', 'set down', 'slide', 'hang', 'lay', 'stow', 'stash', 'tuck', 'stuff', 'slip'],
    give: ['give', 'hand', 'offer', 'pass', 'lend', 'gift', 'donate', 'deliver', 'return', 'hand over', 'hand back', 'give back'],
    send: ['send', 'lose', 'let go of'],
    show: ['show', 'present'],
    talk: ['talk', 'talk to', 'talk with', 'speak', 'speak to', 'speak with', 'chat with', 'greet', 'interview', 'hello', 'hi', 'converse with', 'address', 'good morning', 'good evening', 'good afternoon', 'hey'],
    ask: ['ask', 'question', 'ask about', 'tell me about', 'what about', 'inquire about', 'enquire about', 'query', 'ask after'],
    bye: ['bye', 'goodbye', 'farewell', 'leave conversation', 'stop talking', 'end conversation'],
    reach: ['reach', 'reach for', 'reach into', 'reach in', 'reach out', 'lean out'],
    catch: ['catch'],
    step: ['step', 'step on', 'walk on', 'cross'],
    wave: ['wave', 'wave arms', 'wave to'],
    boost: ['boost', 'give a boost', 'give boost', 'lift'],
    hold: ['hold', 'press', 'touch', 'grip', 'place hand on', 'put hand on', 'put hands on', 'lay hand on', 'hold down'],
    release: ['release', 'let go', 'let go of stone', 'unhand'],
    ring: ['ring', 'strike', 'toll', 'chime'],
    wind: ['wind'],
    light: ['light', 'ignite', 'kindle'],
    knock: ['knock', 'knock on', 'rap', 'rap on', 'bang on', 'bang', 'pound on', 'thump'],
    listen: ['listen', 'listen to', 'hear', 'eavesdrop', 'eavesdrop on', 'listen at', 'listen for'],
    smell: ['smell', 'sniff', 'inhale', 'breathe in', 'scent', 'sniff at'],
    sit: ['sit', 'sit on', 'sit down', 'rest', 'sit in', 'sit at', 'take a seat', 'perch on', 'sit down on'],
    wait: ['wait', 'z', 'pause'],
    play: ['play', 'whistle', 'hum', 'sing'],
    dip: ['dip', 'dunk', 'dip into', 'steep', 'immerse', 'refill'],
    write: ['write', 'sign', 'note'],
    carve: ['carve', 'engrave'],
    call: ['call', 'shout', 'yell', 'scream', 'holler', 'call out', 'call for help', 'shout for help', 'yell for help', 'scream for help', 'cry for help'],
    jump: ['jump', 'hop', 'leap', 'jump up and down'],
    dance: ['dance', 'twirl', 'waltz'],
    clap: ['clap', 'applaud'],
    laugh: ['laugh', 'giggle', 'chuckle'],
    cry: ['cry', 'weep', 'sob'],
    kick: ['kick'],
    hit: ['hit', 'punch', 'attack', 'fight', 'smash', 'break', 'slap', 'whack', 'bash', 'destroy', 'wreck', 'kill', 'murder', 'stab', 'shoot', 'strangle', 'hurt'],
    hug: ['hug', 'embrace', 'high five', 'cuddle', 'comfort'],
    kiss: ['kiss'],
    swim: ['swim', 'dive'],
    pray: ['pray'],
    think: ['think', 'ponder', 'think about', 'consider'],
    smile: ['smile', 'grin', 'wink'],
    nod: ['nod', 'shrug', 'bow'],
    feel: ['feel', 'pat', 'stroke', 'poke', 'tap', 'caress', 'prod', 'finger', 'run hand over', 'run hands over', 'run fingers over', 'run a hand over', 'feel the texture of'],
    watch: ['watch', 'observe closely', 'study face', 'read body language', 'keep an eye on'],
    follow: ['follow'],
    combine: ['combine', 'join', 'match', 'attach', 'overlay', 'fit', 'assemble'],
    set: ['set', 'adjust', 'move hands'],
    drink: ['drink', 'sip', 'swig', 'gulp', 'quaff', 'drink from'],
    eat: ['eat', 'bite', 'chew', 'swallow', 'nibble', 'devour', 'munch'],
    taste: ['taste', 'lick'],
    wake: ['wake', 'wake up', 'stand', 'get up'],
    sleep: ['sleep', 'go to bed', 'nap', 'doze', 'snooze', 'lie down', 'lie on', 'lie in', 'lie down on'],
    inventory: ['inventory', 'inv', 'i', 'bag', 'items', 'pockets', 'belongings', 'possessions', 'what am i carrying', 'what do i have', 'what have i got'],
    help: ['help', 'commands', '?'],
    hint: ['hint', 'hints', 'clue me'],
    map: ['map', 'draw map', 'draw a map', 'sketch a map', 'sketch map', 'make a map'],
    hands: ['hands', 'my hands', 'check hands', 'check my hands', 'look at hands', 'look at my hands', 'examine hands', 'examine my hands', 'x hands', 'x my hands', 'what am i holding', 'whats in my hands', 'what is in my hands', 'what is in my hand', 'whats in my hand', 'held'],
    plan: ['floorplan', 'floor plan', 'floorplans', 'plan', 'room plan', 'plan of the room', 'sketch room', 'sketch the room', 'sketch this room', 'draw room', 'draw the room', 'draw this room', 'draw a floorplan', 'draw floorplan', 'draw a plan', 'sketch a plan', 'sketch a floorplan'],
    board: ['board', 'case', 'cork board', 'case board'],
    journal: ['journal', 'notes', 'notebook', 'goals'],
    say: ['say', 'chat', 'tell partner'],
    ping: ['ping', 'signal'],
    accuse: ['accuse', 'name culprit'],
    exits: ['exits', 'directions'],
    // The open world's verbs (keepers-world.js answers them where a story doesn't).
    shake: ['shake', 'rattle', 'jiggle', 'wobble', 'jostle'],
    weigh: ['weigh', 'heft', 'feel the weight of', 'how heavy is', 'how heavy are'],
    measure: ['measure', 'size up', 'how big is', 'how long is', 'how tall is', 'how wide is', 'how big are'],
    material: ['material'],
    wear: ['wear', 'put on', 'don', 'try on', 'dress in'],
    remove: ['remove', 'take off', 'doff', 'strip off'],
    throw: ['throw', 'toss', 'hurl', 'chuck', 'fling', 'lob'],
    cut: ['cut', 'slice', 'chop', 'snip'],
    burn: ['burn', 'set fire to', 'set light to', 'set alight'],
    extinguish: ['extinguish', 'put out', 'blow out', 'snuff', 'snuff out', 'douse'],
    switchon: ['turn on', 'switch on', 'activate'],
    switchoff: ['turn off', 'switch off', 'deactivate'],
    tie: ['tie', 'knot', 'bind', 'lash', 'tie up'],
    untangle: ['untangle', 'disentangle', 'unknot', 'unravel', 'unsnarl', 'sort out', 'straighten out'],
    dig: ['dig', 'dig in', 'dig up', 'excavate', 'burrow'],
    clean: ['clean', 'wipe', 'polish', 'dust', 'scrub', 'wash', 'rub', 'brush'],
    tear: ['tear', 'rip', 'shred', 'tear up', 'rip up'],
    fold: ['fold', 'crumple', 'unfold', 'roll up', 'crease'],
    squeeze: ['squeeze', 'squash', 'crush', 'wring', 'tickle'],
    pet: ['pet', 'cuddle up to', 'fuss'],
    feed: ['feed'],
    thank: ['thank', 'thanks', 'thank you'],
    apologize: ['apologize', 'apologise', 'sorry', 'say sorry', 'say sorry to', 'apologize to', 'apologise to', 'beg pardon'],
    insult: ['insult', 'mock', 'curse', 'swear at', 'taunt', 'tease', 'be rude to', 'sneer at'],
    compliment: ['compliment', 'praise', 'flatter', 'admire', 'be nice to'],
    find: ['find', 'locate', 'look for', 'search for', 'hunt for', 'where is', 'where are', 'wheres'],
    count: ['count'],
    empty: ['empty', 'pour', 'pour out', 'tip out', 'spill', 'drain', 'empty out'],
    fill: ['fill', 'refill', 'fill up'],
    solve: ['solve', 'do', 'fill in', 'complete', 'work on', 'work out', 'have a go at', 'puzzle over', 'puzzle out', 'figure out'],
    blow: ['blow', 'blow on', 'puff', 'blow into'],
    point: ['point', 'point at', 'point to', 'gesture at', 'indicate'],
    lean: ['lean', 'lean on', 'lean against'],
    standon: ['stand on', 'stand upon'],
    hide: ['hide', 'hide in', 'hide behind', 'hide under', 'crouch', 'crouch behind'],
    fix: ['fix'],
    buy: ['buy', 'purchase', 'pay for', 'pay'],
    weather: ['weather', 'forecast', 'check the weather', 'check weather'],
    time: ['time', 'the time', 'check the time', 'check time'],
    score: ['score', 'curiosities', 'progress', 'achievements'],
    egg: []
  };
  // A verb with no rule of its own falls back on these (so "turn on the set" still finds a story's turn).
  var VALIAS = { taste: ['eat'], switchon: ['turn', 'use', 'start', 'light', 'push', 'play'], switchoff: ['turn', 'use', 'push'], wear: ['put', 'use'], remove: ['take'], burn: ['light'], standon: ['climb', 'step'], pet: ['scratch'], solve: ['use', 'play'] };
  // Verbs that never touch the world (free in turn mode; not shown to the partner).
  var FREE = { look: 1, examine: 1, read: 1, inventory: 1, hands: 1, help: 1, hint: 1, map: 1, plan: 1, board: 1, journal: 1, exits: 1, listen: 1, smell: 1, watch: 1, ask: 1, talk: 1, bye: 1, wait: 1,
    jump: 1, dance: 1, clap: 1, laugh: 1, cry: 1, swim: 1, pray: 1, think: 1, smile: 1, nod: 1,
    weigh: 1, measure: 1, material: 1, find: 1, weather: 1, time: 1, score: 1, egg: 1, point: 1, whose: 1 };
  var ONE_THING = { examine: 1, look: 1, read: 1, search: 1, take: 1, open: 1, smell: 1, taste: 1, listen: 1, touch: 1, feel: 1, push: 1, pull: 1 };   // verbs of one thing, whatever its name has in it
  var PREPS = ['to', 'with', 'on', 'onto', 'in', 'into', 'about', 'at', 'from', 'under', 'using', 'through', 'against', 'behind', 'for', 'over'];
  var ARTICLES = { the: 1, a: 1, an: 1, some: 1, my: 1, your: 1, this: 1, that: 1, these: 1, those: 1, his: 1, her: 1, their: 1, its: 1, our: 1 };

  var VERB_LIST = [];
  Object.keys(VERB_SRC).forEach(function (v) { VERB_SRC[v].forEach(function (p) { VERB_LIST.push({ p: p, w: p.split(' '), v: v }); }); });
  VERB_LIST.sort(function (a, b) { return b.w.length - a.w.length || b.p.length - a.p.length; });
  // Are these words, set apart in a story's text (*read the note*, *north*, *"hello*), something you could do
  // as they stand? A word that is only stressed (*him*) is not, nor a verb that still wants its thing (*read*).
  var ALONE = { look: 1, wait: 1, inventory: 1, help: 1, hint: 1, bye: 1, listen: 1, smell: 1, jump: 1, call: 1, sleep: 1, accuse: 1, ping: 1, map: 1, board: 1, journal: 1, play: 1, dig: 1, dance: 1, clap: 1, laugh: 1 };
  var DANGLING = /(?:^| )(?:to|at|on|in|into|about|with|for|under|of|until|here|something|someone|somebody|somewhere)$/;
  function isOrder(text) {
    var t = String(text || '').toLowerCase().replace(/[\u2019]/g, "'").replace(/[.!?\u2026]+$/, '').trim();
    if (/^["\u201c]\s*\S/.test(t)) return !/\u2026\s*$/.test(text);   // said to a partner, if it is all there
    if (t === 'i') return text === 'i';
    if (DIRW[t]) return true;
    var ws = t.split(/\s+/), vl = VERB_LIST.filter(function (x) { return ws.length >= x.w.length && x.w.every(function (w, k) { return ws[k] === w; }); })[0];
    if (!vl || vl.v === 'say' || ws[0] === 'do') return false;
    var rest = ws.slice(vl.w.length).join(' ');
    if (vl.v === 'go' && DIRW[rest]) return true;   // "go in" is one, "put it in" isn't
    return rest ? vl.v !== 'inventory' && !DANGLING.test(rest) : !!ALONE[vl.v];
  }
  // A verb of several words typed as one ("goto", "lookat", "pickup", "pick-up"), unless that is a verb itself.
  var JOINED = {};
  (function () {
    var one = {};
    VERB_LIST.forEach(function (vl) { if (vl.w.length === 1) one[vl.p] = 1; });
    VERB_LIST.forEach(function (vl) { var j = vl.w.join(''); if (vl.w.length > 1 && !one[j] && !JOINED[j]) JOINED[j] = vl.p; });
  })();
  // The text with its first word spread out again, or null when it isn't one of those.
  function unjoin(t) {
    var m = /^([a-z]+(?:-[a-z]+)*)(?=\s|$)/.exec(t);
    if (!m) return null;
    var k = m[1].replace(/-/g, '');
    return JOINED[k] ? JOINED[k] + t.slice(m[1].length) : null;
  }
  // "pocketwatch" for a pocket watch, "porterslodge" for the Porter's Lodge: a typed word that is two
  // words of the name run together counts as both.
  function spread(ws, nm) {
    if (nm.length < 2) return ws;
    var out = null;
    for (var i = 0; i < ws.length; i++) {
      var w = ws[i], hit = null;
      if (w.length >= 5 && nm.indexOf(w) < 0) for (var k = 0; k + 1 < nm.length; k++) if (nm[k] + nm[k + 1] === w) { hit = [nm[k], nm[k + 1]]; break; }
      if (hit && !out) out = ws.slice(0, i);
      if (out) { if (hit) out.push(hit[0], hit[1]); else out.push(w); }
    }
    return out || ws;
  }

  // ---------------------------------------------------------------- helpers
  function has(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function arr(x) { return x == null ? [] : Array.isArray(x) ? x : [x]; }
  function words(s) { return String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9:\- ]+/g, ' ').split(/\s+/).filter(Boolean); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function cap(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }
  function listText(xs, or) { return xs.length < 2 ? (xs[0] || '') : xs.slice(0, -1).join(', ') + (xs.length > 2 ? ',' : '') + (or ? ' or ' : ' and ') + xs[xs.length - 1]; }
  function aName(it) { var n = it.name; return it.proper || it.bare ? n : ((it.article || (/^[aeiou]/i.test(n) ? 'an' : 'a')) + ' ' + n); }
  function theName(it) { return it.proper ? it.name : 'the ' + it.name; }
  function theOf(o, e) { return o && o.t === 'npc' && /^(the |[^a-z])/.test(e.name) ? e.name : theName(e); }   // nobody is “the Tansy”

  // Event order: time, then lane, then the lane's sequence number.
  function order(a, b) { return (a.t - b.t) || (a.by < b.by ? -1 : a.by > b.by ? 1 : 0) || (a.n - b.n); }

  // ---------------------------------------------------------------- state
  // story.players: 2 (the default: two people, each on their own device), 1, 3 or 4. A one-player
  // story with a `bot` has a scripted partner in lane B (keepers-bot.js); without one it is solo.
  // A story for three or four has story.seats: { A: { name, role, line, color }, … }, who each of them is.
  function playersOf(story) { var n = story && story.players; return n === 1 || n === 3 || n === 4 ? n : 2; }
  function isSolo(story) { return playersOf(story) === 1 && !(story && story.bot); }
  function initState(story, opts) {
    opts = opts || {};
    var S = {
      v: 1, story: story.id, mode: opts.mode === 'turns' ? 'turns' : 'free', turnLen: opts.turnLen || 3,
      ch: 0, flags: {}, counts: {}, npcAt: {}, solved: {}, clues: {}, clueN: 0, fired: {},
      p: {}, items: {}, notes: {}, hintTier: {}, board: { pos: {}, strings: [], q: {}, colors: { A: '#2a9d8f', B: '#e05d5d' }, note: {}, sk: {}, x: {}, sz: {}, z: {}, zN: 0, ink: [], ed: {} },
      accuse: {}, choice: {}, ended: false, endT: 0, startT: 0, t: 0,
      turn: 'A', turnLeft: opts.turnLen || 3, events: 0
    };
    // A one-player story with no scripted partner: B never joins, and the case closes with A alone.
    if (isSolo(story)) { S.solo = true; S.mode = 'free'; }
    // Three or four: nobody is in until they take a seat (a join event in its lane), the host included.
    var many = playersOf(story) > 2;
    if (many) { S.lanes = lanesOf(story); S.mode = 'free'; S.lanes.forEach(function (pl, i) { S.board.colors[pl] = seatOf(story, pl).color || ['#2a9d8f', '#e05d5d', '#5a85e3', '#c98a1b'][i]; }); }
    lanes(S).forEach(function (pl) {
      S.p[pl] = {
        room: (story.start && story.start[pl]) || Object.keys(story.rooms)[0], name: (opts.names && opts.names[pl]) || (many ? seatOf(story, pl).name || pl : pl === 'A' ? 'Reporter One' : 'Reporter Two'),
        joined: pl === 'A' && !many, seen: {}, talking: null, watching: null, hold: null, lastSeen: {},
        st: { steps: 0, acts: 0, solved: 0, clues: 0, hints: 0, chats: 0, pings: 0, talks: 0, tells: 0, cmds: 0 }
      };
      S.pf = S.pf || {}; S.pf[pl] = {};
    });
    Object.keys(story.items || {}).forEach(function (id) {
      var it = story.items[id];
      S.items[id] = it.at || null; // 'room:<id>' | 'A' | 'B' | null
    });
    Object.keys(story.rooms || {}).forEach(function (rid) {
      arr(story.rooms[rid].items).forEach(function (id) { S.items[id] = 'room:' + rid; });
    });
    lanes(S).forEach(function (pl) {
      arr(story.startItems && story.startItems[pl]).forEach(function (id) { S.items[id] = pl; });
      S.p[pl].seen[S.p[pl].room] = 1;
    });
    return S;
  }

  // ---------------------------------------------------------------- the game
  function Game(story, opts) {
    if (!(this instanceof Game)) return new Game(story, opts);
    this.opts = opts || {};
    // The open world (keepers-world.js), when it is there: the story with everything it mentions made real.
    this.raw = story;
    this.world = this.opts.world === false ? null : worldOf(story, this.opts.world && typeof this.opts.world === 'object' ? this.opts.world : null);
    this.story = this.world ? this.world.story : story;
    this.it = {};                      // per player: the last thing and the last person named (for it / him / her)
    this.events = [];
    this.ids = {};
    this.reset();
  }
  // opts.world: false for none; an object to use in place of the story's world file (tests).
  function worldOf(story, data) {
    var WL = (root && root.__KeepersWorld) || null;
    if (!WL && typeof require === 'function') { try { WL = require('./keepers-world.js'); } catch (e) { WL = null; } }
    return WL ? WL.compile(story, { npcRoom: npcRoom, cond: condS, clock: clockOf, here: here, unmark: unmark }, data) : null;
  }
  Game.prototype.reset = function () {
    this.state = initState(this.story, this.opts);
    if (this.world) this.world.init(this.state);
    this.log = [];
    this.results = {};
    var st = this.story;
    this._withCtx('A', null, function (ctx) { if (st.onStart) marked(ctx, SCENE, function () { runRules(ctx, st.onStart); }); if (!ctx.S.lanes) describe(ctx, 'A', 'first'); });
  };
  // Add events (any order, duplicates ignored). Returns { msgs, full }:
  // msgs are the transcript lines the new events produced (on a full replay,
  // the lines of every event at or after the first new one).
  Game.prototype.add = function (evs) {
    var self = this, fresh = [];
    arr(evs).forEach(function (e) {
      if (!e || !e.by || e.n == null) return;
      var id = e.by + ':' + e.n;
      if (self.ids[id]) return;
      self.ids[id] = 1; fresh.push(e);
    });
    if (!fresh.length) return { msgs: [], full: false };
    fresh.sort(order);
    var last = this.events[this.events.length - 1];
    if (!last || order(fresh[0], last) > 0) {
      var from = this.log.length;
      for (var i = 0; i < fresh.length; i++) { this.events.push(fresh[i]); this._apply(fresh[i]); }
      return { msgs: this.log.slice(from), full: false };
    }
    // Something landed in the past (a partner's offline events): replay all.
    this.events = this.events.concat(fresh).sort(order);
    var firstNew = fresh[0];
    this.reset();
    var cut = -1;
    for (var j = 0; j < this.events.length; j++) {
      if (cut < 0 && order(this.events[j], firstNew) >= 0) cut = this.log.length;
      this._apply(this.events[j]);
    }
    return { msgs: cut < 0 ? [] : this.log.slice(cut), full: true };
  };
  Game.prototype.replayAll = function () {
    var evs = this.events.slice();
    this.reset();
    for (var i = 0; i < evs.length; i++) this._apply(evs[i]);
  };
  Game.prototype.lastT = function () { var e = this.events[this.events.length - 1]; return e ? e.t : 0; };

  // A context for one event: who acts, where messages go.
  Game.prototype._withCtx = function (by, ev, fn) {
    var ctx = helpers({ g: this, W: this.world, S: this.state, story: this.story, me: by, them: otherOf(this.state, by), ev: ev, out: [], ok: true, halt: false, with: null });
    fn(ctx);
    var t = ev ? ev.t : 0;
    for (var i = 0; i < ctx.out.length; i++) { ctx.out[i].t = t; if (ev) ctx.out[i].ev = ev.by + ':' + ev.n; this.log.push(ctx.out[i]); }
    return ctx;
  };

  Game.prototype._apply = function (ev) {
    var S = this.state, self = this, story = this.story;
    if (!S.startT) S.startT = ev.t;
    S.t = Math.max(S.t, ev.t);
    S.events++;
    var me = ev.by, P = S.p[me];
    if (!P) return;
    var npcBefore = this._npcSnapshot(), chBefore = this.state.ch;
    var ctx = this._withCtx(me, ev, function (ctx) {
      try {
        if (S.ended && !{ chat: 1, ping: 1, board: 1, choose: 1, name: 1, color: 1, note: 1, presence: 1 }[ev.type]) { ctx.ok = false; return; }
        if (S.lanes && !P.joined && ev.type !== 'join') { ctx.ok = false; return; }   // (a seat nobody has taken)
        // Turn mode: world-changing actions only on your turn.
        var costly = isCostly(ev);
        if (S.mode === 'turns' && costly && S.turn !== me && S.p[OTHER[me]].joined) {
          ctx.ok = false;
          sys(ctx, 'It’s ' + S.p[S.turn].name + '’s turn.');
          return;
        }
        handle(ctx, ev);
        if (ctx.ok && S.mode === 'turns' && costly && S.p[OTHER[me]].joined) {
          S.turnLeft--;
          if (S.turnLeft <= 0 || ev.type === 'pass') { S.turn = OTHER[me]; S.turnLeft = S.turnLen; msgTo(ctx, 'both', 'turn', S.p[S.turn].name + '’s turn.'); }
        }
      } catch (err) {
        ctx.ok = false;
        sys(ctx, 'Something went wrong with that.');
        if (self.opts.debug) throw err;
      }
      if (ctx.ok) runTriggers(ctx);
      if (ctx.ok && isCostly(ev)) {
        S.tick = (S.tick || 0) + 1; if (ctx.chTicked) S.chTick = S.tick;   // the action that opens a chapter isn't counted in it
        if (story.evening && !ctx.chTicked && !S.ended) runTriggers(ctx);  // what falls due as the clock moves on
      }
      // Reading something your partner holds up lasts until you move or act on the world.
      if (P.peek && ctx.ok && isCostly(ev) && !(ev.type === 'act' && ((ev.o && ev.o.id === P.peek) || (ev.o2 && ev.o2.id === P.peek)))) P.peek = null;
    });
    // A new chapter moves people about and its intro says so; don't also announce each move.
    if (this.state.ch === chBefore) this._npcMoves(ctx.npcNow || npcBefore, ctx);
    this.results[me + ':' + ev.n] = ctx.ok;
  };

  // Helpers for story rules written as functions: function (ctx) { … }.
  function helpers(ctx) {
    var swap = function (pl, fn) { var c0 = ctx.me; be(ctx, pl); try { fn(); } finally { be(ctx, c0); } };
    ctx.cond = function (c) { return cond(ctx, c); };
    ctx.say = function (rules) { return runRules(ctx, rules); };
    ctx.sys = function (t) { sys(ctx, t); };
    ctx.act = function (a) { act(ctx, a); };
    ctx.to = function (pl, text) { emit(ctx, pl, text); };
    ctx.all = function (text) { here4(ctx.S).forEach(function (pl) { emit(ctx, pl, text); }); };
    ctx.puzzle = function (pid, pl) { var pz = ctx.story.puzzles[pid]; msgTo(ctx, pl || ctx.me, 'puzzle', (pz && pz.title) || pid, { pid: pid }); };
    ctx.flagFor = function (pl, f) { ctx.S.pf[pl][f] = 1; };
    ctx.clue = function (id, who) { swap(who || ctx.me, function () { addClue(ctx, id); }); };
    ctx.fx = function (pl, name) { msgTo(ctx, pl, 'fx', '', { sfx: name }); };
    // a sound of something done: to the one who did it, and to the other if they are in the room
    ctx.sound = function (name) { msgTo(ctx, ctx.me, 'fx', '', { sfx: name }); seeFx(ctx, name); };
    ctx.see = function (text) { seePartner(ctx, text); };
    ctx.msg = function (pl, k, text, extra) { msgTo(ctx, pl, k, text, extra); };
    // Narration that only answers a command: never marked for reading aloud, whatever is going on around it.
    ctx.plain = function (text) { var v0 = ctx.vo; ctx.vo = null; try { emit(ctx, ctx.me, text); } finally { ctx.vo = v0; } };
    // someone's answer to you, read aloud: their words in their voice, what they do by the narrator
    ctx.scene = function (text) { var v0 = ctx.vo; ctx.vo = SCENE; try { emit(ctx, ctx.me, text); } finally { ctx.vo = v0; } };
    // a closer look at something, read aloud; `cut`: where each piece of it ends (the thing as it
    // always is, then each note on how it is just now), so the pieces are read one by one
    ctx.exam = function (text, cut) { var v0 = ctx.vo, c0 = ctx.cut; ctx.vo = EXAM; ctx.cut = cut && cut.length > 1 ? cut : null; try { emit(ctx, ctx.me, text); } finally { ctx.vo = v0; ctx.cut = c0; } };
    return ctx;
  }

  function isCostly(ev) {
    if (ev.type === 'act') return !FREE[ev.v];
    return { go: 1, give: 1, send: 1, pass: 1 }[ev.type] === 1;
  }

  // NPCs that moved during an event are announced in the rooms they left/entered.
  Game.prototype._npcSnapshot = function () {
    var o = {}, st = this.story;
    for (var id in st.npcs) o[id] = npcRoom(this.state, st, id);
    return o;
  };
  // into: told as part of an event still going on (a wait), in its place; else after the event
  Game.prototype._npcMoves = function (before, ctx0, into) {
    var st = this.story, S = this.state, self = this;
    var moved = [];
    for (var id in st.npcs) { var now = npcRoom(S, st, id); if (now !== before[id]) moved.push([id, before[id], now]); }
    if (!moved.length) return;
    var tell = function (ctx) {
      moved.forEach(function (m) {
        var npc = st.npcs[m[0]];
        lanes(S).forEach(function (pl) {
          var r = S.p[pl].room;
          if (!S.p[pl].joined) return;
          if (r === m[1] && m[2] !== r) {
            var dir = dirBetween(st, m[1], m[2]);
            pushMsg(ctx, pl, 'move', npc.name + (dir ? ' heads ' + (dir === 'u' ? 'upstairs' : dir === 'd' ? 'downstairs' : dir === 'in' ? 'inside' : dir === 'out' ? 'outside' : DIRN[dir]) + '.' : (m[2] ? ' leaves.' : ' is gone.')) + (m[2] && st.rooms[m[2]] ? ' (→ ' + st.rooms[m[2]].name + ')' : ''));
          } else if (r === m[2] && m[1] !== r) {
            if (npc.arrives !== '') pushMsg(ctx, pl, 'move', npc.arrives || npc.name + ' arrives.');
          }
          if (S.p[pl].talking === m[0] && r !== m[2]) S.p[pl].talking = null;
          if (S.p[pl].watching === m[0] && r !== m[2]) S.p[pl].watching = null;
        });
      });
    };
    if (into) tell(into); else this._withCtx(ctx0.me, ctx0.ev, tell);
  };

  function dirBetween(st, a, b) {
    var r = st.rooms[a]; if (!r) return null;
    for (var d in r.exits) { var x = r.exits[d]; var to = typeof x === 'string' ? x : x && x.to; if (to === b) return d; }
    return null;
  }

  // ---------------------------------------------------------------- writing
  // Looking at a note, a letter, a label or a board shows what is written on
  // it: the lines after "…in Mabel’s handwriting:", or the words in quotes
  // after "On the back:". Such a passage is marked on its message, as
  // { pre, at, end, post, hand, look }: the lead-in is text.slice(0, pre),
  // the writing text.slice(at, end), and what follows text.slice(post);
  // `hand` is whoever of the story's people wrote it (or null), and `look`
  // 'hand' (written), 'type' (typed or printed) or 'plate' (painted, carved,
  // engraved). A thing says otherwise with doc: false, hand: 'id' / false, or docEnd: the words
  // (or a list of them, where it says different things) at which the telling takes up again.
  var WRIT = /\b(hand|handwriting|writing|written|ink|pencil|chalk|capitals|printed|typed|typescript|typewriter|engraved|painted|carved|label\w*|card|chit|slip|note|letter|page|pages|sheet|paper|form|log|ledger|register|board|plate|stone|book|flyleaf|margin|back|inside|reads?|scrawled|signed|postmarked|addressed|entry|stamp\w*|seal|telegra\w*|script|cue|rota|list|table|tag|plaques?)\b/i;
  var HANDW = /^[’']s\s+(?:[a-z-]+\s+){0,3}?(hand|handwriting|writing|pencil|ink|capitals|scrawl|notes?|notebook|letter|log|logbook|sheet|chits?|pages?|card|diary|journal|list|rota|cue sheet|program log|copy)\b/i;
  function docOf(st, e, text) {
    if (!e || e.doc === false) return null;
    var t = String(text), d = null, m = /:[ \t]*\n+/.exec(t);
    if (m && /\S/.test(t.slice(m.index + m[0].length))) {
      d = { pre: m.index + 1, at: m.index + m[0].length, end: t.length, post: t.length };
      // it ends sooner where the telling takes up again: after its closing quote, if it is
      // quoted, or before a line of prose that leads into something else ("And at the bottom,
      // underlined twice: …")
      var rest = t.slice(d.at), cq = /^“[^“”]*(?:“[^“”]*”[^“”]*)*”(?=[ \t]*\n+\s*\S)/.exec(rest);
      var told = [].concat(e.docEnd || []).map(function (w) { return rest.indexOf('\n' + w); }).filter(function (i) { return i > 0; });
      if (told.length) { d.end = d.at + Math.min.apply(null, told); d.post = d.end + 1; }
      else if (cq) { d.end = d.at + cq[0].length; d.post = d.end; }
      else {
        var lm, LINE = /\n[ \t]*([A-Z][^\n:“”]*):[ \t]*(?:“|\n|$)/g;
        while ((lm = LINE.exec(rest))) if ((lm[1].match(/\b[a-z]{2,}\b/g) || []).length >= 3) { d.end = d.at + lm.index; d.post = d.end + 1; break; }
      }
    } else {
      var q = /(:\s*|\b(?:reads?|written|scrawled|printed|typed|inscribed)\b[^“\n]{0,30}?)“([^”]{12,})”/.exec(t);
      if (!q) return null;
      var o = q.index + q[1].length;
      d = { pre: o, at: o + 1, end: o + 1 + q[2].length, post: o + 2 + q[2].length };
    }
    // the sentence that leads into it says what it is written on, or in whose hand
    // (the last sentence, and the one before it, unless the last is somebody talking)
    var all = t.slice(0, d.pre), cuts = [0], sm, SENT = /(?:[.!?…]["”’']?\s+(?=["“‘']?[A-Z])|\n)/g;
    while ((sm = SENT.exec(all))) if (!/\b(?:No|St|Mr|Mrs|Ms|Dr|Supt|Capt|Sgt|Fr|Mt|Rev|Col|Lt|p|pp|vol)\.["”’']?\s+$/.test(all.slice(0, sm.index + sm[0].length))) cuts.push(sm.index + sm[0].length);
    var lead = all.slice(cuts[cuts.length - 1]), lead2 = all.slice(cuts[Math.max(0, cuts.length - 2)]);
    if (!WRIT.test(lead) && (/\b(said|says|asks?|asked|calls?|called|whispers?|whispered|shouts?|tells?|told|replies|replied|answers?|answered|adds?|added)\b/i.test(lead) || !WRIT.test(lead2))) return null;
    d.hand = e.hand !== undefined ? (e.hand && st.npcs && st.npcs[e.hand] ? e.hand : null) : handOf(st, lead);
    lead = lead2;
    d.look = /\b(typed|typescript|typewriter|telegra\w*|printed|stencil\w*)\b/i.test(lead) ? 'type'
      : /\b(engraved|painted|carved|brass|plaques?|stone|plate)\b/i.test(lead) && !/\b(hand|handwriting|pencil|ink|chalk)\b/i.test(lead) ? 'plate' : 'hand';
    return d;
  }
  // "in Mabel’s handwriting", "in the Mayor’s big hand", "Midge’s cue sheet": the last of the story's people named so.
  function handOf(st, lead) {
    var best = null, bi = -1;
    Object.keys(st.npcs || {}).forEach(function (id) {
      var n = st.npcs[id], nw = String(n.name || '').split(/\s+/).length;
      // a name, or what everyone calls them ("the Mayor’s big hand"); a name before a title
      (String(n.name || '') + ' ' + String(n.nouns || '').replace(/,/g, ' ')).split(/\s+/).forEach(function (w, wi) {
        var rank = wi < nw ? 1 : 0;
        w = w.replace(/[^A-Za-z-]/g, '');
        if (w.length < 3 || /^(the|mr|mrs|ms|miss|dr|sir|old|young|aunt|uncle|man|woman|girl|boy|lady|gentleman|person|child|kid|her|him)$/i.test(w)) return;
        var re = new RegExp('\\b' + w + '(?=[’\']s\\b)', 'gi'), mm;
        while ((mm = re.exec(lead))) if (mm.index * 2 + rank > bi && HANDW.test(lead.slice(mm.index + w.length))) { bi = mm.index * 2 + rank; best = id; }
      });
    });
    return best;
  }

  // ---------------------------------------------------------------- messages
  // kinds: narr, npc, sys, act (partner action), move, chat, ping, clue, chapter, hint, tell, cmd, puzzle, fx, turn, note, end
  // A narr that answers looking at an item or a feature carries `of` (its id) on the first one, and
  // `doc` on any that quote what is written on it (see docOf).
  // Narration also says what it is, for whoever reads the story aloud: `vo` is
  // 'look' (what a place is like: arriving, or looking around; with `why` and
  // `room`) or 'scene' (the story moving: an event, a chapter's opening, what
  // happens around someone speaking, what solving a puzzle sets off, how it
  // all ends) or 'exam' (what a person, a thing or a part of the place is like,
  // looked at closely). What merely answers a command has none.
  // Marks in a story's words, taken out of what is shown and said:
  //  {fx:name}  a sound, where it happens ("Sprocket barks{fx:bark}, and Tolley fumbles for his
  //             whistle{fx:police}"): m.cues [{ sfx, at }], so it is heard as the narrator, or the
  //             words on the page, get there;
  //  {@who}     before a quote in the narration: what that person says, said in their own voice
  //             ("{@mabel}“For services to cake,” she says"): m.voices [{ who, at, end }], from the
  //             opening quote mark to its close (or, with none, to the end of the paragraph).
  // at and end are places in m.text; places already in the words (m.cut) move up to match.
  var SAY_MARK = /\{(?:fx:([a-z0-9_-]+)|@([a-z0-9_]+))\}/g;
  function sayMarks(m) {
    if (!/\{(?:fx:|@)/.test(m.text)) return m;
    var t = m.text, out = '', cues = [], voices = [], gone = [], last = 0, x;
    SAY_MARK.lastIndex = 0;
    while ((x = SAY_MARK.exec(t))) {
      out += t.slice(last, x.index);
      if (x[1]) cues.push({ sfx: x[1], at: out.length });
      else voices.push({ who: x[2], at: out.length });
      gone.push([x.index, x[0].length]);
      last = x.index + x[0].length;
    }
    if (!gone.length) return m;
    m.text = out + t.slice(last);
    voices.forEach(function (v) {
      var q = m.text.charAt(v.at) === '“' ? m.text.indexOf('”', v.at + 1) : -1, nl = m.text.indexOf('\n', v.at);
      v.end = q >= 0 ? q + 1 : nl >= 0 ? nl : m.text.length;
    });
    if (cues.length) m.cues = cues;
    if (voices.length) m.voices = voices;
    if (m.cut) m.cut = m.cut.map(function (c) { var d = 0; gone.forEach(function (g) { if (g[0] < c) d += Math.min(g[1], c - g[0]); }); return c - d; });
    return m;
  }
  function pushMsg(ctx, to, k, text, extra) {
    var m = { to: to, k: k, text: text == null ? '' : String(text), by: ctx.me };
    if (k === 'narr' && ctx.vo) for (var v in ctx.vo) m[v] = ctx.vo[v];
    if (k === 'narr' && ctx.cut) { m.cut = ctx.cut; ctx.cut = null; }
    sayMarks(m);
    if (k === 'narr' && ctx.doc) {
      var dc = docOf(ctx.story, ctx.doc.e, m.text); if (dc) { dc.id = ctx.doc.id; m.doc = dc; }
      // the first words about a thing looked at say which thing (the game shows its picture, if it has one)
      if (to === ctx.me && !ctx.doc.of) { ctx.doc.of = m; m.of = ctx.doc.id; }
    }
    // the picture of the moment, when the world has one in mind (the inside of a tin, the back of a
    // photograph, the last of the tea): the keys it could be, best first; the game shows the first it has
    if (k === 'narr' && ctx.pic && to === ctx.me) { m.pic = ctx.pic; ctx.pic = null; }
    if (extra) for (var x in extra) m[x] = extra[x];
    ctx.out.push(m);
    return m;
  }
  function msgTo(ctx, who, k, text, extra) {
    if (who === 'both') { here4(ctx.S).forEach(function (pl) { pushMsg(ctx, pl, k, text, extra); }); return; }
    if (ctx.S.p[who] && !ctx.S.p[who].joined) return;
    pushMsg(ctx, who, k, text, extra);
  }
  function fmt(ctx, s, forWho) {
    var S = ctx.S, me = S.p[ctx.me], them = S.p[ctx.them];
    return String(s).replace(/\{(me|them|A|B|C|D|Me|Them|[kK]ept:[a-z0-9_]+)\}/g, function (_, k) {
      if (k.charAt(4) === ':') { var w = (S.kept && S.kept[k.slice(5)]) || '…'; return k.charAt(0) === 'K' ? w.charAt(0).toUpperCase() + w.slice(1) : w; }
      if (k === 'me' || k === 'Me') return me.name;
      if (k === 'them' || k === 'Them') return S.lanes ? themAll(S, ctx.me, forWho) : them.name;
      return S.p[k] ? S.p[k].name : _;
    });
  }
  // Words of a player's own that the story holds on to (story.keeps: { key: { verbs: ['whisper'], if, no,
  // letters: true (one word, letters only), min, max, short, and a rule or rules for what comes of it } }):
  // {kept:key} in any text, kept:key in a condition, and in a puzzle's spec that says kept: true.
  // Two that share a verb: the first that may be said now, or else the first that says why not.
  function keepFor(S, st, ctx, low) {
    var ks = st.keeps, spare = null;
    for (var k in ks) {
      if (!arr(ks[k].verbs).some(function (v) { return low === v || low.indexOf(v + ' ') === 0; })) continue;
      if (!ks[k].if || condS(S, st, ctx, ks[k].if)) return k;
      if (ks[k].no && !spare) spare = k;
    }
    return spare;
  }
  function keptClean(k, text) {
    var low = text.toLowerCase(), v = arr(k.verbs).filter(function (w) { return low === w || low.indexOf(w + ' ') === 0; })[0] || '';
    var t = text.slice(v.length).replace(/^[\s:,]+|\s+$/g, '').replace(/^["“”'‘]+|["“”]+$/g, '').replace(/[{}\[\]*|<>@_~`\\\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!k.letters) return t.slice(0, k.max || 160).trim();
    if (t.normalize) t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    t = t.toLowerCase().replace(/[.!?'’-]+/g, '');
    return /^[a-z]+$/.test(t) && t.length <= (k.max || 14) ? t : '';
  }
  function keepText(ctx, ev) {
    var S = ctx.S, k = has(ctx.story.keeps || {}, ev.x) ? ctx.story.keeps[ev.x] : null;
    if (!k || (k.if && !cond(ctx, k.if))) { if (!k || !k.no || !runRules(ctx, k.no)) sys(ctx, 'Not now.'); ctx.ok = false; return; }
    var t = keptClean(k, String(ev.text || ''));
    if (t.length < (k.min || 1)) { if (!k.short || !runRules(ctx, k.short)) sys(ctx, 'Say what?'); ctx.ok = false; return; }
    S.kept = S.kept || {}; S.kept[ev.x] = t;
    marked(ctx, SCENE, function () { runRules(ctx, k.rules || { do: k.do, say: k.say, see: k.see, them: k.them, all: k.all }); });
  }
  // a puzzle's spec with what was kept written into it
  function keptIn(S, x) {
    if (typeof x === 'string') return x.replace(/\{kept:([a-z0-9_]+)\}/g, function (_, k) { return (S.kept && S.kept[k]) || ''; });
    if (Array.isArray(x)) return x.map(function (y) { return keptIn(S, y); });
    if (!x || typeof x !== 'object') return x;
    var o = {}; for (var k in x) o[k] = keptIn(S, x[k]);
    return o;
  }
  // "{them}" among several: to one of them, their own name; to whoever acts, all who are there ("Ann and Ben")
  function themAll(S, pl, forWho) {
    if (forWho && forWho !== pl && S.p[forWho]) return S.p[forWho].name;
    var who = present(S, pl); if (!who.length) who = others(S, pl);
    return who.length ? listText(who.map(function (x) { return S.p[x].name; })) : 'the others';
  }
  function pick(text, pl) {
    if (text && typeof text === 'object' && !Array.isArray(text)) return text[pl] != null ? text[pl] : text.any;
    return Array.isArray(text) ? text.join('\n\n') : text;
  }
  // Text may contain "@npc: words" lines (dialogue); everything else is narration.
  function emit(ctx, to, text, kind) {
    text = pick(text, to);
    if (text == null || text === '') return;
    text = fmt(ctx, text, to);
    if (String(text).indexOf('[[') >= 0) text = here(ctx.S, ctx.story, (ctx.S.p[to] || ctx.S.p[ctx.me]).room, String(text));
    var buf = [], lines = String(text).split('\n');
    var spoken = lines.some(function (line) { var m = line.match(/^@([a-z0-9_]+):/); return !!m && !!ctx.story.npcs[m[1]]; });
    var narr = function () {
      var t = buf.join('\n').trim(); buf = [];
      if (!t) return;
      if (spoken) marked(ctx, SCENE, function () { msgTo(ctx, to, kind || 'narr', t); });
      else msgTo(ctx, to, kind || 'narr', t);
    };
    lines.forEach(function (line) {
      var m = line.match(/^@([a-z0-9_]+):\s*(.*)$/);
      if (m && ctx.story.npcs[m[1]]) { narr(); msgTo(ctx, to, 'npc', m[2], { npc: m[1] }); }
      else buf.push(line);
    });
    narr();
  }
  function say(ctx, text) { emit(ctx, ctx.me, text); }
  var SCENE = { vo: 'scene' }, EXAM = { vo: 'exam' };
  // Run `fn` with its narration marked (an outer mark wins: a look stays a look).
  function marked(ctx, vo, fn) {
    if (ctx.vo) return fn();
    ctx.vo = vo;
    try { return fn(); } finally { ctx.vo = null; }
  }
  // extra.duo: only of use to two people (one person who is both of them never sees it)
  function sys(ctx, text, extra) { msgTo(ctx, ctx.me, 'sys', fmt(ctx, text), extra); }
  function seePartner(ctx, text) {
    present(ctx.S, ctx.me).forEach(function (pl) {
      var t = pick(text, pl);
      if (t) msgTo(ctx, pl, 'act', fmt(ctx, t, pl));
    });
  }

  // ---------------------------------------------------------------- conditions
  function npcRoom(S, st, id) {
    if (has(S.npcAt, id)) return S.npcAt[id];
    var npc = st.npcs[id]; if (!npc) return null;
    var locs = arr(npc.loc);
    for (var i = 0; i < locs.length; i++) {
      var l = locs[i];
      if (typeof l === 'string') return l;
      if (!l.if || condS(S, st, null, l.if)) return l.room || null;
    }
    return null;
  }
  function condS(S, st, ctx, c) {
    if (!c) return true;
    if (typeof c === 'function') return !!c(S, ctx);
    var toks = String(c).trim().split(/\s+/);
    for (var i = 0; i < toks.length; i++) {
      var alts = toks[i].split('|'), any = false;
      for (var j = 0; j < alts.length; j++) if (tok(S, st, ctx, alts[j])) { any = true; break; }
      if (!any) return false;
    }
    return true;
  }
  function cond(ctx, c) { return condS(ctx.S, ctx.story, ctx, c); }
  function cmpNum(a, op, b) { return op === '>=' ? a >= b : op === '<=' ? a <= b : op === '>' ? a > b : op === '<' ? a < b : op === '!=' ? a !== b : a === b; }
  // Condition tokens:
  //   flag / !flag              global flag
  //   me.f  them.f  any.f  both.f   per-player flags (A.f / B.f by lane)
  //   has:item  thas:item  held:item  at:item:room  gone:item
  //   in:room  tin:room  together  apart  seen:room  joined
  //   talking:npc  ttalking:npc  watching:npc  here:npc  npc:id:room
  //   ch>=N (any of = != < <= > >=)  count:name>=N
  //   solved:p  clue:id  isA  isB  with:item (the item a two-object verb uses)
  //   hold:group:part (actor holds) thold:group:part  ended
  //   time:night|dusk|dawn|day (by the chapter's clock)  lamp:lit (a lit light in hand)
  //   clock>=21:00 (any of = != < <= > >=, by the chapter's clock)  theory:p (you know enough to work p out)
  //   worn:thing (a world thing the actor has on)
  //   said:word (the command as typed has the word in it: "x crossword" of the Gazette)
  //   kept:key (a player has given the story those words: story.keeps)
  // and, in a story for three or four, tokMany's.
  function tok(S, st, ctx, t) {
    if (!t) return true;
    if (t.charAt(0) === '!') return !tok(S, st, ctx, t.slice(1));
    var me = ctx ? ctx.me : 'A', them = OTHER[me];
    var m;
    if (S.lanes) { m = tokMany(S, st, ctx, t, me); if (m != null) return m; }
    if ((m = t.match(/^ch(>=|<=|!=|=|<|>)(\d+)$/))) return cmpNum(S.ch, m[1], +m[2]);
    if ((m = t.match(/^count:([\w-]+)(>=|<=|!=|=|<|>)(\d+)$/))) return cmpNum(S.counts[m[1]] || 0, m[2], +m[3]);
    // att:npc>=1 — what a person thinks of the actor: -2 hostile … 0 neutral … 2 fond
    if ((m = t.match(/^att:([\w-]+)(>=|<=|!=|=|<|>)(-?\d+)$/))) { var wp = st.world && st.world.person(m[1]); return cmpNum(wp && S.w ? wp.level(S, me) : 0, m[2], +m[3]); }
    // clock>=21:00 (any of = != < <= > >=) — the chapter's clock; an hour before the chapter's start is the next day's
    if ((m = t.match(/^clock(>=|<=|!=|=|<|>)(\d{1,2}:\d{2})$/))) { var nowM = minsOf(S, st), atM = minsAt(S, st, m[2]); return nowM != null && atM != null && cmpNum(nowM, m[1], atM); }
    // the time of day by the chapter's clock (keepers-world.js daypart), and a lit light in hand
    if ((m = t.match(/^time:(night|dusk|dawn|day)$/))) return !!(st.world && st.world.daypart && st.world.daypart(S) === m[1]);
    if (t === 'lamp:lit') return !!(st.world && st.world.lampLit && st.world.lampLit(S, me));
    var ci = t.indexOf(':'), dot = t.indexOf('.');
    if (dot > 0 && (ci < 0 || dot < ci)) {
      var who = t.slice(0, dot), f = t.slice(dot + 1);
      if (who === 'me') return !!S.pf[me][f];
      if (who === 'them') return !!S.pf[them][f];
      if (who === 'any') return !!(S.pf.A[f] || S.pf.B[f]);
      if (who === 'both') return !!(S.pf.A[f] && S.pf.B[f]);
      if (who === 'A' || who === 'B') return !!S.pf[who][f];
    }
    if (ci < 0) {
      if (t === 'together') return S.p.A.room === S.p.B.room && S.p.B.joined;
      if (t === 'apart') return S.p.A.room !== S.p.B.room || !S.p.B.joined;
      if (t === 'isA') return me === 'A';
      if (t === 'isB') return me === 'B';
      if (t === 'joined') return !!S.p.B.joined;
      if (t === 'ended') return !!S.ended;
      if (t === 'turns') return S.mode === 'turns';
      return !!S.flags[t];
    }
    var k = t.slice(0, ci), v = t.slice(ci + 1), P = S.p[me], Q = S.p[them];
    switch (k) {
      case 'has': return S.items[v] === me;
      case 'thas': return S.items[v] === them;
      case 'held': return S.items[v] === 'A' || S.items[v] === 'B';
      case 'gone': return S.items[v] == null;
      case 'at': { var p = v.split(':'); return S.items[p[0]] === 'room:' + p[1]; }
      case 'in': return P.room === v;
      case 'tin': return Q.room === v && Q.joined;
      case 'seen': return !!(S.p.A.seen[v] || S.p.B.seen[v]);
      case 'meseen': return !!P.seen[v];
      case 'talking': return P.talking === v;
      case 'ttalking': return Q.talking === v && Q.joined;
      case 'watching': return P.watching === v;
      case 'here': return npcRoom(S, st, v) === P.room;
      case 'npc': { var q = v.split(':'); return npcRoom(S, st, q[0]) === (q[1] === 'none' ? null : q[1]); }
      case 'solved': return !!S.solved[v];
      case 'clue': return !!S.clues[v];
      case 'with': return !!ctx && ctx.with === v;
      case 'hold': return !!P.hold && P.hold.g + ':' + P.hold.p === v;
      case 'thold': return !!Q.hold && Q.hold.g + ':' + Q.hold.p === v;
      case 'accused': return !!S.accuse[v];
      case 'chose': return !!S.flags['chose:' + v];
      case 'fired': return !!S.fired[v];
      case 'theory': return !!(S.theory && S.theory[v]);
      case 'flag': return !!S.flags[v];
      case 'kept': return !!(S.kept && S.kept[v]);
      // a world thing the actor has on (keepers-world.js: worn)
      case 'worn': return !!(S.w && S.w.worn && S.w.worn[v] === me);
      case 'said': return !!ctx && !!ctx.ev && new RegExp('\\b' + v.replace(/_/g, ' ') + '\\b', 'i').test(String(ctx.ev.text || ''));
    }
    return !!S.flags[t];
  }

  // The tokens that ask about the others, in a story for three or four (null: not one of them).
  //   them.f  thas:item  tin:room  ttalking:npc  thold:g:p   true of any one of the others
  //   any.f   seen:room  held:item                          true of anybody at all
  //   all.f (or both.f)                                     true of everyone who is in the game
  //   count.f>=N (any of = != < <= > >=)                    how many of them it is true of
  //   A.f … D.f  isA … isD                                  by lane
  //   C.in:room  C.has:item  C.talking:npc  C.hold:g:p  C.near:A …   any token, asked of that player
  //   joined (two or more are in)  joined:C  joined:all     who has taken a seat
  //   together (everyone in one room)  apart  near:C        who is where
  function tokMany(S, st, ctx, t, me) {
    var L = S.lanes, ci = t.indexOf(':'), m;
    if ((m = t.match(/^count\.([^<>=!]+)(>=|<=|!=|=|<|>)(\d+)$/))) return cmpNum(here4(S).filter(function (x) { return S.pf[x][m[1]]; }).length, m[2], +m[3]);
    var dot = t.indexOf('.');
    if (dot > 0 && (ci < 0 || dot < ci)) {
      var who = t.slice(0, dot), f = t.slice(dot + 1), set = function (x) { return !!S.pf[x][f]; };
      if (who === 'them') return others(S, me).some(set);
      if (who === 'any') return L.some(set);
      if (who === 'both' || who === 'all') { var j = here4(S); return j.length > 0 && j.every(set); }
      if (!S.p[who]) return null;
      if (!/^(in|has|meseen|talking|watching|here|hold|worn|near):/.test(f)) return set(who);
      return S.p[who].joined && tok(S, st, Object.assign({}, ctx, { S: S, story: st, me: who }), f);
    }
    if (ci < 0) {
      if (t === 'joined') return here4(S).length > 1;
      if (t === 'together' || t === 'apart') { var h = here4(S); return (h.length > 1 && h.every(function (x) { return S.p[x].room === S.p[h[0]].room; })) === (t === 'together'); }
      return /^is[A-D]$/.test(t) ? t.charAt(2) === me : null;
    }
    var v = t.slice(ci + 1);
    switch (t.slice(0, ci)) {
      case 'thas': return keeperOf(S, me, v) != null;
      case 'held': return L.indexOf(S.items[v]) >= 0;
      case 'tin': return near(S, me, v).length > 0;
      case 'seen': return L.some(function (x) { return !!S.p[x].seen[v]; });
      case 'ttalking': return others(S, me).some(function (x) { return S.p[x].talking === v; });
      case 'thold': return others(S, me).some(function (x) { var q = S.p[x].hold; return !!q && q.g + ':' + q.p === v; });
      case 'joined': return v === 'all' ? here4(S).length === L.length : !!S.p[v] && S.p[v].joined;
      case 'near': return !!S.p[v] && present(S, me).indexOf(v) >= 0;
    }
    return null;
  }

  // ---------------------------------------------------------------- actions
  function act(ctx, actions) {
    if (!actions) return;
    if (typeof actions === 'function') { actions(ctx); return; }
    var S = ctx.S, st = ctx.story, me = ctx.me, them = ctx.them, theirs = S.lanes ? others(S, me) : [them];
    String(actions).trim().split(/\s+/).forEach(function (a) {
      if (!a) return;
      var ci = a.indexOf(':'), k = ci < 0 ? a : a.slice(0, ci), v = ci < 0 ? '' : a.slice(ci + 1);
      var parts = v.split(':');
      switch (k) {
        case 'set': S.flags[v] = 1; break;
        case 'clr': delete S.flags[v]; break;
        case 'pset': S.pf[me][v] = 1; break;
        case 'pclr': delete S.pf[me][v]; break;
        case 'tset': theirs.forEach(function (x) { S.pf[x][v] = 1; }); break;
        case 'bset': lanes(S).forEach(function (x) { S.pf[x][v] = 1; }); break;
        case 'bclr': lanes(S).forEach(function (x) { delete S.pf[x][v]; }); break;
        // one player, by lane: lset:C:flag, lclr:C:flag, move:C:room
        case 'lset': if (S.pf[parts[0]]) S.pf[parts[0]][parts.slice(1).join(':')] = 1; break;
        case 'lclr': if (S.pf[parts[0]]) delete S.pf[parts[0]][parts.slice(1).join(':')]; break;
        case 'move': if (S.p[parts[0]] && S.p[parts[0]].joined) moveTo(ctx, parts[0], parts[1], null, true); break;
        case 'give': S.items[v] = me;
          // (what you were told of a thing was how it was before you had this from it: its picture stands with the words)
          if (ctx.doc && ctx.doc.of) (ctx.doc.of.got = ctx.doc.of.got || []).push(v);
          break;
        case 'tgive': S.items[v] = them; break;
        case 'take': S.items[v] = null; break;
        case 'hand': if (S.p[parts[0]] && S.p[parts[0]].joined) S.items[parts[1]] = parts[0]; else S.items[parts[1]] = me; break;
        case 'notefor': if (S.p[parts[0]] && S.p[parts[0]].joined) addNote(ctx, parts[0], parts[1]); break;
        case 'tally': { var tf = parts.slice(1).join(':'); if (!S.flags[tf]) { S.flags[tf] = 1; S.counts[parts[0]] = (S.counts[parts[0]] || 0) + 1; } break; }
        case 'place': S.items[parts[0]] = parts[1] ? 'room:' + parts[1] : 'room:' + S.p[me].room; break;
        case 'remove': S.items[v] = null; break;
        case 'go': moveTo(ctx, me, v, null, true); break;
        case 'tgo': moveTo(ctx, them, v, null, true); break;
        case 'bothgo': moveTo(ctx, me, v, null, true); others(S, me).forEach(function (x) { moveTo(ctx, x, v, null, true); }); break;
        case 'npc': S.npcAt[parts[0]] = parts[1] === 'none' ? null : parts[1]; break;
        case 'npcfree': delete S.npcAt[v]; break;
        case 'ch': setChapter(ctx, +v); break;
        case 'clue': addClue(ctx, v); break;
        case 'puzzle': msgTo(ctx, me, 'puzzle', (st.puzzles[v] && st.puzzles[v].title) || v, { pid: v }); break;
        case 'tpuzzle': theirs.forEach(function (x) { msgTo(ctx, x, 'puzzle', (st.puzzles[v] && st.puzzles[v].title) || v, { pid: v }); }); break;
        case 'count': { var c = parts[0]; S.counts[c] = (S.counts[c] || 0) + (parts[1] ? +parts[1] : 1); break; }
        // counts:name:N sets a count outright (count:name:N adds to it)
        case 'counts': S.counts[parts[0]] = +parts[1] || 0; break;
        // a world thing put on (wear:id) or taken off (unwear:id) by the actor, from the story's side
        case 'wear': S.items[v] = me; S.w = S.w || {}; S.w.worn = S.w.worn || {}; S.w.worn[v] = me; break;
        case 'unwear': if (S.w && S.w.worn && S.w.worn[v] === me) delete S.w.worn[v]; break;
        // the actor's body, where a story makes it unusual: body:hands:1 (a hand that won't
        // close), body:kg:40 (more than a person could carry); keepers-world.js load() reads it
        case 'body': { S.w = S.w || {}; S.w.body = S.w.body || {}; var bd = S.w.body[me] = S.w.body[me] || {}; bd[parts[0]] = +parts[1] || 0; break; }
        case 'sfx': msgTo(ctx, me, 'fx', '', { sfx: v }); seeFx(ctx, v); break;
        case 'bsfx': msgTo(ctx, 'both', 'fx', '', { sfx: v }); break;
        case 'note': addNote(ctx, me, v); break;
        case 'tnote': theirs.forEach(function (x) { addNote(ctx, x, v); }); break;
        case 'bnote': here4(S).forEach(function (x) { addNote(ctx, x, v); }); break;
        case 'hold': setHold(ctx, parts[0], parts[1]); break;
        case 'unhold': S.p[me].hold = null; break;
        case 'solve': solvePuzzle(ctx, v, true); break;
        // theory:pid — you know enough to work something out: it is offered (and kept in the notes), not sprung on you
        case 'theory': {
          S.theory = S.theory || {};
          if (S.theory[v] || S.solved[v]) break;
          S.theory[v] = S.t || 1;
          msgTo(ctx, 'both', 'puzzle', (st.puzzles[v] && st.puzzles[v].title) || v, { pid: v, theory: 1 });
          break;
        }
        // the chapter's clock: until:21:00 moves it on (never back), rewind sets it to the chapter's start
        case 'until': setClock(S, st, v); break;
        case 'rewind': S.chTick = S.tick || 0; ctx.chTicked = true; break;
        case 'end': S.ended = true; S.endT = S.t; msgTo(ctx, 'both', 'end', ''); break;
        case 'stoptalk': S.p[me].talking = null; break;
        case 'halt': ctx.halt = true; break;
        case 'fire': S.fired[v] = 1; break;
        case 'run': { var r = st.scripts && st.scripts[v]; if (r) runRules(ctx, r); break; }
        // att:npc:+10 — move a person's opinion of the actor; reveal:npc:topic — a hidden topic becomes a badge
        case 'att': { var ap = ctx.W && ctx.W.person(parts[0]); if (ap) { var at = ap.shift(ctx.W.moment(ctx), +parts[1] || 0); if (at) ctx.plain(at.replace(/\u0001/g, '').trim()); } break; }
        case 'reveal': if (S.w) S.w.rev[parts[0] + ':' + parts[1]] = 1; break;
        default: if (ctx.g.opts.debug) throw new Error('unknown action ' + a);
      }
    });
  }
  function seeFx(ctx, v) {
    present(ctx.S, ctx.me).forEach(function (pl) { msgTo(ctx, pl, 'fx', '', { sfx: v }); });
  }
  function addNote(ctx, pl, id) {
    var S = ctx.S, n = ctx.story.notes && ctx.story.notes[id];
    S.notes[pl] = S.notes[pl] || {};
    if (S.notes[pl][id]) return;
    S.notes[pl][id] = S.t || 1;
    if (n) msgTo(ctx, pl, 'note', n.title, { note: id });
  }
  function addClue(ctx, id) {
    var S = ctx.S, c = ctx.story.clues[id];
    if (!c || S.clues[id]) return;
    var i = S.clueN++;
    S.clues[id] = { by: ctx.me, t: S.t, i: i };
    if (!S.board.pos[id]) {
      // The first free spot in reading order, never on another card (see
      // boardFree): people across the top, in a band sized for every person
      // in the story, everything else below them.
      var bx = boxOf(c.kind, 'M');
      S.board.pos[id] = boardFree(S, ctx.story, bx[0], bx[1], { top: c.kind === 'person' ? BMARGIN : belowPeople(ctx.story), right: BOARD_W });
    }
    S.p[ctx.me].st.clues++;
    msgTo(ctx, 'both', 'clue', c.title, { clue: id });
  }
  function setChapter(ctx, n) {
    var S = ctx.S, chs = ctx.story.chapters || [];
    if (S.ch === n) return;
    S.ch = n;
    S.chTick = S.tick || 0;
    ctx.chTicked = true;
    var c = chs[n];
    if (c) {
      here4(S).forEach(function (pl) { pushMsg(ctx, pl, 'chapter', pick(c.title, pl), { sub: pick(c.sub, pl) || '', ch: n }); });
      if (c.intro) marked(ctx, SCENE, function () { here4(S).forEach(function (pl) { emit(ctx, pl, c.intro); }); });
    }
  }
  function setHold(ctx, g, part) {
    var S = ctx.S, st = ctx.story, me = ctx.me, them = ctx.them;
    var grp = st.holds && st.holds[g];
    if (!grp) return;
    S.p[me].hold = { g: g, p: part };
    if (S.lanes) { holdMany(ctx, g, part, grp); return; }
    var Q = S.p[them];
    var other = Q.joined && Q.hold && Q.hold.g === g && Q.hold.p !== part;
    if (other && grp.if && !cond(ctx, grp.if)) {
      S.p[me].hold = null;
      if (grp.no) runRules(ctx, grp.no); else if (grp.wait) say(ctx, grp.wait);
    } else if (other) {
      // The rule runs as the player holding the 'actor' part (who gets the item, etc.).
      var actor = grp.actor ? (part === grp.actor ? me : them) : me;
      S.p[me].hold = null; Q.hold = null;
      S.fired['hold:' + g] = 1;
      var c0 = ctx.me; be(ctx, actor);
      runRule(ctx, { all: grp.all, say: grp.say, them: grp.them, do: grp.do });
      be(ctx, c0);
    } else if (grp.wait) say(ctx, grp.wait);
  }
  // Three or four: every part of it has to be held at once, each by somebody else.
  function holdMany(ctx, g, part, grp) {
    var S = ctx.S, me = ctx.me, who = {}, parts = grp.parts || [];
    here4(S).forEach(function (x) { var h = S.p[x].hold; if (h && h.g === g) who[h.p] = x; });
    who[part] = me;
    if (!parts.every(function (p) { return who[p]; })) { if (grp.wait) say(ctx, grp.wait); return; }
    if (grp.if && !cond(ctx, grp.if)) {
      S.p[me].hold = null;
      if (grp.no) runRules(ctx, grp.no); else if (grp.wait) say(ctx, grp.wait);
      return;
    }
    here4(S).forEach(function (x) { var h = S.p[x].hold; if (h && h.g === g) S.p[x].hold = null; });
    S.fired['hold:' + g] = 1;
    be(ctx, who[grp.actor] || me);
    runRule(ctx, { all: grp.all, say: grp.say, them: grp.them, do: grp.do });
    be(ctx, me);
  }

  // ---------------------------------------------------------------- rules
  function runRules(ctx, rules) {
    if (rules == null) return false;
    if (typeof rules === 'string' || typeof rules === 'function') { if (typeof rules === 'function') rules(ctx); else say(ctx, rules); return true; }
    var list = Array.isArray(rules) ? rules : [rules];
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (r == null) continue;
      if (typeof r === 'string') { say(ctx, r); return true; }
      if (r.once && ctx.S.fired[r.once]) continue;
      if (r.if && !cond(ctx, r.if)) continue;
      runRule(ctx, r);
      return true;
    }
    return false;
  }
  function runRule(ctx, r) {
    var S = ctx.S;
    if (r.once) S.fired[r.once] = 1;
    if (r.shot) ctx.pic = [].concat(r.shot);   // the painted picture of this moment ('things/<id>_<look>'), under its words
    if (r.say != null) say(ctx, r.say);
    if (r.see != null) seePartner(ctx, r.see);
    if (r.them != null && S.p[ctx.them].joined) marked(ctx, SCENE, function () { others(S, ctx.me).forEach(function (pl) { emit(ctx, pl, r.them); }); });
    if (r.all != null) marked(ctx, SCENE, function () { here4(S).forEach(function (pl) { emit(ctx, pl, r.all); }); });
    if (r.lie) caughtLie(ctx, r);
    if (r.do) act(ctx, r.do);
    if (r.then) runRules(ctx, r.then);
  }
  // A partner who is watching the person speaking sees the tell.
  function caughtLie(ctx, r) {
    var S = ctx.S, P = S.p[ctx.me];
    var npc = P.talking;
    var watcher = present(S, ctx.me).filter(function (x) { return S.p[x].watching === npc; })[0] || null;
    if (watcher) { /* they saw it */ }
    else if (P.watching === npc && ctx.story.selfWatch) watcher = ctx.me;
    if (!watcher) return;
    S.pf[watcher]['saw:' + r.lie] = 1;
    S.flags['caught:' + r.lie] = 1;
    S.p[watcher].st.tells++;
    msgTo(ctx, watcher, 'tell', fmt(ctx, r.tell || 'Something in their face doesn’t match their words.'), { npc: npc });
    if (ctx.story.clues['lie_' + r.lie]) { var c0 = ctx.me; be(ctx, watcher); addClue(ctx, 'lie_' + r.lie); be(ctx, c0); }
  }
  function runTriggers(ctx) {
    var S = ctx.S, list = ctx.story.triggers || [];
    for (var pass = 0; pass < 8; pass++) {
      var any = false;
      for (var i = 0; i < list.length; i++) {
        var tr = list[i], key = 'trig:' + tr.id;
        if (S.fired[key] && !tr.repeat) continue;
        if (tr.who && tr.who !== ctx.me) continue;
        if (!cond(ctx, tr.if)) continue;
        S.fired[key] = 1; any = true;
        marked(ctx, SCENE, function () { runRule(ctx, tr); });
      }
      if (!any) break;
    }
  }

  // ---------------------------------------------------------------- movement
  function exitOf(ctx, pl, dir) {
    var r = ctx.story.rooms[ctx.S.p[pl].room];
    return r && r.exits ? r.exits[dir] : null;
  }
  function moveTo(ctx, pl, room, dir, quiet, pass, out) {      // out: the way they left, when that isn’t the way they came in
    var S = ctx.S, st = ctx.story, P = S.p[pl], from = P.room;
    if (!st.rooms[room] || from === room) return;
    var c0 = ctx.me; be(ctx, pl);
    if (!quiet) near(S, pl, from).forEach(function (x) { msgTo(ctx, x, 'act', P.name + ' heads ' + (out || dir ? dirWord(out || dir) : 'off') + '.', S.lanes ? { go: 1, by: pl } : null); });
    if (P.hold) P.hold = null;
    P.talking = null; P.watching = null;
    if (ctx.W) (P.saw || (P.saw = {}))[from] = itemsSeen(ctx, from);     // the room as you leave it, for its floorplan
    P.room = room; P.st.steps++;
    var first = !P.seen[room];
    P.seen[room] = 1;
    var rm = st.rooms[room];
    if (rm.surface || !quiet) msgTo(ctx, pl, 'fx', '', { sfx: 'step', surface: rm.surface || 'stone' });
    near(S, pl, room).forEach(function (x) { msgTo(ctx, x, 'act', P.name + ' arrives' + (dir ? ' from ' + fromWord(dir) : '') + '.', S.lanes ? { go: 1, by: pl } : null); });
    be(ctx, pl);
    // Quick travel: rooms on the way are only named.
    if (pass && !first) msgTo(ctx, pl, 'room', rm.name, { room: room, why: 'pass' });
    else describe(ctx, pl, first ? 'first' : 'enter');
    marked(ctx, SCENE, function () {
      if (rm.enter) runRules(ctx, rm.enter);
      if (first && rm.first) runRules(ctx, rm.first);
    });
    be(ctx, c0);
  }
  function dirWord(d) { return d === 'u' ? 'up' : d === 'd' ? 'down' : d === 'in' ? 'inside' : d === 'out' ? 'out' : DIRN[d] || d; }
  function fromWord(d) { var o = { n: 'the south', s: 'the north', e: 'the west', w: 'the east', ne: 'the southwest', nw: 'the southeast', se: 'the northwest', sw: 'the northeast', u: 'below', d: 'above', in: 'outside', out: 'inside' }; return o[d] || 'nearby'; }

  function tryGo(ctx, dir, pass) {
    var S = ctx.S, st = ctx.story, P = S.p[ctx.me];
    var x = exitOf(ctx, ctx.me, dir);
    if (!x) {
      var r = st.rooms[P.room];
      if (r.noexit && runRules(ctx, r.noexit)) return false;
      sys(ctx, 'You can’t go ' + dirWord(dir) + ' from here.');
      ctx.ok = false;
      return false;
    }
    if (typeof x === 'string') x = { to: x };
    if (x.if && !cond(ctx, x.if)) {
      if (x.fail) runRules(ctx, x.fail); else sys(ctx, 'The way ' + dirWord(dir) + ' is closed.');
      ctx.ok = false;
      return false;
    }
    if (x.say) runRules(ctx, x.say);
    moveTo(ctx, ctx.me, x.to, dir, false, pass);
    return true;
  }
  // Room-to-room path through exits the actor may use now (any room, seen or not).
  function pathTo(S, st, pl, to, ctx) {
    var from = S.p[pl].room;
    if (from === to) return [];
    var prev = {}, q = [from], seenR = {}; seenR[from] = 1;
    var c = ctx || { S: S, story: st, me: pl, them: otherOf(S, pl) };
    while (q.length) {
      var r = q.shift(), rm = st.rooms[r];
      if (!rm || !rm.exits) continue;
      for (var i = 0; i < DIR_ORDER.length; i++) {
        var d = DIR_ORDER[i], x = rm.exits[d];
        if (!x) continue;
        if (typeof x === 'string') x = { to: x };
        if (x.if) {
          // Evaluate as if the actor stood in r (conditions rarely depend on position).
          var saved = S.p[pl].room; S.p[pl].room = r;
          var okx = cond(c, x.if);
          S.p[pl].room = saved;
          if (!okx) continue;
        }
        if (seenR[x.to]) continue;
        if (x.noTravel) continue;
        seenR[x.to] = 1; prev[x.to] = [r, d]; q.push(x.to);
        if (x.to === to) { var path = [], cur = to; while (cur !== from) { path.unshift(prev[cur][1]); cur = prev[cur][0]; } return path; }
      }
    }
    return null;
  }

  // ---------------------------------------------------------------- describing
  // A description names what is in a place only while it is there, for both players alike:
  // "[[key|words]]" is shown while the thing is where it was put (in the room you are in, or in
  // something there), "[[key|words|otherwise]]" says the other while it is gone, and
  // "[[!key|words]]" only once it is gone. The key is a story's item, the open world's name
  // for a thing in that room (its key in the world file), or a person, there while they are in
  // the room you are in ("[[dagny|Dagny raises an eyebrow.|The chair creaks.]]"). A list is "[[key=words; key=words; =words]]",
  // said as a list of what is still there ("a, b, and c"; "=words" is always there), or
  // "[[…|otherwise]]" once nothing in it is.
  var MARK = /\[\[(!?)([a-z0-9_]+)\|([^\]|]*)(?:\|([^\]|]*))?\]\]/g;
  var LIST = /\[\[((?:[a-z0-9_]*=[^;\]|]*;\s*)*[a-z0-9_]*=[^;\]|]*)(?:\|([^\]|]*))?\]\]/g;
  function listed(xs) { return xs.length < 2 ? (xs[0] || '') : xs.slice(0, -1).join(', ') + (xs.length > 2 ? ',' : '') + ' and ' + xs[xs.length - 1]; }
  function marks(text, has) {
    return text.replace(LIST, function (_, body, no) {
      var xs = body.split(';').map(function (p) { var i = p.indexOf('='); return { key: p.slice(0, i).trim(), w: p.slice(i + 1).trim() }; })
        .filter(function (x) { return x.w && (!x.key || has(x.key, false)); }).map(function (x) { return x.w; });
      return xs.length ? listed(xs) : (no || '');
    }).replace(MARK, function (_, not, key, yes, no) { return has(key, !!not) ? yes : (no || ''); })
      .replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+([.,;:!?])/g, '$1').replace(/^[ \t]+|[ \t]+$/gm, '');
  }
  function markId(st, room, key) {
    return st.items['w_' + room + '_' + key] ? 'w_' + room + '_' + key : st.items[key] ? key : null;
  }
  function stillHere(S, st, room, key) {
    var id = markId(st, room, key);
    if (!id) return true;                     // part of the place itself: always there
    var at = S.items[id];
    for (var n = 0; typeof at === 'string' && at.indexOf('in:') === 0 && n < 9; n++) {
      var cid = at.slice(3);
      at = st.items[cid] ? S.items[cid] : st.features[cid] ? 'room:' + (st.features[cid].room || room) : null;
    }
    return at === 'room:' + room;
  }
  // where a thing is in the end, through whatever holds it: 'room:<id>', a player, or nothing
  function whereIs(S, st, id, room) {
    var at = S.items[id];
    for (var n = 0; typeof at === 'string' && at.indexOf('in:') === 0 && n < 9; n++) {
      var cid = at.slice(3);
      at = st.items[cid] ? S.items[cid] : st.features[cid] ? 'room:' + (st.features[cid].room || room) : null;
    }
    return at;
  }
  // A text names a thing only while it is there. room: the place whose things its keys name.
  // near: the thing the text describes, when it can be carried off; then what counts is what is
  // still with it (the roll in the lunch tin, the pad its pencil is tied to), wherever it has gone.
  function here(S, st, room, text, near) {
    if (typeof text !== 'string' || text.indexOf('[[') < 0) return text;
    var with_ = near && st.items[near] ? whereIs(S, st, near, room) : null;
    // where whoever reads it is: the room, or wherever the thing it describes has been taken
    var at = typeof with_ === 'string' ? (with_.indexOf('room:') === 0 ? with_.slice(5) : S.p[with_] ? S.p[with_].room : room) : room;
    return marks(text, function (key, not) {
      var h, id = markId(st, room, key);
      if (!id && st.npcs[key]) h = npcRoom(S, st, key) === at;
      else if (with_ != null) h = !id || id === near || whereIs(S, st, id, room) === with_;
      else h = stillHere(S, st, room, key);
      return not ? !h : h;
    });
  }
  // the words as written, with everything in its place (what is recorded, and what lists show)
  function unmark(text) {
    if (typeof text !== 'string' || text.indexOf('[[') < 0) return text;
    return marks(text, function (key, not) { return !not; });
  }
  function visibleItems(S, st, room, ctx) {
    var out = [];
    for (var id in S.items) {
      if (S.items[id] !== 'room:' + room) continue;
      var it = st.items[id]; if (!it) continue;
      if (it.hidden && condS(S, st, ctx, it.hidden)) continue;
      out.push(id);
    }
    return out;
  }
  function roomFeatures(S, st, room, ctx) {
    var out = [];
    for (var id in st.features) {
      var f = st.features[id];
      if (arr(f.room).indexOf(room) < 0) continue;
      if (f.if && !condS(S, st, ctx, f.if)) continue;
      out.push(id);
    }
    return out;
  }
  function npcsIn(S, st, room) {
    var out = [];
    for (var id in st.npcs) if (npcRoom(S, st, id) === room) out.push(id);
    return out;
  }
  // what lies about in a room where you can see it: on the floor, or in or on something there that is open
  function itemsSeen(ctx, room) {
    var S = ctx.S, st = ctx.story, W = ctx.W, out = visibleItems(S, st, room, ctx), inRoom = {};
    out.forEach(function (id) { inRoom[id] = 1; });
    roomFeatures(S, st, room, ctx).forEach(function (id) { inRoom[id] = 1; });
    for (var id in S.items) {
      var at = S.items[id]; if (typeof at !== 'string' || at.indexOf('in:') !== 0) continue;
      var cid = at.slice(3), it = st.items[id], box = W && W.thing(cid);
      if (!it || !inRoom[cid] || (it.hidden && condS(S, st, ctx, it.hidden)) || (box && box.isOpen && !box.isOpen(S))) continue;
      out.push(id);
    }
    return out;
  }
  // A room's floorplan (keepers-plan.js draws it): the room you are in as it is, any other as you
  // left it. It is sketched, so it needs a pencil or a pen; without one: { need: 'write' }.
  // look: what is around you where you stand, as the plan has it, with no pencil needed.
  function planData(g, pl, room, look) {
    var S = g.state, st = g.story, P = S.p[pl], W = g.world;
    room = room || P.room;
    if (!W || !st.rooms[room] || !(P.seen[room] || P.room === room)) return null;
    if (!look && !W.kit(S, pl).some(function (k) { return k.cap === 'write' && k.have; })) return { room: room, need: 'write' };
    var ctx = { g: g, W: W, S: S, story: st, me: pl, them: otherOf(S, pl) }, now = room === P.room;
    var ids = now ? itemsSeen(ctx, room) : ((P.saw || {})[room] || []).filter(function (id) { return st.items[id]; });
    var people = now ? npcsIn(S, st, room).map(function (n) { return st.npcs[n].name; }) : [];
    if (now) people = near(S, pl, room).map(function (x) { return S.p[x].name; }).concat(people);
    var doors = exitsOf(S, st, room, ctx).map(function (x) { return { d: x.dir, name: x.name, known: !!P.seen[x.to] }; });
    return W.plan(S, room, ids, roomFeatures(S, st, room, ctx), { name: st.rooms[room].name, now: now, doors: doors, people: people });
  }
  // a room somebody has been in (of those that are this player's to know)
  function known(S, st, rid, pl) { return lanes(S).some(function (x) { return !!S.p[x].seen[rid]; }) && (!pl || ofMine(S, st, pl, rid)); }
  function exitsOf(S, st, room, ctx) {
    var rm = st.rooms[room], out = [];
    if (!rm || !rm.exits) return out;
    DIR_ORDER.forEach(function (d) {
      var x = rm.exits[d];
      if (!x) return;
      if (typeof x === 'string') x = { to: x };
      if (x.hidden && condS(S, st, ctx, x.hidden)) return;
      var open = !x.if || condS(S, st, ctx, x.if);
      out.push({ dir: d, to: x.to, name: x.label || (st.rooms[x.to] ? st.rooms[x.to].name : x.to), open: open, known: known(S, st, x.to, ctx && ctx.me) });
    });
    return out;
  }
  function isScenery(ctx, id) { var it = ctx.story.items[id]; return !!it && (ctx.W ? ctx.W.isScenery(ctx.S, id) : !!it.scenery); }
  function describe(ctx, pl, why) {
    var S = ctx.S, st = ctx.story, P = S.p[pl], rm = st.rooms[P.room];
    var c0 = ctx.me; be(ctx, pl);
    var lines = [];
    var d = rm.desc;
    var txt = null;
    if (Array.isArray(d)) { for (var i = 0; i < d.length; i++) { var r = d[i]; if (typeof r === 'string') { txt = r; break; } if (!r.if || cond(ctx, r.if)) { txt = pick(r.say != null ? r.say : r.text, pl); break; } } }
    else txt = pick(d, pl);
    msgTo(ctx, pl, 'room', rm.name, { room: P.room, why: why });
    var v0 = ctx.vo; ctx.vo = { vo: 'look', why: why, room: P.room };
    if (txt) emit(ctx, pl, txt);
    if (rm.extra) arr(rm.extra).forEach(function (r) { if (!r.if || cond(ctx, r.if)) emit(ctx, pl, pick(r.say != null ? r.say : r.text, pl)); });
    ctx.vo = v0;
    var ppl = npcsIn(S, st, P.room).map(function (id) { var n = st.npcs[id]; return n.name + (n.here ? ' ' + n.here : ''); });
    var Q = S.p[ctx.them];
    ppl = present(S, pl).map(function (x) { var role = S.lanes ? seatOf(st, x).role : 'your partner'; return S.p[x].name + (role && role !== S.p[x].name ? ' (' + role + ')' : ''); }).concat(ppl);
    if (ppl.length) lines.push('Here: ' + listText(ppl) + '.');
    var rawSaid = String(txt || '') + ' ' + arr(rm.extra).map(function (r) { return typeof r === 'string' ? r : String(r.say != null ? r.say : r.text || ''); }).join(' ');
    var said = unmark(rawSaid), marked = {};
    // a thing the place's own words already put in the scene ([[umbrella|…]]) is not told twice
    rawSaid.replace(/\[\[!?([a-z0-9_]+)\|/g, function (_, k) { var mid = markId(st, P.room, k); if (mid) marked[mid] = 1; return _; })
      .replace(/([a-z0-9_]+)=/g, function (_, k) { var mid = markId(st, P.room, k); if (mid) marked[mid] = 1; return _; });
    var itIds = visibleItems(S, st, P.room, ctx).filter(function (id) { return !isScenery(ctx, id) && !marked[id]; });
    if (ctx.W && ctx.W.weave) {
      // what lies about is part of the scene, in its words: where you left things, what sits on what,
      // and (looking around, not on the way in) what the place's own words leave out
      var also = why === 'look' ? ctx.W.unsaid(S, P.room, said, false) : [];
      var woven = ctx.W.weave(S, pl, P.room, itIds, also, ctx.W.plan(S, P.room, itemsSeen(ctx, P.room), roomFeatures(S, st, P.room, ctx), {}), said, S.lanes ? function (x) { return S.p[x] && S.p[x].joined ? S.p[x].name : null; } : Q.joined ? Q.name : null);
      if (woven) { var v1 = ctx.vo; ctx.vo = { vo: 'look', why: why, room: P.room }; emit(ctx, pl, woven); ctx.vo = v1; }
    } else {
      var its = itIds.map(function (id) { return aName(st.items[id]); });
      if (its.length) lines.push('You see ' + listText(its) + '.');
    }
    var ways = exitsOf(S, st, P.room, ctx), ex = ways.map(function (x) { return dirWord(x.dir) + (x.known ? ' (' + x.name + ')' : ''); });
    if (ex.length) lines.push('Exits: ' + ex.join(' · '));
    if (lines.length) msgTo(ctx, pl, 'meta', lines.join('\n'), ways.length ? { ways: ways.map(function (x) { return [x.dir, x.known ? x.name : '']; }) } : null);
    be(ctx, c0);
  }

  // ---------------------------------------------------------------- handling events
  function handle(ctx, ev) {
    var S = ctx.S, st = ctx.story, me = ctx.me, P = S.p[me];
    switch (ev.type) {
      case 'join': {
        if ((S.lanes || me === 'B') && !P.joined) {
          P.joined = true;
          if (ev.name) P.name = cleanName(ev.name) || P.name;
          // The scripted partner says so when it joins: stories can tell it apart (B.bot / !B.bot).
          if (ev.bot) S.pf.B.bot = 1;
          if (S.lanes) { P.co = ev.co && S.p[ev.co] && ev.co !== me ? ev.co : null; be(ctx, me); }   // co: whoever plays this seat as well as their own
          if (st.onJoin) marked(ctx, SCENE, function () { runRules(ctx, st.onJoin); });
          // with several players nobody is there yet when the story begins: each has its beginning on coming in (and,
          // coming late, the beginning of the chapter that the others are in)
          if (S.lanes) [0].concat(S.ch ? [S.ch] : []).forEach(function (n) { var c = (st.chapters || [])[n]; if (c && c.intro) marked(ctx, SCENE, function () { emit(ctx, me, c.intro); }); });
          describe(ctx, me, 'first');
          others(S, me).forEach(function (x) { msgTo(ctx, x, 'sys', fmt(ctx, seatOf(st, me).joins || '{me} has joined the story.'), { duo: 1 }); });
        } else {
          // a seat that has changed hands: somebody else plays it from now on
          if (S.lanes) { if (ev.name) P.name = cleanName(ev.name) || P.name; P.co = ev.co && S.p[ev.co] && ev.co !== me ? ev.co : null; }
          ctx.ok = false;
        }
        return;
      }
      case 'name': { var nm = cleanName(ev.name); if (nm) P.name = nm; return; }
      case 'color': { if (/^#[0-9a-f]{6}$/i.test(ev.c || '')) S.board.colors[me] = ev.c; return; }
      case 'chat': {
        var tx = String(ev.text || '').slice(0, 500).trim();
        if (!tx) { ctx.ok = false; return; }
        if (S.solo) { sys(ctx, uiText(st, 'soloChat', 'You say it out loud. There’s no one to hear it.')); ctx.ok = false; return; }
        if (st.chat && st.chat.if && !cond(ctx, st.chat.if)) { runRules(ctx, st.chat.no || uiText(st, 'soloChat', 'You say it out loud. There’s no one to hear it.')); ctx.ok = false; return; }
        P.st.chats++;
        // (chat.hear: who can hear it, asked of each of them; whoever speaks always hears themselves)
        if (S.lanes && st.chat && st.chat.hear) here4(S).forEach(function (x) { if (x === me || condS(S, st, Object.assign({}, ctx, { me: x }), st.chat.hear)) pushMsg(ctx, x, 'chat', tx, { by: me }); });
        else msgTo(ctx, 'both', 'chat', tx, { by: me });
        return;
      }
      case 'ping': {
        if (S.solo) { sys(ctx, uiText(st, 'alone', 'There’s no one with you.')); ctx.ok = false; return; }
        P.st.pings++;
        // to one of them (ev.to), or to everybody
        (!S.lanes ? [OTHER[me]] : ev.to && S.p[ev.to] && ev.to !== me ? [ev.to] : others(S, me)).forEach(function (x) {
          if (ev.what === 'look' && ev.target && ev.target.t === 'item' && S.items[ev.target.id] === me && S.p[x].joined) S.p[x].peek = ev.target.id;
          msgTo(ctx, x, 'ping', String(ev.what || 'here'), { by: me, target: ev.target || null, room: P.room });
        });
        msgTo(ctx, me, 'pingout', String(ev.what || 'here'), S.lanes ? { by: me, target: ev.target || null, room: P.room, whom: ev.to && S.p[ev.to] ? ev.to : null } : { by: me, target: ev.target || null, room: P.room });
        return;
      }
      case 'note': { S.notes.shared = S.notes.shared || {}; S.notes.shared[String(ev.pid || 'x')] = String(ev.text || '').slice(0, 2000); return; }
      case 'board': boardOp(ctx, ev); return;
      case 'hint': giveHint(ctx, ev); return;
      case 'solve': solvePuzzle(ctx, ev.pid, false); return;
      case 'go': {
        if (ev.dir) { tryGo(ctx, ev.dir); return; }
        if (ev.to) {
          if (ev.to === P.room) { sys(ctx, 'You’re already here.'); ctx.ok = false; return; }
          var path = pathTo(S, st, me, ev.to, ctx);
          // (three or four players: of a door right here, the story says itself why it doesn’t open)
          var shut = !path && S.lanes ? exitsOf(S, st, P.room, ctx).filter(function (x) { return x.to === ev.to && !x.open; })[0] : null;
          if (shut) { tryGo(ctx, shut.dir); return; }
          if (!path) { sys(ctx, 'You can’t get there from here right now — the way is closed.'); ctx.ok = false; return; }
          // Straight there: the rooms in between aren't entered.
          if (path.length === 1) tryGo(ctx, path[0]);
          else moveTo(ctx, me, ev.to, path[path.length - 1], false, false, path[0]);
        }
        return;
      }
      case 'give': giveItem(ctx, ev.item, ev.to); return;
      case 'send': sendItem(ctx, ev.item, ev.to); return;
      case 'accuse': {
        var acc = st.accuse || {};
        if (!acc.if || cond(ctx, acc.if)) {
          S.accuse[me] = { who: ev.who, how: ev.how, why: ev.why };
          S.pf[me].accused = 1;
          if (S.solo) { sys(ctx, uiText(st, 'accuseSolo', 'Your accusation is written down.')); if (acc.reveal) runRules(ctx, acc.reveal); return; }
          var still = S.lanes ? voters(S).filter(function (x) { return !S.accuse[x]; }) : S.accuse[OTHER[me]] ? [] : [OTHER[me]];
          (S.lanes ? others(S, me) : [OTHER[me]]).forEach(function (x) { msgTo(ctx, x, 'sys', P.name + ' ' + uiText(st, 'accuseThey', 'has made an accusation.'), { duo: 1 }); });
          sys(ctx, uiText(st, 'accuseWritten', 'Your accusation is written down.') + ' ' + (!still.length ? '' : S.lanes ? 'It needs ' + listText(still.map(function (x) { return S.p[x].name + '’s'; })) + ' too.' : uiText(st, 'accuseWait', 'It needs your partner’s too — they must make theirs.')), { duo: 1 });
          if (!still.length && acc.reveal) runRules(ctx, acc.reveal);
        } else { sys(ctx, acc.notYet || 'Not yet.'); ctx.ok = false; }
        return;
      }
      case 'choose': {
        var ch = st.choices || {};
        if (ch.if && !cond(ctx, ch.if)) { ctx.ok = false; sys(ctx, 'Not yet.'); return; }
        S.choice[me] = String(ev.choice || '');
        // how it ends is the story's, not an answer to a command: it is read aloud
        var ending = function () { if (ch.done) marked(ctx, SCENE, function () { runRules(ctx, ch.done); }); };
        if (S.solo) { S.flags['chose:' + S.choice[me]] = 1; ending(); return; }
        if (S.lanes) { chooseMany(ctx, ch, ending); return; }
        var o = S.choice[OTHER[me]];
        if (o && o === S.choice[me]) { S.flags['chose:' + o] = 1; ending(); }
        else if (o) msgTo(ctx, 'both', 'sys', 'You haven’t agreed. ' + S.p.A.name + ' ' + uiText(st, 'chooseWould', 'would choose') + ' “' + label(ch, S.choice.A) + '”; ' + S.p.B.name + ' ' + uiText(st, 'chooseWould', 'would choose') + ' “' + label(ch, S.choice.B) + '”. ' + uiText(st, 'chooseDisagree', 'Nothing is settled until you both choose the same.'));
        else { msgTo(ctx, OTHER[me], 'sys', P.name + ' ' + uiText(st, 'choseThey', 'has chosen') + ' “' + label(ch, S.choice[me]) + '”.', { duo: 1 }); sys(ctx, uiText(st, 'choseMe', 'You choose') + ' “' + label(ch, S.choice[me]) + '”. ' + uiText(st, 'chooseNeeds', 'It needs {them}’s choice too.').replace('{them}', S.p[OTHER[me]].name), { duo: 1 }); }
        return;
      }
      case 'pass': { sys(ctx, 'You pass the turn.'); S.turnLeft = 0; return; }
      case 'act': doAct(ctx, ev); return;
      case 'presence': return;
    }
    ctx.ok = false;
  }
  // Whoever plays two parts has one voice: the seat that isn't played on the side (p.co) speaks for both.
  function voters(S) { var v = here4(S).filter(function (x) { return !S.p[x].co; }); return v.length ? v : here4(S); }
  // Three or four choose: what most of them want, once everyone has said; a tie settles nothing, and anyone may change their mind.
  function chooseMany(ctx, ch, ending) {
    var S = ctx.S, st = ctx.story, me = ctx.me, all = voters(S), left = all.filter(function (x) { return !S.choice[x]; }), votes = {}, best = 0, top = [];
    others(S, me).forEach(function (x) { msgTo(ctx, x, 'sys', S.p[me].name + ' ' + uiText(st, 'choseThey', 'has chosen') + ' “' + label(ch, S.choice[me]) + '”.', { duo: 1 }); });
    if (left.length) { sys(ctx, uiText(st, 'choseMe', 'You choose') + ' “' + label(ch, S.choice[me]) + '”. ' + 'Still to say: ' + listText(left.map(function (x) { return S.p[x].name; })) + '.', { duo: 1 }); return; }
    all.forEach(function (x) { var c = S.choice[x]; votes[c] = (votes[c] || 0) + 1; if (votes[c] > best) best = votes[c]; });
    for (var c in votes) if (votes[c] === best) top.push(c);
    if (top.length === 1) { S.flags['chose:' + top[0]] = 1; ending(); return; }
    msgTo(ctx, 'both', 'sys', 'It stands even: ' + listText(top.map(function (x) { return '“' + label(ch, x) + '” (' + listText(all.filter(function (y) { return S.choice[y] === x; }).map(function (y) { return S.p[y].name; })) + ')'; })) + '. ' + uiText(st, 'chooseTie', 'Talk it over; anyone may change their mind.'));
  }
  function label(ch, id) { var o = (ch.options || []).filter(function (x) { return x.id === id; })[0]; return o ? o.label : id; }
  function cleanName(s) { return String(s || '').replace(/[\u0000-\u001f<>]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 24); }

  // ---------------------------------------------------------------- case board
  // Cards are found clues (their story ids), questions 'q:<by><n>', notes
  // 'n:<by><n>' and sketches 's:<by><n>'. S.board:
  //   pos {id: [x, y]}  strings [{id, a, b, by, l, t}]  q {id: {text, by, a?, ab?}}
  //   note {id: {text, by}}  sk {id: {by, sk}}  x {id: by} (crossed out)
  //   sz {id: 'S'|'L'}  z {id: n} (brought to front; zN counts)  ink [{id, by, c, w, o, d}]
  //   ed {id: [by, t]} (who last changed a card, and when: the page rings the partner's changes)
  //   wh {id: [w, h]} (a footprint set with the card's handles; it replaces sz)
  // Every card has a footprint (board px; S and L scale it, or the card's own
  // wh). The page draws cards to it and new cards are placed so footprints
  // never overlap.
  var BOX = { person: [112, 152], thing: [172, 76], lie: [172, 76], word: [156, 64], time: [140, 64], question: [184, 108], note: [152, 136], sketch: [176, 0] };
  var BSCALE = { S: 0.8, M: 1, L: 1.3 };
  // Notes and questions take any shape (each side 0.5x to 3x its usual); the
  // other cards keep theirs and scale (0.6x to 2.5x).
  var BFREE = { note: 1, question: 1 }, BWH = [0.5, 3], BSC = [0.6, 2.5];
  var BOARD_W = 1000, BMARGIN = 24, BGAP = 18, BMAX = 4000, BEV_MAX = 14000;
  function boxOf(kind, sz, sk, wh) {
    if (wh && wh.length === 2) return [wh[0], wh[1]];
    var b = BOX[kind] || BOX.thing, f = BSCALE[sz] || 1, h = b[1];
    if (kind === 'sketch') h = Math.round(b[0] * Math.min(1.4, Math.max(0.5, sk && sk.w ? sk.h / sk.w : 0.75))) + 24;
    return [Math.round(b[0] * f), Math.round(h * f)];
  }
  // A footprint from a card's handles, as the board keeps it: [w, h], or null.
  // A card that keeps its shape is sized by w alone.
  function boxFit(kind, w, h, sk) {
    if (typeof w !== 'number' || !isFinite(w)) return null;
    var b = boxOf(kind, 'M', sk), lim = function (v, lo, hi) { return Math.round(Math.max(lo, Math.min(hi, v))); };
    if (BFREE[kind]) return typeof h === 'number' && isFinite(h) ? [lim(w, b[0] * BWH[0], b[0] * BWH[1]), lim(h, b[1] * BWH[0], b[1] * BWH[1])] : null;
    var f = Math.max(BSC[0], Math.min(BSC[1], w / b[0]));
    return [Math.round(b[0] * f), Math.round(b[1] * f)];
  }
  // Where the clues that aren't people start: below a band with room for every person in the story.
  function belowPeople(story) {
    var np = 0, cl = story.clues || {}, per = Math.max(1, Math.floor((BOARD_W - BMARGIN + BGAP) / (BOX.person[0] + BGAP)));
    for (var id in cl) if (has(cl, id) && cl[id].kind === 'person') np++;
    return BMARGIN + Math.ceil(np / per) * (BOX.person[1] + BGAP);
  }
  function cardKind(S, story, id) {
    var B = S.board;
    if (typeof id !== 'string') return null;
    if (has(B.q, id)) return 'question';
    if (has(B.note, id)) return 'note';
    if (has(B.sk, id)) return 'sketch';
    if (has(S.clues, id) && has(story.clues, id)) return story.clues[id].kind || 'thing';
    return null;
  }
  function boardBox(S, story, id) {
    var k = cardKind(S, story, id), B = S.board;
    return k ? boxOf(k, B.sz && B.sz[id], k === 'sketch' ? B.sk[id].sk : null, B.wh && B.wh[id]) : null;
  }
  // A free spot for a w×h card: never within BGAP of another card. Reading
  // order (the first row with room, leftmost; x + w <= o.right) from o.top
  // down, or with o.near: [x, y] the free spot whose center is nearest it.
  function boardFree(S, story, w, h, o) {
    o = o || {};
    var B = S.board, R = [], G = BGAP, M = BMARGIN, lim = BMAX - 40, near = o.near, i, j;
    for (var id in B.pos) {
      if (id === o.skip || !has(B.pos, id)) continue;
      var bx = boardBox(S, story, id), p = B.pos[id];
      if (bx) R.push([p[0], p[1], p[0] + bx[0], p[1] + bx[1]]);
    }
    var top = Math.max(M, o.top || M), right = near ? lim : Math.min(lim, o.right || BOARD_W);
    var ys = [near ? near[1] - h / 2 : top];
    for (i = 0; i < R.length; i++) { ys.push(R[i][3] + G); if (near) ys.push(R[i][1] - G - h); }
    ys = ys.map(function (y) { return Math.max(top, Math.min(lim - h, Math.round(y))); }).sort(function (a, b) { return a - b; });
    var best = null, bestD = Infinity, tx = near ? Math.round(near[0] - w / 2) : M;
    for (i = 0; i < ys.length; i++) {
      var y = ys[i];
      if (i && y === ys[i - 1]) continue;
      // x is blocked in (r.x1 - G - w, r.x2 + G) by every card r in this band
      var iv = [];
      for (j = 0; j < R.length; j++) if (R[j][1] < y + h + G && R[j][3] + G > y) iv.push([R[j][0] - G - w, R[j][2] + G]);
      iv.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
      var lo = M, hi = Math.max(M, right - w);
      for (j = 0; j <= iv.length; j++) {
        var end = Math.min(j < iv.length ? iv[j][0] : Infinity, hi);
        if (end >= lo) {
          var x = Math.max(lo, Math.min(end, tx));
          var d = near ? Math.pow(x + w / 2 - near[0], 2) + Math.pow(y + h / 2 - near[1], 2) : 0;
          if (d < bestD) { bestD = d; best = [Math.round(x), y]; }
          if (!near) break;
        }
        if (j < iv.length) lo = Math.max(lo, iv[j][1]);
      }
      if (best && !near) break;
    }
    return best || [M, top];
  }
  function cleanText(s, max, multi) {
    s = String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');
    s = multi ? s.replace(/[\t\u2028\u2029]/g, ' ').replace(/\n{3,}/g, '\n\n') : s.replace(/[\n\t\u2028\u2029]+/g, ' ');
    return s.trim().slice(0, max).trim();
  }
  function cleanColor(c) { return typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : null; }
  function cleanNum(v, lo, hi, d) { v = typeof v === 'number' ? v : typeof v === 'string' && v !== '' ? +v : NaN; return isFinite(v) ? Math.round(Math.max(lo, Math.min(hi, v)) * 100) / 100 : d; }
  function utf8Len(s) {
    var n = 0;
    for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); if (c < 0x80) n++; else if (c < 0x800) n += 2; else if (c >= 0xd800 && c < 0xdc00) { n += 4; i++; } else n += 3; }
    return n;
  }
  // A marker stroke: { c: '#rrggbb', w: 1..40, o: 0.1..1, d: path of M L Q C Z and numbers }.
  function cleanStroke(o) {
    if (!o || typeof o !== 'object') return null;
    var c = cleanColor(o.c), d = typeof o.d === 'string' ? o.d.trim() : '';
    if (!c || !d || d.length > 12000 || !/^M[MLQCZ0-9 ,.\-]*$/.test(d)) return null;
    return { c: c, w: cleanNum(o.w, 1, 40, 3), o: cleanNum(o.o, 0.1, 1, 1), d: d };
  }
  // A drawing pinned from the tools (whiteboard / image editor); see keepers-board.js.
  function cleanSketch(o, story) {
    if (!o || typeof o !== 'object' || o.v !== 1) return null;
    var w = cleanNum(o.w, 64, 1200, 0), h = cleanNum(o.h, 64, 1200, 0);
    if (!w || !h) return null;
    w = Math.round(w); h = Math.round(h);
    var base = null, b = o.base;
    if (b && typeof b === 'object' && typeof b.id === 'string' && b.id.length <= 80) {
      var tab = { item: story.items, clue: story.clues, npc: story.npcs, pz: story.puzzles, pic: story.items }[b.t];
      if (typeof b.t === 'string' && tab && (has(tab, b.id) || (b.t === 'pic' && has(story.features || {}, b.id)))) base = { t: b.t, id: b.id };
    }
    var tf = o.tf && typeof o.tf === 'object' ? o.tf : {}, rot = +tf.rot;
    var out = {
      v: 1, w: w, h: h, title: cleanText(o.title, 60), base: base,
      tf: { rot: rot === 90 || rot === 180 || rot === 270 ? rot : 0, fx: tf.fx === true, fy: tf.fy === true, inv: tf.inv === true, gray: tf.gray === true, hi: tf.hi === true, lift: tf.lift === true },
      strokes: [], texts: [], bg: cleanColor(o.bg)
    };
    arr(o.strokes).slice(0, 600).forEach(function (s) { s = cleanStroke(s); if (s) out.strokes.push(s); });
    arr(o.texts).slice(0, 60).forEach(function (t) {
      if (!t || typeof t !== 'object') return;
      var tx = cleanText(t.t, 120);
      if (tx) out.texts.push({ x: cleanNum(t.x, 0, w, 0), y: cleanNum(t.y, 0, h, 0), s: cleanNum(t.s, 8, 96, 16), c: cleanColor(t.c) || '#1b2522', t: tx });
    });
    return out;
  }

  function boardOp(ctx, ev) {
    var S = ctx.S, B = S.board, me = ctx.me, st = ctx.story, n = ctx.ev.n, t = ctx.ev.t;
    ['note', 'sk', 'x', 'sz', 'z', 'ed', 'wh'].forEach(function (k) { if (!B[k]) B[k] = {}; });
    if (!B.ink) B.ink = [];
    if (!B.zN) B.zN = 0;
    var clamp = function (v) { v = +v; return isFinite(v) ? Math.max(-200, Math.min(4000, Math.round(v))) : 0; };
    var card = function (id) { return !!cardKind(S, st, id); };
    var mine = function (id) { return typeof id === 'string' && (has(B.q, id) || has(B.note, id) || has(B.sk, id)); };
    var made = function () { return Object.keys(B.q).length + Object.keys(B.note).length + Object.keys(B.sk).length; };
    var touch = function (id) { B.ed[id] = [me, t]; };
    var big = function () { try { return utf8Len(JSON.stringify(ev)) > BEV_MAX; } catch (e) { return true; } };
    // A new note or sketch goes to the free spot nearest where it was put (or,
    // with no x/y, the first free spot below the people), never onto a card.
    var spot = function (kind, sk) {
      var bx = boxOf(kind, 'M', sk), xy = typeof ev.x === 'number' && typeof ev.y === 'number' && isFinite(ev.x) && isFinite(ev.y);
      return boardFree(S, st, bx[0], bx[1], xy ? { near: [clamp(ev.x) + bx[0] / 2, clamp(ev.y) + bx[1] / 2] } : { top: belowPeople(st), right: BOARD_W });
    };
    var id = ev.id;
    switch (ev.op) {
      case 'mv': if (card(ev.card)) { B.pos[ev.card] = [clamp(ev.x), clamp(ev.y)]; if (ev.top) B.z[ev.card] = ++B.zN; touch(ev.card); } break;
      case 'str': {
        if (!card(ev.a) || !card(ev.b) || ev.a === ev.b || B.strings.length >= 600) return;
        var dup = B.strings.some(function (s) { return s.by === me && ((s.a === ev.a && s.b === ev.b) || (s.a === ev.b && s.b === ev.a)); });
        if (!dup) B.strings.push({ id: me + n, a: ev.a, b: ev.b, by: me, l: cleanText(ev.l, 60), t: t });
        break;
      }
      case 'unstr': B.strings = B.strings.filter(function (s) { return s.id !== ev.sid; }); break;
      case 'q': {
        if (made() >= 300) return;
        id = 'q:' + me + n;
        B.q[id] = { text: String(ev.text || '').slice(0, 200), by: me }; B.pos[id] = [clamp(ev.x), clamp(ev.y)]; touch(id);
        break;
      }
      case 'note': {
        if (made() >= 300) return;
        id = 'n:' + me + n;
        B.pos[id] = spot('note'); B.note[id] = { text: cleanText(ev.text, 300, true), by: me }; touch(id);
        break;
      }
      case 'sketch': {
        if (made() >= 300 || big()) return;
        var sk = cleanSketch(ev.sketch, st);
        if (!sk) return;
        id = 's:' + me + n;
        B.pos[id] = spot('sketch', sk); B.sk[id] = { by: me, sk: sk }; touch(id);
        break;
      }
      case 'qedit': if (has(B.q, id)) { B.q[id].text = String(ev.text || '').slice(0, 200); touch(id); } break;
      case 'edit': {
        var tx = has(B.q, id) ? cleanText(ev.text, 200) : has(B.note, id) ? cleanText(ev.text, 300, true) : '';
        if (!tx) return;
        (has(B.q, id) ? B.q : B.note)[id].text = tx;
        touch(id);
        break;
      }
      case 'ans': {
        if (!has(B.q, id)) return;
        var a = cleanText(ev.text, 200);
        if (a) { B.q[id].a = a; B.q[id].ab = me; } else { delete B.q[id].a; delete B.q[id].ab; }
        touch(id);
        break;
      }
      case 'qdel': case 'del': {
        if (!mine(id)) return;
        delete B.q[id]; delete B.note[id]; delete B.sk[id]; delete B.pos[id];
        delete B.x[id]; delete B.sz[id]; delete B.z[id]; delete B.ed[id]; delete B.wh[id];
        B.strings = B.strings.filter(function (s) { return s.a !== id && s.b !== id; });
        break;
      }
      case 'x': {
        if (!card(id)) return;
        var on = typeof ev.on === 'boolean' ? ev.on : !has(B.x, id);
        if (on) B.x[id] = me; else delete B.x[id];
        touch(id);
        break;
      }
      case 'size': {
        if (!card(id)) return;
        var sz = String(ev.s || '').toUpperCase();
        if (sz === 'S' || sz === 'L') B.sz[id] = sz; else if (sz === 'M') delete B.sz[id]; else return;
        delete B.wh[id];
        touch(id);
        break;
      }
      // a card's own footprint, from its handles: {id, w, h, x?, y?, top?} (x, y: where it now starts)
      case 'box': {
        var bk = cardKind(S, st, id), wh = bk && boxFit(bk, ev.w, ev.h, bk === 'sketch' ? B.sk[id].sk : null);
        if (!wh) return;
        B.wh[id] = wh; delete B.sz[id];
        if (typeof ev.x === 'number' && typeof ev.y === 'number' && isFinite(ev.x) && isFinite(ev.y)) B.pos[id] = [clamp(ev.x), clamp(ev.y)];
        if (ev.top) B.z[id] = ++B.zN;
        touch(id);
        break;
      }
      case 'top': if (card(id)) B.z[id] = ++B.zN; break;
      case 'ink': {
        if (B.ink.length >= 800 || big()) return;
        var k = cleanStroke(ev);
        if (k) B.ink.push({ id: 'i:' + me + n, by: me, c: k.c, w: k.w, o: k.o, d: k.d });
        break;
      }
      case 'unink': B.ink = B.ink.filter(function (s) { return !(s.by === me && (ev.all === true || s.id === id)); }); break;
    }
  }

  function giveHint(ctx, ev) {
    var S = ctx.S, st = ctx.story, P = S.p[ctx.me];
    var h = null, key = null;
    if (ev.pid && st.puzzles[ev.pid]) { h = st.puzzles[ev.pid].hints; key = 'p:' + ev.pid; }
    else {
      var list = st.hints || [];
      for (var i = 0; i < list.length; i++) if (!list[i].if || cond(ctx, list[i].if)) { h = list[i].tiers; key = 'h:' + list[i].id; break; }
    }
    if (!h || !h.length) { sys(ctx, uiText(st, 'noHint', S.solo ? 'No hint here — look around, or look over the case board.' : S.lanes ? 'No hint here — look around, and compare notes with the others.' : 'No hint here — look around, and compare notes with your partner.')); hintTopic(ctx); return; }
    var tier = Math.min(h.length - 1, S.hintTier[key] || 0);
    S.hintTier[key] = tier + 1;
    P.st.hints++;
    msgTo(ctx, ctx.me, 'hint', fmt(ctx, pick(h[tier], ctx.me)), { tier: tier + 1, of: h.length, key: key });
    others(S, ctx.me).forEach(function (x) { msgTo(ctx, x, 'sys', P.name + ' took a hint (' + (tier + 1) + ' of ' + h.length + ').', S.lanes ? { duo: 1 } : null); });
    hintTopic(ctx);
  }
  // A hint taken mid-conversation also brings up something more this person could be asked.
  function hintTopic(ctx) {
    var P = ctx.S.p[ctx.me];
    if (!ctx.W || !P.talking || npcRoom(ctx.S, ctx.story, P.talking) !== P.room) return;
    var ht = ctx.W.hintTopic(ctx, P.talking);
    if (ht) msgTo(ctx, ctx.me, 'sys', ht.text, { topic: ht.key, npc: P.talking, tip: 1 });
  }

  function solvePuzzle(ctx, pid, silent) {
    var S = ctx.S, st = ctx.story, pz = st.puzzles[pid];
    if (!pz || S.solved[pid]) { ctx.ok = !!pz && !S.solved[pid]; return; }
    if (pz.can && !cond(ctx, pz.can)) { ctx.ok = false; return; }
    S.solved[pid] = { by: ctx.me, t: S.t };
    S.p[ctx.me].st.solved++;
    if (!silent) msgTo(ctx, 'both', 'solved', pz.title, { pid: pid, by: ctx.me });
    // done for somebody (their paper, their lock): they will think the better of you for it
    var W = ctx.W, who = W && W.forWhom ? W.forWhom(pid) : null, wp = who ? W.person(who) : null, p0 = wp ? wp.points(S, ctx.me) : 0;
    if (pz.solve) marked(ctx, SCENE, function () { runRules(ctx, pz.solve); });   // what solving it sets off is the story moving
    if (wp) W.thank(ctx, who, 'puzzle:' + pid, p0, String(pz.title || 'it').replace(/^(The|A|An)\b/, function (x) { return x.toLowerCase(); }));
  }

  function giveItem(ctx, id, to) {
    var S = ctx.S, st = ctx.story, me = ctx.me, P = S.p[me], it = st.items[id];
    var mine = !!it && (S.items[id] === me || (!!ctx.W && !!it.w && ctx.W.reach(S, me, id) === 'me'));
    if (!mine) { sys(ctx, 'You don’t have that.'); ctx.ok = false; return; }
    if (to === 'partner' || to === ctx.them || (S.lanes && S.p[to] && to !== me)) {
      var o = S.lanes && S.p[to] ? to : ctx.them, Q = S.p[o];
      if (!Q.joined) { sys(ctx, S.solo ? uiText(st, 'alone', 'There’s no one with you.') : 'Your partner isn’t here yet.'); ctx.ok = false; return; }
      if (Q.room !== P.room) { sys(ctx, Q.name + ' isn’t here. (' + uiText(st, 'sendHint', 'You can *send* it to them.') + ')'); ctx.ok = false; return; }
      if (it.keep) { runRules(ctx, it.keep); ctx.ok = false; return; }
      S.items[id] = o;
      say(ctx, 'You hand ' + theName(it) + ' to ' + Q.name + '.');
      msgTo(ctx, o, 'act', P.name + ' hands you ' + theName(it) + '.', { item: id });
      if (S.lanes) [me, o].forEach(function (x) { msgTo(ctx, x, 'fx', '', { sfx: 'pickup' }); msgTo(ctx, x, 'xfer', it.name, { by: me, whom: o, item: id, how: 'hand' }); });
      else {
        msgTo(ctx, 'both', 'fx', '', { sfx: 'pickup' });
        msgTo(ctx, 'both', 'xfer', it.name, { by: me, item: id, how: 'hand' });
      }
      return;
    }
    var npc = st.npcs[to];
    if (npc && npcRoom(S, st, to) === P.room) {
      ctx.with = id;
      // An ordinary thing of the world's is theirs to like, refuse, keep or drop; the story's catch-all is for its own.
      // Somebody who is out of it takes nothing: the story's own answer for that, or the world file's.
      var gone = it.w && ctx.W ? ctx.W.outText(ctx, to) : null;
      var r = (npc.gives && (npc.gives[id] || (it.w && !gone ? null : npc.gives['*']))) || (npc.shows && npc.shows[id]);
      if (r && runRules(ctx, r)) return;
      if (gone) { say(ctx, gone); ctx.ok = false; return; }
      if (ctx.W && ctx.W.give(ctx, id, to)) return;
      say(ctx, npc.name + ' looks at ' + theName(it) + ' and hands it back.');
      return;
    }
    sys(ctx, 'Give it to whom?'); ctx.ok = false;
  }
  function sendItem(ctx, id, to) {
    var S = ctx.S, st = ctx.story, me = ctx.me, it = st.items[id], o = S.lanes && to && S.p[to] && to !== me ? to : ctx.them, Q = S.p[o];
    if (!it || S.items[id] !== me) { sys(ctx, 'You don’t have that.'); ctx.ok = false; return; }
    if (!to && S.lanes && others(S, me).length > 1) { sys(ctx, 'Send it to whom? (' + listText(others(S, me).map(function (x) { return S.p[x].name; }), true) + ')'); ctx.ok = false; return; }
    if (!Q.joined) { sys(ctx, S.solo ? uiText(st, 'alone', 'There’s no one with you.') : 'There’s no one to send it to yet.'); ctx.ok = false; return; }
    if (it.keep) { runRules(ctx, it.keep); ctx.ok = false; return; }
    if (st.noSend && cond(ctx, st.noSend.if)) { runRules(ctx, st.noSend); ctx.ok = false; return; }
    S.items[id] = o;
    say(ctx, st.sendText ? fmt(ctx, st.sendText).replace('{item}', theName(it)) : 'You let ' + theName(it) + ' go. It will find ' + Q.name + '.');
    msgTo(ctx, o, 'act', (st.recvText || '{item} turns up in your coat pocket — from {me}.').replace('{item}', cap(theName(it))).replace('{me}', S.p[me].name), { item: id });
    msgTo(ctx, o, 'fx', '', { sfx: 'whoosh' });
    if (S.lanes) [me, o].forEach(function (x) { msgTo(ctx, x, 'xfer', it.name, { by: me, whom: o, item: id, how: 'send' }); });
    else msgTo(ctx, 'both', 'xfer', it.name, { by: me, item: id, how: 'send' });
  }

  // ---------------------------------------------------------------- verbs
  function entity(st, o) {
    if (!o) return null;
    if (o.t === 'item') return st.items[o.id];
    if (o.t === 'feat') return st.features[o.id];
    if (o.t === 'npc') return st.npcs[o.id];
    return null;
  }
  function verbRules(e, v, withId) {
    if (!e) return null;
    var vb = e.verbs || {};
    if (withId && vb[v + ':' + withId]) return vb[v + ':' + withId];
    if (vb[v]) return vb[v];
    var al = VALIAS[v];
    if (al) for (var i = 0; i < al.length; i++) {
      if (withId && vb[al[i] + ':' + withId]) return vb[al[i] + ':' + withId];
      if (vb[al[i]]) return vb[al[i]];
    }
    return null;
  }
  function doAct(ctx, ev) {
    var S = ctx.S, st = ctx.story, me = ctx.me, P = S.p[me], v = ev.v, o = ev.o, o2 = ev.o2;
    P.st.cmds++;
    if (ev.text) msgTo(ctx, me, 'cmd', ev.text);
    if (!FREE[v]) P.st.acts++;
    var e1 = entity(st, o), e2 = entity(st, o2);
    // Validate scope at replay time (things move while you type).
    if (o && !inScope(ctx, o, v)) {
      var kp = o.t === 'item' ? keeperOf(S, me, o.id) : null;
      if (kp && (P.peek === o.id || S.p[kp].room === P.room)) sys(ctx, 'That’s ' + S.p[kp].name + '’s. You can read it, but to use it, ask them to pass it over.');
      else sys(ctx, 'You don’t see that here.');
      ctx.ok = false; return;
    }
    if (o2 && !inScope(ctx, o2, v)) { sys(ctx, 'You don’t see that here.'); ctx.ok = false; return; }
    if (v !== 'release' && v !== 'hold' && !FREE[v] && P.hold && v !== 'wait') P.hold = null;
    if (v === 'keep') { keepText(ctx, ev); return; }
    var W = ctx.W;
    // What only the world knows how to do: a word of the scenery, the weather, what a hand can carry.
    if (W && W.pre(ctx, ev, o, o2)) return;
    v = ev.v;
    switch (v) {
      case 'look': describe(ctx, me, 'look'); return;
      case 'exits': describe(ctx, me, 'look'); return;
      case 'inventory': case 'hands': {
        var inv = Object.keys(S.items).filter(function (id) { return S.items[id] === me && !st.items[id].part; }).map(function (id) { return aName(st.items[id]); });
        say(ctx, inv.length ? 'You’re carrying ' + listText(inv) + '.' : 'Your pockets are empty.');
        return;
      }
      case 'help': say(ctx, st.help || 'Try: look, examine (x) something, take, go north (n), talk to someone, ask about a topic, show an item, give, use … on …'); if (ctx.W && ctx.W.helpText) say(ctx, ctx.W.helpText(ctx)); return;
      case 'wait': if (st.evening) { waitFor(ctx, ev.until); return; } say(ctx, (st.waitText && pick(st.waitText, me)) || 'You wait a moment.'); return;
      case 'listen': case 'smell': {
        var rr = st.rooms[P.room];
        if (o && e1 && verbRules(e1, v)) { runRules(ctx, verbRules(e1, v)); return; }
        if (o && W && (o.t === 'npc' || (e1 && (e1.w || e1.part))) && W.act(ctx, ev, o, o2)) return;
        if (rr[v] && runRules(ctx, rr[v])) return;
        if (W && W.act(ctx, ev, o, o2)) return;
        say(ctx, v === 'listen' ? 'You hear nothing unusual.' : 'Nothing out of the ordinary.');
        return;
      }
      case 'go': if (ev.dir) { tryGo(ctx, ev.dir); return; } break;
      case 'talk': marked(ctx, SCENE, function () { talkTo(ctx, o); }); return;
      case 'bye': {
        if (P.talking) { var nn = st.npcs[P.talking]; var byeR = nn && nn.bye; P.talking = null; if (!byeR || !runRules(ctx, byeR)) say(ctx, 'You thank ' + (nn ? nn.name : 'them') + '.'); }
        else sys(ctx, 'You aren’t talking to anyone.');
        return;
      }
      case 'ask': marked(ctx, SCENE, function () { askAbout(ctx, o, ev.topic, ev.x); }); return;
      case 'show': marked(ctx, SCENE, function () { showTo(ctx, o, o2); }); return;
      case 'watch': {
        // a place where somebody can be watched from (the box across the way)
        if (S.lanes && o && o.t !== 'npc') { var wr = verbRules(e1, 'watch'); if (wr && runRules(ctx, wr)) return; }
        if (!o || o.t !== 'npc') { sys(ctx, 'Watch whom?'); ctx.ok = false; return; }
        P.watching = o.id;
        var wn = st.npcs[o.id];
        say(ctx, (st.watchText ? fmt(ctx, st.watchText) : 'You settle where you can see {npc}’s face and hands, and keep quiet.').replace('{npc}', wn.name));
        seePartner(ctx, '{me} is watching ' + wn.name + ' closely. (Ask your questions — {me} will catch any tell.)');
        return;
      }
      case 'hold': {
        if (o && e1 && e1.verbs && (e1.verbs.hold || e1.verbs.push)) { runRules(ctx, e1.verbs.hold || e1.verbs.push); return; }
        break;
      }
      case 'release': {
        if (P.hold) { P.hold = null; say(ctx, 'You let go.'); seePartner(ctx, '{me} lets go.'); }
        else sys(ctx, 'You aren’t holding anything.');
        return;
      }
      case 'take': {
        if (!o) { sys(ctx, 'Take what?'); ctx.ok = false; return; }
        if (o.t === 'item') {
          if (S.items[o.id] === me) { sys(ctx, 'You already have it.'); return; }
          var kt = keeperOf(S, me, o.id);
          if (kt) { sys(ctx, S.p[kt].name + ' has it. Ask them to give it to you.'); ctx.ok = false; return; }
          var tk = e1.take;
          if (tk === false) { say(ctx, e1.fixedText || 'That stays where it is.'); ctx.ok = false; return; }
          if (tk && typeof tk !== 'boolean') { if (runRules(ctx, tk)) { if (S.items[o.id] !== me) return; } }
          if (S.items[o.id] !== me) S.items[o.id] = me;
          if (W && W.takenPic && !ctx.pic) ctx.pic = W.takenPic(o.id);
          if (!tk || typeof tk === 'boolean') say(ctx, 'Taken: ' + e1.name + (W && W.takenWhere ? W.takenWhere(S, me, o.id) : '') + '.');
          seePartner(ctx, '{me} picks up ' + theName(e1) + '.');
          msgTo(ctx, me, 'fx', '', { sfx: 'pickup' });
          if (e1.clue) addClue(ctx, e1.clue);
          if (e1.onTake) runRules(ctx, e1.onTake);
          if (W) W.took(ctx, o.id);
          return;
        }
        if (e1 && verbRules(e1, 'take')) { runRules(ctx, verbRules(e1, 'take')); return; }
        if (o.t === 'npc') { say(ctx, 'Better not.'); return; }
        say(ctx, 'You can’t take that.'); ctx.ok = false; return;
      }
      case 'drop': {
        if (!o || o.t !== 'item' || S.items[o.id] !== me) { sys(ctx, 'You don’t have that.'); ctx.ok = false; return; }
        if (e1.keep) { runRules(ctx, e1.keep); ctx.ok = false; return; }
        S.items[o.id] = 'room:' + P.room;
        if (W && W.leave) W.leave(S, o.id, me, null);
        say(ctx, 'Dropped.');
        seePartner(ctx, '{me} sets down ' + theName(e1) + '.');
        return;
      }
      case 'give': {
        if (!o) { sys(ctx, 'Give what?'); ctx.ok = false; return; }
        if (o2 && o2.t === 'partner') { giveItem(ctx, o.id, mate(ctx, o2)); return; }
        // not a thing that anybody carries about, but to be handed to somebody all the same (a violin on its chair)
        if (S.lanes && o && o.t !== 'item' && o2 && o2.t === 'npc') { var gv = verbRules(e1, 'give'); if (gv && runRules(ctx, gv)) return; }
        if (o2 && o2.t === 'npc') { giveItem(ctx, o.id, o2.id); return; }
        sys(ctx, 'Give it to whom?'); ctx.ok = false; return;
      }
      case 'send': { if (o && o.t === 'item') { sendItem(ctx, o.id, o2 && o2.t === 'partner' ? mate(ctx, o2) : null); return; } sys(ctx, 'Send what?'); ctx.ok = false; return; }
      case 'examine': case 'read': case 'search': {
        // what is written on a thing comes out marked as writing (see docOf); what looking at
        // something closely tells you is read aloud, like what a place is like
        var dc0 = ctx.doc, vo0 = ctx.vo; ctx.doc = o && (o.t === 'item' || o.t === 'feat') && e1 ? { id: o.id, e: e1 } : null;
        if (v === 'examine' && o && !ctx.vo) ctx.vo = EXAM;
        try {
          if (!o) {
            var rr2 = st.rooms[P.room];
            if (v === 'search' && rr2.search && runRules(ctx, rr2.search)) return;
            describe(ctx, me, 'look'); return;
          }
          if (o.t === 'partner') { var Q = S.p[mate(ctx, o)]; say(ctx, Q.name + ' is ' + (Q.room === P.room ? 'right here' : 'in ' + st.rooms[Q.room].name) + (Q.talking ? ', talking with ' + st.npcs[Q.talking].name : '') + '.'); return; }
          if (o.t === 'room') { describe(ctx, me, 'look'); return; }
          if (o.t === 'clue') { var cl = st.clues[o.id]; msgTo(ctx, me, 'narr', '“' + cl.title + '” — ' + (cl.text || ''), { clue: o.id }); return; }
          var r = verbRules(e1, v) || (v !== 'examine' ? verbRules(e1, 'examine') : null);
          if (r && runRules(ctx, r)) { if (o.t === 'item' && e1.clue && S.items[o.id] === me) addClue(ctx, e1.clue); return; }
          if (e1.desc != null && runRules(ctx, e1.desc)) { if (e1.clue && (o.t !== 'item' || S.items[o.id] === me || e1.clueOnLook)) addClue(ctx, e1.clue); return; }
          if (!(W && W.plainLook(ctx, o))) say(ctx, 'Nothing special about ' + theName(e1) + '.');
          return;
        } finally { ctx.doc = dc0; ctx.vo = vo0; }
      }
      case 'combine': {
        if (!o || !o2) { sys(ctx, 'Combine what with what?'); ctx.ok = false; return; }
        var cr = (e1.combine && e1.combine[o2.id]) || (e2 && e2.combine && e2.combine[o.id]);
        if (cr && runRules(ctx, cr)) return;
        break;
      }
    }
    // Generic: verb rules on the indirect object (with the direct one as "with"), then the direct object.
    var rules = null;
    if (o2 && e2) { ctx.with = o.id; rules = verbRules(e2, v, o.id); }
    if (!rules && e1) { ctx.with = o2 ? o2.id : null; rules = verbRules(e1, v, o2 && o2.id); }
    if (!rules && e1 && e1.verbs && e1.verbs.any) rules = e1.verbs.any;
    if (rules && runRules(ctx, rules)) return;
    // A thing of the world's own answers for itself before the room or the story speaks in general,
    // and so does a part of you (your own hand is not one more thing to kick across the room).
    if (W && e1 && (e1.w || e1.part) && W.act(ctx, ev, o, o2)) return;
    // Room-level verbs ("ring" with no object, "sit", "call"…).
    var rmv = st.rooms[P.room].verbs;
    if (!o && rmv && rmv[v] && runRules(ctx, rmv[v])) return;
    // Where the world file says what digging here turns up, that is nearer than a story's general word on digging.
    if (!o && v === 'dig' && W && W.digsHere(P.room) && W.act(ctx, ev, o, o2)) return;
    // And what a person's own page says of being hugged or waved at is nearer than the story's word on hugging.
    if (o && o.t === 'npc' && W && W.answers(o.id, v) && W.act(ctx, ev, o, o2)) return;
    // The word itself before the verb it is filed under: a story's own "whistle" over its "play".
    var said = String(ev.text || '').trim().toLowerCase().split(/\s+/)[0];
    if (said !== v && st.verbs && Object.prototype.hasOwnProperty.call(st.verbs, said) && (VERB_SRC[v] || []).indexOf(said) >= 0 && runRules(ctx, st.verbs[said])) return;
    if (st.verbs && st.verbs[v] && runRules(ctx, st.verbs[v])) return;
    // Nothing in the story answers: the world does, by what the thing is made of and who the person is.
    if (W && W.act(ctx, ev, o, o2)) return;
    if (playful(ctx, v, o, e1, ev.text)) return;
    // a thing in your hands turns over, whatever the story says of it (a letter, a ticket, a gazette)
    if (v === 'turn' && o && o.t === 'item' && S.items[o.id] === me && !(st.items[o.id] || {}).part) { say(ctx, 'You turn ' + theName(e1) + ' over. Nothing on the back worth the turning.'); return; }
    ctx.ok = false;
    if (!o) { sys(ctx, defaultNoObj(v)); return; }
    sys(ctx, defaultFail(v, e1 ? theOf(o, e1) : 'that'));
  }
  // Things people try just to see what happens. Stories can override any of them.
  var PLAY_SOLO = {
    jump: 'You jump on the spot. Nothing happens, but you feel a little more awake.',
    dance: 'You do a few steps of something that is almost a dance. Nobody claps.',
    clap: 'You clap once. The sound goes off and doesn’t come back.',
    laugh: 'You laugh. It helps more than you’d think.',
    cry: 'You take a moment. Then you get back to work.',
    swim: 'There’s nowhere to swim here.',
    pray: 'You close your eyes for a moment. When you open them, the case is still here.',
    think: 'You think it over. Talking it through with your partner might help — or a look at the case board.',
    smile: 'You smile to yourself.',
    nod: 'You nod, mostly to yourself.',
    kick: 'You kick at the air. Nothing changes.',
    hit: 'There’s nothing here to hit, and it wouldn’t help.',
    hug: 'You hug your own coat around you.',
    kiss: 'There’s no one here for that.',
    feel: 'You feel around. Nothing unusual.'
  };
  function playful(ctx, v, o, e1, text) {
    var S = ctx.S, st = ctx.story, P = S.p[ctx.me], Q = S.p[mate(ctx, o)];
    var w0 = words(text || '')[0] || '';
    var nm = e1 ? theOf(o, e1) : o && o.t === 'partner' ? Q.name : 'it';
    if (o && o.t === 'partner') {
      var pair = {
        hug: ['You give {them} a hug.', '{me} gives you a hug.'], kiss: ['You blow {them} a kiss.', '{me} blows you a kiss.'],
        smile: ['You smile at {them}.', '{me} smiles at you.'], nod: ['You nod at {them}.', '{me} nods at you.'],
        laugh: ['You laugh with {them}.', '{me} laughs with you.'], clap: ['You applaud {them}.', '{me} applauds you.'],
        kick: ['You pretend to kick {them}.', '{me} pretends to kick you. Rude.'], hit: ['You give {them} a friendly nudge.', '{me} gives you a friendly nudge.'],
        feel: ['You tap {them} on the shoulder.', '{me} taps you on the shoulder.']
      }[v];
      if (!pair) return false;
      if (Q.room !== P.room) { say(ctx, Q.name + ' isn’t here. Try the Chat tab.'); return true; }
      say(ctx, pair[0].replace('{them}', Q.name));
      msgTo(ctx, mate(ctx, o), 'act', pair[1].replace('{me}', P.name));
      return true;
    }
    if (o && o.t === 'npc') {
      var npc = st.npcs[o.id];
      var r = { hug: npc.name + ' looks startled, then pats your arm.', kiss: npc.name + ' takes a careful step back.', hit: 'Absolutely not.', kick: 'Absolutely not.', smile: npc.name + ' smiles back, a little warily.', nod: npc.name + ' nods back.', feel: npc.name + ' gives you a puzzled look.', laugh: npc.name + ' doesn’t see the joke.' }[v];
      if (!r) return false;
      say(ctx, r);
      return true;
    }
    if (o && e1) {
      var t = { kick: 'Kicking ' + nm + ' won’t help.', hit: 'Hitting ' + nm + ' won’t help.', hug: 'You give ' + nm + ' a brief, slightly embarrassing hug.', kiss: 'You’d rather not.', feel: 'You run your fingers over ' + nm + '. It feels just as it looks.', think: 'You think about ' + nm + '. Worth a closer look? Try *examine*.' }[v];
      if (t) { say(ctx, t); return true; }
      if (v === 'hold' && /^(touch|press|poke|pat)$/.test(w0)) { say(ctx, 'You touch ' + nm + '. Nothing happens.'); return true; }
      return false;
    }
    if (!o) {
      if (v === 'play' && /^(sing|hum|whistle)$/.test(w0)) { say(ctx, w0 === 'sing' ? 'You sing a few bars under your breath.' : w0 === 'hum' ? 'You hum a little tune.' : 'You whistle a few notes. They hang in the air.'); return true; }
      if (PLAY_SOLO[v]) { say(ctx, PLAY_SOLO[v]); return true; }
    }
    return false;
  }
  function defaultNoObj(v) {
    var m = { open: 'Open what?', close: 'Close what?', push: 'Push what?', pull: 'Pull what?', turn: 'Turn what?', use: 'Use what?', put: 'Put what where?', light: 'Light what?', ring: 'Ring what?', hold: 'Hold what?', climb: 'Climb what?', knock: 'Knock on what?', play: 'Play what?', write: 'Write where?', sit: 'There’s nowhere special to sit.', call: 'You call out. Your voice falls flat in the quiet.', sleep: 'Not now — there’s a story to chase.', drink: 'Drink what?', eat: 'You’re not hungry.', wake: 'You’re awake.', unlock: 'Unlock what?', combine: 'Combine what with what?', follow: 'Follow whom?' };
    return m[v] || 'Nothing happens.';
  }
  function defaultFail(v, n) {
    var m = { open: 'You can’t open ' + n + '.', close: 'You can’t close ' + n + '.', push: 'Pushing ' + n + ' does nothing.', pull: 'Pulling ' + n + ' does nothing.', turn: n + ' won’t turn.', use: 'You can’t see how to use ' + n + ' here.', put: 'That doesn’t go there.', unlock: 'That won’t unlock it.', light: 'You can’t light ' + n + '.', hold: 'You hold ' + n + ' for a moment. Nothing happens.', climb: 'You can’t climb ' + n + '.', eat: 'Better not.', drink: 'Better not.', combine: 'Those don’t go together.', ring: 'Nothing to ring there.', knock: 'You knock. Nothing.', give: 'They don’t want that.', follow: 'You can’t follow that.' };
    return cap(m[v] || 'You can’t do that with ' + n + '.');
  }
  function inScope(ctx, o, v) {
    var S = ctx.S, st = ctx.story, P = S.p[ctx.me];
    if (o.t === 'item') {
      var at = S.items[o.id], it = st.items[o.id], kp = keeperOf(S, ctx.me, o.id);
      if (at === 'room:' + P.room && it && it.hidden && cond(ctx, it.hidden)) return false;
      if (at === ctx.me || at === 'room:' + P.room || ((v === 'examine' || v === 'read') && kp && (S.p[kp].room === P.room || P.peek === o.id))) return true;
      // in something open, or in someone's keeping
      return !!ctx.W && !!it && typeof at === 'string' && (at.indexOf('in:') === 0 || at.indexOf('npc:') === 0) && !!ctx.W.reach(S, ctx.me, o.id);
    }
    if (o.t === 'word') return true;
    if (o.t === 'feat') { var f = st.features[o.id]; return !!f && arr(f.room).indexOf(P.room) >= 0 && (!f.if || cond(ctx, f.if)); }
    if (o.t === 'npc') return npcRoom(S, st, o.id) === P.room;
    if (o.t === 'partner') return true;
    if (o.t === 'clue') return !!S.clues[o.id] && !!st.clues[o.id];
    if (o.t === 'room' || o.t === 'topic') return true;
    return false;
  }
  function talkTo(ctx, o) {
    var S = ctx.S, st = ctx.story, P = S.p[ctx.me];
    if (!o) {
      var here = npcsIn(S, st, P.room);
      if (here.length === 1) o = { t: 'npc', id: here[0] };
      else if (P.talking) o = { t: 'npc', id: P.talking };
      else { sys(ctx, here.length ? 'Talk to whom? (' + here.map(function (id) { return st.npcs[id].name; }).join(', ') + ')' : 'There’s no one here to talk to.'); ctx.ok = false; return; }
    }
    if (o.t === 'partner') { sys(ctx, 'Use the chat to talk with ' + S.p[mate(ctx, o)].name + '.'); ctx.ok = false; return; }
    if (o.t !== 'npc') { sys(ctx, 'It doesn’t answer.'); ctx.ok = false; return; }
    var npc = st.npcs[o.id];
    if (npc.talk && npc.talk.if && !cond(ctx, npc.talk.if)) { runRules(ctx, npc.talk.no || (npc.name + ' isn’t able to talk right now.')); ctx.ok = false; return; }
    P.talking = o.id;
    P.watching = null;
    P.st.talks++;
    S.pf[ctx.me]['met:' + o.id] = 1;
    S.flags['met:' + o.id] = 1;
    if (npc.suspect && st.clues['person:' + o.id]) addClue(ctx, 'person:' + o.id);
    msgTo(ctx, ctx.me, 'talk', npc.name, { npc: o.id });
    seePartner(ctx, '{me} starts talking with ' + npc.name + '.');
    var greet = npc.greet;
    if (!greet || !runRules(ctx, greet)) say(ctx, '@' + o.id + ': Hello.');
    if (ctx.W) ctx.W.onTalk(ctx, o.id);
  }
  // The topics on offer. Some are not offered until they come up (a hint, a deflection, or asking outright);
  // with `all`, those too (for completing what someone has started to type).
  // Has the player started to type this subject? Its label, or any word it answers to.
  function topicTyped(tp, part) {
    var l = tp.label.toLowerCase();
    if (l.indexOf(part) === 0) return true;
    var ps = part.split(/\s+/), last = ps.pop();
    return ps.every(function (w) { return tp.words.indexOf(w) >= 0; }) && tp.words.some(function (w) { return w.indexOf(last) === 0 && !ARTICLES[w]; });
  }
  function topicsOf(ctx, npcId, all) {
    var st = ctx.story, npc = st.npcs[npcId], out = [], W = ctx.W;
    if (!npc || !npc.topics) return out;
    Object.keys(npc.topics).forEach(function (k) {
      var tp = npc.topics[k];
      if (tp.if && !cond(ctx, tp.if)) return;
      if (tp.hidden && !all && !(W && W.topicShown(ctx.S, ctx.me, npcId, k, tp))) return;
      out.push({ hidden: !!tp.hidden, key: k, label: tp.label || k, words: words([k.replace(/_/g, ' '), tp.label || '', tp.nouns || ''].join(' ')), asked: lanes(ctx.S).some(function (x) { return !!ctx.S.pf[x]['asked:' + npcId + ':' + k]; }), fresh: !ctx.S.pf[ctx.me]['asked:' + npcId + ':' + k] });
    });
    return out;
  }
  function askAbout(ctx, o, topic, raw) {
    var S = ctx.S, st = ctx.story, P = S.p[ctx.me];
    var npcId = o && o.t === 'npc' ? o.id : P.talking;
    if (!npcId) {
      var here = npcsIn(S, st, P.room);
      if (here.length === 1) npcId = here[0];
    }
    if (!npcId || npcRoom(S, st, npcId) !== P.room) { sys(ctx, 'Ask whom?'); ctx.ok = false; return; }
    var npc = st.npcs[npcId];
    if (P.talking !== npcId) {
      if (npc.talk && npc.talk.if && !cond(ctx, npc.talk.if)) { runRules(ctx, npc.talk.no || (npc.name + ' isn’t able to talk right now.')); ctx.ok = false; return; }
      var met = S.pf[ctx.me]['met:' + npcId];
      P.talking = npcId; S.flags['met:' + npcId] = 1; S.pf[ctx.me]['met:' + npcId] = 1;
      if (npc.suspect && st.clues['person:' + npcId]) addClue(ctx, 'person:' + npcId);
      msgTo(ctx, ctx.me, 'talk', npc.name, { npc: npcId });
      // a question for a stranger: first they say who they are (and may walk off, or have the last word)
      if (!met && npc.greet) {
        runRules(ctx, npc.greet);
        if (P.talking !== npcId || npcRoom(S, st, npcId) !== P.room || S.ended) return;
      }
    }
    var tp = topic && npc.topics && npc.topics[topic];
    if (tp && tp.if && !cond(ctx, tp.if)) tp = null;
    if (!tp && raw) {
      // Match free text against topic nouns / labels.
      var best = matchTopic(ctx, npcId, raw);
      if (best) { tp = npc.topics[best]; topic = best; }
    }
    var W = ctx.W;
    if (!tp) {
      // Not a topic of the story's: other people, yourself, the weather, the time.
      if (W && raw && W.askOpen(ctx, npcId, raw)) return;
      if (npc.unknown && runRules(ctx, npc.unknown)) return;
      say(ctx, '@' + npcId + ': I’m not sure what to tell you about that.');
      return;
    }
    // Something they keep close, asked too soon.
    if (W && W.gate(ctx, npcId, topic, tp)) return;
    if (W) W.exchange(ctx, npcId);
    S.pf[ctx.me]['asked:' + npcId + ':' + topic] = 1;
    S.flags['asked:' + npcId + ':' + topic] = 1;
    seePartner(ctx, '{me} asks ' + npc.name + ' about ' + (tp.label || topic).toLowerCase().replace(/[?.]$/, '') + '.');
    // The partner, if in the room, hears the answer too (and so does everyone else who is there).
    var ears = present(S, ctx.me);
    var before = ctx.out.length;
    // A topic the world added is read aloud whole: its people's words, and what they do as they say them.
    // How they feel about you: a hostile one won't talk of what is only talk, a wary one says the least of it
    var md = W && W.mood ? W.mood(ctx, npcId, topic, tp) : null;
    if (md && md.refuse) { runRules(ctx, md.refuse); overhear(ctx, before, ears); return; }
    var v0 = ctx.vo; if (tp.w) ctx.vo = SCENE;
    try { runRules(ctx, md && md.say ? md.say : tp.say != null || tp.do || tp.lie ? tp : tp.rules); } finally { ctx.vo = v0; }
    // a warm one has more to tell
    if (W && W.volunteer) W.volunteer(ctx, npcId, false);
    overhear(ctx, before, ears);
  }
  // The partner standing by hears what was said, each line just after it is said (so a tell
  // the watcher sees comes after the words it gives the lie to).
  function overhear(ctx, before, ears) {
    if (!ears.length) return;
    var tail = ctx.out.splice(before);
    tail.forEach(function (m) {
      ctx.out.push(m);
      if (m.to === ctx.me && (m.k === 'npc' || m.k === 'narr')) ears.forEach(function (who) { var c = {}; for (var x in m) c[x] = m[x]; c.to = who; c.overheard = 1; ctx.out.push(c); });
    });
  }
  // the little words that join a name together ("book of arrivals", "salt and pepper") are no reason
  // to think two topics the same
  var JOINERS = { of: 1, and: 1, or: 1, 'in': 1, on: 1, at: 1, to: 1, 'for': 1, 'with': 1, from: 1, by: 1, about: 1, is: 1, it: 1, as: 1, into: 1 };
  function matchTopic(ctx, npcId, raw) {
    var npc = ctx.story.npcs[npcId], ws = words(raw).filter(function (w) { return !ARTICLES[w] && !JOINERS[w]; });
    if (!ws.length) return null;
    var best = null, bestScore = 0;
    Object.keys(npc.topics || {}).forEach(function (k) {
      var tp = npc.topics[k];
      if (tp.if && !cond(ctx, tp.if)) return;
      var hay = words([k.replace(/_/g, ' '), tp.label || '', tp.nouns || ''].join(' '));
      var score = 0;
      ws.forEach(function (w) { if (hay.indexOf(w) >= 0) score += 2; else if (w.length > 3 && hay.some(function (h) { return h.indexOf(w) === 0 || w.indexOf(h) === 0 && h.length > 3; })) score += 1; });
      if (score > bestScore) { bestScore = score; best = k; }
    });
    return best;
  }
  function showTo(ctx, o, o2) {
    var S = ctx.S, st = ctx.story, P = S.p[ctx.me];
    // "show X to Y" or "show Y X" — find which is the npc.
    var item = o && o.t === 'item' ? o : o2 && o2.t === 'item' ? o2 : (o && (o.t === 'clue') ? o : o2 && o2.t === 'clue' ? o2 : null);
    var who = o && o.t === 'npc' ? o : o2 && o2.t === 'npc' ? o2 : o && o.t === 'partner' ? o : o2 && o2.t === 'partner' ? o2 : null;
    if (!who && P.talking) who = { t: 'npc', id: P.talking };
    if (!item) { sys(ctx, 'Show what?'); ctx.ok = false; return; }
    if (item.t === 'item' && S.items[item.id] !== ctx.me) { sys(ctx, 'You don’t have that.'); ctx.ok = false; return; }
    if (!who) { sys(ctx, 'Show it to whom?'); ctx.ok = false; return; }
    if (who.t === 'partner') {
      var tgt = { t: item.t, id: item.id }, see = mate(ctx, who);
      if (st.noShow && cond(ctx, st.noShow.if)) { runRules(ctx, st.noShow); ctx.ok = false; return; }
      if (item.t === 'item') S.p[see].peek = item.id;
      msgTo(ctx, see, 'ping', 'look', { by: ctx.me, target: tgt, room: P.room });
      say(ctx, 'You hold it up for ' + S.p[see].name + ' to see.' + (item.t === 'item' ? ' They can read it until they move on.' : ''));
      return;
    }
    var npc = st.npcs[who.id];
    if (npcRoom(S, st, who.id) !== P.room) { sys(ctx, npc.name + ' isn’t here.'); ctx.ok = false; return; }
    if (P.talking !== who.id) { P.talking = who.id; S.flags['met:' + who.id] = 1; msgTo(ctx, ctx.me, 'talk', npc.name, { npc: who.id }); }
    ctx.with = item.id;
    var nm = item.t === 'item' ? theName(st.items[item.id]) : '“' + st.clues[item.id].title + '”';
    seePartner(ctx, '{me} shows ' + npc.name + ' ' + nm + '.');
    var ears = present(S, ctx.me), before = ctx.out.length;
    S.pf[ctx.me]['showed:' + who.id + ':' + item.id] = 1;
    S.flags['showed:' + who.id + ':' + item.id] = 1;
    var wi = item.t === 'item' && st.items[item.id].w;
    var r = npc.shows && (npc.shows[item.id] || (wi ? null : npc.shows['*']));
    if (!(r && runRules(ctx, r)) && !(wi && ctx.W && ctx.W.show(ctx, item.id, who.id))) say(ctx, '@' + who.id + ': ' + (npc.shrug || 'I’m afraid that doesn’t mean anything to me.'));
    overhear(ctx, before, ears);
  }

  // ---------------------------------------------------------------- parser
  // Returns { ev } (an event body to send) or { error, options }.
  function scope(S, st, pl, ctx, withClues) {
    var P = S.p[pl], out = [], W = st.world || null;
    var addE = function (t, id, e) {
      var names = [e.name].concat(e.nouns ? String(e.nouns).split(/\s*,\s*/) : []);
      out.push({ t: t, id: id, names: names.map(function (n) { return words(n).filter(function (w) { return !ARTICLES[w]; }); }).filter(function (x) { return x.length; }), label: e.name });
      if (e.w) out[out.length - 1].w = e.low ? 2 : 1;
    };
    for (var id in S.items) {
      var at = S.items[id], it = st.items[id], kp = null;
      if (!it) continue;
      if (at === pl || (at === 'room:' + P.room && !(it.hidden && condS(S, st, ctx, it.hidden))) || ((kp = keeperOf(S, pl, id)) && P.peek === id)) addE('item', id, it);
      // What your partner holds, standing beside you: you can read it (and are told why you can't use it);
      // it loses every tie to anything of your own or in the room.
      else if (kp && S.p[kp].room === P.room) { addE('item', id, it); out[out.length - 1].far = true; }
      // in something open here, or in the keeping of someone here
      else if (W && typeof at === 'string' && (at.indexOf('in:') === 0 || at.indexOf('npc:') === 0) && W.reach(S, pl, id)) addE('item', id, it);
    }
    roomFeatures(S, st, P.room, ctx).forEach(function (fid) { addE('feat', fid, st.features[fid]); });
    // aka: {if, nouns} are names that somebody answers to only once they are known by them
    npcsIn(S, st, P.room).forEach(function (nid) { var n = st.npcs[nid]; addE('npc', nid, { name: n.name, nouns: (n.nouns || '') + ',' + (n.title || '') + (n.aka && condS(S, st, ctx, n.aka.if) ? ',' + n.aka.nouns : '') }); });
    var mates = others(S, pl);
    mates.forEach(function (x) {
      // one partner is "partner" too; one of several goes by their name, and by what they are (the Viola)
      var alone = mates.length < 2 ? [['partner'], ['colleague']].concat(((st.ui && st.ui.partnerWords) || []).map(function (w) { return words(w); })) : [];
      var seat = S.lanes ? [seatOf(st, x).role].concat(String(seatOf(st, x).nouns || '').split(/\s*,\s*/)).filter(Boolean).map(function (n) { return words(n).filter(function (w) { return !ARTICLES[w]; }); }) : [];
      out.push({ t: 'partner', id: x, names: [words(S.p[x].name)].concat(alone, seat), label: S.p[x].name });
    });
    if (withClues) Object.keys(S.clues).forEach(function (cid) { var c = st.clues[cid]; if (c && c.kind !== 'person') { addE('clue', cid, { name: c.title.replace(/^The\s+/i, ''), nouns: c.nouns || '' }); out[out.length - 1].label = c.title; } });
    return out;
  }
  // verbs done with what is in your hand
  var HANDY = { drop: 1, give: 1, send: 1, show: 1, eat: 1, drink: 1, wear: 1, 'throw': 1, put: 1 };
  // verbs done with a thing you hold, though it is not given up: offered from your hands first
  var IN_HAND = { use: 1, combine: 1, unlock: 1, light: 1, wind: 1, write: 1, play: 1, wear: 1, ring: 1, set: 1, weigh: 1, measure: 1 };
  // verbs of attention, as likely meant for the place as for a pocket
  var ATTEND = { examine: 1, search: 1, smell: 1, feel: 1, listen: 1, taste: 1 };
  function resolve(S, st, pl, phrase, ctx, prefer, withClues, who) {
    var ws0 = words(phrase).filter(function (w) { return !ARTICLES[w]; });
    while (ws0.length > 1 && PREPS.indexOf(ws0[0]) >= 0) ws0.shift();
    if (!ws0.length) return { none: true };
    var cands = scope(S, st, pl, ctx, withClues), best = [], bestScore = 0;
    var selfSaid = /\b(my|me|myself|yourself|self|own|your)\b/.test(String(phrase).toLowerCase());
    cands.forEach(function (c) {
      var score = 0;
      c.exact = false;
      c.names.forEach(function (nm, ni) {
        var s = 0, ws = spread(ws0, nm);
        if (nm.join(' ') === ws.join(' ')) { s = 100; if (!ni) c.exact = true; }
        else {
          var all = ws.every(function (w) { return nm.indexOf(w) >= 0 || nm.some(function (x) { return x.length > 3 && (x.indexOf(w) === 0 && w.length >= 3); }); });
          if (all) s = 50 + ws.length * 5 - Math.abs(nm.length - ws.length);
          else {
            var hit = ws.filter(function (w) { return nm.indexOf(w) >= 0; }).length;
            if (hit && nm.indexOf(ws[ws.length - 1]) >= 0) s = 10 + hit;
          }
        }
        if (s > score) score = s;
      });
      c.raw = score;
      if (score && prefer && prefer(c)) score += 3;
      if (score && c.t === 'clue') score -= 4;
      if (score && c.far) score -= 5;
      // the story's own things come first and the room itself last; but what is in your hand is what you eat, wear or hand over
      if (score && c.w && !(prefer && prefer.held && prefer(c))) score -= c.w > 1 ? 9 : 6;
      // yourself answers to "coat" and "hands" only when nothing else here does, unless you say "my"
      if (score && c.id === 'w__me' && !selfSaid) score -= 60;
      if (score > bestScore) { bestScore = score; best = [c]; } else if (score && score === bestScore) best.push(c);
    });
    if (!best.length) return { none: true };
    // Looking, smelling, touching: something in your pocket that merely answers to a word does not hide a thing of
    // this place called exactly that (the pocketed one still has its own name).
    if (best.length === 1 && bestScore >= 100 && !best[0].w && !best[0].exact && best[0].t === 'item' && S.items[best[0].id] === pl && prefer && prefer.place) {
      var named = cands.filter(function (c) { return c.w === 1 && c.exact; });
      if (named.length === 1) return { o: named[0], sc: bestScore };
      // and where both merely answer to it, ask
      var also = named.length ? named : cands.filter(function (c) { return c.w === 1 && c.raw >= 100; });
      if (also.length) return { amb: [best[0]].concat(also), sc: bestScore };
    }
    // one of several players, called by what they play (the cello): the thing itself comes first, unless somebody is meant
    if (S.lanes && best.length > 1) {
      var bySeat = best.filter(function (c) { return c.t === 'partner' && !c.exact; });
      if (bySeat.length && bySeat.length < best.length) { best = who ? bySeat : best.filter(function (c) { return bySeat.indexOf(c) < 0; }); if (best.length === 1) return { o: best[0], sc: bestScore }; }
    }
    if (best.length > 1) {
      // Prefer something carried, then items over scenery.
      var held = best.filter(function (c) { return c.t === 'item' && S.items[c.id] === pl; });
      if (held.length === 1) return { o: held[0], sc: bestScore };
      return { amb: best, sc: bestScore };
    }
    return { o: best[0], sc: bestScore };
  }
  // ---- before the verb: politeness, questions, particles that wander
  var LEADS = [
    /^(?:please|kindly|now|just)[, ]+/,
    /^(?:can|could|would|will|may|might|should)\s+(?:you|i|we)\s+(?:please\s+)?/,
    /^(?:i|we)\s+(?:want|wish|would like|need|'d like|d like|am going|will try|try|shall try)\s+to\s+/,
    /^(?:i|we)\s+(?:will|shall|'ll)\s+/,
    /^(?:lets|let's|let us|let me)\s+/,
    /^(?:try|attempt)\s+to\s+/,
    /^(?:try and|go and|go ahead and)\s+/
  ];
  var TRAIL = /\s+(?:please|now|right now|at once|for me|if you please|thanks|thank you)$/;
  var ADVERBS = /(?:^|\s+)(?:very\s+)?(?:carefully|quickly|slowly|gently|quietly|closely|thoroughly|firmly|softly|cautiously|once more)(?=\s|$)/g;
  var SENSES = { feel: 'feel', smell: 'smell', taste: 'taste', sound: 'listen to', look: 'examine' };
  var QFORMS = [
    [/^(?:what|whats|what's)\s+(?:is\s+|are\s+)?(.+?)\s+made\s+(?:of|from|out of)$/, 'material $1'],
    [/^what\s+(?:does|do)\s+(.+?)\s+(feel|smell|taste|sound|look)\s+like$/, function (m) { return SENSES[m[2]] + ' ' + m[1]; }],
    [/^(?:what time is it|whats the time|what's the time|what is the time|what day is it|what is the date|whats the date|what's the date|what is the day)$/, 'time'],
    [/^(?:whats|what's|what is|hows|how's|how is)\s+the\s+weather(?:\s+like)?$/, 'weather'],
    [/^is\s+it\s+(?:raining|snowing|cold|windy|foggy|dark|light|night|day|warm|hot|wet)(?:\s+out(?:side)?)?$/, 'weather'],
    [/^where\s+am\s+i$/, 'look'],
    [/^(?:who|what)\s+am\s+i$/, 'examine me'],
    [/^(?:what am i holding|(?:whats|what's|what is|what have i got|what do i have) in my hands?|(?:are|is) my hands? (?:full|free|empty)|do i have (?:a|any) (?:free|spare) hands?)$/, 'hands'],
    [/^(?:what am i (?:carrying|wearing)|what do i have|what have i got|(?:whats|what's|what is) in my (?:pockets|pocket|bag))$/, 'inventory'],
    [/^(?:what should i do|what do i do|what next|what now)(?:\s+(?:here|now|next))?$/, 'hint'],
    [/^what can i do(?:\s+(?:here|now|next))?$/, 'help'],
    [/^where can i go$/, 'exits'],
    [/^(?:whats|what's|what is|what are)\s+(in|inside|on|under|behind|beneath)\s+(.+)$/, function (m) { return 'look ' + (m[1] === 'beneath' ? 'under' : m[1] === 'on' ? 'at' : m[1]) + ' ' + m[2]; }],
    [/^(?:where|wheres|where's)\s+(?:is\s+|are\s+|did\s+)?(.+?)(?:\s+go)?$/, 'find $1'],
    [/^how\s+(?:heavy|much)\s+(?:is|are|does|do)\s+(.+?)(?:\s+weigh)?$/, 'weigh $1'],
    [/^how\s+(?:big|long|tall|wide|high|deep|large|small|thick)\s+(?:is|are)\s+(.+)$/, 'measure $1'],
    [/^how\s+many\s+(.+?)(?:\s+(?:are there|is there|are here|do i have|can i see))?$/, 'count $1'],
    [/^(?:who|what)\s+(?:is|are)\s+(.+)$/, 'examine $1'],
    [/^(?:whats|what's|whos|who's)\s+(.+)$/, 'examine $1'],
    [/^(?:is|are)\s+(.+?)\s+(?:locked|open|closed|shut|heavy|alive|real|there|here|empty|full)$/, 'examine $1'],
    [/^(?:put|slip|pull)\s+(.+?)\s+on$/, 'wear $1'],
    [/^(?:take|pull|slip|get)\s+(.+?)\s+off$/, 'remove $1'],
    [/^(?:turn|switch|flick|click)\s+(.+?)\s+on$/, 'switch on $1'],
    [/^(?:turn|switch|flick|click)\s+(.+?)\s+off$/, 'switch off $1'],
    [/^pick\s+(.+?)\s+up$/, 'take $1'],
    [/^(?:turn|flip)\s+(.+?)\s+(?:over|round|around)$/, 'turn over $1'],
    [/^(?:roll)\s+(.+?)\s+up$/, 'roll up $1'],
    [/^(?:coil)\s+(.+?)\s+up$/, 'coil up $1'],
    [/^(?:tie)\s+(.+?)\s+up$/, 'tie up $1'],
    [/^(?:put|set|lay)\s+(.+?)\s+down$/, 'drop $1'],
    [/^(?:blow|put|snuff|stamp)\s+(.+?)\s+out$/, 'extinguish $1'],
    [/^(?:take|get|pull|fetch|lift)\s+(.+?)\s+(?:out of|from inside|out from)\s+(.+)$/, 'take $1 from $2'],
    [/^(?:take|get|have|want)\s+(.+?)\s+back(?:\s+from\s+.+)?$/, 'take $1'],
    [/^(?:look|peer|peek|gaze|stare)\s+out(?:side)?(?:\s+(?:of|through|at))?\s+(.+)$/, 'look through $1'],
    [/^(?:wait|rest)\s+(?:a|for a)\s+(?:moment|minute|while|bit|second)$/, 'wait']
  ];
  function tidy(t, W) {
    var was;
    t = t.replace(/[.!?]+$/, '').replace(/\s+/g, ' ').trim();
    do { was = t; for (var i = 0; i < LEADS.length; i++) t = t.replace(LEADS[i], ''); t = t.replace(TRAIL, ''); } while (t !== was && t);
    t = t.replace(ADVERBS, ' ').replace(/\s+/g, ' ').trim();
    for (var q = 0; q < QFORMS.length; q++) {
      var m = t.match(QFORMS[q][0]);
      if (m) { var to = QFORMS[q][1]; return typeof to === 'function' ? to(m) : to.replace('$1', m[1] || '').replace('$2', m[2] || ''); }
    }
    if (W && (t === 'look up' || t === 'look down')) return t === 'look up' ? 'examine sky' : 'examine floor';
    return t;
  }
  // Every word some rule of this story is keyed on: those are the story's to steer, never "corrected".
  function rawVerbs(game) {
    if (game._rv) return game._rv;
    var st = game.story, out = {};
    var put = function (e) { if (e && e.verbs) Object.keys(e.verbs).forEach(function (k) { out[k.split(':')[0]] = 1; }); };
    ['items', 'features', 'npcs', 'rooms'].forEach(function (g) { Object.keys(st[g] || {}).forEach(function (id) { put(st[g][id]); }); });
    put(st);
    return (game._rv = out);
  }
  // How far apart two words are, in slips of the finger (a swap of neighbors counts once); max + 1 if more.
  function slips(a, b, max) {
    var la = a.length, lb = b.length;
    if (Math.abs(la - lb) > max) return max + 1;
    var prev2 = null, prev = [], cur, i, j;
    for (j = 0; j <= lb; j++) prev[j] = j;
    for (i = 1; i <= la; i++) {
      cur = [i];
      var lo = i;
      for (j = 1; j <= lb; j++) {
        var d = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1));
        if (prev2 && j > 1 && a.charCodeAt(i - 1) === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === b.charCodeAt(j - 1)) d = Math.min(d, prev2[j - 2] + 1);
        cur[j] = d; if (d < lo) lo = d;
      }
      if (lo > max) return max + 1;
      prev2 = prev; prev = cur;
    }
    return prev[lb];
  }
  // In a short word only what a finger does by itself is a slip: two letters the wrong way round, or one of them twice.
  // (Another letter makes another word of it: a cat is no cap.)
  function shortSlip(w, x) {
    var i = 0; while (i < w.length && w[i] === x[i]) i++;
    if (w.length === x.length) return w[i] === x[i + 1] && w[i + 1] === x[i] && w.slice(i + 2) === x.slice(i + 2);
    return w.length === x.length + 1 && i > 0 && w[i] === w[i - 1] && w.slice(i + 1) === x.slice(i);
  }
  // The one word in `list` that `w` is plainly a slip for, or null.
  function nearest(w, list) {
    var max = w.length >= 8 ? 2 : w.length >= 5 ? 1 : 0;
    if (w.length < 3) return null;
    var best = null, bd = max + 1, tie = false;
    if (!max) bd = 2;
    for (var i = 0; i < list.length; i++) {
      var x = list[i];
      if (x === w) return null;
      if (!max) { if (x.length > 2 && shortSlip(w, x) && x !== best) { if (best) return null; best = x; } continue; }
      if (x.length < 4) continue;
      var d = slips(w, x, max);
      if (d < bd) { bd = d; best = x; tie = false; } else if (d === bd && d <= max && x !== best) tie = true;
    }
    return best && (!max || bd <= max) && !tie ? best : null;
  }
  // Somebody's name with a slip in it: of those who are here (`names`, in words) the only one it comes close to.
  function nearName(w, names) {
    if (w.length < 3 || names.indexOf(w) >= 0) return null;
    var max = w.length >= 7 ? 2 : 1, near = names.filter(function (x) { return x.length > 2 && (x[0] === w[0] || (x[0] === w[1] && x[1] === w[0])) && slips(w, x, max) <= max; });
    return near.length === 1 ? near[0] : null;
  }
  var WAY_WORDS = Object.keys(DIRW).filter(function (w) { return w.length >= 4; });
  var VERB_WORDS = VERB_LIST.filter(function (x) { return x.w.length === 1 && x.p.length >= 4; }).map(function (x) { return x.p; });
  // One object per command for these: "take the rope and the lantern" is two commands.
  var MULTI = { take: 1, drop: 1, examine: 1, read: 1, search: 1, smell: 1, feel: 1, taste: 1, listen: 1, wear: 1, remove: 1, weigh: 1, measure: 1, open: 1, close: 1, eat: 1, drink: 1, count: 1, shake: 1, clean: 1, pet: 1 };

  // What was typed becomes an event to send: { ev } — or { ui }, or { error, options }. Several commands
  // at once come back as the first, with the rest (as text) in `then`; a slip put right is in `fixed`.
  // DISTRACT, ASK … FOR, WHO OWNS and TRADE: what each says, in words, before anything is looked up
  //   distract gus with the ball (and) take the ledger · distract gus the ball take the ledger · distract with the ball
  //   ask gus for the mug · can I have the mug · ask gus who owns the mug · who owns the mug · whose mug is this
  //   trade with gus the toffees for the mug · trade the toffees for the mug with gus · trade the toffees for the mug
  var TAKE_W = '(?:take|grab|steal|pocket|swipe|nab|pinch|snatch|pick up|lift|get)';
  function dealText(t) {
    var m, x = String(t).replace(/\s*(?:->|→|=>)\s*/g, ' ').replace(/[?]+$/, '').replace(/\s+/g, ' ').trim(), who = '', q = x, z = null;
    if ((m = x.match(/^(?:ask|asking)\s+(.+?)\s+((?:who|whose)\b.*)$/))) { who = m[1]; q = m[2]; }
    if ((m = q.match(/^who\s+owns\s+(.+)$/)) || (m = q.match(/^whose\s+is\s+(.+)$/)) || (m = q.match(/^whose\s+(.+?)\s+(?:is|are)(?:\s+(?:this|that|it|these|those|they))?$/)) ||
      (m = q.match(/^who\s+(?:does|do)\s+(.+?)\s+belong\s+to$/)) || (m = q.match(/^who\s+(.+?)\s+belongs?\s+to$/)) || (m = q.match(/^who\s+is\s+the\s+owner\s+of\s+(.+)$/)) || (m = q.match(/^whose\s+(.+)$/))) z = m[1];
    if (z) return { v: 'whose', who: who, what: z };
    if (who) return null;
    if ((m = x.match(/^(?:distract|divert)\s+(.+)$/))) {
      var head = m[1], take = '', tm = head.match(new RegExp('^(.*?)\\s*,?\\s*(?:\\b(?:and|then|while|so)\\s+)*\\b' + TAKE_W + '\\s+(.+)$'));
      if (tm && tm[1]) { head = tm[1]; take = tm[2]; }
      return { v: 'distract', head: head, take: take };
    }
    if ((m = x.match(/^(?:ask|beg)\s+(?:(.+?)\s+)?for\s+(.+?)(?:\s+back)?(?:,?\s+please)?$/))) return { v: 'askfor', who: m[1] || '', what: m[2] };
    if ((m = x.match(/^(?:ask\s+(.+?)\s+(?:if|whether)\s+i\s+(?:can|could|may|might)|(?:can|could|may)\s+i)\s+(?:have|borrow|take)\s+(.+?)(?:,?\s+please)?$/))) return { v: 'askfor', who: m[1] || '', what: m[2] };
    if ((m = x.match(/^(?:trade|swap|swop|exchange|barter)\b\s*(.*)$/))) {
      var r = m[1];
      if ((m = r.match(/^with\s+(.+?)\s+for\s+(.+)$/))) return { v: 'trade', pair: m[1], want: m[2] };
      if ((m = r.match(/^(.+?)\s+for\s+(.+?)\s+with\s+(.+)$/))) return { v: 'trade', mine: m[1], want: m[2], who: m[3] };
      if ((m = r.match(/^(.+?)\s+with\s+(.+?)\s+for\s+(.+)$/))) return { v: 'trade', mine: m[1], who: m[2], want: m[3] };
      if ((m = r.match(/^(.+?)\s+for\s+(.+)$/))) return { v: 'trade', pair: m[1], want: m[2] };
      return { v: 'trade', bad: true };
    }
    return null;
  }
  // ---- said to somebody. While you stand talking to a person, a question is for them and not for the narrator:
  // "who are you", "what do you know about the log?", "leonie", "did you see anyone". What you can do stays what
  // you can do (examine, take, show, go, bye), and so does a word the story steers by. All of this only where
  // words are read: an event, once made, is played back as it was.
  var SMALL = {};
  ('who whom whose what whats when whens where wheres why whys how hows which is isnt are arent am was wasnt were werent be been being do does did dont doesnt didnt done has have had hasnt havent hadnt ' +
    'can cant could couldnt would wouldnt will wont should shall may might must me us you your yours youre youve yourself i im ive id ill my mine we our he hes his him she shes her hers it its they them their theirs ' +
    'there theres here this that thats these those the a an and or but if so not no any some each every much many more most all else even ever never still yet already again too very really quite just only also then than ' +
    'about of to in on at for with by as from into out up down over like likes tell told say says said speak talk talked know knows knew known remember recall see sees saw seen hear hears heard notice noticed think thinks ' +
    'thought believe mean means want wants get got go goes went gone come comes came make made let lets please ok okay well oh maybe perhaps exactly actually anyway sure explain describe show give ask asked').split(' ').forEach(function (w) { SMALL[w] = 1; });
  // words of a question that is open, or only about them
  var OPEN = /^(?:anything|something|everything|nothing|anyone|someone|everyone|anybody|somebody|everybody|nobody|happen|happens|happened|happening|strange|odd|unusual|suspicious|wrong|news|new|last|night|tonight|evening|today|yesterday|earlier|lately|thing|things|story|stories|help|useful|interesting|tonights)$/;
  var SELF = /^(?:name|names|called|job|work|works|working|trade|profession|living|life|lives|live|family|old|age|feel|feeling|feelings|doing|fine|alright|right|day|business|self)$/;
  var ASKING = /^(?:(?:who|whom|whose|what|when|where|why|how)(?:'?s|'?re|'?d|'?ll)?|which|is|isn't|are|aren't|was|wasn't|were|weren't|did|didn't|does|doesn't|has|hasn't|had|hadn't)\s|^(?:do|don't|have|haven't|would|wouldn't|should|shouldn't|shall|can|can't|could|couldn't|will|won't)\s+(?:you|he|she|they|it|we|there|anyone|anybody|somebody|someone|people)\s|^(?:any|anything|anyone|anybody|something|everything|tell me|show me|let me see|go on)\s|^(?:i|we)(?:'m|'ve|'d|'ll)?\s+(?:am|was|have|had|think|thought|know|knew|believe|hear|heard|saw|see|found|wonder|suppose|guess|like|love|hate|trust|mean|don't|didn't|can't|(?:want|need|would like|'d like|like) to (?:know|ask|hear|talk))\s|^(?:you|he|she|they|it|there|that)(?:'?s|'?re|'?ve|'?d|'?ll)?\s+\S+\s/;
  // what a question turns out to be about: { x: the words for it, sure: one of their subjects, or somebody by name }
  function subject(ctx, who, t, mem) {
    var st = ctx.story, W = ctx.W, all = words(t), cw = all.filter(function (w) { return !SMALL[w]; }), you = /\b(?:you|your|yours|yourself)\b/.test(t), tps = topicsOf(ctx, who, true);
    if (/\b(?:think|like|trust|hate|make|believe|mind)\s+(?:of\s+|in\s+)?(?:me|us)\b/.test(t)) return { x: 'what you think of me', sure: true };
    // (him, her, it: whoever and whatever was spoken of last)
    if (!cw.length && mem) {
      if (mem.who && mem.who.id !== who && /\b(?:he|him|his|she|her)\b/.test(t) && st.npcs[mem.who.id]) cw = words(st.npcs[mem.who.id].name);
      else if (mem.it && !you && /\b(?:it|this|that)$/.test(t) && entity(st, mem.it)) cw = words(entity(st, mem.it).name);
    }
    var hit = null, most = 0, whole = false;
    tps.forEach(function (tp) {
      var n = 0, sc = 0, lw = words(tp.label).filter(function (w) { return !ARTICLES[w]; });
      cw.forEach(function (w) {
        if (tp.words.indexOf(w) >= 0) { n++; sc += 2; }
        else if (w.length > 3 && tp.words.some(function (h) { return h.indexOf(w) === 0 || (w.indexOf(h) === 0 && h.length > 3); })) { n++; sc += 1; }
      });
      // a subject called by little words only ("how he came here") goes by the whole of them
      if (!sc && lw.length > 1 && lw.filter(function (w) { return all.indexOf(w) >= 0; }).length >= Math.max(2, lw.length * .7)) sc = 1;
      if (sc > most || (sc && sc === most && tp.fresh && !hit.fresh)) { most = sc; hit = tp; whole = n === cw.length; }
    });
    if (hit) return { x: hit.label.toLowerCase(), sure: true, whole: whole };
    // somebody else of this story, by name
    var TITLE = { mr: 1, mrs: 1, miss: 1, ms: 1, dr: 1, sir: 1, lady: 1, lord: 1, madame: 1, old: 1, young: 1, the: 1 };
    var other = Object.keys(st.npcs).filter(function (id) { return id !== who && words(st.npcs[id].name).some(function (w) { return !TITLE[w] && !SMALL[w] && w.length > 2 && cw.indexOf(w) >= 0; }); })[0];
    if (other) return { x: st.npcs[other].name.toLowerCase(), sure: true };
    var own = words(st.npcs[who].name);
    if ((you && cw.every(function (w) { return SELF.test(w); })) || (cw.length && cw.every(function (w) { return own.indexOf(w) >= 0; }))) return { x: 'you', sure: true };
    // an open question is answered with what they have not spoken of yet
    if (cw.every(function (w) { return OPEN.test(w); })) {
      var next = tps.filter(function (tp) { return tp.fresh && !tp.hidden; })[0];
      if (next) return { x: next.label.toLowerCase(), sure: true };
    }
    return { x: cw.join(' ') || t, sure: !!(W && W.loreOf && cw.length && W.loreOf(cw)) };
  }
  // The question in `low`, as an event, or null where it is none. left: what the game made of it otherwise (an error).
  function spoken(game, pl, who, raw, low, left) {
    var S = game.state, st = game.story, W = game.world, P = S.p[pl], npc = st.npcs[who];
    if (!npc || npcRoom(S, st, who) !== P.room) return null;
    var ctx = { g: game, W: W, S: S, story: st, me: pl, them: otherOf(S, pl), out: [] }, mem = game.it[pl] || {};
    var t = low.replace(/\s+/g, ' ').trim(), mark = /\?$/.test(t);
    t = t.replace(/[.!?…]+$/, '').trim();
    // their own name before it or after it, and the little words people begin with
    var own = words(npc.name).filter(function (w) { return w.length > 2 && !/^(?:the|miss|mrs|old|young)$/.test(w); }).join('|');
    if (own) t = t.replace(new RegExp('^(?:(?:mr|mrs|miss|ms|dr)\\.? )?(?:' + own + ')(?: (?:' + own + '))*, *(?=\\S)'), '').replace(new RegExp(', *(?:(?:mr|mrs|miss|ms|dr)\\.? )?(?:' + own + ')$'), '');
    t = t.replace(/^(?:(?:so|and|but|well|ok|okay|oh|um|uh|er|excuse me|please|hey)[, ]+)+(?=\S)/, '');
    var ws = t.split(' '), plain = tidy(t, W), first = ws[0].replace(/'/g, '');
    if (!left && (rawVerbs(game)[first] || DIRW[t])) return null;
    // "can you open the door" is still you, opening the door
    var deed = /^(?:can|could|will|would|won't|shall) (?:you|we|i) (?:please )?(.+)$/.exec(t);
    if (deed && !/^(?:tell|say|explain|describe|show|help|remember|recall|see|hear|think|speak|talk|ask|let|count|identify|recognize|recognise)\b/.test(deed[1]) && VERB_LIST.some(function (vl) { var dw = deed[1].split(' '); return vl.w.every(function (w, k) { return dw[k] === w; }); })) return null;
    // about yourself, the hour, the sky: not theirs to answer
    if (/^(?:time|weather|look|examine me|hands|inventory|hint|help|exits)$/.test(plain)) return null;
    var verb = VERB_LIST.some(function (vl) { return vl.w.every(function (w, k) { return ws[k] === w; }) && !(vl.p === 'i' && ws.length > 2); });
    var asks = ws.length > 1 && ASKING.test(t + ' ');
    if (!asks && !mark && !left && verb) return null;
    if (!asks && ws.length < 2 && !mark && SMALL[first] && !/^your?self$|^you$/.test(t)) return null;
    var s = subject(ctx, who, t, mem);
    if (!left) {
      if (asks || mark) {
        // what a look or a hand can tell, of a thing that is here: that is still yours to find out
        var hand = /^(?:weigh|measure|count|material|feel|smell|taste|listen to|look (?:in|inside|under|behind)) /.test(plain) || /^(?:is|are) .+ (?:locked|unlocked|open|closed|shut|heavy|empty|full)$/.test(t);
        // (and where somebody is, as far as you know: the story tells you, if it can)
        if (/^find /.test(plain) && W && W.find && !/^(?:You don’t know|Find what)/.test(W.find(W.moment(ctx), plain.slice(5)))) return null;
        if ((!s.sure || hand) && plain !== t) { var r = parse1(game, pl, plain, 1); if (r.ev && r.ev.type === 'act' && (r.ev.o || r.ev.v === 'find') && !(r.ev.o && r.ev.o.t === 'word')) return null; }
        if (!s.sure && mark && !asks && verb) return null;
      } else if (!s.sure || !s.whole) return null;   // (a bare name: only when it is one of their subjects, all of it)
    }
    mem.who = { t: 'npc', id: who }; game.it[pl] = mem;
    return { ev: { type: 'act', v: 'ask', o: { t: 'npc', id: who }, x: s.x, text: raw } };
  }
  function parse(game, pl, text, depth) {
    var raw = String(text || '').trim();
    if (!raw) return { error: '' };
    if (/^["“']/.test(raw)) return { ev: { type: 'chat', text: raw.replace(/^["“']|["”']$/g, '').trim() } };
    var low = raw.toLowerCase().replace(/[’]/g, "'");
    if (/^(say|chat|tell partner)\s+/.test(low)) return parse1(game, pl, raw, 0);
    if (game.story.keeps) {
      var kw = keepFor(game.state, game.story, { g: game, W: game.world, S: game.state, story: game.story, me: pl, them: otherOf(game.state, pl) }, low.replace(/\s+/g, ' '));
      if (kw) return { ev: { type: 'act', v: 'keep', x: kw, text: raw } };
    }
    // "can I have the mug?" is asking for it (dealText), not taking it
    if (game.world) low = low.replace(/^(?:please\s+)?(?:can|could|may|might)\s+i\s+(?:please\s+)?(?:have|borrow|take)\s+/, 'ask for ');
    depth = depth || 0;
    var W = game.world;
    if (depth < 1) {
      var parts = raw.split(/\s*;\s*|,?\s+and\s+then\s+|,?\s+then\s+/i).map(function (x) { return x.trim(); }).filter(Boolean);
      if (parts.length > 1) {
        var first = parse(game, pl, parts[0], 1);
        if (first.ev || first.ui) first.then = (first.then || []).concat(parts.slice(1, 9));
        return first;
      }
    }
    var who = game.state.p[pl].talking, word = raw, said = null;
    // talking to nobody yet, with one person here: "who are you?" is for them
    if (!who && /\b(?:you|your)\b/.test(low) && ASKING.test(low)) { var near = npcsIn(game.state, game.story, game.state.p[pl].room); if (near.length === 1) who = near[0]; }
    // "I take the lamp" is taking it (and "i", on its own, what you carry)
    if (/^i \S/.test(low) && verbOf(low.slice(2)) && !/^i (?:think|wonder|like|love|hate|mean|know|say|ask|can|do|hear|see|saw|find|found)\b/.test(low)) word = low = low.slice(2);
    if (who) {
      // "give me the key", said to somebody, is asking for it; "ok, thanks" is thanks
      var low0 = low;
      if (W) low = low.replace(/^(?:(?:can|could|will|would) you )?(?:please )?(?:give|lend|pass|hand|bring|fetch|sell) me (?:back )?/, 'ask for ');
      low = low.replace(/^(?:ok|okay|well|oh|all right|alright|right|fine|no|yes)[, ]+(?=(?:thanks|thank you|sorry|bye|goodbye|good night)\b)/, '');
      if (low !== low0) word = low;
      else if ((said = spoken(game, pl, who, raw, low))) return said;
    }
    var bare = low.replace(/[.!?]+$/, '').replace(/\s+/g, ' ').trim(), t = tidy(low, W);
    if (!t) return { error: '' };
    // Things people type to see what happens (never a word this story has a use for).
    if (W && !DIRW[bare]) {
      var eg = W.eggFor(bare, game.state, pl) || (t !== bare ? W.eggFor(t, game.state, pl) : null);
      if (eg && rawVerbs(game)[bare.split(' ')[0]]) {
        // a word this story uses: its own reading wins whenever it finds a thing of its own
        var own = bare.indexOf(' ') < 0 ? { ev: 1 } : parse1(game, pl, t === bare ? raw : t, 1), oe = own.ev && own.ev.o ? entity(game.story, own.ev.o) : null;
        if (own.ev && (own.ev === 1 || !own.ev.o || own.ev.o.t === 'npc' || (oe && !oe.w))) eg = null;
      }
      // and any plain command wins when the thing it names is right here, by name
      if (eg && bare.indexOf(' ') > 0) {
        var real = parse1(game, pl, t === bare ? raw : t, 1), re2 = real.ev && real.ev.type === 'act' && real.ev.o ? entity(game.story, real.ev.o) : null;
        if (re2 && !re2.low && real.sure >= 50 && !real.ev.x) eg = null;
      }
      if (eg) return { ev: { type: 'act', v: 'egg', x: eg, text: raw } };
    }
    var res = parse1(game, pl, t === bare ? word : t, depth);
    // no command after all, or only a word they go by themselves: then it was said to whoever you are talking to
    if (who && ((res.error && !res.options && (res.unknownVerb || /^(?:i|we|you|he|she|they|it|there|that) /.test(low))) ||
      (res.ev && res.ev.v === 'examine' && res.ev.o && res.ev.o.t === 'npc' && res.ev.o.id === who && !verbOf(bare) && words(game.story.npcs[who].name).indexOf(words(bare).filter(function (w) { return !ARTICLES[w]; })[0]) < 0))) {
      said = spoken(game, pl, who, raw, low, res); if (said) return said;
    }
    if (res.ev && res.ev.type === 'act') {
      if (who && !res.ev.o && !res.ev.x && /^(?:thank|apologize|insult|compliment)$/.test(res.ev.v)) res.ev.o = { t: 'npc', id: who };
      if (res.ev.text != null) res.ev.text = raw;
      var mem = game.it[pl] || (game.it[pl] = {});
      [res.ev.o, res.ev.o2].forEach(function (o) { if (!o) return; if (o.t === 'npc') mem.who = o; else if (o.t === 'item' || o.t === 'feat') mem.it = o; });
    }
    return res;
  }
  function parse1(game, pl, text, depth) {
    var S = game.state, st = game.story, W = game.world, P = S.p[pl];
    var ctx = { g: game, W: W, S: S, story: st, me: pl, them: otherOf(S, pl), out: [] };
    var raw = String(text || '').trim();
    if (!raw) return { error: '' };
    var t = raw.toLowerCase().replace(/[’]/g, "'").replace(/[.!?]+$/, '').trim();
    var ws = t.split(/\s+/);
    var deal = W ? dealText(t) : null;
    var m = t.match(/^(say|chat|tell partner)\s+(.+)$/);
    if (m) return { ev: { type: 'chat', text: raw.slice(raw.toLowerCase().indexOf(m[2])) } };
    if (/^(ping|signal)$/.test(t)) return { ev: { type: 'ping', what: 'here' } };
    if (/^(pass|end turn)$/.test(t)) return { ev: { type: 'pass' } };
    // Direction alone, or go/walk + direction.
    var dw = ws.length === 1 ? ws[0] : (ws.length === 2 && /^(go|walk|run|head|climb|move)$/.test(ws[0]) ? ws[1] : null);
    if (dw && DIRW[dw] && !(dw === 'enter' && ws.length > 1)) return { ev: { type: 'act', v: 'go', dir: DIRW[dw], text: raw } };
    // Verb.
    var verb = null, rest = '';
    for (var i = 0; i < VERB_LIST.length; i++) {
      var vl = VERB_LIST[i];
      if (ws.length >= vl.w.length && vl.w.every(function (w, k) { return ws[k] === w; })) { verb = vl; rest = ws.slice(vl.w.length).join(' '); break; }
    }
    var v;
    if (!verb) { v = ws[0]; rest = ws.slice(1).join(' '); }
    else v = verb.v;
    // No verb we know, and no word this story steers by: a thing's name on its own is a closer look
    // at it, and a verb with a slip in it is put right.
    if (!verb && !deal && (depth || 0) < 2 && !rawVerbs(game)[ws[0]] && !/^(say|ping|map|board|journal|hint|accuse)$/.test(ws[0])) {
      var spaced = unjoin(t), sp = null;
      if (spaced) {
        sp = parse1(game, pl, spaced, 2);
        if (sp.ev || sp.ui) return sp;
      }
      if (ws.length === 1 && (dw = nearest(ws[0], WAY_WORDS))) return { ev: { type: 'act', v: 'go', dir: DIRW[dw], text: raw }, fixed: dw };
      var whole = resolve(S, st, pl, t, ctx, null, false);
      if (whole.sc >= 40 && whole.o) return { ev: { type: 'act', v: 'examine', o: strip(whole.o), text: raw } };
      if (whole.sc >= 40 && whole.amb) return { error: 'Which do you mean: ' + listText(whole.amb.map(function (c) { return c.label; }), true) + '?', options: whole.amb.map(function (c) { return { label: c.label, insert: 'examine ' + c.label.toLowerCase() }; }) };
      var fx = nearest(ws[0], VERB_WORDS);
      if (fx) {
        var fixedText = [fx].concat(ws.slice(1)).join(' ');
        var again = parse1(game, pl, fixedText, 2);
        if (again.ev || again.ui || (again.error && !again.unknownVerb)) { again.fixed = fixedText; return again; }
      }
      if (sp) return sp;   // "pickup the lamp" when there's no lamp here says so, as "pick up" would
    }
    if (v === 'say') return { ev: { type: 'chat', text: raw.split(/\s+/).slice(verb.w.length).join(' ') } };
    if (v === 'ping') return { ev: { type: 'ping', what: 'here' } };
    if (v === 'map' || v === 'plan' || v === 'board' || v === 'journal' || v === 'hint' || v === 'accuse') return { ui: v };
    if (v === 'inventory' && !rest) return { ev: { type: 'act', v: 'inventory', text: raw } };
    if (v === 'help') return { ev: { type: 'act', v: 'help', text: raw } };
    if (W && (v === 'weather' || v === 'time' || v === 'score') && verb) return { ev: { type: 'act', v: v, text: raw } };
    if (W && v === 'find' && verb) return { ev: { type: 'act', v: 'find', x: rest, text: raw } };
    // "go to <place>" — a known room.
    if (v === 'go' || v === 'climb') {
      if (DIRW[rest]) return { ev: { type: 'act', v: 'go', dir: DIRW[rest], text: raw } };
      var rid = v === 'go' ? matchRoom(game, pl, rest) : null;
      if (rid) return { ev: { type: 'go', to: rid, text: raw } };
      if (v === 'go') {
        // Maybe the name of a feature you can enter (door, gate…): try "enter".
        var rr = resolve(S, st, pl, rest, ctx);
        if (rr.o) return { ev: { type: 'act', v: 'go', o: strip(rr.o), text: raw } };
        var wd = nearest(rest.replace(/^to (?:the )?/, ''), WAY_WORDS);
        if (wd) return { ev: { type: 'act', v: 'go', dir: DIRW[wd], text: raw }, fixed: 'go ' + wd };
        rid = matchRoom(game, pl, rest, true);
        if (rid) return { ev: { type: 'go', to: rid, text: raw }, fixed: 'go to ' + String(st.rooms[rid].name).toLowerCase() };
        return { error: 'You don’t know the way to “' + rest + '”.' };
      }
    }
    if ((v === 'look' || v === 'wait') && !rest) return { ev: { type: 'act', v: v, text: raw } };
    if (v === 'wait' && st.evening) {
      var wu = rest.replace(/^(?:until|till|til|for)\s+/, '');
      if (/^(?:something|anything|someone|somebody)\b/.test(wu)) return { ev: { type: 'act', v: 'wait', until: 'something', text: raw } };
      var wh = hourWords(S, st, wu);
      return wh ? { ev: { type: 'act', v: 'wait', until: wh, text: raw } } : { error: 'Wait until when? Try *wait until nine*, or *wait until something happens*.' };
    }
    if (v === 'bye') return { ev: { type: 'act', v: 'bye', text: raw } };
    if (v === 'release') return { ev: { type: 'act', v: 'release', text: raw } };
    // it / him / her: the last thing, the last person; a slip in a name put right; and, where the world is
    // there, a word of the room's own description with nothing behind it.
    var mem = game.it[pl] || (game.it[pl] = {}), vocab = null;
    var resolveP = function (phrase, prefer, withClues, wordOk, who) {
      var p = String(phrase || '').trim();
      var pron = /^(it|that|this|those|these|that one|this one|the same)$/.test(p) ? [mem.it] : p === 'them' ? [mem.it, mem.who] : /^(him|her)$/.test(p) ? [mem.who] : null;
      if (pron) {
        for (var k = 0; k < pron.length; k++) if (pron[k] && inScope(ctx, pron[k], 'examine')) return { o: pron[k], sc: 100 };
        return { none: true, pron: p };
      }
      var r = resolve(S, st, pl, p, ctx, prefer, withClues, who);
      if (!r.none) return r;
      // "sheets" for a sheet, "matches" for a match
      var sing = p.replace(/(?:ies|([sxz]|[cs]h)es|([^s])s)$/, function (m, a, b) { return a ? a : b ? b : 'y'; });
      var tries = [sing, /[^s]s$/.test(p) ? p.slice(0, -1) : p].filter(function (x, i, a) { return x !== p && x.length > 2 && a.indexOf(x) === i; });
      for (var ti = 0; ti < tries.length; ti++) { r = resolve(S, st, pl, tries[ti], ctx, prefer, withClues, who); if (!r.none) return r; }
      var changed = false;
      if (who) {
        // somebody is meant: the names of those who are here, and not one that somebody elsewhere goes by
        var all = Object.keys(st.npcs || {}).map(function (n) { return words(st.npcs[n].name); }).reduce(function (a, b) { return a.concat(b); }, []), here = [];
        scope(S, st, pl, ctx, false).forEach(function (c) { if (c.t === 'npc' || c.t === 'partner') c.names.forEach(function (nm) { nm.forEach(function (x) { if (here.indexOf(x) < 0) here.push(x); }); }); });
        var ws1 = p.split(/\s+/).map(function (w) { var n = all.indexOf(w) >= 0 ? null : nearName(w, here); if (n) changed = true; return n || w; }).join(' ');
        if (changed) { r = resolve(S, st, pl, ws1, ctx, prefer, withClues, who); if (!r.none && !r.amb) { r.fixed = ws1; return r; } changed = false; }
      }
      var ws2 = p.split(/\s+/).map(function (w) {
        if (w.length < 3 || ARTICLES[w] || PREPS.indexOf(w) >= 0 || (W && W.knows(w))) return w;
        if (!vocab) { vocab = []; scope(S, st, pl, ctx, true).forEach(function (c) { c.names.forEach(function (nm) { nm.forEach(function (x) { if (vocab.indexOf(x) < 0) vocab.push(x); }); }); }); }
        var n = nearest(w, vocab);
        if (n) { changed = true; return n; }
        return w;
      });
      if (changed) { r = resolve(S, st, pl, ws2.join(' '), ctx, prefer, withClues, who); if (!r.none) { r.fixed = ws2.join(' '); return r; } }
      if (wordOk && W) { var wd = W.wordHere(S, pl, p); if (wd) return { o: { t: 'word', id: wd }, sc: 1 }; }
      return { none: true };
    };
    if (deal) { var dr = dealParse(deal); if (dr) return dr; }
    function dealParse(d) {
      var npcOf = function (p) { if (!p) return null; var r = resolveP(p); return r.o && r.o.t === 'npc' ? strip(r.o) : false; };
      var held = function (c) { return c.t === 'item' && S.items[c.id] === pl; }; held.held = true;
      var notHeld = function (c) { return c.t === 'item' && S.items[c.id] !== pl; };
      var thingOf = function (p, pref) { var r = resolveP(p, pref); if (r.amb) return { amb: r.amb }; return r.o && (r.o.t === 'item' || r.o.t === 'feat') ? strip(r.o) : r.o && r.o.t === 'npc' ? { npc: r.o } : null; };
      var which = function (amb) { return { error: 'Which do you mean: ' + listText(amb.map(function (c) { return c.label; }), true) + '?' }; };
      // a person and a thing run together: "gus the toffees"
      var split2 = function (str) { var w = str.split(' '); for (var k = 1; k < w.length; k++) { var a = npcOf(w.slice(0, k).join(' ')); if (a) return [a, w.slice(k).join(' ')]; } return [null, str]; };
      var ev, a, b, mm;
      if (d.v === 'whose') {
        a = d.who ? npcOf(d.who) : null;
        if (a === false) return { error: notHere(d.who) };
        b = thingOf(d.what.replace(/\s+(?:here|there)$/, ''));
        if (b && b.amb) return which(b.amb);
        if (b && b.npc) return { error: 'Nobody owns ' + st.npcs[b.npc.id].name + '.' };
        // "who owns the inkwell" with no inkwell about
        if (!b) return { error: /^(?:this|that|it|these|those|them)$/.test(d.what) ? 'Whose is what? Name the thing.' : notHere(d.what.replace(/\s+(?:here|there)$/, '').replace(/^(?:the|a|an|this|that|these|those)\s+/, '')) };
        return { ev: { type: 'act', v: 'whose', o: a, o2: b, text: raw } };
      }
      if (d.v === 'askfor') {
        a = d.who ? npcOf(d.who) : null;
        if (a === false) return /\babout\b/.test(d.who) ? null : { error: notHere(d.who) };
        b = thingOf(d.what, notHeld);
        if (b && b.amb) return which(b.amb);
        // "ask for help": an ordinary question; "ask gus for the pliers", with no pliers about: not here
        if (!b || b.npc) return !b && a && /^(?:the|a|an|that|this|those|these|his|her|their|my|your|some)\s+/.test(d.what) && !/\b(?:time|way|help|directions?|advice|name|truth|news|hand|favou?r|word|moment|minute|chance)$/.test(d.what)
          ? { error: notHere(d.what.replace(/^(?:the|a|an|that|this|those|these|his|her|their|my|your|some)\s+/, '')) }
          : !b && a && (depth || 0) < 2 ? parse1(game, pl, 'ask ' + d.who + ' about ' + d.what, (depth || 0) + 1) : null;
        return { ev: { type: 'act', v: 'askfor', o: a, o2: b, text: raw } };
      }
      if (d.v === 'distract') {
        var head = d.head, y = '';
        if ((mm = head.match(/^(?:everyone|everybody|all of them|them all|them|the room|the lot of them|people)\b\s*(?:with\s+)?(.*)$/))) { a = null; y = mm[1]; }
        else if ((mm = head.match(/^with\s+(.+)$/))) { a = null; y = mm[1]; }
        else if ((mm = head.match(/^(.+?)\s+(?:with|using|by showing|by showing them)\s+(.+)$/)) && npcOf(mm[1])) { a = npcOf(mm[1]); y = mm[2]; }
        else if (npcOf(head)) { a = npcOf(head); y = ''; }
        else { var sp = split2(head); a = sp[0]; y = a ? sp[1] : head; }
        if (mm && mm[1] && !a && /\bwith\b/.test(head) && npcOf(mm[1]) === false && !/^(everyone|everybody|them|with)\b/.test(head)) return { error: notHere(mm[1]) };
        ev = { type: 'act', v: 'distract', o: a || null, text: raw };
        // a joke, the weather, a bit of gossip: words, not things (the sky is not the weather)
        var talky = /^(?:a |an |the |some |a bit of |a little )?(?:jokes?|stor(?:y|ies)|tale|chat|chatter|small talk|gossip|news|questions?|compliments?|flattery|song|tune|trick|noise|cough|sneeze|shout|weather|wave|waving)$/.test(y);
        if (y && talky) ev.x = y.replace(/^(?:a bit of|a little)\s+/, '');
        else if (y) {
          b = thingOf(y); if (b && b.amb) return which(b.amb);
          if (b && !b.npc) ev.o2 = b;
          else {
            // a word for a thing that is not here, and nothing anyone here would talk about: say so now, before any taking
            var spoke = /^(?:talk(?:ing)?|a chat|chat|a word|a question|questions|news|a story|stories|gossip|the subject)\b/.test(y);
            var whom = a ? [a.id] : npcsIn(S, st, P.room);
            if (!spoke && W.hasTopic && !whom.some(function (n) { return W.hasTopic(n, y); }) && !/^(?:something|anything|a look|look|point|pointing|window|the window)$/.test(y))
              return { error: 'You don’t see any ' + y.replace(/^(?:the|a|an|some|my|your|his|her)\s+/, '') + ' here to distract anyone with.' };
            ev.x = y;
          }
        }
        var out = { ev: ev };
        if (d.take) out.then = ['take ' + d.take];
        return out;
      }
      if (d.v === 'trade') {
        if (d.bad) return { error: 'Trade what for what? Say what you would give and what you want: trade the toffees for the mug, with Gus.' };
        var mine = d.mine, who = d.who || '';
        if (d.pair != null) { var sp2 = split2(d.pair); a = sp2[0]; mine = sp2[1]; } else { a = who ? npcOf(who) : null; if (a === false) return { error: notHere(who) }; }
        var y2 = thingOf(mine, held), w2 = thingOf(d.want, notHeld);
        if (y2 && y2.amb) return which(y2.amb);
        if (w2 && w2.amb) return which(w2.amb);
        if (!y2 || y2.npc) return { error: notHere(mine) };
        if (!w2 || w2.npc) return { error: w2 && w2.npc ? 'People are not for trading.' : notHere(d.want) };
        return { ev: { type: 'act', v: 'trade', o: a || null, o2: w2, o3: y2, text: raw } };
      }
      return null;
    }
    // ask [npc] about topic
    if (v === 'ask') {
      // "ask Rune for the pencil": something of the world's they are holding
      var mf = W ? rest.match(/^(.*?)\s*\bfor\s+(.+?)(?:\s+back)?$/) : null;
      if (mf) { var rf = resolve(S, st, pl, mf[2], ctx); if (rf.o && rf.o.t === 'item' && String(S.items[rf.o.id]).indexOf('npc:') === 0) return { ev: { type: 'act', v: 'take', o: strip(rf.o), text: raw } }; }
      var aboutVerb = verb && verb.w.length > 1;
      var mm = aboutVerb ? [null, '', rest] : (rest.match(/^(.*?)\s*about\s+(.+)$/) || (rest.indexOf('about ') === 0 ? [null, '', rest.slice(6)] : null));
      var who = mm ? mm[1] : '', what = mm ? mm[2] : rest;
      var o = null;
      if (who) { var r1 = resolveP(who); if (r1.o && r1.o.t === 'npc') o = strip(r1.o); else what = rest; }
      // "ask Ignatius who let down the iron": whom, and then the question itself
      var mq = mm ? null : rest.match(/^(.+?)[,:]?\s+((?:who|whom|whose|what|when|where|why|how|which|if|whether|did|does|is|was|were|are|can|could)\b.+)$/);
      if (mq) { var rq = resolve(S, st, pl, mq[1], ctx, null, false, true); if (rq.o && rq.o.t === 'npc') return { ev: { type: 'act', v: 'ask', o: strip(rq.o), x: mq[2], text: raw } }; }
      if (!o && !mm) { var r2 = resolve(S, st, pl, rest, ctx); if (r2.o && r2.o.t === 'npc') return { ev: { type: 'act', v: 'talk', o: strip(r2.o), text: raw } }; }
      return { ev: { type: 'act', v: 'ask', o: o, x: what, text: raw } };
    }
    // "take all", "drop everything"
    if ((v === 'take' || v === 'drop') && (depth || 0) < 2 && /^(all|everything|it all|the lot|all of it|all of them|all the things)$/.test(rest)) {
      var ids = v === 'take'
        ? visibleItems(S, st, P.room, ctx).filter(function (id) { var it = st.items[id]; return it.take !== false && !(W ? W.isScenery(S, id) : it.scenery); })
        : Object.keys(S.items).filter(function (id) { return S.items[id] === pl && st.items[id] && st.items[id].w; });
      if (!ids.length) return { error: v === 'take' ? 'There is nothing lying about here to pick up.' : 'You are carrying nothing you could just put down.' };
      var cmds = ids.slice(0, 8).map(function (id) { return v + ' ' + st.items[id].name.toLowerCase(); });
      var r0 = parse1(game, pl, cmds[0], 2);
      if (r0.ev) r0.then = cmds.slice(1);
      return r0;
    }
    // "take the rope and the lantern": one command each (unless that is the name of one thing)
    if (verb && MULTI[v] && (depth || 0) < 2 && /,|\sand\s/.test(rest)) {
      var one = resolve(S, st, pl, rest, ctx, null, false);
      if (!(one.sc >= 40)) {
        var ps = rest.split(/\s*,\s*(?:and\s+)?|\s+and\s+/).map(function (x) { return x.trim(); }).filter(Boolean);
        if (ps.length > 1) {
          var cm = ps.slice(0, 8).map(function (x) { return verb.p + ' ' + x; });
          var r3 = parse1(game, pl, cm[0], 2);
          if (r3.ev) r3.then = cm.slice(1);
          return r3;
        }
      }
    }
    // Two-object patterns.
    var o1p = rest, o2p = '', prep = '';
    // "read the letter from the archive": one thing, called by its whole name
    var whole1 = ONE_THING[v] && PREPS.some(function (p) { return rest.indexOf(' ' + p + ' ') > 0; }) ? resolve(S, st, pl, rest, ctx, null, v === 'examine' || v === 'read') : null;
    if (!(whole1 && whole1.o && whole1.sc >= 90)) for (var pi = 0; pi < PREPS.length; pi++) {
      var re = new RegExp('^(.+?)\\s+' + PREPS[pi] + '\\s+(.+)$');
      var mp = rest.match(re);
      if (mp && (v !== 'talk' || PREPS[pi] !== 'to') && !(v === 'look' && pi === 0)) { o1p = mp[1]; o2p = mp[2]; prep = PREPS[pi]; break; }
    }
    if (v === 'talk' && /^(to|with)\s+/.test(rest)) { o1p = rest.replace(/^(to|with)\s+/, ''); o2p = ''; }
    if (v === 'set' && o2p) {
      var tgt = resolveP(o1p);
      return tgt.o ? { ev: { type: 'act', v: 'set', o: strip(tgt.o), x: o2p, text: raw } } : { error: 'Set what?' };
    }
    // "give X Y" / "show X Y" without a preposition: try splitting.
    if ((v === 'give' || v === 'show') && !o2p) {
      var sw = o1p.split(' ');
      for (var cut = 1; cut < sw.length; cut++) {
        var a = resolveP(sw.slice(0, cut).join(' ')), b = resolveP(sw.slice(cut).join(' '));
        if (a.o && b.o && (a.o.t === 'npc' || a.o.t === 'partner')) { o1p = sw.slice(cut).join(' '); o2p = sw.slice(0, cut).join(' '); break; }
      }
    }
    var ev = { type: 'act', v: v, text: raw }, fixed = null;
    // nothing here by that name: a person you know of is somewhere else
    function notHere(w) {
      var q = String(w).toLowerCase().replace(/^(the|a|an|my|your|old|young|mr|mrs|miss|ms|dr)\.?\s+/, '').trim();
      // the bag on the screen is what you carry, not a bag you have
      if (/^(bag|backpack|rucksack|satchel|knapsack|haversack|kitbag|holdall|sack)$/.test(q)) return 'You have no ' + q + ' to put things in. Small things go in your pockets; anything bigger takes a hand, and you have two.';
      for (var nid in st.npcs) {
        var n = st.npcs[nid], names = (String(n.name || '') + ',' + String(n.nouns || '')).toLowerCase().split(',').map(function (x) { return x.trim(); });
        String(n.name || '').toLowerCase().split(/\s+/).forEach(function (x) { if (x.length > 2) names.push(x); });
        if (names.indexOf(q) >= 0 && npcRoom(S, st, nid) !== S.p[pl].room) return n.name + ' isn’t here.';
      }
      return 'You don’t see any “' + String(w).replace(/^(?:the|a|an|some)\s+/i, '') + '” here.';
    }
    if (o1p) {
      if (v === 'look' && !o2p && DIRW[o1p]) return { ev: { type: 'act', v: 'look', text: raw } };
      var clueOk = v === 'examine' || v === 'read' || v === 'show' || v === 'play';
      var pref = HANDY[v] ? function (c) { return c.t === 'item' && S.items[c.id] === pl; }
        : v === 'take' ? function (c) { return c.t === 'item' && S.items[c.id] !== pl; }
        : ATTEND[v] ? function () { return false; } : null;
      if (pref && HANDY[v]) pref.held = true;
      if (ATTEND[v]) pref.place = true;
      var res = resolveP(o1p, pref, clueOk, !!verb && v !== 'talk' && v !== 'give' && v !== 'show' && v !== 'send' && v !== 'go', v === 'talk' || v === 'watch' || v === 'follow' || v === 'ask');
      if (res.amb) return { error: 'Which do you mean: ' + listText(res.amb.map(function (c) { return c.label; }), true) + '?', options: res.amb.map(function (c) { return { label: c.label, insert: raw.replace(new RegExp(o1p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'), c.label.toLowerCase()) }; }) };
      if (res.none) {
        if (res.pron) return { error: 'You’ll have to say what you mean by “' + res.pron + '”.' };
        if (v === 'examine' || v === 'look') {
          var rid2 = matchRoom(game, pl, o1p);
          if (rid2 === S.p[pl].room) return { ev: { type: 'act', v: 'look', text: raw } };
        }
        if (verb == null) return { error: 'I don’t know the word “' + ws[0] + '”.', unknownVerb: true };
        return { error: notHere(o1p) };
      }
      if (res.fixed) fixed = res.fixed;
      ev.o = strip(res.o);
      var sure = res.sc || 0;
    }
    if (o2p) {
      var res2 = resolveP(o2p, null, false, false, v === 'give' || v === 'show' || v === 'send');
      if (res2.amb) return { error: 'Which do you mean: ' + listText(res2.amb.map(function (c) { return c.label; }), true) + '?' };
      if (res2.none) {
        if (res2.pron) return { error: 'You’ll have to say what you mean by “' + res2.pron + '”.' };
        if (v === 'put' || v === 'use' || v === 'give' || v === 'show' || v === 'combine' || v === 'unlock') return { error: notHere(o2p) };
        ev.x = o2p;
      } else { ev.o2 = strip(res2.o); if (res2.fixed) fixed = (fixed ? fixed + ', ' : '') + res2.fixed; }
      if (prep) ev.prep = prep;
    }
    // a word only the story knows (its own verbs: breathe, curtsy), said on its own
    if (!verb && !ev.o && !rest && game.story.verbs && game.story.verbs[v]) return { ev: { type: 'act', v: v, text: raw } };
    if (!verb && !ev.o) return { error: 'I don’t know how to “' + raw + '”.', unknownVerb: true };
    if (v === 'give' && ev.o && ev.o2 && (ev.o.t === 'npc' || ev.o.t === 'partner') && ev.o2.t === 'item') { var tmp = ev.o; ev.o = ev.o2; ev.o2 = tmp; }
    if (v === 'talk' && ev.o && ev.o.t !== 'npc' && ev.o.t !== 'partner') return { error: 'You can’t talk to that.' };
    return fixed ? { ev: ev, fixed: fixed } : { ev: ev, sure: sure };
  }
  function strip(c) { return { t: c.t, id: c.id }; }
  // the command a text begins with, if it begins with one
  function verbOf(t) { var ws = t.split(' '); return VERB_LIST.filter(function (vl) { return vl.w.every(function (w, k) { return ws[k] === w; }); })[0] || null; }
  // loose: a word of a known place's name may have a slip in it
  function matchRoom(game, pl, phrase, loose) {
    var S = game.state, st = game.story, ws0 = words(phrase).filter(function (w) { return !ARTICLES[w]; });
    if (!ws0.length) return null;
    var best = null, bs = 0;
    // the places you can see the way to from here count as known, though you haven't been in
    var next = {}, far = {}, ctx = { g: game, W: game.world, S: S, story: st, me: pl, them: otherOf(S, pl) };
    exitsOf(S, st, S.p[pl].room, ctx).forEach(function (x) { next[x.to] = 1; });
    // (and for three or four, who have a whole house between them, those you have passed the door of)
    if (S.lanes) Object.keys(S.p[pl].seen).forEach(function (r) { if (st.rooms[r]) exitsOf(S, st, r, ctx).forEach(function (x) { far[x.to] = 1; }); });
    for (var rid in st.rooms) {
      if (!ofMine(S, st, pl, rid)) continue;
      var rm = st.rooms[rid], seenRm = known(S, st, rid, pl);
      var full = words(rm.name).filter(function (w) { return !ARTICLES[w]; });
      var nm = words(rm.name + ' ' + (rm.nouns || '') + (S.lanes && rm.short ? ' ' + rm.short : '')).filter(function (w) { return !ARTICLES[w]; });
      var ws = spread(spread(ws0, full), nm);
      if (loose) { if (!seenRm && !next[rid] && !far[rid]) continue; ws = ws.map(function (w) { return nm.indexOf(w) >= 0 ? w : nearest(w, nm) || w; }); }
      var s = 0;
      if (full.join(' ') === ws.join(' ') || full.join('') === ws0.join('')) s = 100;
      else if (ws.every(function (w) { return nm.indexOf(w) >= 0; })) s = 40 + ws.length;
      // (of two offices: the one that is called just that, then the one you have been in, then the one next door)
      if (S.lanes && s) {
        if (s < 90 && rm.short && words(rm.short).join(' ') === ws.join(' ')) s = 90;
        var near = S.p[pl].seen[rid] ? 20 : next[rid] ? 15 : seenRm ? 10 : far[rid] ? 5 : 0;
        s = near || s >= 100 ? s + near : 0;
      }
      else if (s && seenRm) s += 20;
      else if (s && next[rid]) s += 10;
      else if (s && s < 100) s = 0;   // an unseen place farther off only by its full name
      if (s > bs) { bs = s; best = rid; }
    }
    return best;
  }

  // ---------------------------------------------------------------- clock
  var WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function hm(t) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '')); return m ? (+m[1]) * 60 + (+m[2]) : null; }
  function isoDate(d) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || '')); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null; }
  // (pl: whose clock; the players of a story may be in different years: date: { A: '1893-12-31', B: … })
  function clockOf(S, st, pl) {
    var c = (st.chapters || [])[S.ch] || {}, start = hm(c.clock), day0 = isoDate(pick(c.date, pl || 'A'));
    var out = { time: null, day: null, date: null, label: pick(c.sub, pl || 'A') || '', dateText: null };
    if (start == null && day0 == null) return out;
    var mins = 0;
    if (start != null) {
      var step = +c.step || (st.clock && +st.clock.step) || 1;
      mins = Math.max(0, ((S.tick || 0) - (S.chTick || 0)) * step);
      var until = hm(c.until);
      if (until != null) { var span = until - start; if (span < 0) span += 1440; mins = Math.min(mins, span); }
      var t = start + mins;
      out.time = ('0' + Math.floor(t / 60) % 24).slice(-2) + ':' + ('0' + t % 60).slice(-2);
      mins = t;
    }
    if (day0 != null) {
      var d = new Date(day0 + Math.floor(mins / 1440) * 86400000);
      out.date = d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2);
      out.day = WEEKDAYS[d.getUTCDay()];
      out.dateText = out.day + ', ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCDate();
    }
    return out;
  }

  // The chapter's clock in minutes (past 1440 after midnight), and an hour of the day on it.
  function minsOf(S, st) {
    var c = (st.chapters || [])[S.ch] || {}, start = hm(c.clock); if (start == null) return null;
    var m = Math.max(0, ((S.tick || 0) - (S.chTick || 0)) * stepOf(S, st)), until = hm(c.until);
    if (until != null) { var span = until - start; if (span <= 0) span += 1440; m = Math.min(m, span); }
    return start + m;
  }
  function minsAt(S, st, at) {
    var c = (st.chapters || [])[S.ch] || {}, start = hm(c.clock), m = hm(at); if (start == null || m == null) return null;
    return m < start ? m + 1440 : m;
  }
  function stepOf(S, st) { var c = (st.chapters || [])[S.ch] || {}; return +c.step || (st.clock && +st.clock.step) || 1; }
  function setClock(S, st, at) {
    var now = minsOf(S, st), to = minsAt(S, st, at); if (now == null || to == null || to <= now) return false;
    S.chTick = (S.chTick || 0) - Math.ceil((to - now) / stepOf(S, st));
    return true;
  }
  // "9", "9:30", "half past nine", "quarter to ten", "midnight": an hour on the evening's clock, or null
  var HOURS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
  function hourWords(S, st, text) {
    var t = String(text || '').toLowerCase().replace(/[^a-z0-9: ]+/g, ' ').replace(/\b(about|around|it is|its|it s|o clock|oclock|pm|p m|am|a m|the clock says|at)\b/g, ' ').replace(/\s+/g, ' ').trim();
    if (/^midnight$/.test(t)) t = '12';
    var m, h = null, min = 0, hr = function (w) { return HOURS[w] || (/^\d{1,2}$/.test(w) ? +w : null); };
    if ((m = /^(half|quarter|\d{1,2}|ten|five|twenty)(?: minutes)? (past|to|before|after) ([a-z0-9]+)$/.exec(t))) {
      min = m[1] === 'half' ? 30 : m[1] === 'quarter' ? 15 : m[1] === 'twenty' ? 20 : HOURS[m[1]] || +m[1]; h = hr(m[3]);
      if (h != null && /to|before/.test(m[2])) { h -= 1; min = 60 - min; }
    } else if ((m = /^([a-z0-9]+):(\d{2})$/.exec(t)) || (m = /^([a-z]+|\d{1,2}) (\d{2})$/.exec(t))) { h = hr(m[1]); min = +m[2]; }
    else if ((m = /^([a-z]+|\d{1,2}) (thirty|fifteen|forty|twenty|ten)$/.exec(t))) { h = hr(m[1]); min = { thirty: 30, fifteen: 15, forty: 40, twenty: 20, ten: 10 }[m[2]]; }
    else h = hr(t);
    if (h == null || h > 24 || min > 59) return null;
    // an hour said plainly is the next one the clock will show: "nine" at seven in the evening is 21:00
    var now = minsOf(S, st), best = null; if (now == null) return null;
    var c = (st.chapters || [])[S.ch] || {}, from = hm(c.clock), end = st.evening ? hm(c.until || st.evening.end) : null, gone = null;
    if (end != null && end <= from) end += 1440;
    [h * 60 + min, h * 60 + min + 720, h * 60 + min + 1440, h * 60 + min + 2160].forEach(function (x) {
      if (end != null && x >= from && x <= now) gone = x;
      if (x > now && x - now <= 720 && (end == null || x <= end) && (best == null || x < best)) best = x;
    });
    // an hour of this evening that has gone by is that hour (waiting for it says so), not tomorrow's
    if (best == null) best = gone;
    return best == null ? null : ('0' + Math.floor(best / 60) % 24).slice(-2) + ':' + ('0' + best % 60).slice(-2);
  }
  // Waiting, in a story with an evening (story.evening): the clock moves on a step at a time, what
  // falls due happens, people come and go, and the wait is over when the hour comes, or as soon as
  // something happens where you are.
  function waitFor(ctx, until) {
    var S = ctx.S, st = ctx.story, me = ctx.me, ev = st.evening || {}, to = until && until !== 'something' ? minsAt(S, st, until) : null;
    var now = minsOf(S, st), step = stepOf(S, st), lead = until ? (ev.waitLong || 'You wait.') : (ev.waitText || pick(st.waitText, me) || 'You wait a moment.');
    if (to != null && to <= now) { sys(ctx, 'That hour has gone by.'); ctx.ok = false; return; }
    say(ctx, lead);
    var goal = to != null ? to : until ? now + 720 : now + step, n = 0;
    while (minsOf(S, st) < goal && n++ < 400 && !S.ended) {
      var from = ctx.out.length, before = ctx.g._npcSnapshot(), ch = S.ch, tick0 = S.chTick;
      S.chTick = (S.chTick || 0) - 1;
      if (minsOf(S, st) === now && n > 1) { S.chTick = tick0; break; }   // the chapter's clock has stopped (its `until`)
      runTriggers(ctx);
      if (S.ch !== ch || ctx.chTicked) return;
      ctx.g._npcMoves(before, ctx, ctx);
      ctx.npcNow = ctx.g._npcSnapshot();
      now = minsOf(S, st);
      // told an hour, you sit through people coming and going; told "something", anybody will do
      var news = ctx.out.slice(from).some(function (m) { return m.to === me && (m.k === 'narr' || m.k === 'npc' || m.k === 'sys' || (m.k === 'move' && to == null)); });
      if (news) return;
    }
  }

  // ---------------------------------------------------------------- suggestions & view
  var SUGGEST_VERBS = ['look', 'examine', 'take', 'talk to', 'ask about', 'show', 'give', 'send', 'use', 'open', 'read', 'search', 'go', 'hold', 'let go', 'watch', 'push', 'pull', 'turn', 'put', 'ring', 'listen', 'combine', 'knock', 'drop', 'inventory', 'hint', 'help', 'wait', 'unlock', 'climb', 'light', 'wind', 'set', 'play', 'write', 'solve', 'bye',
    'smell', 'feel', 'taste', 'weigh', 'measure', 'wear', 'take off', 'find', 'shake', 'throw', 'dig', 'eat', 'drink', 'sit on', 'close', 'thank', 'count', 'weather', 'time', 'score',
    'distract', 'trade', 'ask for', 'who owns'];
  function suggest(game, pl, text) {
    var S = game.state, st = game.story, ctx = { g: game, W: game.world, S: S, story: st, me: pl, them: otherOf(S, pl) };
    var raw = String(text || ''), low = raw.toLowerCase().replace(/^\s+/, '');
    if (/\s/.test(low)) low = unjoin(low) || low;   // "goto " reads as "go to "
    var endsSpace = /\s$/.test(low);
    var ws = low.trim().split(/\s+/).filter(Boolean);
    var out = [];
    var add = function (label, insert, kind) { if (out.length < 12 && !out.some(function (x) { return x.insert === insert; })) out.push({ label: label, insert: insert, kind: kind || 'word' }); };
    if (!ws.length) return chips(game, pl);
    // a question begun to somebody: what they can tell of, by the words that matter in it
    if (S.p[pl].talking && ws.length > 1 && ASKING.test(low.replace(/[’]/g, "'") + ' ')) {
      var asked = ws.map(function (w) { return w.replace(/[^a-z0-9]/g, ''); }).filter(function (w, i) { return w && (!SMALL[w] || (!endsSpace && i === ws.length - 1)); });
      var lastW = asked[asked.length - 1];
      if (lastW) topicsOf(ctx, S.p[pl].talking, lastW.length >= 2).forEach(function (tp) {
        if (out.length < 6 && tp.words.some(function (w) { return w.indexOf(lastW) === 0 && !ARTICLES[w] && !SMALL[w]; })) add(tp.label, 'ask about ' + tp.label.toLowerCase(), 'topic');
      });
      return out;
    }
    // DISTRACT, TRADE, WHO OWNS (dealText): whom, with what, and what you are after
    if (game.world && (/^(distract|trade|swap)$/.test(ws[0]) || (ws[0] === 'who' && ws[1] === 'owns')) && (ws.length > (ws[0] === 'who' ? 2 : 1) || endsSpace)) {
      var dsc = scope(S, st, pl, ctx), dpart = endsSpace ? '' : ws[ws.length - 1], dhead = (endsSpace ? ws : ws.slice(0, -1)).join(' ') + ' ';
      var rest = ws.slice(1).join(' ') + (endsSpace ? ' ' : '');
      var fits = function (c) { var l = c.label.toLowerCase(); return !dpart || l.indexOf(dpart) === 0 || l.split(' ').some(function (w) { return w.indexOf(dpart) === 0; }); };
      var held = function (c) { return c.t === 'item' && S.items[c.id] === pl; };
      // things in the room, the world's furniture only once you start to name it
      var lying = function (c) { return (c.t === 'item' || c.t === 'feat') && !c.far && S.items[c.id] !== pl && (!c.w || !!dpart || (c.t === 'item' && !game.world.isScenery(S, c.id))); };
      var put = function (c, tail) { if (fits(c)) add(c.label, dhead + c.label.toLowerCase() + (tail || ''), c.t); };
      if (ws[0] === 'who') dsc.filter(function (c) { return lying(c) || held(c); }).forEach(function (c) { put(c); });
      else if (ws[0] === 'distract') {
        if (/\b(?:take|grab|pocket|steal|nick|swipe)\s/.test(rest)) dsc.filter(function (c) { return lying(c) && c.t === 'item'; }).forEach(function (c) { put(c); });
        else if (/\bwith\s/.test(rest)) {
          dsc.filter(function (c) { return held(c) || lying(c); }).forEach(function (c) { put(c, ' and take '); });
          ['a joke', 'a story', 'the weather'].forEach(function (x) { if (!dpart || x.indexOf(dpart) >= 0) add(x, dhead + x + ' and take ', 'word'); });
        } else {
          dsc.filter(function (c) { return c.t === 'npc' && !c.far; }).forEach(function (c) { if (fits(c)) add(c.label, 'distract ' + c.label.toLowerCase() + ' with ', 'npc'); });
          if (!dpart || 'everyone'.indexOf(dpart) === 0) add('everyone', 'distract everyone with ', 'npc');
        }
      } else if (/\bfor\s/.test(rest)) dsc.filter(function (c) { return lying(c) && c.t === 'item'; }).forEach(function (c) { put(c); });
      else dsc.filter(held).forEach(function (c) { put(c, ' for '); });
      return out;
    }
    // Completing the verb.
    var verbMatch = null;
    for (var i = 0; i < VERB_LIST.length; i++) {
      var vl = VERB_LIST[i];
      if (ws.length >= vl.w.length && vl.w.every(function (w, k) { return ws[k] === w; }) && (ws.length > vl.w.length || endsSpace)) { verbMatch = vl; break; }
    }
    if (!verbMatch) {
      var part = low.trim();
      // Mid-conversation, a couple of letters are enough to find a subject, even one they don't volunteer.
      var who = S.p[pl].talking;
      if (who && part.length >= 2) topicsOf(ctx, who, true).forEach(function (tp) {
        if (out.length < 4 && topicTyped(tp, part)) add(tp.label, 'ask about ' + tp.label.toLowerCase(), 'topic');
      });
      SUGGEST_VERBS.forEach(function (v) { if (v.indexOf(part) === 0 && v !== part) add(v, v + ' ', 'verb'); });
      if (part.length >= 4) {
        var pj = part.replace(/-/g, '');
        if (JOINED[pj]) add(JOINED[pj], JOINED[pj] + ' ', 'verb');
        for (var jk in JOINED) if (jk.indexOf(pj) === 0 && out.length < 6) add(JOINED[jk], JOINED[jk] + ' ', 'verb');
      }
      Object.keys(DIRW).forEach(function (d) { if (d.length > 2 && d.indexOf(part) === 0 && d !== part) add(d, d, 'dir'); });
      // Any other word for a verb is completed too ("gr" finds "grab"), after the plain ones.
      if (part.length >= 2 && out.length < 6) {
        var seenV = {};
        out.forEach(function (x) { if (x.kind === 'verb') seenV[x.label] = 1; });
        VERB_LIST.forEach(function (vl) {
          if (out.length >= 8 || vl.p.indexOf(part) !== 0 || vl.p === part || seenV[vl.p] || vl.p.length < 3) return;
          if (/^(inventory|help|hint|map|board|journal|score|exits|weather|time|egg|ping|accuse|say)$/.test(vl.v) && vl.p !== vl.v) return;
          seenV[vl.p] = 1; add(vl.p, vl.p + ' ', 'verb');
        });
      }
      return out;
    }
    var v = verbMatch.v;
    var restWords = ws.slice(verbMatch.w.length);
    var partial = endsSpace ? '' : (restWords.pop() || '');
    var prefix = verbMatch.w.join(' ') + ' ' + restWords.join(' ') + (restWords.length ? ' ' : '');
    var P = S.p[pl];
    var lastPrep = restWords.filter(function (w) { return PREPS.indexOf(w) >= 0; }).pop();
    // ask … about <topic>
    if (v === 'ask' && (lastPrep === 'about' || P.talking)) {
      var nid = P.talking || (npcsIn(S, st, P.room)[0]);
      // What they don't volunteer is still completed, once you have started to type it.
      if (nid) {
        var ai = restWords.lastIndexOf('about'), typed = (ai >= 0 ? restWords.slice(ai + 1) : []).concat(partial ? [partial] : []).filter(function (w) { return !ARTICLES[w]; }).join(' ');
        var head = lastPrep === 'about' ? verbMatch.w.concat(restWords.slice(0, ai + 1)).join(' ') + ' ' : 'ask about ';
        topicsOf(ctx, nid, typed.length >= 2).forEach(function (tp) {
          var l = tp.label.toLowerCase();
          if (tp.hidden && !topicTyped(tp, typed)) return;
          if (!typed || l.indexOf(typed) >= 0 || topicTyped(tp, typed)) add(tp.label, head + l, 'topic');
        });
      }
      return out;
    }
    if (v === 'go') {
      exitsOf(S, st, P.room, ctx).forEach(function (x) { var d = DIRN[x.dir]; if (!partial || d.indexOf(partial) === 0 || x.name.toLowerCase().indexOf(partial) >= 0) add(d + (x.known ? ' · ' + x.name : ''), 'go ' + d, 'dir'); });
      for (var rid in st.rooms) if (known(S, st, rid, pl) && rid !== P.room && partial && st.rooms[rid].name.toLowerCase().indexOf(partial) >= 0) add(st.rooms[rid].name, 'go to ' + st.rooms[rid].name.toLowerCase(), 'place');
      return out;
    }
    var sc = scope(S, st, pl, ctx);
    var want = function (c) {
      if (c.far) return v === 'examine' || v === 'read';
      if (v === 'talk' || v === 'watch' || v === 'ask') return c.t === 'npc';
      if (v === 'take') return c.t === 'item' && S.items[c.id] !== pl;
      if (v === 'drop' || v === 'send') return c.t === 'item' && S.items[c.id] === pl;
      if ((v === 'give' || v === 'show') && !lastPrep) return c.t === 'item' && S.items[c.id] === pl;
      if ((v === 'give' || v === 'show') && lastPrep) return c.t === 'npc' || c.t === 'partner';
      return c.t !== 'partner';
    };
    // What you look at, open or push is more often in front of you than in your pocket: the room's
    // things first, then your own, then what your partner holds. What is done with a thing in hand
    // (drop, give, use, eat …) keeps the order it has.
    // (what you put down yourself comes after the room's other things: you put it down for a reason)
    var mine = function (c) { var L = c.t === 'item' && S.w && S.w.left && S.w.left[c.id]; return c.far ? 3 : c.t === 'item' && S.items[c.id] === pl ? 2 : L && L.pl === pl && S.items[c.id] === 'room:' + P.room ? 1 : 0; };
    if (!HANDY[v] && !IN_HAND[v]) sc = sc.map(function (c, i) { return { c: c, i: i }; }).sort(function (a, b) { return mine(a.c) - mine(b.c) || a.i - b.i; }).map(function (x) { return x.c; });
    // where a thing is, for the game to tint it by: 'mine' (on you, bags and all), 'theirs' (your partner's), 'here'
    var whose = function (c) {
      if (c.t !== 'item') return null;
      var at = S.items[c.id];
      if (at === pl || (W && typeof at === 'string' && at.indexOf('in:') === 0 && W.reach(S, pl, c.id) === 'me')) return 'mine';
      return keeperOf(S, pl, c.id) ? 'theirs' : 'here';
    };
    var W = game.world;
    sc.filter(want).forEach(function (c) {
      var lab = c.label.toLowerCase();
      // The furniture of the world is offered once you start to name it, not before.
      if (c.w && !partial && !(c.t === 'item' && !game.world.isScenery(S, c.id))) return;
      if (!partial || lab.indexOf(partial) === 0 || lab.split(' ').some(function (w) { return w.indexOf(partial) === 0; })) {
        var n0 = out.length;
        add(c.label, prefix + lab + (((v === 'give' || v === 'show') && !lastPrep) ? (v === 'give' ? ' to ' : ' to ') : (v === 'use' || v === 'put' || v === 'combine') && !lastPrep ? ' ' : ''), c.t);
        if (out.length > n0 && whose(c)) out[n0].at = whose(c);
      }
    });
    if ((v === 'use' || v === 'put' || v === 'combine' || v === 'unlock') && restWords.length && !lastPrep && !partial) {
      ['on', 'in', 'with'].forEach(function (p) { add(p, prefix + p + ' ', 'prep'); });
    }
    return out;
  }
  // Quick actions for an empty prompt.
  // What doing a thing's puzzle is called, and the command for it: null when it has none, or it is done.
  // (`any`: a story's own thing too, for a thing's menu; the room's chips keep to the world's)
  function puzzleAct(game, id, any) {
    var S = game.state, st = game.story, it = st.items[id], t = it && it.w && game.world ? game.world.thing(id) : null, pid = t && t.o && t.o.puzzle, own = false;
    // a story's own thing that opens a puzzle when worked (the Gazette's crossword: solve, fill, turn)
    if (!pid && any && it && it.verbs) {
      Object.keys(it.verbs).some(function (k) {
        return [].concat(it.verbs[k]).some(function (r) { var m = r && typeof r.do === 'string' && /(?:^|\s)puzzle:([\w-]+)/.exec(r.do); if (m && !r.if) { pid = m[1]; own = true; } return !!pid; });
      });
    }
    var pz = pid && st.puzzles && st.puzzles[pid];
    if (!pz || S.solved[pid]) return null;
    var spec = pz.spec || (pz.specs && pz.specs[0] && pz.specs[0].spec) || {};
    var nm = (t ? t.name : it.name).toLowerCase();
    if (spec.kind === 'crossword') return ['Do the crossword', own ? 'solve ' + nm : 'do the crossword'];
    return ['Try ' + String(pz.title || 'the puzzle').replace(/^\w/, function (ch) { return ch.toLowerCase(); }), 'solve ' + nm];
  }
  function chips(game, pl) {
    var S = game.state, st = game.story, ctx = { g: game, W: game.world, S: S, story: st, me: pl, them: otherOf(S, pl) }, P = S.p[pl];
    var out = [];
    var add = function (label, insert, kind, send) { if (out.length < 14) out.push({ label: label, insert: insert, kind: kind, send: !!send }); };
    if (P.talking && npcRoom(S, st, P.talking) === P.room) {
      // what you have not asked yet comes first; what you have, after it, in the order it had
      var tps = topicsOf(ctx, P.talking);
      tps.filter(function (tp) { return tp.fresh; }).concat(tps.filter(function (tp) { return !tp.fresh; })).forEach(function (tp) { add(tp.label, 'ask about ' + tp.label.toLowerCase(), tp.fresh ? 'topic' : 'topic-old', true); });
      add('Show…', 'show ', 'verb');
      add('Goodbye', 'bye', 'verb', true);
      return out;
    }
    add('Look', 'look', 'verb', true);
    npcsIn(S, st, P.room).forEach(function (id) { add('Talk to ' + st.npcs[id].name, 'talk to ' + st.npcs[id].name.toLowerCase(), 'npc', true); });
    // what you put down yourself is offered back last: likely as not, you put it down to be rid of it
    var leftBy = function (id) { var L = S.w && S.w.left && S.w.left[id]; return !!L && L.pl === pl; };
    var takeChip = function (id) { var it = st.items[id]; if (it.take !== false && !(game.world ? game.world.isScenery(S, id) : it.scenery)) add('Take ' + it.name, 'take ' + it.name.toLowerCase(), 'item', true); };
    visibleItems(S, st, P.room, ctx).filter(function (id) { return !leftBy(id); }).forEach(takeChip);
    roomFeatures(S, st, P.room, ctx).forEach(function (id) { var f = st.features[id]; if (f.chip !== false) add(f.chipLabel || ('Examine ' + f.name), f.chipCmd || ('examine ' + f.name.toLowerCase()), 'feat', true); });
    // a puzzle on a thing here (the crossword in a newspaper): a chip for it, until it is done
    visibleItems(S, st, P.room, ctx).forEach(function (id) { var a = puzzleAct(game, id); if (a) add(a[0], a[1], 'feat', true); });
    exitsOf(S, st, P.room, ctx).forEach(function (x) { add(cap(dirWord(x.dir)) + (x.known ? ' · ' + x.name : ''), x.dir, 'dir', true); });
    visibleItems(S, st, P.room, ctx).filter(leftBy).forEach(takeChip);
    if (P.hold) add('Let go', 'let go', 'verb', true);
    return out;
  }
  // Everything the UI needs about one player's situation.
  function view(game, pl) {
    var S = game.state, st = game.story, o = otherOf(S, pl), ctx = { g: game, W: game.world, S: S, story: st, me: pl, them: o }, P = S.p[pl], Q = S.p[o];
    var goals = (st.goals || []).filter(function (gl) { return (!gl.if || cond(ctx, gl.if)); }).map(function (gl) { return { id: gl.id, text: fmt(ctx, pick(gl.text, pl) || ''), done: !!gl.done && cond(ctx, gl.done) }; });
    var out = {
      me: pl, them: o, room: P.room, roomName: st.rooms[P.room].name, area: st.rooms[P.room].area,
      ch: S.ch, chapter: (st.chapters || [])[S.ch] || null,
      items: Object.keys(S.items).filter(function (id) { return S.items[id] === pl; }),
      partnerItems: Object.keys(S.items).filter(function (id) { return S.items[id] === o; }),
      roomItems: visibleItems(S, st, P.room, ctx).filter(function (id) { return !(game.world && st.items[id].w && game.world.isScenery(S, id)); }),
      features: roomFeatures(S, st, P.room, ctx).filter(function (id) { return !st.features[id].w; }), npcs: npcsIn(S, st, P.room),
      exits: exitsOf(S, st, P.room, ctx), talking: P.talking, watching: P.watching, hold: P.hold,
      topics: P.talking ? topicsOf(ctx, P.talking) : [],
      partner: { name: Q.name, room: Q.room, roomName: st.rooms[Q.room] ? st.rooms[Q.room].name : '', joined: Q.joined, talking: Q.talking, hold: Q.hold, same: Q.room === P.room },
      name: P.name, goals: goals, ended: S.ended, solo: !!S.solo, turn: S.mode === 'turns' ? { mine: S.turn === pl, left: S.turnLeft, who: S.p[S.turn].name } : null,
      notes: Object.keys((S.notes[pl]) || {}).sort(function (a, b) { return S.notes[pl][a] - S.notes[pl][b]; }),
      // the open world: weather, footing, what you can carry, tools in hand, what people think of you
      world: game.world ? game.world.view(S, pl) : null
    };
    if (S.lanes) {
      // everyone else, in the order of their seats: { lane, name, role, room, roomName, joined, talking, hold, same, co, items }
      out.others = rest(S, pl).map(function (x) {
        var q = S.p[x], sq = seatOf(st, x);
        return {
          lane: x, name: q.name, role: sq.role || '', room: q.room, roomName: st.rooms[q.room] ? st.rooms[q.room].name : '', mine: ofMine(S, st, pl, q.room),
          joined: q.joined, talking: q.talking, hold: q.hold, same: q.joined && q.room === P.room, co: q.co || null,
          items: Object.keys(S.items).filter(function (id) { return S.items[id] === x; })
        };
      });
      out.lanes = S.lanes.slice();
      out.gather = gathering(ctx);
    }
    return out;
  }
  // What everyone has to have done before the story goes on (story.gather: [{ id, if, flag, label, hint }], the first
  // that is on): { id, label, hint, done: [lanes], left: [lanes] }; left includes the seats nobody has taken.
  function gathering(ctx) {
    var S = ctx.S, g = (ctx.story.gather || []).filter(function (x) { return !x.if || cond(ctx, x.if); })[0];
    if (!g) return null;
    var done = S.lanes.filter(function (x) { return S.p[x].joined && !!S.pf[x][g.flag]; });
    return { id: g.id, label: fmt(ctx, pick(g.label, ctx.me) || ''), hint: g.hint ? fmt(ctx, pick(g.hint, ctx.me) || '') : '', done: done, left: S.lanes.filter(function (x) { return done.indexOf(x) < 0; }) };
  }
  // Map: rooms seen by either player, with exits between them.
  function mapData(game, pl) {
    var S = game.state, st = game.story, rooms = [], links = [], o = otherOf(S, pl), ctx = { g: game, W: game.world, S: S, story: st, me: pl, them: o };
    var known = function (r) { return here4(S).some(function (x) { return !!S.p[x].seen[r]; }) && ofMine(S, st, pl, r); };
    for (var rid in st.rooms) {
      var rm = st.rooms[rid];
      if (!known(rid) || !rm.pos) continue;
      rooms.push({ id: rid, name: rm.name, short: rm.short || rm.name, pos: rm.pos, area: rm.area, npcs: npcsIn(S, st, rid) });
      DIR_ORDER.forEach(function (d) {
        var x = rm.exits && rm.exits[d]; if (!x) return;
        var to = typeof x === 'string' ? x : x.to;
        if (typeof x !== 'string' && (x.noMap || (x.hidden && condS(S, st, ctx, x.hidden)))) return;
        if (rid < to || !(st.rooms[to].exits && Object.keys(st.rooms[to].exits).some(function (k) { var y = st.rooms[to].exits[k]; return (typeof y === 'string' ? y : y.to) === rid; }))) {
          links.push({ a: rid, b: to, d: d, known: known(to) });
          // (between three or four, who may be on either side of it: a way that’s shut just now, if both ends of it are known)
          if (S.lanes && typeof x !== 'string' && x.if && known(to) && !condS(S, st, ctx, x.if)) links[links.length - 1].shut = true;
        }
      });
    }
    var out = { rooms: rooms, links: links, me: S.p[pl].room, them: S.p[o].joined ? S.p[o].room : null, area: st.rooms[S.p[pl].room].area };
    if (S.lanes) out.who = others(S, pl).filter(function (x) { return ofMine(S, st, pl, S.p[x].room); }).map(function (x) { return { lane: x, name: S.p[x].name, room: S.p[x].room }; });
    return out;
  }
  function stats(game) {
    var S = game.state;
    var out = {}, names = {};
    lanes(S).forEach(function (x) { out[x] = S.p[x].st; names[x] = S.p[x].name; });
    return Object.assign(out, { names: names, ms: (S.endT || S.t) - S.startT, solved: S.solved, clues: S.clues, accuse: S.accuse, choice: S.choice });
  }

  Game.prototype.parse = function (pl, text) { return parse(this, pl, text, 0); };
  Game.prototype.suggest = function (pl, text) { return suggest(this, pl, text); };
  Game.prototype.chips = function (pl) { return chips(this, pl); };
  Game.prototype.puzzleAct = function (id) { return puzzleAct(this, id, true); };
  // how many things there are to ask a person that you have not asked yet
  Game.prototype.fresh = function (pl, npc) {
    return topicsOf({ g: this, W: this.world, S: this.state, story: this.story, me: pl, them: otherOf(this.state, pl) }, npc).filter(function (t) { return t.fresh; }).length;
  };
  Game.prototype.view = function (pl) { return view(this, pl); };
  // Everything a player could handle right now: [{ t: 'item' | 'feat', id, label, w }] (w: the world's own; 2 = the room itself).
  Game.prototype.things = function (pl) {
    var ctx = { g: this, W: this.world, S: this.state, story: this.story, me: pl, them: otherOf(this.state, pl) };
    return scope(this.state, this.story, pl, ctx).filter(function (x) { return (x.t === 'item' || x.t === 'feat') && !x.far; }).map(function (x) { return { t: x.t, id: x.id, label: x.label, w: x.w || 0 }; });
  };
  Game.prototype.map = function (pl) { return mapData(this, pl); };
  Game.prototype.plan = function (pl, room) { return planData(this, pl, room); };
  Game.prototype.around = function (pl) { return planData(this, pl, null, true); };
  // The in-game time: the chapter's starting clock plus a few minutes per world-changing action.
  Game.prototype.clock = function (pl) { return clockOf(this.state, this.story, pl); };
  Game.prototype.stats = function () { return stats(this); };
  Game.prototype.path = function (pl, to) { return pathTo(this.state, this.story, pl, to); };
  Game.prototype.cond = function (pl, c) { return condS(this.state, this.story, { g: this, S: this.state, story: this.story, me: pl, them: otherOf(this.state, pl) }, c); };
  Game.prototype.msgsFor = function (pl) { return this.log.filter(function (m) { return m.to === pl; }); };
  // Pick a per-player puzzle spec: puzzle.spec, or the first of puzzle.specs whose `if` holds.
  // Words, pieces, cards and notes in a spec may carry an `if`: only what you know (or have) by now is on the table.
  Game.prototype.puzzleSpec = function (pl, pid) {
    var self = this, pz = this.story.puzzles[pid], sp = null; if (!pz) return null;
    if (pz.specs) {
      for (var i = 0; i < pz.specs.length && !sp; i++) if (!pz.specs[i].if || this.cond(pl, pz.specs[i].if)) sp = pz.specs[i].spec;
    }
    sp = sp || pz.spec;
    if (!sp) return sp;
    if (sp.kept) sp = keptIn(this.state, sp);
    ['words', 'pieces', 'notes'].forEach(function (k) {
      var list = sp[k];
      if (!Array.isArray(list) || !list.some(function (x) { return x && x.if; })) return;
      var c = {}; for (var q in sp) c[q] = sp[q];
      c[k] = list.filter(function (x) { return !x || !x.if || self.cond(pl, x.if); });
      sp = c;
    });
    return sp;
  };
  // What you know enough to work out, and have not: [puzzle ids], the newest first.
  Game.prototype.theories = function () {
    var S = this.state, T = S.theory || {};
    return Object.keys(T).filter(function (id) { return !S.solved[id]; }).sort(function (a, b) { return T[b] - T[a]; });
  };
  // The evening of a story that has one (story.evening): the hours it runs, the hour now, and what
  // you know of it so far: { from, to, now, step, events: [{ id, at, to, label, room, past, on }] } (minutes).
  Game.prototype.evening = function (pl) {
    var S = this.state, st = this.story, ev = st.evening, self = this, now = ev ? minsOf(S, st) : null;
    if (now == null) return null;
    var c = (st.chapters || [])[S.ch] || {}, from = hm(c.clock), to = hm(c.until || ev.end || '24:00'); if (to <= from) to += 1440;
    return {
      from: from, to: to, now: now, step: stepOf(S, st),
      events: arr(ev.events).filter(function (e) { return !e.if || self.cond(pl, e.if); }).map(function (e) {
        var a = minsAt(S, st, e.at), b = e.to ? minsAt(S, st, e.to) : null;
        return { id: e.id, at: a, to: b, label: e.label, room: e.room || null, hour: e.at, past: b == null ? a < now : b <= now, on: b != null ? a <= now && now < b : a === now };
      }).sort(function (x, y) { return x.at - y.at; })
    };
  };
  Game.prototype.npcRoom = function (id) { return npcRoom(this.state, this.story, id); };

  // ---------------------------------------------------------------- story checks (used by tests)
  function lint(story) {
    var errs = [];
    var R = story.rooms, I = story.items, F = story.features || {}, N = story.npcs || {}, C = story.clues || {}, Pz = story.puzzles || {};
    if (story.ui && story.ui.partnerWords && !Array.isArray(story.ui.partnerWords)) errs.push('ui.partnerWords: a list of words');
    var condTok = function (where, c) {
      if (!c || typeof c !== 'string') return;
      c.trim().split(/\s+/).forEach(function (t) {
        t.split('|').forEach(function (x) {
          x = x.replace(/^!/, '');
          var m = x.match(/^(has|thas|held|gone):(.+)$/); if (m && !I[m[2]]) errs.push(where + ': unknown item ' + m[2]);
          m = x.match(/^(in|tin|seen|meseen):(.+)$/); if (m && !R[m[2]]) errs.push(where + ': unknown room ' + m[2]);
          m = x.match(/^(talking|ttalking|watching|here):(.+)$/); if (m && !N[m[2]]) errs.push(where + ': unknown npc ' + m[2]);
          m = x.match(/^(?:solved|theory):(.+)$/); if (m && !Pz[m[1]]) errs.push(where + ': unknown puzzle ' + m[1]);
          if (/^clock\b/.test(x) && !/^clock(>=|<=|!=|=|<|>)\d{1,2}:\d{2}$/.test(x)) errs.push(where + ': bad clock ' + x);
          m = x.match(/^[A-D]\.((?:in|has|meseen|talking|watching|here):.+)$/); if (m) condTok(where, m[1]);
          m = x.match(/^clue:(.+)$/); if (m && !C[m[1]]) errs.push(where + ': unknown clue ' + m[1]);
          m = x.match(/^kept:(.+)$/); if (m && !(story.keeps && story.keeps[m[1]])) errs.push(where + ': nothing keeps ' + m[1]);
          m = x.match(/^at:([^:]+):(.+)$/); if (m && (!I[m[1]] || !R[m[2]])) errs.push(where + ': bad at ' + x);
          m = x.match(/^npc:([^:]+):(.+)$/); if (m && (!N[m[1]] || (m[2] !== 'none' && !R[m[2]]))) errs.push(where + ': bad npc ' + x);
        });
      });
    };
    var actTok = function (where, a) {
      if (!a || typeof a !== 'string') return;
      a.trim().split(/\s+/).forEach(function (t) {
        var ci = t.indexOf(':'), k = ci < 0 ? t : t.slice(0, ci), v = ci < 0 ? '' : t.slice(ci + 1), p = v.split(':');
        if (['give', 'tgive', 'take', 'remove'].indexOf(k) >= 0 && !I[v]) errs.push(where + ': unknown item ' + v);
        if (k === 'place' && (!I[p[0]] || (p[1] && !R[p[1]]))) errs.push(where + ': bad place ' + t);
        if (['go', 'tgo', 'bothgo'].indexOf(k) >= 0 && !R[v]) errs.push(where + ': unknown room ' + v);
        if (k === 'npc' && (!N[p[0]] || (p[1] !== 'none' && !R[p[1]]))) errs.push(where + ': bad npc move ' + t);
        if (k === 'clue' && !C[v]) errs.push(where + ': unknown clue ' + v);
        if (k === 'until' && hm(v) == null) errs.push(where + ': bad hour ' + t);
        if ((k === 'puzzle' || k === 'tpuzzle' || k === 'solve' || k === 'theory') && !Pz[v]) errs.push(where + ': unknown puzzle ' + v);
        if ((k === 'note' || k === 'tnote' || k === 'bnote') && !(story.notes && story.notes[v])) errs.push(where + ': unknown note ' + v);
        if (k === 'hold' && !(story.holds && story.holds[p[0]])) errs.push(where + ': unknown hold ' + v);
        if (k === 'run' && !(story.scripts && story.scripts[v])) errs.push(where + ': unknown script ' + v);
        if (['set', 'clr', 'pset', 'pclr', 'tset', 'bset', 'give', 'tgive', 'take', 'remove', 'place', 'go', 'tgo', 'bothgo', 'npc', 'npcfree', 'ch', 'clue', 'puzzle', 'tpuzzle', 'count', 'counts', 'wear', 'unwear', 'body', 'sfx', 'bsfx', 'note', 'tnote', 'bnote', 'hold', 'unhold', 'solve', 'theory', 'until', 'rewind', 'end', 'stoptalk', 'halt', 'fire', 'run', 'hand', 'notefor', 'tally', 'att', 'reveal', 'bclr', 'lset', 'lclr', 'move'].indexOf(k) < 0) errs.push(where + ': unknown action ' + t);
        if (k === 'hand' && (lanesOf(story).indexOf(p[0]) < 0 || !I[p[1]])) errs.push(where + ': bad hand ' + t);
        if (k === 'notefor' && (lanesOf(story).indexOf(p[0]) < 0 || !(story.notes && story.notes[p[1]]))) errs.push(where + ': bad notefor ' + t);
        if ((k === 'lset' || k === 'lclr') && (lanesOf(story).indexOf(p[0]) < 0 || p.length < 2)) errs.push(where + ': bad ' + t);
        if (k === 'move' && (lanesOf(story).indexOf(p[0]) < 0 || !R[p[1]])) errs.push(where + ': bad move ' + t);
        if (k === 'tally' && p.length < 2) errs.push(where + ': bad tally ' + t);
      });
    };
    var walk = function (where, rules) {
      if (!rules || typeof rules === 'string' || typeof rules === 'function') return;
      arr(rules).forEach(function (r, i) {
        if (!r || typeof r !== 'object') return;
        condTok(where + '[' + i + '].if', r.if); actTok(where + '[' + i + '].do', r.do);
        if (r.then) walk(where + '.then', r.then);
        ['say', 'all', 'them', 'see'].forEach(function (k) {
          var s = r[k]; var list = s && typeof s === 'object' && !Array.isArray(s) ? Object.keys(s).map(function (x) { return s[x]; }) : arr(s);
          list.forEach(function (txt) { String(txt).split('\n').forEach(function (line) { var m = line.match(/^@([a-z0-9_]+):/); if (m && !N[m[1]]) errs.push(where + ': unknown speaker ' + m[1]); }); });
        });
      });
    };
    Object.keys(R).forEach(function (rid) {
      var r = R[rid];
      if (!r.name) errs.push('room ' + rid + ': no name');
      Object.keys(r.exits || {}).forEach(function (d) {
        var x = r.exits[d]; var to = typeof x === 'string' ? x : x && x.to;
        if (!DIRN[d]) errs.push('room ' + rid + ': bad dir ' + d);
        if (!R[to]) errs.push('room ' + rid + ': exit ' + d + ' to unknown ' + to);
        if (x && typeof x === 'object') { condTok('room ' + rid + ' exit ' + d, x.if); walk('room ' + rid + ' exit ' + d + ' fail', x.fail); }
      });
      arr(r.items).forEach(function (id) { if (!I[id]) errs.push('room ' + rid + ': unknown item ' + id); });
      ['enter', 'first', 'search', 'listen', 'smell', 'noexit'].forEach(function (k) { walk('room ' + rid + '.' + k, r[k]); });
      if (Array.isArray(r.desc)) walk('room ' + rid + '.desc', r.desc);
      Object.keys(r.verbs || {}).forEach(function (v) { walk('room ' + rid + '.verbs.' + v, r.verbs[v]); });
    });
    Object.keys(I).forEach(function (id) {
      var it = I[id];
      if (!it.name) errs.push('item ' + id + ': no name');
      walk('item ' + id + '.desc', it.desc); walk('item ' + id + '.take', it.take);
      Object.keys(it.verbs || {}).forEach(function (v) { walk('item ' + id + '.verbs.' + v, it.verbs[v]); });
      Object.keys(it.combine || {}).forEach(function (o) { if (!I[o]) errs.push('item ' + id + ': combine with unknown ' + o); walk('item ' + id + '.combine.' + o, it.combine[o]); });
      if (it.clue && !C[it.clue]) errs.push('item ' + id + ': unknown clue ' + it.clue);
      condTok('item ' + id + '.hidden', it.hidden);
    });
    Object.keys(F).forEach(function (id) {
      var f = F[id];
      arr(f.room).forEach(function (r) { if (!R[r]) errs.push('feature ' + id + ': unknown room ' + r); });
      condTok('feature ' + id + '.if', f.if);
      walk('feature ' + id + '.desc', f.desc);
      Object.keys(f.verbs || {}).forEach(function (v) { walk('feature ' + id + '.verbs.' + v, f.verbs[v]); });
      if (f.clue && !C[f.clue]) errs.push('feature ' + id + ': unknown clue ' + f.clue);
    });
    Object.keys(N).forEach(function (id) {
      var n = N[id];
      arr(n.loc).forEach(function (l) { if (typeof l === 'string') { if (!R[l]) errs.push('npc ' + id + ': loc ' + l); } else { condTok('npc ' + id + '.loc', l.if); if (l.room && !R[l.room]) errs.push('npc ' + id + ': loc ' + l.room); } });
      walk('npc ' + id + '.greet', n.greet);
      Object.keys(n.topics || {}).forEach(function (k) { var tp = n.topics[k]; condTok('npc ' + id + '.topic ' + k, tp.if); walk('npc ' + id + '.topic ' + k, tp.rules || tp); });
      Object.keys(n.shows || {}).forEach(function (k) { if (k !== '*' && !I[k] && !C[k]) errs.push('npc ' + id + ': shows unknown ' + k); walk('npc ' + id + '.shows ' + k, n.shows[k]); });
      Object.keys(n.gives || {}).forEach(function (k) { if (k !== '*' && !I[k]) errs.push('npc ' + id + ': gives unknown ' + k); walk('npc ' + id + '.gives ' + k, n.gives[k]); });
    });
    Object.keys(Pz).forEach(function (id) { var p = Pz[id]; condTok('puzzle ' + id + '.can', p.can); walk('puzzle ' + id + '.solve', p.solve); (p.specs || []).forEach(function (x, i) { condTok('puzzle ' + id + '.specs[' + i + ']', x.if); }); });
    Object.keys(N).forEach(function (id) { Object.keys(N[id].verbs || {}).forEach(function (v) { walk('npc ' + id + '.verbs.' + v, N[id].verbs[v]); }); if (N[id].talk) condTok('npc ' + id + '.talk', N[id].talk.if); walk('npc ' + id + '.bye', N[id].bye); });
    Object.keys(story.verbs || {}).forEach(function (v) { walk('verbs.' + v, story.verbs[v]); });
    walk('onStart', story.onStart); walk('onJoin', story.onJoin);
    if (story.accuse) { condTok('accuse.if', story.accuse.if); arr(story.accuse.suspects).forEach(function (sid) { if (!N[sid]) errs.push('accuse: unknown suspect ' + sid); }); }
    if (story.choices) condTok('choices.if', story.choices.if);
    if (story.chat) { condTok('chat.if', story.chat.if); condTok('chat.hear', story.chat.hear); walk('chat.no', story.chat.no); }
    Object.keys(story.keeps || {}).forEach(function (k) { var q = story.keeps[k]; condTok('keeps.' + k, q.if); ['no', 'short', 'rules'].forEach(function (x) { walk('keeps.' + k + '.' + x, q[x]); }); walk('keeps.' + k, [q]); if (!arr(q.verbs).length) errs.push('keeps.' + k + ': no verbs'); });
    (story.chapters || []).forEach(function (c, i) { walk('chapter ' + i + '.intro', [{ say: c.intro }]); });
    (story.triggers || []).forEach(function (t) { condTok('trigger ' + t.id, t.if); actTok('trigger ' + t.id, t.do); walk('trigger ' + t.id, [{ say: t.say, all: t.all, them: t.them }]); });
    Object.keys(story.holds || {}).forEach(function (h) { var g = story.holds[h]; actTok('hold ' + h, g.do); condTok('hold ' + h, g.if); walk('hold ' + h, [{ all: g.all, say: g.say, them: g.them }]); walk('hold ' + h + '.no', g.no); if (g.actor && g.parts && g.parts.indexOf(g.actor) < 0) errs.push('hold ' + h + ': actor not a part'); });
    var holdRef = function (where, a) { if (typeof a !== 'string') return; a.split(/\s+/).forEach(function (t) { var m = t.match(/^hold:([^:]+):(.+)$/); if (m && story.holds && story.holds[m[1]] && story.holds[m[1]].parts && story.holds[m[1]].parts.indexOf(m[2]) < 0) errs.push(where + ': unknown hold part ' + t); }); };
    var walkHolds = function (where, rules) { if (!rules || typeof rules !== 'object') return; arr(rules).forEach(function (r) { if (r && typeof r === 'object') { holdRef(where, r.do); if (r.then) walkHolds(where, r.then); } }); };
    Object.keys(F).forEach(function (id) { Object.keys(F[id].verbs || {}).forEach(function (v) { walkHolds('feature ' + id + '.verbs.' + v, F[id].verbs[v]); }); });
    Object.keys(R).forEach(function (id) { Object.keys(R[id].verbs || {}).forEach(function (v) { walkHolds('room ' + id + '.verbs.' + v, R[id].verbs[v]); }); });
    (story.hints || []).forEach(function (h) { condTok('hint ' + h.id, h.if); });
    (story.goals || []).forEach(function (g) { condTok('goal ' + g.id, g.if); condTok('goal ' + g.id + '.done', g.done); });
    Object.keys(story.scripts || {}).forEach(function (s) { walk('script ' + s, story.scripts[s]); });
    if (story.players != null && [1, 2, 3, 4].indexOf(story.players) < 0) errs.push('players must be 1 to 4');
    if (playersOf(story) > 2) lanesOf(story).forEach(function (pl) {
      var seat = seatOf(story, pl);
      if (!seat.role || !seat.line) errs.push('seats.' + pl + ': needs a role and a line');
      if (!story.start || !R[story.start[pl]]) errs.push('start.' + pl + ': unknown room');
      arr(story.startItems && story.startItems[pl]).forEach(function (id) { if (!I[id]) errs.push('startItems.' + pl + ': unknown item ' + id); });
    });
    (story.gather || []).forEach(function (g, i) { condTok('gather ' + (g.id || i), g.if); if (!g.id || !g.flag || !g.label) errs.push('gather ' + (g.id || i) + ': needs an id, a flag and a label'); });
    Object.keys(R).forEach(function (rid) { arr(R[rid].of).forEach(function (pl) { if (lanesOf(story).indexOf(pl) < 0) errs.push('room ' + rid + ': of unknown player ' + pl); }); });
    if (isSolo(story)) {
      // Nobody else will ever join a solo story: nothing may need a second pair of hands.
      if (story.holds && Object.keys(story.holds).length) errs.push('solo story: holds need two players');
      if (story.start && story.start.B && !R[story.start.B]) errs.push('start.B: unknown room');
    }
    if (story.bot && !(story.bot.rules && story.bot.rules.length)) errs.push('bot: no rules');
    [['item', I], ['feature', F]].forEach(function (x) {
      Object.keys(x[1]).forEach(function (id) {
        arr(x[1][id].docEnd).forEach(function (w) { if (JSON.stringify(x[1][id]).indexOf(JSON.stringify('\n' + w).slice(1, -1)) < 0) errs.push(x[0] + ' ' + id + ': no line begins with its docEnd, ' + w); });
      });
    });
    if (story.evening) arr(story.evening.events).forEach(function (e, i) {
      var w = 'evening ' + (e.id || i);
      if (!e.id || !e.label) errs.push(w + ': needs an id and a label');
      if (hm(e.at) == null || (e.to != null && hm(e.to) == null)) errs.push(w + ': bad hour');
      if (e.room && !R[e.room]) errs.push(w + ': unknown room ' + e.room);
      condTok(w, e.if);
    });
    return errs;
  }

  var api = {
    Game: Game, order: order, isOrder: isOrder, lint: lint, DIRN: DIRN, DIRW: DIRW, words: words, OTHER: OTHER,
    lanes: lanesOf, seat: seatOf, players: playersOf, isSolo: isSolo, verbs: VERB_SRC, free: FREE, docOf: docOf, here: here, unmark: unmark, MARK: MARK, LIST: LIST, sayMarks: sayMarks, SAY_MARK: SAY_MARK,
    _cond: condS, _npcRoom: npcRoom, _clock: clockOf
  };
  // The case board's geometry and sanitizers, for keepers-board.js and the tools.
  api.board = { BOX: BOX, SCALE: BSCALE, FREE: BFREE, W: BOARD_W, GAP: BGAP, EV_MAX: BEV_MAX, boxOf: boxOf, fit: boxFit, box: boardBox, kind: cardKind, free: boardFree, sketch: cleanSketch, stroke: cleanStroke, text: cleanText };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.__KeepersEngine = api;
})(typeof window !== 'undefined' ? window : null);
