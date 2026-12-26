/* Midnight at the Meridian — a story for the Keepers engine (story id 'meridian').
 *
 * SPOILERS: this file contains the whole solution of the story.
 *
 * One player, alone (players: 1, no bot: lane B never joins). The Hotel Meridian, on its hill over
 * the town of Corliss, snowed in, on the last night of 1929: at midnight it closes for good. You are
 * the night clerk, hired for one night. At two minutes to twelve the owner falls from the clock
 * gallery, the great clock strikes, and at the twelfth stroke it is seven o’clock again.
 *
 * The evening is a timetable (S.evening, the table EVENTS below): everybody keeps to it, and knowing
 * it is how you win. What you know stays (clues, notes, solved puzzles, theories, flags k_…, s_…);
 * what happened goes back (flags n_…, where people and things are, what anybody else remembers).
 * One function does that, newEvening(), and nothing else moves the evening back.
 * Flags: n_x tonight only; k_x an hour you know of (it shows on the evening’s strip); s_x an hour you
 * have watched; jk_x who carries the second clock key; al_x who remembers, this evening.
 * selfWatch: true — the player *watch*es someone, then asks, and catches the tells themself.
 * Every place, company and person here is invented (Corliss, the Hotel Meridian, Harbor).
 * UMD: window.__KeepersStories.meridian in the page, module.exports in node. */
(function (root) {
  'use strict';

  var S = {
    id: 'meridian', v: 1, players: 1,
    title: 'Midnight at the Meridian',
    kicker: 'One evening at a grand hotel, over and over',
    blurb: 'New Year’s Eve, 1929. The Hotel Meridian closes for good at midnight, and you are the night clerk, hired for its last night only. At two minutes to twelve somebody falls from the clock gallery. Then the great clock strikes, and it is seven o’clock again, and only you remember.',
    start: { A: 'lobby' },
    startItems: { A: ['watch'] },
    selfWatch: true,
    goalNow: 'last',   // of several open goals, the last in the list is the one you are on
    watchText: 'You find something that needs dusting where you can see {npc}’s face and hands. Nobody looks at a night clerk. Now ask your questions.',
    help: 'Tap a thing, a person or a way out — or type what you want to do, in plain words: *look*, *examine* something, *take*, *open*, *read*, *use* one thing *on* another, *go to* a room, *talk to* someone, *ask* someone *about* something, *show* or *give* a thing *to* someone, *watch* someone (then ask, to catch a lie). *Wait until nine*, or *wait until something happens*, lets the evening run on. Going somewhere or doing something takes five minutes; looking, reading and talking take none. *Hint* if you’re stuck. Your goals are in the Notes tab.'
  };

  S.areas = { ground: 'Ground Floor', upper: 'Third Floor', tower: 'The Clock Tower' };

  // Every chapter is the same evening, seven to midnight. The epilogue has its own hour.
  S.chapters = [
    { title: 'The Night Clerk', sub: 'New Year’s Eve, 1929', music: 'evening', time: 'night', date: '1929-12-31', clock: '19:00', until: '24:00' },
    { title: 'Seven O’Clock', sub: 'New Year’s Eve, 1929. Again', music: 'mystery', time: 'night', date: '1929-12-31', clock: '19:00', until: '24:00' },
    { title: 'Twenty Past Nine', sub: 'The same evening', music: 'intrigue', time: 'night', date: '1929-12-31', clock: '19:00', until: '24:00' },
    { title: 'Minnow', sub: 'The same evening', music: 'past', time: 'night', date: '1929-12-31', clock: '19:00', until: '24:00' },
    { title: 'Hands Like Ice', sub: 'The same evening', music: 'cold', time: 'night', date: '1929-12-31', clock: '19:00', until: '24:00' },
    { title: 'The Right Night', sub: 'The same evening, once more', music: 'tension', time: 'night', date: '1929-12-31', clock: '19:00', until: '24:00' },
    { title: 'Midnight', sub: 'And after', music: 'epilogue', time: 'night', date: '1930-01-01', clock: '00:00', until: '00:30' }
  ];
  S.clock = { step: 5 };
  S.calendar = [
    { date: '1889-12-31', label: 'The Hotel Meridian opens its doors, and its clock begins to strike' },
    { date: '1899-06-24', label: 'Corliss Fair: a man with scissors cuts a baby out of white card', if: 'clue:hollow' },
    { date: '1907-11-02', label: 'Julius Auberon dies, with the key of his desk on his watch chain', if: 'clue:fatherburnt' },
    { date: '1909-12-31', label: 'The New Year’s ball: Mrs. Penhallow comes down in her furs', if: 'clue:log1909' },
    { date: '1910-01-01', label: 'Mrs. Augusta Penhallow is found dead in Room 12', if: 'clue:certificate' },
    { date: '1929-12-31', label: 'The last night of the Hotel Meridian' },
    { date: '1930-01-02', label: 'The city archive sends a sledge for forty logbooks', if: 'clue:letter' }
  ];

  // ================================================================ SMALL HELPERS
  var PEOPLE = ['abel', 'leonie', 'lisle', 'thorne', 'bastien', 'stroud', 'ottilie'];
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function n0(St, k) { return St.counts[k] || 0; }
  // the hour by the hotel’s clock, in minutes: seven o’clock is 1140, midnight 1440
  function now(St) { return Math.min(1440, 1140 + Math.max(0, (St.tick || 0) - (St.chTick || 0)) * 5); }
  function hm(t) { var p = t.split(':'); return +p[0] * 60 + +p[1]; }
  function between(St, a, b) { var t = now(St); return t >= hm(a) && t < hm(b); }
  // “twenty past nine”, for a time in minutes
  var HOUR = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  var PAST = { 5: 'five past', 10: 'ten past', 15: 'a quarter past', 20: 'twenty past', 25: 'twenty-five past', 30: 'half past', 35: 'twenty-five to', 40: 'twenty to', 45: 'a quarter to', 50: 'ten to', 55: 'five to' };
  function spoken(m) { var h = Math.floor(m / 60) % 12, q = m % 60; return q === 0 ? (HOUR[h] === 'twelve' && m >= 1440 ? 'midnight' : HOUR[h] + ' o’clock') : PAST[q] + ' ' + HOUR[q > 30 ? h + 1 : h]; }
  function capital(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  // somebody who will not go up to the gallery tonight: Leonie knows which clock, or has been stopped
  function told(St) { var f = St.flags; return !!(f.n_told || f.al_leonie || f.al_ottilie); }
  function safe(St) { return !!(St.flags.n_named || St.flags.al_leonie); }   // nobody goes out on the gallery at all
  // in a long wait, what you already know goes by without a word
  function idling(ctx) { return !!(ctx && ctx.ev && ctx.ev.type === 'act' && ctx.ev.v === 'wait' && ctx.ev.until); }
  function holder(St) { for (var i = 0; i < PEOPLE.length; i++) if (St.flags['jk_' + PEOPLE[i]]) return PEOPLE[i]; return null; }
  function ally(St) { for (var i = 0; i < PEOPLE.length; i++) if (St.flags['al_' + PEOPLE[i]]) return PEOPLE[i]; return null; }
  function helper(St) { var a = ally(St); return a && a !== 'lisle' ? a : null; }

  // ================================================================ THE EVENING, AND HOW IT GOES BACK
  // What a chapter needs before the next one opens. It is only looked at when the clock strikes.
  function nextChapter(St) {
    var c = St.ch;
    if (c < 1) c = 1;
    if (c === 1 && St.solved.accident) c = 2;
    if (c === 2 && St.solved.alibi && St.clues.nocane) c = 3;
    if (c === 3 && St.solved.nightspring && (St.solved.silhouette || St.clues.met || St.clues.minnow)) c = 4;
    if (c === 4 && St.solved.tonight) c = 5;
    return c;
  }
  // Tonight’s flags, counts, once-keys and triggers all begin with n_ (a trigger’s key is trig:n_…).
  // Who has been met, and shown what, is theirs to remember, and they do not.
  var TONIGHT = /^(?:trig:)?(?:n_|met:|showed:)/;
  function newEvening(ctx, winder) {
    var St = ctx.S, k, i, carrier = holder(St), before = ally(St), w0 = St.w, mine = St.items.jakey === 'A';
    [St.flags, St.counts, St.fired, St.pf.A].forEach(function (o) { for (var q in o) if (TONIGHT.test(q)) delete o[q]; });
    delete St.pf.A.accused; delete St.accuse.A;
    // rule one: whoever carries a clock key when it strikes, remembers
    for (i = 0; i < PEOPLE.length; i++) delete St.flags['al_' + PEOPLE[i]];
    if (carrier) St.flags['al_' + carrier] = 1;
    St.counts.running = carrier && carrier === before ? n0(St, 'running') + 1 : 0;   // evenings that they have remembered, one after another
    // everybody back where they were, and everything; rule two: but what was shut up in the case, stays
    St.npcAt = {};
    for (k in St.home) {
      if (St.kase[k] === 1 && St.items[k] !== 'room:works') delete St.kase[k];   // taken out again before it struck
      if (St.kase[k]) St.kase[k] = 2;                                            // after that it gets into the habit
      St.items[k] = St.kase[k] ? 'room:works' : St.home[k];
    }
    [['cabinetkey', 'keyincase'], ['log1909', 'bookincase']].forEach(function (q) { if (St.kase[q[0]]) St.flags[q[1]] = 1; else delete St.flags[q[1]]; });
    St.items.clockkey = 'A';
    St.items.jakey = mine ? 'A' : null;      // in the drawer, on a chain, in a knitting bag: not lying about
    // the open world too; what you have found out about people, you keep
    if (ctx.W) {
      ctx.W.init(St);
      ['cur', 'curN', 'eggs', 'hintW', 'hintM'].forEach(function (q) { if (w0 && w0[q] != null) St.w[q] = w0[q]; });
      for (k in (w0 && w0.rev) || {}) if (PEOPLE.indexOf(k.split(':')[0]) >= 0) St.w.rev[k] = w0.rev[k];
    }
    St.counts.loops = n0(St, 'loops') + 1;
    if (winder === 'you') St.counts.mine = n0(St, 'mine') + 1; else St.counts.wound = n0(St, 'wound') + 1;
    // you are nowhere for a moment, and then on the doormat
    St.p.A.talking = null; St.p.A.watching = null; St.p.A.room = 'works';
    if (n0(St, 'loops') > 1) ctx.act('sfx:rewind');      // the first time, it has been heard already
    var c = nextChapter(St);
    if (c !== St.ch) ctx.act('ch:' + c); else ctx.act('rewind');
    St.flags.n_door = 1; ctx.act('go:lobby'); delete St.flags.n_door;
    greetAtSeven(ctx);
    ctx.npcNow = ctx.g._npcSnapshot();
  }

  // Abel’s first words never change. His second ones do: he pays for each winding with something of her.
  var HELLO = '@abel: You’ll be the new night clerk. You’re in luck. It’s only the one night.';
  var FADING = [
    '@abel: Madame’s in the office. Forty years I’ve worked for that woman, and she still straightens my cap.',
    '@abel: Madame’s in the office. Forty years I’ve worked for that woman.\nHe puts his cap straight himself.',
    '@abel: The owner’s in the office. Thirty years I’ve been here, it must be. Or it may be forty.',
    '@abel: The owner’s in the office. I’m told she’s fair.',
    '@abel: There’s a lady in the office. I expect she’ll say who she is.',
    '@abel: There’s an office, through there. I couldn’t tell you who uses it.'
  ];
  function stage(St) { return Math.max(0, Math.min(FADING.length - 1, n0(St, 'wound') - 1)); }
  function greetAtSeven(ctx) {
    var St = ctx.S, a = ally(St), l = n0(St, 'loops');
    if (a === 'lisle') { ctx.say(AT_THE_DESK.lisle); return; }
    ctx.say(HELLO + '\n' + FADING[stage(St)]);
    if (l === 1) ctx.say('He feels in his vest pocket for something, and brings his hand out, and looks into it. There is nothing in it.\n@abel: Hold on to this for me, would you? I keep putting it …\nHe goes on looking at his hand. The key is in your own pocket. It was there before he spoke.');
    else if (l === 2) ctx.say('He holds out an empty hand to you, and says his line about the key to it.');
    else if (l === 3) ctx.say('He holds out his empty hand. You thank him for it. It seems the kindest thing.');
    ctx.clue('seven');
    if (stage(St) >= 1) ctx.clue('forgetting');
    if (a) ctx.say(n0(St, 'running') ? ONCE_MORE[a][Math.min(n0(St, 'running'), ONCE_MORE[a].length) - 1] : AT_THE_DESK[a]);
    if (a === 'ottilie') ctx.clue('met');
  }

  // ================================================================ THE TIMETABLE
  // Each hour of the evening: where it happens, what the strip calls it once it is known, what you see
  // the first time you are there (see), what you are told of it on other evenings (again), and what
  // reaches the rooms around it while you do not yet know of it (near). `if`: only on evenings when it happens;
  // `always`: worth a line even in a long wait.
  var LULLABY = '“Hush, little la-la, the tide’s at the door,\nIt can’t come in, it has been here before.\nTwelve little strokes and the night is through,\nAnd seven o’clock will come back for you.”';
  function quiet(St) { return !St.flags.n_named; }                               // the evening goes its usual way
  function notOut(St) { return !St.flags.n_plan || now(St) < hm('21:10'); }      // nobody has got them all out on the terrace
  function freeLisle(St) { return !St.flags.n_named && !St.flags.al_lisle; }

  var DOOR_OPENS = 'She puts a folded paper down on the carpet, and the door opens.\nLeonie Auberon has been standing behind it for some time. She has her hand flat on her own locket.\n@leonie: Green,\nshe says.\n@leonie: You said that you would be wearing green.\nOttilie Marchetti looks at the paper, which nobody has read yet. Then she drops both her shoes.';
  // Ottilie’s own hands are empty if she has given you the paper baby
  function lent(St) { return St.items.silhouette === 'A' ? 'silhouette' : St.items.paperbaby === 'A' ? 'paperbaby' : null; }
  function waits(St) { return lent(St) ? 'with her green pocketbook held against her chest' : 'with something flat held against her chest'; }
  var BEGINNING = {
    silhouette: 'So you take the white card out of your jacket, with the baby lying in the hole it was cut from, and hold it out to nobody in particular. Each of them takes it by an edge, and that does for a beginning.',
    paperbaby: 'So you hold out the paper baby, which you seem to have borrowed. Ottilie takes it by one edge and Leonie by the other, and that does for a beginning.',
    none: 'Then Ottilie holds out the flat thing, the paper baby, by its edge, and Leonie takes it by the other edge, and that does for a beginning.'
  };
  function theMeeting(St) { return 'Ottilie Marchetti is standing under the tall clock, in her coat, ' + waits(St) + '. She is looking at the front door. So it is you who sees Leonie Auberon come down the main stairs, one hand on the rail, looking at nothing but the green hem under that coat.\nShe stops on the last step. She has never in her life waited for anybody else to speak first.\n@leonie: You have been singing at me all evening,\nshe says.\n@ottilie: You didn’t clap.\n@leonie: I was busy.\nNeither of them seems to know what to do with her arms. ' + BEGINNING[lent(St) || 'none'] + '\nAbove you, a long way up, the tower stair creaks under somebody. Abel has gone up with the lantern.\n@leonie: He was so pleased,\nsays Leonie, not to you.'; }

  // ten o’clock, and somebody has been to the cabinet before her
  var NOTHING_TO_BURN = 'Miss Lisle is in her chair by the lounge fire, with the tongs laid ready across her knees. There is nothing in them. In the palm of her mitten is a small steel key, and she is turning it over with one finger.\n@lisle: I had meant to burn some old letters,\nshe says.\n@lisle: And do you know, dear, I went to the place where I keep them, and somebody had been there first.\nShe looks at your borrowed jacket, at about the third button, and then she looks at your face, and smiles, and goes on looking.\n@lisle: Never mind. One can always make a start on something else.';
  var EVENTS = [
    { id: 'dinner', at: '19:30', to: '20:05', room: 'ballroom', label: 'Dinner', printed: 1,
      see: { do: 'clue:custom until:20:05', say: 'One long table in the middle of a floor made for two hundred couples. Seven people sit down to it with a great deal of polished wood in between. Bastien Corvo hands you a plate, and then another, and points with his chin.\n@bastien: Tonight, the turbot. The lamb. And a pudding I have been saving since 1912. From the left, my friend. Always from the left.\nYou carry. Nobody looks at the person with the plates, and so you hear everything.\n@thorne: Midnight. Your signature. Then we shake hands.\n@leonie: You will have my answer at five minutes to, Mr. Thorne. Not before. Eat your fish.\n@stroud: Absent friends. And present ones, before they get away.\n@ottilie: Is that clock always so loud? I feel I ought to curtsy to it.\n@lisle: You get used to it, dear. And at midnight we all go out in the snow, and Mr. Finch takes his lantern out on the gallery, up under the dial, and waves the New Year in. He has never missed. I used to go up and keep him company, but I haven’t climbed a stair since 1921.\n@abel: Same place every year. That rail’s worn to my elbows.\nMiss Lisle pats his arm, with a hand in a lilac mitten. When you sit down at last to what is left, your fork is silver at the handle and yellow at the tips.' },
      again: 'Dinner, again. The turbot, the lamb, the pudding from 1912. “You will have my answer at five minutes to,” says Leonie Auberon, and Miss Lisle pats Abel’s arm. You could say it along with them.' },

    { id: 'tenminutes', at: '20:10', to: '20:20', room: 'works', label: 'Every clock in the house jumps ten minutes', if: function (St) { return !St.flags.al_thorne; },
      see: { do: 'clue:thorneclock clue:tenmin', say: 'Mr. Thorne comes up the tower stair with a cigar he has not lit. He opens the glass of the master clock with one finger, and pushes the minute hand on by ten minutes, like a man straightening a picture. All over the hotel the lamps dip, and come up again.\nThen he sees you.\n@thorne: Draft. The door was open.\nHe goes down. He leaves the glass swinging.' },
      again: 'Mr. Thorne comes up, puts the master clock on ten minutes, says “Draft,” and goes down again.' },

    { id: 'quarrel', at: '20:30', to: '20:50', room: 'office', label: 'Leonie and Mr. Thorne quarrel',
      see: { do: 'clue:quarrel', say: 'It is a good thick door. They are good thick voices.\n@thorne: You’re selling snow and stairs. Don’t wait.\n@leonie: Then why are you buying?\n@thorne: Location.\n@leonie: You’ll pull down the clock.\n@thorne: All of it. Garage. Two hundred automobiles. It’s in the papers.\n@leonie: So is this. “By the stroke of midnight, by the Meridian’s own clock.” When it strikes, you may ask me. And if I am dead by then, Mr. Thorne, you may ask the snow.\n@thorne: Don’t say that.\nHe says it quite differently from everything else.' },
      again: 'Behind the office door they have got as far as the garage, and two hundred automobiles.',
      always: function (St) { return St.p.A.room === 'office'; },
      putout: 'You are asked, politely, to go and mind the desk. You go as far as the other side of the door.',
      overhear: 'Behind the office door somebody has raised his voice, and somebody else has lowered hers, which is worse.',
      near: { lobby: 1 } },

    { id: 'song', at: '21:00', to: '21:40', room: 'ballroom', label: 'Miss Marchetti sings', printed: 1, if: notOut,
      see: function (ctx) {
        var St = ctx.S, late = now(St) >= hm('21:20');
        ctx.say((late ? 'You come in at the back, on the sides of your shoes. ' : '') + 'Ottilie Marchetti sings to a room built for four hundred. She has a green dress, a piano she plays herself, and a pedal that squeaks. There are six gilt chairs. Leonie Auberon has the first, and sits in it as if it were the deck of a ship.\n' + (late ? 'The other five are empty. ' : 'She sings the songs that everybody knows. Miss Lisle goes up to bed before the second one. By then Dr. Stroud’s chair is empty, and Mr. Thorne never took his. ') + 'Abel Finch has come to stand in the doorway, with his cap off.\nThe last song is not on the program.\n' + LULLABY + '\nIn the middle of the third line Leonie Auberon stands up. She walks the whole length of that floor with her back quite straight, and the door closes after her, softly. It is only then you see that she was crying.\n@ottilie: Was it the pedal?');
        ctx.act('clue:lullaby until:21:40');
      },
      again: function (ctx) {
        var t = now(ctx.S);
        ctx.say(t < hm('21:15') ? 'Ottilie is singing the songs everybody knows. Madame has the first gilt chair. The doctor’s is empty already.' : t < hm('21:35') ? 'Ottilie is singing. Madame has the first gilt chair, and Abel is in the doorway with his cap off. If you were anywhere else just now, you would be missing nothing here.' : 'It is the lullaby. In the middle of the third line Leonie stands up and walks out, as she always does.');
      } },

    { id: 'call', at: '21:05', to: '21:25', room: 'lobby', label: 'Mr. Thorne telephones, long distance', if: function (St) { return !St.flags.al_thorne && notOut(St); },
      see: { do: 'clue:number', say: 'Mr. Thorne is at the lobby telephone, with his back to you and a finger in his other ear.\n@thorne: Long distance. Harbor 4117 … Tillinghast. Thorne. She’ll sign … When it strikes. That’s the hitch … No. Nothing is going to happen to her. Why would you say that? … I know what Rider B says. I paid for Rider B.\nHe listens for some time. It is costing him a good deal, and he does not seem to be getting his money’s worth.\n@thorne: I know when the bank’s wire closes. Midnight. She’ll have signed by ten to … Because her clock’s fast. Since supper.' },
      again: 'Mr. Thorne is on the telephone, paying to be shouted at from the harbor.' },

    { id: 'sherry', at: '21:10', to: '21:15', room: 'lobby', label: 'Miss Lisle rings down for a sherry', if: function (St) { return freeLisle(St); },
      see: 'On the bell board a little flag drops{fx:bell}. Room 12. The speaking tube whistles, and when you put your ear to it a small voice says:\n@lisle: Might I have my sherry, dear? Two fingers. You needn’t knock. Leave it outside the door, and I’ll have it in when I’m decent.',
      again: 'The flag for Room 12 drops on the bell board. A sherry, two fingers. Leave it outside the door.' },

    { id: 'climb', at: '21:15', to: '21:20', room: 'corridor', label: 'The door of Room 12 opens', if: function (St) { return freeLisle(St); }, always: function (St) { return !!St.flags.n_tray; },
      see: function (ctx) {
        ctx.act('clue:nocane');
        ctx.say('The door of Room 12 opens four inches, and an eye looks out of it. You have stepped back into the linen closet without quite deciding to.\nMiss Lisle comes out. She has felt slippers on, and her shawl crossed over and tied behind her like a skater’s, and the knitting bag on her shoulder. She has not got her cane.\n' + (ctx.S.flags.n_tray ? 'She steps over your tray without a glance, as one does with something one has ordered. The door swings to behind her, meets the tray, and stays open by the width of a hand.\n' : 'She draws the door to behind her until the latch clicks.\n') + 'Then she goes up the tower stairs two at a time, humming.');
      },
      again: function (ctx) { ctx.say('A quarter past nine. Miss Lisle comes out of Room 12 without her cane, and goes up the tower stairs two at a time.' + (ctx.S.flags.n_tray ? ' The door of Room 12 has caught on your tray. It stands open by the width of a hand.' : ' The latch of Room 12 clicks shut behind her.')); } },

    { id: 'dark', at: '21:20', to: '21:35', room: 'gallery', label: 'The dial goes dark', if: function (St) { return freeLisle(St); } },

    { id: 'burning', at: '22:00', to: '22:15', room: 'lounge', label: 'Miss Lisle burns some letters', if: function (St) { return freeLisle(St); },
      see: function (ctx) {
        if (gotBook(ctx.S)) { ctx.say(NOTHING_TO_BURN); return; }
        ctx.act('clue:burnt');
        ctx.say('Miss Lisle is at the lounge fire with the tongs, feeding it something a few pages at a time.\n@lisle: Only old letters, dear. One doesn’t like to leave them for strangers.\nThey are very large letters. One of them had red leather corners.');
      },
      again: function (ctx) { ctx.say(gotBook(ctx.S) ? 'Miss Lisle has the tongs across her knees again, and nothing to feed the fire with. She is looking at your jacket.' : 'Miss Lisle is feeding a red leather book to the fire, a few pages at a time. “Only old letters, dear.”'); } },

    { id: 'lantern', at: '22:05', to: '22:10', room: 'elevator', label: 'Leonie asks Abel for the lantern', if: function (St) { return quiet(St) && !told(St); },
      see: { do: 'clue:swap', say: 'You stand at the back of the car, where the luggage goes. The gate rattles shut{fx:elevator}.\n@leonie: Third, please, Abel.\n@abel: Third.\nNobody says anything until the second floor.\n@leonie: I should like to take the lantern out myself tonight.\n@abel: That’s my job, ma’am.\n@leonie: You have had it for forty years. The last one should be mine. I opened this house with my father, and I shall shut it by myself.\nHe looks at the lever as if it had said something.\n@abel: Mind the rail. It’s cold.\n@leonie: I know what a rail is. Your cap’s crooked.\n@abel: Third floor, ma’am.' },
      again: '“The last one should be mine,” says Leonie Auberon, going up. “Mind the rail,” says Abel. “It’s cold.”' },

    { id: 'note', at: '22:30', to: '22:35', room: 'corridor', label: 'Ottilie puts a note under Leonie’s door', if: function (St) { return quiet(St) && !St.flags.al_ottilie; },
      see: function (ctx) {
        ctx.say('Ottilie Marchetti comes up the main stairs in her stockings, with her green shoes in her hand. She stands at Leonie Auberon’s door for as long as it takes to lose your nerve twice.');
        if (ctx.S.flags.al_leonie) { ctx.act('set:n_opened'); ctx.say(DOOR_OPENS); }
        else ctx.say('Then she puts a folded paper down on the carpet, pushes it under with one finger, and runs.\nA corner of it still shows.');
      },
      again: function (ctx) {
        if (ctx.S.flags.al_leonie) { ctx.act('set:n_opened'); ctx.say(DOOR_OPENS); }
        else ctx.say('Ottilie comes up with her shoes in her hand, pushes a folded paper under Leonie’s door, and runs. A corner of it still shows.');
      } },

    { id: 'bar', at: '22:50', to: '23:45', room: 'bar', label: 'Leonie, alone at the bar', if: function (St) { return quiet(St) && !St.flags.al_leonie && !St.flags.al_ottilie; },
      see: function (ctx) { ctx.say('Leonie Auberon is behind her own bar, pouring her own brandy. ' + (ctx.S.flags.n_notetaken ? 'She has one elbow on the brass, which you would not have thought possible.' : 'There is a folded paper by the glass, and she has her hand flat on it, as if it might blow away.') + '\n@leonie: Sit down, clerk. It’s nearly eleven. There is nobody left to stand up straight for.'); },
      again: function (ctx) { ctx.say(ctx.S.flags.n_told ? 'Leonie Auberon is behind her own bar with her own brandy, which she has not touched. She keeps looking at the clock over the door.\n“Five to midnight,” she says. “I have been early for everything in my life except this.”' : 'Leonie is behind her own bar with her own brandy. “Sit down, clerk,” she says. “There is nobody left to stand up straight for.”'); } },

    { id: 'doze', at: '23:00', to: '23:25', room: 'elevator', label: 'Abel dozes off, and his ring hangs on its hook',
      see: { do: 'clue:ringoff', say: 'Abel Finch is asleep on the folding seat, with his cap over his eyes and his hands open on his knees. His ring of keys hangs on the hook by the lever. You have never seen it farther from him than his belt.' },
      again: 'Abel is asleep on the folding seat. His ring of keys hangs on the hook.' },

    { id: 'under', at: '23:50', to: '24:00', room: 'lobby', label: 'Somebody waits under the lobby clock', if: function (St) { return quiet(St) && !told(St); },
      see: function (ctx) { ctx.say('Ottilie Marchetti is standing under the tall clock by the elevator, in her coat, ' + waits(ctx.S) + '. She looks at the front door, and at the stairs, and at the front door.\n@ottilie: I’m meeting somebody. Under the clock. Everyone meets under the clock, in a hotel.' + (ctx.S.clues.note ? '\nUnder the clock, at five to midnight. This clock.' : '')); if (ctx.S.clues.note) ctx.act('clue:twoclocks'); },
      again: 'Ottilie is standing under the tall clock in her coat, looking at the stairs.' },

    { id: 'meeting', at: '23:50', to: '23:55', room: 'lobby', label: 'Leonie goes to the right clock', if: function (St) { return quiet(St) && !!St.flags.n_told && !St.flags.al_leonie && !St.flags.al_ottilie; },
      see: function (ctx) { ctx.act('set:n_met clue:met'); ctx.say(theMeeting(ctx.S)); if (lent(ctx.S)) ctx.act('take:' + lent(ctx.S)); },
      again: function (ctx) { ctx.act('set:n_met'); ctx.say('Ottilie, under the tall clock. Leonie, on the stairs, early. You know how it goes. You look at the floor tiles, so as not to know it any better.'); } },

    { id: 'gallery', at: '23:50', to: '24:00', room: 'works', label: 'Leonie takes the lantern out on the gallery', if: function (St) { return !told(St) && !safe(St); },
      see: { do: 'set:k_gallery', say: 'Leonie Auberon comes up the last of the stairs with her skirt in one hand. Abel has the lantern lit for her. He holds it out by the handle and she takes it by the handle, and for a moment they both have hold of it.\n@leonie: Go down and watch with the others, Abel.\n@abel: Somebody has to mind the clock, ma’am.\n@leonie: Yes. Somebody always did.\nShe goes out on the gallery. The cold comes in where she was.' },
      again: 'Leonie takes the lantern from Abel, tells him to go down and watch with the others, and goes out on the gallery. He stays.' },

    { id: 'midnight', at: '24:00', room: 'terrace', label: 'Midnight, on the terrace', printed: 1 }
  ];

  S.evening = {
    waitText: 'Five minutes go by.',
    waitLong: 'You wait.',
    events: EVENTS.map(function (e) {
      var o = { id: e.id, at: e.at, room: e.room, label: e.label };
      if (e.to) o.to = e.to;
      if (!e.printed) o.if = function (St) { return !!St.flags['k_' + e.id] && (!e.if || !!e.if(St)); };
      return o;
    }).concat([
      { id: 'fall', at: '23:58', room: 'gallery', label: 'The rail gives way', if: function (St) { return n0(St, 'loops') >= 1 && !safe(St); } }
    ])
  };

  function tidyMoves(out) {
    var here = null, seen = {}, last = -1, i, m;
    for (i = 0; i < out.length; i++) if (out[i].k === 'room' && out[i].to === 'A') last = i;
    for (i = 0; i < out.length; i++) {
      m = out[i];
      if (i > last && last >= 0 && here == null && m.k === 'meta') here = String(m.text).split('\n')[0];
      if (m.k !== 'move' || (m.to !== 'A' && m.to !== '-')) continue;
      m.to = '-';                                                    // nobody’s, until it turns out to matter
      if (i < last) continue;                                        // you have been somewhere else since
      var who = String(m.text).replace(/ (arrives|leaves|heads|is gone)\b[\s\S]*$/, ''), comes = / arrives\.$/.test(m.text);
      if (!seen[who]) seen[who] = { was: here != null ? here.indexOf(who) >= 0 : !comes };
      seen[who].at = m; seen[who].is = comes;
    }
    var told_ = out.filter(function (x, j) { return x.to === 'A' && (x.k === 'narr' || x.k === 'npc') && j > last; }).map(function (x) { return (x.npc && S.npcs[x.npc] ? S.npcs[x.npc].name : '') + ' ' + x.text; }).join(' ');
    Object.keys(seen).forEach(function (w) { if (seen[w].was !== seen[w].is && !(seen[w].is && told_.indexOf(w) >= 0)) seen[w].at.to = 'A'; });
  }

  // The hours, as triggers: told in full once; after that in a line, and in a long wait not at all.
  S.triggers = [
    // the odds and ends of the house (the world file) can be played with as long as you like: it takes no time.
    // First pass: remember the tick. Second pass, after the clock has moved: put it back.
    { id: 'n_oddments', repeat: true, if: function (St, ctx) {
        var ev = ctx && ctx.ev, o = ev && ev.o && ev.o.id;
        if (!o || String(o).indexOf('w_') !== 0) return false;
        if (ctx.toyTick == null) { ctx.toyTick = St.tick || 0; return false; }
        return !ctx.toyed && St.tick === ctx.toyTick + 1;
      }, do: function (ctx) { ctx.toyed = 1; ctx.S.chTick = (ctx.S.chTick || 0) + 1; } },
    // a long wait tells who has come and who has gone by the end of it, and not every step in between.
    // It only ever tidies what this wait has said so far, so it never “happens”: the condition is always false.
    { id: 'n_crowd', repeat: true, if: function (St, ctx) { if (idling(ctx)) tidyMoves(ctx.out); return false; }, say: '' },
    // ten to twelve, on the last evening: the clock waits for you to make up your mind
    { id: 'n_hold', repeat: true, if: function (St) { return !!St.flags.n_finale && St.ch < 6 && now(St) > hm('23:50'); },
      do: function (ctx) {
        ctx.S.chTick = (ctx.S.chTick || 0) + Math.round((now(ctx.S) - hm('23:50')) / 5);
        if (ctx.ev && ctx.ev.v === 'wait' && !ctx.gone) { ctx.gone = 1; ctx.say('Nobody goes, and nobody says anything. The great wheel turns behind them, as slowly as a thought. They are all looking at you.'); }
      } },
    // “wait until nine” at ten o’clock: nobody means nine tomorrow morning
    { id: 'n_goneby', repeat: true, if: function (St, ctx) { if (St.ch > 5 || !idling(ctx) || ctx.gone || ctx.ev.until === 'something') return false; var m = hm(ctx.ev.until); return m > 0 && m < 1140; },
      do: function (ctx) { ctx.S.chTick = (ctx.S.chTick || 0) + 1; ctx.gone = 1; ctx.sys(ctx.S.flags.n_wind ? 'The clock is striking. There is nothing left to wait for.' : ctx.S.ch ? 'That hour has gone by, this evening. It comes round again on the next.' : 'That hour has gone by.'); } }
  ];
  function atHour(e, St) { return between(St, e.at, e.to || '24:00') && (!e.if || !!e.if(St)); }
  EVENTS.forEach(function (e) {
    if (!e.see) return;
    var known = 'k_' + e.id, watched = 's_' + e.id;
    var full = function (ctx) {
      var St = ctx.S; St.flags[known] = 1; St.flags[watched] = 1;
      ctx.say(e.see);
    };
    // the quarrel is only ever heard through the door: whoever is in the office is asked to leave
    var from = [e.room].concat(Object.keys(e.near || {}));
    S.triggers.push({ id: 'n_see_' + e.id, if: function (St) { return from.indexOf(St.p.A.room) >= 0 && atHour(e, St) && !St.flags[watched]; },
      do: function (ctx) { if (e.putout) { if (ctx.S.p.A.room === 'office') { ctx.say(e.putout); ctx.act('go:lobby'); } else ctx.say(e.overhear); } full(ctx); } });
    if (e.again) S.triggers.push({ id: 'n_again_' + e.id, if: function (St, ctx) { return St.p.A.room === e.room && atHour(e, St) && !!St.flags[watched] && (!idling(ctx) || !!(e.always && e.always(St))) && !St.fired['trig:n_see_' + e.id]; },
      do: function (ctx) { if (e.putout && ctx.S.p.A.room === 'office') { ctx.say(e.putout); ctx.act('go:lobby'); } ctx.say(e.again); } });
  });

  // ================================================================ ROOMS
  var NOEXIT = [{ say: 'There is no way through there. (The ways out are listed at the end of a *look*.)' }];
  function surgeryShut(St) { return between(St, '21:15', '21:40') && !out(St); }
  function pantryShut(St) { return between(St, '21:15', '21:40') && !out(St) && !St.flags['caught:bastien_silver']; }
  // everybody has been got out on the terrace, for what is about to be seen up on the dial
  function out(St) {
    var f = St.flags, t = now(St);
    if (!f.n_plan || t < hm('21:10') || f.n_named) return false;
    return f.n_light ? !f.n_lost && t < hm('22:25') : t < hm('21:45');
  }
  // the door of Room 12 has caught on a tray
  function door12(St) { return !!St.flags.n_tray && between(St, '21:15', '21:35') && freeLisle(St); }
  var HOLD = [
    { if: 'n_wind', say: 'There are four strokes left, or five. You have not got time to go anywhere at all.' },
    { say: 'It is ten to twelve, and everybody who matters tonight is in this room. You stay where you are.' }
  ];

  // coming in at seven: the first two times the whole of it, and after that a line
  var DOORMAT = [
    'The doormat, and the chandelier like a fountain that froze. The compass rose, worn through at North. The forty photographs, in four straight rows.',
    'The doormat. The chandelier. The forty photographs. You have stopped wiping your feet.',
    'The lobby of the Hotel Meridian, at seven. One of the tiles by the desk is loose. You step over it without looking.',
    'The doormat, the chandelier, the cold on the back of your neck. It is always the same snowflake that goes down your collar.',
    'The lobby, at seven. The register is open at your name, and the ink is still wet. The ink is always still wet.',
    'Seven o’clock, and the lobby. You say good evening to the forty photographs, all at once, to save time.',
    'The doormat. You have come to be rather fond of it.'
  ];
  var LOOPED = DOORMAT.map(function (t, i) { return { if: function (St) { var l = n0(St, 'loops'); return !!St.flags.n_door && l >= 2 && (l - 2) % DOORMAT.length === i; }, say: t + '[[program=]]' }; });

  // what lies in the open clock case is told by the case, not by the room
  var CASED = '[[dancecard=; ownnote=; cabinetkey=; log1909=]]', UNSAID = '[[lantern=; oilcan=; dancecard=; ownnote=; cabinetkey=; log1909=]]';

  S.rooms = {
    // ------------------------------------------------ the ground floor
    lobby: {
      name: 'The Lobby', short: 'Lobby', area: 'ground', pos: [3, 5], amb: 'room', surface: 'stone',
      nouns: 'lobby, front hall, entrance, hall, reception, front desk area, downstairs',
      desc: LOOPED.concat([
        { if: 'ch>=6', say: 'The lobby of the Hotel Meridian, with the front doors propped open and the cold walking in and out as it likes. Somebody has taken down the first of the forty photographs, and stopped, and put it back.' },
        { if: 'n_named', say: 'The lobby, late. Somebody has left a rug over the desk and a tray of glasses on the stairs. People have been running through it, which it was built for and had missed.[[program| The program is on the floor. The evening has not kept to it.]]\nThe elevator is north, the office is in behind the desk, the lounge east and the ballroom west. The main stairs go up. The terrace is south, through the front doors.' },
        { if: 'count:loops>=1 clock>=22:00', say: 'The lobby at the thin end of the evening. The chandelier has been turned down by half. The forty photographs keep their straight rows, and the tall clock says something to itself every minute and then thinks better of it.[[program| The program is still propped against the bell.]]\nThe elevator is north, the office is in behind the desk, the lounge east and the ballroom west. The main stairs go up. The terrace is south, through the front doors.' },
        { if: 'count:loops>=1', say: 'The lobby of the Hotel Meridian. The chandelier, the compass rose worn through at North, the forty photographs in four straight rows. You could find the light switches in the dark. The front desk is yours, and behind it the switchboard, the key rack, the lost-and-found box and a stool.[[program| The program is propped against the bell.]]\nThe elevator is north, the office is in behind the desk, the lounge east and the ballroom west. The main stairs go up. The terrace is south, through the front doors.' },
        { say: 'This lobby was built for two hundred arrivals an hour. There is a chandelier like a fountain that froze, a tiled floor with a compass rose worn almost through at North, and forty framed photographs in four straight rows. A tall clock stands beside the elevator gate. The front desk is yours: behind it are the switchboard, the key rack, a box marked LOST AND FOUND, and a stool.[[program| A printed program is propped against the bell.]]\nThe elevator is north, the office is in behind the desk, the lounge east and the ballroom west. The main stairs go up. The terrace is south, through the front doors.' }
      ]),
      extra: [{ if: function (St) { return !St.events; }, say: 'A tall old man in burgundy, with a white mustache and a cap that is not quite straight, is standing at your desk as if he had been told to expect you.\n' + HELLO + '\n@abel: Madame’s in the office. Forty years I’ve worked for that woman, and she still straightens my cap.\nHe takes [[clockkey|a small brass key]] out of his vest pocket, looks at it, and puts it down on the desk in front of you.\n@abel: Hold on to this for me, would you? I keep putting it down.' }],
      exits: { n: 'elevator', in: 'office', e: 'lounge', w: 'ballroom', s: 'terrace', u: 'corridor' },
      items: ['clockkey', 'program'],
      noexit: NOEXIT
    },
    elevator: {
      name: 'The Elevator', short: 'Elevator', area: 'ground', pos: [3, 4], amb: 'room', surface: 'wood',
      nouns: 'elevator, lift, car, elevator car, cage',
      desc: [
        { if: function (St) { return between(St, '23:00', '23:30') && !St.flags.n_named; }, say: 'The elevator car, with its gate folded back and its lamp turned low. Abel Finch is asleep on the folding seat. His ring of keys hangs on its hook beside the lever, where it never is.[[mittens| There is a parcel in tissue paper on the bench.]]\nThe lobby is south. The third floor is up.' },
        { if: 'here:abel', say: 'The elevator car: mirrors, a brass lever, a buttoned velvet bench for ladies, and a folding seat for the man who works it. Tonight’s log lies open on a little shelf with a pencil on a string.[[mittens| On the bench there is a parcel in tissue paper.]]\nThe lobby is south. The third floor is up, and he will take you.' },
        { say: 'The elevator car, with nobody in it but you and a number of reflections of you. A brass lever, a folding seat, a hook for a ring of keys. Tonight’s log lies open on its shelf with a pencil on a string.[[mittens| On the bench there is a parcel in tissue paper.]]\nThe lobby is south. The third floor is up. You have watched him do it often enough to work the lever.' }
      ],
      exits: { s: 'lobby', u: 'corridor' },
      items: ['cabinetkey', 'mittens'],
      noexit: NOEXIT
    },
    office: {
      name: 'The Office', short: 'Office', area: 'ground', pos: [4, 4], amb: 'room', surface: 'wood',
      nouns: 'office, owners office, managers office, study, leonies office, madames office',
      desc: [
        { if: 'clock>=20:45 n_drawer', say: 'The owner’s office. Two desks face each other: Leonie’s, with a contract lying on it and a pen laid exactly parallel, and her father’s, with its drawer unlocked for the first time since 1907. He looks down at it from the wall and does not care for it.[[archiveletter| On top of the mail in the tray lies a letter on stiff gray paper.]][[tickets| A railroad envelope sticks out from under the blotter.]]\nThe lobby is out through the door.' },
        { if: 'clock>=20:45', say: 'The owner’s office. Two desks face each other: Leonie’s, where a long contract has been laid out with a pen exactly parallel to it, and her father’s, which nobody uses and somebody dusts. He looks down from the wall over both of them.[[archiveletter| On top of the mail in the tray lies a letter on stiff gray paper.]][[tickets| A railroad envelope sticks out from under the blotter.]]\nThe lobby is out through the door.' },
        { say: 'The owner’s office. Two desks face each other: Leonie’s, with a letter tray and a lamp, and her father’s, which nobody uses and somebody dusts. Julius Auberon looks down from the wall over both of them, with his thumb in the pocket where he kept his watch.[[archiveletter| On top of the mail in the tray lies a letter on stiff gray paper.]][[tickets| A railroad envelope sticks out from under the blotter.]]\nThe lobby is out through the door.' }
      ],
      exits: { out: 'lobby' },
      items: ['archiveletter', 'tickets'],
      noexit: NOEXIT
    },
    lounge: {
      name: 'The Lounge', short: 'Lounge', area: 'ground', pos: [4, 5], amb: 'room', surface: 'wood',
      nouns: 'lounge, sitting room, fireside, winter lounge',
      desc: [
        { if: function (St) { return now(St) >= hm('22:15') && freeLisle(St) && !gotBook(St); }, say: 'The lounge, late. The fire has been fed something that did not agree with it: there is gray flake all over the hearth, and a smell of scorched glue.[[scrap| At the edge of it is a scrap of something red.]] The mutoscope stands in its corner with its brass hood up.\nThe lobby is west. The bar is east.' },
        { if: 'count:loops>=1', say: 'The lounge: a real fire, a dozen armchairs that have taken the shape of guests who no longer come, and a mutoscope in the corner. One chair, nearest the fire, has a footstool, a lamp, and the best view of both doors.\nThe lobby is west. The bar is east.' },
        { say: 'The lounge: a real fire, a dozen armchairs still holding the shapes of people who used to sit in them, and in the corner an iron mutoscope with a brass hood, the kind they have on piers. One chair, nearest the fire, has a footstool, a lamp, and a ball of lilac wool on its arm.\nThe lobby is west. The bar is east.' }
      ],
      exits: { w: 'lobby', e: 'bar' },
      items: ['scrap'],
      noexit: NOEXIT
    },
    bar: {
      name: 'The Bar', short: 'Bar', area: 'ground', pos: [5, 5], amb: 'room', surface: 'wood',
      nouns: 'bar, saloon, cocktail bar, taproom',
      desc: [
        { if: 'here:leonie', say: 'The bar, with one lamp lit. Leonie Auberon is on the wrong side of it, or the right one: it is hers. Dabney’s apron still hangs on its nail. He left at noon, and he left the glasses clean.\nThe lounge is west.' },
        { if: 'solved:sherry', say: 'The bar: sixty feet of brass rail, a mirror that has seen everything twice, and Dabney’s apron on its nail. The carafe of sherry stands where you left it, with the tumbler and the jigger beside it.\nThe lounge is west.' },
        { say: 'The bar: sixty feet of brass rail and nobody leaning on it. Dabney, the barman, left at noon with a week’s wages and a case of the good rye. His apron hangs on its nail. He has left out a carafe of sherry, a tumbler, a jigger, and a card that says SERVE YOURSELF. BE HONEST.\nThe lounge is west.' }
      ],
      exits: { w: 'lounge' },
      noexit: NOEXIT
    },
    ballroom: {
      name: 'The Ballroom', short: 'Ballroom', area: 'ground', pos: [2, 5], amb: 'room', surface: 'wood',
      nouns: 'ballroom, ball room, dining room, dance floor, stage, dinner',
      desc: [
        { if: function (St) { return between(St, '19:30', '20:05'); }, say: 'The ballroom, with one long table laid in the middle of a floor meant for two hundred couples. Seven people are having dinner at it, with a good deal of polished wood in between.[[fork| At the very end there is a place for you, with a fork.]]\nThe lobby is east, the pantry north, the terrace southeast.' },
        { if: function (St) { return between(St, '21:00', '21:40') && notOut(St); }, say: 'The ballroom, dark but for the stage. Six gilt chairs have been set out in front of it. The rest are stacked along the wall under a sheet, a hundred and ninety-four of them, like people who were not asked.[[fork| One dinner fork has been forgotten on the edge of the stage.]]\nThe lobby is east, the pantry north, the terrace southeast.' },
        { if: 'clock>=20:05', say: 'The ballroom, with the long table struck and six gilt chairs set out before the stage. A piano waits with its lid up. The floor is so well waxed that the lamps are in it, upside down.[[fork| One dinner fork has been forgotten on the edge of the stage.]]\nThe lobby is east, the pantry north, the terrace southeast.' },
        { say: 'The ballroom. Two hundred couples could waltz here, and used to. Tonight one long table is being laid for seven in the very middle of it, and Bastien Corvo is walking round it with a ruler. At the end is a stage, with a piano.\nThe lobby is east, the pantry north, the terrace southeast.' }
      ],
      exits: { e: 'lobby', n: { to: 'pantry', if: function (St) { return !pantryShut(St); }, fail: [{ do: 'set:n_pantryshut', say: 'The pantry door is locked. On the other side somebody is counting spoons out loud, and does not like the total.' }] }, se: 'terrace' },
      items: ['fork'],
      noexit: NOEXIT
    },
    pantry: {
      name: 'The Pantry', short: 'Pantry', area: 'ground', pos: [2, 4], amb: 'room', surface: 'stone',
      nouns: 'pantry, butlers pantry, silver room, kitchen, scullery',
      desc: [
        { if: 'n_named', say: 'The pantry. A lamp, an ice chest, and a wall of shallow drawers lined in green felt. A kitchen chair has been put against the far wall, facing the door, and Miss Lisle is in it with her hands in her lap.\nThe ballroom is south.' },
        { if: 'clue:pawn', say: 'The pantry: an ice chest, a sink, a wall of shallow drawers lined in green felt. You know now what is in them, which is mostly the shape of spoons.\nThe ballroom is south.' },
        { say: 'The pantry: an ice chest, a stone sink, a wall of shallow drawers lined in green felt, and a tea caddy pushed to the back of a high shelf. Everything is so clean it seems to be waiting for an inspection.\nThe ballroom is south.' }
      ],
      exits: { s: 'ballroom' },
      items: ['pawntickets'],
      noexit: NOEXIT
    },
    terrace: {
      name: 'The Terrace', short: 'Terrace', area: 'ground', pos: [3, 6], amb: 'wind', surface: 'snow',
      nouns: 'terrace, outside, front steps, steps, snow, balustrade, outdoors',
      desc: [
        { if: function (St) { return between(St, '21:20', '21:35') && freeLisle(St) && !St.flags.n_light; }, say: 'The terrace, and something is wrong with it: you can see the stars. The dial has gone out. Where the great clock ought to be there is only a round darker piece of the dark, with the gallery drawn across it like a pencil line.\nThe lobby is north, the ballroom northwest.' },
        { if: 'n_light n_lost', say: 'The terrace, trodden flat from end to end, and nobody on it but you. Over your head the dial is still lit from behind, whiter than it has ever been, with nothing whatever in front of it.\nThe lobby is north, the ballroom northwest.' },
        { if: 'n_light !n_named', say: 'The terrace. Everybody is standing in the snow with their faces turned up. The dial of the great clock is lit from behind, whiter than it has ever been, and the numbers lie across the snow back to front.\nThe lobby is north, the ballroom northwest.' },
        { if: 'clock>=23:45', say: 'The terrace. The snow has stopped. A long way down the hill the lamps of Corliss are all lit, and nobody down there is in bed. Above you hangs the dial, forty feet up, as big as a dance floor and the color of the moon, and the iron gallery runs along under its chin.\nThe lobby is north, the ballroom northwest.' },
        { say: 'The terrace: a long stone balustrade with a foot of snow on it, and Corliss at the bottom of the hill like something spilled. The road is gone. Behind you, over the front doors, the great clock looks out from its tower, forty feet up, lit from within. An iron gallery runs along under the dial.\nThe lobby is north, the ballroom northwest.' }
      ],
      exits: { n: 'lobby', nw: 'ballroom' },
      noexit: [{ say: 'Three feet of snow, and more coming. Nobody is leaving the Meridian tonight. (The lobby is north, the ballroom northwest.)' }]
    },
    // ------------------------------------------------ the third floor
    corridor: {
      name: 'The Third Floor', short: 'Third floor', area: 'upper', pos: [3, 2], amb: 'room', surface: 'carpet',
      nouns: 'third floor, corridor, hallway, landing, upstairs, passage, third',
      desc: [
        { if: function (St) { return door12(St); }, say: 'The third-floor corridor. There is a line of yellow light on the carpet that is not there on other evenings: the door of Room 12, east, has caught on the corner of your tray, and stands open by the width of a hand.\nThe surgery is west. The tower stair goes up. The elevator is in at the gate, and the main stairs go down.' },
        { if: function (St) { return St.ch >= 1 && !S.items.minnownote.hidden(St) && St.items.minnownote === 'room:corridor'; }, say: 'The third-floor corridor: brown carpet, brass numbers, one lamp in two. The corner of a folded paper is showing under Leonie Auberon’s door. Miss Lisle has Room 12, to the east; the doctor’s surgery is west. Between them a linen closet stands ajar.\nThe tower stair goes up. The elevator is in at the gate, and the main stairs go down.' },
        { if: 'ch>=1', say: 'The third-floor corridor: brown carpet, brass numbers, one lamp in two. Leonie Auberon’s own door is at the front. Miss Lisle has Room 12, to the east; the doctor’s surgery is west. Between them a linen closet stands ajar.\nA rope hangs across the tower stair with a card on it that says NO GUESTS. You are not a guest. The stair goes up. The elevator is in at the gate, and the main stairs go down.' },
        { say: 'The third floor is the only one still in use: brown carpet, brass numbers, one lamp in two. Leonie Auberon’s own door is at the front. Miss Lisle has Room 12, to the east; the doctor’s surgery is west. Between them a linen closet stands ajar.\nA rope hangs across the tower stair with a card on it that says NO GUESTS. The elevator is in at the gate, and the main stairs go down.' }
      ],
      exits: {
        d: 'lobby', in: 'elevator',
        w: { to: 'surgery', if: function (St) { return !surgeryShut(St); }, fail: [{ do: 'set:n_surgeryshut', say: 'The surgery door is locked.\n{@stroud}“Ten minutes,” says the doctor’s voice from the other side, much too quickly. “Ten minutes. I’m with a patient.” There is only one person’s shadow under the door.' }] },
        e: { to: 'room12', if: function (St) { return door12(St); }, fail: [
          { if: 'here:lisle', say: 'Miss Lisle is standing in front of it.' },
          { if: 'n_named', say: 'Leonie has the keys of Room 12 now, both of them, and she has locked it. “Tomorrow,” she said, “with the windows open.”' },
          { if: 'solved:alibi', say: 'Room 12 is locked. Miss Lisle keeps her own keys, both of them, and the latch clicks shut behind her whenever she goes out. If something were standing in the way of that door at a quarter past nine, it would not.' },
          { say: 'Room 12 is locked. Miss Lisle keeps her own keys, both of them.' }] },
        u: { to: 'works', if: 'ch>=1', fail: [{ say: 'A rope, and a card on the rope: NO GUESTS. You are not a guest. All the same you find you have turned round and are looking at the carpet. There is a desk downstairs to mind, and it is your first night.' }] }
      },
      items: ['minnownote'],
      noexit: NOEXIT
    },
    surgery: {
      name: 'The Surgery', short: 'Surgery', area: 'upper', pos: [2, 2], amb: 'room', surface: 'wood',
      nouns: 'surgery, doctors room, doctors office, infirmary, dispensary',
      desc: [
        { if: 'clue:diploma', say: 'The doctor’s surgery: a couch, a white cabinet, a set of files that go back to the opening. The diploma hangs by the window, where the light is best and you are least likely to stand and read it.\nThe corridor is east.' },
        { say: 'The doctor’s surgery is a hotel bedroom with the bed taken out: a leather couch, a white enamel cabinet, a skeleton in a homburg hat, a wall of files. A diploma hangs by the window in a very good frame. It smells of carbolic and peppermint.\nThe corridor is east.' }
      ],
      exits: { e: 'corridor' },
      items: ['certificate'],
      noexit: NOEXIT
    },
    room12: {
      name: 'Room 12', short: 'Room 12', area: 'upper', pos: [4, 2], amb: 'room', surface: 'carpet',
      nouns: 'room 12, room twelve, miss lisles room, lisles room, twelve',
      desc: [
        { if: 'clue:settlement', say: 'Room 12 again, just as neat. The lilac bed that nobody has lain on, the lamp lit for nobody, the cane in its stand, the trunk with its lid not quite down.\nThe corridor is west.' },
        { say: 'Room 12 is lilac, and as neat as a drawer. The lamp is lit beside a bed that has been turned down and not got into. There are two armchairs, one worn and one covered with a clean sheet. A spirit kettle, a tin trunk, and by the door a china stand with a cane in it.\nThe corridor is west.' }
      ],
      exits: { w: 'corridor' },
      items: ['settlement'],
      noexit: NOEXIT
    },
    // ------------------------------------------------ the tower
    works: {
      name: 'The Clock Works', short: 'Clock works', area: 'tower', pos: [3, 1], amb: 'tower', surface: 'wood',
      nouns: 'works, clock works, clock room, tower, clockworks, clock tower, master clock, attic',
      desc: [
        { if: 'n_wind', say: 'The clock works. The great wheel is going round as if nothing had happened.' + UNSAID },
        { if: 'n_finale', say: 'The works, with every lamp lit. The great wheel goes round in the middle of it as slowly as a thought. The case stands open. On the far side, behind the ground glass of the dial, the shadows of two iron hands are very nearly one hand.' + UNSAID + '\nThe third floor is down the stair. The gallery is out, through the little glass door.' },
        { if: 'n_light', say: 'The works. Your lamp is still burning on the workbench, with its cloth on the floor beside it, and three silver trays are handing the light on to one another and up to the back of the dial. The great wheel turns in the middle of it, throwing spokes round the walls.' + UNSAID + '\nThe third floor is down the stair. The gallery is out, through the little glass door.' },
        { if: function (St) { return !!St.flags.n_set && !St.flags.n_light && !St.flags.n_lightwaste && between(St, '21:20', '21:35') && freeLisle(St); }, say: 'The works, in the dark. The bulbs behind the dial are out. Your lamp stands on the workbench with a tea cloth over it, and a thread of white light runs all round the hem. The great wheel goes on turning where you cannot see it.' + UNSAID + '\nThe third floor is down the stair. The gallery is out, through the little glass door.' },
        { if: function (St) { return !!St.flags.n_set && !St.flags.n_light; }, say: 'The works. Your lamp stands on the workbench under a tea cloth, with three silver trays propped at angles nobody would choose for tea. The great wheel turns. The back of the dial glows white from its own bulbs, with the numbers the wrong way round.' + UNSAID + '\nThe third floor is down the stair. The gallery is out, through the little glass door.' },
        { if: function (St) { return between(St, '21:20', '21:35') && freeLisle(St); }, say: 'The works, in the dark. The bulbs behind the dial are out. The great wheel goes on turning where you cannot see it, and a little town light comes in through the ground glass, with the shadow of the gallery across it.' + UNSAID + '\nThe third floor is down the stair. The gallery is out, through the little glass door.' },
        { if: 'clue:ownhand', say: 'The works of the great clock: a brass wheel taller than you are, going round so slowly that you only see it has moved. The tall clock case stands against it with its door on the latch. There is a tool board, a log cabinet, a workbench with a lamp[[oilcan| and an oil can]] on it, [[lantern|a brass lantern on a hook, ]]and on the far side the back of the dial, all its numbers the wrong way round.' + CASED + '\nThe third floor is down the stair. The gallery is out, through the little glass door.' },
        { say: 'You have been hearing it all evening without knowing: a slow brass wheel, taller than you are, turning in the middle of the floor. This is the works of the great clock. Against the wheel stands a tall case like a wardrobe, with a keyhole. There is a tool board, a cabinet of logbooks, a workbench with a lamp[[oilcan| and an oil can]] on it, [[lantern|a brass lantern on a hook, ]]and on the far side the back of the dial, as big as a dance floor, with all its numbers the wrong way round.' + CASED + '\nThe third floor is down the stair. The gallery is out, through the little glass door.' }
      ],
      exits: { d: { to: 'corridor', if: '!n_wind !n_finale', fail: HOLD }, out: { to: 'gallery', if: '!n_wind !n_finale', fail: HOLD } },
      items: ['log1909', 'dancecard', 'ownnote', 'lantern', 'oilcan'],
      noexit: NOEXIT
    },
    gallery: {
      name: 'The Clock Gallery', short: 'Gallery', area: 'tower', pos: [4, 1], amb: 'wind', surface: 'metal',
      nouns: 'gallery, clock gallery, balcony, ledge, catwalk',
      desc: [
        { if: 'n_railfix', say: 'The gallery. The rail is as sound as the day it was put up; you have leaned on every yard of it. Behind you the dial is as bright as noon. Below, the snow on the terrace has been trodden into a map of the evening.\nThe works are in, through the little glass door.' },
        { if: 'n_light', say: 'The gallery, white from end to end. Your own shadow goes out in front of you over the terrace, forty feet long, with a wrench in its hand. In the middle the snow has been pressed flat, where she knelt.\nThe works are in, through the little glass door.' },
        { if: function (St) { return between(St, '21:20', '21:35') && freeLisle(St); }, say: 'The gallery, in the dark. There is the rail, and past it a great deal of nothing, with lamps at the bottom. In the middle the snow has been pressed flat, as if somebody had only just been kneeling there. Nobody is.\nThe works are in, through the little glass door.' },
        { if: 'clock>=21:35 !al_lisle !n_named', say: 'The gallery: forty feet of iron grating and one thin rail between you and the terrace. The dial fills everything behind you. The snow on the grating has been walked in.[[redwool| Something red has caught on the foot of the post.]]\nThe works are in, through the little glass door.' },
        { say: 'The gallery: forty feet of iron grating, clean with snow, and one thin rail between you and the terrace. The dial fills everything behind you, so close that you could put your hand flat on ten to eight. In front there is only Corliss, all its little lamps, and the weather.\nThe works are in, through the little glass door.' }
      ],
      exits: { in: 'works' },
      items: ['redwool'],
      noexit: [{ say: 'Forty feet down, that way, and quickly. (The works are in, through the little glass door.)' }]
    }
  };

  // ================================================================ THINGS
  // two hundred and eleven, in words, as it is chalked up in fives inside the clock case
  var ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  var TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  function words(n) { var h = Math.floor(n / 100), r = n % 100; return (h ? ONES[h] + ' hundred' + (r ? ' and ' : '') : '') + (r < 20 ? ONES[r] : TENS[Math.floor(r / 10)] + (r % 10 ? '-' + ONES[r % 10] : '')); }
  // Abel is asleep in the elevator, with his ring on its hook
  function dozing(St) { return between(St, '23:00', '23:30') && !St.flags.n_named; }
  function railLoose(St) { return now(St) >= hm('21:35') && !St.flags.al_lisle && !St.flags.n_railfix; }
  // shut up in the clock case, and not taken out again
  function cased(St, k) { return !!(St.kase && St.kase[k] && St.items[k] === 'room:works'); }
  // 1909 is not in the cabinet when Miss Lisle goes to fetch it
  function gotBook(St) { return !!(St.flags.n_gotbook || (St.kase && St.kase.log1909)); }
  // what reading the 1909 book tells, in Abel's hand
  var BOOK1909 = 'You find the last page of it, in Abel’s handwriting:\nFRIDAY, DECEMBER 31, 1909. Rafferty broke his ankle on the ice, so it is me till four.\n8:50. Mrs. Penhallow and Miss L., 3 to 1. Chair. Furs, veil, dark glasses. Took the old lady’s hand to help her over the sill. Hands like ice. Lent her my muffler, the red one Mother made.\nDidn’t get it back.\n12:30. Same two, 1 to 3. Said good night to her. No answer. She never did like me.\n12:45. Dr. Loomis, 1 to 3, running. Mrs. P. found dead in her bed. God rest her.\nMissed all twelve.';
  var NOTDROP = function (t) { return { say: t }; };

  // the two halves of a silhouette, in the same pair of hands
  var HALVES = { if: 'has:hollow has:paperbaby', do: 'clue:hollow clue:paperbaby puzzle:silhouette', say: 'You lay the white card down on the nearest flat thing, and put the paper baby beside it.' };

  S.items = {
    watch: {
      name: 'wristwatch', article: 'your', nouns: 'watch, wristwatch, wrist watch, my watch, my own watch', art: 'mer_watch',
      desc: [
        { if: function (St) { return now(St) >= hm('20:10') && !St.flags.al_thorne; }, do: 'clue:tenmin set:k_tenminutes', say: 'Your own watch, with the cracked glass. It is ten minutes behind every other clock in this hotel. At seven it was not.' },
        { if: 'count:loops>=1', say: 'Your own watch, with the cracked glass. It says what the tall clock says, to the second. It is the only thing in the building that you brought with you, and it has gone back to seven with the rest.' },
        { say: 'Your own watch, with the cracked glass. The agency was particular about it: wear your own. It agrees with the tall clock to the second.' }
      ],
      keep: NOTDROP('The agency said to wear your own. They were quite particular about it.')
    },
    clockkey: {
      name: 'clock key', nouns: 'clock key, key, brass key, small brass key, abels key, a f key, the key', art: 'mer_clockkey', hand: false,
      desc: [
        { if: 'clue:ownhand', say: 'A brass key with a butterfly bow, worn thin where a thumb goes. A.F. is scratched on one wing. It opens the case of the great clock, and whoever has it on them when the clock strikes remembers the evening. You check your pocket for it more often than you would like.' },
        { do: 'clue:key', say: 'A brass key with a butterfly bow, worn thin where a thumb goes. A.F. is scratched on one wing. It is too small for a door and too good for a cupboard. It is the sort of key that winds something.' }
      ],
      onTake: { if: 'count:loops<1', do: 'clue:key sfx:key', say: 'It is warm. He must have been holding it for a long time.\n@abel: That’s the way. In the pocket. You’ll want it on you.\nHe watches until you have put it there. Behind you, four little lamps come on at the switchboard, one after another, and one of them seems to be purring.' },
      keep: NOTDROP('He asked you to hold on to it. You find that you would rather not put it down.')
    },
    program: {
      name: 'program', nouns: 'program, programme, card, printed card, evenings program, program card', art: 'mer_program',
      desc: { say: 'A stiff cream card, printed in brown:\nHOTEL MERIDIAN. CLOSING NIGHT. Tuesday, December 31, 1929.\nHalf past seven: Dinner, in the Ballroom.\nNine o’clock: Miss Ottilie Marchetti, at the piano.\nFive to midnight: the company is asked to step out upon the Terrace.\nMidnight: the New Year, by the Meridian’s own clock.\nOne minute past: Good night.' }
    },
    hatpin: {
      name: 'hatpin', nouns: 'hatpin, hat pin, pin, steel pin, jet pin', art: 'mer_hatpin',
      desc: 'Eight inches of good steel with a jet knob on the end. Somebody lost it in this hotel in 1911, and presumably a hat with it. It would go into a small lock very nicely.'
    },
    sherry: {
      name: 'glass of sherry', nouns: 'sherry, glass of sherry, glass, sherry glass, drink, tray of sherry', art: 'mer_sherry',
      desc: 'Two fingers of sherry, to the drop, in a small glass on a small round tray with a paper lace. It is the sort of tray that stands about in corridors outside bedroom doors.',
      verbs: {
        drink: { do: 'take:sherry', say: 'You drink Miss Lisle’s sherry. It tastes of raisins and bad conscience. There is plenty more in the carafe.' }
      }
    },
    fork: {
      name: 'yellow fork', nouns: 'fork, yellow fork, dinner fork, silver fork, brass fork', art: 'mer_fork',
      hidden: function (St) { return St.items.fork === 'room:ballroom' && now(St) < hm('19:30'); },
      desc: { do: 'clue:fork', say: 'A dinner fork with an M on the handle. The M is silver. The tips of the tines are yellow, where the silver has been eaten off them, and what is underneath is brass. It is plate, and not good plate. Nobody opened a grand hotel with this.' }
    },
    jakey: {
      name: 'second clock key', nouns: 'second clock key, second key, other key, other clock key, ja key, julius key, spare key, j a key', art: 'mer_jakey',
      desc: 'A brass key with a butterfly bow, twin to the one in your pocket. This one says J.A. Julius Auberon had two made: one for the man who wound the clock, and one for himself. Whoever carries it at midnight will remember, so it matters whose pocket it goes into. You could *give* it to somebody.',
      keep: NOTDROP('You are not leaving that lying about. You could give it to somebody, though. That is a different thing.')
    },
    hollow: {
      name: 'white card with a hole', nouns: 'white card, card, card with a hole, hole, hollow, empty silhouette, cut card, white card with a hole in it', art: 'mer_hollow',
      desc: [HALVES, { do: 'clue:hollow', say: 'A square of stiff white card, a little yellow at the edges, with a hole cut in it by somebody very good with scissors. The hole is a baby in profile: round forehead, button nose, one curl.\nOn the back, in Leonie’s handwriting:\n“Minnow, seven months. Corliss Fair, June 24, 1899. He gave me both pieces.”' }],
      combine: { paperbaby: HALVES }, verbs: { 'use:paperbaby': HALVES, 'put:paperbaby': HALVES }
    },
    paperbaby: {
      name: 'paper baby', nouns: 'paper baby, baby, silhouette, cut paper baby, paper, paper cutout, profile', art: 'mer_paperbaby',
      desc: [HALVES, { do: 'clue:paperbaby', say: 'A baby in profile, cut out of stiff white card with very small scissors. Round forehead, button nose, one curl. It has been carried in a pocketbook for so many years that the corners of the curl have gone soft.' }],
      combine: { hollow: HALVES }, verbs: { 'use:hollow': HALVES, 'put:hollow': HALVES }
    },
    silhouette: {
      name: 'whole silhouette', nouns: 'silhouette, whole silhouette, whole card, joined card, picture, profile', art: 'mer_silhouette',
      desc: 'The paper baby lies in the hole it came out of, and you can hardly find the edge with your thumbnail. It took thirty years and a hotel closing to get the two of them on one table.'
    },
    minnownote: {
      name: 'folded paper', nouns: 'folded paper, note, folded note, ottilies note, minnow note, paper under the door', art: 'mer_note',
      hidden: function (St) { return St.items.minnownote === 'room:corridor' && !(between(St, '22:30', '22:50') && !St.flags.al_leonie && !St.flags.al_ottilie); },
      desc: { do: 'clue:note set:k_note', say: 'A page torn out of a music book and folded twice. It says, in Ottilie’s handwriting, which goes uphill:\n“Meet me under the clock at five to midnight. I will be wearing green. You needn’t say anything. Minnow.”' },
      onTake: { do: 'clue:note set:k_note set:n_notetaken', say: 'You slide it out from under the door by its corner. It is a page torn out of a music book, and it is not addressed to you, or to anybody:\n“Meet me under the clock at five to midnight. I will be wearing green. You needn’t say anything. Minnow.”' }
    },
    archiveletter: {
      name: 'letter from the archive', nouns: 'letter, archive letter, letter from the archive, city archive letter, archives letter, miss halseys letter, mail', art: 'mer_letter',
      desc: { do: 'clue:letter clue:mail', say: 'It is on the stiff gray paper of the Corliss City Archive, and typed:\n“Dear Madame Auberon, We shall send a sledge for the forty elevator logbooks on Thursday, January 2. Would you kindly see that the volume for 1909 is on the top? The heirs of the late Mrs. Penhallow have written to us again. There is a question of what time she died.\nMr. Finch has promised to sit down with us, and remember. He tells us he remembers everything. E. Halsey, Archivist.”\nThe envelope has been stuck down twice. The second glue is yellower than the first, and it smells very faintly of lavender.' },
      take: [
        { if: 'here:leonie', say: '@leonie: That is addressed to me, clerk. You may read it. You have already read it. You may not walk off with it.' },
        { do: 'give:archiveletter sfx:paper', say: 'You put it in your inside pocket. A night clerk looks after the mail.' }
      ]
    },
    certificate: {
      name: 'death certificate', nouns: 'certificate, death certificate, penhallow certificate, 1910 certificate, mrs penhallows certificate', art: 'mer_certificate',
      hidden: '!n_files',
      desc: { do: 'clue:certificate', say: 'A form, filled in and signed in Dr. Loomis’s handwriting, the doctor before the doctor before this one:\n“AUGUSTA PENHALLOW, widow, 71. Found in her bed, Room 12, Hotel Meridian, by her companion. DATE OF DEATH: January 1, 1910. HOUR: a quarter to one, or shortly before. CAUSE: heart.\nJaw and both knees already quite stiff. The window had been left open. I put it down to the cold.”' }
    },
    settlement: {
      name: 'Mrs. Penhallow’s settlement', article: '', nouns: 'settlement, deed, deed of settlement, legal paper, papers, blue paper, penhallow settlement', art: 'mer_document',
      hidden: '!n_trunk',
      desc: { do: 'clue:settlement', say: 'Four pages on blue legal paper, sewn down the side with green silk, and typed:\n“I, AUGUSTA PENHALLOW, settle upon my companion AMITY LISLE, if she be in my service on the first day of January 1910, the use of Room 12 of the Hotel Meridian for her life, and three hundred dollars a quarter.\nShould I die before that day, nothing.”\nThe word nothing has been underlined once by the lawyer, and a second time, much harder, by somebody else.' },
      take: { say: 'It would be missed, and you would be the first person asked. You have read it. That will do.' }
    },
    scrap: {
      name: 'scrap of red leather', nouns: 'scrap, red scrap, scrap of leather, scrap of red leather, burnt leather, burned leather, leather, leather corner', art: 'mer_scrap',
      hidden: function (St) { return St.items.scrap === 'room:lounge' && !(now(St) >= hm('22:15') && !St.flags.n_named && !St.flags.al_lisle && !gotBook(St)); },
      desc: { do: 'clue:burnt', say: 'The corner of a book cover, red leather, burned along two edges. Three gilt figures are left on it: 9 0 9.' }
    },
    redwool: {
      name: 'strand of red wool', nouns: 'red wool, wool, strand, strand of wool, strand of red wool, red thread, thread', art: 'mer_redwool',
      hidden: function (St) { return St.items.redwool === 'room:gallery' && !railLoose(St); },
      desc: { do: 'clue:redwool', say: 'Two inches of red wool, off a mitten or the like. It is old wool in a new shape: it has a crimp in it all the way along, the way wool has when it has been something else for twenty years and somebody has unraveled it.' }
    },
    wrench: {
      name: 'Abel’s big wrench', article: '', nouns: 'wrench, big wrench, spanner, abels wrench, adjustable wrench', art: 'mer_wrench',
      desc: 'Two feet of black steel, with A.F. filed into the handle and a wisp of lilac wool in the jaws. It weighs about as much as a cat. Somebody of sixty-four carried it up two flights in a knitting bag.',
      keep: NOTDROP('You will hang on to that until the rail is done.')
    },
    cabinetkey: {
      name: 'small steel key', nouns: 'small key, steel key, small steel key, cabinet key, book key, books key, key to the cabinet, log cabinet key', art: 'mer_cabinetkey',
      hidden: function (St) { return St.items.cabinetkey === 'room:elevator' && !dozing(St); },
      desc: 'A small steel key with a paper tag on it that says BOOKS. It belongs to the log cabinet, up in the works.',
      onTake: [
        { if: function (St) { return dozing(St) && !!St.clues.gap; }, do: 'sfx:key', say: 'You turn the ring round to it with one finger, and work it off a quarter of an inch at a time. Abel says “Third floor,” quite clearly, and goes on sleeping.\nIt has a paper tag: BOOKS. And it is past eleven at night, when the one book you want has been ash for an hour.' },
        { if: function (St) { return dozing(St); }, do: 'sfx:key', say: 'You turn the ring round to it with one finger, and work it off a quarter of an inch at a time. Abel says “Third floor,” quite clearly, and goes on sleeping.\nIt has a paper tag: BOOKS.' }
      ],
      keep: NOTDROP('Leave it lying about and at seven o’clock it will be back on Abel’s ring. There is only one place in this hotel where a thing stays put, and that is the clock case.')
    },
    log1909: {
      name: '1909 logbook', nouns: 'log, logbook, 1909, 1909 log, 1909 logbook, log for 1909, logbook for 1909, red book, abels log, 1909 book', art: 'mer_logbook',
      hidden: function (St) { return St.items.log1909 === 'room:works' && !St.flags.n_books; },
      desc: { do: 'clue:log1909 clue:muffler', say: BOOK1909 },
      onTake: { say: 'You put 1909 under your arm. It is heavier than a year ought to be.' }
    },
    pawntickets: {
      name: 'bundle of pawn tickets', nouns: 'pawn tickets, tickets, bundle, bundle of tickets, pawn, pledge tickets, tea caddy tickets', art: 'mer_pawntickets',
      hidden: '!n_caddy',
      desc: { do: 'clue:pawn', say: 'Eleven pawn tickets in a rubber band, from a shop on Water Street, October to Christmas. Two dozen fish knives. One tureen. Forty-one dinner forks. A swan. The last one says: 3 trays, solid, and somebody has written REFUSED across it, and then, underneath, NOT THESE.' }
    },
    trays: {
      name: 'three silver trays', article: 'the', nouns: 'trays, silver trays, three trays, three silver trays, tray', art: 'mer_trays',
      desc: 'Three round trays, solid silver, polished so hard and so often that they have stopped being trays. You can see every hair on your head in them. They are the last real silver in the house.',
      keep: NOTDROP('Bastien would hear it from the ballroom, and would never forgive you.')
    },
    dancecard: {
      name: 'dance card', nouns: 'dance card, card, old dance card, dance program', art: 'mer_dancecard',
      hidden: '!n_case',
      desc: { do: 'clue:dancecard', say: 'A folded card on a silk cord, with a pencil no longer than a tooth. On the front, printed in gold: NEW YEAR’S BALL, 1909. Inside are twelve numbered lines for twelve dances, and on every one of them, in Abel’s handwriting:\n“A. Finch. A. Finch. A. Finch. A. Finch. A. Finch. A. Finch. A. Finch. A. Finch. A. Finch. A. Finch. A. Finch. A. Finch.”\nOn the back somebody else has written: “You were missed. L.A.”' }
    },
    ownnote: {
      name: 'pinned note', article: 'the', nouns: 'pinned note, note, own note, my note, note to the night clerk, letter, note in my handwriting, note in your handwriting, handwriting', art: 'mer_ownnote',
      hidden: '!n_case', hand: false,
      desc: { do: 'clue:ownhand', say: 'It is pinned at the height of your eyes, and it is in your own handwriting:\n“You won’t remember writing this. Neither will he.\n1. Whoever carries a clock key when it strikes, remembers.\n2. Whatever is shut up in this case when it strikes, stays. After that it seems to get into the habit.\n3. Look at the rail. Look at it twice.\nI asked him to give you his key. He said, What if I forget why? I said, That’s what the chalk is for.\nYou will say you never wrote this. Look at the g’s.”\nYou look at the g’s.' },
      take: { say: 'You leave it where it is. It has been shut up in here for a good many midnights, and it is the only letter you have ever had from yourself.' }
    },
    lantern: {
      name: 'brass lantern', nouns: 'lantern, brass lantern, new years lantern, abels lantern', art: 'mer_lantern',
      desc: 'A brass lantern with a red glass and a clear one. It has gone out on that gallery at five to midnight every New Year’s Eve for forty years.',
      take: { say: 'You put your hand on it, and think of who will come up those stairs at ten to twelve and look for it. You leave it on its hook.' }
    },
    oilcan: {
      name: 'oil can', nouns: 'oil can, oilcan, oil, can of oil, clock oil', art: 'mer_oilcan',
      desc: 'A little brass can with a spout like a heron’s beak. Clock oil, the best there is. It would stop anything squeaking.'
    },
    mittens: {
      name: 'red mittens', nouns: 'mittens, red mittens, parcel, gloves, present, knitted mittens', art: 'mer_mittens',
      desc: { do: 'clue:mittens', say: 'A pair of thick red mittens in tissue paper, with a card: “For midnight, Mr. Finch. The iron does get so cold. A.L.” They are beautifully made. The wool has a crimp in it all the way along, as wool has when it has been something else for twenty years.' },
      take: [
        { if: 'here:abel', say: '@abel: Those are mine. First present I’ve had since I don’t know when. It’d be a poor thing not to wear them.' },
        { say: 'They are somebody’s present. You fold the tissue paper back over them.' }
      ]
    },
    tickets: {
      name: 'two train tickets', article: '', nouns: 'train tickets, tickets, two tickets, railroad tickets, envelope, coast tickets', art: 'mer_traintickets',
      desc: { do: 'clue:tickets', say: 'Two tickets in a railroad envelope. CORLISS TO THE COAST, the 10:15, Thursday, January 2. First class. Both are made out in ink: Mme. L. Auberon. Mr. A. Finch.\nHe has not been told. There is a third thing in the envelope, a slip in Leonie’s handwriting:\n“Ask him properly.”' },
      take: { say: 'You put them back exactly as they were, with the slip on top. Some things are not a night clerk’s business until somebody is dead of them.' }
    }
  };
  // What is hidden where it belongs is in plain sight in the clock case, when the case is open.
  Object.keys(S.items).forEach(function (k) {
    var it = S.items[k], h = it.hidden;
    it.hidden = function (St) {
      if (cased(St, k)) return !St.flags.n_case;
      return typeof h === 'function' ? h(St) : typeof h === 'string' ? !St.flags[h.slice(1)] : false;
    };
  });

  // ================================================================ THE FURNITURE OF THE PLACE
  // a refusal: it is said, and costs none of the evening
  function no(cond, text) { return { if: cond, say: text, do: function (ctx) { ctx.ok = false; } }; }
  function lineBusy(St) { return between(St, '21:05', '21:25') && !St.flags.al_thorne && notOut(St); }
  function wasDark(St) { return now(St) >= hm('21:35') && !St.flags.al_lisle; }
  var BUSY = no(lineBusy, 'Mr. Thorne has the telephone, and the cord wound twice round his fist.');
  var EXCHANGE = [
    BUSY,
    { if: function (St) { return between(St, '21:20', '21:35') && freeLisle(St); }, do: 'clue:darkdial set:k_dark sfx:dial', say: 'You turn the crank. “Corliss Exchange,” says a woman with a cold. “Meridian? Pearl here. Your clock’s gone out. Twenty past nine by it, and then nothing, like a hat put over it. The whole town’s at its windows. How’s anybody supposed to know when it’s next year?”' },
    { if: function (St) { return wasDark(St) && !St.flags.al_thorne; }, do: 'clue:darkdial clue:callslip clue:number set:k_dark set:k_call sfx:dial', say: 'You turn the crank. “Corliss Exchange,” says a woman with a cold. “Meridian? Pearl here. Four dollars and twenty cents, before I forget. Harbor 4117, long distance, from your lobby telephone. On at five to nine, off at a quarter past, by our clock. We set ours by the railroad. Yours is ten minutes fast, did you know? It was right at supper.”\nShe blows her nose.\n“And it went out. Twenty past nine by it, and still out at half past. I had forty calls. People down here can’t see to be in a hurry.”' },
    { if: function (St) { return wasDark(St); }, do: 'clue:darkdial set:k_dark sfx:dial', say: 'You turn the crank. “Corliss Exchange. Meridian? Pearl here. Your clock went out, did you know? Twenty past nine by it, and still out at half past. I had forty calls. People down here can’t see to be in a hurry.”' },
    { say: 'You turn the crank{fx:dial}. “Corliss Exchange,” says a woman with a cold. “Oh, you’re the new one. I’m Pearl. The road’s gone and the plow won’t be up before six in the morning, so if you’re thinking of leaving, don’t. Lovely clock you’ve got. I can see it from here. I set my supper by it.”' }
  ];
  var HARBOR = [
    BUSY,
    { if: 'clue:clause', say: 'You have had what Mr. Tillinghast has to give. He charges by the quarter of an hour, and he sounded like a man who would remember your voice.' },
    { if: 'clock<21:05', do: 'clue:clause sfx:dial', say: '“Harbor 4117,” you say, in as few words as you can. There is a good deal of clicking, and then a dry voice, a long way off, with a dinner going on behind it.\n“Tillinghast. Is that Thorne? You’re early. If this is Rider B again, I shall read it to you once more, slowly, and then I shall go back to my soup.\n‘Should the Vendor die before the stroke of midnight, by the Meridian’s own clock, this instrument is void, and the deposit is forfeit.’ She must be alive when it strikes, Lucian. Alive, and holding a pen. If that woman so much as catches cold, you have lost every cent you borrowed. Wrap her up.”\nYou say thank you, in as few words as you can.' },
    { do: 'sfx:dial', say: '“Harbor 4117? He’s gone home, honey,” says Pearl. “Hung up on your Mr. Thorne at a quarter past, our time, and told me to pull the plug out if he rang again. You want him, you want to catch him before nine.”' }
  ];
  var SHERIFF = [
    BUSY,
    { if: 'n_named', do: 'sfx:dial', say: '“Sheriff.”\nYou tell him. It takes some time.\n“Anybody hurt?”\n“No.”\n“Well,” he says, after a while. “That’s a nice change. I’ll come up behind the plow, at six. Give her something hot, and count your spoons.”' },
    { if: 'clue:rail_loose', do: 'sfx:dial', say: '“Sheriff.”\nYou tell him that somebody is going to be killed at two minutes to midnight.\n“Has anybody been hurt?”\n“Not yet.”\n“Then call me when they have.”\nHe is not an unkind man. You can hear him wondering whether to ask if you have been drinking, and deciding that it is New Year’s Eve.' },
    { do: 'sfx:dial', say: '“Sheriff. No, the road’s shut. No, tomorrow. Happy New Year.”' }
  ];
  function fives(St) { return words(210 + n0(St, 'loops')); }
  function theCase(ctx) {
    var St = ctx.S, first = !St.clues.plate, extra = '';
    if (St.flags.n_wind) { ctx.act('puzzle:nightspring'); return; }
    ctx.act('set:n_case sfx:unlock');
    if (St.items.cabinetkey === 'room:works') extra = '\nThe small steel key is on its nail, where you shut it up. It has been through a midnight, and it does not look any the worse.';
    if (first) {
      ctx.act('clue:plate clue:chalk clue:tally');
      ctx.say('The clock key goes in as if it had been expected. The door swings open without a sound, because somebody keeps it oiled.\nInside, a pendulum as long as you are goes to and fro, taking its time. Behind it is a train of small steel wheels that does not seem to belong to the rest, with a crank folded flat against it. There is a brass plate:\n“AMBRY, 1889. ONE EVENING, TO BE RETURNED. A CHARGE IS MADE.”');
      ctx.say('The inside of the door is covered with chalk. Most of it is strokes, in neat fives, like a prisoner’s. You count them, because you cannot help it. There are ' + fives(St) + '. Over them, in capitals:\nIF SHE FALLS WIND IT BACK. TWELVE TURNS. DON’T STOP TO THINK. A.F.\nA dance card hangs on a nail by its cord. And at the height of your eyes somebody has pinned up a folded note.');
      return;
    }
    ctx.say('You open the clock case. The pendulum, the small steel wheels, the crank. ' + capital(fives(St)) + ' strokes of chalk now, and over them, in capitals: IF SHE FALLS WIND IT BACK. TWELVE TURNS. DON’T STOP TO THINK. A.F.' + (St.flags.chalk_anybody ? ' Somebody has crossed out SHE, since you last looked, and put ANYBODY.' : '') + '\nThe dance card is on its nail. The note is on its pin.' + extra);
  }
  function theCabinet(ctx) {
    var St = ctx.S, t = now(St), got = gotBook(St), taken = got || (t >= hm('21:30') && freeLisle(St)), key = St.items.cabinetkey === 'A' || St.flags.n_books, held = St.items.log1909 === 'A';
    if (key) {
      St.flags.n_books = 1; ctx.act('sfx:unlock');
      if (got) { ctx.say('The cabinet stands open. There is a gap where 1909 was, and ' + (held ? 'it is under your arm.' : cased(St, 'log1909') ? 'it is in the clock case, where you shut it up.' : 'for once you know who has it.')); return; }
      if (taken) { St.items.log1909 = null; ctx.act('clue:gap'); ctx.say('The small key turns, and the glass door opens, and you run your finger along the backs of the books: 1907, 1908, 1910. You are too late for the one between them. It wants to be opened before twenty past nine.'); return; }
      St.flags.n_gotbook = 1;
      ctx.act('give:log1909 sfx:page');
      ctx.say('The small key turns, and the glass door opens. Forty red books, one for each year, in Abel’s neat gilt figures. You run your finger along them: 1907, 1908, 1909. It comes off the shelf with a little sigh of dust. You have it in your hands.' + (St.clues.hollow && !St.clues.basket ? '\nYour finger has stopped on another one, farther along: 1899.' : ''));
      return;
    }
    if (got) { ctx.say('Thirty-nine red logbooks behind glass, and a space the width of a thumb. This time you know where 1909 is.'); return; }
    if (taken) { ctx.act('clue:gap'); ctx.say('Forty red logbooks behind glass, one for each year since the opening. No: thirty-nine. 1907, 1908, and then a space the width of a thumb, and 1910. The cabinet is locked. There is not a mark on it. Whoever took 1909 has a key, and locked up after.' + (St.clues.ringoff ? '\nAbel keeps his on his ring. The ring is on its hook at eleven.' : '')); return; }
    ctx.say('Forty red logbooks behind a locked glass door, one for each year since the opening: 1889, which has one page in it, to 1928. Every passenger, every floor, every night. 1909 is between 1908 and 1910, where you would expect it to be.' + (St.items.cabinetkey === 'room:works' ? ' And you know where the key is: on its nail in the clock case, where you shut it up yourself.' : St.clues.gap ? ' Later on, it will not be. You need Abel’s small key, and he keeps it on his ring.' : ''));
  }
  function theRail(ctx) {
    var St = ctx.S, t = now(St), h = St.items.wrench === 'A';
    if (St.flags.n_railfix) { ctx.say('You lean on it with both elbows, in the place where the paint is worn. It holds. It will hold for anybody.'); return; }
    if (h && St.flags.n_named) { fixRail(ctx); return; }
    if (St.flags.al_lisle) { ctx.say('Nobody has touched the rail this evening. She has other things on her mind, and you are most of them.'); return; }
    if (t < hm('21:20')) {
      ctx.act('clue:rail_sound');
      ctx.say((St.flags.s_rail ? 'You try it again, the way you would try a tooth. It is' : 'You put your hand on it. Then you put your weight on it. The rail is') + ' as sound as a ship. In the middle, right under the figure six, the paint has been worn away in two smooth places a man’s elbows apart. At the foot of the post there are two bolts as thick as your thumb, with forty coats of paint over them.');
      St.flags.s_rail = 1;
      return;
    }
    ctx.act('clue:rail_loose sfx:creak');
    ctx.say('You do not put your weight on it. You put one finger on it, in the worn place, and the whole middle length of the rail moves out over the terrace by an inch, and comes back.\nThe two bolts at the foot of the post are standing out of their holes. The paint round them is cracked, and the metal under it is bright. They have not been cut, and they have not rusted. They have been undone.');
  }
  function fixRail(ctx) {
    ctx.act('set:n_railfix sfx:lock');
    ctx.say('The wrench fits the bolts as if it had known them all its life. Half a turn, a turn, and then one more with your boot against the post. When you have done the second one you stand up and lean on the rail with both elbows, over forty feet of nothing. It does not so much as creak.');
  }
  // leaning on a loose rail; a hand in the small of the back; a gate open on an empty shaft
  function youFall(ctx, text) {
    ctx.say(text);
    ctx.act('sfx:whoosh');
    ctx.say('The next thing you know about is a very large clock, striking, and the doormat under your feet.');
    newEvening(ctx, 'abel');
  }
  var LEAN = [
    { if: function (St) { return railLoose(St); }, do: function (ctx) { youFall(ctx, 'You know perfectly well what it will do. You lean on it all the same, only a little, only to see. There is no crack and no warning. It goes away from you like a drawer sliding out, and you go with it.'); } },
    { say: 'You lean on the rail and look at Corliss. It holds you up without giving it a thought.' }
  ];
  var NOTYET = [
    { if: 'n_lightwaste', say: 'You have had your minute, and used it on an empty terrace. It will have to be another evening.' },
    { if: 'clock>=21:30', say: 'She has gone in, and the bulbs behind the dial are on again. There is nothing now for the light to show. It will have to be another evening.' },
    { say: 'You lift one corner of the cloth, and a white line jumps across the floor, and you put the corner down again. Not yet. At twenty past nine she will come up here, and put out the bulbs, and go out on the gallery. Then.' }
  ];
  var PRICKED = 'You get as far as two fingers.\n@lisle: Not in there, dear. You’ll prick yourself,\nsays Miss Lisle. She has not turned her head. A small felt slipper has come down on the top of the bag, and you would not have believed what it weighs.';
  function setLamp(ctx) {
    var St = ctx.S;
    if (St.flags.n_light) { ctx.say('It is still burning. There is nobody on the other side of the glass now but the snow.'); return; }
    if (St.flags.n_lightwaste) { ctx.say('You have had your minute, and used it on an empty terrace. It will have to be another evening.'); return; }
    if (St.flags.n_set) { ctx.say('Your lamp is ready under its tea cloth, and the three trays are where they ought to be. All it wants is the right minute: twenty past nine, when she has put out the bulbs and gone outside.'); return; }
    if (!(St.ch >= 5 || St.solved.tonight)) { ctx.say('The oil lamp is to see by. The other one, on a jointed brass arm, is a carbide lamp for close work, with a reflector behind it. It throws a white beam as straight as a ruler and brighter than all the bulbs behind the dial put together. Beside it are an oil can, a rag, and half of Abel’s sandwich.'); return; }
    if (St.items.trays !== 'A') { ctx.say('The carbide lamp is brighter than all the bulbs behind the dial put together. If somebody were out on the gallery in the dark, and this were behind the dial, all Corliss would see her shadow. But the great wheel and the clock case stand in between. The beam would have to go round them.\nThat wants three mirrors. ' + (St.clues.pawn || St.flags['caught:bastien_silver'] ? 'Bastien has three trays you can see your face in, the last real silver in the house.' : 'There is nothing up here you could see your face in.')); return; }
    if (St.solved.mirrors) { ctx.act('set:n_set remove:trays'); ctx.say('You know where they go by now. One against the workbench, one on the coat hook, one on the beam over the clock case. You light the lamp, see the white spot jump on to the back of the dial, and put a tea cloth over it before anybody in Corliss can wonder.'); return; }
    ctx.act('puzzle:mirrors');
    ctx.say('You prop the first of Bastien’s trays against the workbench, and light the lamp.');
  }
  function theCloth(ctx) {
    var St = ctx.S;
    if (!St.flags.n_plan) { ctx.say(LIGHT_ALONE); ctx.act('set:n_lightwaste sfx:reveal'); St.flags.n_set = 0; return; }
    ctx.act('set:n_light set:k_light sfx:gasp sfx:reveal');
    ctx.say(THE_LIGHT);
    ctx.act('give:wrench');
  }
  var RIDE = [
    { if: function (St) { return dozing(St); }, do: 'sfx:elevator go:corridor', say: 'You reach across him, very slowly, and put the lever over. “Third floor,” says Abel Finch, without waking up. “Mind the step.”' },
    { if: 'here:abel', do: 'sfx:elevator go:corridor', say: 'You put out a hand for the lever, and there is a white glove on it already.\n@abel: Third, was it?\nHe has the gate shut and the floor moving before you can say that you only wanted to know what it felt like.' },
    { do: 'sfx:elevator go:corridor', say: 'You shut the gate, and put the lever over as you have seen him do it. The hotel goes down past you, a floor at a time. You stop four inches too high, and step down.' }
  ];
  function sit(room, name, nouns, desc, over) {
    var f = { room: room, name: name, nouns: nouns, desc: desc, chipLabel: 'Wait here until something happens', chipCmd: 'wait until something happens' };
    for (var k in over || {}) f[k] = over[k];
    return f;
  }

  S.features = {
    // ------------------------------------------------ the lobby
    switchboard: {
      room: 'lobby', name: 'switchboard', nouns: 'switchboard, board, plugs, cords, lamps, calls', chipLabel: 'Answer the switchboard', chipCmd: 'examine switchboard',
      desc: [
        { if: '!has:clockkey', say: 'A small wooden switchboard with brass plugs on cloth cords. Not one of its lamps is lit. Abel is still looking at the key he has put down on the desk.' },
        { if: 'solved:switchboard clock>=20:05', say: 'The switchboard. No lamps. Everybody who might ring you is under the same roof, and most of them would sooner shout.' },
        { if: 'solved:switchboard', say: 'Lounge to the surgery, bar to the office, ballroom to the elevator, and Room 14 to the pantry, for a saucer of milk. You do it standing up now, with one hand.' },
        { do: 'puzzle:switchboard', say: 'Four lamps are lit on the board, and four brass plugs are lying in their sockets. The agency’s letter said NO EXPERIENCE NEEDED.' }
      ]
    },
    desk: {
      room: 'lobby', name: 'message pad', nouns: 'desk, front desk, pad, message pad, blotter, messages, your desk', chipLabel: 'Look over the desk', chipCmd: 'examine message pad',
      desc: [
        { if: function (St) { return now(St) >= hm('21:30') && freeLisle(St) && !St.flags.al_thorne; }, do: 'set:k_dark set:k_call', say: 'There is a message on the pad, in Mr. Thorne’s capitals:\n“9:25. EXCHANGE RANG. SAYS YOUR CLOCK HAS GONE OUT. WHAT DO THEY WANT ME TO DO. ALSO WANTS $4.20 FOR MY CALL. I DISPUTE THAT. RING THEM. L.T.”' },
        { if: 'count:loops>=1', say: 'Your desk: a blotter, a brass bell, a pad for messages with nothing on it yet. The pencil has your teeth marks in it already. You only put it in your mouth at ten.' },
        { say: 'Your desk: a blotter, a brass bell, a pad for messages with nothing on it. A new pencil. Somebody has squared everything with the edge of the wood, and you know without being told that it was the owner.' }
      ]
    },
    telephone: { room: 'lobby', name: 'telephone', nouns: 'telephone, phone, lobby telephone, exchange, corliss exchange, pearl, operator', chipLabel: 'Ring the Corliss Exchange', chipCmd: 'use telephone',
      desc: 'The lobby telephone lives in a little nook of its own, so that people can be overheard in comfort. It goes through the Corliss Exchange, at the bottom of the hill.',
      verbs: { use: EXCHANGE, call: EXCHANGE, ring: EXCHANGE, turn: EXCHANGE, take: EXCHANGE } },
    harborline: { room: 'lobby', if: 'clue:number', like: 'telephone', name: 'Harbor 4117', proper: true, nouns: 'harbor 4117, harbor, 4117, long distance, harbour 4117, tillinghast', chipLabel: 'Ring Harbor 4117', chipCmd: 'ring harbor 4117',
      desc: [{ if: 'clue:clause', say: 'Mr. Thorne’s lawyer. You have had what he has to give.' }, { say: 'The number Mr. Thorne asks for at five past nine. You could ask for it yourself, some evening before he does. He has not told anybody what is in Rider B. His lawyer might.' }],
      verbs: { use: HARBOR, call: HARBOR, ring: HARBOR, turn: HARBOR } },
    sheriff: { room: 'lobby', if: 'clue:rail_loose', like: 'telephone', name: 'sheriff’s number', nouns: 'sheriff, sheriffs number, police, corliss 9, law', chipLabel: 'Ring the sheriff', chipCmd: 'ring sheriffs number',
      desc: 'It is written inside the cover of the message pad: SHERIFF, CORLISS 9. FIRE, CORLISS 9 ALSO.',
      verbs: { use: SHERIFF, call: SHERIFF, ring: SHERIFF } },
    bellboard: {
      room: 'lobby', name: 'bell board', nouns: 'bell board, bellboard, bells, flags, room flags, speaking tube, tube', chipLabel: 'Look at the bell board', chipCmd: 'examine bell board',
      desc: [
        { if: function (St) { return now(St) >= hm('21:10') && freeLisle(St); }, do: 'set:k_sherry', say: 'Forty little flags behind glass, one for each of the better rooms, and a speaking tube with a whistle in it. The flag for Room 12 has dropped. It drops at ten past nine: a sherry, two fingers, leave it outside the door.' },
        { say: 'Forty little flags behind glass, one for each of the better rooms, and a speaking tube with a whistle in it. When a guest pulls a cord, a flag drops. None of them has dropped yet.' }
      ]
    },
    keyrack: { room: 'lobby', name: 'key rack', nouns: 'key rack, keyrack, rack, keys, room keys, hooks', chipLabel: 'Look at the key rack', chipCmd: 'examine key rack',
      desc: 'Forty hooks, and on nearly every one a brass key with a fob like a pear. The hook for 12 has two empty nails: Miss Lisle keeps hers, both of them. The key of 14 is there, and so is a small quantity of black fur.' },
    lobbyclock: {
      room: 'lobby', name: 'tall clock', nouns: 'tall clock, lobby clock, clock, grandfather clock, long clock', chipLabel: 'Look at the tall clock', chipCmd: 'examine tall clock',
      desc: [
        { if: function (St) { return now(St) >= hm('20:10') && !St.flags.al_thorne; }, do: 'clue:tenmin set:k_tenminutes', say: 'The tall clock beside the elevator. It is wired to the great clock in the tower, as every clock in the house is, and does what it is told. Your own watch says ten minutes less than it does. At seven they agreed.' },
        { if: 'clue:twoclocks', say: 'The tall clock beside the elevator. If two people in a hotel say “under the clock,” this is the one they mean, unless one of them has lived all her life beneath the other.' },
        { say: 'The tall clock beside the elevator, wired to the great clock in the tower. There is a patch in front of it where the tile is worn. It is where people have always stood to be found.' }
      ]
    },
    photos: {
      room: 'lobby', name: 'forty photographs', nouns: 'photographs, photos, forty photographs, pictures, frames, wall, photograph', chipLabel: 'Look at the forty photographs', chipCmd: 'examine forty photographs',
      desc: [
        { if: 'clue:tookabel', say: 'Forty New Year’s midnights, four rows of ten. Thirty-nine of them are the same picture. A man with a lantern, both elbows on the rail, always in the same place. You look at the place now, and not at the man.' },
        { do: 'clue:photos', say: 'Forty photographs in four rows of ten, one for every New Year’s midnight since the house opened. They are all the same picture: the great dial, the iron gallery, and a man in burgundy with a lantern, leaning on the rail on both elbows. In the first he is twenty-three. You can watch his mustache go white from left to right. He never moves. You could lay a ruler along the rows and it would go through his heart forty times.\nNo: thirty-nine. The one marked 1910 is a photograph of something else.' }
      ]
    },
    photo1910: {
      room: 'lobby', if: 'clue:photos', name: 'photograph marked 1910', nouns: '1910, 1910 photograph, photograph marked 1910, terrace photograph, photograph of 1910, odd photograph', chipLabel: 'Look closely at the one marked 1910', chipCmd: 'examine photograph marked 1910',
      desc: [
        { if: 'solved:photograph', say: 'Midnight, January 1, 1910. Sixty people on the terrace with their breath standing over them like speech. And one old lady in furs in a wheeled chair, sitting very straight, with nothing over her at all.' },
        { do: 'puzzle:photograph', say: 'That year the photographer had had some of the champagne, and turned round, and took the guests instead of the clock. MIDNIGHT, JANUARY 1, 1910. There are sixty of them out in the snow in their evening clothes, shouting. There is a reading glass on a chain beside it, for people looking for their grandmothers.' }
      ]
    },
    lostbox: {
      room: 'lobby', name: 'lost-and-found box', nouns: 'lost and found, lost and found box, lost box, box, lost property, found box', chipLabel: 'Look in the lost-and-found box', chipCmd: 'search lost-and-found box',
      desc: [
        { if: 'has:hatpin', say: 'One evening glove, left. A child’s boot. Somebody’s teeth. A pair of spectacles for looking at something very small. Nobody has come back for any of it. You feel, without knowing why, that somebody will.' },
        { do: 'give:hatpin sfx:pickup', say: 'One evening glove, left. A child’s boot. Somebody’s teeth. A pair of spectacles for looking at something very small. And a steel hatpin eight inches long, which you find with your thumb. You put it behind your lapel, where it can’t do that again.' }
      ]
    },
    stool: sit('lobby', 'clerk’s stool', 'stool, clerks stool, seat, your stool', 'A high stool with a cushion that has been sat on by a great many people waiting for something to happen. Waiting is most of what a night clerk is for.'),
    register: {
      room: 'lobby', if: 'ch>=1 !n_wind !n_finale', name: 'hotel register', nouns: 'register, hotel register, guest book, arrivals, book of arrivals', chipLabel: 'Let the evening run on to midnight', chipCmd: 'wait until midnight',
      desc: 'A register the size of a paving stone, for signing arrivals into. There is one entry for tonight. It is yours, in your bad handwriting, with the ink not quite dry. You could sit here and rule lines in it till midnight, if you have done all you can with this evening.'
    },
    noon: {
      room: ['lobby'], if: 'ch>=1 solved:switchboard', name: 'Noon', proper: true, nouns: 'cat, noon, hotel cat, black cat, the cat', chipLabel: 'Say good evening to Noon', chipCmd: 'examine noon',
      desc: 'Noon, the hotel cat, black, with one white paw. She is asleep on the hotel register, across today’s date. When you say good evening she opens one eye. Everybody else in this building looks at you as if they had never seen you before.'
    },
    frontdoors: { room: 'lobby', name: 'front doors', nouns: 'front doors, doors, glass doors, main doors', chip: false, desc: 'Two glass doors with brass handles in the shape of an M, and the snow going past behind them. They are not locked. There is simply nowhere to go.' },

    // ------------------------------------------------ the elevator
    logbook: {
      room: 'elevator', name: 'tonight’s log', proper: true, nouns: 'log, tonights log, logbook, elevator log, log book, book', chipLabel: 'Read tonight’s log', chipCmd: 'read tonight’s log',
      desc: { do: tonightsLog }
    },
    lever: { room: 'elevator', name: 'brass lever', nouns: 'lever, brass lever, handle, crank, buttons', chip: false, desc: 'One lever, three notches. The brass is worn down on the side toward the folding seat, by one hand.', verbs: { pull: RIDE, push: RIDE, use: RIDE, turn: RIDE, move: RIDE } },
    keyhook: {
      room: 'elevator', name: 'key hook', nouns: 'hook, key hook, ring, key ring, ring of keys, abels ring, abels keys, keys', chipLabel: 'Look at the key hook', chipCmd: 'examine key hook',
      desc: [
        { if: function (St) { return dozing(St) && St.items.cabinetkey === 'room:elevator'; }, do: 'clue:ringoff', say: 'Abel’s ring of keys, on the hook by the lever, a foot from his ear. A front-door key, a boiler key, nine you could not name, and one small steel one with a paper tag that says BOOKS.' },
        { if: function (St) { return dozing(St); }, do: 'clue:ringoff', say: 'Abel’s ring of keys, on the hook by the lever, with a gap in it where the small one was.' },
        { if: 'clue:ringoff', say: 'An empty hook. The ring is on his belt. At eleven he will hang it up here and shut his eyes for twenty-five minutes.' },
        { say: 'An empty hook, for a ring of keys. The ring is on Abel’s belt.' }
      ]
    },
    bench: sit('elevator', 'velvet bench', 'bench, velvet bench, seat, passenger bench', 'A buttoned velvet bench, for ladies and people who have dined. You can sit at the back of the car and be no more noticed than the mirror.'),

    // ------------------------------------------------ the office
    drawer: {
      room: 'office', name: 'Julius’s desk drawer', proper: true, nouns: 'drawer, desk drawer, locked drawer, julius desk, juliuss desk, fathers desk, old desk', chipLabel: 'Try the locked drawer', chipCmd: 'open drawer',
      desc: theDrawer(), verbs: { open: theDrawer(), unlock: theDrawer(), pick: theDrawer(), 'use:hatpin': theDrawer(), 'unlock:hatpin': theDrawer(), 'open:hatpin': theDrawer(), 'open:clockkey': { say: 'The clock key is too big for it, and the wrong shape altogether.' }, 'use:clockkey': { say: 'The clock key is too big for it, and the wrong shape altogether.' }, 'unlock:clockkey': { say: 'The clock key is too big for it, and the wrong shape altogether.' } }
    },
    contract: {
      room: 'office', if: 'clock>=20:45 !al_thorne', name: 'contract', nouns: 'contract, bill of sale, sale, deed of sale, agreement, papers', chipLabel: 'Read the contract', chipCmd: 'read contract',
      desc: { do: 'clue:stroke set:k_quarrel', say: 'Fourteen pages, for four walls and a clock. It is typed:\n“…the said Hotel MERIDIAN, with its tower, its fittings and its goodwill, upon the signature of the Vendor, to be given at the stroke of midnight, by the Meridian’s own clock, and not before.”\nThe signature line is blank. The pen is exactly parallel to it. On the last page there is a pinhole, and the rusty shadow of a paper clip, and the words: See Rider B. There is no Rider B.' }
    },
    julius: { room: 'office', name: 'portrait of Julius Auberon', nouns: 'portrait, julius, painting, julius auberon, father, picture', chip: false, desc: 'Julius Auberon, 1889, in oils. He has built a grand hotel on a hill with no road to it, and he is waiting for you to say so. A watch chain crosses his vest, and on the chain, painted with great care, is a very small key. They buried him in that vest.' },
    lettertray: { room: 'office', name: 'letter tray', nouns: 'tray, letter tray, mail tray, in tray', chip: false, desc: 'A wire tray for the mail. Miss Lisle has always sorted it. She says that it makes her feel useful.' },

    // ------------------------------------------------ the lounge
    mutoscope: {
      room: 'lounge', name: 'mutoscope', nouns: 'mutoscope, machine, peep show, moving picture machine, moving picture, film machine, reel, penny', chipLabel: 'Turn the handle of the mutoscope', chipCmd: 'examine mutoscope',
      desc: [
        { if: 'solved:reel', say: 'THE BALL. NEW YEAR’S EVE, 1909. You turn it again. They waltz again. The hand slides off the arm of the chair, and the companion puts it back again, without looking. She has been doing that for twenty years, in there, whenever anybody had a penny.' },
        { do: 'puzzle:reel', say: 'An iron machine with a brass hood to put your face in and a handle to turn. The card on it says: THE BALL. NEW YEAR’S EVE, 1909. ONE PENNY. There is a penny in the slot already, on a thread, so that it can be used again. Somebody in this house is careful with money.' }
      ]
    },
    fireplace: {
      room: 'lounge', name: 'fireplace', nouns: 'fire, fireplace, hearth, grate, ash, ashes, coals', chipLabel: 'Look in the fireplace', chipCmd: 'search fireplace',
      desc: [
        { if: function (St) { return between(St, '22:00', '22:15') && freeLisle(St) && !gotBook(St); }, say: 'Miss Lisle has the tongs, and is not going to give them to you. Large ruled pages curl up one at a time, and you can see a great many small neat times of day going brown.' },
        { if: function (St) { return now(St) >= hm('22:15') && freeLisle(St) && !gotBook(St) && St.items.scrap === 'room:lounge'; }, do: 'set:k_burning clue:burnt', say: 'The grate is choked with gray flake, page on page of it, that falls to nothing when you breathe. The tongs are lying across the arm of Miss Lisle’s chair, and they are still warm. In the corner, where the heat did not reach, there is a scrap of red leather, with three gilt figures on it: 9 0 9.' },
        { if: function (St) { return now(St) >= hm('22:15') && freeLisle(St) && !gotBook(St); }, say: 'The grate is choked with gray flake, page on page of it, that falls to nothing when you breathe. The tongs are lying across the arm of Miss Lisle’s chair. There is nothing in the corner now. You have it.' },
        { say: 'A good fire of apple logs. The chair with the best of it is Miss Lisle’s.' }
      ]
    },
    lislechair: { room: 'lounge', name: 'Miss Lisle’s chair', proper: true, nouns: 'chair, miss lisles chair, footstool, lisles chair', chip: false, desc: 'The best chair in the lounge. From here you can see the fire, both doors, the bar mirror, and, in the bar mirror, the lobby. Nobody could sit here for thirty years and not know everything.' },
    knitbag: {
      room: 'lounge', if: 'here:lisle', name: 'knitting bag', nouns: 'knitting bag, bag, knitting, wool, needles, workbag', chipLabel: 'Look at the knitting bag', chipCmd: 'examine knitting bag',
      desc: [
        { if: 'solved:alibi', do: 'clue:wrench', say: 'She has gone to see to the fire, and the bag has fallen open. There is lilac wool and red wool, and the red has a crimp in it all the way along. Under the wool there are two feet of black steel with A.F. filed into the handle.\n@lisle: Are you fond of knitting?\nShe has not turned round.' },
        { say: 'A carpetbag with wooden handles, between her chair and the wall. Lilac wool. Red wool, for a present. Miss Lisle rests one small slipper on it as she works. When she moves the slipper, something in the bottom of the bag clinks.' }
      ],
      verbs: { search: { if: 'clue:wrench', say: PRICKED }, take: { say: PRICKED }, open: { say: PRICKED } }
    },
    bagwrench: {
      room: 'lounge', if: 'here:lisle clue:wrench !al_lisle', name: 'wrench in the knitting bag', nouns: 'wrench, abels wrench, abels big wrench, spanner, black steel', chip: false,
      desc: 'Two feet of black steel, under the lilac wool and the red. She has turned the heel of a sock round the jaws of it, so that it shall not clink.',
      verbs: { take: { say: PRICKED }, pull: { say: PRICKED }, use: { say: PRICKED } }
    },
    armchair: sit('lounge', 'spare armchair', 'armchair, spare armchair, sofa, seat', 'An armchair that has kept the shape of somebody large and contented. You could sit in it for a while and be taken for furniture.'),

    // ------------------------------------------------ the bar
    carafe: {
      room: 'bar', name: 'carafe of sherry', nouns: 'carafe, sherry, decanter, jigger, tumbler, bottles, bar top', chipLabel: 'Pour a glass of sherry', chipCmd: 'examine carafe of sherry',
      desc: [
        { if: 'has:sherry', say: 'You have one poured already. Two fingers.' },
        { if: 'solved:sherry', do: 'give:sherry sfx:glass', say: 'Tumbler, jigger, back, across, tumbler, jigger. Two fingers to the drop. Dabney would have given you a job.' },
        { do: 'puzzle:sherry', say: 'Dabney, the barman, has taken the measures with him. He has left a nine-finger carafe of sherry, full, a five-finger tumbler, and a four-finger jigger. The only person in the hotel who drinks sherry is Miss Lisle, and she is quite particular about it.{fx:glass}\n“Two fingers,” says a card in her round hand, propped on the shelf. “Not three, dear. I am not a sailor.”' }
      ]
    },
    drawings: {
      room: 'bar', name: 'roll of drawings', nouns: 'drawings, plans, roll, blueprints, roll of drawings, garage', chipLabel: 'Unroll the drawings', chipCmd: 'examine roll of drawings',
      desc: [
        { if: 'here:thorne', say: 'Mr. Thorne has his elbow on them. “Garage,” he says. “Two hundred cars. Ramp here. Ramp there. Don’t breathe on it.”' },
        { do: 'clue:garage', say: 'THE MERIDIAN GARAGE. Two hundred automobiles on six floors. The tower is gone, and where the clock was there is a ramp. In the corner of the last sheet somebody has worked out a sum in pencil, three times, and it has come to the same thing three times: everything he has, and then twice that again, borrowed.' }
      ]
    },
    barmirror: { room: 'bar', name: 'bar mirror', nouns: 'mirror, bar mirror, glass, looking glass', chip: false, desc: 'A mirror as long as the bar. From a stool at this end you can see the whole of the lounge in it, back to front, and a slice of the lobby.' },
    barstool: sit('bar', 'bar stool', 'stool, bar stool, barstool, bar, rail', 'A tall stool with a brass ring for the feet. You put your feet on it, and become a person at a bar.'),

    // ------------------------------------------------ the ballroom
    piano: { room: 'ballroom', name: 'piano', nouns: 'piano, music, sheet music, keys, music book', chipLabel: 'Look at the music on the piano', chipCmd: 'examine piano',
      desc: [
        { if: function (St) { return now(St) >= hm('22:15') && !St.flags.al_ottilie; }, do: 'clue:tornpage', say: 'A music book, open at the last page, or at what is left of it. A leaf has been torn out, in a hurry, down the fold.' },
        { do: 'clue:cradle', say: 'A music book, copied out by hand: the songs everybody knows, in order. The last is in older ink and another writing, and it is not on the program. It has no title. At the top it says: “As the lady sang it, who gave me the basket. C.M.”' }
      ] },
    pedal: {
      room: 'ballroom', name: 'squeaking pedal', nouns: 'pedal, squeaking pedal, piano pedal, squeak, pedals', chipLabel: 'Press the pedal', chipCmd: 'examine squeaking pedal',
      desc: [{ if: 'n_oiled', say: 'It goes down like a foot into snow.' }, { say: 'The right-hand pedal. It squeaks on the way down and again on the way up, about a semitone apart. There would be oil for that in the clock works.' }],
      verbs: { 'use:oilcan': OIL(), 'put:oilcan': OIL(), 'oil:oilcan': OIL(), oil: [{ if: 'has:oilcan', do: 'set:n_oiled att:ottilie:+15 sfx:cork', say: 'Two drops, and you work it up and down until it forgets it ever had a voice.' }, { say: 'It wants oil. There is a can of it on the workbench in the clock works.' }] }
    },
    chairs: sit('ballroom', 'six gilt chairs', 'chairs, gilt chairs, six chairs, chair, seats', 'Six gilt chairs in a curve before the stage, and five of them are for show.', { if: function (St) { return !between(St, '19:30', '20:05'); } }),
    table: {
      room: 'ballroom', if: 'clock<20:05', name: 'dinner table', nouns: 'table, dinner table, long table, linen, places', chip: false,
      desc: 'Seven places, laid with a ruler, which has been left lying there in case anybody should ask. One glass each, for now; the other six will come with the courses. Two of them have had a little wine in already, because Bastien likes to be sure. He has put a candle in front of an eighth chair, too, and then thought again.'
    },

    // ------------------------------------------------ the pantry
    silver: {
      room: 'pantry', name: 'silver drawers', nouns: 'silver, drawers, silver drawers, felt, spoons, cutlery, forks', chipLabel: 'Open the silver drawers', chipCmd: 'examine silver drawers',
      desc: [
        { if: 'here:bastien !caught:bastien_silver', say: '@bastien: These are not for looking at. These are for counting. I have counted them.\nHe closes with his hip a drawer that you had not known was open.' },
        { do: 'clue:felt', say: 'Shallow drawers, lined in green felt, with a shape pressed in the felt for every piece. You pull out six of them. There are a great many shapes: fish knives, a tureen, something with a neck, like a swan. There are not many pieces. What there is has gone yellow at the edges.' }
      ]
    },
    caddy: {
      room: 'pantry', name: 'tea caddy', nouns: 'caddy, tea caddy, tea tin, high shelf, shelf', chipLabel: 'Look in the tea caddy', chipCmd: 'search tea caddy',
      desc: [
        { if: 'here:bastien !clue:pawn', say: '@bastien: The tea is in the other caddy. That one is broken. In spirit.' },
        { if: 'clue:pawn', do: 'set:n_caddy', say: 'The tea caddy, with no tea in it, and eleven pawn tickets in a rubber band.' },
        { do: 'set:n_caddy sfx:paper', say: 'It rustles. There is no tea in it. There is a bundle of small printed tickets with a rubber band round them.' }
      ]
    },
    wagesbook: {
      room: 'pantry', if: 'clue:pawn', name: 'wages book', nouns: 'wages, wages book, account book, accounts, staff book', chipLabel: 'Read the wages book', chipCmd: 'read wages book',
      desc: { do: 'clue:wages', say: 'It was under the caddy. In Bastien’s handwriting, which has flourishes on it even here:\n“OCTOBER. The bank has stopped. Eleven staff, paid in full. (Fish knives, tureen.) NOVEMBER. Eleven staff, paid in full. (Forks.) DECEMBER. Eleven staff, paid in full, and a goose each. (Swan.) MADAME IS NOT TO KNOW. The trays I will not. There must be something left to carry the last glass on.”' }
    },

    // ------------------------------------------------ the terrace
    dial: {
      room: 'terrace', name: 'great clock', nouns: 'dial, great clock, clock, clock face, tower, big clock', chipLabel: 'Look up at the great clock', chipCmd: 'examine great clock',
      desc: [
        { if: 'n_light n_lost|n_named', say: 'It is lit from behind by one lamp and three silver trays, and it has never been so white. There is nobody in front of it now. There are only the hands.' },
        { if: 'n_light !n_named', say: 'It is lit from behind, whiter than you have ever seen it. Across the middle of it stands the shadow of a small woman with a shawl crossed on her back, twelve feet high. She has a wrench in her hand. She has not got a cane.' },
        { if: function (St) { return between(St, '21:20', '21:35') && freeLisle(St); }, do: 'clue:darkdial set:k_dark', say: 'It is out. All the bulbs behind the dial have gone, every one at once. The hands are still going round, you suppose, in the dark. On the gallery, against the stars, something small is bending down.' },
        { say: 'The great clock of the Meridian, forty feet up, as big across as a dance floor. It is lit from within, and the hands are black, and the whole of Corliss gets out of bed by it. The gallery runs along under the figure six.' }
      ]
    },
    telescope: {
      room: 'terrace', name: 'penny telescope', nouns: 'telescope, penny telescope, spyglass, coin telescope', chipLabel: 'Look through the telescope', chipCmd: 'examine penny telescope',
      desc: [
        { if: function (St) { return between(St, '21:20', '21:30') && freeLisle(St) && !St.flags.n_light; }, do: 'clue:darkdial clue:darkfigure set:k_dark', say: 'You swing it round from Corliss to the tower. The dial is a black hole in the stars. On the gallery, somebody small is kneeling at the foot of the rail, putting their back into something. Then they stand up, and dust their knees, and go in. They never once put a hand on the rail.' },
        { if: 'clue:rail_loose', say: 'You swing it up to the gallery and turn the brass ring until the rail comes sharp. From here it looks perfectly all right. That is the wicked thing about it.' },
        { say: 'It is on a swivel, for looking at the harbor lights, and it works without a penny if you hit it. Corliss jumps up at you: a woman in a lit window with a telephone headset on, blowing her nose.' }
      ]
    },
    balustrade: sit('terrace', 'balustrade', 'balustrade, wall, stone rail, parapet', 'A stone balustrade, with a foot of snow on it like icing. You clear a place. You could wait here, if you stamp.'),

    // ------------------------------------------------ the third floor
    closet: sit('corridor', 'linen closet', 'closet, linen closet, cupboard, linen, sheets', 'A closet full of sheets, with a slatted door. From inside it you can see the doors of the surgery and Room 12, the foot of the tower stair, and a good deal of clean laundry.', { chipLabel: 'Wait in the linen closet until something happens' }),
    door12: {
      room: 'corridor', name: 'door of Room 12', nouns: 'door, room 12 door, door of room 12, number 12, lisles door, miss lisles door', chipLabel: 'Look at the door of Room 12', chipCmd: 'examine door of room 12',
      desc: [
        { if: 'n_tray clock<21:15', say: 'Your tray is on the carpet, close up against the door of Room 12, with the glass in the middle of it. If somebody came out in a hurry they would step over it, and the door would not.' },
        { if: function (St) { return door12(St); }, say: 'It has caught on the corner of your tray. It stands open by the width of a hand, and the lamp is lit inside. She will be back by half past nine.' },
        { if: 'n_named', say: 'Locked, and Leonie has both the keys.' },
        { if: 'has:sherry', do: function (ctx) { leaveTray(ctx); } },
        { say: 'Room 12. A brass number, a peephole, and a latch that clicks shut by itself. Miss Lisle has had it for twenty years, and before that she had the cot at the foot of the bed.' }
      ],
      verbs: { knock: [{ if: function (St) { return between(St, '21:10', '21:15') && freeLisle(St); }, say: '{@lisle}“Leave it outside, would you, dear?” says Miss Lisle’s voice, not at all sleepily.' }, { say: 'Nobody answers.' }], 'use:sherry': { do: function (ctx) { leaveTray(ctx); } }, 'put:sherry': { do: function (ctx) { leaveTray(ctx); } }, 'give:sherry': { do: function (ctx) { leaveTray(ctx); } } }
    },
    leoniedoor: {
      room: 'corridor', name: 'Leonie’s door', proper: true, nouns: 'leonies door, madames door, owners door, front door, no number', chipLabel: 'Look at Leonie’s door', chipCmd: 'examine leonie’s door',
      desc: [
        { if: function (St) { return St.items.minnownote === 'room:corridor' && between(St, '22:30', '22:50') && !St.flags.al_leonie && !St.flags.al_ottilie; }, say: 'The door at the front, with no number on it. There is a light on inside. A folded paper has been pushed under it, and one corner still shows.' },
        { say: 'The door at the front, with no number on it, because everybody knows. She has lived behind it since she was twenty-one.' }
      ],
      verbs: { knock: [{ if: function (St) { return between(St, '22:10', '22:50'); }, say: '{@leonie}“Unless it is on fire,” says the voice inside, “it can wait until I have done my hair.”' }, { say: 'Nobody is in.' }] }
    },
    room14: {
      room: 'corridor', name: 'door of Room 14', nouns: 'room 14, fourteen, door of room 14, 14, number 14', chip: false,
      desc: [{ if: 'solved:switchboard', say: 'Room 14 has been empty since October. The door does not quite shut, the bed has a warm place in the middle of it, and the telephone has been pushed off its hook by somebody with a white paw.' }, { say: 'Room 14 has been empty since October. The rack says so. There is no light under the door. All the same, something in there is humming to itself.' }]
    },
    rope: { room: 'corridor', name: 'rope', nouns: 'rope, card, no guests, sign, tower stair, stair', chip: false, desc: [{ if: 'ch>=1', say: 'NO GUESTS. You step over it. It comes up to your knee, and you think that a small person in a hurry would have to lift her skirts.' }, { say: 'A velvet rope with a card on it: NO GUESTS.' }] },

    // ------------------------------------------------ the surgery
    diploma: {
      room: 'surgery', name: 'diploma', nouns: 'diploma, degree, frame, certificate on the wall, framed diploma', chipLabel: 'Read the diploma', chipCmd: 'read diploma',
      desc: { do: 'clue:diploma', say: 'A handsome piece of parchment, engraved:\n“THE COLLEGE OF ST. AUDRIC confers upon PERCIVAL STROUD the degree of Doctor of Medicine, this ninth day of June, 1869.”\nDr. Stroud told you at dinner that he is fifty-six. That would make him the only man in his year who was not yet born.' }
    },
    files: {
      room: 'surgery', name: 'wall of files', nouns: 'files, file, wall of files, records, medical files, cabinet, papers', chipLabel: 'Look through the files', chipCmd: 'search wall of files',
      desc: [
        { if: 'has:certificate|n_files', do: 'set:n_files', say: 'The drawer for 1910 is open, and the certificate is on top.' },
        { if: 'clue:letter|clue:log1909', do: 'set:n_files sfx:folder', say: 'Forty years of other people’s chests, by year and then by letter. 1910, P. PENHALLOW, A., is a thin gray folder with one form in it.[[stroud| “Help yourself,” says the doctor. “Everybody in there is either better or past minding.”]]' },
        { say: 'Forty years of other people’s chests, by year and then by letter. You would need to know who you were looking for, and when they died of it.' }
      ]
    },
    medicine: { room: 'surgery', name: 'white cabinet', nouns: 'white cabinet, medicine cabinet, medicine, bottles, enamel cabinet, morphia, needle', chip: false, desc: [{ if: 'clue:orderly', say: 'A white enamel cabinet. There is a row of brown bottles with the dates on, and the dates are getting closer together.' }, { say: 'A white enamel cabinet with a red cross on it. It is locked, and the key is in the lock.' }] },
    skeleton: { room: 'surgery', name: 'skeleton in a homburg', nouns: 'skeleton, bones, homburg, hat', chip: false, desc: 'He is called the Colonel. He has been in the hotel longer than most of the guests, and complains less.' },

    // ------------------------------------------------ Room 12
    canestand: {
      room: 'room12', name: 'cane in its stand', nouns: 'cane, stand, cane stand, china stand, stick, walking stick', chipLabel: 'Look at the cane', chipCmd: 'examine cane in its stand',
      desc: { do: 'clue:cane', say: 'The ebony cane with the silver collar, the one she leans on across every floor in the building. It is in its stand by the door, and she is not. The rubber tip has hardly a scratch on it. Whoever bought this bought it for show.' }
    },
    trunk: {
      room: 'room12', name: 'tin trunk', nouns: 'trunk, tin trunk, box, chest, lid', chipLabel: 'Look in the tin trunk', chipCmd: 'open tin trunk',
      desc: theTrunk(), verbs: { open: theTrunk(), search: theTrunk() }
    },
    kettle: {
      room: 'room12', name: 'spirit kettle', nouns: 'kettle, spirit kettle, spirit stove, glue, glue pot', chipLabel: 'Look at the kettle', chipCmd: 'examine spirit kettle',
      desc: { do: 'clue:steam', say: 'A little spirit kettle with a spout as thin as a pencil, and no cup anywhere near it. Beside it are a pot of yellow glue, a paper knife, and a saucer of lavender to take away the smell. It is a nice little arrangement, for somebody who sorts the mail.' }
    },
    bed: { room: 'room12', name: 'lilac bed', nouns: 'bed, lilac bed, pillow, covers, quilt', chip: false, desc: 'Turned down at the corner by a professional, and not a crease in it. “In bed, dear, with my book, from ten past nine.” The book is on the pillow. It is a railroad timetable.' },
    sheetchair: { room: 'room12', name: 'covered armchair', nouns: 'covered armchair, armchair, sheet, covered chair, mrs penhallows chair', chip: false, desc: 'Under the sheet it is a wheeled chair, with a cane back and a rug folded on the seat. It has been dusted this week. It has been dusted, you would guess, every week for twenty years.' },

    // ------------------------------------------------ the clock works
    clockcase: {
      room: 'works', name: 'clock case', nouns: 'case, clock case, tall case, pendulum, crank, chalk, door of the case, plate, wheels', chipLabel: 'Open the clock case', chipCmd: 'examine clock case',
      desc: { do: theCase },
      verbs: { open: { do: theCase }, unlock: { do: theCase }, 'use:clockkey': { do: theCase }, use: { do: intoCase }, put: { do: intoCase }, hang: { do: intoCase }, give: { do: intoCase },
        wind: [{ if: 'n_wind', do: 'puzzle:nightspring' }, { say: 'It is not midnight, and nobody has fallen. You take your hand off the crank again. It is not a thing to do for practice.' }] }
    },
    casenail: {
      room: 'works', if: 'has:cabinetkey', name: 'nail in the clock case', nouns: 'nail, empty nail, nail in the case, hook in the case', chipLabel: 'Shut the small key up in the clock case', chipCmd: 'put small steel key in clock case',
      desc: 'There is an empty nail inside the clock case, next to the dance card. Whatever is shut up in there at midnight stays. The small steel key would hang on it nicely, and still be there when it was seven o’clock again.'
    },
    cabinet: {
      room: 'works', name: 'log cabinet', nouns: 'cabinet, log cabinet, logbooks, books, glass cabinet, bookcase, red books, logs', chipLabel: 'Look at the log cabinet', chipCmd: 'examine log cabinet',
      desc: { do: theCabinet }, verbs: { open: { do: theCabinet }, unlock: { do: theCabinet }, 'use:cabinetkey': { do: theCabinet }, 'open:cabinetkey': { do: theCabinet }, 'unlock:cabinetkey': { do: theCabinet } }
    },
    book1899: {
      room: 'works', if: 'n_books clue:hollow', name: '1899 logbook', nouns: '1899, 1899 logbook, logbook for 1899, 1899 log, 1899 book', chipLabel: 'Read the log for June 1899', chipCmd: 'read 1899 logbook',
      desc: { do: 'clue:basket', say: 'June 25, 1899, in Abel’s handwriting, when the ink was young:\n“5:10. Mr. Julius, 3 to 1, with a laundry basket, covered. 5:40. Same, 1 to 3. No basket. Miss Leonie not down today.\nDid not ask.”\nUnderneath, in a pen of a good many years later: “Should have asked.”' }
    },
    toolboard: {
      room: 'works', name: 'tool board', nouns: 'tool board, toolboard, tools, board, outline, outlines', chipLabel: 'Look at the tool board', chipCmd: 'examine tool board',
      desc: [
        { if: 'n_railfix', say: 'Every tool hangs in its own white outline. The empty one has its wrench in it again.' },
        { do: 'clue:nowrench', say: 'Every tool hangs on the board inside its own outline, in white paint, so that Abel can see at a glance what is missing. One thing is missing. The outline is two feet long, with a jaw at the end of it that would go round a bolt as thick as your thumb.' }
      ]
    },
    lamp: {
      room: 'works', if: function (St) { return !S.features.cloth.if(St) && !S.features.clothwait.if(St); }, name: 'workbench lamp', nouns: 'lamp, workbench, bench, carbide lamp, work lamp, workbench lamp', chipLabel: 'Look at the workbench lamp', chipCmd: 'examine workbench lamp',
      desc: { do: setLamp }, verbs: { use: { do: setLamp }, 'use:trays': { do: setLamp }, 'put:trays': { do: setLamp }, 'take:trays': { do: setLamp }, light: { do: setLamp } }
    },
    cloth: {
      room: 'works', if: function (St) { return !!St.flags.n_set && between(St, '21:20', '21:30') && freeLisle(St) && !St.flags.n_light && !St.flags.n_lightwaste; }, name: 'tea cloth over the lamp', nouns: 'cloth, tea cloth, cloth over the lamp, lamp, workbench, bench, carbide lamp, work lamp, workbench lamp, covered lamp', chipLabel: 'Pull the cloth off the lamp', chipCmd: 'pull tea cloth over the lamp',
      desc: 'There is a thread of white light all round the hem of it. She is out on the gallery with her back to you. It is now.',
      verbs: { pull: { do: theCloth }, take: { do: theCloth }, open: { do: theCloth }, use: { do: theCloth }, move: { do: theCloth }, lift: { do: theCloth } }
    },
    clothwait: {
      room: 'works', if: function (St) { return !!St.flags.n_set && !St.flags.n_light && !(between(St, '21:20', '21:30') && freeLisle(St) && !St.flags.n_lightwaste); }, name: 'covered lamp', nouns: 'cloth, tea cloth, cloth over the lamp, tea cloth over the lamp, covered lamp, lamp, workbench, bench, carbide lamp, work lamp, workbench lamp, trays, three trays, silver trays, three silver trays', chip: false,
      desc: NOTYET, verbs: { pull: NOTYET, take: NOTYET, open: NOTYET, use: NOTYET, move: NOTYET, lift: NOTYET }
    },
    dialback: { room: 'works', name: 'back of the dial', nouns: 'dial, back of the dial, clock face, ground glass, numbers, bulbs, switch', chip: false, desc: [{ if: function (St) { return between(St, '21:20', '21:35') && freeLisle(St) && !St.flags.n_light; }, say: 'A great gray circle with town light in it. The switch by the stair is a big china one marked DIAL, and somebody has turned it off.' }, { if: 'n_light !n_named !n_lost', say: 'Ground glass, twenty feet across, and every foot of it is white. It is one small lamp on a workbench that does it, and three trays.' }, { say: 'Ground glass, twenty feet across, with some two dozen bulbs in front of it and all the numbers the wrong way round. Anything that stood between this light and that glass would be the size of a house, from Corliss.' }] },
    wheel: { room: 'works', name: 'great wheel', nouns: 'wheel, great wheel, brass wheel, big wheel', chip: false, desc: 'It goes round once in an hour. You put your finger on a spoke, and after a time your finger has moved.' },
    crate: sit('works', 'gap behind the clock case', 'gap, corner, behind the case, hiding place, packing case, crate', 'Between the clock case and the wall there is a space the width of one night clerk, with a packing case in it. From there you can see the stair, the switch and the little glass door, and you cannot be seen at all.', { if: '!n_finale !n_wind', chipLabel: 'Wait behind the clock case until something happens' }),

    // ------------------------------------------------ the gallery
    rail: {
      room: 'gallery', name: 'gallery rail', nouns: 'rail, railing, gallery rail, bolts, bolt, iron rail, post', chipLabel: 'Try the rail', chipCmd: 'examine gallery rail',
      desc: { do: theRail },
      verbs: { lean: LEAN, push: LEAN, shake: LEAN, pull: LEAN, sit: LEAN, climb: LEAN, jump: LEAN, use: { do: theRail }, 'use:wrench': { do: fixRail }, 'fix:wrench': { do: fixRail }, fix: [{ if: 'has:wrench', do: fixRail }, { say: 'It wants a big wrench. Abel’s is not on his tool board.' }] }
    },
    prints: {
      room: 'gallery', if: function (St) { return railLoose(St); }, name: 'footprints in the snow', nouns: 'footprints, prints, footprint, tracks, steps, snow', chipLabel: 'Look at the footprints', chipCmd: 'examine footprints in the snow',
      desc: { do: 'clue:prints', say: 'Somebody has been out here before you tonight. The prints are small and flat, with no heel: slippers. They go out to the middle of the rail, and there are two round marks where somebody knelt. They come back at a trot. Beside them there is no mark of a stick.' }
    },
    lights: { room: 'gallery', name: 'lights of Corliss', nouns: 'corliss, lights, town, view, lights of corliss, harbor', chip: false, desc: 'Four hundred lit windows, and in every one of them somebody is looking at the time.' }
  };
  function OIL() { return { do: 'set:n_oiled att:ottilie:+15 sfx:cork', say: 'Two drops, and you work the pedal up and down until it forgets it ever had a voice.' }; }
  // Things shut up in the clock case. Some of them would be missed.
  var NOTINCASE = {
    clockkey: 'The clock key goes in the keyhole, and then back in your pocket. It is no use to anybody shut up in a case. It wants to be on somebody when it strikes.',
    jakey: 'A key that is shut up in a case remembers nothing. It wants to be in somebody’s pocket.',
    watch: 'The agency said to wear your own. They were quite particular about it.',
    paperbaby: 'Ottilie has carried it for thirty years. You are not going to have her put her hand in her pocketbook at seven o’clock and not find it there.',
    trays: 'Then they would be three trays short in the pantry at seven o’clock, every evening, for ever, and Bastien would count them. You haven’t the heart.',
    wrench: 'You will hang on to that until the rail is done.'
  };
  function intoCase(ctx) {
    var St = ctx.S, k = ctx.with;
    if (!k || St.items[k] !== 'A') { theCase(ctx); return; }
    if (NOTINCASE[k]) { ctx.ok = false; ctx.say(NOTINCASE[k]); return; }
    St.kase[k] = St.kase[k] || 1; St.items[k] = 'room:works';
    ctx.act('set:n_case sfx:' + (k === 'cabinetkey' ? 'key' : 'door'));
    if (k === 'cabinetkey') { ctx.act('set:keyincase'); ctx.say('You hang the small steel key on the empty nail inside the clock case, next to the dance card, and shut the door on it. Whatever is in there when it strikes, stays. You have it in your own writing.'); return; }
    if (k === 'log1909') ctx.act('set:bookincase');
    ctx.say('You find room for ' + (S.items[k].article === '' ? '' : 'the ') + S.items[k].name + ' on the floor of the clock case, where the pendulum will not touch it. Whatever is in there when it strikes, stays. After that it seems to get into the habit.');
  }

  // ================================================================ WHERE EVERYBODY IS
  // One line of the evening for each of them, by the hotel’s clock. Whoever remembers comes to the desk at seven.
  var WHERE = {
    abel: function (St, t, f) {
      if (f.n_finale) return 'works';
      if (f.n_abelfell) return null;
      if (t < hm('19:30')) return f.al_lisle ? 'elevator' : 'lobby';
      if (t < hm('20:05')) return 'ballroom';
      if (out(St)) return 'terrace';
      if (t < hm('21:15')) return 'elevator';
      if (t < hm('21:45') && !f.n_plan) return 'ballroom';
      return t < hm('23:30') ? 'elevator' : 'works';
    },
    leonie: function (St, t, f) {
      if (f.n_finale) return 'works';
      if (t < hm('19:30')) return f.al_leonie ? 'lobby' : 'office';
      if (t < hm('20:05')) return 'ballroom';
      if (t < hm('20:50')) return 'office';
      if (out(St)) return 'terrace';
      if (t < hm('21:35')) return 'ballroom';
      if (f.n_named) return t < hm('23:45') ? 'bar' : told(St) ? 'lobby' : 'works';
      if (t < hm('22:05')) return 'office';
      if (t < hm('22:10')) return f.al_leonie ? 'office' : 'elevator';
      if (t < hm('22:50')) return f.al_leonie && t >= hm('22:30') && t < hm('22:35') ? 'corridor' : null;
      if (t < hm('23:45')) return 'bar';
      if (f.al_leonie || f.al_ottilie) return 'terrace';
      return f.n_told ? 'lobby' : t < hm('23:55') ? 'works' : 'gallery';
    },
    lisle: function (St, t, f) {
      if (f.n_named) return 'pantry';
      if (f.al_lisle) return t < hm('19:30') ? 'lounge' : t < hm('20:05') ? 'ballroom' : 'lounge';
      if (t < hm('19:30')) return 'lounge';
      if (t < hm('20:05')) return 'ballroom';
      if (t < hm('20:55')) return 'lounge';
      if (t < hm('21:10')) return 'ballroom';
      if (f.n_light && out(St)) return 'terrace';    // she has come down, with the wrench in her hand
      if (t < hm('21:15')) return 'room12';
      if (t < hm('21:20')) return 'corridor';
      if (t < hm('21:30')) return 'gallery';
      if (t < hm('21:35')) return null;              // in the works, with the lamps out
      if (t < hm('22:00')) return 'room12';
      return t < hm('23:50') ? 'lounge' : 'terrace';
    },
    thorne: function (St, t, f) {
      if (t < hm('19:30')) return f.al_thorne ? 'lobby' : 'bar';
      if (t < hm('20:05')) return 'ballroom';
      if (out(St)) return 'terrace';
      if (!f.al_thorne) {
        if (t < hm('20:10')) return 'elevator';
        if (t < hm('20:20')) return 'works';
        if (t < hm('20:50')) return 'office';
        if (t >= hm('21:05') && t < hm('21:25')) return 'lobby';
      }
      if (t < hm('22:45')) return 'bar';
      return t < hm('23:50') ? 'lobby' : 'terrace';
    },
    bastien: function (St, t, f) {
      if (t < hm('19:30')) return f.al_bastien ? 'lobby' : 'ballroom';
      if (out(St)) return 'terrace';
      if (t < hm('21:05')) return 'ballroom';
      if (t < hm('22:30')) return f.n_named ? 'ballroom' : 'pantry';
      return t < hm('23:50') ? 'ballroom' : 'terrace';
    },
    stroud: function (St, t, f) {
      if (t < hm('19:30')) return f.al_stroud ? 'lobby' : 'surgery';
      if (t < hm('20:05')) return 'ballroom';
      if (out(St)) return 'terrace';
      if (t < hm('21:00')) return 'bar';
      if (t < hm('21:10')) return 'ballroom';
      if (t < hm('21:15')) return 'pantry';
      if (t < hm('21:40')) return 'surgery';
      if (t < hm('22:30')) return 'lounge';
      return t < hm('23:50') ? 'surgery' : 'terrace';
    },
    ottilie: function (St, t, f) {
      if (f.n_finale) return told(St) ? 'works' : 'lobby';
      if (t < hm('19:30')) return f.al_ottilie ? 'office' : 'ballroom';
      if (out(St)) return 'terrace';
      if (f.n_named && told(St) && t < hm('23:45')) return 'bar';
      if (t < hm('22:30')) return 'ballroom';
      if (t < hm('22:35') && !f.al_ottilie) return 'corridor';
      if (f.al_leonie || f.al_ottilie) return t < hm('22:50') ? 'ballroom' : t < hm('23:45') ? 'bar' : 'terrace';
      return t < hm('23:45') ? 'ballroom' : 'lobby';
    }
  };
  // the rooms each of them is ever in, for the engine (and for the tools that ask)
  var HAUNTS = {
    abel: ['lobby', 'ballroom', 'elevator', 'terrace', 'works'],
    leonie: ['office', 'ballroom', 'lobby', 'elevator', 'corridor', 'bar', 'terrace', 'works', 'gallery'],
    lisle: ['lounge', 'ballroom', 'lobby', 'room12', 'corridor', 'gallery', 'terrace', 'pantry'],
    thorne: ['bar', 'ballroom', 'lobby', 'elevator', 'works', 'office', 'terrace'],
    bastien: ['ballroom', 'pantry', 'lobby', 'terrace'],
    stroud: ['surgery', 'ballroom', 'bar', 'pantry', 'lounge', 'lobby', 'terrace'],
    ottilie: ['ballroom', 'lobby', 'office', 'corridor', 'bar', 'terrace', 'works']
  };
  function whereIs(St, who) { return St.ch >= 6 ? null : WHERE[who](St, now(St), St.flags); }
  function places(who) { return HAUNTS[who].map(function (r) { return { if: function (St) { return whereIs(St, who) === r; }, room: r }; }); }
  function late(St) { return now(St) >= hm('21:40'); }      // twenty past nine is over, and can be asked about

  // ================================================================ PEOPLE
  S.npcs = {};
  // to a person who is given the second key, and to whoever is asked for it back
  function handKey(who, text) { return { do: function (ctx) { var St = ctx.S; St.items.jakey = null; St.flags['jk_' + who] = 1; ctx.say(text); ctx.act('sfx:key'); } }; }
  function keyBack(who, text) {
    return { label: 'The key you gave them', nouns: 'key, second key, clock key, the key i gave you, give it back, key back', if: 'jk_' + who,
      rules: [{ do: function (ctx) { delete ctx.S.flags['jk_' + who]; ctx.S.items.jakey = 'A'; ctx.say(text); ctx.act('sfx:key'); } }] };
  }
  function stageIs(n) { return function (St) { return stage(St) === n; }; }

  S.npcs.abel = {
    name: 'Abel Finch', title: 'the elevator man', art: 'abel', nouns: 'abel, abel finch, mr finch, finch, elevator man, old man, operator',
    desc: [
      { if: function (St) { return dozing(St); }, say: 'He is asleep with his mouth a little open and his cap over his eyes. His hands lie palm upward on his knees, like a pair of gloves somebody has left.' },
      { if: 'clue:abelwinds', say: 'Sixty-three, tall, straight as a rail, in burgundy with two rows of brass buttons. A white mustache. A cap that sits a little to the left. His right palm has a ridge across it that you have only ever seen on people who turn a crank. He does not know where he got it.' },
      { say: 'Sixty-three, tall, straight as a rail, in a burgundy uniform with two rows of brass buttons. A white mustache, clipped by ruler. His cap sits a little to the left, as if it were waiting for somebody.' }
    ],
    loc: places('abel'),
    talk: { if: function (St) { return !dozing(St); }, no: 'Abel is asleep. He has been on his feet since the hotel opened. You let him have his twenty-five minutes.' },
    greet: [
      { if: 'n_finale', say: '@abel: Well. Here we all are.' },
      { if: 'n_named', say: '@abel: Evening. I hear it was my rail.\nHe says it as another man might say, I hear it was my hat.' },
      { if: 'in:works clock>=23:30', say: '@abel: You oughtn’t to be up here. But then neither ought she.' },
      { if: 'here:leonie in:elevator', say: '@abel: Going up.' },
      { if: 'in:ballroom clock>=21:15', say: 'He does not turn his head.\n@abel: Shh. This is the last one.' },
      { if: 'count:loops>=1 clock<19:30', say: '@abel: Evening. New clerk. Anything you want to know, ask. I’ve been here since it opened.' },
      { if: 'in:elevator', say: '@abel: Which floor?' },
      { say: '@abel: Evening.' }
    ],
    topics: {
      madame: {
        label: 'Leonie Auberon', nouns: 'leonie, madame, owner, auberon, madame auberon, boss, she, her',
        rules: [
          { if: function (St) { return !!St.flags.al_leonie && stage(St) >= 2; }, say: '@abel: She came out here tonight and told me I had ink on my nose, forty years ago. No. That she did. She seemed to think I’d know.\nHe rubs his nose, thoughtfully.' },
          { if: stageIs(0), say: '@abel: Forty years. The night we opened she was twenty-one, and she stood on a chair in that lobby and told sixty porters where to stand. She had ink on her nose. I never mentioned it.\nHe gives it some thought.\n@abel: I expect it’s come off by now.' },
          { if: stageIs(1), do: 'clue:forgetting', say: '@abel: Forty years. She stood on a chair, the night we opened, and told everybody where to stand. There was something on her nose.\nHe frowns.\n@abel: I used to know what.' },
          { if: stageIs(2), do: 'clue:forgetting', say: '@abel: I’ve worked for her a good many years. She has some habit, with my cap. You’d have to ask her what it is.' },
          { if: stageIs(3), do: 'clue:forgetting', say: '@abel: The owner? She’s fair, they tell me. I don’t know her, to speak to. That’s a funny thing to say of somebody you take up and down all day.' },
          { if: stageIs(4), do: 'clue:forgetting', say: '@abel: There’s a lady rides up with me. Gray eyes. She never has to tell me the floor. I’ve wondered who she is.' },
          { do: 'clue:forgetting', say: '@abel: What lady?' }
        ]
      },
      key: {
        label: 'The clock key', nouns: 'key, clock key, brass key, a f', if: '!n_named',
        rules: [
          { if: 'count:loops<1 !has:clockkey', say: '@abel: It’s been in my pocket since the opening. You take a turn. There. On the desk.' },
          { if: 'count:loops<1', say: '@abel: That’s right. On you. Not in a drawer.\nHe looks at you as if he were trying to remember your face, rather than learn it.\n@abel: You’ll have a quiet evening. I should enjoy it, if I were you. The first one.' },
          { if: 'clue:ownhand', say: '@abel: That’s mine. How did you come by it?\nYou tell him that he gave it to you.\n@abel: Did I? Then I’ll have had a reason. You’d better hang on to it till I think what it was.' },
          { say: '@abel: That’s mine. That opens the clock case, up in the works. I had it on me not a minute ago.\nHe holds out his hand for it, and then he does not take it.\n@abel: No. You keep it. I don’t know why I say that.' }
        ]
      },
      rail: {
        label: 'The gallery rail', if: 'ch>=1', nouns: 'rail, railing, bolts, gallery rail, iron',
        rules: [
          { if: function (St) { return railLoose(St) && !!St.clues.rail_loose; }, do: 'set:n_warnabel', say: 'You tell him about the bolts. He listens to the end.\n@abel: Out by an inch? Both? They were all right at six.\nHe looks at his tool board, where there is nothing to put them back with.\n@abel: Well. Whoever goes out there had better keep to the end of it, then.' },
          { if: 'clue:tookabel', say: '@abel: That’s my place, by the six. I’ve worn the paint off it. You could find it in the dark.\nAnybody could.' },
          { say: '@abel: Sound as a ship. I had it off and painted it in the spring. There’s a place in the middle where I’ve worn through to the iron, forty years of elbows. I paint round it.' }
        ]
      },
      forty: {
        label: 'Midnight on the gallery', nouns: 'midnight, gallery, new year, lantern, wave, rail place, forty, photographs, custom',
        rules: [
          { if: 'in:works clock>=23:45 !n_named n_told|al_ottilie', say: '@abel: She’s down there with her girl. You can see the tops of their heads. So I’ll do it after all. Somebody has to wave it in.\nHe has the lantern lit already.' },
          { if: 'clue:tookabel', say: '@abel: Ten to midnight, I take the lantern up. I lean on the rail, both elbows, same place, and I wave the year in. Forty times. I’ve never been to the party. I’ve only ever seen the top of it.\nYou ask him not to, tonight.\n@abel: I’ve never missed.' },
          { do: 'clue:custom', say: '@abel: Ten to midnight, I take the lantern up. I lean on the rail, both elbows, same place, and I wave the year in. Forty times. I’ve never been to the party. I’ve only ever seen the top of it.' }
        ]
      },
      tonightlog: {
        label: 'Tonight’s log', nouns: 'log, logbook, passengers, tonights log, who went up',
        rules: [
          { if: 'clock>=22:05 !n_told !al_leonie !al_ottilie !n_named', do: 'clue:swap', say: '@abel: I put down everybody. Who, when, which way. It’s only manners. Madame was the last: 1 to 3, ten-oh-five. She wants to take the lantern up herself tonight. The last one should be hers, she says.\nHe straightens the pencil.\n@abel: I never missed one before.' },
          { say: '@abel: I put down everybody. Who, when, which way. Forty years of it. You’d be surprised how few people ever ask what became of them.' }
        ]
      },
      lisle: {
        label: 'Miss Lisle', nouns: 'lisle, miss lisle, amity, old lady, room 12',
        rules: [
          { if: 'n_named', say: '@abel: I carried that woman up and down for thirty-two years. She put her hand on my arm every time.\nHe looks at the arm.' },
          { if: 'clock>=22:00', do: 'clue:neverdown', say: '@abel: Took her up at ten past nine. Early night.\nHe runs his pencil down the page, and then up it.\n@abel: I never brought her down. She’s in the lounge, isn’t she? Well, she never came down with me.' },
          { say: '@abel: She puts her hand on my arm when she gets out. For balance. You could hang a coat on that grip. Came with old Mrs. Penhallow, and stayed on when Mrs. Penhallow didn’t.' }
        ]
      },
      thorne: {
        label: 'Mr. Thorne', nouns: 'thorne, mr thorne, lucian, buyer',
        rules: [
          { if: 'clock>=20:10 !al_thorne', do: 'clue:onetothree', say: '@abel: One to three, five past eight. One of those cigars. I said, there’s nothing on three for you, sir. He said, view. We’ve got a perfectly good view on one.' },
          { say: '@abel: He’s buying it. He’s never once asked me what it’s like.' }
        ]
      },
      wrench: {
        label: 'The missing wrench', if: 'clue:nowrench', nouns: 'wrench, big wrench, tool, spanner, missing tool, tool board',
        rules: [
          { if: 'n_railfix', say: '@abel: Back on the board. I gave it a wipe.' },
          { say: '@abel: The big one. It walked off on Monday. Forty years, and I’ve never lost a tool, and the last week they start walking. I thought the bar man had it, for the crates.' }
        ]
      },
      twenty: {
        label: 'Twenty past nine', if: 'ch>=2', nouns: 'twenty past nine, 9 20, nine twenty, where were you, alibi',
        rules: [
          { if: 'n_named', say: '@abel: I was listening to a song.' },
          { if: function (St) { return late(St) && !St.flags.n_plan; }, do: 'clue:w_abel', say: '@abel: I put Miss Lisle out at three, and came straight down again to hear the song. Stood in the doorway. Didn’t stir till they clapped.\nHe turns his cap round once in his hands.\n@abel: That last one. I’ve heard that before somewhere. Through a door.' },
          { if: 'n_plan clock>=21:10', say: '@abel: On the terrace with the rest of you, getting snow down my neck.' },
          { say: '@abel: I’ll be in the ballroom doorway, twenty past nine. I like a song. It’s the one time of the evening the car can look after itself.' }
        ]
      },
      books: {
        label: 'The old logbooks', if: 'clue:letter|clue:gap|clue:log1909', nouns: 'logbooks, books, cabinet, log cabinet, archive, old logs, archivist, halsey, thursday',
        rules: [
          { if: 'al_leonie !n_books clock<21:20', do: 'set:n_books', say: '@abel: Madame says you’re to have the run of them. I said nobody touches them till the archive’s signed. She said she’d sign my hat.\nHe takes the little key off his ring, goes up in his own elevator, and comes down again.\n@abel: It’s open.' },
          { if: 'clue:log1909', say: '@abel: They’re sending a sledge on Thursday, and a Miss Halsey with a pencil. I’m to sit with her and say what I remember. I said, all of it. I remember every soul I ever took up.\nHe looks at the lever.\n@abel: Nearly.' },
          { if: 'clue:gap', do: 'set:k_doze', say: '@abel: Can’t be gone. They’re locked up. Nobody touches them till the archive’s signed for them. The key’s on my ring and the ring’s on my belt. I only take it off for forty winks at eleven.' },
          { say: '@abel: Forty of them, in the cabinet up in the works. They’re off to the city archive on Thursday. I’m to go through them with a Miss Halsey, and remember. I said I would. I said there’s nothing in there I don’t remember.' }
        ]
      },
      ball1909: {
        label: 'New Year’s Eve, 1909', if: 'clue:log1909|clue:dancecard', nouns: '1909, new years eve 1909, ball, penhallow, mrs penhallow, hands like ice, rafferty',
        rules: [
          { if: 'solved:y1909', say: 'You tell him what he had hold of, at ten to nine that night, over the sill of his own elevator.\nHe is quiet for the length of a floor.\n@abel: I said good night to her,\nhe says.' },
          { if: 'clue:log1909', say: '@abel: Hands like ice. I’ve thought about that hand. I had it in mine to help her over the sill, and I thought, that’s a hand nobody’s holding. I meant to tell Miss Halsey about it.' },
          { say: '@abel: Rafferty went and broke his ankle on the ice, so I ran the car till four in the morning. There was somewhere else I was meant to be. I had it all written down.' }
        ]
      },
      muffler: {
        label: 'The red muffler', if: 'clue:muffler|clue:mittens', nouns: 'muffler, scarf, red muffler, mittens, red mittens, wool',
        rules: [
          { if: 'clue:muffler clue:mittens', do: 'clue:unraveled', say: 'He looks at the mittens. He looks at them for some time.\n@abel: My mother dyed that wool herself, in the copper. There’s no other red like it.\nHe puts one on, and holds it up.\n@abel: Well, I’ll be. She gave it back.' },
          { if: 'clue:muffler', say: '@abel: My mother made it. Red as a pillar box. I lent it to old Mrs. Penhallow, the night she died, and I never liked to ask.' },
          { say: '@abel: From Miss Lisle. For midnight. It’s the first present I’ve had since I don’t know when. It’s a funny thing. They’re the same red as one I used to have.' }
        ]
      },
      card: {
        label: 'The dance card', if: 'clue:dancecard', nouns: 'dance card, card, twelve dances, dances, dance',
        rules: [
          { if: function (St) { return stage(St) >= 3; }, say: '@abel: That’s my name. That’s my writing, twelve times.\nHe turns it over, and reads the back.\n@abel: Who’s L.A.?' },
          { say: '@abel: I signed every line of it, at half past seven. I’d had a glass of something. Then Rafferty broke his ankle. I could hear the band all night, through the shaft. One floor at a time.' }
        ]
      },
      chalk: {
        label: 'The chalk in the clock case', if: 'clue:chalk', nouns: 'chalk, clock case, case, night spring, spring, crank, wind it back',
        rules: [
          { if: 'clue:abelwinds', say: '@abel: There’s a second spring in there. The night-spring, old Mr. Auberon called it. He said, that isn’t for telling the time, Finch, leave it be. So I have. I’ve never touched it.\nHe rubs the ridge across his right palm.' },
          { say: '@abel: If she falls. That’s my printing. I don’t remember doing it.\nHe reads it again, moving his lips.\n@abel: Who?' }
        ]
      },
      fallsoon: {
        label: 'What happens at midnight', if: 'ch>=1 !n_named', nouns: 'midnight, fall, falls, somebody falls, die, dies, what happens',
        rules: [
          { if: 'clue:tookabel', say: 'You tell him that it is him.\n@abel: Me?\nHe thinks it over, floor by floor.\n@abel: Well,\nhe says, quite kindly.\n@abel: Better that than her.' },
          { say: 'You tell him that Leonie Auberon is going to fall from the gallery at two minutes to twelve.\nHe does not laugh. He looks at his right hand.\n@abel: I’ll go up and see to that rail,\nhe says, and he does. He comes down again and says that it is as sound as a ship. It is only seven minutes past something, and it is.' }
        ]
      }
    },
    shows: {
      dancecard: { say: '@abel: That’s been in the clock case for years. It keeps better in there. Things do.' },
      mittens: { say: '@abel: They’re warm,\nhe says, as if that were a point against them.' },
      redwool: { do: 'clue:unraveled', say: 'He rolls it between his finger and thumb.\n@abel: My mother’s red. Where did you find that?' },
      scrap: { say: '@abel: 9, 0, 9. That’s one of mine.\nHe sits down on the folding seat rather suddenly.' },
      log1909: { say: '@abel: You’ve no business with that. Is it a good year? I always thought it was a sad one.' },
      wrench: { say: '@abel: There you are,\nhe says to it, and not to you.' },
      jakey: { say: '@abel: The old man’s. He had two made. Nobody’s seen that since they buried him.' },
      clockkey: { say: '@abel: I had one like that.' },
      silhouette: { say: '@abel: So that’s what was in the basket.' },
      paperbaby: { say: '@abel: There was a man at the Fair who did those. I took somebody’s down in the car once, under a cloth.' },
      '*': { say: '@abel: Couldn’t say. It never rode with me.' }
    },
    gives: {
      jakey: { do: 'clue:refused', say: 'He puts out his hand for it, and takes the hand back again.\n@abel: I’d rather not. I don’t know why. I feel as if I’d had one, and it was heavy.' },
      redwool: { say: '@abel: You keep that. It’s only two inches of her.' }
    },
    unknown: { say: '@abel: I only do up and down.' },
    bye: [{ if: 'in:elevator', say: '@abel: Mind the step.' }, { say: '@abel: Good night. It’ll be a quiet one.' }]
  };

  // what you say instead, when Miss Lisle is within hearing of it
  var SALT = { if: 'here:lisle clock<20:05', say: 'Miss Lisle looks up from her plate, brightly, to hear what it is that you want.\nYou ask for the salt.' };
  var WEATHER = { if: 'here:lisle', say: 'Miss Lisle is in the next chair but one, and there is nothing wrong with her hearing. You say that it looks like more snow.\n@lisle: It always does, dear,\nsays Miss Lisle.' };
  S.npcs.leonie = {
    name: 'Leonie Auberon', title: 'the owner', art: 'leonie', nouns: 'leonie, leonie auberon, madame, madame auberon, auberon, owner, mrs auberon, boss',
    desc: [
      { if: 'clue:hollow', say: 'Sixty-one, small, very upright, in a slate-blue dress with a high collar and cream lace. Gray hair in a knot nobody has ever seen come down. Round her neck, on a chain, is a locket. You have never seen her open it, and you think that it is probably empty, and that she knows exactly what it is empty of.' },
      { say: 'Sixty-one, small, and so upright that you find you have straightened your jacket. A slate-blue dress, a high collar, cream lace, gray hair in a knot nobody has ever seen come down. She lifts her chin before she gives an order, and looks at the lobby the way captains look at the sea.' }
    ],
    loc: places('leonie'),
    greet: [
      { if: 'n_finale', say: '@leonie: Clerk. You seem to be in charge. What do we do now?' },
      { if: 'n_named in:bar', say: '@leonie: Sit down. That is not an order. I seem to have run out of them.' },
      { if: 'al_ottilie clock<19:30', say: '@leonie: Not now, clerk,\nsays Leonie Auberon. She has not let go of Ottilie’s hand to say it, and neither of them seems to have noticed that it is still there.' },
      { if: 'al_ottilie', say: '@leonie: I have a daughter,\nsays Leonie Auberon, as if she were reading it off a label.\n@leonie: What is it, clerk?' },
      { if: 'al_leonie clock<19:30', say: '@leonie: You will tell me all of it, and you will leave nothing out to be kind.' },
      { if: 'al_leonie', say: '@leonie: Well? What do I do? I am not used to asking.' },
      { if: 'in:bar', say: '@leonie: Ask me something. You have a face like a filing cabinet. It is very restful.' },
      { if: 'in:office count:loops<1', say: '@leonie: You are the night clerk. You are to be civil, awake, and behind the desk. Twelve dollars. If anybody complains, agree with them. Is that jacket your own?\nYou say that it is borrowed.\n@leonie: So is everything. Stand up straight.' },
      { if: 'in:office clock<19:30', say: '@leonie: You are the night clerk. You are to be civil, awake, and\n\n“behind the desk,” you say. She looks at you over her glasses.\n@leonie: Yes.' },
      { if: 'in:works', say: '@leonie: You are supposed to be on the terrace, with a glass in your hand, being cheered at.' },
      { say: '@leonie: Yes, clerk?' }
    ],
    topics: {
      hotel: {
        label: 'The Meridian', nouns: 'hotel, meridian, house, closing, last night',
        rules: [
          { if: 'in:bar', say: '@leonie: It never made money. My father built it on a hill with no road because the clock would be seen from there. People asked him what the hotel was for. He said, to hold the clock up.' },
          { say: '@leonie: One hundred and twelve rooms, of which I can afford to heat nine. It has been dying for ten years, and it has been very well-mannered about it. At one minute past midnight we shall say good night to it, and put it out.' }
        ]
      },
      sale: {
        label: 'The sale', nouns: 'sale, contract, thorne, mr thorne, sell, selling, offer',
        rules: [
          { if: 'al_leonie', say: '@leonie: I had made up my mind to sign, you know. I had even tried the pen. It is a curious thing to have found out, about eleven feet from the ground, that one does not want to.' },
          { if: 'clue:tickets', say: '@leonie: At five minutes to midnight I shall say yes, or no. I have both of them ready. One of them has a train ticket in it. You have been in my desk, clerk. I can always tell; you square things.' },
          { say: '@leonie: Mr. Thorne will have my answer at five minutes to midnight. He would like it sooner. He taps. I have told him that I shall sign when my own clock strikes, or I shall not sign, and in either case he may stop tapping.' }
        ]
      },
      father: {
        label: 'Her father', nouns: 'father, julius, julius auberon, papa, desk, drawer, locked drawer',
        rules: [
          { if: 'clue:hollow', do: 'clue:fatherburnt', say: '@leonie: So it was in the drawer. He told me that he had burned it. I have been angry with a fire for thirty years.\nShe puts her hand flat on the old desk, and takes it off again as if it were hot.' },
          { do: 'clue:fatherburnt', say: '@leonie: He could build a clock that all Corliss set its supper by, and he could not have told you the color of my eyes. He died in 1907 with the key of that desk on his watch chain. I had him buried in the vest. I did not want to know.' }
        ]
      },
      abel: {
        label: 'Abel Finch', nouns: 'abel, finch, mr finch, elevator man, cap',
        rules: [
          { if: function (St) { return stage(St) >= 3; }, say: '@leonie: I put his cap straight this evening, and he said, “Thank you, ma’am, that’s very kind.” He said it as one does to a stranger.\nShe looks at her fingers.\n@leonie: I expect he is tired.' },
          { if: 'clue:tickets', say: '@leonie: He has taken me up and down in that box four times a day for forty years. I once worked it out. It is about the distance to the coast. I thought that we might do it once the other way: along.' },
          { say: '@leonie: Abel is the only person in this building who has never told me that things will look up. He says, “Third floor, ma’am.” His cap has been crooked since 1889. I sometimes think he does it on purpose.' }
        ]
      },
      clock: {
        label: 'The great clock', nouns: 'clock, great clock, tower, time, night spring, ambry, dial',
        rules: [
          { if: 'clue:plate', say: '@leonie: There is a second train in it that my father would not have touched. He had it from a person in a gray coat, who made him sign for it. I asked what it was for, and the person said, “For regretting things while there is still time.” I was twenty-one. I thought that was very silly.' },
          { say: '@leonie: It has not lost a minute in forty years. My father used to say that a town with one good clock does not need a church. We did not get on.' }
        ]
      },
      rail: {
        label: 'The gallery rail', if: 'ch>=1', nouns: 'rail, railing, bolts, gallery',
        rules: [
          { if: 'al_leonie', say: '@leonie: It simply was not there. One leans on a thing for forty years, or watches somebody lean on it. One does not think of it as a decision.' },
          { if: function (St) { return railLoose(St) && !!St.clues.rail_loose; }, do: 'set:n_warnleonie', say: 'You tell her about the bolts.\n@leonie: Then I shall not lean on it,\nshe says.\n@leonie: Thank you, clerk. You are quite right to say so. I am told that I am obstinate, but I am not stupid.' },
          { say: 'She gives you a look, and marches you up two flights of stairs and out into the snow, and puts her whole weight on it to show you. It holds like a church.\n@leonie: I know what a rail is,\nshe says, all the way down.' }
        ]
      },
      fallsoon: {
        label: 'What happens at midnight', if: 'ch>=1 !n_named', nouns: 'midnight, fall, falls, die, dies, what happens, lantern',
        rules: [
          { if: 'al_leonie', say: '@leonie: Nobody is to set foot on that gallery tonight. Not I, not Abel, not the cat. That is an order, and it is the last sensible one I shall give. But it will not do, clerk, will it? She would only think of something else.' },
          { if: 'al_ottilie', say: '@leonie: I am not going up there. She has hold of my sleeve; you may see for yourself. But Abel will go. He has never missed.' },
          { if: 'clue:swap clock>=22:05', say: '@leonie: I am going up to wave a lantern, once, in my own hotel, on its last night. If I had wanted to be told that it was dangerous I should have mentioned it to my doctor.' },
          { say: 'You tell her that at two minutes to twelve she will fall from the gallery.\n@leonie: I never go on the gallery. It is Abel’s place. Have you eaten?' }
        ]
      },
      twenty: {
        label: 'Twenty past nine', if: 'ch>=2', nouns: 'twenty past nine, 9 20, nine twenty, where were you, alibi',
        rules: [
          { if: function (St) { return late(St) && !St.flags.n_plan; }, say: '@leonie: In the first gilt chair, where you saw me, or could have. I left before the end. You will have noticed that. You notice things. It is an irritating habit in a clerk.' },
          { say: '@leonie: I shall be listening to that girl sing. One ought to have somebody in the front row.' }
        ]
      },
      lisle: {
        label: 'Miss Lisle', nouns: 'lisle, miss lisle, amity, room 12, old lady',
        rules: [
          { if: 'n_named', say: '@leonie: I put lavender in her room every Christmas for twenty years. I shall be some time getting the smell of it out of my head.' },
          { if: 'solved:alibi', say: '@leonie: Amity Lisle? She cannot get down to the terrace without two people and a cushion. Clerk, I have had a trying evening. If you wish to accuse somebody, you had better do it with everybody looking.' },
          { say: '@leonie: She came with Mrs. Penhallow in ’97, and when Mrs. Penhallow died she came with the room, like the curtains. Room and three hundred a quarter, for life. It was all quite legal. She sorts the mail. I have found her a boarding house by the harbor. She said, “How kind.”' }
        ]
      },
      song: {
        label: 'The last song', if: 'clue:lullaby', nouns: 'song, lullaby, last song, la la, hush little la la, tune',
        rules: [
          { if: 'al_ottilie', say: '@leonie: She sings it as I used to. She even stops where I stopped, to listen for my father on the stairs. She had always thought that it was part of the tune.' },
          { if: 'n_named n_told|al_leonie', say: '@leonie: She sings it as I used to. She even stops where I stopped, to listen for my father on the stairs. She had always thought that it was part of the tune.' },
          { if: 'clue:minnow', say: '@leonie: I made it up. On the back stairs, with my hand over her mouth, so that my father should not hear her. Nobody else in the world has ever known it. So you may tell me, clerk, if you are so clever, how that girl does.' },
          { say: '@leonie: I did not care for it,\nsays Leonie Auberon. Her eyes are red, and she lets you see that they are, which is as good as telling you to mind your own business.' }
        ]
      },
      family: {
        label: 'Her family', nouns: 'family, children, child, husband, daughter, relations, married, locket',
        rules: [
          { if: 'al_ottilie', say: '@leonie: One,\nsays Leonie Auberon.' },
          { if: 'n_named n_told|al_leonie', say: '@leonie: One,\nsays Leonie Auberon.' },
          { if: 'solved:silhouette', say: '@leonie: Seven months,\nshe says.\n@leonie: She had one curl. I could draw it for you now.' },
          { if: 'clue:minnow', say: '@leonie: A little girl. For seven months. Her father was a tenor. There is always a tenor. My father took her down in the elevator in a laundry basket, on the twenty-fifth of June, 1899, while I was asleep. He said that she had gone to good people. He said that I should thank him.' },
          { lie: 'leonie_family', tell: 'Her hand has gone up to the locket and closed over it, the way you would put your hand over somebody’s mouth.', say: '@leonie: I have no family. I have a hotel.' }
        ]
      },
      minnow: {
        label: 'Minnow', if: 'n_told|al_leonie|al_ottilie', nouns: 'minnow, who minnow is, my name for her, little girl, baby',
        rules: [
          { if: 'al_ottilie', say: '@leonie: I called her that because she was never still. She has been up two flights of stairs, just now, to fetch me a shawl that I had not asked for. She is thirty-one years old, and she still is not.' },
          { if: 'n_named n_told', say: '@leonie: I used to say it to her when she was asleep. One says things more easily to people who are asleep. I said it just now, aloud, across a room, and she turned round.' },
          { if: 'al_leonie', say: '@leonie: It is what one calls something very small, and very quick, that one has got hold of for a moment.\nShe looks at her hands.\n@leonie: Seven months, clerk.' },
          { say: '@leonie: Do not say it out loud, if you please. I should like to be the first.' }
        ]
      },
      note: {
        label: 'The folded paper', if: function (St) { return St.p.A.room === 'bar' && between(St, '22:50', '23:45') && !St.flags.n_named && !St.flags.al_leonie && !St.flags.al_ottilie; }, nouns: 'folded paper, paper, note, minnow, letter',
        rules: [
          { if: 'n_told', say: '@leonie: “I will be wearing green,” she says. She was wearing green all evening, and singing at me, and I sat there and thought about the coal bill.' },
          { if: 'clue:note n_notetaken', do: 'clue:minnow', say: 'You have it in your pocket. You put it on the bar in front of her, and she reads it, and she does not ask you how you came by it.\n@leonie: Minnow,\nshe says.\n@leonie: There is nobody living who knows that word. I called her that. She was so quick, and there was so little of her.\nShe folds it up very small.\n@leonie: “Under the clock.” I shall be over the clock, at five to midnight, with a lantern. So I shall look down, and see who is standing there.' },
          { do: 'clue:note clue:minnow set:k_note', say: 'She does not want to show you, and then she does. She turns it round on the bar with one finger. It is written in a hand that goes uphill:\n“Meet me under the clock at five to midnight. I will be wearing green. You needn’t say anything. Minnow.”\n@leonie: There is nobody living who knows that word. I had a little girl, for seven months. I called her Minnow. She was so quick, and there was so little of her.\nShe turns it back again.\n@leonie: “Under the clock.” I shall be over the clock, at five to midnight, with a lantern. So I shall look down, and see who is standing there.' }
        ]
      },
      which: {
        label: 'Which clock', if: 'solved:silhouette clue:twoclocks !n_told !al_leonie !al_ottilie !n_finale', nouns: 'which clock, other clock, lobby clock, ottilie, minnow, daughter, two clocks',
        rules: [
          { if: 'n_named', do: 'set:n_told', say: '“There’s one more thing,” you say, and you sit down on the next stool, because you have a feeling that somebody ought to be sitting down.\nYou tell her who Minnow is. You tell her what is in the green pocketbook. You tell her where Miss Marchetti is going to be standing at five to midnight, in her coat, being sick into a plant.\n@leonie: And where is she now?\n“In the ballroom, ma’am. Putting her music away.”\nLeonie Auberon has got as far as the door before she comes back for her glasses, and as far as the door again before she comes back and shakes your hand.\nYou give them a quarter of an hour. When you look in again there are two stools pulled up to the bar, very close together, and two people on them, with their chins at exactly the same angle, not saying anything at all.' },
          { if: 'in:bar clock>=22:50', do: 'set:n_told', say: '“It’s the wrong clock,” you say.\nShe looks at you.\n“You’ve lived under that one all your life. To you there’s only one. But she’s a singer. She has met people in hotels from here to the coast, and in a hotel everybody meets under the clock in the lobby. She’ll be standing by the elevator, ma’am, in her coat, in green, with a paper baby in her pocketbook. She’ll be looking at the stairs, and you won’t come down them. You’ll be up there, looking for her.”\nLeonie Auberon puts her glass down. It takes her two tries to find the bar.\n@leonie: Ottilie,\nshe says.\n@leonie: They called her Ottilie.' },
          { if: '!in:office !in:bar', say: 'You open your mouth, and see who else is listening, and shut it again. It is not a thing to say in front of people. She is by herself in her office before dinner, and after it; and at the bar from ten to eleven.' },
          { do: 'set:n_told', say: 'You shut the door first. Then you tell her: who Minnow is, and who sang it to whom, and what is in the green pocketbook, and what is going to come under her door at half past ten. You tell her which clock.\nShe sits down in the nearest chair, which is not something you have ever seen her do.\n@leonie: No,\nshe says, when you ask if you should fetch her.\n@leonie: She has chosen the place and the hour. One does not tread on that. I have waited thirty years, clerk. I can wait until five to midnight. I may even manage it without shouting at anybody.\nHer hand is at her locket.\n@leonie: Abel will have to do the lantern. He will be pleased.' }
        ]
      },
      ottilie: {
        label: 'Ottilie Marchetti', nouns: 'ottilie, miss marchetti, marchetti, singer, girl, daughter',
        rules: [
          { if: 'n_named n_told|al_leonie|al_ottilie', say: '@leonie: She has my nose. I had supposed that it stopped with me.' },
          { if: 'al_ottilie', say: '@leonie: She walked into my office without knocking, and told me my own name for her. I said, “I beg your pardon.” One does. I shall hear myself saying it for the rest of my life.' },
          { if: 'n_told', say: '@leonie: At five to midnight,\nshe says, to herself, as if it were an address.' },
          { if: 'al_leonie', say: '@leonie: “Minnow,” it said. And I leaned out to see. I had got as far as thinking, green.\nShe shuts her eyes.\n@leonie: I shall open my door tonight, at half past ten, before she can run away.' },
          { say: '@leonie: The agency sent her. She wrote to them and asked for this engagement in particular, for half her fee. She has an excellent voice and no judgment. She looks at me as if I owed her money.' }
        ]
      },
      card: {
        label: 'The dance card', if: 'clue:dancecard', nouns: 'dance card, card, dances, 1909, ball',
        rules: [
          { say: '@leonie: Twelve. He signed every line. I thought, well, that is one way of asking. And then he did not come to a single one of them, and the next morning he said, “Third floor, ma’am,” and I thought, I see.\nYou tell her about Rafferty’s ankle.\nShe is quiet for so long that the ice moves in somebody’s glass.\n@leonie: Twenty years,\nshe says.\n@leonie: I might have asked. It is four words. “Where were you, Abel.”' }
        ]
      },
      books: {
        label: 'The logbooks', if: 'clue:letter|clue:gap', nouns: 'logbooks, logs, books, cabinet, archive, halsey, 1909 log',
        rules: [
          { if: 'al_leonie !n_books clock<21:20', do: 'set:n_books', say: '@leonie: You want to read them? Then read them. They are my elevator’s.\nShe goes to the speaking tube and says eleven words into it. A few minutes later Abel’s step goes up the tower stair, and comes down.\n@leonie: It is open.' },
          { say: '@leonie: They go to the archive on Thursday. Until then nobody is to touch them; Miss Halsey was very firm. It is some question about poor Mrs. Penhallow. People will go on dying, and then other people will go on asking what time it was.' }
        ]
      },
      tickets: {
        label: 'The two tickets', if: 'clue:tickets', nouns: 'tickets, train, train tickets, coast, 10 15, thursday',
        rules: [{ say: '@leonie: You were not meant to see those. I have not asked him. I have been going to ask him since Michaelmas. I get in, and he says, “Which floor, ma’am?” and I say, “Third.”' }]
      },
      plan: {
        label: 'Everybody out on the terrace', if: 'al_leonie ch>=5 !n_named !n_plan clock<21:10', nouns: 'plan, terrace, everybody out, ten past nine, out',
        rules: [SALT, WEATHER, { do: 'set:n_plan', say: 'You tell her what you want: the whole house out on the terrace at ten past nine, as soon as Miss Lisle has gone up to bed, with their faces turned to the clock.\n@leonie: In the snow. In evening dress. At nine degrees. And what shall I tell them?\n“That it’s an order,” you say.\nFor the first time this evening, or any of them, she smiles at you.\n@leonie: I shall tell them that it is a surprise. They have all been so afraid that I would do something of the kind.' }]
      },
      secondkey: keyBack('leonie', 'She unhooks it from beside her locket.\n@leonie: I shall forget, then. All of it.\n“You’ll forget falling,” you say.\n@leonie: That, I can spare.')
    },
    shows: {
      hollow: { say: 'She does not touch it. She looks at the hole in the card as if somebody were standing in it.\n@leonie: He told me that he had burned that. Where is the rest?' },
      paperbaby: { say: '@leonie: Where did you get this? Where did you get this?' },
      silhouette: { say: 'She runs her thumbnail round the edge of it, slowly, twice, looking for the join.\n@leonie: One curl,\nshe says.' },
      minnownote: { say: '@leonie: That is not addressed to you,\nshe says, and holds out her hand, and the hand shakes.' },
      dancecard: { say: '@leonie: So that is where it went. I threw it into the clock. It seemed the right place, at the time.' },
      archiveletter: { say: '@leonie: Yes, clerk, I can read. I read it on Friday.' },
      pawntickets: { say: 'She reads them, all eleven, and puts the rubber band back on.\n@leonie: I have known since the fish knives. He is not to know that I know. He would have to resign, and then who would carry the turbot?' },
      certificate: { say: '@leonie: Old Loomis. He would have signed anything after eleven at night.' },
      log1909: { say: '@leonie: “Missed all twelve.” He wrote it down. He wrote it down, and locked it in a cabinet, and never said one word.' },
      fork: { say: '@leonie: It is a perfectly good fork. Put it away.' },
      jakey: { say: '@leonie: My father’s. There were two. I had thought that they buried the other one with him.' },
      '*': { say: '@leonie: Is that a question? Then ask it.' }
    },
    gives: {
      jakey: handKey('leonie', '@leonie: My father’s key,\nsays Leonie Auberon.\n@leonie: And what am I to do with it?\n“Have it on you at midnight,” you say. “That’s all.”\nShe hooks it on to the chain beside her locket. You have the feeling that she would have refused if you had given her a reason.'),
      silhouette: { do: 'take:silhouette', say: 'She does not say thank you. She puts it in the locket, folded once, and it fits. It has been the right size all along.' },
      dancecard: { say: '@leonie: No. Put it back where it was. It has kept very well there.' }
    },
    unknown: { say: '@leonie: I have a hotel to close, clerk.' },
    bye: { say: '@leonie: Stand up straight.' }
  };

  // Miss Lisle: soft barbs and “dear”, until she is named, or remembers. Then the same voice, and no “dear”.
  var USUAL = '!n_named !al_lisle';
  S.npcs.lisle = {
    name: 'Amity Lisle', title: 'the lady in Room 12', art: 'lisle', nouns: 'lisle, miss lisle, amity, amity lisle, miss amity, old lady, little old lady, lady in lilac',
    desc: [
      { if: 'n_named', say: 'She is sitting quite straight. It makes her look sixty, and she is sixty-four. The curls and the shawl and the lavender are all still there, like a house after the people have moved out.' },
      { if: 'al_lisle', say: 'She is standing up, for one thing, and without the cane. She is two inches taller than you thought. She has taken off the lilac mittens, and her hands are square and brown and very capable. They are a nurse’s hands, or a cook’s.' },
      { if: 'clue:nocane', say: 'White curls, a lilac shawl, an ebony cane with a silver collar, felt slippers. You have seen those slippers take a flight of stairs two at a time, and now you cannot stop looking at them.' },
      { say: 'A small old lady made entirely of lilac: shawl, dress, mittens, a ribbon in her white curls. She has an ebony cane with a silver collar, a carpetbag of knitting, felt slippers, and the brightest eyes in the building. You want at once to fetch her a cushion.' }
    ],
    loc: places('lisle'),
    talk: { if: function (St) { var r = St.p.A.room; return r !== 'corridor' && r !== 'gallery'; }, no: 'You stay where you are among the clean sheets, and do not say a word. She is halfway up the tower stair already.' },
    greet: [
      { if: 'n_named', say: '@lisle: Sit down, clerk. I don’t bite. I never needed to.' },
      { if: 'al_lisle', say: '@lisle: Say it quietly. People are so easily upset.' },
      { if: 'in:terrace', say: '@lisle: Give me your arm, dear. It’s only till midnight.' },
      { if: function (St) { return St.p.A.room === 'lounge' && between(St, '22:00', '22:15'); }, say: '@lisle: Sit down, dear, if you don’t mind the smell.' },
      { if: 'in:ballroom clock<20:05', say: '@lisle: Eat something, dear. One never knows when one will get the chance.' },
      { if: 'count:loops<1 !asked:lisle:room', say: '@lisle: Are you the new night clerk, dear? You look so young. They all do. Come and sit by me. I don’t bite.' },
      { if: 'count:loops>=1 clock<19:30', say: '@lisle: Are you the new night clerk, dear? You look tired.\nYou have been the new night clerk for a quarter of an hour.' },
      { say: '@lisle: There you are, dear. Everybody is always running about. Sit down, and tell me something.' }
    ],
    topics: {
      room: {
        label: 'Room 12', if: USUAL, nouns: 'room 12, room twelve, her room, twelve, lavender, lodging',
        rules: [
          { if: 'clue:settlement', say: '@lisle: “For her life,” it says, dear. People are always generous when they think it won’t be long.\nShe looks at you over the needles.\n@lisle: What a lot of reading you do.' },
          { say: '@lisle: Twenty years tomorrow, dear. Mrs. Penhallow left it to me for my life. Before that I had the cot at the foot of the bed. It is a very nice room. You get the harbor, if you stand on the bed.' }
        ]
      },
      knitting: {
        label: 'Her knitting', if: USUAL, nouns: 'knitting, wool, mittens, shawl, needles, unravel, red wool, bag',
        rules: [
          { if: 'clue:redwool|clue:mittens', say: '@lisle: The red? It was mittens, dear, for Mr. Finch, for midnight. That rail does get so cold.\nShe holds a needle up to the light, and looks along it.\n@lisle: It’s only old wool. I had a thing of somebody’s put by for years and years, and I thought, now, what am I keeping that for?' },
          { say: '@lisle: I can’t bear waste. Somebody’s old shawl, somebody’s old stockings. I pull them all out, dear, and make them into something nice. You would be surprised at what there is in here.\nShe pats the bag. It clinks.' }
        ]
      },
      stairs: {
        label: 'The stairs', if: USUAL, nouns: 'stairs, stair, climb, climbing, 1921, cane, slippers, walk, walking',
        rules: [
          { if: 'clue:nocane', say: '@lisle: Did I, dear? Two at a time? How very nice for me.\nShe puts both hands on the top of the cane.\n@lisle: I expect you were tired. One sees all sorts of things in a corridor.' },
          { if: 'caught:lisle_stairs', say: '@lisle: Not since 1921, dear,\nsays Miss Lisle. Both her slippers are flat on the floor now, side by side, and perfectly still.' },
          { lie: 'lisle_stairs', tell: 'Under the hem of the lilac dress one small felt slipper is keeping time to a tune. It is a quick tune. The slipper has no trouble with it at all.', say: '@lisle: I haven’t climbed a stair since 1921, dear. It’s my hip. Mr. Finch takes me up and Mr. Finch takes me down, like the laundry.' }
        ]
      },
      penhallow: {
        label: 'Mrs. Penhallow', if: USUAL, nouns: 'penhallow, mrs penhallow, augusta, employer, companion, soap, violet, violets, violet soap, 1909, ball',
        rules: [
          { if: 'solved:y1909', say: '@lisle: She did so want to see the New Year in, dear,\nsays Miss Lisle.\n@lisle: I saw to it.' },
          { if: 'clue:log1909|clue:certificate|clue:breath', say: '@lisle: In her sleep, dear, at a quarter to one. I had only gone down to see about her hot milk.\nShe counts eleven stitches.\n@lisle: She’d had such a lovely evening.' },
          { say: '@lisle: Soap, dear. Penhallow’s Violet. I read aloud to her for twelve years. She liked the ones where somebody is wicked, and has a carriage accident. She went very peacefully, on New Year’s Day.' }
        ]
      },
      mail: {
        label: 'The morning mail', if: USUAL + ' ch>=1', nouns: 'mail, post, letters, morning mail, letter, sorting, archive',
        rules: [
          { if: 'clue:letter', do: 'clue:mail', say: '“There was one from the archive,” you say.\n@lisle: I put it in her tray on Friday, dear, with the others. I never look at the backs.\nYou had not said that there was anything on the back.' },
          { do: 'clue:mail', say: '@lisle: I sort it for Madame, every morning at eight. One likes to be useful. You’d be surprised what you can tell from the outside of a letter.' }
        ]
      },
      finch: {
        label: 'Mr. Finch', if: USUAL, nouns: 'finch, abel, mr finch, abel finch, elevator man, lantern',
        rules: [
          { if: 'clue:swap clock>=22:05 !n_told !al_leonie !al_ottilie !n_sheknows', do: 'set:n_sheknows clue:needles', say: '“He isn’t going up tonight,” you say. “Madame is.”\nThe needles stop. You have never seen them stop before.\n@lisle: Is she?\nIt is some time before they start again.\n@lisle: How nice for her,\nsays Miss Lisle.' },
          { if: 'ch>=4', do: 'clue:thursday', say: '@lisle: Such a memory. “I remember every soul I ever took up,” he said to me on Friday. He is so looking forward to Thursday, and his young lady with the pencil.\nShe bites off a thread.\n@lisle: One does think about them. All those souls.' },
          { do: 'clue:custom', say: '@lisle: Such a faithful old thing. Same place, same lantern, every New Year’s Eve. You could lay a ruler by where he puts his elbows.' }
        ]
      },
      twenty: {
        label: 'Twenty past nine', if: USUAL + ' ch>=2', nouns: 'twenty past nine, 9 20, nine twenty, where were you, alibi, bed, sherry',
        rules: [
          { if: function (St) { return late(St) && !!St.clues.nocane; }, do: 'clue:w_lisle', say: '@lisle: In bed, dear. With my book. I’ve told you.\nShe has not told you, this evening. You wait to see if she will notice, and she does.\n@lisle: Or somebody did,\nsays Miss Lisle slowly.' },
          { if: function (St) { return late(St); }, do: 'clue:w_lisle', lie: 'lisle_bed', tell: 'The hem of the lilac dress is wet, a good inch of it all the way round, the way hems get in snow.', say: '@lisle: In bed, dear, with my book, from ten past nine. Mr. Finch took me up. I had my drop of sherry, and I was gone before the second chapter.' },
          { say: '@lisle: Tonight? In my bed, dear. I’m always in my bed by ten past nine. It’s the great advantage of being old.' }
        ]
      },
      fire: {
        label: 'What she burned', if: USUAL + ' clue:burnt', nouns: 'fire, burning, burnt, burned, old letters, leather, ashes, book',
        rules: [
          { if: 'clue:log1909', say: '@lisle: It had been such a long year, 1909,\nsays Miss Lisle.' },
          { say: '@lisle: Old letters, dear.\n“They had red leather corners,” you say.\n@lisle: They were from a very old friend.' }
        ]
      },
      sale: {
        label: 'The sale', if: USUAL, nouns: 'sale, hotel, closing, thorne, boarding house, sold, leaving',
        rules: [{ do: 'clue:lifetenant', say: '@lisle: Madame has found me a room by the harbor, dear. It has a view of some nets. I had this one for life, you know, and now it turns out that it was for the hotel’s life, and not for mine.\nShe smiles at you.\n@lisle: One ought to read things through.' }]
      },
      clerks: {
        label: 'Being noticed', if: USUAL, nouns: 'night clerk, clerk, clerks, being noticed, noticed, nobody looks, old ladies, invisible',
        rules: [
          { if: 'solved:alibi', say: '@lisle: You look at people, dear. I’ve noticed that about you. I should be careful. Somebody might look back.' },
          { say: '@lisle: Nobody looks at an old lady, dear. Nobody looks at a night clerk, either. You and I could walk out of here with the piano between us.' }
        ]
      },
      fallsoon: {
        label: 'What happens at midnight', if: USUAL + ' ch>=1', nouns: 'midnight, fall, falls, somebody falls, die, dies, what happens',
        rules: [
          { if: 'clue:poorfinch', say: '@lisle: You mustn’t dwell on it, dear. Have a biscuit.' },
          { do: 'clue:poorfinch', say: 'You tell her that at two minutes to twelve somebody will fall from the gallery.\n@lisle: Oh, no. Oh, poor Mr. Finch.\n“I didn’t say who it was,” you say.\n@lisle: Well, who else would it be, dear? Up there?' }
        ]
      },
      why: {
        label: 'Why', if: 'n_named', nouns: 'why, penhallow, 1909, mrs penhallow, reason, six hours',
        rules: [{ say: '@lisle: Six hours. Twelve years I gave her, and she was six hours short.\nShe looks at the felt drawers, and all the shapes in them.\n@lisle: You would have thought she had done it to spite me. So I put her hat on.' }]
      },
      whyabel: {
        label: 'Abel Finch', if: 'n_named', nouns: 'abel, finch, mr finch, rail, muffler, mittens',
        rules: [{ say: '@lisle: I have nothing against Mr. Finch. He was going to remember, that is all. He took hold of her hand that night, and he looked at her, and he said, “You’re cold, ma’am.” Two hundred people looked at that chair. He is the only one who looked at her.' }]
      },
      after: {
        label: 'What she will do now', if: 'n_named', nouns: 'now, tomorrow, after, sheriff, jail, prison, what now',
        rules: [{ say: '@lisle: I shall have a room for life,\nsays Miss Lisle.' }]
      },
      truth: {
        label: 'What she remembers', if: 'al_lisle', nouns: 'remember, remembers, last night, yesterday, key, evening, everything',
        rules: [{ say: '@lisle: All of it. It is a wonderful thing, that little key. I was going to spend the rest of my life being eighty.' }]
      },
      wrongone: {
        label: 'Leonie Auberon', if: 'al_lisle', nouns: 'leonie, madame, fall, fell, died, mistake',
        rules: [{ say: '@lisle: That was a mistake. I was sorry about it. I was sorry for quite four strokes.' }]
      },
      tonight: {
        label: 'What she will do tonight', if: 'al_lisle', nouns: 'tonight, now, plan, do, gallery, rail, abel',
        rules: [{ say: '@lisle: I haven’t decided. I shan’t trouble with the gallery; you would only be up there looking brave.\nShe turns her head and considers you.\n@lisle: There are a great many stairs in this house, and a shaft, and you are always running.' }]
      }
    },
    shows: {
      scrap: { say: '@lisle: What pretty leather. You ought to throw it away, dear. It’s dirty.' },
      redwool: { say: '@lisle: A nice bit of red. Where did you pick that up?\nShe holds out her hand for it, and goes on holding it out for rather a long time.' },
      log1909: { say: '@lisle: Ah,\nsays Miss Lisle.\nShe does not reach for it. She looks at it as you would look at a dog that had got out.\n@lisle: Mr. Finch has such a clear hand.' },
      certificate: { say: '@lisle: Poor Dr. Loomis. He was so tired, and it was so late, and I had made him a hot drink.' },
      archiveletter: { say: '@lisle: That’s Madame’s, dear. I put it in her tray myself.' },
      hatpin: { say: '@lisle: Now, that’s a good one. I lost one just like it in 1911. You keep it, dear. A person alone at night ought to have something.' },
      jakey: { say: '@lisle: J.A.? Then there were two of them. Well, well.' },
      clockkey: { say: '@lisle: What a nice little key, dear. What does it open?' },
      wrench: { say: '@lisle: It pinches,\nsays Miss Lisle.' },
      '*': { say: '@lisle: Very nice, dear. What is it for?' }
    },
    gives: {
      jakey: handKey('lisle', '@lisle: For me?\nShe turns it over, and reads the letters on it, and looks at you over the top of it with those very bright eyes.\n@lisle: And I’m to keep it by me until midnight? How mysterious you are, dear.\nIt goes on to the lilac ribbon round her neck, and down inside her collar. You are sorry the moment it has gone.'),
      sherry: { if: USUAL, do: 'take:sherry', say: '@lisle: My sherry? But I haven’t rung for it.\nShe holds it up against the lamp, and counts.\n@lisle: Two fingers, to the drop. How did you know?' }
    },
    unknown: [{ if: 'n_named|al_lisle', say: '@lisle: That isn’t what you want to ask me.' }, { say: '@lisle: I’m sure I couldn’t say, dear.' }],
    bye: [{ if: 'n_named|al_lisle', say: '@lisle: Good night, clerk.' }, { say: '@lisle: Run along, dear.' }]
  };

  // Mr. Thorne talks as if he were paying for it by the word.
  S.npcs.thorne = {
    name: 'Lucian Thorne', title: 'the man buying the hotel', art: 'thorne', nouns: 'thorne, mr thorne, lucian, lucian thorne, buyer, businessman, cigar',
    desc: [
      { if: 'clue:watchgone', say: 'Forty-five, built like a safe, in a suit that was the best that money could buy in September. An unlit cigar. The gold chain across his vest goes into its pocket and comes to an end there. He pats the pocket all the same.' },
      { say: 'Forty-five, built like a safe, in a suit that was the best that money could buy in September. He has a cigar he never lights. There is a gold watch chain across his vest, and he pats the pocket at the end of it as other people touch wood.' }
    ],
    loc: places('thorne'),
    talk: { if: function (St) { return !(St.p.A.room === 'lobby' && between(St, '21:05', '21:25') && !St.flags.al_thorne) && St.p.A.room !== 'works' || !!St.flags.n_named; }, no: [{ if: 'in:works', say: 'He is busy, and he does not want you to have seen what with.' }, { say: 'He holds up one hand at you, like a policeman, and goes on listening to the harbor.' }] },
    greet: [
      { if: 'n_named', say: '@thorne: Sit. Don’t sit. I don’t care. Is she all right?' },
      { if: 'al_thorne clock<19:30', say: '@thorne: You. What did you give me?' },
      { if: 'al_thorne', say: '@thorne: What now? Tell me. I’m no good at waiting.' },
      { if: 'in:elevator', say: '@thorne: Three. View.' },
      { if: 'in:ballroom clock<20:05', say: '@thorne: Eating.' },
      { if: 'in:lobby clock>=22:45', say: '@thorne: Sitting. That a crime?\nHe has moved his armchair, so that he can see the stairs.' },
      { say: '@thorne: Clerk. Good. Ice.\nThere is ice in his glass.' }
    ],
    topics: {
      offer: {
        label: 'His offer', nouns: 'offer, price, buying, money, sale, buy, hotel',
        rules: [
          { if: 'al_thorne', say: '@thorne: Off. No. Don’t tell her yet.\nHe takes the cigar out, and looks at the wet end of it.\n@thorne: I stood in that snow, and I thought: ten past, the wire’s closed. That was what I thought. Before I thought anything else.\nHe puts it back.\n@thorne: I don’t care to have thought it.' },
          { if: 'clue:garage', say: '@thorne: You looked at the drawings. Then you saw the sum. It’s right. I’ve done it three times.' },
          { say: '@thorne: Fair offer. More than fair. Nobody else is buying. Nobody else is standing up.' }
        ]
      },
      plans: {
        label: 'What he will build', nouns: 'garage, plans, drawings, automobiles, building, tower, build, cars, future',
        rules: [
          { if: 'al_thorne', say: '@thorne: Garage. Two hundred cars. Who’s going to buy two hundred cars?\nIt seems to be the first time that anybody has asked him.' },
          { say: '@thorne: Garage. Two hundred cars, six floors. That’s the future. It doesn’t need a chandelier.' }
        ]
      },
      october: {
        label: 'October', nouns: 'october, crash, stocks, market, bank, borrowed, broke, lost',
        rules: [{ say: '@thorne: Lost eleven years in a morning. Ten till noon. Went out and had lunch. Had the soup.\nHe moves the cigar from one side to the other.\n@thorne: Good soup.' }]
      },
      contract: {
        label: 'The contract', if: 'clue:quarrel|clue:stroke|clue:number', nouns: 'contract, rider b, rider, stroke, signature, lawyer, tillinghast, sign',
        rules: [
          { if: 'al_thorne', say: '@thorne: Tore it up. You held the basket.' },
          { if: 'clue:clause', say: '“‘Should the Vendor die,’” you say, “‘before the stroke of midnight.’”\nHe goes the color of the carpet, and then, by degrees, of the wall.\n@thorne: You rang my lawyer.\n“You didn’t say he was yours.”\n@thorne: Then you know. She goes, I go. I’m the one man in this building who needs her alive till midnight. I put a rug on her knees at dinner. She thought it was manners.' },
          { say: '@thorne: Signs at midnight. By her clock. Her idea. Sentimental.\nHe says it as if it were a disease of horses. He does not say anything about Rider B.' }
        ]
      },
      third: {
        label: 'The third floor', if: 'clock>=20:10', nouns: 'third floor, third, upstairs, works, clock room, tower, above',
        rules: [
          { if: 'al_thorne', say: '@thorne: Not tonight.' },
          { if: 'clue:thorneclock', say: '@thorne: All right. Once. For the view.\n“There isn’t one, in the works,” you say.\n@thorne: There’s a clock.' },
          { if: 'caught:thorne_third|clue:onetothree', say: '“Abel took you up at five past eight,” you say. “One to three. He writes it down.”\n@thorne: He writes it down?\nHe looks at the elevator gate as if it had turned out to be a policeman.\n@thorne: Got lost.' },
          { lie: 'thorne_third', tell: 'There is clock oil on his right cuff, a thumb’s breadth of it, black and shining. He puts the hand in his pocket.', say: '@thorne: Never been above the second floor. Why would I? Stairs.' }
        ]
      },
      tenminutes: {
        label: 'The ten minutes', if: 'clue:tenmin', nouns: 'ten minutes, minutes, clock fast, fast, clock, dip, lamps, time, clocks',
        rules: [
          { if: 'al_thorne', say: '@thorne: Let it tell the right time. One night.' },
          { if: 'clue:thorneclock', do: 'clue:wire', say: '“I saw you,” you say. “You moved the hand.”\n@thorne: Ten minutes. Who’s hurt? Bank’s wire closes at midnight. Real midnight. She’ll only sign when that thing strikes. So it strikes at ten to. Nobody’s out a cent.\nHe looks up at the ceiling, through which, if you listen, you can hear it.\n@thorne: Only the time.' },
          { say: '@thorne: Fast? Old clock. Old wiring.\nHe goes for his watch, to compare. Then he takes his hand out of the pocket again without it.' }
        ]
      },
      call: {
        label: 'The telephone call', if: 'clue:number|clue:callslip', nouns: 'telephone, call, harbor, 4117, long distance, trunk call, phone',
        rules: [{ if: 'al_thorne', say: '@thorne: Didn’t make it. Saved four dollars.' }, { say: '@thorne: Business. Four dollars and twenty cents of it. He reads slowly. They charge for that.' }]
      },
      leonie: {
        label: 'Leonie Auberon', nouns: 'leonie, madame, owner, auberon, her, madame auberon',
        rules: [
          { if: 'al_thorne', say: '@thorne: She told me I had a good coat. Dinner. Last time round. Nobody told her to say it.' },
          { say: '@thorne: Hard. Straight. Won’t ride in the elevator with me. Says it’s full.' }
        ]
      },
      twenty: {
        label: 'Twenty past nine', if: 'ch>=2', nouns: 'twenty past nine, 9 20, nine twenty, where were you, alibi',
        rules: [
          { if: 'n_named', say: '@thorne: Not me. For once.' },
          { if: 'al_thorne !clue:w_thorne', do: 'clue:w_thorne', say: '@thorne: Which one?\nIt takes you a moment to see what he means.\n@thorne: The first one. Before I knew. Your telephone. Five past to twenty-five past. Then the bar. Alone. Man who runs it left at noon.' },
          { if: function (St) { return late(St) && !St.flags.n_plan && !St.flags.al_thorne; }, do: 'clue:w_thorne', say: '@thorne: On the telephone. Your lobby. Five past to twenty-five past. Then the bar. Alone. Man who runs it left at noon.\nHe thinks.\n@thorne: Your bell board went. Twelve. I didn’t answer it. Not my hotel. Yet.' },
          { if: function (St) { return late(St); }, say: '@thorne: Terrace. Snow. You were there.' },
          { say: '@thorne: Going to be on the telephone. Private.' }
        ]
      },
      abel: {
        label: 'Abel Finch', nouns: 'abel, finch, mr finch, elevator man, elevator',
        rules: [{ say: '@thorne: Offered him a job. Parking cars. He asked me which floor.' }]
      },
      lisle: {
        label: 'Miss Lisle', nouns: 'lisle, miss lisle, amity, room 12, old lady, tenant',
        rules: [
          { if: 'n_named', say: '@thorne: Asked me would I leave her the window. I felt bad about it.\nHe finds that he still does.' },
          { do: 'clue:lifetenant', say: '@thorne: Life tenant. Costs more than a roof. Goes with the building, ends with the building. She asked me would I leave her the window.' }
        ]
      },
      ifdied: {
        label: 'If Leonie died tonight', if: 'ch>=1 clue:quarrel|clue:stroke|clue:clause', nouns: 'died, dies, death, dead, if she died, if she dies',
        rules: [
          { if: 'al_thorne', say: 'He shakes his head at you, slowly, like a man refusing a second helping.' },
          { if: 'clue:clause', say: '@thorne: Then there’s no hotel, and no deposit, and three gentlemen from Harbor come and see me. I dream about her on stairs.' },
          { say: '@thorne: Don’t say that.\nHe has gone gray round the mouth.\n@thorne: Don’t ever say that. She gets a cold, I’m in the street.' }
        ]
      },
      fallsoon: {
        label: 'What happens at midnight', if: 'ch>=1 !n_named', nouns: 'midnight, fall, falls, somebody falls, what happens',
        rules: [
          { if: 'al_thorne', say: '@thorne: I know what happens. I was there. What do you need? Money? I haven’t any.' },
          { say: 'You tell him who, and when.\n@thorne: Who put you up to this?\nBut he goes and moves an armchair, so that he can see the stairs.' }
        ]
      },
      plan: {
        label: 'Everybody out on the terrace', if: 'al_thorne ch>=5 !n_named !n_plan clock<21:10', nouns: 'plan, terrace, everybody out, ten past nine, out, fire bell, fire',
        rules: [SALT, WEATHER, { do: 'set:n_plan', say: '@thorne: Out? All of them? Ten past nine?\nHe looks along the wall to a red box with a small hammer on a chain.\n@thorne: Fire bell. Nobody argues with a bell.\nHe writes it on his cuff.\n@thorne: First fire drill I ever paid for.' }]
      },
      secondkey: keyBack('thorne', '@thorne: Here. Thing weighs a ton.')
    },
    shows: {
      fork: { say: 'He bends it, a very little, between two fingers.\n@thorne: Plate.' },
      pawntickets: { do: 'clue:watchgone', say: '@thorne: Water Street? Robber. Gave me forty for my watch.\nHe has said it before he has thought. He takes his hand out of his vest pocket. There is a chain in it, and nothing on the end.' },
      program: { say: '@thorne: “One minute past: good night.” Tight. I like it.' },
      dancecard: { say: '@thorne: Twelve for twelve. Man knew what he wanted. Then what?' },
      log1909: { say: '@thorne: Good records. Anybody keep books like that for me, I’d still have a bank.' },
      jakey: { say: '@thorne: Doesn’t open the bar. I’d have tried it.' },
      '*': { say: '@thorne: What’s it worth?' }
    },
    gives: {
      jakey: handKey('thorne', '@thorne: What’s it open?\n“Wait and see,” you say.\n@thorne: Bought things on less.\nHe hooks it on the end of his watch chain, where there seems to be room, and pats the pocket.')
    },
    unknown: { say: '@thorne: Not in the contract.' },
    bye: { say: '@thorne: Fine.' }
  };

  // Bastien Corvo speaks in courses.
  S.npcs.bastien = {
    name: 'Bastien Corvo', title: 'the maître d’', art: 'bastien', nouns: 'bastien, corvo, bastien corvo, mr corvo, maitre d, maitre, head waiter, waiter, butler',
    desc: [
      { if: 'clue:wages', say: 'Fifty-two, narrow, black-haired by arrangement, in tails that have been turned once and pressed a thousand times. One of his white gloves has been darned at the thumb. He has not paid himself since October, and he carries his head as if there were a tray on it.' },
      { say: 'Fifty-two, narrow, black-haired by arrangement, in tails that have been turned once and pressed a thousand times. White gloves. One of them has been darned at the thumb, so well that you were not meant to see it.' }
    ],
    loc: places('bastien'),
    greet: [
      { if: 'n_named', say: '@bastien: In my pantry. I have given her the chair with the short leg.' },
      { if: 'al_bastien', say: '@bastien: Tell me what is served, and when, and to whom. I shall do the rest.' },
      { if: 'in:pantry', say: '@bastien: Do not lean on that.' },
      { if: 'in:ballroom clock<19:30 count:loops<1', say: '@bastien: You are the night clerk. You are also, for this evening, the second waiter, the third waiter and the boy. At half past seven you will stand there. No. There.' },
      { if: 'in:ballroom clock<20:05', say: '@bastien: From the left, my friend. Always from the left.' },
      { if: 'in:terrace', say: '@bastien: Take a glass. Take two. Hold them as if you were not used to it.' },
      { say: '@bastien: My friend. You are standing as if you had been delivered.' }
    ],
    topics: {
      dinner: {
        label: 'Dinner', nouns: 'dinner, menu, turbot, lamb, pudding, food, course, cooking, supper',
        rules: [
          { if: 'al_bastien', say: '@bastien: The same turbot. The same turbot! I have never been so sorry for a fish.' },
          { if: 'count:loops>=2 clock<20:05', say: '“The turbot,” you say. “The lamb. And a pudding you have been saving since 1912.”\nHe looks at you with the beginnings of love.\n@bastien: You have read my card.\n“No,” you say.' },
          { if: 'clock<20:05', say: '@bastien: To begin, a clear soup, because one must begin. Then the turbot. Then the lamb, whom I have known since he was small. Then a pudding that I laid down in 1912, with a bottle of the old brandy, and have visited on Sundays.' },
          { say: '@bastien: They ate the lamb in silence. It is the highest thing that people can do.' }
        ]
      },
      silver: {
        label: 'The silver', nouns: 'silver, forks, fork, yellow, spoons, cutlery, plate, swan, knives, felt',
        rules: [
          { if: 'caught:bastien_silver|clue:pawn', do: 'set:caught:bastien_silver', say: '@bastien: So. You have looked in the tea.\nHe takes off his gloves, one finger at a time, and without them he is only a tired man with nice cuffs.\n@bastien: The fish knives first. Nobody looks at a fish knife. Then the tureen. The swan I took down the hill under my own coat, and I apologized to it.' },
          { lie: 'bastien_silver', tell: 'His eyes go to the ceiling, and along it, to about where the high shelf in the pantry would be; and then come down again rather fast.', say: '@bastien: Every piece of silver in this house is in its place. I have counted it myself. I count it every night.' }
        ]
      },
      wages: {
        label: 'The wages', if: 'clue:wages', nouns: 'wages, staff, pay, money, eleven, bank, maids, wages book',
        rules: [{ say: '@bastien: The bank stopped on the twenty-ninth of October. On the thirtieth the maids came to my pantry, and they did not ask for anything. They only stood there. So.\nHe squares a stack of plates that was square already.\n“There are eleven names in the book,” you say. “There were twelve of you.”\n@bastien: I am paid in applause,\nsays Bastien Corvo.' }]
      },
      dabney: {
        label: 'Dabney, the barman', nouns: 'dabney, barman, bar, bartender, rye, sherry',
        rules: [{ say: '@bastien: Dabney has gone. He took the good rye and he left the good sherry, so you see that he was never serious. Tonight the bar is serve yourself. I cannot watch.' }]
      },
      twenty: {
        label: 'Twenty past nine', if: 'ch>=2', nouns: 'twenty past nine, 9 20, nine twenty, where were you, alibi, pantry, locked',
        rules: [
          { if: 'n_named', say: '@bastien: On the terrace, with a tray, like a Christian.' },
          { if: function (St) { return late(St) && !St.flags.n_plan; }, do: 'clue:w_bastien', say: '@bastien: In my pantry. The doctor came to me for ice at ten past nine. He always comes for ice; for what, I do not ask. After him I locked the door. From then until I heard them clap, it was me and the silver.\nHe considers you.\n@bastien: What there is of it. Three trays. I was saying good night to them.' },
          { if: function (St) { return late(St); }, say: '@bastien: Out of doors, my friend, with everybody. I am still picking the snow out of my shoes.' },
          { say: '@bastien: At twenty past nine I count the silver. It is private.' }
        ]
      },
      trays: {
        label: 'The three silver trays', if: 'clue:pawn|caught:bastien_silver|clue:w_bastien', nouns: 'trays, three trays, silver trays, tray, borrow, mirrors',
        rules: [
          { if: 'has:trays', say: '@bastien: With a cloth. Always with a cloth.' },
          { if: 'ch>=5 here:lisle clock<20:05', say: SALT.say }, { if: 'ch>=5 here:lisle', say: WEATHER.say },
          { if: 'ch>=5 s_trays clock<21:35', do: 'give:trays sfx:glass', say: '“For light,” you say, before he can ask.\n@bastien: Of course for light,\nsays Bastien Corvo, who had not heard of it until now, and he goes to get them.' },
          { if: 'ch>=5 clock<21:35', do: 'give:trays set:s_trays sfx:glass', say: '“I need to borrow them,” you say. “All three.”\n@bastien: To carry what?\n“Light,” you say.\nHe thinks about this for as long as it deserves. Then he goes away, at the pace of a man who has never been seen to run, and comes back carrying them in their flannel like somebody’s children.\n@bastien: At last,\nhe says.\n@bastien: Somebody with an order that is worthy of them.' },
          { say: '@bastien: They are the last. The man on Water Street offered me sixty dollars, and I wrote him a word that I had not used since I was a boy. The last glass in this house will go out on real silver, if I must carry it in my teeth.' }
        ]
      },
      ottilie: {
        label: 'Ottilie Marchetti', nouns: 'ottilie, miss marchetti, marchetti, singer, girl',
        rules: [
          { if: 'solved:silhouette', say: '@bastien: I knew the chin,\nhe says.\n@bastien: One does not forget a chin like that. It has been sending back my sauces since 1911.' },
          { say: '@bastien: She eats like a soldier. I gave her the second helping. She asked me what sort of person Madame was, and when I told her, she wrote it down on her cuff.' }
        ]
      },
      lisle: {
        label: 'Miss Lisle', nouns: 'lisle, miss lisle, amity, old lady, room 12',
        rules: [
          { if: 'n_named', say: '@bastien: Eighteen years. She has had from my hands, I have worked it out, six and a half thousand breakfasts.' },
          { if: 'ch>=3', say: '@bastien: She has the teeth of a girl,\nsays Bastien, after thinking about it.\n@bastien: I have seen her with a walnut.' },
          { say: '@bastien: A little appetite, and a large plate. She takes the wing of everything. In eighteen years she has tipped me once. It was a button.' }
        ]
      },
      abel: {
        label: 'Abel Finch', nouns: 'abel, finch, mr finch, elevator man',
        rules: [{ say: '@bastien: Mr. Finch and I have not exchanged ten words since 1911, and all of them were floors. I would lay down my life for him. I would not, of course, tell him so.' }]
      },
      madame: {
        label: 'Leonie Auberon', nouns: 'leonie, madame, owner, auberon, madame auberon',
        rules: [
          { if: 'clue:pawn', say: '@bastien: She believes that I do not know how the bank stands. I believe that she does not know about the spoons. It is called service.' },
          { say: '@bastien: In eighteen years she has never sent back a plate. She looks at it. The plate goes back by itself.' }
        ]
      },
      tomorrow: {
        label: 'Tomorrow', nouns: 'tomorrow, after, next, future, new year, plans',
        rules: [{ say: '@bastien: Tomorrow I shall sleep until nine. Then I shall go down the hill, and somebody will put a plate in front of me, from the wrong side, and I shall say thank you. I have been practicing.' }]
      },
      fallsoon: {
        label: 'What happens at midnight', if: 'ch>=1 !n_named', nouns: 'midnight, fall, falls, somebody falls, die, what happens',
        rules: [
          { if: 'al_bastien', say: '@bastien: I had a tray in my hands. I put it down first. That is what I shall remember, my friend, when I am old. That I put it down first.' },
          { say: 'You tell him.\n@bastien: Between the pudding and the champagne? It is out of the question.\nHe is quite sincere. It is only that nobody asked him.' }
        ]
      },
      plan: {
        label: 'Everybody out on the terrace', if: 'al_bastien ch>=5 !n_named !n_plan clock<21:05', nouns: 'plan, terrace, everybody out, ten past nine, out, champagne',
        rules: [SALT, WEATHER, { do: 'set:n_plan', say: '@bastien: At ten past nine, on the terrace, champagne, nine degrees below what is correct.\nHe shuts his eyes, and tastes it.\n@bastien: They will come. People will follow a tray anywhere. In 1913 I saw them follow one into a lake.' }]
      },
      secondkey: keyBack('bastien', 'He gives it to you on the palm of his glove, as though it had been ordered.\n@bastien: I do not know what it opened. But I have never in my life been so tired of a fish.')
    },
    shows: {
      fork: { do: 'set:caught:bastien_silver clue:lie_bastien_silver', say: '@bastien: Give me that.\nHe holds it up to the light, and breathes on it, and rubs it on his sleeve. It gets yellower.\n@bastien: It is plate,\nhe says at last.\n@bastien: It is very bad plate. I bought four dozen, so that there should be something to lay. The real ones are on Water Street, in a window, with a card. If you tell Madame, I shall deny it in two languages.' },
      pawntickets: { do: 'set:caught:bastien_silver', say: '@bastien: You have been in the tea.\nHe holds out his hand for them, and then lets it drop.\n@bastien: Keep them. I know them by heart. It is a sort of menu.' },
      sherry: { say: '@bastien: For Miss Lisle? She does not ring for it until ten past nine. You are early.\nHe regards you with new interest.\n@bastien: I approve of early.' },
      trays: { say: '@bastien: Your thumb,\nhe says, faintly.\n@bastien: Your thumb is on it.' },
      oilcan: { say: '@bastien: For the salad, no.' },
      '*': { say: '@bastien: Is it to be served?' }
    },
    gives: {
      jakey: handKey('bastien', '@bastien: A key, my friend, is always a compliment.\nHe adds it to the bunch at his waist, between the cellar and the good jam.'),
      trays: { do: 'take:trays', say: 'He takes them from you one at a time, breathes on them, and puts them to bed.' }
    },
    unknown: { say: '@bastien: It is not on the menu.' },
    bye: { say: '@bastien: Go. Glide.' }
  };

  // Dr. Stroud apologizes for most things before he says them.
  var KNEES = [
    { if: 'clue:orderly', do: 'clue:stiff', say: 'He reads it holding it a long way off.\n@stroud: “Jaw and both knees.” At a quarter to one?\nHe reads it again.\n@stroud: That isn’t cold. Cold keeps them soft; everybody thinks it’s the other way about. The jaw is two hours, three. The knees are six at the very least. This lady didn’t die after midnight, clerk. She was dead before they rang the gong for dinner.\nHe gives it back to you by the corner.\n@stroud: Loomis ought to have known that. I expect he did know. I expect it was New Year’s Eve.' },
    { say: '@stroud: Before my time, I’m afraid. It looks to be in order. It’s signed.\nHe says it rather quickly. Then he looks at the diploma on his wall, and then he looks as if he wished he hadn’t.' }
  ];
  S.npcs.stroud = {
    name: 'Percival Stroud', title: 'the hotel doctor', art: 'stroud', nouns: 'stroud, dr stroud, doctor, percival, percival stroud, doctor stroud, doc',
    desc: [
      { if: 'al_stroud', say: 'Fifty-six, gray, wet through, and entirely present. He is holding on to the edge of things. His eyes are ordinary eyes, for once, with black in the middle of them.' },
      { if: 'clue:orderly', say: 'Fifty-six, gray, pleasant, rather too much cuff. He holds one hand in the other, as if somebody had left it with him to mind. Since he told you, he looks like a man who has put down a suitcase.' },
      { say: 'Fifty-six, gray, pleasant, rather too much cuff. He holds one hand in the other, as if somebody had left it with him to mind. The room is not bright, but the blacks of his eyes are as small as pinheads.' }
    ],
    loc: places('stroud'),
    greet: [
      { if: 'n_named', say: '@stroud: Nobody hurt. I went round twice. I didn’t know what to do with myself.' },
      { if: 'al_stroud clock<19:30', say: '@stroud: Don’t mind the shaking. It’s only the body. It will do as it’s told presently.' },
      { if: 'al_stroud', say: '@stroud: Still here. I keep being surprised by it.' },
      { if: 'in:pantry', say: '@stroud: Ice,\nhe says, holding up a bowl of it.\n@stroud: For a sprain. Somebody’s.' },
      { if: 'in:surgery', say: '@stroud: Come in, come in. Nothing serious, I hope? I’m so much better at nothing serious.' },
      { say: '@stroud: Ah. The night clerk. Still alive? Good, good. That’s most of it.' }
    ],
    topics: {
      health: {
        label: 'Your health', nouns: 'health, chest, pulse, medicine, sick, ill, my health, tongue',
        rules: [
          { if: 'clue:orderly', say: '@stroud: You’re tired, you’re frightened, and you’ve had no supper. That I do know about. The army was full of it.' },
          { say: '@stroud: Put out your tongue. Thank you. I never know quite what one is looking for, to be honest, but people feel so much better for having done it.' }
        ]
      },
      diploma: {
        label: 'The diploma', if: 'clue:diploma', nouns: 'diploma, 1869, degree, st audric, doctor, real doctor, frame, parchment',
        rules: [
          { if: 'clue:orderly', say: '@stroud: He was a good man, the real one. He had beautiful handwriting. I try to keep up the handwriting.' },
          { do: 'clue:orderly', say: '“It says 1869,” you say. “You’d have been minus four.”\nHe looks at the frame for some time.\n@stroud: Do you know, in nine years you are the first person who has done the sum?\nHe sits down on his own couch.\n@stroud: My father’s brother. Percival, like me. I was an orderly. In the war. I held the lamp, and the basin, and now and then the hand. Eleven hundred of them, the last winter. I can’t tell you very much about keeping people alive, but I know more about dead men than anybody in Corliss.' }
        ]
      },
      war: {
        label: 'The war', if: 'clue:orderly', nouns: 'war, orderly, army, winter, lamp, dead men, soldiers, dead, stiff',
        rules: [{ do: 'clue:stiffclock', say: '@stroud: One gets to know the clock of it. The jaw first, two hours or three. Then the arms. The knees last, six or more, and the cold only makes it slower. They would tell you that a man had gone at dawn, and you’d take hold of his foot, and know that somebody was being kind to his mother.' }]
      },
      song: {
        label: 'Miss Marchetti’s songs', if: 'clock>=21:40 !n_plan', nouns: 'songs, song, singing, concert, chair, ballroom, singer, marchetti, ottilie',
        rules: [
          { if: 'clue:emptychair|caught:stroud_chair', say: '“Your chair was empty,” you say. “From the first song.”\nHe goes on smiling for a little while, like a lamp in a house where nobody is at home.\n@stroud: Yes,\nhe says.\n@stroud: I hear she’s very good.' },
          { lie: 'stroud_chair', tell: 'His left sleeve has been rolled up since dinner, and rolled down again. He has buttoned the cuff, and he has buttoned it wrong.', say: '@stroud: Lovely voice. I never left my chair, from the first note to the last. I was very moved, and I didn’t move.' }
        ]
      },
      twenty: {
        label: 'Twenty past nine', if: 'ch>=2', nouns: 'twenty past nine, 9 20, nine twenty, where were you, alibi, surgery',
        rules: [
          { if: 'n_named', say: '@stroud: Out in the snow, with a clear head. It was like seeing it for the first time.' },
          { if: function (St) { return late(St) && !St.flags.n_plan && (!!St.clues.emptychair || !!St.flags['caught:stroud_chair']); }, do: 'clue:w_stroud', say: '“You weren’t in your chair,” you say.\n@stroud: No,\nsays Dr. Stroud.\n@stroud: The surgery. I went for ice at ten past, and then I went up. Twenty past, and half past, if you want it by the clock. By myself. It isn’t a thing that one does in company.\nHe holds out his hands, side by side, and you both watch them.\n@stroud: They’re better now. You should have seen them at nine.' },
          { if: function (St) { return late(St) && !St.flags.n_plan; }, do: 'clue:saidchair', lie: 'stroud_chair', tell: 'His left sleeve has been rolled up since dinner, and rolled down again. He has buttoned the cuff, and he has buttoned it wrong.', say: '@stroud: Twenty past nine? In my chair, in the ballroom. From the first note to the last. Do ask anybody.' },
          { if: function (St) { return late(St); }, say: '@stroud: Out on the terrace, with my collar up, next to you.' },
          { say: '@stroud: I shall be in my gilt chair. I never miss a song.' }
        ]
      },
      certificate: {
        label: 'The 1910 certificate', if: 'clue:certificate', nouns: 'certificate, loomis, penhallow, death certificate, stiff, knees, jaw, mrs penhallow',
        rules: KNEES
      },
      hands: {
        label: 'Hands like ice', if: 'clue:log1909', nouns: 'hands like ice, cold hands, ice, cold hand, hand, hands',
        rules: [{ say: '@stroud: Hands like ice? An old lady in furs, straight out of a heated room?\nHe has stopped smiling.\n@stroud: They go to the temperature of the place they’re in, you know. It takes a few hours. I used to hold them. One always thinks: this one is only cold.' }]
      },
      hip: {
        label: 'Miss Lisle’s hip', nouns: 'hip, lisle, miss lisle, cane, room 12, amity, old lady',
        rules: [
          { if: 'n_named', say: '@stroud: I sent her up a hot-water bottle every night for nine years,\nhe says.' },
          { if: 'clue:nocane', do: 'clue:hip', say: '@stroud: Two at a time? Well, medically, that’s splendid news.' },
          { do: 'clue:hip', say: '@stroud: Nine years I’ve been offering to look at that hip. She says she couldn’t possibly trouble me. I’ve never met anybody else who didn’t like being asked about their hip.' }
        ]
      },
      habit: {
        label: 'What the ice is for', if: 'clue:w_stroud', nouns: 'ice, needle, morphia, morphine, bottle, medicine, habit, brown bottles',
        rules: [
          { if: 'al_stroud', say: '@stroud: Down the sink, all of it. Ask me again at four in the morning.' },
          { say: '@stroud: It came home with me from the war, like the cough. It was for the men, and then there weren’t any more men, and there was still some of it. I keep the dates on the bottles. I am a very methodical coward.' }
        ]
      },
      madame: {
        label: 'Leonie Auberon', nouns: 'leonie, madame, owner, auberon, madame auberon, heart',
        rules: [{ say: '@stroud: A heart like a ship’s engine. She’ll bury the lot of us. I keep telling her so, and it never seems to cheer her up.' }]
      },
      abelmind: {
        label: 'Abel’s memory', if: 'clue:forgetting', nouns: 'memory, abel, finch, forget, forgetting, mind, abels memory, elevator man',
        rules: [{ do: 'clue:cutout', say: '@stroud: I’ve had a look at him. I gave him the date, the year, the president, and nineteen sevens. Perfect. He can tell you who rode up on the fourth of March, 1906. Then I said, “And Madame?” and he said, “Who?”\nHe folds one hand in the other.\n@stroud: I’ve seen men lose a leg, and I’ve seen men lose the lot. I never saw a man who’d had one person cut out, all round the edge, as if with scissors.' }]
      },
      fallsoon: {
        label: 'What happens at midnight', if: 'ch>=1 !n_named', nouns: 'midnight, fall, falls, somebody falls, die, what happens',
        rules: [
          { if: 'al_stroud', say: '@stroud: I put two fingers on her neck, in the snow. And then the snow was going up past my face.' },
          { say: 'You tell him.\n@stroud: At two minutes to twelve? How very exact. People generally say “soon.”\nHe takes your wrist, to humor you, and counts. He is still holding it when he says, much more quietly:\n@stroud: You’re not making this up.' }
        ]
      },
      plan: {
        label: 'Everybody out on the terrace', if: 'al_stroud ch>=5 !n_named !n_plan clock<21:10', nouns: 'plan, terrace, everybody out, ten past nine, out, fresh air, air',
        rules: [SALT, WEATHER, { do: 'set:n_plan', say: '@stroud: Fresh air. For their lungs. Doctor’s orders.\nHe buttons his coat up to the neck, one button at a time, and gets all of them right.\n@stroud: Do you know, I’ve never given any? I wonder if they work.' }]
      },
      secondkey: keyBack('stroud', '@stroud: Of course. It’s yours.\nHe does not let go of it at once.\n@stroud: Shall I still have poured it away? No. No, I see. Well, I know that I can, now. Or somebody does.')
    },
    shows: {
      certificate: KNEES,
      log1909: { say: '@stroud: “Hands like ice.”\nHe reads the line with his finger under it.\n@stroud: He noticed. Good for him. Nobody ever does.' },
      sherry: { say: '@stroud: Is that for me? No. No, it never is.' },
      hatpin: { say: '@stroud: Boil it first.' },
      paperbaby: { say: '@stroud: Seven months. Eight at the outside. That I can do.' },
      jakey: { say: '@stroud: Is somebody locked in?' },
      '*': { say: '@stroud: It doesn’t look infected.' }
    },
    gives: {
      jakey: handKey('stroud', '@stroud: Is it a prescription?\n“In a way,” you say. “Keep it on you until midnight.”\nHe takes something else out of his breast pocket to make room for it, and looks about for somewhere to put that.')
    },
    unknown: { say: '@stroud: I’m so sorry. That’s not my field. Very little is.' },
    bye: { say: '@stroud: Wrap up warm. That one’s always true.' }
  };

  // Ottilie Marchetti says what she thinks, and then a joke, in case.
  S.npcs.ottilie = {
    name: 'Ottilie Marchetti', title: 'the singer', art: 'ottilie', nouns: 'ottilie, miss marchetti, marchetti, ottilie marchetti, singer, girl in green, pianist',
    desc: [
      { if: 'solved:silhouette', say: 'Thirty-one, dark, quick, in a green dress. She lifts her chin before she says anything difficult. It is Leonie Auberon’s chin exactly, on somebody who laughs.' },
      { say: 'Thirty-one, dark, quick, in a green dress that has been let out once and taken in twice. A green pocketbook, which she never puts down. She lifts her chin before she says anything difficult. You have seen somebody else do that today.' }
    ],
    loc: places('ottilie'),
    talk: { if: function (St) { var r = St.p.A.room; return !(r === 'ballroom' && between(St, '21:00', '21:40') && notOut(St)) && r !== 'corridor'; }, no: [{ if: 'in:corridor', say: 'She is halfway down the main stairs already, with a shoe in each hand.' }, { say: 'She is singing. She gives you a look over the top of the piano that says sit down, or go away, and she would not mind which.' }] },
    greet: [
      { if: 'n_finale', say: '@ottilie: I’ve never been up here. It’s like being inside a cow.' },
      { if: 'n_named n_told|al_leonie|al_ottilie', say: '@ottilie: I’ve got a mother and a murderer in one evening. I don’t know where to put my hands.' },
      { if: 'n_named', say: '@ottilie: I sang that woman a lullaby,\nsays Ottilie.\n@ottilie: She hummed along.' },
      { if: 'al_ottilie', say: '@ottilie: She hasn’t let go of my arm since seven. I think I’m being straightened.' },
      { if: 'in:lobby clock>=23:45', say: '@ottilie: I’m meeting somebody. Under the clock. Do I look as if I’m meeting somebody?' },
      { if: 'in:ballroom clock<19:30 count:loops<1', say: '@ottilie: Hello. Are you the audience?' },
      { if: 'in:ballroom clock<20:05', say: '@ottilie: Hello. If you’re the audience, you’re early. If you’re the pudding, you’re late.' },
      { say: '@ottilie: If it’s about the pedal, I know.' }
    ],
    topics: {
      songs: {
        label: 'Her songs', nouns: 'songs, program, singing, music, sing, piano, concert, pedal',
        rules: [
          { if: 'clock>=21:40 !n_plan', say: '@ottilie: One of them walked out, one of them went to bed, one of them never came at all, and one of them was you. I’ve had worse. In Harbor somebody brought a dog.' },
          { say: '@ottilie: Eleven that everybody knows, and one that nobody does. They told me there would be four hundred people. There are going to be six. I’ve sung to six. You just have to look at each of them twice.' }
        ]
      },
      lullaby: {
        label: 'The last song', if: 'clue:lullaby|clue:cradle', nouns: 'last song, lullaby, hush, la la, tune, little la la, song',
        rules: [
          { if: 'solved:silhouette', say: '@ottilie: She sang it with her hand over my mouth. That’s what the little gap is, in the third line. I always thought it was for breathing.' },
          { do: 'clue:cradle', say: '@ottilie: My mother taught it to me. She had it from a lady. She would never say what lady. It’s got a silly bit where there ought to be words, and I’ve never found it in any book, and I’ve looked in all of them.' }
        ]
      },
      from: {
        label: 'Where she comes from', nouns: 'mother, family, from, home, where from, concetta, opera, chorus, parents',
        rules: [
          { if: 'solved:silhouette', say: '@ottilie: From upstairs,\nsays Ottilie Marchetti.\n@ottilie: Third floor front.' },
          { do: 'clue:concetta', say: '@ottilie: The chorus of the opera. I was brought up in a costume hamper by Concetta Marchetti, who was a nun, a smuggler, and part of a wave. She died in April. She left me her music, and a sort of a direction.' }
        ]
      },
      madame: {
        label: 'Leonie Auberon', nouns: 'leonie, madame, owner, auberon, madame auberon, boss',
        rules: [
          { if: 'al_ottilie|al_leonie|n_met', say: '@ottilie: She asked me if I had enough blankets,\nsays Ottilie.\n@ottilie: When I was a baby, she meant. She’s been wondering for thirty years.' },
          { if: 'solved:silhouette', say: '@ottilie: Does she always look at people like that? As if they were a bill?\nShe has the green pocketbook in both hands.\n@ottilie: I do that. I’ve been told I do that.' },
          { if: 'caught:ottilie_stranger', say: '@ottilie: All right. I asked for this engagement. I’d have paid them. Don’t ask me why, because I’ll tell you, and I haven’t told her yet.' },
          { lie: 'ottilie_stranger', tell: 'Her thumb is going round and round the clasp of the green pocketbook, the way you would stroke a cat that was about to jump down.', say: '@ottilie: Never heard of her before the agency rang. Why? Did she say something? What did she say?' }
        ]
      },
      twenty: {
        label: 'Twenty past nine', if: 'ch>=2', nouns: 'twenty past nine, 9 20, nine twenty, where were you, alibi, stage, audience, chairs, empty chair',
        rules: [
          { if: 'n_named', say: '@ottilie: Where was I? Looking up, like everybody.' },
          { if: function (St) { return late(St) && !St.flags.n_plan; }, do: 'clue:w_ottilie clue:emptychair', say: '@ottilie: Singing. It’s on the program. From nine until the lullaby was nearly over, Madame sat in the front row, and I sang the whole thing at her.\nShe counts on her fingers.\n@ottilie: You can see everything from a stage. Nobody in an audience ever believes it. For the first songs she was all I had. Then the man with the cap came and stood in the doorway, and stayed. The doctor’s chair was empty from the start.' },
          { if: function (St) { return late(St); }, say: '@ottilie: Outside, with my teeth chattering, in a dress with no back.' },
          { say: '@ottilie: Singing, I hope. Come and be a number.' }
        ]
      },
      minnow: {
        label: 'Say “Minnow”', if: 'clue:minnow|clue:note|clue:hollow', nouns: 'minnow, fish, name, nickname, paper baby, basket',
        rules: [
          { if: 'solved:silhouette', say: '@ottilie: Say it again,\nsays Ottilie.\n@ottilie: I’ve only ever read it.' },
          { if: 'has:paperbaby', say: '@ottilie: You’ve got it. You look as if you know where it goes.' },
          { if: 'al_ottilie here:leonie s_minnow', do: 'give:paperbaby', say: 'You have hardly said it when the green pocketbook clicks, and there is the paper baby on your palm.\n@ottilie: You always want it,\nsays Ottilie.\n@ottilie: One of these evenings you’re going to have to tell us what it is that you do with it.' },
          { if: 'al_ottilie here:leonie', do: 'give:paperbaby clue:paperbaby clue:direction set:s_minnow', say: '“Minnow,” you say, and both of them look round.\nIt takes them a moment to settle which of them was meant. Then Ottilie opens the green pocketbook, and gives you what is in it. It is a baby, in profile, cut out of stiff white card, no longer than your hand.\n@ottilie: It was in the basket with me. There was a name on the paper round it, and a tune. That’s all there was.\nLeonie Auberon looks at the paper baby, and then across the room, at her father’s desk.\n@leonie: There were two pieces,\nshe says.' },
          { if: 'here:leonie', say: 'You have the word ready. Then you see that Leonie Auberon is sitting quite close by, with her chin up, and you say that it looks like snow. It is not a thing to say across a table.' },
          { if: 's_minnow', do: 'give:paperbaby', say: '“Minnow,” you say, and hold out your hand, and wait.\nIt takes her rather less time than you would think. The green pocketbook clicks, and there is the paper baby on your palm.\n@ottilie: You’d better be who I think you are,\nsays Ottilie.' },
          { do: 'give:paperbaby clue:paperbaby clue:direction set:s_minnow', say: '“Minnow,” you say.\nShe had been about to make a joke. You see it go out, like a match.\n@ottilie: Who told you that?\nShe has the pocketbook open before you can answer. What is in it is a baby, in profile, cut out of stiff white card, no longer than your hand.\n@ottilie: It was in the basket with me. There was a name on the paper round it, and a tune. That’s all there was. And then in April my mother, the one who brought me up, said, “Go and find the lady with the clock.” I’ve looked at a great many clocks.\nShe wipes her nose on the back of her glove, and holds the paper baby out to you by its edge.\n@ottilie: You look as if you know where it goes.' }
        ]
      },
      note: {
        label: 'The note under the door', if: 'clue:note !al_leonie !al_ottilie !n_named !n_met', nouns: 'note, folded paper, under the door, letter, paper',
        rules: [
          { if: 'clock<22:30', say: '@ottilie: What note?\nShe has gone pink to the ears.\n@ottilie: I haven’t written it yet. I haven’t decided about the second comma. How can you possibly know about it?' },
          { say: '@ottilie: Did she read it? Did she laugh? Don’t tell me.' }
        ]
      },
      which: {
        label: 'Which clock', if: 'clue:note !al_leonie !al_ottilie !n_named !n_met', nouns: 'which clock, clock, under the clock, five to midnight, meet, lobby clock, two clocks',
        rules: [
          { if: 'here:leonie', say: '@ottilie: Shh,\nsays Ottilie, without moving her mouth. It is one of the things they teach singers. Leonie Auberon is sitting quite close by.' },
          { if: 'clue:twoclocks', say: '@ottilie: Under the clock in the lobby. Five to midnight. I shall be there at ten to, being sick into a plant. You tell her. I’ve tried four times today, and I get as far as “Madame.”' },
          { do: 'clue:twoclocks', say: '“Under the clock,” you say. “Which clock?”\n@ottilie: The clock. In the lobby, by the elevator. Where does anybody meet?\n“She has lived all her life under a bigger one.”\nOttilie looks at you, and then at the ceiling, and her mouth comes open.\n@ottilie: Oh, no,\nshe says.\n@ottilie: You’ll have to tell her. I can’t. I’ve tried four times today, and I get as far as “Madame.”' }
        ]
      },
      abel: {
        label: 'The elevator man', nouns: 'abel, finch, elevator man, doorway, man in the doorway, cap, mr finch',
        rules: [
          { if: 'clue:basket', say: 'You tell her who carried the basket down.\n@ottilie: He said I had a smut on my nose,\nsays Ottilie Marchetti slowly.\n@ottilie: He said it as if he’d been wanting to tell somebody for years.' },
          { if: 'clock>=21:40 !n_plan', say: '@ottilie: He stood in the door with his cap in his hands, all through. He knew the last one. He didn’t know that he knew it, but his mouth was moving.' },
          { say: '@ottilie: He told me what floor it was, and then he told me that I had a smut on my nose. Nobody’s told me that since I was six. I nearly told him everything.' }
        ]
      },
      lisle: {
        label: 'Miss Lisle', nouns: 'lisle, miss lisle, amity, old lady, lilac',
        rules: [
          { if: 'n_named', say: '@ottilie: She patted my hand at dinner,\nsays Ottilie, and wipes it on her dress.' },
          { say: '@ottilie: The lilac one? She asked me what my mother died of. Then she asked me what she left.' }
        ]
      },
      fallsoon: {
        label: 'What happens at midnight', if: 'ch>=1 !n_named', nouns: 'midnight, fall, falls, somebody falls, die, what happens',
        rules: [
          { if: 'al_ottilie', say: '@ottilie: She’s not going up there. I’ve got hold of her sleeve. But that old man has got the lantern out, and he’s humming.' },
          { say: '@ottilie: From up there? Who does?\nYou tell her who.\nShe does not make a joke. You had been waiting for it.\n@ottilie: But I’ve only just got here,\nsays Ottilie Marchetti.' }
        ]
      },
      plan: {
        label: 'Everybody out on the terrace', if: 'al_ottilie ch>=5 !n_named !n_plan clock<21:00', nouns: 'plan, terrace, everybody out, ten past nine, out, outside',
        rules: [SALT, WEATHER, { do: 'set:n_plan', say: '@ottilie: Outside? At ten past nine? In this dress?\nShe thinks.\n@ottilie: I’ll sing the last one out there. I’ll say it’s for the acoustics. If that doesn’t fetch them, I’ll say that the piano’s on fire.' }]
      },
      secondkey: keyBack('ottilie', '@ottilie: Here. It’s warm,\nshe says.\n@ottilie: Do I forget that she …\nShe stops, and lifts her chin.\n@ottilie: No, go on. It’ll be nice to find out twice.')
    },
    shows: {
      hollow: [
        { if: 'has:paperbaby', say: 'She puts both her hands over her mouth.\n@ottilie: That’s the hole I came out of,\nshe says.\n@ottilie: Go on. Go on, put it in.' },
        { if: 'solved:silhouette', say: '@ottilie: Look at the curl,\nshe says.' },
        { do: 'give:paperbaby clue:paperbaby clue:direction set:s_minnow', say: 'She puts out one finger, and runs it round the inside of the hole: forehead, nose, chin, curl. She does not say anything at all. She opens the green pocketbook, and takes something flat out of it, and gives it to you.\nIt is a baby, in profile, cut out of stiff white card.\n@ottilie: It was in the basket with me,\nsays Ottilie.\n@ottilie: I’ve been looking for the rest of the paper.' }
      ],
      silhouette: { say: '@ottilie: Look at that. You can’t even find the edge.' },
      paperbaby: { say: '@ottilie: Careful of the curl.' },
      minnownote: { say: '@ottilie: You took it out from under her door?\nShe sits down on the piano stool, quite hard. The piano says something low.\n@ottilie: Well, thank God,\nsays Ottilie.\n@ottilie: No. No, I don’t mean that. Put it back.' },
      dancecard: { say: '@ottilie: All twelve? Somebody had it badly.' },
      program: { say: '@ottilie: They’ve spelled me right. That’s a good hotel.' },
      jakey: { say: '@ottilie: Is it the key to my heart? No? It’s usually the key to the ladies’.' },
      '*': { say: '@ottilie: I can’t sing it, whatever it is.' }
    },
    gives: {
      oilcan: { do: 'set:n_oiled', say: '@ottilie: Is that for the pedal? Marry me.\nShe is under the piano with it before you can think of an answer.' },
      paperbaby: { say: '@ottilie: Keep it, till it’s back where it goes.' },
      silhouette: { say: '@ottilie: No. That’s hers,\nsays Ottilie.\n@ottilie: She had the empty half.' },
      jakey: handKey('ottilie', '@ottilie: What does it open?\n“Seven o’clock,” you say, “more or less.”\nShe hangs it round her neck, inside the green dress, and says that it’s freezing.')
    },
    unknown: { say: '@ottilie: Ask me something in a major key.' },
    bye: { say: '@ottilie: Clap, if you’re passing.' }
  };

  // Whoever remembers comes to the desk at seven, before Abel has quite finished.
  // the second evening running that somebody remembers, and the ones after that
  var ONCE_MORE = {
    leonie: [
      'Leonie Auberon is standing at your desk already, with the clock key on her chain, and one finger on the bell in case you should be late.\n@leonie: Again,\nshe says. It is what she says to a waiter who has brought the wrong soup.\n@leonie: Not the gallery. I dealt with the gallery. And so she found him something else. It is no good my shutting doors in front of him, clerk. There are two hundred doors in this house, and she has had thirty years to try the handles.\nShe sets your lapels straight, though they are straight.\n@leonie: Tell me what you want done, and who is to be made to look.',
      '@leonie: Again,\nsays Leonie Auberon, from the office door. She has given up being surprised at it. She has her sleeves turned back.\n@leonie: Well? You have the look of somebody with a plan. I should hope that you have.'
    ],
    ottilie: [
      'Ottilie Marchetti comes out of the ballroom with both her shoes on, this time, and goes straight across to the office, and opens the door without knocking. You hear Leonie Auberon say “I beg your pardon?” and then you hear Ottilie, quite gently, beginning at the beginning.\nAfter a while she puts her head round the door at you.\n@ottilie: I’m getting better at it,\nshe says.\n@ottilie: I left out the tenor. She cried in a different place. What do we do about the old man?',
      'You hear the ballroom door, and the office door, and “I beg your pardon?”, and after that a chair being pulled up to another chair. It takes them less time every evening.\n@ottilie: She says I’m to do as you tell me,\nsays Ottilie, looking out.\n@ottilie: She says it’s only for tonight.'
    ],
    thorne: [
      'Mr. Thorne is leaning on your desk before you have wiped your feet.\n@thorne: She had another key,\nhe says.\n@thorne: I’ve bought forty-one hotels. I never once thought to ask how many keys there were.\nHe has torn up Rider B already. It is in the wastebasket, in eight pieces.\n@thorne: All right. What do I do this time?',
      '@thorne: Morning,\nsays Mr. Thorne. It is seven in the evening. He thinks about that, and lets it stand.\n@thorne: I’m here all night, it appears. Use me.'
    ],
    bastien: [
      'Bastien Corvo comes out of the ballroom wiping his hands. He has left the fish where it is.\n@bastien: I went on my knees,\nhe says.\n@bastien: She said, “Get up, Bastien.” And I got up. What sort of man gets up?\nHe breathes in through his nose, for some time.\n@bastien: Give me something to carry.',
      'Bastien Corvo is standing beside your desk with his heels together and a cloth over his arm. You are reminded that there is nobody else in the building who is so entirely ready.\n@bastien: My friend,\nhe says.\n@bastien: What is it to be tonight?'
    ],
    stroud: [
      'Dr. Stroud is sitting on the bottom stair with his bag on his knees.\n@stroud: I’ve poured it away again,\nhe says.\n@stroud: That’s twice in one evening. I had hoped that it might get easier.\nHe gets up, by way of the banister.\n@stroud: I had her wrist, you know. I had hold of it. She just looked at me until I let go. We shall have to think of something cleverer than me.',
      'Dr. Stroud is on the bottom stair, gray, and quite steady.\n@stroud: Down the sink,\nhe says, before you can ask.\n@stroud: Tell me what you need.'
    ]
  };
  var AT_THE_DESK = {
    leonie: 'The office door opens so hard that the photographs rattle. Leonie Auberon crosses the lobby, takes hold of your borrowed lapels with both hands, and sets them straight. Her hands are shaking.\n@leonie: I was falling. I had got as far as the second floor. And then I was at my desk, with my pen in my hand, and the ink was wet. Nobody thought to mention it?\n“I did mention it,” you say. “You asked me if I’d eaten.”\n@leonie: Then I was a fool. Nobody is to go near that gallery tonight. Not I, not Abel, not the cat. That is an order.\nShe looks round the lobby as if it might have moved.\n@leonie: Now. What do I do? I am not used to asking.',
    ottilie: 'The ballroom door bangs. Ottilie Marchetti comes across the lobby in her green dress, with one shoe on.\n@ottilie: She didn’t come. I stood there, and she didn’t come, and then there was a noise outside, and then it was seven o’clock, and I was looking for my other shoe. What was the noise?\nYou tell her. There is no good way of telling her.\n@ottilie: She was looking for me,\nsays Ottilie.\nShe goes and knocks at the office door, with her whole arm, the way you get into cold water. You hear Leonie Auberon say “Yes?” and after that, for a long time, you do not hear anything at all.',
    thorne: 'Mr. Thorne is at your desk before Abel has finished his sentence. He has lost his cigar.\n@thorne: You. What did you give me?\n“What did you see?” you say.\n@thorne: Her. The snow. It went the wrong way.\nHe looks at the tall clock, which is telling the truth.\n@thorne: I was going to put that on ten minutes tonight. I had a thing ready to say about a draft.\nHe takes a folded paper out of his breast pocket. It says RIDER B. He tears it in half, and then he does not know what to do with the halves. You hold out the wastebasket.\n@thorne: Tell me what to do. I’m good at being told. Nobody ever tries it.',
    bastien: 'Bastien Corvo comes out of the ballroom with a whole turbot on a dish, and puts it down on your blotter.\n@bastien: It is raw,\nhe says.\n@bastien: I cooked this fish. It was the best thing that I have ever done. They ate it. The doctor wept. Then I looked up at the gallery. And now I come into my kitchen, and it is looking at me.\nHe has to hold on to the edge of the desk.\n@bastien: Madame,\nsays Bastien Corvo.\n@bastien: Tell me that I may cook it again, and that she does not.',
    stroud: 'Dr. Stroud comes down the main stairs holding on to the wall. He is gray, and wet through, and his eyes are quite clear.\n@stroud: I’ve poured it down the sink,\nhe says.\n@stroud: I was with her, in the snow. I put two fingers on her neck, and I thought: if you were a doctor. Then it was seven o’clock, and I was in the surgery with the cabinet open, and she was downstairs, shouting at somebody about a lampshade.\nHe holds out his hands. They shake so much that he puts them away again.\n@stroud: Nobody ever gave me anything back before. What would you like done?',
    lisle: 'It is all just as it always is at seven, with one thing changed. Abel is not at your desk. Miss Lisle is.\nShe is standing up. She has not got her cane. She is a good two inches taller than you remember.\n@lisle: You’ll be the new night clerk,\nshe says. The voice is as soft as ever.\n@lisle: You’re in luck. It’s only the one night.\nShe lets you see that she has seen your face.\n@lisle: I was on the terrace with a glass in my hand. And then I was in my chair, with a little brass key on a ribbon round my neck that I had not had at seven o’clock the first time. I am not a stupid woman. How many times have you done this?\nYou do not say anything.\n@lisle: You gave it to me to see what I would do,\nsays Miss Lisle.\n@lisle: Nobody has been curious about me for years.\nShe picks up your pencil, puts it down again exactly parallel to the blotter, and walks away over the tiles on her small flat feet, without a sound.'
  };

  // The page offers fourteen questions at a time. What the evening turns on comes first among them.
  Object.keys(S.npcs).forEach(function (n) {
    var t = S.npcs[n].topics, o = {};
    ['plan', 'which', 'note'].concat(Object.keys(t)).forEach(function (k) { if (t[k]) o[k] = t[k]; });
    S.npcs[n].topics = o;
  });

  // ================================================================ WHAT YOU KNOW
  // Clues stay with the clerk, whatever the clock does.
  function person(id, text) { return { title: S.npcs[id].name, kind: 'person', npc: id, text: text }; }
  S.clues = {
    'person:abel': person('abel', 'Runs the elevator, and has since the night the hotel opened. Minds the great clock. Writes down everybody who rides.'),
    'person:leonie': person('leonie', 'Owns the Hotel Meridian, until midnight. Straightens things: blotters, lapels, caps.'),
    'person:lisle': person('lisle', 'Has Room 12, for her life. Lilac, lavender, a cane, a bag of knitting. Everybody fetches her cushions.'),
    'person:thorne': person('thorne', 'Is buying the hotel, to pull it down. Talks as if he were paying for it by the word.'),
    'person:bastien': person('bastien', 'The maître d’, for eighteen years. The silver is in his charge.'),
    'person:stroud': person('stroud', 'The hotel doctor since 1920. Apologizes a good deal. Small pupils, and a hand he holds on to.'),
    'person:ottilie': person('ottilie', 'Engaged to sing on the last night. Never puts down her green pocketbook.'),

    // the evening, and how it comes back
    key: { title: 'Abel’s clock key', kind: 'thing', icon: 'mer_clockkey', npc: 'abel', text: 'Brass, with A.F. scratched on it. He put it down in front of you at seven, and asked you to keep it on you.' },
    seven: { title: 'Seven o’clock', kind: 'time', text: 'At the twelfth stroke of midnight it is seven o’clock again, by every clock in the house. Nobody else has noticed.' },
    forgetting: { title: 'What Abel forgets', kind: 'word', npc: 'abel', text: 'Every evening Abel says the same words to you, and every evening he knows a little less about Leonie Auberon. Everybody else he remembers as well as ever.' },
    cutout: { title: 'One person cut out', kind: 'word', npc: 'abel', text: 'Dr. Stroud: Abel can say who rode up on March 4, 1906. He cannot say who Leonie is. “As if with scissors.”' },
    ownhand: { title: 'A note in my handwriting', kind: 'thing', icon: 'mer_ownnote', text: 'Whoever carries a clock key when it strikes, remembers. Whatever is shut up in the clock case, stays. And: look at the rail. Look at it twice.' },
    chalk: { title: 'Chalk in the clock case', kind: 'thing', icon: 'clock', npc: 'abel', text: 'IF SHE FALLS WIND IT BACK. TWELVE TURNS. DON’T STOP TO THINK. A.F.' },
    tally: { title: 'The tally', kind: 'time', text: 'More than two hundred chalk strokes, in neat fives, inside the door of the clock case. There is one more of them every evening.' },
    plate: { title: 'The brass plate', kind: 'thing', icon: 'windkey', text: 'Behind the pendulum there is a second spring, with a crank. AMBRY, 1889. ONE EVENING, TO BE RETURNED. A CHARGE IS MADE.' },
    abelwinds: { title: 'Twelve turns', kind: 'time', npc: 'abel', text: 'When the clock strikes midnight Abel opens the case, reads his own chalk, and turns the crank twelve times. Then he asks who it was that fell.' },
    price: { title: 'The charge', kind: 'word', text: 'Each winding takes a memory from whoever turns the crank: something of the person they are turning it for, or the nearest thing they have.' },
    refused: { title: 'He won’t take it', kind: 'word', npc: 'abel', text: 'You offered Abel the second clock key. “I feel as if I’d had one, and it was heavy.”' },
    dancecard: { title: 'The dance card', kind: 'thing', icon: 'mer_dancecard', npc: 'abel', text: 'New Year’s Ball, 1909. Abel signed for all twelve dances. On the back: “You were missed. L.A.”' },

    // the rail
    custom: { title: 'The man with the lantern', kind: 'word', npc: 'abel', text: 'Every New Year’s midnight Abel takes a lantern out on the clock gallery, leans on the rail, always in the same place, and waves the year in. He has never missed.' },
    photos: { title: 'Forty photographs', kind: 'thing', icon: 'magnifier', npc: 'abel', text: 'One for each New Year’s midnight. Abel is in the same place in every one; you could lay a ruler through his heart. The one for 1910 is of something else.' },
    notfinch: { title: '“That isn’t Mr. Finch”', kind: 'word', npc: 'lisle', text: 'What Miss Lisle said on the terrace, a moment before the rail gave way.' },
    poorfinch: { title: '“Poor Mr. Finch”', kind: 'word', npc: 'lisle', text: 'You told Miss Lisle that somebody was going to fall. You had not said who.' },
    rail_sound: { title: 'The rail, early', kind: 'time', text: 'Until twenty past nine the gallery rail is as sound as a ship.' },
    rail_loose: { title: 'The rail, late', kind: 'time', text: 'By half past nine the two bolts at its foot have been undone. One good lean, and it goes.' },
    nowrench: { title: 'A gap on the tool board', kind: 'thing', icon: 'hammer', text: 'Abel’s big wrench is missing from its painted outline. It would go round a bolt as thick as your thumb.' },
    prints: { title: 'Small footprints', kind: 'thing', text: 'In the snow on the gallery: slippers, flat, no heel. Somebody knelt in the middle of the rail. There is no mark of a stick.' },
    redwool: { title: 'Red wool', kind: 'thing', icon: 'mer_redwool', text: 'Caught on the bolt: two inches of old red wool, crimped, as if it had been something else for twenty years.' },
    swap: { title: 'The last one', kind: 'time', npc: 'leonie', text: 'At five past ten Leonie asked Abel for his place on the gallery. “The last one should be mine.” Until then, nobody knew.' },
    needles: { title: 'The needles stopped', kind: 'word', npc: 'lisle', text: 'You told Miss Lisle that Leonie was going up tonight instead of Abel. She stopped knitting. Then she said, “How nice for her.”' },
    shaft: { title: 'Something else', kind: 'time', npc: 'abel', text: 'Nobody went out on the gallery. So somebody sent the elevator up to the third floor, and Abel opened the gate on an empty shaft, without looking, as he always does.' },
    tookabel: { title: 'Abel falls', kind: 'time', npc: 'abel', text: 'Leonie did not go up. So Abel did, as he has for forty years, and leaned in the place where he always leans.' },
    tickets: { title: 'Two tickets to the coast', kind: 'thing', icon: 'mer_traintickets', npc: 'leonie', text: 'The 10:15 on Thursday, January 2, for Leonie Auberon and Abel Finch. “Ask him properly.” She was not thinking of dying.' },

    // twenty past nine
    lullaby: { title: 'The last song', kind: 'word', npc: 'ottilie', text: 'It is not on the program: “Hush, little la-la, the tide’s at the door.” In the middle of the third line Leonie got up and walked out, crying.' },
    darkdial: { title: 'The dial went dark', kind: 'time', text: 'At twenty past nine the lights behind the great dial went out. At half past they were still out.' },
    darkfigure: { title: 'Somebody on the gallery', kind: 'time', text: 'While the dial was dark, somebody small was out there at the foot of the rail. They hummed. They smelled of lavender.' },
    w_ottilie: { title: 'Ottilie’s word', kind: 'word', npc: 'ottilie', text: 'She was on the stage from nine until twenty to ten, and Madame was in the front row until the lullaby was nearly over.' },
    w_abel: { title: 'Abel’s word', kind: 'word', npc: 'abel', text: 'He took Miss Lisle up at ten past nine, came straight down, and stood in the ballroom doorway till they clapped.' },
    w_thorne: { title: 'Mr. Thorne’s word', kind: 'word', npc: 'thorne', text: 'On the lobby telephone from five past nine until twenty-five past. Then in the bar, alone.' },
    w_bastien: { title: 'Bastien’s word', kind: 'word', npc: 'bastien', text: 'In the pantry. The doctor came for ice at ten past nine. After that the door was locked until the applause.' },
    w_stroud: { title: 'Dr. Stroud’s word', kind: 'word', npc: 'stroud', text: 'Not in his chair after all. In the surgery at twenty past and at half past, by himself, with the door locked.' },
    w_lisle: { title: 'Miss Lisle’s word', kind: 'word', npc: 'lisle', text: '“In bed, dear, with my book, from ten past nine.”' },
    emptychair: { title: 'An empty chair', kind: 'word', npc: 'stroud', text: 'Ottilie sees everything from the stage. The doctor’s chair was empty from the first song.' },
    saidchair: { title: 'The doctor’s chair', kind: 'word', npc: 'stroud', text: 'Dr. Stroud says that he sat in the ballroom from the first note to the last.' },
    lift910: { title: 'Ten past nine', kind: 'time', npc: 'lisle', text: 'Abel’s log: “9:10. Miss Lisle, 1 to 3. Early night.”' },
    neverdown: { title: 'She never came down', kind: 'time', npc: 'lisle', text: 'Abel’s log takes Miss Lisle up to bed at ten past nine. Nothing in it ever brings her down again. By ten she is in the lounge.' },
    nocane: { title: 'Two at a time', kind: 'time', npc: 'lisle', text: 'At a quarter past nine Miss Lisle came out of Room 12 without her cane, and went up the tower stairs two at a time, humming.' },
    hip: { title: 'Her hip', kind: 'word', npc: 'lisle', text: 'In nine years Miss Lisle has never let the doctor look at it.' },
    cane: { title: 'The cane in its stand', kind: 'thing', npc: 'lisle', text: 'At twenty past nine it stands by the door of Room 12. The rubber tip has hardly a scratch on it.' },
    wrench: { title: 'What clinks', kind: 'thing', icon: 'mer_wrench', npc: 'lisle', text: 'At the bottom of Miss Lisle’s knitting bag: two feet of black steel, with A.F. filed into the handle.' },

    // Mr. Thorne, and the clock
    quarrel: { title: '“By the stroke of midnight”', kind: 'word', npc: 'thorne', text: 'Leonie will give Mr. Thorne his answer when her own clock strikes. “And if I am dead by then, you may ask the snow.” He did not like that.' },
    stroke: { title: 'The contract', kind: 'thing', icon: 'note', npc: 'thorne', text: 'To be signed “at the stroke of midnight, by the Meridian’s own clock, and not before.” See Rider B. There is no Rider B with it.' },
    number: { title: 'Harbor 4117', kind: 'word', npc: 'thorne', text: 'Mr. Thorne’s lawyer, a Mr. Tillinghast. He asks for the number at five past nine. They talked about Rider B.' },
    clause: { title: 'Rider B', kind: 'word', npc: 'thorne', text: '“Should the Vendor die before the stroke of midnight, this instrument is void, and the deposit is forfeit.” If Leonie dies, Mr. Thorne loses everything.' },
    callslip: { title: 'Four dollars and twenty cents', kind: 'time', npc: 'thorne', text: 'The exchange: his call ran from five to nine until a quarter past, by railroad time. By the hotel’s fast clocks, that is five past until twenty-five past.' },
    tenmin: { title: 'Ten minutes', kind: 'time', text: 'At ten past eight every clock in the hotel jumped forward ten minutes. Your own watch did not.' },
    thorneclock: { title: 'Who moved the clock', kind: 'time', npc: 'thorne', text: 'Mr. Thorne pushed the hand of the master clock on by ten minutes, with one finger, and said that there was a draft.' },
    wire: { title: 'The bank’s wire', kind: 'word', npc: 'thorne', text: 'It closes at midnight, and Leonie will only sign when her own clock strikes. So he arranged for it to strike at ten to.' },
    onetothree: { title: 'Mr. Thorne on the third floor', kind: 'time', npc: 'thorne', text: 'Abel’s log: “8:05. Mr. Thorne, 1 to 3.” There is nothing up there for him but the stair to the clock.' },
    garage: { title: 'The Meridian Garage', kind: 'thing', icon: 'sheet', npc: 'thorne', text: 'Two hundred automobiles on six floors, and no clock. He has borrowed three times what he has.' },
    watchgone: { title: 'An empty pocket', kind: 'thing', npc: 'thorne', text: 'Mr. Thorne has pawned his watch. There is nothing on the end of the chain.' },
    lifetenant: { title: 'A room for life', kind: 'word', npc: 'lisle', text: 'Miss Lisle has Room 12 for as long as there is a Hotel Meridian. When it is sold she goes to a boarding house, with a view of some nets.' },

    // Bastien and the doctor
    fork: { title: 'The yellow fork', kind: 'thing', icon: 'mer_fork', npc: 'bastien', text: 'Silver at the handle and brass at the tips. The Hotel Meridian did not open with forks like that.' },
    felt: { title: 'Shapes in the felt', kind: 'thing', icon: 'knife', npc: 'bastien', text: 'The pantry drawers have a place pressed out for every piece of silver, and hardly any silver to lie in them.' },
    pawn: { title: 'Eleven pawn tickets', kind: 'thing', icon: 'mer_pawntickets', npc: 'bastien', text: 'Hidden in the tea caddy: fish knives, a tureen, forty-one forks, a swan. And three trays: NOT THESE.' },
    wages: { title: 'The wages book', kind: 'thing', icon: 'ledger', npc: 'bastien', text: 'The bank stopped in October. Since then Bastien has paid eleven staff in full, out of the silver. “Madame is not to know.”' },
    diploma: { title: 'A diploma of 1869', kind: 'thing', icon: 'mer_certificate', npc: 'stroud', text: 'It makes Percival Stroud a Doctor of Medicine four years before he was born.' },
    orderly: { title: 'The orderly', kind: 'word', npc: 'stroud', text: 'The diploma is his uncle’s. He was a medical orderly in the war. “I know more about dead men than anybody in Corliss.”' },
    stiffclock: { title: 'The clock of it', kind: 'word', npc: 'stroud', text: 'The dead stiffen at the jaw in two or three hours, and at the knees in six or more. Cold only makes it slower.' },

    // Minnow
    note: { title: 'The note under the door', kind: 'word', icon: 'mer_note', npc: 'ottilie', text: '“Meet me under the clock at five to midnight. I will be wearing green. You needn’t say anything. Minnow.”' },
    minnow: { title: 'Minnow', kind: 'word', npc: 'leonie', text: 'Leonie had a little girl for seven months, in 1899, and called her Minnow. “There is nobody living who knows that word.”' },
    hollow: { title: 'A hole in the shape of a baby', kind: 'thing', icon: 'mer_hollow', npc: 'leonie', text: 'Locked in Julius Auberon’s desk. “Minnow, seven months. Corliss Fair, June 24, 1899. He gave me both pieces.”' },
    paperbaby: { title: 'A paper baby', kind: 'thing', icon: 'mer_paperbaby', npc: 'ottilie', text: 'It lay in the basket with Ottilie, with a name on the paper round it, and a tune.' },
    concetta: { title: 'Concetta Marchetti', kind: 'word', npc: 'ottilie', text: 'Of the opera chorus. She brought Ottilie up in a costume hamper, and died in April, and left her “a sort of a direction.”' },
    direction: { title: '“The lady with the clock”', kind: 'word', npc: 'ottilie', text: 'What Concetta Marchetti said before she died. It is why Ottilie asked for this engagement.' },
    cradle: { title: 'Where the song came from', kind: 'word', npc: 'ottilie', text: 'It has no title, and it is in no book. Concetta Marchetti had it from “the lady who gave me the basket.”' },
    tornpage: { title: 'A torn page', kind: 'thing', icon: 'page', npc: 'ottilie', text: 'The last leaf of Ottilie’s music book has been torn out since the concert, in a hurry.' },
    fatherburnt: { title: '“He told me that he burned it”', kind: 'word', npc: 'leonie', text: 'Julius Auberon took something from his daughter, and said that it was burned. He was buried with the key of his desk on his watch chain.' },
    basket: { title: 'A laundry basket', kind: 'time', npc: 'abel', text: 'Abel’s log, June 25, 1899: Mr. Julius went down with a laundry basket, covered, and came up without it. “Did not ask. Should have asked.”' },
    twoclocks: { title: 'Two clocks', kind: 'word', text: 'Ottilie means the clock in the lobby, where everybody meets. Leonie has lived all her life under a bigger one. She leans out to see who is standing below.' },
    met: { title: 'Thirty years', kind: 'time', npc: 'ottilie', text: 'Leonie Auberon and Ottilie Marchetti have found each other. It took thirty years, and then it took about a minute.' },

    // 1909
    letter: { title: 'The archive’s letter', kind: 'thing', icon: 'mer_letter', text: 'On Thursday the city archive sends for the forty logbooks, 1909 on top. “There is a question of what time she died.” Abel has promised to sit down with them, and remember.' },
    mail: { title: 'Stuck down twice', kind: 'thing', icon: 'envelope', npc: 'lisle', text: 'Somebody steamed the archive’s letter open, and glued it down again. Miss Lisle sorts the morning mail.' },
    steam: { title: 'A kettle and a glue pot', kind: 'thing', npc: 'lisle', text: 'In Room 12: a kettle with a spout like a pencil, a pot of yellow glue, a saucer of lavender. And no cup.' },
    thursday: { title: '“All those souls”', kind: 'word', npc: 'lisle', text: 'Miss Lisle knows that a young lady with a pencil is coming on Thursday, to hear what Abel remembers.' },
    gap: { title: 'A gap on the shelf', kind: 'thing', icon: 'mer_logbook', text: 'After half past nine the logbook for 1909 is missing from the cabinet in the clock works. The cabinet is locked.' },
    burnt: { title: 'Red leather', kind: 'thing', icon: 'mer_scrap', npc: 'lisle', text: 'Miss Lisle burns “old letters” in the lounge at ten. They had red leather corners, and 9 0 9 on them in gilt.' },
    ringoff: { title: 'Abel’s ring of keys', kind: 'time', npc: 'abel', text: 'At eleven he hangs it on the hook in the elevator, and sleeps for twenty-five minutes. The small steel key has a tag that says BOOKS.' },
    log1909: { title: 'New Year’s Eve, 1909', kind: 'thing', icon: 'mer_logbook', npc: 'abel', text: '“8:50. Mrs. Penhallow and Miss L., 3 to 1. Took the old lady’s hand to help her over the sill. Hands like ice.” 12:30, going up: “No answer.”' },
    muffler: { title: 'A red muffler', kind: 'thing', icon: 'mer_redwool', npc: 'abel', text: 'Abel lent it to Mrs. Penhallow on the last night of 1909. He never got it back.' },
    mittens: { title: 'Red mittens', kind: 'thing', icon: 'mer_mittens', npc: 'lisle', text: 'Miss Lisle knitted them for Abel, for midnight, out of old crimped wool. “The iron does get so cold.”' },
    unraveled: { title: 'His mother’s red', kind: 'thing', icon: 'mer_mittens', npc: 'lisle', text: 'Miss Lisle’s mittens are made of the muffler that Abel lent Mrs. Penhallow. So was the thread on the bolt.' },
    reel: { title: 'The ball, 1909', kind: 'thing', npc: 'lisle', text: 'In the mutoscope the old lady’s hand slides off the arm of her chair. Miss Lisle puts it back again, without looking.' },
    breath: { title: 'Everybody’s breath but one', kind: 'thing', icon: 'magnifier', npc: 'lisle', text: 'Midnight, January 1, 1910, on the terrace. Sixty people are breathing. The old lady in the chair is not, and a gloved hand has her by the collar.' },
    certificate: { title: 'The certificate', kind: 'thing', icon: 'mer_certificate', text: 'Dr. Loomis: Augusta Penhallow died on January 1, 1910, at about a quarter to one. “Jaw and both knees already quite stiff. I put it down to the cold.”' },
    stiff: { title: 'Six hours at the least', kind: 'word', npc: 'stroud', text: 'Dr. Stroud: it was not the cold. Mrs. Penhallow had been dead since before dinner.' },
    settlement: { title: '“If she be in my service”', kind: 'thing', icon: 'mer_document', npc: 'lisle', text: 'Room 12 for life, and $300 a quarter, to Amity Lisle, if she was in Mrs. Penhallow’s service on January 1, 1910. “Should I die before that day, nothing.”' },

    // lies, caught
    lie_lisle_stairs: { title: 'Miss Lisle’s tell', kind: 'lie', npc: 'lisle', text: 'Said that she had not climbed a stair since 1921, with one slipper keeping time to a quick tune.' },
    lie_lisle_bed: { title: 'A wet hem', kind: 'lie', npc: 'lisle', text: 'Said that she had been in bed since ten past nine. Her hem was wet all the way round, as hems get in snow.' },
    lie_thorne_third: { title: 'Mr. Thorne’s tell', kind: 'lie', npc: 'thorne', text: 'Said that he had never been above the second floor. There was clock oil on his cuff.' },
    lie_bastien_silver: { title: 'Bastien’s tell', kind: 'lie', npc: 'bastien', text: 'Said that every piece of silver was in its place, and looked toward a tea caddy.' },
    lie_stroud_chair: { title: 'Dr. Stroud’s tell', kind: 'lie', npc: 'stroud', text: 'Said that he never left his chair. He had buttoned his left cuff, and buttoned it wrong.' },
    lie_ottilie_stranger: { title: 'Ottilie’s tell', kind: 'lie', npc: 'ottilie', text: 'Said that she had never heard of Leonie Auberon, and stroked the clasp of her pocketbook like a cat.' },
    lie_leonie_family: { title: 'Leonie’s tell', kind: 'lie', npc: 'leonie', text: 'Said that she had no family, with her hand closed over an empty locket.' }
  };

  // ================================================================ PICTURES FOR THE PUZZLES
  function rnd(seed) { var s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function f1(n) { return Math.round(n * 10) / 10; }

  // a baby in profile, cut out by a man at a fair: round forehead, button nose, one curl
  var BABY = 'M136 226C140 208 136 197 124 186C98 163 90 122 104 88C117 57 148 40 182 44C184 31 197 23 207 29C216 35 211 47 201 45C197 44 196 40 198 37C193 39 192 44 193 47C218 55 234 76 236 101C237 109 234 113 237 118C243 125 251 131 249 137C247 142 239 140 236 143C240 147 243 151 240 155C237 157 236 158 237 161C241 163 240 169 236 171C233 175 237 181 233 187C226 198 211 197 203 194C198 201 200 214 206 226Z';
  var CARD_BASE = '<rect width="340" height="260" fill="#6f5236"/><path d="M0 40h340M0 104h340M0 170h340M0 232h340" stroke="#5e442c" stroke-width="2"/><rect x="62" y="14" width="222" height="234" rx="3" fill="#f3ecdb"/><path d="M62 245h222v3H62z" fill="#cfc3a8"/><path d="' + BABY + '" fill="#4d3822"/><path d="' + BABY + '" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.4"/><text x="74" y="240" font-family="Georgia,serif" font-style="italic" font-size="9" fill="#9a8a68">Corliss Fair, 1899</text>';
  var CARD_TOP = '<path d="' + BABY + '" transform="translate(2 3)" fill="#000" fill-opacity=".22"/><path d="' + BABY + '" fill="#fffaf0" stroke="#d8ccb2" stroke-width="1"/>';

  // the ball, in fourteen frames: they waltz across, and in the middle of it a hand slides off the arm of a chair
  function couple(x, y, s, turn, a, b) {
    var k = turn ? -1 : 1;
    return '<g transform="translate(' + f1(x) + ' ' + f1(y) + ') scale(' + (k * s) + ' ' + s + ')"><path d="M4 0C2 -20 4 -34 8 -40L16 -40C20 -30 30 -14 32 0Z" fill="' + b + '"/><circle cx="12" cy="-46" r="5" fill="#e6d6b6"/><path d="M7 -47C7 -53 17 -53 17 -47L18 -44H15C15 -48 9 -49 7 -47Z" fill="#5a4630"/>' +
      '<path d="M-12 0L-10 -22L-11 -38C-9 -42 0 -42 2 -38L1 -22L2 0H-3L-5 -18L-7 0Z" fill="' + a + '"/><circle cx="-4" cy="-48" r="5" fill="#dfcca8"/><path d="M-9 -49C-9 -55 1 -55 1 -49C-2 -52 -6 -52 -9 -49Z" fill="#33271b"/><path d="M0 -36L18 -39M14 -34L-2 -28" stroke="' + a + '" stroke-width="2.6" stroke-linecap="round"/></g>';
  }
  function reelFrame(i) {
    var r = rnd(90 + i), o = '', k, W = 340;
    o += '<rect width="340" height="210" fill="#cbb88f"/><path d="M0 26h340M0 104h340" stroke="#b7a37a" stroke-width="2"/>';
    for (k = 0; k < 6; k++) o += '<path d="M' + (14 + k * 62) + ' 104V44q17 -20 34 0V104z" fill="#8f7d58"/><path d="M' + (31 + k * 62) + ' 34V104M' + (14 + k * 62) + ' 70h34" stroke="#cbb88f" stroke-width="1.4"/>';
    o += '<path d="M0 30q28 16 57 0t57 0t57 0t57 0t57 0t57 0" fill="none" stroke="#6f6040" stroke-width="4"/>';
    o += '<path d="M170 0v12M146 16q24 16 48 0M154 12h32" stroke="#6f5c36" stroke-width="2.4" fill="none"/><path d="M146 10v6M158 6v6M182 6v6M194 10v6" stroke="#fff4d2" stroke-width="3" stroke-linecap="round"/>';
    o += '<path d="M0 104h340v106H0z" fill="#b19b6f"/><path d="M0 128h340M0 158h340M0 192h340" stroke="#a38d61" stroke-width="1.4"/>';
    var back = [[10, 21, .72, 0], [96, 21, .7, 1], [188, 21, .74, 0], [270, 21, .7, 1]];
    back.forEach(function (c) { var x = ((c[0] + i * c[1]) % (W + 60)) - 30; o += couple(x, 126, c[2], (i + c[3]) % 4 < 2, '#4a3a28', '#e2d2ac'); });
    // Miss Lisle, forty-four, in black, behind the chair. She is watching the dancing, and smiling.
    var reach = i === 7 || i === 8, slip = i === 6 ? [257, 137] : i === 7 ? [258, 149] : i === 8 ? [257, 138] : [246, 129];
    o += '<path d="M212 184C208 150 210 118 216 104C220 98 232 98 236 104C242 116 244 150 242 184Z" fill="#2e251b"/><path d="M222 100h8v7h-8z" fill="#efe3c6"/><circle cx="226" cy="90" r="8.4" fill="#e2cfa8"/><path d="M217 90C216 78 236 78 235 90C231 84 222 84 217 90Z" fill="#6a5236"/><circle cx="226" cy="79" r="4" fill="#6a5236"/><path d="M222 94q4 3.4 8 .4" fill="none" stroke="#5a4028" stroke-width="1.1"/><path d="M222.6 89.4v.1M229.4 89.4v.1" stroke="#33271b" stroke-width="1.8" stroke-linecap="round"/>';
    // the chair, and what is in it
    o += '<path d="M176 96h26l4 60h-34z" fill="#8a6f45"/><path d="M178 104h24M177 114h26M176 124h28M175 134h30M186 97l-4 58M194 97l4 58" stroke="#6d5532" stroke-width="1.2"/><circle cx="192" cy="168" r="20" fill="none" stroke="#3c2f1e" stroke-width="3"/><path d="M192 148v40M172 168h40M178 154l28 28M206 154l-28 28" stroke="#3c2f1e" stroke-width="1"/><circle cx="238" cy="180" r="8" fill="none" stroke="#3c2f1e" stroke-width="2.4"/>';
    o += '<path d="M176 152C172 128 178 112 190 108C206 106 216 118 218 134L240 146L240 176H204L196 156Z" fill="#4b3a27"/><path d="M178 118q14 -9 30 2q-2 8 -14 9q-12 0 -16 -11z" fill="#7b6344"/><circle cx="195" cy="100" r="8.6" fill="#ddcca9"/><path d="M182 94q13 -16 27 0q-13 -5 -27 0z" fill="#2c2219"/><path d="M181 95h30" stroke="#2c2219" stroke-width="3" stroke-linecap="round"/><path d="M185 96h20v9q-10 6 -20 0z" fill="#3a2e22" fill-opacity=".36"/><circle cx="192" cy="100" r="2.9" fill="#1d1610"/><circle cx="200" cy="100" r="2.9" fill="#1d1610"/><path d="M212 133h36M246 133v24" stroke="#5d482b" stroke-width="4" stroke-linecap="round"/>';
    o += '<path d="M212 124Q230 ' + (i === 7 ? 132 : 126) + ' ' + slip[0] + ' ' + slip[1] + '" fill="none" stroke="#4b3a27" stroke-width="7" stroke-linecap="round"/><ellipse cx="' + slip[0] + '" cy="' + slip[1] + '" rx="' + (i >= 6 && i <= 8 ? 3.6 : 5.4) + '" ry="' + (i >= 6 && i <= 8 ? 6 : 3.6) + '" fill="#f4e9cf"/>';
    if (reach) o += '<path d="M238 112Q262 120 ' + (slip[0] + 3) + ' ' + (slip[1] - 6) + '" fill="none" stroke="#2e251b" stroke-width="5.6" stroke-linecap="round"/><circle cx="' + (slip[0] + 3) + '" cy="' + (slip[1] - 5) + '" r="3.4" fill="#e2cfa8"/>';
    var fore = [[-10, 27, 1.32, 0], [150, 27, 1.28, 1]];
    fore.forEach(function (c) { var x = ((c[0] + i * c[1] + 60) % (W + 220)) - 60; if (x > 196 && x < 300 && i >= 5 && i <= 9) x += 130; o += couple(x, 208, c[2], (i + c[3]) % 4 < 2, '#3a2d1f', '#efe2c0'); });
    for (k = 0; k < 3; k++) { var sx = f1(r() * 340); o += '<path d="M' + sx + ' 0V210" stroke="#fff" stroke-opacity="' + f1(.1 + r() * .22) + '" stroke-width=".8"/>'; }
    for (k = 0; k < 7; k++) o += '<circle cx="' + f1(r() * 340) + '" cy="' + f1(r() * 210) + '" r="' + f1(.6 + r() * 1.4) + '" fill="' + (r() < .5 ? '#fff' : '#2c2219') + '" fill-opacity=".45"/>';
    o += '<path d="M0 0h340v210H0zM14 24Q14 10 28 10H312Q326 10 326 24V186Q326 200 312 200H28Q14 200 14 186Z" fill="#1c150d" fill-opacity=".62" fill-rule="evenodd"/>';
    return o;
  }
  var REEL = []; for (var ri = 0; ri < 14; ri++) REEL.push(reelFrame(ri));

  // the terrace at midnight, January 1, 1910: everybody is shouting, and it is very cold
  function puff(x, y, s, r) { return '<path transform="translate(' + f1(x) + ' ' + f1(y) + ') scale(' + f1(s * 10) / 10 + ')" d="M0 0C-1 -3 -5 -3 -5 -6.4C-8 -8 -6 -12.4 -2.6 -11.6C-1.4 -15 4 -14.4 4.4 -11C8 -11 8.4 -6 5 -5.4C4.6 -2.4 1 -2.6 0 0Z" fill="#fff" fill-opacity="' + f1(.62 + r() * .2) + '"/>'; }
  function guest(x, y, s, r, o) {
    var tone = ['#3f342a', '#4b3e31', '#352c24', '#594a3a'][Math.floor(r() * 4)], lady = o.lady, skin = '#dccbb0', g = '';
    g += lady ? '<path d="M-10 34C-9 16 -8 11 0 10C8 11 9 16 10 34Z" fill="' + ['#a8977b', '#8d7a60', '#c4b498', '#75644e'][Math.floor(r() * 4)] + '"/>' : '<path d="M-10.5 34C-10.5 15 -8 10.4 0 10C8 10.4 10.5 15 10.5 34Z" fill="' + tone + '"/><path d="M-2.6 10.4L0 20L2.6 10.4Z" fill="#efe6d2"/>';
    g += '<circle cx="0" cy="3.4" r="6.2" fill="' + skin + '"/>';
    g += lady ? '<path d="M-7 3C-8 -6 8 -6 7 3C4 -1.6 -4 -1.6 -7 3Z" fill="#4a3a2a"/><circle cx="1" cy="-4.6" r="3" fill="#4a3a2a"/>' + (r() < .5 ? '<path d="M3 -5q4 -7 8 -4" stroke="#cbbb9d" stroke-width="1.6" fill="none"/>' : '')
      : r() < .55 ? '<path d="M-8 -1.4h16M-5.4 -1.6V-10.4H5.4V-1.6Z" fill="#211a14" stroke="#211a14" stroke-width="1.6"/>' : '<path d="M-6.4 1.6C-6.4 -5 6.4 -5 6.4 1.6C3 -2 -3 -2 -6.4 1.6Z" fill="#33281d"/>';
    g += '<ellipse cx="0" cy="6.8" rx="1.7" ry="' + f1(1.2 + r() * 1.2) + '" fill="#4a3226"/><path d="M-2.4 2.6v.1M2.4 2.6v.1" stroke="#33281d" stroke-width="1.3" stroke-linecap="round"/>';
    if (!lady && r() < .4) g += '<path d="M-3.2 5.2q3.2 -2 6.4 0" stroke="#4a3a2a" stroke-width="1.5" fill="none"/>';
    if (r() < .34) g += '<path d="M8 16L15 -4" stroke="' + (lady ? '#a8977b' : tone) + '" stroke-width="4" stroke-linecap="round"/><path d="M13.4 -12h4.6l-1.2 5h-2.2zM15.6 -7v4" stroke="#fff" stroke-opacity=".75" stroke-width="1" fill="none"/>';
    return '<g transform="translate(' + f1(x) + ' ' + f1(y) + ') scale(' + s + ')">' + g + '</g>';
  }
  var PHOTO1910 = (function () {
    var r = rnd(1910), o = '', br = '', i, x;
    o += '<rect width="360" height="240" fill="#e9dfc8"/><rect x="12" y="10" width="336" height="196" fill="#2f2923"/>';
    for (i = 0; i < 46; i++) o += '<circle cx="' + f1(16 + r() * 328) + '" cy="' + f1(14 + r() * 56) + '" r="' + f1(.5 + r() * .8) + '" fill="#fff" fill-opacity=".5"/>';
    for (i = 0; i < 40; i++) o += '<rect x="' + f1(16 + r() * 326) + '" y="' + f1(62 + r() * 12) + '" width="1.6" height="1.6" fill="#ffe9b8" fill-opacity=".8"/>';
    o += '<path d="M12 82h336v5H12zM12 104h336v6H12z" fill="#b9ad97"/>';
    for (i = 0; i < 24; i++) o += '<path d="M' + (18 + i * 14) + ' 87q-3 8 0 17h4q3 -9 0 -17z" fill="#a39781"/>';
    o += '<path d="M12 78q84 6 168 0t168 0v6H12z" fill="#e4dccb"/><path d="M12 150h336v56H12z" fill="#cfc5b1"/>';
    [[94, .86, 15, 22], [118, .98, 14, 24], [146, 1.12, 11, 31]].forEach(function (row, n) {
      for (i = 0; i < row[2]; i++) {
        x = 26 + i * row[3] + (r() - .5) * 5 + (n === 1 ? 9 : 0); if (x > 338) continue;
        if (n === 2 && x > 146 && x < 212) continue;                  // the wheeled chair, and who stands behind it
        if (n === 1 && x > 176 && x < 204) continue;
        var y = row[0] + (r() - .5) * 4, lady = r() < .45;
        o += guest(x, y, row[1], r, { lady: lady });
        br += puff(x + 1, y - (lady ? 6 : 9) * row[1], .92 * row[1], r);
      }
    });
    // Miss Lisle has her breath over her like everybody else
    o += '<path d="M186 182C184 156 184 140 190 134C196 131 202 131 206 135C211 144 210 164 210 182Z" fill="#241d16"/><path d="M194 131h7v6h-7z" fill="#efe6d2"/><circle cx="197.4" cy="124" r="6.8" fill="#dccbb0"/><path d="M190 124C189 114 206 114 205 124C202 119 193 119 190 124Z" fill="#5a452f"/><circle cx="198" cy="115" r="3.2" fill="#5a452f"/><path d="M194.4 127.4q3 2.4 6 0" stroke="#4a3226" stroke-width="1.1" fill="none"/><path d="M195 123.4v.1M200 123.4v.1" stroke="#33281d" stroke-width="1.4" stroke-linecap="round"/>';
    br += puff(203, 114, 1.06, r);
    // Mrs. Penhallow, in her chair
    o += '<path d="M156 132h24l4 48h-32z" fill="#82683f"/><path d="M158 140h22M157 150h25M156 160h27M166 133l-3 46M172 133l4 46" stroke="#5e4a2a" stroke-width="1"/>';
    o += '<path d="M150 186C146 164 152 150 164 147C178 146 187 154 188 168L190 190H152Z" fill="#4a3c2e"/><path d="M152 158q16 -11 34 0q-3 7 -17 8q-13 0 -17 -8z" fill="#75624c"/><path d="M157 157q12 8 25 0l1 5q-13 9 -27 0z" fill="#b5342c"/><path d="M174 162l5 18l-6 1l-3 -18z" fill="#b5342c"/><path d="M174 168h5M175 174h5" stroke="#8c251f" stroke-width="1"/>';
    o += '<circle cx="169" cy="146" r="7.6" fill="#d9cdb8"/><path d="M157 141q12 -15 25 0q-12 -4 -25 0z" fill="#1f1812"/><path d="M155 142h28" stroke="#1f1812" stroke-width="2.6" stroke-linecap="round"/><path d="M160 143h18v7.4q-9 5.6 -18 0z" fill="#2c231a" fill-opacity=".4"/><circle cx="166" cy="146" r="2.5" fill="#14100c"/><circle cx="172.6" cy="146" r="2.5" fill="#14100c"/><path d="M166.4 151.4h5.4" stroke="#6b5746" stroke-width="1"/>';
    o += '<circle cx="160" cy="190" r="13" fill="none" stroke="#241c12" stroke-width="2.4"/><circle cx="188" cy="194" r="7" fill="none" stroke="#241c12" stroke-width="2"/>';
    // a hand at the back of a collar
    o += '<path d="M192 142Q194 152 187 154" stroke="#241d16" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M188 149q-7 0 -7.6 4.6q.6 4 4 3.6q5 -.6 6.4 -4.4z" fill="#f1e8d4" stroke="#8d7a60" stroke-width=".6"/><path d="M181.6 152l4 .8M181.6 154.8l4 -.2" stroke="#8d7a60" stroke-width=".6"/>';
    o += br;
    for (i = 0; i < 60; i++) o += '<circle cx="' + f1(14 + r() * 332) + '" cy="' + f1(12 + r() * 192) + '" r="' + f1(.6 + r()) + '" fill="#fff" fill-opacity=".5"/>';
    o += '<rect x="12" y="10" width="336" height="196" fill="none" stroke="#8d7a5c" stroke-width="1.6"/><text x="180" y="226" text-anchor="middle" font-family="Georgia,serif" font-size="11" letter-spacing="1.6" fill="#54452f">MIDNIGHT, JANUARY 1, 1910</text>';
    return o;
  })();

  // the inside of the clock case, behind the pegs
  var CASE_BACK = '<rect width="340" height="210" fill="#4a3524"/><path d="M0 0h16v210H0zM324 0h16v210h-16z" fill="#36261a"/><path d="M60 0v210M140 0v210M222 0v210M290 0v210" stroke="#412e1f" stroke-width="1.6"/>' +
    '<path d="M42 101m-34 0a34 34 0 1 1 6 19M42 101m-28 0a28 28 0 1 1 5 16" fill="none" stroke="#8fa3a8" stroke-width="2.2" stroke-opacity=".8"/>' +
    '<g fill="#e9dcbc" stroke="#b79a5e" stroke-width=".8"><rect x="15" y="59" width="54" height="15" rx="2"/><rect x="202" y="142" width="54" height="15" rx="2"/></g><g font-family="Georgia,serif" font-size="9.500" font-style="italic" fill="#4a3524" text-anchor="middle"><text x="42" y="70">the crank</text><text x="229" y="153">the hands</text></g>' +
    '<rect x="262" y="160" width="62" height="42" rx="2" fill="#c49a45"/><rect x="264.500" y="162.500" width="57" height="37" rx="1" fill="none" stroke="#7d5f22" stroke-width="1"/><g font-family="Georgia,serif" font-size="5.400" fill="#4b3812" text-anchor="middle"><text x="293" y="172">AMBRY, 1889</text><text x="293" y="180">ONE EVENING,</text><text x="293" y="188">TO BE RETURNED.</text><text x="293" y="196">A CHARGE IS MADE.</text></g>' +
    '<g stroke="#e8e2d2" stroke-width="1.6" stroke-opacity=".75" stroke-linecap="round"><path d="M246 14v12M251 14v12M256 14v12M261 14v12M244 25l20 -10M272 14v12M277 14v12M282 14v12M287 14v12M270 25l20 -10M298 14v12M303 14v12M308 14v12"/></g>';

  // ================================================================ PUZZLES
  function all(rules) { return ['none', rules.map(function (r) { return ['none', [r]]; })]; }       // every one of them holds
  var W3 = [{ id: 't10', name: '9:10' }, { id: 't20', name: '9:20' }, { id: 't30', name: '9:30' }];
  S.puzzles = {
    switchboard: {
      title: 'The switchboard',
      can: 'has:clockkey',
      spec: {
        kind: 'match', title: 'Four lamps', doneText: 'All through', seed: 12,
        prompt: 'Four people have picked up their telephones and are talking at you. Plug each of them through to whoever can help. One of the rooms down the right-hand side does not want anybody.',
        left: [
          { id: 'lounge', label: 'Lounge', sub: '“Only my drops, dear, when somebody has a moment. For the heart.”' },
          { id: 'bar', label: 'Bar', sub: '“Tell her the ink’s dry on my side.”' },
          { id: 'ballroom', label: 'Ballroom', sub: '“Is there anybody who could bring up an oil can? It’s a pedal. It’s going to be a duet.”' },
          { id: 'r14', label: 'Room 14', sub: 'Nobody has had Room 14 since October. It is purring.' }
        ],
        right: [
          { id: 'elevator', label: 'Elevator', sub: 'Mr. Finch. Fetches and carries, minds the clock' },
          { id: 'surgery', label: 'Surgery', sub: 'Dr. Stroud' },
          { id: 'laundry', label: 'Laundry', sub: 'Closed since Friday' },
          { id: 'pantry', label: 'Pantry', sub: 'Mr. Corvo. Soup, silver, saucers' },
          { id: 'office', label: 'Office', sub: 'Madame Auberon' }
        ],
        answer: { lounge: 'surgery', bar: 'office', ballroom: 'elevator', r14: 'pantry' }
      },
      hints: ['Read what each of them wants, and then who is at the other end. Drops, ink, oil, and a purr.', 'Drops come from a doctor. Ink that is dry on one side is about a contract, and only one person here has a hotel to sign away. The man who minds the clock has the oil can.', 'Lounge to Surgery. Bar to Office. Ballroom to Elevator. Room 14 to Pantry, for a saucer of milk.'],
      solve: { do: 'sfx:plug sfx:chime', say: 'The last plug goes home, and all four lamps go out together, and you find that you are smiling at a wall.\nThe doctor says that he will be right up; down; whichever it is. Leonie Auberon says “Tell him it can stay dry.” Abel Finch says that he has oil upstairs and will see what he can do, and does not come. In the pantry somebody says a word in another language, and a minute later a black cat with one white paw walks across the lobby behind a saucer, not hurrying, as if she had ordered it.' }
    },

    accident: {
      title: 'What happened to the rail',
      spec: {
        kind: 'deduce', title: 'What happened to the rail', doneText: 'So that was no accident', seed: 4,
        prompt: 'Put what you have seen into words. Tap a gap, then a word for it.',
        lines: ['Until twenty past nine the gallery rail is {a}.', 'By half past nine somebody has {b} it,', 'with {c}.', 'So what happens at two minutes to twelve is {d}.'],
        blanks: { a: { t: 'The rail', a: 'sound' }, b: { t: 'did', a: 'undone' }, c: { t: 'what', a: 'wrench' }, d: { t: 'The fall', a: 'murder' } },
        words: [
          { id: 'sound', text: 'as sound as a ship', t: 'The rail' }, { id: 'rusted', text: 'rusted through', t: 'The rail' }, { id: 'shaky', text: 'a little loose', t: 'The rail' },
          { id: 'undone', text: 'undone the bolts of', t: 'did' }, { id: 'sawn', text: 'sawn halfway through', t: 'did' }, { id: 'painted', text: 'put a fresh coat of paint on', t: 'did' },
          { id: 'wrench', text: 'Abel’s big wrench', t: 'what' }, { id: 'saw', text: 'a hacksaw', t: 'what' }, { id: 'oil', text: 'a can of oil', t: 'what' },
          { id: 'murder', text: 'murder', t: 'The fall' }, { id: 'accident', text: 'an accident', t: 'The fall' }, { id: 'wish', text: 'what she wanted', t: 'The fall' }
        ]
      },
      hints: ['You tried the rail twice. What was it like the first time, and what had been done to it by the second?', 'The bolts were standing out of their holes, bright and whole. They had not been cut, and they had not rusted. And there was an outline on Abel’s tool board with nothing in it.', 'As sound as a ship. Undone the bolts of. Abel’s big wrench. Murder.'],
      solve: { do: 'sfx:reveal', say: 'You say it over to yourself in the right order, and it does not get any better.\nIt was all right at seven, and it was all right at nine. Two bolts as thick as your thumb do not undo themselves under forty coats of paint in the time it takes to sing a song. Somebody in this house went up two flights of stairs with a wrench, and knelt down, and put their back into it. And then they came down again and wished everybody a happy New Year.\nThere were seven people at that table. You carried their plates.' }
    },

    alibi: {
      title: 'Twenty past nine',
      spec: {
        kind: 'alibi', title: 'Who was where', doneText: 'One of them was on the gallery',
        prompt: 'The rail was undone while the dial was dark, between twenty past nine and half past. Put everybody where they were. Each note says as you go whether it holds.',
        who: [{ id: 'leonie', name: 'Leonie Auberon' }, { id: 'ottilie', name: 'Ottilie Marchetti' }, { id: 'abel', name: 'Abel Finch' }, { id: 'thorne', name: 'Mr. Thorne' }, { id: 'bastien', name: 'Bastien Corvo' }, { id: 'stroud', name: 'Dr. Stroud' }, { id: 'lisle', name: 'Miss Lisle' }],
        when: W3,
        where: [{ id: 'ballroom', name: 'The ballroom', short: 'Ballroom' }, { id: 'elevator', name: 'The elevator', short: 'Elevator' }, { id: 'lobby', name: 'The lobby', short: 'Lobby' }, { id: 'bar', name: 'The bar', short: 'Bar' }, { id: 'pantry', name: 'The pantry', short: 'Pantry' }, { id: 'surgery', name: 'The surgery', short: 'Surgery' }, { id: 'gallery', name: 'The gallery', short: 'Gallery' }],
        given: { 'ottilie@t10': 'ballroom', 'ottilie@t20': 'ballroom', 'ottilie@t30': 'ballroom' },
        notes: [
          { by: 'Ottilie:', text: '“From nine until the lullaby was nearly over, Madame sat in the front row. I sang the whole program at her.”', is: all([['with', 'leonie', 'ottilie', 't10'], ['with', 'leonie', 'ottilie', 't20'], ['with', 'leonie', 'ottilie', 't30']]) },
          { by: 'Ottilie:', text: '“For the first songs I had an audience of one.”', is: ['count', 'ballroom', 't10', 2] },
          { by: 'Abel’s log:', text: '“9:10. Miss Lisle, 1 to 3. Early night.”', is: all([['at', 'abel', 't10', 'elevator'], ['with', 'abel', 'lisle', 't10']]) },
          { by: 'Abel:', text: '“I put her out at three, and came straight down to hear the song. Stood in the doorway. Didn’t stir till they clapped.”', is: all([['with', 'abel', 'ottilie', 't20'], ['stay', 'abel', 't20', 't30']]) },
          { by: 'The exchange:', text: 'Harbor 4117, from the lobby telephone: ten past nine and twenty past, by the hotel’s clock. Off before half past.', is: all([['at', 'thorne', 't10', 'lobby'], ['at', 'thorne', 't20', 'lobby']]) },
          { by: 'Mr. Thorne:', text: '“After the call, the bar. Alone. The man who runs it left at noon.”', is: ['only', 'thorne', 't30', 'bar'] },
          { by: 'Bastien:', text: '“The doctor came to my pantry for ice at ten past nine. After him I locked the door.”', is: all([['at', 'bastien', 't10', 'pantry'], ['with', 'bastien', 'stroud', 't10']]) },
          { by: 'Bastien:', text: '“From then until the applause: me, and the silver.”', is: all([['only', 'bastien', 't20', 'pantry'], ['only', 'bastien', 't30', 'pantry']]) },
          { by: 'Ottilie:', text: '“The doctor’s chair was empty from the first song.”', is: ['never', 'stroud', 'ballroom'] },
          { by: 'Dr. Stroud:', text: '“The surgery, twenty past and half past. By myself. It isn’t a thing one does in company.”', is: all([['only', 'stroud', 't20', 'surgery'], ['only', 'stroud', 't30', 'surgery']]) },
          { by: 'The town:', text: 'The dial went dark at twenty past nine, and was still dark at half past. Somebody was out there both times, and nobody was at ten past.', is: all([['empty', 'gallery', 't10'], ['count', 'gallery', 't20', 1], ['count', 'gallery', 't30', 1]]) },
          { by: 'Miss Lisle:', text: '“In bed, dear, with my book, from ten past nine.”' }
        ]
      },
      hints: ['Begin with what does not depend on anybody’s word: the log has two people in the elevator at ten past nine, and the exchange has Mr. Thorne on the telephone.', 'Bastien and the doctor speak for each other at ten past. After that one of them locks a door, and so does the other. Then see who is left to be on the gallery.', 'Leonie: ballroom, ballroom, ballroom. Abel: elevator, ballroom, ballroom. Mr. Thorne: lobby, lobby, bar. Bastien: pantry all three. Dr. Stroud: pantry, surgery, surgery. Miss Lisle: elevator, gallery, gallery.'],
      solve: { do: 'sfx:reveal', say: 'You put the last one down, and look at it. Then you take it up again, and try to put it anywhere else, and it will not go.\nLilac, and lavender, and a cushion for her back. Dr. Stroud sends her up a hot-water bottle. You yourself have fetched her a footstool.\n“In bed, dear, with my book.” She is the only one of them all whose word nobody else can speak for. And nobody has noticed, because who would ask?' }
    },

    drawer: {
      title: 'Julius’s drawer',
      can: 'has:hatpin',
      spec: {
        kind: 'lockpick', title: 'A lock nobody has opened since 1907', doneText: 'It gives', pins: [0.55, 0.3, 0.72, 0.42, 0.6], order: [3, 0, 4, 1, 2], tol: 0.08,
        prompt: 'Five pins, and a hatpin. One of them at a time will feel stiff. Lift that one to the line, and let it go. Then find the next.'
      },
      hints: ['Only one pin at a time resists you. The rest are loose, and drop back. Try each until one of them pushes against the hatpin.', 'The stiff ones come in this order: the fourth, the first, the fifth, the second, the third. Lift each until it just meets the line.', 'Fourth pin, a little below the middle. First, just over the middle. Fifth, a shade higher. Second, less than a third of the way. Third, nearly three-quarters.'],
      solve: { do: function (ctx) { openDrawer(ctx, true); } }
    },

    silhouette: {
      title: 'The two halves',
      can: 'has:hollow has:paperbaby',
      spec: {
        kind: 'overlay', title: 'The two halves', doneText: 'There', w: 340, h: 260, cx: 170, cy: 130, base: CARD_BASE, top: CARD_TOP, start: { x: 48, y: -40, r: 118 }, tol: { d: 8, r: 7 },
        prompt: 'One was carried in a pocketbook, and the other was locked in a drawer. Slide the paper baby, and turn it by its handle.'
      },
      hints: ['The curl is on top of the head, and the nose points to the right.', 'Turn the paper baby until its neck is at the bottom, and then slide it over the hole.', 'Turn it a third of the way round, to the left, so that the curl is at the top. Then slide it down and to the left until it drops in.'],
      solve: { do: 'take:hollow take:paperbaby give:silhouette sfx:reveal', say: 'It does not so much fit as go home. The forehead, the button nose, the one curl. You run your nail along the edge and there is no edge.\n“He gave me both pieces,” it says on the back. A father burned nothing, and locked one of them in his desk. And somebody wrapped the other in a paper with a name on it, and put it in a laundry basket, on top of the baby.' }
    },

    nightspring: {
      title: 'The night-spring',
      can: 'n_wind',
      spec: {
        kind: 'gears', title: 'The night-spring', doneText: 'Twelve turns', w: 340, h: 210, svg: CASE_BACK,
        pegs: [[42, 101], [229, 110], [87, 113], [121, 86], [172, 88], [117, 143], [135, 112], [180, 47]],
        drive: { peg: 0, r: 24, dir: 1 }, out: { peg: 1, r: 30, dir: 1 }, tray: [14, 20, 23, 31],
        prompt: 'He takes these wheels out and hangs them on the door every time, so that nobody can do it by accident. Hang them on the pegs until the crank turns the hands, and turns them the way of the arrow.'
      },
      hints: ['Every wheel in a row turns the other way from the one before it. The hands have to go the same way as the crank, so there must be an odd number of wheels in between.', 'You need three of the four. The smallest wheel is only there to be hung somewhere wrong.', 'The middle-sized wheel goes next to the crank. The one a little smaller goes up and to the right of it. Then the biggest reaches across to the hands.'],
      solve: { do: function (ctx) { windBack(ctx, true); } }
    },

    sherry: {
      title: 'Two fingers',
      spec: {
        kind: 'pour', title: 'Two fingers, for Room 12', doneText: 'To the drop', jugs: [{ cap: 9, have: 9, name: 'Carafe' }, { cap: 5, name: 'Tumbler' }, { cap: 4, name: 'Jigger' }], goal: { any: 2 }, color: '#b9742c', unit: 'fingers',
        prompt: 'The carafe holds nine fingers, the tumbler five and the jigger four, and nothing is marked. Miss Lisle takes exactly two. Pour from one into another until any of them holds two.'
      },
      hints: ['A glass that is full, or empty, is the only thing here that you can be sure of. Fill one, and see what is left when you have topped up the other.', 'The tumbler less the jigger is one finger. Empty the jigger, pour that one finger into it, and fill the tumbler again.', 'Carafe to tumbler. Tumbler to jigger. Jigger to carafe. Tumbler to jigger. Carafe to tumbler. Tumbler to jigger, until it is full: two fingers are left in the tumbler.'],
      solve: { do: 'give:sherry', say: 'Two fingers. You hold it up to the lamp and it is dead level with the card. You put it in a small glass, on a small round tray with a paper lace, and feel as if you had been left in charge of something.' }
    },

    reel: {
      title: 'The Ball, 1909',
      spec: {
        kind: 'film', title: 'The Ball. New Year’s Eve, 1909', doneText: 'There it goes', w: 340, h: 210, frames: REEL, fps: 6,
        spots: [{ from: 6, to: 8, x: 257, y: 141, r: 24, label: 'The old lady’s hand.', say: 'It slides off the arm of the chair, like a glove off a table, and hangs. Her companion takes hold of it and puts it back. She does not look down. She does not even stop smiling.' }],
        missText: 'Only people waltzing.', startText: 'Turn the handle. Stop it when something is wrong, and tap the place.',
        prompt: 'Fourteen photographs on a drum. They have been waltzing in there for twenty years, round an old lady in furs in a wheeled chair, and her companion standing behind it. Watch it through, more than once. Something happens that nobody in the picture sees.'
      },
      hints: ['Never mind the dancers. Watch the two who are not dancing.', 'Watch the old lady’s hand, on the arm of the wheeled chair, about halfway through.', 'Stop on the seventh, eighth or ninth picture, and tap the hand hanging at the right of the chair.'],
      solve: { do: 'clue:reel sfx:crowd', say: 'You go round again, to be sure. The band, the chandelier, two hundred couples. The hand slides. The companion puts it back.\nA person who has nodded off in a chair takes her hand away, when you touch it. Or she closes it. Or she wakes up and is cross.' }
    },

    photograph: {
      title: 'The one marked 1910',
      spec: {
        kind: 'lens', title: 'Midnight, January 1, 1910', doneText: 'All three', w: 360, h: 240, svg: PHOTO1910, zoom: 2.7, r: 46, at: [300, 60],
        finds: [
          { id: 'breath', x: 168, y: 130, r: 10, label: 'Nothing.', say: 'Everybody else is shouting, and has a little cloud standing over them. Over the old lady in the wheeled chair there is only the night.' },
          { id: 'muffler', x: 166, y: 163, r: 9, label: 'A muffler.', say: 'It is the one thing in the picture that has been tinted, by hand, with a fine brush: red.' },
          { id: 'hand', x: 186, y: 152, r: 9, label: 'A hand in a glove.', say: 'It isn’t on her shoulder. It has her by the back of the collar, and it is holding her up.' }
        ],
        missText: 'Somebody shouting. Everybody is shouting.', markText: 'Look at this',
        prompt: 'Sixty people in the snow, one second after midnight. Move the reading glass over them. Three things about one of them are wrong.'
      },
      hints: ['It is a very cold night, and they are all shouting. You can see it. Who are you not seeing it from?', 'The old lady sitting down, in the front, a little left of the middle. Look at the air over her hat, at what she has round her neck, and at who has hold of her.', 'Put the glass just above her hat; then on the red muffler at her throat; then on the white glove at the back of her collar, on the right.'],
      solve: { do: 'clue:breath', say: 'You put the glass down on its chain, and it swings.\nMIDNIGHT, JANUARY 1, 1910. By the certificate of any doctor in the world she had three-quarters of an hour to live. She does not look like somebody who has three-quarters of an hour. She looks like somebody who is being held up by the collar.' }
    },

    y1909: {
      title: 'New Year’s Eve, 1909',
      spec: {
        kind: 'deduce', title: 'New Year’s Eve, 1909', doneText: 'Hands like ice', seed: 9,
        prompt: 'Twenty years ago tonight. Put it into words.',
        lines: ['{who} died in Room 12 {when}, while the band was tuning up.', '{who2} put her hat on her, took her down in the elevator, and sat her at the ball until {when2},', 'because {why}.', 'Only one person took hold of her hand that night, and it was {who3}.'],
        blanks: { who: { t: 'who', a: 'penhallow' }, when: { t: 'when', a: 'dinner' }, who2: { t: 'who', a: 'lisle' }, when2: { t: 'when', a: 'after' }, why: { t: 'why', a: 'january' }, who3: { t: 'who', a: 'abel' } },
        words: [
          { id: 'penhallow', text: 'Mrs. Penhallow', t: 'who' }, { id: 'lisle', text: 'Miss Lisle', t: 'who' }, { id: 'abel', text: 'Abel Finch', t: 'who' }, { id: 'loomis', text: 'Dr. Loomis', t: 'who' }, { id: 'leonie', text: 'Leonie Auberon', t: 'who' }, { id: 'rafferty', text: 'Rafferty', t: 'who' },
          { id: 'dinner', text: 'before dinner', t: 'when' }, { id: 'after', text: 'after midnight', t: 'when' }, { id: 'quarter', text: 'at a quarter to one', t: 'when' }, { id: 'nine', text: 'at twenty past nine', t: 'when' },
          { id: 'january', text: 'she had to be alive on the first of January', t: 'why' }, { id: 'dance', text: 'she had promised her one last ball', t: 'why' }, { id: 'afraid', text: 'she was afraid nobody would believe her', t: 'why' }, { id: 'window', text: 'somebody had left the window open', t: 'why' }
        ]
      },
      hints: ['The certificate says a quarter to one. Dr. Stroud says that the knees say otherwise. Which of them was guessing?', 'Read the settlement again: “if she be in my service on the first day of January.” And: “Should I die before that day, nothing.” Whose hands did Abel write about, and who wrote it?', 'Mrs. Penhallow, before dinner. Miss Lisle, after midnight. She had to be alive on the first of January. Abel Finch.'],
      solve: { do: 'sfx:reveal', say: 'She died at about six, in her own bed, very likely in her sleep. It was nobody’s fault. She was six hours short.\nSo Amity Lisle, who had read aloud to her for twelve years, got her up, and buttoned her into her furs, and put her hat on, and the veil, and the dark glasses. She wheeled her on to the elevator. She wheeled her through a ball. She said “Yes, isn’t it?” and “She’s a little tired” to two hundred people, and at midnight she held her up by the collar for a photograph.\nNobody noticed, because nobody looks at an old lady. One person did. He took her hand, over the sill of the elevator, and it was like ice, and he was sorry for it, and lent her his muffler. He wrote it down.' }
    },

    tonight: {
      title: 'Twenty years to the night',
      spec: {
        kind: 'deduce', title: 'Twenty years to the night', doneText: 'It was never meant for Leonie', seed: 21,
        prompt: 'Now tonight. Somebody had a wrench, a quarter of an hour in the dark, and a reason twenty years old.',
        lines: ['At {when} {who} undid the gallery rail,', 'and meant it for {who2},', 'because {what} was going to the archive on Thursday,', 'and because he had once {did}, and remembered it.'],
        blanks: { when: { t: 'when', a: 'twenty' }, who: { t: 'who', a: 'lisle' }, who2: { t: 'who', a: 'abel' }, what: { t: 'what', a: 'log' }, did: { t: 'did', a: 'hand' } },
        words: [
          { id: 'twenty', text: 'twenty past nine', t: 'when' }, { id: 'eight', text: 'ten past eight', t: 'when' }, { id: 'eleven', text: 'eleven', t: 'when' },
          { id: 'lisle', text: 'Miss Lisle', t: 'who' }, { id: 'abel', text: 'Abel Finch', t: 'who' }, { id: 'leonie', text: 'Leonie Auberon', t: 'who' }, { id: 'thorne', text: 'Mr. Thorne', t: 'who' }, { id: 'ottilie', text: 'Ottilie Marchetti', t: 'who' },
          { id: 'log', text: 'the elevator log for 1909', t: 'what' }, { id: 'contract', text: 'Mr. Thorne’s contract', t: 'what' }, { id: 'silver', text: 'the last of the silver', t: 'what' },
          { id: 'hand', text: 'held a dead woman’s hand', t: 'did' }, { id: 'card', text: 'signed a dance card twelve times', t: 'did' }, { id: 'basket', text: 'carried a laundry basket', t: 'did' }
        ]
      },
      hints: ['Who has leaned on that rail, in that one place, for forty years? And at what hour did anybody know that somebody else was going to?', 'She undid the bolts at twenty past nine. Leonie did not ask for the lantern until five past ten. So who was it for?', 'Twenty past nine. Miss Lisle. Abel Finch. The elevator log for 1909. Held a dead woman’s hand.'],
      solve: { do: 'sfx:reveal', say: '“Poor Mr. Finch,” she said, before you had told her who.\nShe had burned the book, and she would have burned the man, if she could have thought of a way to get him on to the fire. So she thought of something he did every year, in the same place, on both elbows. She even knitted him the mittens for it.\nAnd then at five past ten Leonie Auberon got into the elevator and asked for the lantern, because the last one should be hers. Miss Lisle went out on the terrace with a glass in her hand to watch an old man fall. “That isn’t Mr. Finch,” she said. It was the only true thing that anybody heard her say all night.' }
    },

    mirrors: {
      title: 'Three silver trays',
      can: 'has:trays',
      spec: {
        kind: 'beam', title: 'Round the works', doneText: 'The back of the dial', w: 7, h: 6, src: { x: -1, y: 4, d: 'e' }, mirrors: 3,
        cells: [
          { x: 3, y: 0, t: 'goal', label: 'the back of the dial' },
          { x: 1, y: 1, t: 'stand', label: 'the coat hook' }, { x: 3, y: 1, t: 'stand', label: 'the beam over the clock case' }, { x: 6, y: 1, t: 'stand', label: 'the top shelf' },
          { x: 3, y: 2, t: 'wall', label: 'the great wheel' }, { x: 6, y: 2, t: 'dark', label: 'the glass of the gallery door', say: 'That would shine straight through the glass of the gallery door. She’d see it before she had the wrench out of the bag.' },
          { x: 2, y: 3, t: 'stand', label: 'the clerk’s stool' }, { x: 3, y: 3, t: 'wall', label: 'the clock case' }, { x: 4, y: 3, t: 'stand', label: 'the tool rack' },
          { x: 1, y: 4, t: 'stand', label: 'the workbench' }, { x: 4, y: 4, t: 'stand', label: 'the log cabinet' }, { x: 6, y: 4, t: 'stand', label: 'the crate by the door' }
        ],
        prompt: 'The great wheel and the clock case stand between the workbench and the dial. Lean Bastien’s three trays where they will hold, turn them, and take the light round. It must not fall on the little glass door.'
      },
      hints: ['Work backward. Only one place looks straight up at the back of the dial without the great wheel in the way.', 'The last tray goes on the beam over the clock case. The light has to come to it along the top, from the left. So what stands at the left, both high and low?', 'One on the workbench, one on the coat hook, one on the beam over the clock case, all three leaning the same way: like a / .'],
      solve: { do: 'set:n_set remove:trays sfx:lock', say: 'You tilt the third one with a fingertip. The white line goes up from the workbench to the coat hook, along to the beam, up again, and stops; and a white spot the size of a cartwheel jumps on to the back of the dial and trembles there.\nYou put your hand in the beam, in front of the glass. Your thumb is taller than a man.\nThen you put a tea cloth over the lamp, before anybody in Corliss can wonder.' }
    },

    loop: {
      title: 'Why it is seven o’clock again',
      spec: {
        kind: 'deduce', title: 'Why it is seven o’clock again', doneText: 'One evening, to be returned', seed: 33,
        prompt: 'You have had long enough to think about it.',
        lines: ['When somebody falls, {who} opens the clock case,', 'and winds {what} back, {n}.', 'Then it is {when} again, and nobody knows it but whoever carries {key}.', 'Every time, the charge is {price}.'],
        blanks: { who: { t: 'who', a: 'abel' }, what: { t: 'what', a: 'spring' }, n: { t: 'how', a: 'twelve' }, when: { t: 'when', a: 'seven' }, key: { t: 'what', a: 'key' }, price: { t: 'The charge', a: 'memory' } },
        words: [
          { id: 'abel', text: 'Abel Finch', t: 'who' }, { id: 'leonie', text: 'Leonie Auberon', t: 'who' }, { id: 'lisle', text: 'Miss Lisle', t: 'who' }, { id: 'julius', text: 'Julius Auberon', t: 'who' },
          { id: 'spring', text: 'the night-spring', t: 'what' }, { id: 'key', text: 'a clock key', t: 'what' }, { id: 'watch', text: 'a wristwatch', t: 'what' }, { id: 'steel', text: 'the small steel key', t: 'what' },
          { id: 'twelve', text: 'twelve turns', t: 'how' }, { id: 'forty', text: 'forty turns', t: 'how' }, { id: 'ten', text: 'ten minutes', t: 'how' },
          { id: 'seven', text: 'seven o’clock', t: 'when' }, { id: 'twentypast', text: 'twenty past nine', t: 'when' }, { id: 'opening', text: 'the night the hotel opened', t: 'when' },
          { id: 'memory', text: 'a memory of somebody you love', t: 'The charge' }, { id: 'year', text: 'a year of your life', t: 'The charge' }, { id: 'dollars', text: 'twelve dollars, in advance', t: 'The charge' }
        ]
      },
      hints: ['It is all in the clock case: the chalk, the brass plate, and the note in your own writing.', 'The chalk says who, and how many. The note says what you have to carry. And think what it is that Abel says less and less about, every evening at seven.', 'Abel Finch. The night-spring. Twelve turns. Seven o’clock. A clock key. A memory of somebody you love.'],
      solve: { do: function (ctx) { ctx.act('sfx:reveal'); ctx.say('Two hundred and ten evenings before yours. He has stood in front of that case two hundred and ten times, with the snow coming in at the little glass door, and read his own printing, and turned the crank. And every time it took one more thing about her: what was on her nose, what she does to his cap, her name.\nHe has never once known that he had done it before. He only ever had the chalk. DON’T STOP TO THINK.\nThere is not a great deal of her left in there. You think that there is enough for about one more.'); if (ctx.S.flags.n_finale) ctx.say(THE_PLATE); } }
    }
  };

  // ================================================================ WHAT HAPPENS WHEN
  // Julius Auberon’s desk. The key went into the ground with him; a hatpin will do.
  function theDrawer() {
    return [
      no('here:leonie', '@leonie: That was my father’s. It has been locked since 1907, and it can go on being locked while I am sitting here.'),
      { if: 'n_drawer', say: 'Julius Auberon’s drawer. It smells of cigars, and of having been shut. There is nothing more in it.' },
      { if: 'solved:drawer', do: function (ctx) { openDrawer(ctx, false); } },
      { if: 'has:hatpin', do: 'puzzle:drawer', say: 'The drawer of Julius Auberon’s desk. It has been locked for twenty-two years, with a lock about as big as a dime. You take the hatpin out from behind your lapel.' },
      { say: 'Locked, and the key is on a watch chain, on a vest, on Julius Auberon, in the ground. It is a small plain lock with five pins in it. It wants something long and thin and made of steel. There is a box of lost property under your desk, and you would be surprised at what people lose.' }
    ];
  }
  function openDrawer(ctx, first) {
    var St = ctx.S, key = !holder(St) && St.items.jakey !== 'A', card = !St.solved.silhouette && St.items.hollow !== 'A';
    St.flags.n_drawer = 1;
    ctx.act('sfx:unlock sfx:drawer');
    if (first) ctx.say('The last pin goes up, and the lock turns over with a sigh. The drawer sticks, and then it comes.\nThere is very little in it, for a man who never threw anything away. A square of stiff white card, with a hole cut in it in the shape of a baby. And an envelope, and in the envelope a brass key with a butterfly bow. It is the twin of the one in your pocket, except that this one says J.A.\nHe told her that he had burned it. And there were always two clock keys.');
    else ctx.say('A bent paper clip and eleven seconds. You have got quite good at Julius Auberon.' + (card ? ' The white card is there, with the hole in it.' : '') + (key ? ' And there is the second clock key, in its envelope, waiting to be given to somebody.' : ' The envelope in it is empty.'));
    if (card) ctx.act('give:hollow');
    if (key) ctx.act('give:jakey');
  }
  function theTrunk() {
    return [
      { if: 'n_trunk', say: 'The furs, the hat, the veil, the dark glasses. And under them the blue legal paper, sewn with green silk.' },
      { do: 'set:n_trunk sfx:creak', say: 'The lid goes up on a breath of camphor. On top there is a set of furs, very good ones, that still have the shape of somebody’s shoulders in them. A hat with a veil. A pair of dark glasses, folded. They are an old lady’s best clothes, and they have been brushed and put away by somebody who thought that they might be needed again.\nUnder them is a thick blue legal paper, sewn down the side with green silk.' }
    ];
  }
  // A small round tray on the carpet, before a quarter past nine, and a latch does not click.
  function leaveTray(ctx) {
    var St = ctx.S, t = now(St);
    if (St.items.sherry !== 'A') { ctx.ok = false; ctx.say('You have nothing to leave there.'); return; }
    if (!freeLisle(St)) { ctx.ok = false; ctx.say('She is not going to want it. Not this evening.'); return; }
    if (t >= hm('21:15')) { ctx.ok = false; ctx.say('You are too late with it. She has come out already, and the latch has clicked behind her. It would have to be here before a quarter past nine: before she has so much as rung for it.'); return; }
    ctx.act('take:sherry set:n_tray sfx:glass');
    ctx.say(t >= hm('21:10') ? 'You put the tray down on the carpet, close up against the door, with the glass in the middle of its paper lace.\n{@lisle}“Leave it outside, would you, dear?” says Miss Lisle’s voice, not at all sleepily. “I only rang this minute. How did you know?”' : 'You put the tray down on the carpet, close up against the door of Room 12, with the glass in the middle of its paper lace. She will not ring for it until ten past nine. It is going to be the quickest service she has ever had.');
  }
  // Tonight’s page, as far as it has got.
  function tonightsLog(ctx) {
    var St = ctx.S, f = St.flags, t = now(St), L = ['TUESDAY, DECEMBER 31, 1929.'], free = freeLisle(St);
    var row = function (at, text, ok) { if (ok !== false && t >= hm(at)) L.push(text); };
    row('19:00', '6:40. Dr. Stroud, 1 to 3.');
    row('19:00', '6:50. Miss Lisle, 3 to 1. Said it was a pity.');
    row('19:25', '7:20. Dr. Stroud, 3 to 1.', !f.al_stroud);
    row('20:10', '8:05. Mr. Thorne, 1 to 3. View.', !f.al_thorne);
    row('20:20', '8:20. Mr. Thorne, 3 to 1. Did not say what of.', !f.al_thorne);
    row('21:15', '9:10. Miss Lisle, 1 to 3. Early night.', !f.al_lisle);
    row('21:55', '9:50. Everybody, both ways. Did not count.', !!f.n_named);
    row('22:05', '10:05. Madame, 1 to 3.' + (!told(St) ? ' She wants the lantern herself tonight. The last one should be hers.' : ''), !f.n_named && !f.al_leonie);
    row('22:50', '10:45. Madame, 3 to 1.', !f.n_named && !f.al_leonie);
    ctx.say('A ruled page, half full, in Abel’s handwriting:\n' + L.join('\n'));
    if (t >= hm('20:10') && !f.al_thorne) ctx.clue('onetothree');
    if (t >= hm('21:15') && !f.al_lisle) ctx.clue('lift910');
    if (t >= hm('22:00') && free && !f.n_plan) { if (!St.clues.neverdown) ctx.say('You run your finger down it for Miss Lisle. Up, at ten past nine. You run it down again. There is no line that brings her back, and she is in the lounge.'); ctx.clue('neverdown'); }
    if (t >= hm('22:05') && quiet(St) && !told(St)) ctx.clue('swap');
  }

  // ------------------------------------------------ the light behind the dial
  var LIGHT_ALONE = 'You pull the cloth.\nThe light goes up, and along, and up, and the whole dial comes on, and there she is on the other side of it, twelve feet high, on her knees, with a wrench. It is as plain as print. And there is nobody on the terrace to read it.\nThe shadow looks round. It gets up, and dusts its knees, and comes in out of the cold.\n@lisle: What a very bright light, dear,\nsays Miss Lisle.\n@lisle: I thought I heard that poor old rail creak, and I came up to see to it. I’m so glad that somebody else was awake.\nThe wrench is in the bag and the bag is on her shoulder before you have thought of a single thing to say. It is your word against hers. You are the night clerk, and you have been here since seven.';
  var THE_LIGHT = 'You pull the cloth.\nThe light goes up from the workbench, and along, and up again, and the whole dial comes on like a door being opened. There she is, on the other side of the glass, on her knees: the shawl crossed over behind, the small square hands, the wrench. She is as big as a house.\nForty feet down somebody screams. It is Bastien.\nAnd then a voice comes up, quite clear, in all that snow.\n@leonie: Come down, Miss Lisle.\nThe shadow gets up. It dusts its knees. It stands for a moment with its head on one side, like a person who has been asked something rather personal. Then the little glass door opens, and Amity Lisle comes in out of the cold with snow on her slippers. She looks at the lamp, and the three trays, and you.\n@lisle: Well,\nshe says.\n@lisle: You do look at people, don’t you?\nShe holds out the wrench to you by the handle, as one hands in an umbrella. Then she goes down the stair in front of you, one step at a time, holding on to the banister, in case there should still be anybody who believes in it.';
  var GONE_COLD = '@leonie: It is ten below, clerk,\nsays Leonie Auberon at last.\n@leonie: If nobody is going to say anything, I am going in.\n@lisle: I heard the poor old rail creak, dear, so I went up to see to it. I didn’t like to trouble Mr. Finch.\nShe looks very small. They look at her wet slippers, and at one another, and you see them all begin to want to believe it. It is New Year’s Eve, and she is such an old lady. One by one they go in, and somebody gives her an arm.\nYou are left in the snow with a wrench. It will have to be another evening.';

  var GONE_IN = 'You hear the front doors, and a great deal of stamping. They have waited for somebody to come and tell them what it was that they saw. It is ten below, and nobody has.\nSo Miss Lisle has told them. She had heard the poor old rail creak, and had gone up to see to it, so as not to trouble Mr. Finch. They have looked at her wet slippers, and at one another, and they have all begun to want to believe it. It is New Year’s Eve, and she is such an old lady. Somebody has given her an arm.\nYou have a wrench, and nobody to show it to. It will have to be another evening.';

  // ------------------------------------------------ midnight
  // One: the first time, on the terrace. The turn of the whole story; told once.
  var PRELUDE = 'The snow has stopped. Four people are standing about in it with champagne, stamping, with their faces turned up to the clock. Mr. Thorne has the contract out. Dr. Stroud has his hands under his arms. Nobody seems to know where Madame is, or the singer.\nForty feet up a little door opens beside the six, and a lantern comes out on to the gallery.\n@bastien: Ah! Mr. Finch!\n@stroud: Good old Finch. You could set your watch by him.\nThe lantern comes along the rail, and whoever is carrying it walks into the light of the dial.\n@lisle: That isn’t Mr. Finch,\nsays Miss Lisle.';
  var FIRST_FALL = [
    'It is somebody small, in slate blue, with a very straight back.\n@bastien: Madame?\nLeonie Auberon does not wave. She comes to the middle of the rail, under the six, and holds the lantern out over the edge, and leans after it. She is looking along the terrace, from face to face, as if she were expecting somebody.\nAt two minutes to twelve the rail comes away.\nIt makes hardly any noise about it. The lantern goes on burning all the way down.',
    'Nobody speaks. Mr. Thorne has put one hand out in front of him, as you would to stop a cab. Dr. Stroud is running, and falls, and gets up, and runs.\nAnd over your head the great clock of the Meridian begins to strike.\nOne. Two. Three. You count, because there is nothing else that you know how to do.\nAt the fourth stroke you notice that the snow is going up.',
    'Five. Six. It goes up past your face, quite slowly, every flake to wherever it came from. At the seventh the champagne climbs out of the glasses and back into the bottle, and the cork jumps up off the flagstones to meet it. Eight. At the ninth something goes past you with a light in it, going upward, still burning.\nTen. You are walking backward. You are doing it rather well.\nEleven.',
    'Twelve.\nYou are standing on the doormat inside the front doors of the Hotel Meridian, with snow on your shoulders and your bag in your hand.\nIt is seven o’clock.'
  ];
  // What you see of it from then on, on the terrace, in turn.
  var FALLS = [
    'You watch it this time, which is worse. The lantern comes out. The small straight figure leans, and looks along the terrace from face to face. “That isn’t Mr. Finch,” says Miss Lisle.\nAt two minutes to twelve the rail comes away.\nThen the clock, and the snow going up, and the cork jumping to the bottle. At the ninth stroke you shut your eyes, for the lantern.',
    'You do not look up. You look at Miss Lisle, who is looking up. She has her glass in both hands, like a child with a mug of milk. You see her lips make the words. Behind you, at two minutes to twelve, there is the sound.\nTwelve strokes. The snow goes home.',
    'You have stopped counting the strokes. You count people. Mr. Thorne, with his hand out. Dr. Stroud, running. Bastien, putting down his tray first, and hating himself for it. The snow goes up between them.',
    'It takes no time at all, once you know it. The lantern, the lean, the rail. And then the clock, which is very patient with you.',
    'She looks along the faces. She always looks at yours, and always goes on to the next. Then the rail, and then the clock.'
  ];
  var WORKS_FALL = [
    'Abel has not gone down. He is at the little glass door with his palm flat on it, watching the lantern go along.\nThe lantern goes out of sight. That is all that you see of it, from here. He makes a sound, not a loud one, and turns round.\nHe comes past you as if you were furniture. He feels in his vest for a key that he has given away, and takes his penknife to the latch, and the clock case swings open. He stands and reads his own chalk, with his lips moving. IF SHE FALLS WIND IT BACK. Then he takes three small wheels down off the inside of the door, and hangs them up in the works, one, two, three, without looking. The smallest one he leaves on its hook.\nThe great clock has begun to strike. He turns the crank once for every stroke, and at every turn the big brass wheel groans, and goes a little the other way, and outside the glass the snow is going up.\nAt the eleventh he slows down, like a man who has come into a room and cannot think what for.\n@abel: Who was it that fell?\nhe says.\nYou tell him.\n@abel: Is that the lady in the office?\nsays Abel Finch, and turns it once more.',
    'Abel reads the chalk. He hangs up three small wheels, and leaves the smallest, and turns the crank, once for every stroke.\n“Who was it that fell?” he says, at the eleventh. You tell him again. You try to make it sound as if it were the first time.',
    'You hold the door of the case open for him, so that he can see the chalk. He thanks you. He is always so polite about it. Three wheels, twelve turns.\n“Who was it that fell?”',
    '“Who was it that fell?” says Abel, at the eleventh. You had the answer ready. It is a thing that one can get good at, it appears. He turns it once more.'
  ];
  var GALLERY_FALL = 'She does not hear you until you are beside her.\n@leonie: I said on the terrace, clerk.\nShe has the lantern out at arm’s length, and she is looking along the faces.\n@leonie: Do you see anybody in green?\nYou have hold of her sleeve. You have it in both hands. It is good strong cloth, with cream lace at the cuff, and you have never in your life held on to anything so hard.\nThe rail goes. You are left with the lace.\nBehind you, in the works, somebody has begun to turn a crank.';
  var LOBBY_FALL = [
    'Ottilie Marchetti is under the tall clock. You are looking at her, and she is looking at the stairs, when everybody out on the terrace stops talking at once.\n@ottilie: What was that?\nThe tall clock begins to strike, and so does the other one, over your heads. Behind the glass doors the snow is going up.',
    'Out on the terrace they all stop talking at once. “What was that?” says Ottilie, under the tall clock, as she always does. You have never yet found an answer that you could give her in twelve strokes.',
    'You have taken to ruling lines in the register, to have something to look at. You have got as far as February when it goes quiet on the terrace. The clock strikes, and the line that you are ruling goes back into the pen.',
    '“What was that?” says Ottilie. You tell her that it was the New Year coming in. It is not even a lie. Then the tall clock begins to strike.',
    'You put your hands over your ears this time, and hear it just as well. Twelve strokes. On the glass of the front doors the snow is going up.'
  ];
  var ELSEWHERE_FALL = [
    'You are not there to see it. You hear the whole of the terrace stop talking at once, through two walls and a curtain, and that is quite enough.\nThen the clock begins to strike. You watch your own hand on the back of a chair, and at the fourth stroke the dust you have wiped off it is there again.',
    'You sit it out, indoors, with your back to the window. It does not help. You know the exact length of that silence by now. Twelve strokes.',
    'There is a crack in the ceiling here that you had not noticed before. You notice it very thoroughly, from two minutes to twelve until the last stroke.',
    'This time you were busy, and it takes you by surprise, and that is worse. The silence; and then the clock.',
    'It is only a silence, and then a clock. You have been a coward, this evening, and you say so to yourself, on the way back to the doormat.'
  ];
  // Somebody who remembers will have tried to stop her. She has never been stoppable.
  var HELPLESS = {
    thorne: 'Mr. Thorne had locked the tower stair at eleven, and put the key in his mouth, where the cigar goes. It is her hotel. She had another.',
    bastien: 'Bastien told her. He told her at dinner, and at ten o’clock, and at half past eleven on his knees. “Get up, Bastien,” she said.',
    stroud: 'Dr. Stroud asked for her pulse at a quarter to twelve, and did not give the wrist back. She went up with the marks of his fingers on it.'
  };
  var RUN = 'You are on the stairs before you know that you have moved.\nThere is nobody in the clock works. The case is shut. The wheels are on their hooks and the crank is folded flat, because the man who does this is the one who has fallen.\nThe great clock begins to strike.\nYou have the key. You have had it since seven o’clock. That must be what it was for.';
  var ABEL_FALLS = {
    lobby: 'They are still standing there, holding on to one another by a piece of paper, when everybody out on the terrace stops talking at once.\nLeonie looks up, and not at the tall clock.\n@leonie: Abel,\nshe says.',
    terrace: 'The lantern comes out, and this time whoever is carrying it has a cap on, and red mittens. He goes along to the middle, to the place where the paint is worn, and puts both his elbows down on the rail, as he has done forty times.\n@lisle: There he is, dear,\nsays Miss Lisle.\nYou shout. He looks down to see who it is, and leans out a little, to see better.\nThe lantern goes on burning all the way down.',
    works: 'He has the lantern lit, and the red mittens on. You tell him not to. He listens to every word of it with his head on one side.\n@abel: I’ve never missed,\nhe says, quite kindly, and goes out, and shuts the little door after him to keep your warm in.\nYou have it open again, and one foot on the grating, when the rail goes.',
    gallery: 'He is surprised to find you out there.\n@abel: Mind yourself. It’s slippery,\nhe says, and moves you along by the shoulders, away from the middle, to where it is safe. Then he puts his elbows down in his own place.',
    other: 'Out on the terrace they stop talking, all at once. You had been listening for it. You had thought that this time you would not hear it.'
  };
  var THE_SHAFT = 'Twelve strokes, and nobody falls.\nThe dial hangs there with nobody in front of it. Down in Corliss they are ringing everything that will ring, and somebody lets off a gun. On the terrace people kiss each other who have not spoken since October.{who}\nAt one minute past they all go in, to say good night to the hotel. Abel goes ahead of them to bring the car round. You hear him put back the gate on the ground floor. He does not look; in forty years he has never had to look. The car is always there, because he is the one who leaves it there.\nSomebody has sent it up to three.\nThe shaft goes down as well as up: two floors, to the boilers.\nMiss Lisle is standing beside the tall clock with a cup of hot milk.\n@lisle: Oh, the poor man,\nshe says.\nShe had thought of something else.';
  // Once she knows that the elevator will not do either.
  var SHAFTS = [
    'Twelve strokes, and nobody falls.\nThere is a chair across the elevator gate, this time, and somebody sitting on it. On the terrace they are kissing one another. At one minute past twelve you look round for Abel, to tell him that he may go to bed.\nHe had gone up to bring down the tray from outside Room 12, because there was nobody else left to do it. There was half a glass of sherry on it. He is a man who cannot bear to see a thing wasted.\nMiss Lisle is standing beside the tall clock with a cup of hot milk.\n@lisle: Oh, the poor man,\nshe says.',
    'Twelve strokes, and nobody falls. You have a guard on the elevator, and another on the sherry. And at some time between midnight and one minute past, in a house with every door watched, she finds something else. She has had twenty years of sitting still to think of things in.\n“Oh, the poor man,” says Miss Lisle.\nIt is no good stopping her. She will have to be seen.'
  ];
  var TOO_LATE = 'You are on the stairs before you know that you have moved. It has struck already. You have no idea whether it will take it, now. The wheels are on their hooks, and the crank is folded flat, and there is nobody to turn it but you.';
  // the stairs again, on every evening but the first
  var RUN_AGAIN = 'You know the stairs by now. You are at the crank before the second stroke.';
  var ABEL_AGAIN = [
    'The lantern comes out, with a cap over it, and red mittens under it. He has never missed. You have told him so many things by now, and he has listened to every one of them with his head on one side.\nThe rail goes.',
    'You hear the terrace go quiet. That is Abel, putting down both his elbows.'
  ];
  function whoFalls(St) {
    if (St.flags.al_leonie || St.flags.n_railfix) return 'shaft';
    return told(St) ? 'abel' : 'leonie';
  }
  function midnight(ctx) {
    var St = ctx.S, who = whoFalls(St), room = St.p.A.room, l = n0(St, 'loops'), a = helper(St), at = function (list, key) { var n = n0(St, key); St.counts[key] = n + 1; return list[n < list.length ? n : 1 + (n - 1) % (list.length - 1)]; };
    St.p.A.talking = null; St.p.A.watching = null;
    if (who === 'leonie') {
      St.flags.k_fall = 1;
      if (l === 0) { FIRST_FALL.forEach(function (t, i) { ctx.say(t); ctx.act(['sfx:whoosh', 'sfx:clock', 'sfx:rewind', 'sfx:bell'][i]); }); ctx.clue('notfinch'); newEvening(ctx, 'abel'); return; }
      if (a && HELPLESS[a] && !n0(St, 'running')) ctx.say(HELPLESS[a]);
      if (room === 'works') { ctx.act('clue:abelwinds clue:price'); ctx.say(at(WORKS_FALL, 'f_works')); }
      else if (room === 'gallery') ctx.say(GALLERY_FALL);
      else if (room === 'lobby') ctx.say(at(LOBBY_FALL, 'f_lobby'));
      else if (room === 'terrace') { ctx.clue('notfinch'); ctx.say(at(FALLS, 'f_terrace')); }
      else ctx.say(at(ELSEWHERE_FALL, 'f_other'));
      ctx.act('sfx:clock');
      newEvening(ctx, 'abel');
      return;
    }
    if (who === 'abel') {
      if (!St.counts['f_abel_' + room] || room === 'gallery') ctx.say(room === 'lobby' && !St.flags.n_met ? ABEL_FALLS.other : ABEL_FALLS[room] || ABEL_FALLS.other);
      else ctx.say(ABEL_AGAIN[room === 'terrace' || room === 'works' ? 0 : 1]);
      St.counts['f_abel_' + room] = 1;
      ctx.act('sfx:whoosh clue:tookabel set:n_abelfell');
      ctx.say(St.solved.nightspring ? RUN_AGAIN : RUN);
    } else {
      l = n0(St, 'f_shaft'); St.counts.f_shaft = l + 1;
      if (l) ctx.say(SHAFTS[Math.min(l, SHAFTS.length) - 1]);
      else ctx.say(THE_SHAFT.replace('{who}', St.flags.al_leonie || St.flags.al_ottilie ? ' Leonie Auberon has her arm through Ottilie Marchetti’s, and neither of them seems to know whose idea it was.' : ''));
      if (St.flags.al_leonie) ctx.clue('met');
      ctx.act('sfx:whoosh clue:shaft set:n_abelfell');
      ctx.say(St.solved.nightspring && l ? RUN_AGAIN : TOO_LATE);
    }
    ctx.act('sfx:clock set:n_wind go:works');
    if (St.solved.nightspring) windBack(ctx, false); else ctx.act('puzzle:nightspring');
  }
  // The clerk turns the crank, and it costs the clerk.
  var CHARGES = [
    'You had been thinking of a door, a moment ago: the front door of the house where you grew up. You had your hand on it. You can still remember the step, and the bell, and how cold the key was. You cannot remember what color it was.\nYou try red. You try green. It is gone, and it is not coming back.\nSo that is what he has been paying. He has paid it two hundred times.',
    'This time it takes what your grandfather used to say when he shut his pocketknife. You remember the knife.',
    'It takes the name of the dog. You remember all the rest of the dog.',
    'It takes whoever it was that taught you to tie your shoes. You look down. They are tied.',
    'It takes the tune that your mother used to hum while she was counting change.',
    'It takes something. You feel for the place with your tongue, as you would for a tooth. You will never know what was there. It must be like that for him all the time.'
  ];
  function windBack(ctx, first) {
    var St = ctx.S, n = n0(St, 'mine');
    ctx.act('sfx:clock');
    ctx.say(first ? 'The crank catches. You feel the whole weight of the evening come on to it, like a bucket coming up a well.\nDON’T STOP TO THINK, he has written, so you do not. One. Two. The great wheel groans, and goes a little the other way. At the fourth turn the snow outside the glass is going up. At the ninth a lantern goes past, still burning. Your arms are shaking. Eleven. Twelve.\nAnd then it makes its charge.\n' + CHARGES[0]
      : 'Three wheels, off their hooks and on to their pegs. The crank. You do not stop to think. Twelve turns, and the snow goes up past the glass.\n' + CHARGES[Math.min(n, CHARGES.length - 1)]);
    ctx.act('clue:price clue:chalk clue:plate');
    newEvening(ctx, 'you');
  }

  // ------------------------------------------------ if it is Miss Lisle who remembers
  function theHand(ctx) {
    var St = ctx.S, r = St.p.A.room;
    var where = r === 'gallery' || r === 'works' ? 'You have come up here because it is the one place she would not think of. The lamps go out. The little glass door is open, and there is snow blowing in over the sill, and you go to shut it.\nThere is a small hand in the small of your back.\n@lisle: Mind the step, dear.'
      : r === 'terrace' ? 'You have stayed out of doors, with your back to the balustrade, where you can see both the doors. It is a good plan. You have not looked at the balustrade. Somebody has dug the snow out from behind one of the stones.\n@lisle: Lean back, dear. You look tired.'
      : 'You know better than to go anywhere near the stairs. You keep to rooms with other people in them. You keep your back to walls. You do it very well, right up to twenty past nine, when the lamps go out.\nIn the dark a bell rings, for Room 12, and somebody says “Mind the step,” in a voice very like Abel’s. There is a small hand in the small of your back. The elevator gate is open, and the elevator is not there.';
    ctx.say(where);
    ctx.act('sfx:whoosh');
    ctx.say('You catch at something as you go. It is a ribbon. There is a key on the end of it, and the ribbon breaks.');
    delete St.flags.jk_lisle; St.items.jakey = 'A'; St.flags.chalk_anybody = 1;
    newEvening(ctx, 'abel');
    ctx.say('There are two clock keys in your hand. One of them is on a broken lilac ribbon.\nIn the lounge Miss Lisle has her feet on her footstool, and when you look round the door at her she says, “Are you the new night clerk, dear? You look so young.” She does not know. She has not the least idea. You go back to your desk and hold on to the edge of it.');
  }
  var THE_PUSH = 'You are out on the gallery, in the dark, being clever.\nBehind you the little door clicks shut. You turn your head, and there is nobody at the height where you had expected somebody.\nThere is a small hand in the small of your back. It is quite gentle. It is like being helped on to a train.';

  // ------------------------------------------------ the triggers
  function firstTime(St) { return n0(St, 'loops') < 1; }
  S.triggers = S.triggers.concat([
    // the first evening looks after a new clerk
    { id: 'n_keyafter', if: function (St) { return firstTime(St) && St.items.clockkey !== 'A' && (St.p.A.room !== 'lobby' || now(St) >= hm('19:25')); }, do: 'give:clockkey clue:key sfx:key', say: 'Abel Finch comes after you, quite fast for a man of his age, with something in his hand.\n@abel: You’ve left this.\nIt is the brass key. He puts it in your pocket himself, and pats the pocket.\n@abel: You’ll want it on you.' },
    { id: 'n_gong', if: function (St) { return firstTime(St) && between(St, '19:30', '19:35') && St.p.A.room !== 'ballroom'; }, do: 'sfx:bell go:ballroom', say: 'A gong. It is a very large gong, for seven people. Bastien Corvo looks round the door, sees you, and crooks one white finger.' },
    { id: 'n_steered', if: function (St) { return firstTime(St) && between(St, '23:50', '24:00') && St.p.A.room !== 'terrace'; }, do: 'sfx:fizz go:terrace', say: 'Bastien Corvo puts a tray of champagne into your hands, turns you round by the shoulders, and points you at the front doors.\n@bastien: The terrace. Everybody. Even the boy. Tonight you are the boy.' },
    { id: 'n_prelude', if: function (St) { return firstTime(St) && between(St, '23:55', '24:00') && St.p.A.room === 'terrace'; }, do: 'clue:notfinch', say: PRELUDE },
    { id: 'n_midnight', if: function (St) { return St.ch < 6 && now(St) >= hm('24:00') && !St.flags.n_finale; }, do: midnight },

    // ten past eight: the hotel’s clocks lose their place, and so does the evening
    { id: 'n_jump', if: function (St) { return St.ch < 6 && between(St, '20:10', '20:20') && !St.flags.al_thorne; }, do: function (ctx) {
      var St = ctx.S;
      if (St.p.A.room !== 'works' && !St.clues.tenmin) { St.flags.k_tenminutes = 1; ctx.act('clue:tenmin sfx:tick'); ctx.say('All over the hotel the lamps dip, and come up again. Every clock you can see says twenty past eight. Your own watch says ten past.'); }
      else if (St.p.A.room !== 'works' && !idling(ctx)) ctx.say('The lamps dip, and come up again. It was ten past eight, and now it is twenty past.');
      ctx.act('until:20:20');
    } },

    // twenty past nine, from wherever you happen to be
    { id: 'n_outpantry', if: function (St) { return St.p.A.room === 'pantry' && pantryShut(St) && quiet(St); }, do: 'go:ballroom', say: '@bastien: And now, my friend, I count. It is private.\nYou are on the other side of the door, and the bolt has gone across, before you have quite put down what you were holding.' },
    { id: 'n_outsurgery', if: function (St) { return St.p.A.room === 'surgery' && surgeryShut(St) && quiet(St); }, do: 'go:corridor', say: 'Dr. Stroud comes in with a bowl of ice and finds you there.\n@stroud: Ah. I’m so sorry. I have a patient.\nHe holds the door for you until you have gone through it, and locks it, and you do not see any patient.' },
    { id: 'n_push', if: function (St) { return St.p.A.room === 'gallery' && between(St, '21:20', '21:35') && freeLisle(St) && !St.flags.n_light; }, do: function (ctx) { ctx.act('clue:darkdial set:k_dark'); youFall(ctx, THE_PUSH); } },
    { id: 'n_hid', if: function (St) { return St.p.A.room === 'works' && between(St, '21:20', '21:30') && freeLisle(St) && !St.flags.n_light; }, do: function (ctx) {
      var St = ctx.S;
      ctx.act('clue:darkdial clue:darkfigure set:k_dark sfx:click');
      if (St.flags.n_set) ctx.say('Soft shoes on the stair, two steps at a time. You are behind the clock case with your back against the wall. The switch clicks, and all the bulbs behind the dial go out. She is humming. The little glass door opens, and the cold comes in, and it closes.\nShe is outside, on the gallery, in the dark. Your lamp is on the bench, with a thread of white light all round the hem of its cloth.' + (St.flags.n_plan ? '' : '\nBut there is nobody down on the terrace. There is only you to see it.'));
      else if (St.flags.n_plan) ctx.say('The bulbs go out. Lavender, and soft shoes, and the lullaby, hummed. Out on the gallery the bolts creak.\nDown on the terrace they are all standing in the snow with their faces turned up, as you had asked them to, and there is nothing whatever for them to see. You have not got a light.');
      else if (!St.flags.s_dark) { St.flags.s_dark = 1; ctx.say('You are behind the clock case, among the crates, when all the bulbs behind the dial go out.\nSomebody is in here with you. They have soft shoes, and they are not large. They are humming, under their breath, the same tune that is coming up from the ballroom two floors down. The little glass door opens, and the cold comes in. For as long as it takes to sing a verse, something out there creaks, and stops, and creaks.\nThey come in again a little out of breath. They go by so close that you could touch them. There is a smell of lavender.\nYou do not touch them.'); }
      else ctx.say('The bulbs go out. Lavender, and soft shoes, and the lullaby, hummed. Out on the gallery the bolts creak. You count to a hundred and fifty behind the clock case, and she goes by.');
    } },
    { id: 'n_seedark', if: function (St) { return St.p.A.room === 'terrace' && between(St, '21:20', '21:35') && freeLisle(St) && !St.flags.n_light; }, do: function (ctx) {
      var St = ctx.S, was = !!St.clues.darkdial;
      ctx.act('clue:darkdial set:k_dark sfx:click');
      if (St.flags.n_plan) ctx.say('The dial goes out. “Oh, very good,” says Ottilie, in the dark. Everybody waits for the rest of the surprise. There is no rest of it: the person who was to have pulled the cloth off the lamp is standing here in the snow with them.');
      else ctx.say(was ? 'The dial goes out over your head, as it does at twenty past nine.' : 'Over your head, without a sound, the great clock goes out. One moment there is a moon with numbers on it, and the next there are only stars. The hands must still be going round up there.\nYou look at your watch, for something to look at. By the clocks indoors it would be twenty past nine.');
    } },
    { id: 'n_exchange', if: function (St) { return St.p.A.room === 'lobby' && between(St, '21:25', '21:35') && freeLisle(St) && !St.flags.al_thorne && notOut(St); }, do: function (ctx) {
      var St = ctx.S, was = St.clues.darkdial && St.clues.callslip;
      ctx.act('clue:darkdial set:k_dark sfx:bell');
      if (was) { if (!idling(ctx)) ctx.say('Mr. Thorne hangs up. The telephone rings again under his hand. It is Pearl, about the clock. You could tell her when it will come back.'); return; }
      ctx.act('clue:callslip set:k_call');
      ctx.say('Mr. Thorne hangs up, and goes away to the bar without looking at you. The telephone rings before it has stopped swinging.\n“Meridian? Corliss Exchange. Pearl. Harbor 4117, four dollars and twenty cents: on at five to nine, off at a quarter past, by our clock. We set ours by the railroad; yours is ten minutes fast. And it’s gone out! Twenty past nine by it, and then nothing, like a hat put over it. I’ve had forty calls. People down here can’t see to be in a hurry.”');
    } },
    { id: 'n_caught12', if: function (St) { return St.p.A.room === 'room12' && now(St) >= hm('21:15') && !door12(St); }, do: 'go:corridor sfx:door', say: 'A step on the carpet, quick and flat. You have time to put down what you are holding.\nThe door opens, and there is Miss Lisle, a little pink, with snow on the hem of her dress and one hand going out for the cane.\n@lisle: You’ve brought my sherry in,\nshe says.\n@lisle: How kind. I must have dropped off.\nShe holds the door for you. She is looking past you, at the trunk, and at how far down the lid is. The latch clicks.' },

    // the right night, and what can go wrong with it
    { id: 'n_ally_out', if: function (St) { return St.p.A.room !== 'terrace' && St.p.A.room !== 'works' && St.p.A.room !== 'corridor' && now(St) >= hm('21:10') && out(St) && !St.flags.n_light; }, do: function (ctx) {
      var a = helper(ctx.S);
      ctx.say({ leonie: '“Everybody out,” you hear, from the ballroom, in a voice that has launched sixty porters. “It is a surprise. Bring a coat.”', thorne: 'The fire bell goes off, all over the building, like a tray of knives. “Out,” somebody is saying. “Terrace. Drill. Out.”', bastien: 'Bastien Corvo goes by at the head of a procession, with a tray at the level of his ear. Nobody has asked where they are going.', stroud: '“Deep breaths,” Dr. Stroud is saying, somewhere ahead. “Doctor’s orders. You’ll feel the benefit.” There is a sound of coats.', ottilie: 'The piano stops. “The rest of it’s outside,” you hear Ottilie call. “For the acoustics!”' }[a] || 'Everybody is going out on the terrace.');
      ctx.say('The house empties itself on to the terrace. That leaves one person indoors, who has gone up to bed. And you.');
    } },
    { id: 'n_gonecold', if: function (St) { return !!St.flags.n_light && !St.flags.n_named && now(St) >= hm('22:25'); }, do: function (ctx) { ctx.act('set:n_lost'); ctx.say(ctx.S.p.A.room === 'terrace' ? GONE_COLD : GONE_IN); } },
    { id: 'n_lisleday', if: function (St) { return !!St.flags.al_lisle && now(St) >= hm('21:20'); }, do: theHand },
    { id: 'n_lastclimb', if: function (St) { return !!St.flags.n_named && !St.flags.n_finale && now(St) >= hm('23:50'); }, do: finale }
  ]);

  // ------------------------------------------------ what you have put together, without being told
  function theory(pid, cond, say) { S.triggers.push({ id: 't_' + pid, if: cond, do: 'theory:' + pid, say: say }); }
  theory('accident', 'clue:rail_sound clue:rail_loose clue:nowrench', 'A rail that is sound at nine and loose at half past. Two bolts, undone. A tool gone from its place. You have been trying not to put these next to one another. You find that you could put it into words.');
  theory('alibi', 'solved:accident clue:w_ottilie clue:w_abel clue:w_thorne clue:w_bastien clue:w_stroud clue:w_lisle clue:darkdial clue:lift910', 'That is everybody. Seven people, half an hour, and what each of them says about the rest. If you ruled it all out on a sheet of hotel paper, somebody would have to be left over.');
  theory('y1909', function (St) { var c = St.clues; return !!(c.log1909 && c.certificate && c.stiff && c.settlement && (c.reel || c.breath)); }, 'A cold hand in an elevator. A pair of stiff knees. A sum of money with a date on it. You have the whole of that evening now, twenty years old tonight, and it only wants saying.');
  theory('tonight', function (St) { var c = St.clues; return !!(St.solved.y1909 && (c.tookabel || c.shaft) && c.nocane && c.letter); }, 'So that was 1909. And on Thursday a young lady with a pencil is coming, to ask an old man what he remembers. You know now who the rail was meant for. You could say why.');
  theory('loop', 'clue:ownhand clue:chalk clue:forgetting clue:price', 'The chalk, the crank, a brass plate that talks about a charge; an old man who says the same thing to you every evening at seven, with a little less in it. You think that you could explain this to somebody, if there were anybody who would remember it.');

  // ------------------------------------------------ naming her
  function named(ctx) {
    var St = ctx.S, a = St.accuse.A || {}, right = a.who === 'lisle' && a.how === 'wrench' && a.why === 'log';
    if (!right) {
      delete St.accuse.A; delete St.pf.A.accused;
      if (a.who !== 'lisle') ctx.say('You say the name. There is a short silence. Everybody looks at ' + S.npcs[a.who].name + ', and then, one after another, at Miss Lisle, who is standing in a foot of snow in felt slippers with rust on her hands.\n@leonie: Take a breath, clerk,\nsays Leonie Auberon.\n@leonie: And begin again.');
      else if (a.how !== 'wrench') ctx.say('@abel: No,\nsays Abel Finch, slowly.\n@abel: No, that’s my wrench you’ve got there.\nEverybody looks at your hand. You had forgotten that you were holding it. You will have to begin again.');
      else ctx.say({
        room: '@lisle: For a room, dear?\nsays Miss Lisle. She sounds almost relieved.\n@lisle: I have been to see the boarding house. It’s perfectly nice.\nAnd nobody goes about killing the elevator man to stop a sale. You will have to do better. Why him?',
        sale: '@thorne: The hotel? Her?\nsays Mr. Thorne.\n@thorne: I’ve seen the books. Nobody’d push a man off a roof for it.\nHe sounds as though he wished it were otherwise. You will have to begin again. Why Abel?',
        silver: '@bastien: The silver,\nsays Bastien Corvo, looking straight in front of him,\n@bastien: is nothing to do with Miss Lisle.\nSomebody coughs. You will have to begin again. Why Abel?',
        child: 'Ottilie Marchetti makes a small sound. Miss Lisle only looks puzzled.\n@lisle: Whatever has that to do with me, dear?\nNothing. You will have to begin again. Why Abel? What did he have that she was afraid of?'
      }[a.why] || '@leonie: That is not a reason, clerk. That is a noise. Begin again.');
      return;
    }
    St.flags.n_named = 1;
    ctx.act('sfx:reveal');
    ctx.say('You tell them. It does not take long. You have had a good many evenings to get it into the right order.\nYou tell them about a rail that was sound at nine, and a song, and a clock that went dark, and an old lady who has not climbed a stair since 1921. You tell them what is in a tin trunk in Room 12. And then you tell them about a ball.\n“You took her hand,” you say to Abel. “In the elevator. December 31, 1909, at ten to nine. You wrote it down. Hands like ice. She had been dead since before dinner.”\nIt is quiet enough to hear the snow settle.\n@abel: I said good night to her,\nsays Abel Finch.');
    ctx.say('Miss Lisle has been listening with her head on one side. She looks from one of them to the next, brightly, along the row. She stops at Leonie, as one lady speaking to another.\n@lisle: Twelve years I read aloud to that woman,\nshe says.\n@lisle: And she was six hours short.\nNobody seems to have anything to say to that.\n@lisle: You none of you noticed, you know. Two hundred people. I have never got over it. I could have done anything.\n@leonie: Bastien,\nsays Leonie Auberon.\n@leonie: Miss Lisle will sit in the pantry, where it is warm. She is not to be left by herself, and she is not to be given a knife.\n@bastien: Madame, there is not a knife in the house that would cut.\n@leonie: I know there is not. We will not discuss it now.\nThey go in. Dr. Stroud gives Miss Lisle his arm, out of habit, and then looks at it. On the steps Leonie turns round.\n@leonie: You have a wrench there, clerk,\nshe says.\n@leonie: I believe that you know what it is for.');
    // “They go in,” it says: that is enough, without a line for each of them
    St.p.A.talking = null; St.p.A.watching = null;
    if (ctx.g._npcSnapshot) ctx.npcNow = ctx.g._npcSnapshot();
  }

  // ------------------------------------------------ ten to twelve, on the right night
  var THE_PLATE = 'Ottilie has put her head inside the case, to see how it is done.\n@ottilie: “One evening, to be returned,”\nshe reads, off the brass plate.\n@ottilie: Returned to whom?\nNobody knows. Abel has only ever turned that crank to the left. It has not occurred to anybody, until now, to wonder what it does if you turn it to the right.';
  function finale(ctx) {
    var St = ctx.S, knew = told(St), a = helper(St);
    St.flags.n_finale = 1; St.flags.n_case = 1;
    St.p.A.talking = null; St.p.A.watching = null;
    ctx.say((St.p.A.room === 'works' ? 'Ten to twelve.' : 'At ten to twelve you go up to the clock works.') + ' It is where the evening ends, one way or another. You find that you are not the only person who has thought so.');
    if (St.p.A.room !== 'works') ctx.act('go:works');
    if (!St.flags.n_railfix) { St.flags.n_railfix = 1; if (St.items.wrench === 'A') St.items.wrench = null; ctx.say('Abel Finch comes in off the gallery, with snow on his cap and his own big wrench under his arm. He holds out his hand for the lantern, looks at it, and hangs it up again.\n@abel: Two turns each,\nhe says.\n@abel: It’s as sound as a ship.'); }
    else ctx.say('Abel Finch is there with the lantern lit. He has been out to try the rail, and has leaned on it, and has come in again.\n@abel: As sound as a ship,\nhe says.');
    if (knew) ctx.say('Leonie Auberon comes up the last of the stairs with her skirt in one hand. She has her other arm through Ottilie Marchetti’s, and is holding it rather as if somebody had told her that it might be taken away.\n@ottilie: We’ve been comparing noses,\nsays Ottilie.');
    else if (!St.solved.silhouette && !St.clues.met && !St.clues.twoclocks) ctx.say('Leonie Auberon comes up the last of the stairs with her skirt in one hand. A little behind her, out of breath, with a green pocketbook held against her chest, comes the singer, who has been standing under a clock in the lobby, and got tired of it.\n@ottilie: I put a note under your door,\nsays Ottilie Marchetti.\n@ottilie: I ought to have signed it with my own name. Only I haven’t got one that you’d know. I’ve got a paper baby, and I’ve got Minnow.\nIt is quite a long time before anybody moves. Then Leonie Auberon puts out one finger, and touches her on the cheek, very lightly, where there would once have been a curl.\n@leonie: You have grown,\nshe says.');
    else ctx.say('Leonie Auberon comes up the last of the stairs with her skirt in one hand. A little behind her, out of breath, with a green pocketbook held against her chest, comes the singer, who has been standing under a clock in the lobby, and got tired of it.\nThere is one thing that you have not told anybody yet. You had thought of a good many ways to do it.\n“Madame,” you say. “This is Minnow.”\nIt is quite a long time before anybody moves. Then Leonie Auberon puts out one finger, and touches Ottilie on the cheek, very lightly, where there would once have been a curl.\n@leonie: You have grown,\nshe says.');
    ctx.say('The clock case is standing open. You left it so. Leonie sees the chalk, all of it, the neat white fives from top to bottom of the door, and over them the printing. She reads it. She reads it again.\n@leonie: “If she falls,”\nshe says.\n@leonie: Who is she, Abel?\nHe looks at it for a long time.\n@abel: I couldn’t tell you, ma’am,\nsays Abel Finch.\n@abel: It’s my writing. I expect I knew when I wrote it.');
    if (!St.solved.loop) { ctx.act('theory:loop puzzle:loop'); ctx.say('They are all looking at you. There are ten minutes left, and somebody will have to explain.'); }
    else { ctx.say('They are all looking at you. You explain it. You have had it ready for some time, and never anybody to tell. When you come to the part about the charge, Leonie Auberon turns away and looks very hard at a perfectly ordinary wheel.'); ctx.say(THE_PLATE); }
  }

  // ------------------------------------------------ each evening’s first words, when a chapter turns
  S.chapters[0].intro = 'New Year’s Eve, 1929. Three feet of snow, and more coming.\nThe agency said: one night, twelve dollars, paid in advance. Wear your own watch. They did not say what had become of the last clerk.\nThe Hotel Meridian stands on its hill over Corliss with every lamp lit and nobody at the desk. At midnight it closes for good. Over your head, as you wipe your feet, a very large clock begins to strike seven.';
  S.chapters[2].intro = 'So it was done between one song and the next. Somebody went up two flights with a wrench while the rest of the house was being sung to, and came down again, and was charming about the weather.\nYou know what was done, and very nearly when. There were seven people at that table. You carried their plates.';
  S.chapters[3].intro = 'You know who. It has not done you any good. She is an old lady with a cane, and she has a cushion that people bring her, and you are the night clerk.\nAnd it does not make sense. In forty years Leonie Auberon had never once set foot on that gallery at midnight. Something sent her up there, and something made her lean.';
  S.chapters[4].intro = 'It was never meant for Leonie. She only got in the way of it.\nIt was meant for a man with a lantern, who has not an enemy in the world, and who runs an elevator, and writes things down.';
  S.chapters[5].intro = 'You know who, and when, and why. You have known it for the whole length of an evening. And you have learned what it is worth, the word of a night clerk who came in at seven.\nThey would have to see it. All of them, at the same moment, with their faces turned the right way.\nYou will need some light. And you will need somebody who remembers.';

  // ================================================================ WHAT TO DO NEXT
  // One table for both the goals and the hints. Each step: ch, the chapter it opens in; if, what else has
  // to be so; done; text, the goal; tiers, the three hints. from and to, the hours it can be done between;
  // at, the room it is done in (it takes five minutes to get there). now: the third hint when the hour has
  // already come. how: [[when, third hint], …], where it depends on where you have got to. ask: somebody has
  // to be asked something; which room to go to is worked out. own: 1 leaves the notes with its chapter.
  // A hint is about the first open step that can be done now, then one to wait for, then one that is
  // over for this evening and comes round again on the next.
  var ANYKEY = 'jk_leonie|jk_ottilie|jk_stroud|jk_bastien|jk_thorne';
  var ANYALLY = 'al_leonie|al_ottilie|al_stroud|al_bastien|al_thorne';
  function T(m) { return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + m % 60).slice(-2); }
  function less(h, m) { return T(hm(h) - m); }
  // Where somebody is, and from when till when: [from, to, room], worked out from the table that moves them.
  function hoursOf(who, o) {
    var out = [], last = null, f = o.flags || {};
    for (var t = hm(o.from || '19:00'); t < hm(o.to || '24:00'); t += 5) {
      var St = { ch: 5, flags: f, clues: {}, counts: {}, solved: {}, tick: (t - 1140) / 5, chTick: 0, p: { A: {} } }, r = WHERE[who](St, t, f);
      if (o.only && o.only.indexOf(r) < 0) r = null;
      if ((o.not || []).some(function (n) { return t >= hm(n[0]) && t < hm(n[1]); })) r = null;
      if (last && last[2] === r) last[1] = T(t + 5); else { last = [T(t), T(t + 5), r]; if (r) out.push(last); }
    }
    return out;
  }
  function flag(f) { var o = {}; o[f] = 1; return o; }
  var DINNER = ['19:30', '20:05'], SONGS = ['20:50', '21:40'], ERRAND = ['22:30', '22:35'], QUARREL = ['20:30', '20:50'];
  function plan(who, to) { return { who: who, about: 'everybody out on the terrace', flags: flag('al_' + who), to: to, not: [DINNER].concat(who === 'leonie' ? [QUARREL] : []) }; }
  function past920(who, from, not) { return { who: who, about: 'twenty past nine', from: from, not: not }; }
  // Julius’s drawer: a hatpin, the first time, and Leonie somewhere else
  function drawer(when) {
    var w = when ? when + ' ' : '', it = '*go to the office*, then *open drawer*', out = [
      [w + '!solved:drawer !has:hatpin in:lobby', '*Search lost-and-found box*. Then, when Leonie is out of the office, ' + it],
      [w + '!solved:drawer !has:hatpin', '*go to the lobby*, *search lost-and-found box*. Then, when Leonie is out of the office, ' + it]];
    hoursOf('leonie', { only: ['office'] }).forEach(function (h, i, all) {
      out.push([w + 'clock>=' + (i ? less(h[0], 5) : h[0]) + ' clock<' + less(h[1], 5), '*wait until ' + sayHour(h[1]) + '*, when Leonie is out of the office, ' + it]);
      out.push([w + 'in:office clock>=' + less(h[1], 5) + ' clock<' + h[1], '*wait until ' + sayHour(h[1]) + '*, when Leonie is out of the office, then *open drawer*']);
    });
    return out.concat([[w + 'in:office', '*Open drawer*'], [w.trim(), it]]);
  }
  var PAST = { 5: 'five past', 10: 'ten past', 15: 'quarter past', 20: 'twenty past', 30: 'half past' }, TO = { 40: 'twenty to', 45: 'quarter to', 50: 'ten to', 55: 'five to' }, HOUR = { 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten', 11: 'eleven', 12: 'twelve' };
  function sayHour(h) { var m = hm(h) % 60, n = Math.floor(hm(h) / 60) - 12; return !m ? (n === 12 ? 'midnight' : HOUR[n]) : PAST[m] ? PAST[m] + ' ' + HOUR[n] : TO[m] ? TO[m] + ' ' + HOUR[n + 1] : n + ':' + ('0' + m).slice(-2); }
  function hourSaid(x) { for (var m = 1140; m <= 1440; m += 5) if (sayHour(T(m)) === x) return T(m); return null; }
  var STEPS = [
    // ------------------------------------------------ the first evening
    { id: 'takekey', ch: 0, own: 1, done: 'has:clockkey', text: 'Take the key that Abel Finch is holding out to you.',
      tiers: ['He has put something down on the desk in front of you, and he is waiting.', 'It is a small brass key. Take it.', '*take clock key*'] },
    { id: 'board', ch: 0, own: 1, if: 'has:clockkey', done: 'solved:switchboard', how: [['in:lobby', '*examine switchboard*'], ['clock<19:25|clock>=20:05 clock<23:40', '*go to the lobby*, then *examine switchboard*']], text: 'Answer the four lamps on the switchboard, in the lobby.',
      tiers: ['Something behind you is purring.', 'It is the switchboard, behind your desk. Four people want putting through.'] },
    { id: 'plates', ch: 0, own: 1, if: 'has:clockkey k_dinner|clock<20:05', done: 'k_dinner', at: 'ballroom', to: '20:05', how: [['in:ballroom clock<19:30', '*wait until half past seven*'], ['clock>=19:25 clock<20:00', '*go to the ballroom*']], text: 'Be in the ballroom at half past seven, to carry the plates.',
      tiers: ['Everybody eats at half past seven, and somebody has to carry it.', 'The ballroom is west of the lobby. You have time to talk to people first.', '*go to the ballroom*, then *wait until half past seven*'] },
    { id: 'hear', ch: 0, own: 1, if: 'k_dinner k_song|clock<21:35', done: 'k_song', at: 'ballroom', to: '21:40', how: [['in:ballroom clock<21:00', '*wait until nine*'], ['clock>=20:55 clock<21:35', '*go to the ballroom*']], text: 'Hear Miss Marchetti sing, in the ballroom at nine.',
      tiers: ['There is a program on the front desk. What comes after dinner?', 'Miss Marchetti sings in the ballroom at nine o’clock.', '*go to the ballroom*, then *wait until nine*'] },
    { id: 'seein', ch: 0, own: 1, if: 'k_dinner', done: 'count:loops>=1', text: 'See the New Year in, on the terrace at midnight.',
      tiers: ['It is a quiet evening. Look round the hotel; talk to people. They will want you on the terrace at the end of it.', 'The terrace is south of the lobby. Everybody goes out a little before midnight.', '*go to the terrace*, then *wait until midnight*'] },

    // ------------------------------------------------ one: the rail
    { id: 'opens', ch: 1, done: 'clue:plate', text: 'Find out what the little brass key opens, up in the clock works.',
      tiers: ['It is the sort of key that winds something. There is a very large clock over your head.', 'Go up to the third floor, step over the rope, and go on up the tower stair.', '*go to the clock works*, then *examine clock case*'] },
    { id: 'pinned', ch: 1, if: 'clue:plate', done: 'clue:ownhand', text: 'Read the note that is pinned up in the clock case.',
      tiers: ['Somebody has left a message in there, at the height of your eyes.', 'You know the handwriting.', '*go to the clock works*, *examine clock case*, *read pinned note*'] },
    { id: 'rail1', ch: 1, if: 'clue:ownhand', done: 'clue:rail_sound|clue:rail_loose', at: 'gallery', to: '21:20', text: 'Try the gallery rail, early in the evening.',
      tiers: ['“Look at the rail,” the note says. “Look at it twice.”', 'The gallery is out through the little glass door of the clock works. Try the rail there before twenty past nine.', '*go to the clock gallery*, then *examine gallery rail*'] },
    { id: 'rail2', ch: 1, if: 'clue:ownhand', done: 'clue:rail_loose', from: '21:35', text: 'Try the gallery rail again, late in the evening.',
      tiers: ['You were told to look at it twice.', 'Try it again when Miss Marchetti’s songs are over, after twenty to ten. Wait for that indoors. You have a feeling about it.', '*go to the ballroom*, *wait until twenty to ten*, *go to the clock gallery*, then *examine gallery rail*'], now: '*go to the clock gallery*, then *examine gallery rail*' },
    { id: 'rail1b', ch: 1, if: 'clue:rail_loose !clue:rail_sound', done: 'clue:rail_sound', at: 'gallery', to: '21:20', text: 'Try the gallery rail early in the evening, before the songs.',
      tiers: ['It is loose now. Has it always been?', 'Go out on the gallery before twenty past nine, and try the rail then.', '*go to the clock gallery*, then *examine gallery rail*'] },
    { id: 'outline', ch: 1, if: 'clue:rail_loose', done: 'clue:nowrench', text: 'See if anything is missing from Abel’s tool board.',
      tiers: ['Bolts like that do not undo themselves, and nobody could do it with their fingers.', 'Abel keeps every tool in its own painted outline, in the clock works.', '*go to the clock works*, then *examine tool board*'] },
    { id: 'accident', ch: 1, if: 'theory:accident', done: 'solved:accident', text: 'In your Notes: put into words what happened to the rail.',
      tiers: ['You have seen it sound, and you have seen it loose. That is enough to say something. It is waiting in your Notes, under “Work it out.”', 'The bolts were bright and whole. They had not been cut, and they had not rusted. And there was an outline on Abel’s tool board with nothing in it.', 'At nine the rail was as sound as a ship. By half past, somebody had undone the bolts of it, with Abel’s big wrench. The fall was murder.'] },
    { id: 'turn1', ch: 1, own: 1, if: 'solved:accident', done: 'ch>=2', text: 'Let the evening run on to midnight.',
      tiers: ['There is nothing more to be done about the rail this evening.', 'You could sit at your desk, and rule lines in the register.', '*wait until midnight*'] },

    // ------------------------------------------------ two: twenty past nine
    { id: 'closet', ch: 2, done: 'clue:nocane', at: 'corridor', to: '21:20', how: [['in:corridor clock<21:15', '*wait until quarter past nine*'], ['clock>=21:10 clock<21:15', '*go to the third floor*']], text: 'Be on the third floor at a quarter past nine. Whoever goes up to the gallery has to pass there.',
      tiers: ['There is only one stair to the clock, and it starts from the third-floor corridor.', 'There is a linen closet in that corridor, with a slatted door. Be in it by a quarter past nine.', '*go to the third floor*, then *wait until quarter past nine*'] },
    { id: 'dialdark', ch: 2, done: 'clue:darkdial', from: '21:35', text: 'Find out if anybody in Corliss saw the great clock go dark.',
      tiers: ['A whole town sets its supper by that dial. Somebody will have been looking at it.', 'Pearl, at the Corliss Exchange, can see it from her window. Ring her after the songs.', '*go to the lobby*, *wait until twenty to ten*, then *use telephone*'] },
    { id: 'askottilie', ch: 2, done: 'clue:w_ottilie', ask: past920('ottilie', '21:40', [ERRAND]), text: 'Ask Ottilie Marchetti, after her songs, about twenty past nine.',
      tiers: ['From a stage you can see every chair.', 'She stays in the ballroom when the songs are over, until half past ten.'] },
    { id: 'askbastien', ch: 2, done: 'clue:w_bastien', ask: past920('bastien', '21:45'), text: 'Ask Bastien Corvo about twenty past nine.',
      tiers: ['The pantry door was locked, and somebody was counting behind it.', 'He is in the pantry until half past ten, and then in the ballroom.'] },
    { id: 'askthorne', ch: 2, done: 'clue:w_thorne', ask: past920('thorne', '21:40'), text: 'Ask Mr. Thorne about twenty past nine.',
      tiers: ['There was a gilt chair for him, and he never sat in it.', 'He is in the bar until a quarter to eleven, and in the lobby after that.'] },
    { id: 'askstroud', ch: 2, if: 'clue:w_ottilie', done: 'clue:w_stroud', ask: past920('stroud', '21:40'), text: 'Ask Dr. Stroud about twenty past nine. Ottilie Marchetti could see his chair, and there was nobody in it.',
      tiers: ['He says that he never left his chair. Who could see his chair?', 'Ottilie Marchetti saw that it was empty. Tell him so: he is in the lounge until half past ten, and in the surgery after that.'] },
    { id: 'askstroud0', ch: 2, if: '!clue:w_ottilie !clue:saidchair', done: 'clue:w_stroud', ask: past920('stroud', '21:40'), text: 'Ask Dr. Stroud about twenty past nine.',
      tiers: ['There were six gilt chairs. One of them was his.', 'He sits in the lounge until half past ten, and in the surgery after that.'] },
    { id: 'askabel', ch: 2, done: 'clue:w_abel', ask: past920('abel', '21:45', [['23:00', '23:30']]), text: 'Ask Abel Finch about twenty past nine.',
      tiers: ['Somebody stood in the doorway, with his cap off.', 'He is back in the elevator by a quarter to ten.'] },
    { id: 'readlog', ch: 2, done: 'clue:lift910', from: '21:15', text: 'Read tonight’s log, in the elevator.',
      tiers: ['There is one man in this house who writes down where everybody goes.', 'Tonight’s log lies open in the elevator. Read it after a quarter past nine.', '*wait until twenty to ten*, *go to the elevator*, then *read tonight’s log*'] },
    { id: 'asklisle', ch: 2, done: 'clue:w_lisle', ask: past920('lisle', '22:00'), text: 'Ask Miss Lisle about twenty past nine.',
      tiers: ['One ought to ask everybody. Even her.', 'She comes back to her chair in the lounge at ten o’clock.'] },
    { id: 'riderb', ch: 2, own: 1, if: 'clue:number', done: 'clue:clause', at: 'lobby', to: '21:05', text: 'Find out what is in Rider B, before Mr. Thorne has rung his lawyer.',
      tiers: ['Mr. Thorne pays four dollars and twenty cents to have it read to him.', 'His lawyer answers at Harbor 4117. If you rang him before five past nine, he might take you for Mr. Thorne.', '*go to the lobby*, then *ring harbor 4117*'] },
    { id: 'alibi', ch: 2, if: 'theory:alibi', done: 'solved:alibi', text: 'In your Notes: work out who was on the gallery at twenty past nine.',
      tiers: ['You have heard from everybody. They can’t all be telling the truth. It is waiting in your Notes, under “Work it out.”', 'Begin with what does not depend on anybody’s word: the log at ten past nine, and the telephone. Bastien and the doctor speak for each other at ten past, and then each of them shuts a door. See who is left over.', 'Leonie and Ottilie were in the ballroom, all three times. Abel: elevator, ballroom, ballroom. Mr. Thorne: lobby, lobby, bar. Bastien: the pantry, all three. Dr. Stroud: pantry, surgery, surgery. Miss Lisle: elevator, gallery, gallery.'] },
    { id: 'turn2', ch: 2, own: 1, if: 'solved:alibi clue:nocane', done: 'ch>=3', text: 'Let the evening run on to midnight.',
      tiers: ['You know who it was. There is nothing more to be got out of this evening.', 'You could sit at your desk, and rule lines in the register.', '*wait until midnight*'] },

    // ------------------------------------------------ three: Minnow
    { id: 'wentup', ch: 3, if: '!al_leonie !al_ottilie', done: 'clue:swap', from: '22:05', how: [['clock<22:00', '*wait until ten*, *go to the elevator*, then *wait until five past ten*'], ['in:elevator clock>=22:00 clock<22:05', '*wait until five past ten*'], ['clock>=22:00 clock<22:05', '*go to the elevator*']], ask: { who: 'abel', about: 'tonight’s log', from: '22:05', to: '23:00' }, text: 'Find out why it was Leonie who went up to the gallery, and not Abel.',
      tiers: ['She had never gone out there in forty years. Something was settled between the two of them, late in the evening.', 'It was in the elevator, at five past ten. Ride with them; or ask Abel about tonight’s log any time after that.'] },
    { id: 'folded', ch: 3, if: '!al_leonie !al_ottilie', done: 'clue:minnow', ask: { who: 'leonie', about: 'the folded paper', only: ['bar'] }, text: 'Find out whom Leonie leaned out to look for. She is at the bar from ten to eleven.',
      tiers: ['Somebody had given her a reason to look down.', 'She sits by herself at the bar from ten to eleven, with her hand flat on a folded paper.'] },
    { id: 'father', ch: 3, if: 'clue:minnow|clue:note|solved:drawer', done: 'solved:drawer', how: drawer(), text: 'Open the locked drawer of Julius Auberon’s desk, in the office.',
      tiers: ['Leonie’s father took something away from her, and he was a man who kept things.', 'His desk is in the office, and its key is in the ground. Something long and thin would do: there is a box of lost property under your own desk. And wait until Leonie is out of the room.'] },
    { id: 'card', ch: 3, if: 'solved:drawer', done: 'clue:hollow|solved:silhouette', how: [['has:hollow', '*examine white card with a hole*']].concat(drawer('!has:hollow')), text: 'Look at both sides of the white card from the drawer.',
      tiers: ['He kept it for twenty-odd years, and it has a hole in it. There must be something to it.', 'Look at the card itself. People write on the backs of things.'] },
    { id: 'saysit', ch: 3, if: 'clue:minnow|clue:note|clue:hollow', done: 'clue:paperbaby', ask: { who: 'ottilie', about: 'minnow', not: [DINNER, SONGS, ERRAND] }, text: 'Say “Minnow” to Ottilie Marchetti.',
      tiers: ['There is somebody else in this house who knows that word. She wrote it.', 'Ottilie Marchetti is in the ballroom at seven, after dinner, and again after her songs.'] },
    { id: 'halves', ch: 3, if: 'clue:hollow clue:paperbaby', done: 'solved:silhouette', how: [['has:hollow has:paperbaby', '*use paper baby on white card*']].concat(drawer('!has:hollow')), ask: { who: 'ottilie', about: 'minnow', if: 'has:hollow', not: [DINNER, SONGS, ERRAND] }, text: 'Put the paper baby into the hole in the white card.',
      tiers: ['One was in a pocketbook, and the other was in a drawer.', 'You need both of them in your hands on the same evening: the card from Julius’s drawer, and the paper baby from Ottilie.'] },
    { id: 'whichclock', ch: 3, if: 'clue:note !al_leonie !al_ottilie !n_named !n_met', done: 'clue:twoclocks', ask: { who: 'ottilie', about: 'which clock', not: [DINNER, SONGS, ERRAND] }, text: 'Ask Ottilie which clock she means.',
      tiers: ['“Meet me under the clock.” There are a good many clocks in this hotel.', 'Leonie looked for her from the gallery. Where was Ottilie standing? Ask her.'] },
    { id: 'tellher', ch: 3, if: 'solved:silhouette clue:twoclocks !n_told !al_leonie !al_ottilie !n_named', done: 'clue:met', ask: { who: 'leonie', about: 'which clock', only: ['office', 'bar'], not: [QUARREL] }, text: 'Tell Leonie which clock, before ten to twelve.',
      tiers: ['She will be looking down from the wrong one.', 'You know who Minnow is now, and where she will be standing. Leonie is by herself in the office before dinner, and after it; or at the bar from ten to eleven.'] },
    { id: 'bethere', ch: 3, if: 'n_told|clue:met', done: 'clue:met', at: 'lobby', how: [['in:lobby', '*wait until ten to twelve*'], ['clock>=23:45', '*go to the lobby*']], text: 'Be in the lobby at ten to twelve.',
      tiers: ['You would like to see it.', 'Everybody meets under the clock in the lobby.', '*go to the lobby*, then *wait until ten to twelve*'] },
    { id: 'windback', ch: 3, if: 'n_told|al_leonie|al_ottilie|solved:nightspring', done: 'solved:nightspring', text: 'See the evening through to midnight.',
      tiers: ['Leonie is not going up there. So it is over. Is it?', 'Stay up. If anything were to happen, you have the key.', '*wait until midnight*. When you are in front of the clock case, *examine clock case*, and hang the wheels.'] },

    // ------------------------------------------------ four: hands like ice
    { id: 'mail', ch: 4, done: 'clue:letter', how: [['!in:office clock>=20:25 clock<20:50', '*wait until nine*, *go to the office*, then *read letter from the archive*']], text: 'Read the letter about Abel’s logbooks, in the office.',
      tiers: ['Who would want to kill an elevator man? What has he got, besides an elevator?', 'He has forty years of logbooks, and somebody has written to Leonie about them.', '*go to the office*, then *read letter from the archive*'] },
    { id: 'files', ch: 4, if: 'clue:letter|clue:log1909', done: 'clue:certificate', how: [['in:surgery clock<21:10|clock>=21:40', '*Search wall of files*, then *read death certificate*'], ['clock>=21:00 clock<21:40', '*wait until twenty to ten*, *go to the surgery*, *search wall of files*, then *read death certificate*']], text: 'Look up Mrs. Penhallow in the surgery files.',
      tiers: ['“There is a question of what time she died.” Somebody must have signed for it.', 'Dr. Stroud has forty years of files in his surgery. She would be under 1910.', '*go to the surgery*, *search wall of files*, then *read death certificate*'] },
    { id: 'parchment', ch: 4, if: 'clue:certificate', done: 'clue:orderly', how: [['!clue:diploma in:surgery here:stroud', '*Read diploma*, then *ask stroud about the diploma*'], ['!clue:diploma in:surgery', '*Read diploma*. Then ask him about it, when he is by himself.'], ['!clue:diploma clock>=21:10 clock<21:40', '*wait until twenty to ten*, *go to the surgery*, then *read diploma*'], ['!clue:diploma', '*go to the surgery*, then *read diploma*']], ask: { who: 'stroud', about: 'the diploma', if: 'clue:diploma', not: [['21:15', '21:40']] }, text: 'Read the date on Dr. Stroud’s diploma, in the surgery, and ask him about it.',
      tiers: ['He handed the certificate back rather fast. What is it that he does not want to be asked?', 'Look at the diploma on his wall. How old does he say he is?'] },
    { id: 'knees', ch: 4, if: 'clue:certificate clue:orderly', done: 'clue:stiff', ask: { who: 'stroud', about: 'the 1910 certificate', not: [['21:15', '21:40']] }, text: 'Ask Dr. Stroud what he really thinks of the certificate.',
      tiers: ['He may not be a doctor. But he knows more about dead men than anybody in Corliss.', 'Ask him about the certificate again, now that you know what he did in the war.'] },
    { id: 'pictures', ch: 4, if: 'clue:letter|clue:log1909|clue:certificate', done: 'clue:reel|clue:breath', text: 'Look closely at that night: in the mutoscope, in the lounge, or on the lobby wall.',
      tiers: ['She went to a ball that night. People will have taken photographs.', 'There is a moving picture of the ball in the lounge. And one of the forty photographs in the lobby is of something else.', '*go to the lounge*, then *examine mutoscope*'] },
    { id: 'pour', ch: 4, if: 'clue:letter|clue:log1909|clue:certificate', done: 'has:sherry|n_tray|clue:settlement', at: 'bar', to: '21:10', text: 'Get into Room 12 while she is out. The latch would not catch, if something stood in the way.',
      tiers: ['Her door clicks shut behind her at a quarter past nine. It would not, if there were something standing on the sill.', 'Every evening at ten past nine she rings down for a sherry, two fingers, to be left outside. What if it were there before she had rung? There is a carafe in the bar.', '*go to the bar*, then *examine carafe of sherry*'] },
    { id: 'tray', ch: 4, if: 'has:sherry', done: 'n_tray|clue:settlement', at: 'corridor', to: '21:15', text: 'Leave the sherry outside Room 12 before a quarter past nine.',
      tiers: ['You have a small round tray with a glass on it. Where does she like it left?', 'On the carpet, close up against the door of Room 12, before she has come out of it.', '*go to the third floor*, then *examine door of room 12*'] },
    { id: 'room12', ch: 4, if: 'n_tray', done: 'clue:settlement', at: 'corridor', to: '21:30', how: [['in:room12 n_trunk', '*read settlement*'], ['in:room12', '*Open tin trunk*, then *read settlement*'], ['in:corridor clock>=21:15 clock<21:30', '*go to room 12*, *open tin trunk*, then *read settlement*'], ['clock>=21:10 clock<21:20', '*go to the third floor*, *go to room 12*, *open tin trunk*, then *read settlement*'], ['clock>=21:20 !in:corridor !in:room12', '*wait until midnight*. Then pour the sherry again, and be on the third floor at a quarter past nine.']], text: 'Look round Room 12 while she is out, from a quarter past nine.',
      tiers: ['She steps over it, and the door does not quite shut.', 'Wait in the corridor until she has gone up the stairs. Then you have twenty minutes, and there is a tin trunk.', '*go to the third floor*, *wait until quarter past nine*, *go to room 12*, *open tin trunk*, then *read settlement*'] },
    { id: 'shelf', ch: 4, if: 'clue:letter !keyincase', done: 'clue:gap|clue:log1909', from: '21:35', text: 'Look for the logbook for 1909, in the clock works.',
      tiers: ['The archive wants 1909 on the top of the pile.', 'The forty logbooks are in a glass cabinet in the clock works. Look at it late in the evening.', '*wait until twenty to ten*, *go to the clock works*, then *examine log cabinet*'] },
    { id: 'ashes', ch: 4, if: 'clue:gap|clue:letter', done: 'clue:burnt', from: '22:00', text: 'See what Miss Lisle does in the lounge at ten o’clock.',
      tiers: ['She has a fire, and she is a tidy person.', 'She sits down by the fire in the lounge at ten, with the tongs.', '*go to the lounge*, then *wait until ten*'], now: '*go to the lounge*, and look: *examine fireplace*' },
    { id: 'ring', ch: 4, if: 'clue:letter clue:gap|clue:burnt|clue:ringoff', done: 'keyincase|clue:log1909|has:cabinetkey', at: 'elevator', from: '23:00', to: '23:25', text: 'Get the small key of the log cabinet off Abel’s ring.',
      tiers: ['The book has to be got at before she gets at it, and the cabinet is locked. Abel has the only key, and it never leaves his belt. Except once.', 'He dozes off in the elevator at eleven, for twenty-five minutes, with his ring on the hook.', '*go to the elevator*, *wait until eleven*, then *take small steel key*'] },
    { id: 'nail', ch: 4, if: 'has:cabinetkey|keyincase', done: 'keyincase|clue:log1909', text: 'Shut the small key up in the clock case before midnight, so that it stays.',
      tiers: ['At midnight everything goes back to where it was at seven. Nearly everything.', 'Whatever is shut up in the clock case when it strikes, stays. You have that in your own handwriting.', '*go to the clock works*, then *put small steel key in clock case*'] },
    { id: 'book', ch: 4, if: 'keyincase|al_leonie|clue:log1909', done: 'clue:log1909', at: 'works', to: '21:20', how: [['has:log1909', '*read 1909 logbook*'], ['n_books|has:cabinetkey clock<21:20', '*go to the clock works*, *examine log cabinet*, then *read 1909 logbook*']], text: 'Open the log cabinet before twenty past nine, and read the logbook for 1909.',
      tiers: ['She takes the book at twenty past nine. You have the key, and you can be there first.', 'The small key is on its nail in the clock case. The cabinet is on the other side of the room.', '*go to the clock works*, *examine clock case*, *take small steel key*, *examine log cabinet*, then *read 1909 logbook*'] },
    { id: 'y1909', ch: 4, if: 'theory:y1909', done: 'solved:y1909', text: 'In your Notes: put into words what happened on New Year’s Eve, 1909.',
      tiers: ['You have the certificate, the settlement, the log and a picture. They are all of the same evening. It is waiting in your Notes, under “Work it out.”', 'Dr. Stroud says what the knees say. The settlement says which day she had to live to. And Abel wrote down whose hands were like ice.', 'Mrs. Penhallow died before dinner. Miss Lisle sat her at the ball until after midnight, because she had to be alive on the first of January. The one who took her hand was Abel Finch.'] },
    { id: 'tonight', ch: 4, if: 'theory:tonight', done: 'solved:tonight', text: 'In your Notes: put into words why the rail was undone, and for whom.',
      tiers: ['She never meant to kill Leonie. It is waiting in your Notes, under “Work it out.”', 'She undid the bolts at twenty past nine, and Leonie did not ask for the lantern until five past ten. Who has leaned on that rail, in that one place, for forty years?', 'At twenty past nine Miss Lisle undid the rail, and she meant it for Abel Finch. She burned the elevator log for 1909, because he had held a dead woman’s hand.'] },
    { id: 'turn4', ch: 4, own: 1, if: 'solved:tonight', done: 'ch>=5', text: 'Let the evening run on to midnight.',
      tiers: ['You know all of it now. Nobody would believe a word.', 'You could sit at your desk, and rule lines in the register.', '*wait until midnight*'] },

    // ------------------------------------------------ five: the right night
    { id: 'light0', ch: 5, goal: 1, if: '!n_plan !n_light !n_named', done: 'k_light', text: 'Show them. She is out on the gallery for ten minutes, in front of a dial as big as a house. It would want a light behind it, and somebody down here who knows.' },
    { id: 'lislekey', ch: 5, if: 'jk_lisle !al_lisle', done: 'al_lisle', text: 'You have given the second key to Miss Lisle. See what comes of it.',
      tiers: ['She has it on a ribbon round her neck, and you are not going to get it back tonight.', 'Whoever carries a clock key when it strikes, remembers. She will know everything that you know.', '*wait until midnight*'] },
    { id: 'secondkey', ch: 5, if: '!jk_lisle !al_leonie !al_ottilie !al_stroud !al_bastien !al_thorne !k_light', done: 'has:jakey|' + ANYKEY, how: drawer(), text: 'Find the second clock key. It is no good telling anybody what you know, unless they remember.',
      tiers: ['It is no good telling them. They would have to see it, all of them at once, from the terrace. And somebody down here would have to get them out there.', 'Whoever does that will have to know what you know. Whoever carries a clock key when it strikes, remembers. The twin of yours is in Julius’s desk, in the office.'] },
    { id: 'givekey', ch: 5, if: 'has:jakey !al_leonie !al_ottilie !al_stroud !al_bastien !al_thorne !k_light', done: ANYKEY, ask: { who: 'ottilie', to: '23:45', not: [['20:55', '21:40'], ['22:30', '22:35']], say: '*give second clock key to ottilie*. Or give it to anybody else you like.' }, text: 'Give the second clock key to somebody who will help.',
      tiers: ['Whoever carries a clock key when it strikes, remembers. And there are two keys.', 'Leonie, Ottilie, Dr. Stroud, Bastien and Mr. Thorne would each help you in their own way. It is for you to say who.'] },
    { id: 'struck', ch: 5, if: ANYKEY + ' !al_leonie !al_ottilie !al_stroud !al_bastien !al_thorne', done: ANYALLY, text: 'Let it strike midnight with the second key in their pocket.',
      tiers: ['They have the key. They will not remember anything until it has struck.', 'There is nothing more to do this evening.', '*wait until midnight*'] },
    { id: 'planleonie', ch: 5, if: 'al_leonie !n_named', done: 'n_plan', ask: plan('leonie', '20:55'), text: 'Ask Leonie to have everybody out on the terrace at ten past nine.',
      tiers: ['She remembers. She will do anything that you ask her to, once.', 'Miss Lisle goes up to bed at ten past nine. The rest of them have to be out of doors by then. Leonie is at your desk until dinner, and in the office after it.'] },
    { id: 'planottilie', ch: 5, if: 'al_ottilie !n_named', done: 'n_plan', ask: plan('ottilie', '20:55'), text: 'Ask Ottilie to have everybody out on the terrace at ten past nine.',
      tiers: ['She remembers. And people go where she tells them to sit.', 'Ask her before her songs begin, at nine. She is with Leonie in the office until dinner, and in the ballroom from then on.'] },
    { id: 'planstroud', ch: 5, if: 'al_stroud !n_named', done: 'n_plan', ask: plan('stroud', '21:00'), text: 'Ask Dr. Stroud to have everybody out on the terrace at ten past nine.',
      tiers: ['He remembers. And people do what doctors tell them to.', 'Ask him before ten past nine. He is at your desk until dinner, and in the bar after it.'] },
    { id: 'planbastien', ch: 5, if: 'al_bastien !n_named', done: 'n_plan', ask: plan('bastien', '20:55'), text: 'Ask Bastien to have everybody out on the terrace at ten past nine.',
      tiers: ['He remembers. And people will follow a tray anywhere.', 'Ask him before five past nine. He is at your desk until dinner, and in the ballroom after it.'] },
    { id: 'planthorne', ch: 5, if: 'al_thorne !n_named', done: 'n_plan', ask: plan('thorne', '21:10'), text: 'Ask Mr. Thorne to have everybody out on the terrace at ten past nine.',
      tiers: ['He remembers. And he likes to be given something to do.', 'Ask him before ten past nine. He is at your desk until dinner, and in the bar after it.'] },
    { id: 'trays', ch: 5, if: ANYALLY + ' !n_named !n_light !n_lightwaste !al_bastien', done: 'has:trays|n_set', ask: { who: 'bastien', about: 'the three silver trays', to: '21:05', not: [DINNER, ['20:55', '21:05']] }, text: 'Borrow Bastien’s three silver trays, for mirrors.',
      tiers: ['The great wheel stands between the lamp and the dial. The light would have to go round it.', 'Bastien has three trays that you can see your face in. Ask him for them, before five past nine.'] },
    { id: 'trays', ch: 5, if: 'al_bastien !n_named !n_light !n_lightwaste', done: 'has:trays|n_set', ask: { who: 'bastien', about: 'the three silver trays', to: '21:05', flags: flag('al_bastien'), not: [DINNER, ['20:55', '21:05']] }, text: 'Borrow Bastien’s three silver trays, for mirrors.',
      tiers: ['The great wheel stands between the lamp and the dial. The light would have to go round it.', 'Bastien has three trays that you can see your face in, and he remembers. He would give you the roof.'] },
    { id: 'lamp', ch: 5, if: 'has:trays|n_set', done: 'n_set', at: 'works', to: '21:20', text: 'Set up the lamp and the trays in the clock works.',
      tiers: ['There is a lamp on Abel’s workbench brighter than all the bulbs behind the dial.', 'It is a carbide lamp, for close work. Take the trays up to it.', '*go to the clock works*, then *examine workbench lamp*'] },
    { id: 'hide', ch: 5, if: 'n_set n_plan', done: 'n_light', at: 'works', to: '21:30', how: [['in:works clock>=21:20 clock<21:30', '*pull tea cloth over the lamp*'], ['clock>=21:15 clock<21:25', '*go to the clock works*, then *pull tea cloth over the lamp*']], text: 'Be behind the clock case at twenty past nine, and pull off the cloth when she is outside.',
      tiers: ['Everything is ready. All it wants is you, in the right place, holding your breath.', 'There is a gap behind the clock case. Wait there until the bulbs go out, and she has gone outside.', '*go to the clock works*, *wait until twenty past nine*, then *pull tea cloth over the lamp*'] },
    { id: 'name', ch: 5, if: 'n_light !n_lost', done: 'n_named', text: 'Go down to the terrace, and name her in front of everybody.',
      tiers: ['They have all seen it. They do not know yet what it was that they saw.', 'They are waiting in the snow. Say who, and how, and why.', '*go to the terrace*, then *accuse*'] },
    { id: 'again', ch: 5, if: 'n_lost|n_lightwaste', done: 'n_named', text: 'Let the evening go round again. The next time they will all be looking, and you will be there to tell them what at.',
      tiers: ['She has talked them out of it. It took her about a minute.', 'You still have the lamp, and the trays, and somebody who remembers. They all come round again.', '*wait until midnight*'] },
    { id: 'mend', ch: 5, if: 'n_named !n_finale n_railfix|clock<23:45', done: 'n_railfix', text: 'Put the rail right. You have the wrench.',
      tiers: ['The rail is still hanging by nothing, forty feet up.', 'Abel’s big wrench is in your hand. The bolts are at the foot of the post.', '*go to the clock gallery*, then *examine gallery rail*'] },
    { id: 'lastword', ch: 5, if: 'n_named !al_leonie !al_ottilie !n_finale solved:silhouette clue:twoclocks', done: 'n_told', ask: { who: 'leonie', about: 'which clock', flags: flag('n_named'), only: ['bar'], from: '21:35' }, text: 'Tell Leonie who Minnow is. She is in the bar.',
      tiers: ['There is one person in this house who has still not been told something.', 'Leonie is sitting in the bar, and Ottilie is still in the ballroom, and neither of them knows.'] },
    { id: 'tenTo', ch: 5, if: 'n_named', done: 'n_finale', at: 'works', how: [['in:works', '*wait until ten to twelve*'], ['clock>=23:45', '*go to the clock works*']], text: 'Be in the clock works at ten to twelve.',
      tiers: ['It begins and ends in the same place.', 'The clock case, the crank, and the chalk: whatever you mean to do about them, it will have to be before it strikes.', '*go to the clock works*, then *wait until ten to twelve*'] },
    { id: 'whyagain', ch: 5, if: 'theory:loop', done: 'solved:loop', text: 'In your Notes: work out why the evening comes back.',
      tiers: ['You have the chalk, and the brass plate, and your own handwriting. It is waiting in your Notes, under “Work it out.”', 'The chalk says who, and how many. The note says what you have to carry. And think what it is that Abel says less and less about, every evening at seven.', 'When somebody falls, Abel Finch opens the clock case, and winds the night-spring back, twelve turns. Then it is seven o’clock again, and nobody knows it but whoever carries a clock key. The charge is a memory of somebody you love.'] },
    { id: 'decide', ch: 5, if: 'n_finale solved:loop', done: 'ch>=6', text: 'Decide what is to be done with the clock.',
      tiers: ['They are all looking at you. It is your key.', 'Let it strike, or stop it, or give the evenings back. Whichever you choose, you have earned it.', 'The choice is in the banner above the story.'] }
  ];
  // not(a|b) is !a !b; and “this chapter, or not done yet”, for a goal that stays until it is done
  function not(c) { return c.split('|').map(function (t) { return t.charAt(0) === '!' ? t.slice(1) : '!' + t; }).join(' '); }
  function open(c, n) { return c.split('|').map(function (t) { return 'ch=' + n + '|!' + t; }).join(' '); }
  function words2(a) { return a.filter(Boolean).join(' '); }
  // The bar under the picture shows the last goal that is still open. So the step that the hint is about,
  // the next thing that can be done, stands last: every goal is in the list twice, and shows once.
  function nextHint(ctx) {
    for (var i = 0; ctx.nextHint === undefined && i < S.hints.length; i++) if (!S.hints[i].if || ctx.g.cond('A', S.hints[i].if)) ctx.nextHint = S.hints[i];
    return ctx.nextHint;
  }
  function nextStep(ctx) { return nextHint(ctx).id.replace(/_over$/, ''); }
  function whenOf(s) { return words2([s.own ? 'ch=' + s.ch : 'ch>=' + s.ch, 'ch<=5', s.if, s.own ? '' : open(s.done, s.ch)]); }
  function goalsOf(last) {
    return STEPS.map(function (s) {
      var when = whenOf(s);
      return { id: s.id, text: s.text, done: s.done, when: when, if: function (St, ctx) { return ctx.g.cond('A', when) && (nextStep(ctx) === s.id) === last; } };
    });
  }
  S.goals = goalsOf(false).concat(goalsOf(true));
  // An hour that a goal names stands in the timetable for as long as the goal is open: waiting for it is
  // one tap, and so is going there. not: the hour has a line of its own by now.
  [
    { step: 'closet', not: 'k_climb', at: '21:15', to: '21:20', room: 'corridor', label: 'Somebody goes up to the gallery' },
    { step: 'folded', not: 'k_bar', at: '22:50', to: '23:45', room: 'bar', label: 'Leonie, alone at the bar' },
    { step: 'bethere', not: 'k_meeting', at: '23:50', to: '23:55', room: 'lobby', label: 'Leonie goes to the right clock' },
    { step: 'ashes', not: 'k_burning', at: '22:00', to: '22:15', room: 'lounge', label: 'Miss Lisle, by the lounge fire' },
    { step: 'hide', at: '21:20', to: '21:30', room: 'works', label: 'You, behind the clock case' },
    { step: 'tenTo', at: '23:50', room: 'works', label: 'Ten minutes left' }
  ].forEach(function (d) {
    var s = STEPS.filter(function (x) { return x.id === d.step; })[0], when = words2([whenOf(s), not(s.done), d.not ? '!' + d.not : '']);
    S.evening.events.push({ id: 'd_' + d.step, at: d.at, to: d.to, room: d.room, label: d.label, if: function (St, ctx) { return ctx.g.cond('A', when); } });
  });
  S.evening.events.push(
    { id: 'songsend', at: '21:40', room: 'ballroom', label: 'The songs are over', if: 'k_song !n_plan' },
    { id: 'plan', at: '21:10', to: '21:35', room: 'terrace', label: 'Everybody goes out in the snow, to look up', if: 'n_plan !n_named !n_lost !n_lightwaste' }
  );
  S.hints = [
    { id: 'afterwards', if: 'ch>=6', tiers: ['It is over. Look round, if you like. Nothing in this room is going to fall.', 'There is nothing left that has to be done.', 'Stay as long as you like.'] },
    { id: 'wheels', if: 'n_wind', tiers: ['You have the key, and somebody has fallen.', 'Do what the chalk says. The small wheels hang on the inside of the door.', '*examine clock case*'] },
    { id: 'seein', if: 'ch=0 has:clockkey clock>=23:40', tiers: ['It is nearly time.', 'Everybody is going out on the terrace, to look up at the clock.', '*wait until midnight*'] },
    { id: 'striking', if: 'ch>=1 ch<=5 clock>=23:50 !n_finale !n_named', tiers: ['There are only a few minutes left of it, and nothing that you could do in them.', 'Let it strike.', '*wait until midnight*'] },
    { id: 'sheknows', if: 'al_lisle', tiers: ['She knows everything that you know, this evening. It is not going to last.', 'Wherever you are at twenty past nine, she finds you. But you will come out of it with the key.', '*wait until twenty past nine*'] }
  ];
  (function () {
    var body = function (s) { return ['ch>=' + s.ch, 'ch<=5', s.own ? 'ch=' + s.ch : '', s.if, not(s.done)]; };
    var today = [], sooner = [], over = [];
    var LATE = 'It is too late for that this evening. It comes round again on the next one.';
    STEPS.forEach(function (s) {
      if (s.goal) return;      // what it is all for: the steps under it have the hints
      var put = function (list, conds, t3, t2, id) { list.push({ id: id || s.id, if: words2(body(s).concat(conds)), tiers: [s.tiers[0], t2 || s.tiers[1], t3] }); }, last = s.tiers[2];
      (s.how || []).forEach(function (h) { put(today, [h[0]], h[1]); });
      if (s.ask) {
        var q = s.ask, about = q.say || '*talk to ' + q.who + '*, then *ask ' + q.who + ' about ' + q.about + '*';
        // who remembers changes who is where: at your desk at seven, for one thing
        var usual = hoursOf(q.who, q), hours = [], other = [];
        if (!q.flags) ANYALLY.split('|').forEach(function (a) {
          var h = hoursOf(q.who, Object.assign({}, q, { flags: flag(a) }));
          if (JSON.stringify(h) !== JSON.stringify(usual)) { other.push('!' + a); hours.push([h, words2([q.if, a])]); }
        });
        [[usual, words2([q.if].concat(other))]].concat(hours).forEach(function (h) {
          var end = '19:00', also = h[1];
          h[0].forEach(function (w) {
            var go = '*go to the ' + String(S.rooms[w[2]].name).replace(/^The /, '').toLowerCase() + '*', open = w[0] === '19:00' ? w[0] : less(w[0], 5);
            put(today, [also, 'in:' + w[2], 'clock>=' + w[0], 'clock<' + w[1]], about.charAt(0) + about.charAt(1).toUpperCase() + about.slice(2));
            put(today, [also, '!in:' + w[2], 'clock>=' + open, 'clock<' + less(w[1], 5)], go + ', ' + about);
            if (w[0] > end) put(sooner, [also, 'clock<' + w[0]], '*wait until ' + sayHour(w[0]) + '*, ' + go + ', ' + about);
            else if (w[0] > '19:00') put(sooner, [also, 'in:' + w[2], 'clock>=' + open, 'clock<' + w[0]], '*wait until ' + sayHour(w[0]) + '*, ' + about);
            end = w[1];
          });
          put(over, [also, 'clock>=' + less(end, 5)], '*wait until midnight*. Then try earlier.', LATE, s.id + '_over');
        });
        return;
      }
      if (!last) return;
      if (s.from) {            // the hour has come: no need to wait for it
        put(today, ['clock>=' + s.from].concat(s.to ? s.at ? ['in:' + s.at, 'clock<' + s.to] : ['clock<' + s.to] : []), s.now || last.replace(/\*wait until [^*]+\*,? ?(?:then )?/g, ''));
        if (s.to && s.at) put(today, ['clock>=' + less(s.from, 5), '!in:' + s.at, 'clock<' + less(s.to, 5)], s.now || last.replace(/\*wait until [^*]+\*,? ?(?:then )?/g, ''));
        put(sooner, ['clock<' + s.from], last);
      } else if (s.to && s.at) { put(today, ['in:' + s.at, 'clock<' + s.to], last); put(today, ['!in:' + s.at, 'clock<' + less(s.to, 5)], last); }
      else put(today, s.to ? ['clock<' + s.to] : [], last);
      if (s.to && s.ch) put(over, ['clock>=' + (s.at ? less(s.to, 5) : s.to)], '*wait until midnight*. Then: ' + last, LATE, s.id + '_over');
    });
    S.hints = S.hints.concat(today, sooner, over, [
      { id: 'any', tiers: ['Look at the hours of the evening: is there one that you have not seen yet?', 'People answer differently when you know more, and later in the evening than earlier.', 'If you have done what you can with this evening, let it run on. *wait until midnight*'] }
    ]);
  })();
  // The hour that a hint tells you to wait for stands in the timetable too, once you have read that far:
  // with what it is for, and where, unless that hour and that room have a line already.
  S.hints.forEach(function (h, i) {
    var step = STEPS.filter(function (s) { return s.id === h.id; })[0], said = h.tiers[2].split(/\*wait until ([^*]+)\*/), hour = said.length > 1 && hourSaid(said[said.length - 2]);
    if (!step || !hour || hour === '24:00') return;
    var gone = (said[said.length - 1] + ' ' + said[said.length - 3]).match(/\*go to the ([^*]+)\*/i), room = gone ? Object.keys(S.rooms).filter(function (r) { return S.rooms[r].name.toLowerCase() === 'the ' + gone[1]; })[0] : (/(?:^| )in:(\w+)/.exec(h.if) || [])[1];
    S.evening.events.push({ id: 'h_' + i, at: hour, room: room, label: step.text, if: function (St, ctx) {
      return (St.hintTier['h:' + h.id] || 0) >= 3 && nextHint(ctx) === h && !S.evening.events.some(function (e) { return e.at === hour && e.room === room && !/^h_/.test(e.id) && (!e.if || ctx.g.cond('A', e.if)); });
    } });
  });

  // ================================================================ PEOPLE, ONCE MORE
  // Their cards on the board; and a topic comes up as new again when they have something new to say of it.
  var ABOUT = {
    abel: { age: '63', role: 'The elevator man, and the clock’s' }, leonie: { age: '61', role: 'The owner, until midnight' }, lisle: { age: '“Eighty, dear, or thereabouts”', role: 'The lady in Room 12' }, thorne: { age: '45', role: 'The buyer' },
    bastien: { age: '52', role: 'The maître d’' }, stroud: { age: '56', role: 'The hotel doctor' }, ottilie: { age: '31', role: 'The singer' }
  };
  function stageAt(n) { return function (St) { return stage(St) >= n; }; }
  function lateAnd(clue) { return function (St) { return St.ch >= 2 && late(St) && !St.clues[clue]; }; }
  // a list of [when, tonight]: tonight, it comes up as new every evening that the condition holds
  var AGAIN = {
    abel: { madame: [stageAt(1), stageAt(2), stageAt(3), stageAt(4)], key: ['clue:ownhand'], forty: ['clue:tookabel'], tonightlog: [['clock>=22:05 !clue:swap ch>=3', 1]], lisle: [['clock>=22:00 !clue:neverdown', 1], 'n_named'], thorne: [['clock>=20:10 !clue:onetothree', 1]],
      rail: ['clue:rail_loose', 'clue:tookabel'], twenty: [[lateAnd('w_abel'), 1]], books: ['clue:gap', 'al_leonie'], ball1909: ['clue:log1909', 'solved:y1909'], muffler: ['clue:muffler clue:mittens'], card: [stageAt(3)], chalk: ['clue:abelwinds'], fallsoon: ['clue:tookabel'] },
    leonie: { sale: ['clue:tickets', 'al_leonie'], father: ['clue:hollow'], abel: ['clue:tickets', stageAt(3)], clock: ['clue:plate'], rail: ['clue:rail_loose'], fallsoon: ['clue:swap', 'al_leonie'], lisle: ['solved:alibi', 'n_named'], song: ['clue:minnow'], family: ['clue:minnow', 'solved:silhouette'], ottilie: ['al_leonie', 'n_told'], books: ['al_leonie'] },
    lisle: { room: ['clue:settlement'], knitting: ['clue:redwool|clue:mittens'], stairs: ['clue:nocane'], penhallow: ['clue:log1909|clue:certificate|clue:breath', 'solved:y1909'], mail: ['clue:letter'], finch: ['ch>=4', ['clue:swap clock>=22:05 !clue:needles', 1]], twenty: [[lateAnd('w_lisle'), 1], 'clue:nocane'], fire: ['clue:log1909'], clerks: ['solved:alibi'] },
    thorne: { offer: ['clue:garage', 'al_thorne'], plans: ['al_thorne'], contract: ['clue:clause'], third: ['clue:onetothree', 'clue:thorneclock'], tenminutes: ['clue:thorneclock'], leonie: ['al_thorne'], twenty: [[lateAnd('w_thorne'), 1]], ifdied: ['clue:clause'], fallsoon: ['al_thorne'] },
    bastien: { dinner: ['count:loops>=2', 'al_bastien'], silver: ['clue:pawn'], twenty: [[lateAnd('w_bastien'), 1]], trays: ['ch>=5'], ottilie: ['solved:silhouette'], lisle: ['ch>=3', 'n_named'], madame: ['clue:pawn'], fallsoon: ['al_bastien'] },
    stroud: { health: ['clue:orderly'], song: ['clue:emptychair'], twenty: [[lateAnd('w_stroud'), 1], 'clue:emptychair !clue:w_stroud'], certificate: ['clue:orderly'], hip: ['clue:nocane'], habit: ['al_stroud'], fallsoon: ['al_stroud'] },
    ottilie: { songs: [['clock>=21:40 !n_plan', 1]], lullaby: ['solved:silhouette'], from: ['solved:silhouette'], madame: ['solved:silhouette', 'al_ottilie|al_leonie'], twenty: [[lateAnd('w_ottilie'), 1]], minnow: [['s_minnow !solved:silhouette', 1]], note: ['clock>=22:30'], abel: ['clue:basket'], fallsoon: ['al_ottilie'] }
  };
  PEOPLE.forEach(function (who) {
    var N = S.npcs[who]; N.suspect = true; N.about = ABOUT[who];
    Object.keys(AGAIN[who]).forEach(function (t) {
      AGAIN[who][t].forEach(function (c, i) {
        var nightly = Array.isArray(c), key = 'asked:' + who + ':' + t;
        S.triggers.push({ id: (nightly ? 'n_' : '') + 'fresh_' + who + '_' + t + '_' + i, if: nightly ? c[0] : c, do: function (ctx) { delete ctx.S.flags[key]; delete ctx.S.pf.A[key]; } });
      });
    });
  });

  // They have just seen it, and nobody has yet said what it was. It wants saying once, to all of them.
  var LOOKING_UP = {
    abel: '@abel: I was looking for that wrench,\nsays Abel.\nHe has not understood. He is going to have to be told, and you would sooner do it once, in front of everybody.',
    leonie: '@leonie: Say it, clerk,\nsays Leonie Auberon.\n@leonie: And say all of it. You had us brought out here for something.',
    lisle: '@lisle: Not to me, dear,\nsays Miss Lisle.\n@lisle: You had better say it to them.',
    thorne: '@thorne: What did I just see?\nsays Mr. Thorne.\n@thorne: Somebody tell me what I just saw.',
    bastien: '@bastien: I screamed,\nsays Bastien Corvo.\n@bastien: We shall say that it was the doctor.',
    stroud: '@stroud: There is nothing in the world the matter with that hip,\nsays Dr. Stroud, slowly.',
    ottilie: '@ottilie: Go on, then,\nsays Ottilie.\n@ottilie: You’ve got the house, and you’ve got the light. I should start with her name.'
  };
  function lit(St) { return !!St.flags.n_light && !St.flags.n_named && !St.flags.n_lost; }
  Object.keys(LOOKING_UP).forEach(function (id) {
    var t = S.npcs[id].talk || {}, no = t.no ? [].concat(t.no).map(function (r) { return typeof r === 'string' ? { say: r } : r; }) : [];
    S.npcs[id].talk = { if: function (St) { return !lit(St) && (!t.if || !!t.if(St)); }, no: [{ if: lit, say: LOOKING_UP[id] }].concat(no) };
  });

  // ================================================================ NAMING HER
  S.accuse = {
    if: 'n_light !n_named !n_lost in:terrace',
    notYet: 'Not yet, and not here. They would have to have seen something first, all of them, with their own eyes.',
    suspects: ['lisle', 'thorne', 'bastien', 'stroud', 'ottilie', 'abel', 'leonie'],
    hows: [
      { id: 'wrench', label: 'Undid the bolts of the gallery rail, with Abel’s own wrench' },
      { id: 'saw', label: 'Sawed halfway through the gallery rail' },
      { id: 'ice', label: 'Let water freeze on the gallery floor' },
      { id: 'clock', label: 'Put the clock on ten minutes, to make somebody hurry' }
    ],
    whys: [
      { id: 'room', label: 'To stop the sale, and keep Room 12' },
      { id: 'log', label: 'Because of what Abel wrote down in 1909, and still remembers' },
      { id: 'sale', label: 'To have the hotel for nothing' },
      { id: 'silver', label: 'Because of the silver that has gone from the pantry' },
      { id: 'child', label: 'Because of a baby in a laundry basket' }
    ],
    answer: { who: 'lisle', how: 'wrench', why: 'log' },
    reveal: named
  };

  // ================================================================ THE CLOCKS
  // The dials in the paintings have no hands: the game puts them on (I.hands, in keepers-img.js), at the hour it is.
  // Every clock in the house says what the great clock says; your own watch goes by itself.
  // Measured in the pictures: 960 by 640, a thing’s 480 by 480. A dial that is dark, or has a shadow on it to be
  // looked at, gets none; nor does the end, where they are painted.
  S.dials = {
    time: function (St, thing) {
      if (St.ch >= 6) return St.choice.A === 'stop' ? 1439 : St.choice.A === 'wind' ? 1140 : 1440;
      var t = now(St);
      return thing === 'watch' && t >= hm('20:10') && !St.flags.al_thorne ? t - 10 : t;
    },
    at: {
      'scenes/lobby': { w: 960, h: 640, c: [333.5, 283], up: [0, -16], side: [14.5, 0], look: 'iron', fat: 2.2, marks: 'strokes' },
      'scenes/terrace': { w: 960, h: 640, c: [273, 194], up: [0, -58], side: [54, 8.2], look: 'iron', fat: 1.35, long: 0.84, marks: 'roman' },
      'scenes/works': { w: 960, h: 640, c: [751, 188], look: 'shadow', fat: 1.1,
        n: { 12: [745, 36], 1: [691, 69], 2: [653, 129], 3: [646, 198], 4: [657, 265], 5: [700, 312], 6: [752, 328], 7: [816, 313], 8: [852, 265], 9: [867, 182], 10: [862, 100], 11: [812, 43] } },
      'scenes/works-case': 'scenes/works', 'scenes/works-set': 'scenes/works', 'scenes/works-open': 'scenes/works',
      'scenes/works-after': 'scenes/works', 'scenes/works-aftercase': 'scenes/works', 'scenes/works-mended': 'scenes/works', 'scenes/works-mendedcase': 'scenes/works',
      // (only its lower right quarter is in the picture, with the numbers from the III to the VI)
      'scenes/gallery': { w: 960, h: 640, c: [115, -72], look: 'iron', n: { 3: [565, 45], 4: [508, 200], 5: [370, 327], 6: [80, 405] } },
      'scenes/gallery-loose': 'scenes/gallery',
      // (from behind, like the works; the shadows of its hands lie on the glass)
      'things/dialback': { w: 480, h: 480, c: [284.5, 272], look: 'shadow', fat: 1.15,
        n: { 12: [280, 87], 1: [208, 117], 2: [148, 180], 3: [108, 270], 4: [127, 365], 5: [180, 420], 6: [250, 431], 7: [332, 409], 8: [393, 326], 9: [406, 222], 10: [390, 151], 11: [344, 96] } },
      'things/dialback-light': 'things/dialback',
      'things/lobbyclock': { w: 480, h: 480, c: [246.6, 125.6], up: [0, -37], side: [33, -4.6], look: 'iron', fat: 1.5 },
      // (made for the mirror: its numbers go round to the left, and so do its hands)
      'things/w_bar_barclock': { w: 480, h: 480, c: [216.5, 213.5], up: [0, -87.5], side: [-81.2, -3.4], look: 'iron' },
      // (it lies askew, with its twelve toward the buckle)
      'things/watch': { w: 480, h: 480, c: [238.3, 241], up: [39.5, -50.4], side: [50.4, 39.5], look: 'iron', fat: 1.15 }
    }
  };

  // ================================================================ THE CHOICE, AND THE EPILOGUES
  var EPILOGUE = {
    strike: [
      'You shut the door of the clock case. The chalk goes by, all those neat white fives, and the printing over them, and then there is only the wood.\nOn the back of the dial the shadows of two iron hands come together and are one hand. Overhead the clock takes a breath, as it always does.\nOne. You count, because you always have. At the fourth stroke you look at the snow. It is coming down.\nAt the seventh, two floors below, a cork goes off, and stays off.\nTwelve.\nYou wait for the doormat. There is no doormat. There are four people in a room full of wheels, and one of them is blowing her nose.\n@abel: Well, now,\nsays Abel Finch.\n@abel: What comes next?\nNobody knows. It is a most peculiar feeling. You have not had it since the first time you wiped your feet.',
      'Leonie Auberon has taken something down off a nail. It is a folded card on a silk cord.\n@leonie: You owe me twelve of these, Mr. Finch.\nHe reads his own name, twelve times.\n@abel: I don’t remember it, ma’am.\n@leonie: No. I do. I’ll tell you as we go.\nThey dance the first at a quarter past midnight, on a floor made for two hundred couples, to one piano{pedal}. She tells him about a young man with sixty porters round him and his cap on crooked. She puts the cap straight before the first dance, and again before the second. By the fourth he is tilting it on purpose. You can see him do it.\nBastien Corvo carries out the last glass in the house on real silver, and stands holding the empty tray, and nobody tells him to put it down.',
      'Mr. Thorne has been standing at the office door with a pen ever since the last stroke.\n@leonie: No,\nsays Leonie Auberon.\nHe nods, slowly. He seems to have been expecting it for longer than he knew.\n@leonie: But there is a field at the bottom of my hill that would hold two hundred automobiles, if they had anything to come for.\n@thorne: What?\nShe holds up one finger. From the ballroom, through two walls, somebody is singing the song that is not on the program, and has got to the third line, and has not stopped for breath.\nHe listens to the end of the verse.\n@thorne: Location,\nsays Mr. Thorne.{ally}\nThe plow comes at six, with the sheriff behind it. Miss Lisle goes down the hill in the cab, with a rug over her knees that somebody has tucked in from habit. She asks if there will be a window.',
      'You have gone out on the terrace to look at the light. You come in again with snow on your shoulders, and wipe your feet, and over your head a very large clock begins to strike seven.\nYou stand quite still on the doormat until it has finished.\nIt is seven in the morning. You have never seen the lobby by daylight. It wants dusting. There are twelve dollars on your desk, in an envelope, squared with the edge of the blotter, and on the envelope, in Leonie’s handwriting:\n“You will have noticed that I have no night clerk. Stand up straight.”',
      'In March there is a postcard with the sea on it, and a very small handwriting, to get it all in. You read it to Noon.\nA postcard, in Abel’s handwriting:\n“Nine things so far. 1. Two lumps, and says one. 2. Can’t abide a gull. 3. Sings on stairs. 4. Would have said yes in 1909. 5. Cheats at cards. 6. Cried at the lighthouse and said it was the wind. 7. Had ink on her nose the night we opened. She told me herself. 8. Puts my cap straight. 9. I leave it crooked. A.F.”\nSomebody else has written up the side: “It is one lump.”'
    ],
    stop: [
      'You put your hand in past the wheels, flat. The pendulum comes into it like some large slow animal, and leans there, and stops.\nYou had never noticed how much noise it made.\nOutside the ground glass the snow is not coming down. It is not going up, either. It hangs in the air over Corliss, every flake in a place of its own, waiting to be told.\nIt is a minute to twelve.\n@ottilie: How long have we got?\n“As long as you like,” you say.\n@abel: Is that allowed?\nNobody says that it is not.\n@leonie: Then there is no hurry,\nsays Leonie Auberon. She has never said it before in her life, and it takes her a moment to see how it is done.',
      'They dance all twelve, and then somebody says “Again,” and there is no reason why not. The piano never gets to the end of the evening. There is always some of the pudding left. Mr. Thorne has not lost a cent since dinner. Dr. Stroud holds out his hands to look at them, now and then, for the pleasure of it: they are quite steady, at a minute to twelve.\nNobody has bought the Meridian. Nobody has closed it. Miss Lisle sits in the pantry, in a chair with a short leg, and has a room for life. Ottilie takes her in a cup of something hot, and stays outside the door until it has been drunk.{ally}\nAbel does not remember anything about the first forty years. But it is a long evening, and she tells it to him, from the beginning, and when she gets to the end he says, “Go on.”',
      'You keep the desk. Nobody arrives. From time to time you put on your coat, and go for a walk on the terrace among the snowflakes. You are getting to know them. It is a very good evening. You have been over it for flaws, and you have had the practice.\nAnd every so often, there is no saying how often, an old man in burgundy stops in front of you, with his cap not quite straight, and looks at you as if you had just come in out of the cold.\n@abel: You’ll be the new night clerk,\nhe says.\n@abel: You’re in luck. It’s only the one night.'
    ],
    wind: [
      '“TO BE RETURNED,” says the brass plate. This time you look for it, and there it is, under the crank, worn nearly away: a second arrow, going the other way round.\n@abel: You don’t want to do that,\nsays Abel Finch. He has read it over your shoulder.\n@abel: You’d not know any of us.\n“No,” you say. “But you would.”\nNobody has an answer ready. Ottilie Marchetti kisses you, on the ear, by mistake. Then Leonie Auberon takes hold of both your borrowed lapels, and sets them straight, and does not let go at once.\nIt is not heavy, going that way. It goes almost by itself. At each turn a stroke of chalk goes off the door, and you feel them leave, one after another, like people going home from a party: a tray, a trunk, a white light on a dial. A voice behind a door. Somebody small in slate blue, saying “Sit down, clerk.”\nThe last thing of all comes the other way. It is the front door of the house where you grew up. It was green. You are so pleased about it. You cannot think why.',
      'New Year’s Eve, 1929. Three feet of snow, and more coming.\nThe agency said: one night, twelve dollars, paid in advance. Over your head, as you wipe your feet, a very large clock begins to strike seven. You go in.\nA tall old man in burgundy is standing at the desk, as if he had been told to expect you.\n@abel: You’ll be the new night clerk,\nhe says. His eyes are wet. It will be the cold.\n@abel: You’re in luck. It’s only the one night.\nHe has a small brass key in his hand. He looks at it, and then he puts it back in his own pocket, and pats the pocket.\n@abel: Madame’s in the office. Forty years I’ve worked for that woman. The night we opened she stood on a chair, just there, and told sixty porters where to stand, and she had ink on her nose. I never mentioned it.\nHe sets his cap a little crooked, in the glass of the tall clock.\n@abel: I’m just going in to mention it.',
      'It is a quiet evening. You put four calls through. One of them is a cat.\nThere are eight at dinner, because they make you sit down. The old lady in lilac does not come. Mr. Finch had gone in to ask her, very civilly, if he might have his wrench back, and the doctor has been sitting with her ever since. You do not hear what it was about. A night clerk doesn’t. There is some singing, and the last song is not on the program, and the singer cannot get to the end of it, because the lady in the front row knows it too.{ally}\nAt midnight you are out on the terrace with everybody, and the clock strikes, and the snow goes on coming down, and you cheer. You have never seen any of these people before in your life. It seems rather a pity that it is only the one night.',
      'At six you go down the hill behind the plow, with twelve dollars. Mr. Finch comes out as far as the road to see you off. He shakes your hand, and goes on shaking it. He seems to be about to tell you something.\n@abel: No,\nhe says.\n@abel: You’d only think I was an old fool.\nThen he feels in his vest pocket.\n@abel: Hold on to this for me, would you? I’ve done with it.\nIt is somebody’s dance card. There are twelve names in it, and they are all the same name, and there is a fresh pencil tick by every one.\nHalfway down you find that you are humming. It is a lullaby of some sort. You cannot think where you picked it up. There is a silly bit in the middle, where there ought to be words.'
    ]
  };
  // whoever carried the other key has the whole of it, too
  var REMEMBERS = {
    strike: {
      leonie: '\nShe has not leaned on anything since ten to twelve. She tells people that it is a question of posture.',
      ottilie: '\nOttilie does not take her eyes off the front row for the whole of the song, and the front row is one person.',
      thorne: '\nHe puts the pen away, and finds half of Rider B in the pocket. He gives it to Bastien, to light something with.',
      bastien: '\nBastien has carried in the turbot four times, that he can remember, and he never wants to see it again. He says that it was perfect every time.',
      stroud: '\nThe doctor sits up all night in the lobby with a bucket beside him, shaking like a wet dog, and will not hear of going to bed. “I’m watching the clock,” he says. “It’s going the right way.”'
    },
    stop: {
      leonie: ' Leonie keeps her back to the stairs that go up to the tower. She knows what the next minute has in it, and she can wait.',
      ottilie: ' Ottilie has a coat on over the green dress, and will not take it off. She has got to the right clock at last, and she says that she would like to stand under it for a bit.',
      thorne: ' Mr. Thorne comes past the desk sometimes, looks up at the tall clock, and taps the glass. “Good,” he says. “Leave it.”',
      bastien: ' Bastien has tried, once, to serve breakfast. He looked at the windows for a time, and laid for supper.',
      stroud: ' He has gone through the whole wall of files, and written something kind at the bottom of every one.'
    },
    wind: {
      leonie: '\n“Have we met?” she asks you, across the fish. You say that you do not think so. She looks at your lapels. “No,” she says. “You must have one of those faces.”',
      ottilie: '\n“Do I know you?” says the singer, passing you the salt. You would remember, you say. She says that she would, too.',
      thorne: '\nMr. Thorne does not telephone anybody. He gives you a cigar, looks at it in your hand, and says, “Funny. Thought I owed you one.”',
      bastien: '\nThe maître d’ gives you the second helping without being asked, and watches you eat it. “You have carried plates?” he says. Never, you say. He seems disappointed in one of you.',
      stroud: '\nThe doctor comes down for his coffee and holds out his hands in front of him, and laughs. He tells you that you look well. He says that he does not know very much about it, but that you do.'
    }
  };
  // The Keeper of Last Dances, who always comes for something; and asks
  var KEEPER = {
    strike: 'One night that winter somebody in a gray coat comes in out of the snow, with a ledger, and asks if there is anything here that nobody will be needing again. There is a dance card on your desk, with twelve pencil ticks in it. “May I keep this?” she says. “I like them best when they are finished with.” On the way out she looks up for some time at the great clock. “One evening,” she says, and writes it down. “Returned.”',
    stop: 'Somebody does come, once. She walks up the hill in a gray coat, with a ledger, and the snow gets out of her way. She looks at the tall clock, and at a page. “Overdue,” she says, quite kindly, and does not press it. “May I keep this?” It is the dance card, which has been danced to rags. At the door she turns round. “It’s only a pendulum,” she says. “It will go, if you let it.”',
    wind: 'At the bottom of the hill somebody in a gray coat is standing beside the road with a ledger, stamping her feet. She asks you if you have anything in your pockets. “May I keep this?” she says, of the dance card. She writes: Returned, in full. “You don’t know what that was, do you?” “No,” you say. “No,” she says. “It was very well done.”'
  };
  S.choices = {
    if: 'n_finale solved:loop ch<6',
    title: 'Nearly twelve. It is your key.',
    options: [
      { id: 'strike', label: 'Let it strike', sub: 'Shut the case, and see what comes after midnight. What Abel has lost stays lost.' },
      { id: 'stop', label: 'Stop the pendulum', sub: 'Everybody is alive, and nobody has left yet. It could go on being the last minute of the year.' },
      { id: 'wind', label: 'Give the evenings back', sub: '“To be returned.” Abel would have everything again that he paid. You would not remember one of them.' }
    ],
    done: function (ctx) {
      var St = ctx.S, c = EPILOGUE[St.choice.A] ? St.choice.A : 'strike', a = helper(St), nights = words(Math.max(2, n0(St, 'loops')));
      var fill = function (t) { return t.replace('{nights}', nights).replace('{pedal}', St.flags.n_oiled ? ' with a pedal that no longer squeaks' : ' and the ghost of a squeak').replace('{ally}', (a && REMEMBERS[c][a]) || ''); };
      St.p.A.talking = null; St.p.A.watching = null;
      ctx.act('ch:6');
      EPILOGUE[c].forEach(function (t) { ctx.say(fill(t)); });
      ctx.say(KEEPER[c]);
      ctx.act('end');
    }
  };
  S.epilogues = { strike: EPILOGUE.strike.join('\n'), stop: EPILOGUE.stop.join('\n'), wind: EPILOGUE.wind.join('\n') };

  S.keepsake = {
    name: 'a dance card', keeper: 'Keeper of Last Dances',
    label: 'New Year’s Ball, 1909. Twelve dances, all promised to one name. It kept very well in a clock.',
    svg: '<path d="M12 5h20a3 3 0 0 1 3 3v32a3 3 0 0 1-3 3H12z" fill="#f4ead2" stroke="#8a6f45" stroke-width="1.4"/><path d="M12 5v38" stroke="#b0453c" stroke-width="2.4"/><path d="M17 11h13" stroke="#c49a45" stroke-width="1.8" stroke-linecap="round"/><path d="M17 17h12M17 21h12M17 25h12M17 29h12M17 33h12M17 37h12" stroke="#8a7a5c" stroke-width="1.1" stroke-linecap="round" stroke-dasharray="7 2 3 2"/><path d="M12 24C4 26 4 38 9 44" fill="none" stroke="#b0453c" stroke-width="1.4" stroke-linecap="round"/><path d="M37 22l3 1.2-6 16-2.6 2-.2-3.2z" fill="#5f7f86" stroke="#2f4d59" stroke-width="1"/>'
  };

  // ================================================================ WHAT THE EVENING IS ASKING
  S.mysteries = [
    { id: 'purring', title: 'Who is ringing from Room 14?', if: 'has:clockkey|count:loops>=1', text: 'Room 14 has been empty since October. Its lamp is lit on your switchboard, and somebody up there is purring.', done: 'solved:switchboard|ch>=6', answer: 'Noon, the hotel cat. She sleeps in the empty bed, and knocks the telephone off its hook when she would like a saucer of milk.' },
    { id: 'seven', title: 'Why is it seven o’clock again?', if: 'clue:seven', text: 'The clock struck midnight, the snow went up, and it was seven. Everybody else is having this evening for the first time.', done: 'solved:loop|ch>=6', answer: 'There is a second spring in the great clock. When somebody falls, Abel winds it back twelve turns, and pays for it with a memory of Leonie. Whoever carries a clock key remembers.' },
    { id: 'myhand', title: 'Who wrote to me in my own handwriting?', if: 'clue:ownhand', text: 'A note was pinned up in a case that has not been opened for years, and the g’s are mine.', done: 'solved:loop|ch>=6', answer: 'You did, on some evening that you did not have the key for. What is shut up in the clock case at midnight stays. You do not remember it, and you had thought of that.' },
    { id: 'rail', title: 'How did the rail give way?', if: 'count:loops>=1', text: 'Abel had it off and painted it in the spring. He says that it is as sound as a ship.', done: 'solved:accident|ch>=6', answer: 'It is as sound as a ship, until twenty past nine. Then somebody undid both the bolts, with Abel’s own wrench.' },
    { id: 'tenminutes', title: 'Where did ten minutes go?', if: 'clue:tenmin', text: 'At ten past eight every clock in the hotel jumped to twenty past. Only my own watch did not.', done: 'clue:thorneclock|clue:wire|ch>=6', answer: 'Mr. Thorne put the master clock on by hand. Leonie will sign only when her own clock strikes twelve, and the bank’s wire closes at the real one.' },
    { id: 'yellow', title: 'Why is the silver turning yellow?', if: 'clue:fork', text: 'The forks at dinner were silver at the handle and brass at the tips. Nobody opened a grand hotel with those.', done: 'caught:bastien_silver|clue:pawn|ch>=6', answer: 'Bastien has been pawning the real silver, piece by piece, since the bank stopped in October. He paid eleven people’s wages with it, and laid plate in its place, so that Madame should not know.' },
    { id: 'minnow', title: 'Who is Minnow?', if: 'clue:note|clue:minnow', text: '“Meet me under the clock at five to midnight. I will be wearing green.” It is signed with one word, and Leonie Auberon has gone quite white.', done: 'solved:silhouette|clue:met|ch>=6', answer: 'Ottilie Marchetti. Leonie’s father took her down in the elevator in a laundry basket, thirty years ago, when she was seven months old.' },
    { id: 'doctor', title: 'What is wrong with the doctor’s diploma?', if: 'clue:diploma', text: 'It is a handsome piece of parchment, dated 1869. Dr. Stroud is fifty-six.', done: 'clue:orderly|ch>=6', answer: 'It was his uncle’s. This Percival Stroud was an orderly in the war. He knows very little about keeping people alive, and more than anybody in Corliss about how long they have been dead.' },
    { id: 'ice', title: 'Why were Mrs. Penhallow’s hands so cold?', if: 'clue:log1909', text: 'She had come straight out of a heated room, in furs. Abel took her hand, and wrote it down, and has thought about it for twenty years.', done: 'solved:y1909|ch>=6', answer: 'She had been dead for nearly three hours. Miss Lisle put her hat on, and took her to the ball.' },
    { id: 'meantfor', title: 'Whom was the rail meant for?', if: 'solved:accident', text: 'Leonie had never gone out on that gallery at midnight in her life. Nobody could have known that she would.', done: 'solved:tonight|ch>=6', answer: 'Abel, who has leaned on that rail at every New Year for forty years. On Thursday he was going to tell the archive what he remembers about 1909.' }
  ];

  // ================================================================ TRY ANYTHING (story verbs)
  function nameOf(ctx, o) {
    if (!o) return null;
    var e = o.t === 'item' ? S.items[o.id] : o.t === 'feat' ? S.features[o.id] : o.t === 'npc' ? S.npcs[o.id] : null;
    if (!e) return null;
    if (o.t === 'npc' || e.proper || e.article === '') return e.name;
    return (e.article || 'the') + ' ' + e.name;
  }
  function fun(none, some) {
    return function (ctx) {
      var nm = nameOf(ctx, ctx.ev && ctx.ev.o);
      ctx.to(ctx.me, nm && some ? some.replace(/\{it\}/g, nm).replace(/\{It\}/g, nm.charAt(0).toUpperCase() + nm.slice(1)) : none);
    };
  }
  S.verbs = {
    wind: fun('You wind your own watch. It is a night for being sure of something.', 'You look for somewhere to wind {it}, and there isn’t one.'),
    breathe: fun('You take a long breath. Floor wax, coal smoke, and a very little lavender.', 'You breathe on {it}, and give it a rub with your sleeve. Bastien would approve.'),
    sleep: fun('A night clerk may close one eye. You try it. The other one is worse company than you had expected.', 'You are not paid to sleep on {it}.'),
    eat: fun('You find half a biscuit in the borrowed jacket. It is not your biscuit. You eat it.', 'You are hungry, but not for {it}.'),
    drink: fun('There is a carafe of water under the desk. It tastes of the glass.', 'You think better of drinking {it}.'),
    cry: fun('You go and look at the key rack until it is over. It has a great many keys on it.', 'You would sooner not cry on {it}. Somebody has polished it.'),
    think: fun('You think it over. What you know is on the case board, and what you mean to do about it is in the Notes tab.', 'You think about {it}. Look at it closely: *examine* it.'),
    jump: fun('You jump. The chandelier says something, a long way up.', 'You consider {it}, and the twelve dollars, and do not jump on it.'),
    dance: fun('You waltz a few steps with nobody. The floor of this hotel knows how, and more or less does it for you.', 'You take a turn with {it}. You have had worse partners, and so has it.'),
    sing: fun('You sing a line of something under your breath, and stop. It was the one that isn’t on the program.', 'You sing to {it}. It would rather have Miss Marchetti.'),
    hum: fun('You hum. It climbs, and turns round, and comes home again, with a gap in the third line.', 'You hum at {it}.'),
    whistle: fun('You whistle{fx:whistle}. Forty years ago that would have brought sixty porters.', 'You whistle at {it}.'),
    shout: fun('“Hello?” you call. The hotel passes it along from room to room, and hands it back.', 'You shout at {it}. It has been shouted at by experts.'),
    call: fun('“Hello?” you call. The hotel passes it along from room to room, and hands it back.', 'You call to {it}.'),
    pray: fun('You shut your eyes for a moment. You ask for five more minutes. It is what everybody in here asks for.', 'You shut your eyes for a moment, with your hand on {it}.'),
    smile: fun('You smile. It is in the agency’s letter: CIVIL, AWAKE, AND SMILING IF POSSIBLE.', 'You smile at {it}.'),
    nod: fun('You nod, to nobody in particular. A night clerk’s nod can mean almost anything.', 'You nod to {it}.'),
    wave: fun('You wave. The mirror at the end of the lobby waves back a little late.', 'You wave to {it}.'),
    kick: fun('You kick the skirting board. It has been kicked before, in about the same place.', 'You kick {it}, not very hard. You are sorry at once.'),
    hit: fun('You hit the air. It is only air, and none of this was its idea.', 'You bring your fist down on {it}, and shake your fingers for some time.'),
    knock: fun('You knock on wood. It is a habit that one gets into here.', 'You knock on {it}. Nobody answers.'),
    hug: fun('You put your arms round yourself. The jacket was made for somebody larger, who seems to have been kind.', 'You put your arms round {it} for a moment. Nobody saw.'),
    kiss: fun('You kiss your fingers for luck, and touch the clock key.', 'You kiss {it}, quickly. It is New Year’s Eve.'),
    climb: fun('There is nothing here to climb but stairs.', 'You are not going to climb {it}. There has been enough of that.'),
    swim: fun('The nearest water is the harbor, and it is frozen, and it is three miles down.', 'You can’t swim in {it}.'),
    wake: fun('You pinch your arm. It hurts, and it is still this evening.', 'You leave {it} as it is.'),
    sit: fun('You sit down for a minute. Your feet tell you how many evenings this has been.', 'You sit on {it} for a minute.'),
    lean: fun('You lean. You have become rather particular about what on.', 'You try {it} with one finger first. Then you lean on it.'),
    fix: fun('It would be a long list.', 'There is nothing wrong with {it} that you could put right.'),
    pick: fun('You haven’t the time to be particular.', 'You leave {it} where it is.')
  };

  // ================================================================ OPENING
  S.onStart = { say: S.chapters[0].intro, do: function (ctx) { var St = ctx.S; St.home = {}; for (var k in St.items) St.home[k] = St.items[k]; St.kase = {}; } };

  // ================================================================ WORDING FOR THE ENGINE AND THE PAGE
  S.ui = {
    alone: 'There is nobody here to take it.',
    soloChat: 'You say it out loud. The hotel passes it along from room to room, and hands it back.',
    chooseNote: 'Choose as if it were going to strike.',
    loading: 'Winding the great clock…',
    finding: 'Lighting the lamps on the hill…',
    accuseBanner: 'They have all seen it. Tell them what it was that they saw.',
    accuseKicker: 'On the terrace',
    accuseSolo: 'Everybody turns round.',
    noHint: 'Nothing presses. Look round the hotel, or look over the case board.',
    endButton: 'The last page of the register',
    told: 'That was the evening of December 31, 1929.',
    stay: 'Stay in the Meridian',
    endPortrait: 'abel',
    nameA: 'Night clerk'
  };

  // ================================================================ brain teasers
  // Nothing here belongs to the plot. They are what people in a hotel ask one another when it snows.
  var INKY = ' stroke="#2b332f" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"';
  function range(n, f) { var s = '', i; for (i = 0; i < n; i++) s += f(i); return s; }
  // a clock with both hands straight up
  function noonFace(x, y, r) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#fbf4de"' + INKY + '/>' +
      range(12, function (i) { var a = i * Math.PI / 6, q = i % 3 ? 0.86 : 0.78; return '<path d="M' + (x + Math.sin(a) * r * q).toFixed(1) + ' ' + (y - Math.cos(a) * r * q).toFixed(1) + 'L' + (x + Math.sin(a) * r * 0.93).toFixed(1) + ' ' + (y - Math.cos(a) * r * 0.93).toFixed(1) + '"' + INKY + '/>'; }) +
      '<path d="M' + x + ' ' + y + 'V' + (y - r * 0.5) + '" fill="none" stroke="#7a2f38" stroke-width="5" stroke-linecap="round"/><path d="M' + x + ' ' + y + 'V' + (y - r * 0.74) + '"' + INKY + '/><circle cx="' + x + '" cy="' + y + '" r="3.4" fill="#2b332f"/>';
  }
  // one glass, seen from the side: full or empty
  function stem(x, full) {
    return '<path d="M' + (x - 15) + ' 56Q' + (x - 15) + ' 92 ' + x + ' 94Q' + (x + 15) + ' 92 ' + (x + 15) + ' 56Z" fill="#f4f8f6"' + INKY + '/>' +
      (full ? '<path d="M' + (x - 14.2) + ' 64Q' + (x - 13) + ' 91 ' + x + ' 92.6Q' + (x + 13) + ' 91 ' + (x + 14.2) + ' 64Z" fill="#e3b04b"/><g fill="#fff6d8"><circle cx="' + (x - 4) + '" cy="74" r="1.4"/><circle cx="' + (x + 5) + '" cy="80" r="1.2"/><circle cx="' + (x + 1) + '" cy="69" r="1"/></g>' : '') +
      '<path d="M' + x + ' 94V122M' + (x - 11) + ' 123H' + (x + 11) + '" fill="none"' + INKY + '/>';
  }
  // a burned match, from the head to the tail
  function match(x1, y1, x2, y2) { return '<path d="M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2 + '" stroke="#8a6a44" stroke-width="5.4" stroke-linecap="round"/><circle cx="' + x1 + '" cy="' + y1 + '" r="4" fill="#2a2320"/>'; }
  function banknote(x, y) { return '<rect x="' + x + '" y="' + y + '" width="34" height="18" rx="2" fill="#a9c7a0"' + INKY + '/><circle cx="' + (x + 17) + '" cy="' + (y + 9) + '" r="5" fill="#e6efdd" stroke="#4d6b48"/>'; }

  // the hotel as a child draws it: two wings, a tower with a cross in it, a roof, and a front door
  var DRAWING = {
    pts: [[46, 196], [146, 196], [194, 196], [294, 196], [46, 118], [126, 118], [214, 118], [294, 118], [126, 58], [214, 58], [170, 18]],
    lines: [[0, 1], [1, 2], [2, 3], [1, 2, -58], [0, 4], [3, 7], [4, 5], [5, 6], [6, 7], [5, 8], [6, 9], [8, 9], [8, 10], [9, 10], [5, 9], [6, 8]]
  };

  // Nobody puts a teaser to you while a mother is finding her daughter, or when the whole house is out in the snow looking up.
  var ASKING = 'ch>=1 !n_wind !n_met !n_light !n_finale';
  S.riddles = [
    { id: 'hands', by: 'abel', if: ASKING + ' clock<23:00|clock>=23:25', title: 'One hand over the other', worth: 40,
      ask: 'Forty years I’ve had that clock to look at. The long hand goes over the top of the short one, and off he goes again. He’s very regular about it. He isn’t as regular as you’d think.',
      spec: { kind: 'answer', type: 'number', answer: 22, unit: 'times', max: 99, w: 340, h: 132, svg: '<rect width="340" height="132" rx="10" fill="#4a3038"/>' + noonFace(170, 66, 56),
        prompt: 'At midnight the long hand of a clock lies exactly over the short one. How many times does that happen again, up to and including the next midnight?', ask: 'How many times?',
        near: { 24: 'That’s what I said, for about ten years. Then I sat down on my stool and watched them do it.', 23: 'Nearer than I was. Have a look at them between eleven and one.', 21: 'You’ve left the last one out. Midnight counts, at the far end.', 11: 'That’s only as far as noon. They’ve the whole evening still to come.', 12: 'That’s only half the day, and it’s one too many for that.' } },
      hints: ['They don’t meet at one o’clock. By the time the long hand gets there, the short one has moved along a little.', 'They meet at about five past one, then at about eleven minutes past two. Every meeting is a little later in its hour. Go on as far as eleven.', 'After five to eleven the next meeting is noon itself. So there are eleven of them in the first half of the day, and not twelve.'],
      done: 'Twenty-two. It took me a day and a night on a folding seat to find that out, and Rafferty had to send me up my sandwiches.',
      why: 'In twelve hours the long hand goes round twelve times and the short hand goes round once, so the long one catches up with it eleven times. The meeting you expect between eleven and twelve is noon itself. Twice eleven is twenty-two.' },

    { id: 'dollar', by: 'leonie', if: ASKING + ' !in:office', title: 'The other dollar', worth: 30,
      ask: 'This is how we find out whether a night clerk can be left alone with a cash drawer. My father put it to me when we opened. I was cross for two days.',
      spec: { kind: 'answer', type: 'choice', answer: 'nobody', w: 340, h: 96, svg: '<rect width="340" height="96" rx="10" fill="#e9dcc2"/><g font-family="Georgia, serif" font-size="13" fill="#4a3038" text-anchor="middle"><text x="62" y="84">the till</text><text x="170" y="84">the bellboy</text><text x="278" y="84">the salesmen</text></g><rect x="22" y="26" width="80" height="38" rx="4" fill="#7a5a3a"' + INKY + '/><path d="M22 40H102" stroke="#2b332f" stroke-width="1.4"/><circle cx="62" cy="51" r="4" fill="#d9b25a"' + INKY + '/>' + banknote(144, 24) + banknote(158, 40) + banknote(224, 34) + banknote(261, 34) + banknote(298, 34),
        options: [{ id: 'boy', label: 'The bellboy' }, { id: 'till', label: 'It is in the till' }, { id: 'men', label: 'The salesmen' }, { id: 'nobody', label: 'Nobody: there is no other dollar' }],
        prompt: 'Three salesmen share a suite for the week, and pay nine dollars each. Then the clerk finds that the suite is only twenty-two, and sends the bellboy up with the other five dollars. The boy can’t share five among three, so he gives each man one dollar back, and keeps two. Now each man has paid eight dollars, and three times eight is twenty-four. The boy has two. That makes twenty-six. But they paid twenty-seven!', ask: 'Who has the other dollar?',
        near: { boy: 'He has two, and he is ashamed of them. He has not got three.', till: 'There are twenty-two dollars in the till. That is the price of the suite, and it is right.', men: 'They have one each. That is three, and you have counted them.' } },
      hints: ['Leave the sum alone and go and look. How much is there in the till, how much in the boy’s pocket, and how much with the salesmen?', 'Twenty-two, and two, and three. What does that come to?', 'The men have paid twenty-four dollars. Where are those twenty-four now? The boy’s two are already among them.'],
      done: 'Nobody. You may have the key to the drawer. I should tell you that the bellboy in the story is supposed to have become a banker.',
      why: 'The twenty-four dollars that the men have paid are in two places: twenty-two in the till, and two in the boy’s pocket. So the boy’s two are part of the twenty-four, and there is no sense in adding them a second time. Add the three that went back, and there are all twenty-seven.' },

    { id: 'glasses', by: 'bastien', if: ASKING, title: 'Six glasses, one touch', worth: 20,
      ask: 'My first headwaiter gave me this on my first morning, my friend: six glasses, and no explanation. I stood before them until lunch. Then he put out one hand, and I went home and wrote to my mother.',
      spec: { kind: 'answer', type: 'spot', answer: 'g2', w: 340, h: 150, svg: '<rect width="340" height="150" rx="10" fill="#c39a86"/><rect x="0" y="122" width="340" height="28" fill="#f3efe4"/><path d="M0 122H340" stroke="#d8ccb8" stroke-width="2"/>' + range(6, function (i) { return stem(45 + i * 50, i < 3); }),
        spots: [1, 2, 3, 4, 5, 6].map(function (n) { return { id: 'g' + n, x: 45 + (n - 1) * 50, y: 84, r: 24, label: 'Glass ' + n + (n < 4 ? ', full' : ', empty') }; }),
        prompt: 'Three full glasses stand in a row, and then three empty ones. They should go full, empty, full, empty, full, empty, with every glass standing where it stands now. You may touch only one of them.', ask: 'Which one do you touch?',
        near: { g1: 'No, no. The first is full, and he is meant to be full. Leave him in peace.', g3: 'But the third is full, and should be full! It is not he who is the trouble.', g4: 'He is empty, as he should be. A model glass.', g5: 'Ah! He wants filling, that is so. But with what, my friend? If you touch him, you have touched your one glass, and he is still empty.', g6: 'The last one is empty, and nobody wants him otherwise.' } },
      hints: ['Look for the glasses that are wrong. There are only two of them.', 'The second is full and should be empty. The fifth is empty and should be full.', 'You may touch only one glass. Nobody has said that you may not pick it up.'],
      done: 'You pour! But of course one pours, it is a glass. And then you put it back where it was, and say nothing at all, like a professional.',
      why: 'Only the second glass and the fifth are wrong, and the one has just what the other needs. Pick up the second, pour it into the fifth, and put it back in its place.' },

    { id: 'mittens', by: 'lisle', if: ASKING, title: 'Mittens in the dark', worth: 35,
      ask: 'I do like a tidy basket. But the lamp went out, dear, and now everything has gone in together, and I can’t tell one color from another.',
      spec: { kind: 'answer', type: 'number', answer: 12, unit: 'mittens', max: 99, w: 340, h: 112, svg: '<rect width="340" height="112" rx="10" fill="#4a3f52"/>' + range(11, function (i) { var x = 38 + (i % 6) * 50 + (i > 5 ? 24 : 0), y = i > 5 ? 60 : 18, c = i % 2 ? '#b9b6bd' : '#b79ac9'; return '<g transform="translate(' + x + ' ' + y + ') rotate(' + (i * 37 % 40 - 20) + ')' + (i % 3 ? '' : ' scale(-1 1)') + '"><path d="M-9 26V6Q-9 -8 1 -8Q11 -8 11 6V11Q17 5 19 9Q21 14 11 21V26Z" fill="' + c + '"' + INKY + '/><path d="M-10 26H12V33H-10Z" fill="#efe7f2"' + INKY + '/></g>'; }),
        prompt: 'In the basket there are six pairs of lilac mittens and five pairs of gray ones, all mixed up, and it is quite dark. How many mittens must you take out to be certain of a pair that you can wear: both of one color, and one for each hand?', ask: 'How many, to be certain?',
        near: { 3: 'That would do for stockings, dear. A mitten knows which hand it is for.', 11: 'Eleven might all be for the left hand, dear. People do have such luck.', 2: 'If you were very lucky, dear. I did say certain.', 7: 'Six lilac lefts and one gray left. It would look so odd.', 13: 'One fewer will do it, dear. We mustn’t be greedy.' } },
      hints: ['Never mind good luck. Think of the worst luck there is: how many could you take, and still not have a pair?', 'You might take nothing but mittens for the left hand.', 'There are six lilac lefts and five gray lefts. That is eleven, and not a pair among them.'],
      done: 'Twelve. How quick you are, dear. I always think that it’s the last one that counts.',
      why: 'If your luck is as bad as it can be, you take all the left-hand mittens first, six lilac and five gray: eleven, and no pair. The next one has to be for the right hand, and whichever color it is, its partner is waiting.' },

    { id: 'spoon', by: 'stroud', if: ASKING, title: 'A spoonful of brandy', worth: 35,
      ask: 'I’ve a glass of brandy here, and a glass of water to keep it company. I once put this to a tent full of surgeons, and they very nearly came to blows.',
      spec: { kind: 'answer', type: 'choice', answer: 'same', w: 340, h: 126, svg: '<rect width="340" height="126" rx="10" fill="#a9c7b9"/><rect x="0" y="104" width="340" height="22" fill="#7d6a58"/>' + ['#c8793a', '#dcecf0'].map(function (c, i) { var x = 92 + i * 156; return '<path d="M' + (x - 30) + ' 24L' + (x - 24) + ' 104H' + (x + 24) + 'L' + (x + 30) + ' 24Z" fill="#f6faf8"' + INKY + '/><path d="M' + (x - 26.9) + ' 48L' + (x - 23) + ' 102.6H' + (x + 23) + 'L' + (x + 26.9) + ' 48Z" fill="' + c + '"/>'; }).join('') + '<path d="M152 60Q170 44 188 58" fill="none" stroke="#2b332f" stroke-width="1.6"/><path d="M182 52L189 59L180 61" fill="none"' + INKY + '/><path d="M188 78Q170 94 152 80" fill="none" stroke="#2b332f" stroke-width="1.6"/><path d="M158 86L151 79L160 77" fill="none"' + INKY + '/>',
        options: [{ id: 'water', label: 'Water in the brandy' }, { id: 'brandy', label: 'Brandy in the water' }, { id: 'same', label: 'Exactly as much of each' }],
        prompt: 'One glass holds brandy, and the other holds just as much water. You put one spoonful of the brandy into the water, and stir. Then you put one spoonful of that mixture back into the brandy.', ask: 'Now which is there more of: water in the brandy, or brandy in the water?',
        near: { water: 'Is there? Then where has the rest of the brandy gone? I haven’t touched it. I give you my word.', brandy: 'That’s what the surgeons said, the loud ones. But the spoon that went back had a little brandy in it too.' } },
      hints: ['Don’t work out the spoonfuls. Look at the two glasses when it’s all over. How full is each of them?', 'Each is just as full as it was. So if some of the brandy is missing from its own glass, something has taken its place.', 'What has taken its place is water. And the brandy that is missing is in the other glass, every drop.'],
      done: 'Exactly as much. Two of those surgeons never spoke to me again. Your very good health.',
      why: 'Both glasses end up as full as they began. So whatever brandy has left the one has been replaced by just that much water, and the missing brandy is all in the other. It doesn’t matter how big the spoon is, or how well you stir.' },

    { id: 'sellers', by: 'thorne', if: ASKING, title: 'Three men, one hotel', worth: 30,
      ask: 'Business question. Take your time. I took eleven seconds.',
      spec: { kind: 'answer', type: 'choice', answer: 'second', w: 340, h: 118, svg: '<rect width="340" height="118" rx="10" fill="#d9c49a"/>' + ['#5a4a3a', '#7a2f38', '#4a5a6e'].map(function (c, i) { var x = 62 + i * 108; return '<path d="M' + (x - 26) + ' 118Q' + (x - 26) + ' 80 ' + x + ' 80Q' + (x + 26) + ' 80 ' + (x + 26) + ' 118Z" fill="' + c + '"' + INKY + '/><circle cx="' + x + '" cy="58" r="17" fill="#f0d0b2"' + INKY + '/><path d="M' + (x - 24) + ' 46H' + (x + 24) + 'M' + (x - 15) + ' 46V' + (30 - i % 2 * 6) + 'H' + (x + 15) + 'V46Z" fill="#2b332f"' + INKY + '/><path d="M' + (x - 6) + ' 66Q' + x + ' 70 ' + (x + 6) + ' 66" fill="none"' + INKY + '/><text x="' + x + '" y="108" text-anchor="middle" font-family="Georgia, serif" font-size="15" fill="#fff6e0">' + (i + 1) + '</text>'; }).join(''),
        options: [{ id: 'first', label: 'The first' }, { id: 'second', label: 'The second' }, { id: 'third', label: 'The third' }],
        prompt: 'Three men each want to sell you the same hotel. The honest one owns it. Each of the three either always tells the truth, or always lies. The first says: “The second man is a liar.” The second says: “The third man is a liar.” The third says: “They are both liars.”', ask: 'Which of them do you pay?',
        near: { first: 'Then the second’s a liar. So the third isn’t. And the third just called your man a liar.', third: 'Then the other two are liars. But the first one said so about the second. So he told you the truth. Try again.' } },
      hints: ['Take them one at a time. Say that the first man is honest, and see where it gets you.', 'If the first is honest, the second lies, and so the third must be honest as well. But the third calls the first a liar. So it isn’t the first.', 'If the third were honest, both of the others would be liars. But then what the first man says about the second would be true.'],
      done: 'The second. Correct. I’d still have had my lawyer read it.',
      why: 'If the first were honest, the third would have to be honest too, and the third calls him a liar. If the third were honest, the first would be a liar who had told the truth. Only the second fits: he is honest, and the other two both lie.' },

    { id: 'hamper', by: 'ottilie', if: ASKING, title: 'First in, last out', worth: 45,
      ask: 'I grew up in baggage cars. The costume hamper goes in first, so of course it comes out last, and the train never waits. I’ve done this one in the dark, with a flashlight in my teeth.',
      spec: { kind: 'blocks', rows: ['.HHcc', 'gHH..', 'g..ff', 'gibbd', '.ieed'], goal: { id: 'H', x: 3, y: 3 }, door: 'e',
        prompt: 'Slide the trunks and boxes about until the hamper stands in the corner by the door. Everything slides, in any direction. Nothing lifts.',
        looks: { H: { way: 'both', c: '#6fae86', label: 'Hamper' }, b: { way: 'both', c: '#8d7a63' }, c: { way: 'both', c: '#a8653a' }, d: { way: 'both', c: '#5a6f7c' }, e: { way: 'both', c: '#7a4a52' }, f: { way: 'both', c: '#8d7a63' }, g: { way: 'both', c: '#5a6f7c' }, i: { way: 'both', c: '#a8653a' } } },
      hints: ['It wants to go down and to the right. But so long as it stands where it does, nothing else has room to move. So who goes first?', 'The hamper does. Slide it down one square, and then you can clear the whole of the side that it is going to.', 'Hamper down. The top trunk to the left, the one on the right up, and the hamper across to the right. Now pack everything that lies under it over to the left.'],
      done: 'And the band’s still playing us in. You’d do for a stagehand.',
      why: 'The hamper has to move first, one step down, to let the top trunk past it. After that it can go across to the right, and everything that was in its way below goes over to the left, where it came from. It can be done in ten slides.' },
    { id: 'drawing', on: 'stool', if: ASKING, title: 'The hotel, in one line', worth: 25,
      ask: 'You drop your pencil, and go down after it. On the underside of the clerk’s stool some guest’s child has drawn the hotel in white chalk, a good many years ago, and printed under it: WITHOUT TAKING YOUR CHALK OFF. A grown-up hand has added: I can. J.A. And under that, in the first hand: HE LIFTED IT.',
      spec: { kind: 'trace', w: 340, h: 226, pts: DRAWING.pts, lines: DRAWING.lines, svg: '<rect width="340" height="226" rx="10" fill="#4d3524"/>' + range(4, function (i) { return '<path d="M0 ' + (45 + i * 46) + 'H340" stroke="#33220f" stroke-width="2"/><path d="M0 ' + (20 + i * 46) + 'Q90 ' + (12 + i * 47) + ' 170 ' + (22 + i * 46) + 'T340 ' + (18 + i * 46) + 'M0 ' + (33 + i * 46) + 'Q120 ' + (40 + i * 45) + ' 340 ' + (31 + i * 46) + '" fill="none" stroke="#5c4230" stroke-width="2.4"/>'; }) + '<g fill="#f4ecd6" opacity=".5">' + range(9, function (i) { return '<circle cx="' + (30 + i * 37 % 290) + '" cy="' + (16 + i * 23 % 80) + '" r="1.8"/>'; }) + '</g>',
        prompt: 'Draw the hotel in one line. Go along every line once, and only once, without lifting the chalk.' },
      hints: ['Count the lines that meet at each corner. Where there is an even number you can come in and go out again.', 'There are only two corners where an odd number of lines meet. The chalk has to start at one of them and stop at the other.', 'They are the two sides of the front door. Start at one, and you will finish at the other.'],
      done: 'There. Nobody lifted anything. You look round the lobby for somebody to tell.',
      why: 'Every time the chalk passes through a corner it uses up two lines, one in and one out. So a corner with an odd number of lines must be where you start or where you stop, and there are just two: the two sides of the front door. It is where one starts, with a hotel.' },

    { id: 'wrongside', on: 'dialback', if: ASKING, title: 'Eleven and one is ten', worth: 30,
      ask: 'Somebody who had a long night of it, some other winter, has stuck burned matches to the ground glass with candle wax, low down among the backward numbers. They make a sum, and the sum is wrong.',
      spec: { kind: 'answer', type: 'number', answer: 0, unit: 'matches', max: 9, w: 340, h: 128, svg: '<rect width="340" height="128" rx="10" fill="#dfe7ea"/><g fill="none" stroke="#b4c2c8" stroke-width="7" opacity=".55"><path d="M8 118Q170 60 332 118"/></g>' + match(40, 34, 74, 94) + match(74, 34, 40, 94) + match(94, 34, 94, 94) + match(126, 64, 158, 64) + match(142, 48, 142, 80) + match(190, 34, 190, 94) + match(218, 56, 250, 56) + match(218, 74, 250, 74) + match(272, 34, 306, 94) + match(306, 34, 272, 94),
        prompt: 'The matches say that eleven and one is ten. What is the smallest number of matches that you have to move to make it right?', ask: 'How many matches?',
        near: { 1: 'It can be done with one. Take the I away from the eleven, and put it after the ten. But there is a better way.', 2: 'It can be done with fewer than that.', 3: 'It can be done with a good deal fewer than that.' } },
      hints: ['One is not bad. But a match need not be the only thing that moves.', 'You are standing in the clock works. Which side of the glass is this dial meant to be read from?', 'Go out on the gallery, in your head, and read the matches from there.'],
      done: 'None. You need only go out on the gallery and look at it from there. It has been right all the time, for anybody who came at it from the other side.',
      why: 'Every one of these signs looks the same from behind, but the row runs the other way. What says XI + I = X on the inside of the glass says X = I + IX on the outside: ten is one and nine.' }
  ];

  // ================================================================ REGISTER
  root.__KeepersStories = root.__KeepersStories || {};
  root.__KeepersStories.meridian = S;
  if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
