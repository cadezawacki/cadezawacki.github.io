/* On Camera — the story around the pictures: the editors’ letters, the people in the pictures who write in,
 * Dot Kessling’s letters, the journal of what turned up in the back of the frames, and four endings.
 * mail(state, EV, id, j) is asked after every assignment and answers with the ids of the letters that came. */
(function () {
  'use strict';
  const L = {};
  const letter = (id, from, text, o) => { L[id] = { from, text, o: o || 0 }; };

  // ---- the editors: a new paper with every part
  letter('p1_start', 'Gus Amaro, The Linwood Ledger', ['Kid. Welcome to the Ledger. Two thousand copies every Thursday, one camera, a darkroom that smells like vinegar, and you.', 'The desk tells you what it wants. Get that first. Then look around. There is always a better picture nobody asked for.']);
  letter('p2_start', 'Priya Nandakumar, Harbor County Daily', ['Gus Amaro called me three times about you, which is two more than he calls his sister. We’re a daily: seven mornings, three towns, a harbor.', 'You get a long lens and a flash. And the Eastport Star has a photographer named Vance Lutterby. He stands where you want to stand. Stand somewhere better.']);
  letter('p3_start', 'Lou Brandt, The Brightwater Courier', ['Priya says you see things. The city has more things.', 'Motor drive, stepladder, a press card that gets you to the front of most crowds. Lutterby moved to the Star’s city desk the same week you came to us. Small world. Smaller city.']);
  letter('p4_start', 'Marguerite Obi, The Courier · Late City', ['Night desk. Fires, verdicts, sirens, deadlines at one in the morning. Fast film, a fast lens, and a second body so you never miss while you change.', 'I read your contact sheets, too. Do you know you put the same woman in the back of half your pictures?']);
  letter('p5_start', 'Teodor Lisk, The Continental', ['A national paper has no hometown. You will go where the story is: a launch pad, the open sea, a hearing room.', 'Wide lens, autofocus. Tap where you want it sharp and the camera does the rest. It is never as fast as your hand. Do not tell the manufacturer I said so.']);
  letter('p6_start', 'Hana Szabo, Pressline', ['On the wire, your picture goes to four hundred papers within the hour. Nobody will know your name and everybody will see what you saw.', 'Everything is in the bag now. Use it. And go home once in a while. Gus Amaro writes to me about you.']);

  // ---- people in the pictures, and the desk
  letter('ribbon_walt', 'Walt Pruitt, Pruitt Hardware', ['Dear Ledger. My father opened the store in 1958 and nobody took his picture. You took mine. I bought six copies and the frame I put it in. Come in any time. Nails are on the house. Not hammers.']);
  letter('ribbon_dog', 'Rosalind Teague, Mayor of Linwood', ['To the photographer: the dog has been seen wearing the ribbon on Mill Road all week. The council asked me to ask you whether this is a story. I told them everything is a story if you stand there long enough.']);
  letter('pumpkin_opal', 'Opal Fenn, Fenn Farm', ['To the Ledger. My pumpkin did not roll. It was pushed. I have no proof, only a feeling and a very clear memory of a yellow coat. Please print this. Opal Fenn, third place.']);
  letter('ballgame_ines', 'Ines Ocampo', ['I could not see you for the sun. You made an old lady famous for a hat. My grandson says I am a meme. I told him I have been a meme since 1961.']);
  letter('pancakes_chief', 'Chief Ed Barlow, Firehouse No. 2', ['That flip was the highest of my career. Somebody said something in my ear just before, and I can’t remember what, only that it was a woman’s voice and it sounded like an order.']);
  letter('goose_mayor', 'Rosalind Teague, Mayor of Linwood', ['I have framed the goose picture and hung it in the council chamber so that we remember humility. The goose comes back every day. Somebody keeps feeding it.']);
  letter('gus_long', 'Gus Amaro', ['The Daily wants you. I said yes before they finished asking. Don’t argue. You’re too good for a Thursday paper, and a Thursday paper is the best place there is to learn that. Take the long lens. It was mine.']);
  letter('pigs_vance', 'Vance Lutterby, Eastport Star', ['Saw your pig. Nice pig. You got lucky with the light. Next time stay out of my sightline; I was there first. — V.L.']);
  letter('football_coach', 'Doreen Abernathy, Gull Point High', ['Thank you for the picture with the bucket. My players have it on their lockers. I have it on my refrigerator. My husband has asked me to stop showing it to people at church.']);
  letter('wedding_margo', 'Margo Halsey-Aduba', ['We bought the picture of the cake. We have the professional ones too, and they are lovely, and nobody looks at them. Rafael says he has never been so proud of anything in his life.']);
  letter('balloons_joss', 'Capt. Joss Neary', ['The Marigold’s pilot says the beagle was in the basket before she climbed in, and nobody will admit to putting it there. Our balloon flew beautifully. You made her look twice her size.']);
  letter('diner_pearl', 'Pearl Odom, Pearl’s Diner', ['The senator sent a signed photo and a complaint. I put up your picture instead. One more thing: my new cook quit the day after. Good cook. Mustard coat. Never gave a last name.']);
  letter('bakery_star', 'Priya Nandakumar', ['Did you see the Star this morning? Lutterby’s front page: a woman walking away from the Varga fire before the first engine came. “Who Is She?” Half the county is asking. Look at your roll from that night. All of it.']);
  letter('bakery_frame', 'Priya Nandakumar', ['I went through your roll from Front Street with a loupe. You have her at the alarm box, pulling it, before the smoke. She didn’t walk away from that fire; she called it in. Keep that frame. One day it will matter more than any front page.']);
  letter('fireworks_obi', 'Obi Mensah and Clare Wendt', ['She said yes. You know that, you were there. We want a print for the wedding. We also want to know who the lady on the barge was. She waved to us right after, like she knew.']);
  letter('derby_dot', 'Unsigned, postmarked Linwood', ['Good mascot, kid. Better than the save. Don’t look for me in the home end next time; I’ll be somewhere else. — a reader']);
  letter('marathon_abena', 'Abena Okonjo', ['The dog got more letters than I did. I am not upset. I have asked my coach to find out who gave him water at the last turn, because I want that service at my next race.']);
  letter('chess_danny', 'Danny Ruiz', ['That was the first time I ever saw a grandmaster scared. The umbrella fell and she looked up, and I watched her see it. I think the umbrella lady won me that game. Please don’t print this.']);
  letter('lou_night', 'Lou Brandt', ['Late City asked for you. I said no twice and then I said yes. You’ll hate the hours. You’ll love the pictures.']);
  letter('flood_walt', 'Walt Pruitt', ['They tell me you took the picture of me on the porch roof. Very undignified. Dot Kessling rowed past before the boat came and told me to sit still and wave. Do you know her? She started the Ledger.']);
  letter('warehouse_obi', 'Marguerite Obi', ['The arson squad came to the desk today. A woman in a yellow coat at Varga’s, and now at Tanner Street. Lutterby gave them his pictures. They asked for yours. I said our pictures are ours. Tell me what you have.']);
  letter('dot_first', 'D. K., Linwood', ['You’re the first one who ever looked at the back of the picture. Fifty-six years I’ve been helping things along. A pushed duck, a waved runner, a word in a fire chief’s ear. Never hurt anyone. I only wanted the pictures to be as good as the town.']);
  letter('dot_second', 'Dot Kessling', ['They think I set fires. I pulled the alarm at Varga’s. I opened the door at Tanner Street because Gil’s dog was inside. If you have pictures, you know. I won’t ask you to do anything with them. I never asked anyone to do anything.']);
  letter('hearing_cleared', 'Office of the State Fire Marshal', ['To the photographer: your frame of Front Street, showing Mrs. Kessling at the alarm box before the fire was visible, has been entered as evidence. It is conclusive. Mrs. Kessling is cleared in both fires. Thank you for keeping it.']);
  letter('hearing_unclear', 'Teodor Lisk', ['The marshal closed the inquiry for lack of evidence. Not cleared: closed. She went home to Linwood with half the state still wondering. Somewhere there is a picture that would have settled it. I hope someone kept it.']);
  letter('vance_sorry', 'Vance Lutterby', ['I printed half a picture. She was walking away because she had already done the right thing, and I didn’t want to know that. You did. I owe her, and I owe you. Next time you need a sightline, I’ll move.']);
  letter('wire_hana', 'Hana Szabo', ['Four hundred papers. You’ll get used to it, and you shouldn’t. Every one of those papers has a reader who thinks you were there for them. You were.']);
  letter('press_gus', 'Gus Amaro', ['Thirty. That’s what we wrote at the end of a story. The Ledger is done, and you were the best thing it ever printed, after the town. Dot says hello. She says you know why.']);
  letter('dot_last', 'Dot Kessling', ['The centennial is Saturday. I’ll be near the clock. I always am. You decide what goes out on the wire, kid. You always did. That’s the job.']);

  // ---- endings
  const ENDINGS = {
    expose: { title: 'The Woman Who Made the News', text: [
      'The picture went out on the wire: Dorothea Kessling, 82, pulling the cord a moment before the mayor did. By morning everyone knew. The pushed duck, the waved runner, the crumbs on the ice. Fifty-six years of help.',
      'Some readers were angry. More wrote in with stories of their own: a stranger who waved them on, a cup of water at the right corner. Linwood put a plaque on the Green. She hated it.',
      'She sent you one line, in pencil: “Good picture. Bad manners. Proud of you.” The Ledger’s old darkroom is a museum now. Your contact sheets hang in it, every frame, the back of every picture.'] },
    keep: { title: 'Thirty', text: [
      'You knew. Every duck, every runner, every lantern. A box of frames with a mustard coat in the back of them, under your bed, and you sent the clock and the two faces out on the wire.',
      'Dot came by that night with two coffees. You talked until the diner closed. She never asked you to keep anything. You never told her you would.',
      'When she died, at ninety-one, the Ledger’s old readers filled the Green. You were asked to say something. You held up the box and said, “She made us look.” Then you sat down.'] },
    cleared: { title: 'The Frame at the Alarm Box', text: [
      'The centennial went out on the wire: the clock, the mayor, Walt in his red vest. In the crowd behind them, if you look, a woman in a mustard coat is smiling.',
      'Years later people still ask about the Varga fire, and the frame from Front Street you never printed, the one that cleared her. You tell them the truth: you were looking past the story.',
      'Dot sent a pie every Fourth of July until she couldn’t. The note never changed: “For the kid who looked.”'] },
    never: { title: 'Linwood, One Hundred', text: [
      'The centennial went out on the wire: the clock, the mayor, Walt in his red vest, a town on its best day.',
      'You never worked out who the woman in the mustard coat was, though she is there, in the back, in more of your pictures than you would believe. The hearing closed without an answer. She went home to Linwood.',
      'Gus Amaro framed your first front page and hung it over the old press. Underneath, in pencil, someone has written: “Look again.”'] }
  };
  Object.keys(ENDINGS).forEach(k => letter('end_' + k, 'The end · ' + ENDINGS[k].title, ENDINGS[k].text, -1));

  // ---- when letters come
  const clueN = st => Object.keys(st.clues || {}).length;
  function mail(st, EV, id, j) {
    const out = [], list = EV.list, i = list.findIndex(e => e.id === id), E = list[i], ok = j.verdict !== 'spike', story = !!j.story, clue = !!(j.clue || (st.clues || {})[id]);
    const add = k => { if (L[k] && !(st.letters || {})[k] && out.indexOf(k) < 0) out.push(k); };
    if (!E) return out;
    if (i === 0) add('p1_start');
    const when = {
      ribbon: () => { if (ok) add('ribbon_walt'); if (story) add('ribbon_dog'); },
      pumpkin: () => (story || clue) && add('pumpkin_opal'),
      ballgame: () => story && add('ballgame_ines'),
      pancakes: () => ok && add('pancakes_chief'),
      goose: () => story && add('goose_mayor'),
      pigs: () => ok && add('pigs_vance'),
      football: () => story && add('football_coach'),
      wedding: () => story && add('wedding_margo'),
      balloons: () => ok && add('balloons_joss'),
      diner: () => ok && add('diner_pearl'),
      bakery: () => { if (ok) { add('bakery_star'); if ((st.clues || {}).bakery) add('bakery_frame'); } },
      fireworks: () => story && add('fireworks_obi'),
      derby: () => story && clue && add('derby_dot'),
      marathon: () => story && add('marathon_abena'),
      chess: () => (clue || story) && add('chess_danny'),
      flood: () => ok && add('flood_walt'),
      warehouse: () => ok && add('warehouse_obi'),
      hearing: () => { if (ok) { add((st.clues || {}).bakery ? 'hearing_cleared' : 'hearing_unclear'); add('vance_sorry'); } },
      shootout: () => ok && add('wire_hana'),
      press: () => { if (ok) { add('press_gus'); add('dot_last'); } }
    };
    if (when[id]) when[id]();
    const n = clueN(st);
    if (n >= 6) add('dot_first');
    if (n >= 10 && (st.done || {}).warehouse) add('dot_second');
    const next = list[i + 1];
    if (ok && next && next.part !== E.part) { if (E.part === 1) add('gus_long'); if (E.part === 3) add('lou_night'); add('p' + next.part + '_start'); }
    return out;
  }
  // every letter mail() can send, for the test
  const sends = () => Object.keys(L).filter(k => !/^end_/.test(k));

  // ---- the journal: what turned up in the back of the pictures. note(id) gives the frame’s note.
  function journalTitle(st) { const n = clueN(st); return n >= 12 ? 'Dot' : n >= 3 ? 'The mustard coat' : 'Journal'; }
  function journal(st, EV, note) {
    const got = EV.list.filter(E => (st.clues || {})[E.id]), n = got.length;
    const out = got.map(E => [E.title + ' · ' + E.place, (note && note(E.id)) || 'The mustard coat, in the back of the frame.']);
    out.unshift(n ? ['So far', n + ' of ' + EV.list.length + ' assignments with her in the back. ' + (n < 6 ? 'Somebody keeps turning up.' : n < 20 ? 'She is doing it on purpose.' : 'She has been doing it for years.')]
      : ['Nothing yet', 'Look past the story. The back of a picture is still a picture.']);
    return out;
  }
  function notes(st, EV) {
    const out = [];
    EV.parts.forEach((p, pi) => {
      const evs = EV.list.filter(E => E.part === pi + 1), done = evs.filter(E => (st.done || {})[E.id]);
      if (!done.length) return;
      const fronts = done.filter(E => st.done[E.id].v === 'front').length, scoops = done.filter(E => /scoop/.test(st.done[E.id].tk || '')).length, clues = evs.filter(E => (st.clues || {})[E.id]).length;
      out.push([p.paper + ' · ' + p.editor, done.length + ' of ' + evs.length + ' done, ' + fronts + ' on the front. ' + scoops + ' times the picture nobody asked for. ' + clues + ' with the mustard coat in the back.']);
    });
    if (!out.length) out.push(['Notes', 'Your record at each paper will be kept here.']);
    return out;
  }
  function ending(st, EV) {
    const n = clueN(st), cleared = !!(st.clues || {}).bakery;
    const id = st.choice === 'expose' ? 'expose' : n >= 24 && cleared ? 'keep' : cleared ? 'cleared' : 'never';
    return Object.assign({ id }, ENDINGS[id]);
  }

  // ---- small things for the page
  const DAYS = ['Saturday', 'Sunday', 'Tuesday', 'Friday', 'Wednesday', 'Thursday', 'Monday'];
  const PRICE = ['35 cents', '50 cents', '75 cents', '75 cents', '$1.25', 'Pressline wire'];
  const OTHER = [
    ['Library Roof Fund Passes Halfway', 'Feed Prices Steady', 'Council Delays Vote on Bridge Paint', 'Church Supper Moves to Tuesday', 'Snowplow Bids Opened', 'Mill Road Speed Limit Debated'],
    ['Harbor Dredging to Begin', 'Ferry Fares Hold', 'Eastport Schools Add Bus Route', 'Lobster Haul Up a Third', 'County Fair Draws Record', 'Gull Point Pier Repairs'],
    ['Transit Board Names Chief', 'Ferry Street Repaving Starts', 'Museum Wing Opens in May', 'Port Talks Resume', 'Rent Board Hearing Set', 'Library Hours Extended'],
    ['Council Passes Late Budget', 'Water Main Breaks on Lindell', 'Night Buses Return', 'Courthouse Clock Stops Again', 'Power Restored to West Side', 'Fourth Precinct Recount'],
    ['Senate Passes Farm Bill', 'Rail Strike Averted', 'Coastal Storms Cost Billions', 'Summit Communique Released', 'Launch Schedule Slips', 'Inflation Eases'],
    ['Markets Close Higher', 'Ceasefire Holds', 'Drought Ends in South', 'Cup Final Draws Billions', 'New Liner Ordered', 'Lantern Festival Sets Record']];
  const X = {
    letters: L, endings: ENDINGS, sends,
    scoopWord: 'Scoop',
    firstHint: 'Drag the scene to look around before you start.',
    credit: 'Photo: staff.',
    noMail: 'No letters yet.',
    emptyAlbum: 'Nothing printed yet. Your front pages will be kept here.',
    diffSay: 'Relaxed: slower events, deeper focus, more film, more tips. Hard: faster, thinner focus, no tips.',
    blank: part => ['An empty roll. I’ve seen braver things from a pigeon.', 'You came back with nothing. Even Lutterby comes back with something.', 'No frames. The city doesn’t wait.', 'Deadline is in an hour and you have no pictures. Go back out.', 'An empty roll from a national story. Once.', 'Nothing moved on the wire. Shoot something.'][(Math.max(1, part | 0) - 1) % 6],
    verdict: (part, v) => (v === 'front' ? ['Front page, kid.', 'Front. Good.', 'That’s the front.', 'Front, every edition.', 'Front page.', 'Moved, and everybody took it.'] : v === 'inside' ? ['Inside, kid.', 'Inside page.', 'Inside. Next time.', 'Page three.', 'Inside.', 'Moved. Some took it.'] : ['Spiked.', 'I can’t run that.', 'Spiked.', 'No.', 'Spiked.', 'Not moving that.'])[(Math.max(1, part | 0) - 1) % 6],
    mail, journalTitle, journal, notes, ending,
    dateline: (E, part) => ((part && part.year) === 1 ? 'Thursday' : DAYS[(E.id.length + E.title.length) % 7]) + ' · ' + PRICE[((part && part.year) || 1) - 1],   // the Ledger only comes out on Thursdays
    others: (E, part) => { const l = OTHER[(((part && part.year) || 1) - 1) % 6], k = (E.id.charCodeAt(0) + E.id.length) % l.length; return [l[k], l[(k + 3) % l.length]]; }
  };
  if (typeof module === 'object' && module.exports) module.exports = X; else window.__OnCameraStory = X;
})();
