/* Ghost Keys: the story. One night, February 9 to 10, 1983, on the second floor of a grain cooperative in Fargo.
 * Scenes by level: pre (before it), post (after it; posta / postb for the two endings). A scene is cards; a card is
 * a narration (text), a note in pencil, a typed memo, mail on the machine, log lines, a talk session, source comments or a phone call. */
(function () {
  const S = { title: 'Night log', levels: {
    // ---- 1. Line Check, 11:40 PM
    '1-1': {
      pre: [
        { k: 'text', title: 'Drive 2', text: 'Wednesday, February 9, 1983. Second floor of the Northern Plains Grain Cooperative, Fargo. Eleven forty at night and nine below. The Ox hums in its cabinet.\n\nYour fourth week on nights. There is a reel in tape drive 2 that you did not mount.' },
        { k: 'note', text: 'Somebody left a reel in drive 2. Not ours, no job ticket, nothing on it but 0413. Don\'t erase it. Log it.\n\nPlug your car in. It\'s going to twenty below.', by: 'Gus' },
        { k: 'log', lines: ['23:41:02 DRV2 MOUNT 0413', '23:41:03 0413 FORMAT: LINKTEST KEYS', '23:41:03 0413 RECORDED 02/10/83 03:12', '23:41:04 LINKTEST UP ON TTY1 TTY2'] }],
      post: [
        { k: 'text', title: 'Nobody at TTY1', text: 'The @ on TTY1 walked to its plate as if it knew when you would get there. It held the gate for you. Then it went to its $ and logged out.\n\nNobody was sitting at TTY1. You checked. You checked again.' },
        { k: 'log', lines: ['23:52:40 TTY1 LOGOUT', '23:52:40 TTY1 USER: (none)', '23:52:41 TTY2 LOGOUT nops'] }] },
    '1-2': {
      pre: [{ k: 'mail', from: 'priya', subj: 're: drive 2', text: 'linktest is an old line test. two terminals, two rooms. a plate on one line opens a gate on the other, so you know the signal crosses. somebody made it a game.\n\nthe drive can\'t write a date that hasn\'t happened. its clock is wrong. don\'t touch the clock.\n-p' }] },
    '1-3': {
      pre: [{ k: 'src', title: 'The top of the source', text: '/* LINKTEST   r.a. moe   nov 1977\n   two rooms, one wire.\n   if a plate on one line opens a gate\n   on the other, the multiplexer is fine\n   and so am I. */' }],
      post: [{ k: 'text', text: 'So LINKTEST has an author. R. A. Moe. There is no Moe on the staff list taped beside the console. There is no Moe in the phone list either.' }] },
    '1-4': {
      pre: [{ k: 'memo', head: 'MEMORANDUM', title: 'A memo about the coffee', text: 'TO: All Data Processing\nFROM: D. Fenske, Manager\nRE: The coffee urn\n\nThe urn on the second floor is for Data Processing staff only. Accounting has been informed. Night staff: the urn has been on since Thursday. Please turn off the urn.' }] },
    '1-5': {
      pre: [
        { k: 'log', title: 'TTY1 types', lines: ['00:04:11 TTY1 INPUT  R R R', '00:04:11 TTY1 USER: (none)', '00:04:12 TTY1 INPUT  W W'] },
        { k: 'text', text: 'TTY1 types on its own. Three steps right, two waits. The keys come up in the log while your hands are in your lap.' }] },
    '1-6': {
      pre: [{ k: 'note', title: 'On the closet door', text: 'TTY3 is not hooked up.\nLeave it be.', by: 'G.L.' }] },
    '1-7': {
      pre: [{ k: 'mail', from: 'priya', subj: 'found it', text: 'source is on the old disk pack under ramoe. the account was shut off in feb 79. whoever ramoe was wrote tidy code.\n\na gate that needs two plates is called shoulder() in the comments. no idea why.\n-p' }],
      post: [{ k: 'src', text: '/* shoulder(): both plates or nothing.\n   G. says no door should need two people.\n   G. is wrong. most of them do. */' }] },
    '1-8': {
      pre: [{ k: 'log', title: 'Job queue', lines: ['00:09:12 JOB 4471 PAYROLL-WK06  DONE', '00:09:13 JOB 4472 ELEVATOR-RECEIPTS  WAIT', '00:09:13 JOB 4473 LINKTEST  RUNNING  OWNER: (none)'] },
        { k: 'text', text: 'Payroll printed fine. The grain elevator receipts wait for a reel that is still in drive 2. LINKTEST has no owner, and it is the only job running.' }] },
    '1-9': {
      pre: [{ k: 'text', title: 'Plows', text: 'Twelve fifteen. The plows go up Main with their lights turning. The building ticks as it cools down for the night. You play another room because the reel is still turning, and you would rather watch it than not.' }] },
    '1-10': {
      pre: [{ k: 'mail', from: 'priya', subj: '0413 header', text: 'dumped the header raw.\nRECORDED 02/10/83 03:12:00\nOPERATOR nops\n\nthat\'s your login. did you write a tape tonight? if this is a joke it\'s a good one and i want to know how.\n-p' }],
      post: [{ k: 'text', text: 'You did not write a tape. You have not been near drive 2 except to stand in front of it.' }] },
    '1-11': {
      pre: [{ k: 'src', title: 'Two gates at once', text: '/* the last room of the first reel.\n   you can\'t do it alone, and you can\'t\n   do it in turns. you do it on the same\n   beat or you don\'t do it.   - ram */' }],
      post: [
        { k: 'log', title: 'A talk request', lines: ['00:24:58 TTY1 LOGOUT', '00:24:58 TTY2 LOGOUT', '00:24:59 TALK REQUEST FROM tty3'] },
        { k: 'text', text: 'TALK REQUEST FROM tty3.\n\nThe closet terminal. The one that is not hooked up to anything.' }] },

    // ---- 2. Relays, 12:25 AM
    '2-1': {
      pre: [{ k: 'chat', title: 'Talk', head: 'talk: tty3 connected', lines: ['<hello', '>who is this', '<the lever has to be held. press use every beat or it lets go', '>who is this', '<you\'ll see'] }],
      post: [{ k: 'text', title: 'The closet', text: 'You walk to the tape library with the flashlight from the fire box. TTY3 sits on a cart behind the reel shelves. Its cord is coiled on top of it, unplugged. The screen is cold under your hand.' }] },
    '2-2': {
      pre: [{ k: 'memo', head: 'MEMORANDUM', text: 'TO: Night Operators\nFROM: D. Fenske\nRE: Telephone use after hours\n\nNight operators may telephone the day operator at home only for a machine failure, a fire or a flood. Snow is not a flood.' }] },
    '2-3': {
      pre: [{ k: 'src', text: '/* toggle(): stays where you leave it.\n   like G.\'s thermos. like the plow on 10th.\n   like me at this desk at four a.m. */' }] },
    '2-4': {
      pre: [{ k: 'mail', from: 'priya', subj: 'manners', text: 'an inverted gate stands open until its plate is pressed. ram calls them manners() in the comments. you hold the door by staying off the plate.\n-p' }] },
    '2-5': {
      pre: [{ k: 'chat', head: 'talk: tty3', lines: ['<one way doors', '<you can\'t come back through them', '>how do you know what the next room is', '<i\'m good at this one', '<i\'ve done it before'] }] },
    '2-6': {
      pre: [{ k: 'text', title: 'WHO', text: 'You type WHO on TTY2. The machine answers:\n\nnops     tty2\n\nNobody on tty1. Nobody on tty3. The talk window is still open, its cursor blinking on the third line.' }] },
    '2-7': {
      pre: [{ k: 'log', lines: ['00:51:30 TTY3 LINE: NO CARRIER', '00:51:30 TTY3 INPUT  i\'m still here', '00:51:31 TTY3 LINE: NO CARRIER'] }] },
    '2-8': {
      pre: [{ k: 'mail', from: 'priya', subj: 'ramoe', text: 'you asked who ramoe is. i went through the payroll microfiche, it\'s one in the morning and i\'m awake anyway.\n\nRuth Ann Moe. night operator. hired june 1974. nothing after february 1979. that\'s all the fiche knows.\n-p' }] },
    '2-9': {
      pre: [{ k: 'chat', head: 'talk: tty3', lines: ['<the fuse box is the one with three levers', '>are you Ruth Ann', '<no', '<not exactly', '<keep going. it gets easier'] }] },
    '2-10': {
      pre: [{ k: 'note', title: 'In the desk drawer', text: 'Ruthie - your rooms are too hard. I sat on plate b for an hour and the gate never opened. Bring the hotdish Thursday.', by: 'G.' }],
      post: [{ k: 'text', text: 'Under the note, in blue ink, a different hand: "The gate opened. You were facing the wrong way. Tater tot, not green bean." It is the same hand as the pencil on reel 0413.' }] },
    '2-11': {
      pre: [{ k: 'src', text: '/* RELAY ROOM. for G., who can\'t stand a door\n   he isn\'t holding himself.\n   every switch in here is a promise\n   somebody else has to keep. */' }],
      post: [{ k: 'text', title: 'The last note', text: 'Gus called her Ruthie. There are a dozen of his notes in the drawer, all to her, all about the rooms. The last is dated February 9, 1979:\n\n"Going home early, Jeanie has a fever. Finish HOME without me. Don\'t stay too late."' }] },

    // ---- 3. Freight, 1:05 AM
    '3-1': {
      pre: [{ k: 'memo', head: 'MEMORANDUM', text: 'TO: All Staff\nFROM: D. Fenske\nRE: The freight elevator\n\nDo not use the freight elevator after 6 PM. If you find yourself in it after 6 PM, remain calm and press the red button. The red button does not work. Help arrives at 7 AM.' }] },
    '3-2': {
      pre: [{ k: 'chat', head: 'talk: tty3', lines: ['<crates are dead weight', '<dead weight holds a plate as well as you do', '>why are you helping me', '<because i remember being stuck here'] }] },
    '3-3': {
      pre: [{ k: 'text', title: 'Twenty-two below', text: 'Frost on the inside of the windows. The thermometer by the loading dock says twenty-two below. Your car is plugged in. You went down and checked, twice, the way Gus said.' }] },
    '3-4': {
      pre: [{ k: 'note', title: 'On the printer', text: 'Night shift: the 1403 eats paper if you look at it wrong. Don\'t look at it wrong.', by: 'Gus' },
        { k: 'text', text: 'You don\'t look at the printer. You look at TTY3\'s talk window, still open, the cursor blinking where the next line will be.' }] },
    '3-5': {
      pre: [{ k: 'src', text: '/* belt(): carries you whether you\n   like it or not. so does the night shift. */' }] },
    '3-6': {
      pre: [{ k: 'mail', from: 'priya', subj: 'tty3', text: 'i\'m dialed in from home at 300 baud, watching your session. tty3 is sending. the mux says its line is open. the mux also says it\'s not connected. both.\n\ni\'d come in but my car won\'t start at twenty-two below.\n-p' }] },
    '3-7': {
      pre: [{ k: 'text', title: 'Three screens', text: 'There are three terminals on the screen now. The third one is labeled TTY3 and plays tape 0413. You own two of them.' }],
      post: [{ k: 'chat', head: 'talk: tty3', lines: ['<see', '<i said it gets easier', '>how did you know where I\'d be', '<i watched you do it'] }] },
    '3-8': {
      pre: [{ k: 'note', title: 'In the desk drawer', text: 'Ruthie - the freight room is mean. I like it. Can we keep the belt?', by: 'G.' }] },
    '3-9': {
      pre: [{ k: 'log', lines: ['01:31:00 DRV2 REWIND 0413', '01:31:02 DRV2 READ 0413 BLOCK 7', '01:31:02 BLOCK 7 RECORDED 02/10/83 03:12', '01:31:02 BLOCK 8 RECORDED 02/10/83 03:12'] },
        { k: 'text', text: 'Every block on the reel says three twelve.' }] },
    '3-10': {
      pre: [{ k: 'mail', from: 'priya', subj: 'bottom drawer', text: 'the file cabinet marked MISC. bottom drawer. there\'s a folder from 1979 i\'ve never opened. the key is taped under the coffee urn. don\'t tell Dale i told you.\n-p' }] },
    '3-11': {
      pre: [{ k: 'memo', head: 'MEMORANDUM', title: 'The 1979 folder', text: 'February 12, 1979\nTO: All Staff\nFROM: D. Fenske\n\nIt is with great sadness that we share that Ruth Ann Moe, our night operator since 1974, died early Saturday in an accident on Highway 10 during the storm. Services are Thursday at Our Savior\'s.' }],
      post: [
        { k: 'text', text: 'Early Saturday, February 10, 1979. The highway closed at four. The log from that night is still on the old pack. You don\'t have to look.\n\nYou look.' },
        { k: 'log', lines: ['02/10/79 03:11:58 TTY1 HOME: GATE C CLOSED', '02/10/79 03:12:00 TTY1 LOGOUT RAMOE', '02/10/79 03:12:00 TTY2 (none)'] }] },

    // ---- 4. Clockwork, 1:50 AM
    '4-1': {
      pre: [{ k: 'chat', head: 'talk: tty3', lines: ['<clock doors keep their own time', '<the number on the door counts down', '>is this Ruth Ann', '<she isn\'t here', '<she\'s at the door in HOME', '<she\'s been at that door for four years'] }] },
    '4-2': {
      pre: [{ k: 'text', title: 'The wall clock', text: 'The second hand on the wall clock sticks at the twelve every minute and then jumps. You have watched it do that for a month. Tonight it sticks a little longer.' }] },
    '4-3': {
      pre: [{ k: 'src', text: '/* the beam stands in for the line itself.\n   step into it and you drop the call.\n   NO CARRIER is how a modem says goodbye. */' }] },
    '4-4': {
      pre: [{ k: 'mail', from: 'priya', subj: 'timing', text: 'car started. i\'m sitting in it with the heater on and the terminal on my knees.\n\ni put a ruler to the 0413 keystrokes. the gaps between keys have a pattern: two waits before every turn. a habit. like a signature.\n-p' }] },
    '4-5': {
      pre: [{ k: 'chat', head: 'talk: tty3', lines: ['<blackout is a good one', '<you have to put the crate in the way', '>you know these rooms by heart', '<i played them last night', '>last night I was home', '<were you'] }] },
    '4-6': {
      pre: [{ k: 'chat', head: 'talk: tty3', lines: ['<you wait twice before you turn', '>what', '<you do', '<everybody has a tell'] }] },
    '4-7': {
      pre: [{ k: 'text', title: 'Your hands', text: 'You try it. You play a room and watch your own hands instead of the screen. Wait, wait, turn. Wait, wait, turn.\n\nYou did not know you did that.' }] },
    '4-8': {
      pre: [{ k: 'note', title: 'In the desk drawer', text: 'Ruthie - you can\'t time everything.', by: 'G.' }] },
    '4-9': {
      pre: [{ k: 'memo', head: 'MEMORANDUM', text: 'TO: Night Operators\nFROM: D. Fenske\nRE: Daylight saving\n\nClocks go forward one hour on April 24. The night shift that night will be one hour shorter. That hour will not be paid, as it will not have happened.' }] },
    '4-10': {
      pre: [{ k: 'mail', from: 'priya', subj: 'worse', text: 'ran your session since 1:50 against the 0413 tape. same gaps. same habit. same mistakes, down to the beat.\n\ni don\'t have a theory. i have a hypothesis. it\'s worse than a theory.\n-p' }] },
    '4-11': {
      pre: [{ k: 'chat', head: 'talk: tty3', lines: ['<the clock tower', '<when it\'s 3:12 you\'ll know what to do', '>I don\'t want to know', '<i know'] }] },

    // ---- 5. Night Mail, 2:30 AM
    '5-1': {
      pre: [{ k: 'src', text: '/* slot(): hand something to the other room.\n   I put it in so G. could pass me the key\n   to the candy machine. G. never once\n   passed me the key. */' }] },
    '5-2': {
      pre: [{ k: 'chat', head: 'talk: tty3', lines: ['<a key goes in the slot and comes out on the other side', '<like a letter', '>who sent the tape', '<you\'d laugh'] }] },
    '5-3': {
      pre: [{ k: 'memo', head: 'MEMORANDUM', text: 'TO: All Staff\nFROM: D. Fenske\nRE: The dumbwaiter\n\nThe dumbwaiter is for printouts. It is not for lunches, for Accounting, or for the cat.' }] },
    '5-4': {
      pre: [{ k: 'text', text: 'The shaft in the room is drawn in the dark between the walls, a hole in the floor that only the lift can cross. Somebody spent a long time making it look deep.' }] },
    '5-5': {
      post: [{ k: 'text', title: 'Arvid', text: 'At two thirty-five the real Arvid comes up the freight stairs with his flashlight and his ring of keys. He tries the door to the machine room, says through the glass that the thermometer on the dock quit at thirty below, and goes back down. He never looks at TTY3.' }],
      pre: [{ k: 'src', text: '/* &: a watchman. walks his round, turns\n   at the wall, never looks up.\n   (it\'s Arvid from security. hi Arvid.) */' }] },
    '5-6': {
      pre: [
        { k: 'text', title: 'You call Gus', text: 'Two forty in the morning. Snow is not a flood. You dial Gus anyway.' },
        { k: 'phone', lines: ['GUS: Lindqvist.', 'YOU: It\'s the night desk. I\'m sorry. Who was Ruth Ann Moe?', '(the line hisses for a long time)', 'GUS: Is LINKTEST running?', 'YOU: Yes.', 'GUS: Don\'t let it keep you.'] }] },
    '5-7': {
      pre: [{ k: 'phone', lines: ['GUS: We played it every night. Her on TTY1, me on TTY2. She built the rooms, I stood on the plates.', 'GUS: That last night Jeanie was sick. I went home at two.', 'GUS: She stayed to finish HOME. HOME takes two.'] }] },
    '5-8': {
      pre: [{ k: 'phone', lines: ['GUS: The highway closed at four. They found her car at six.', 'GUS: I asked for days after that. Never touched the thing again.', 'YOU: Gus. Somebody is typing on TTY3.', '(nothing)', 'GUS: TTY3 was hers.'] }] },
    '5-9': {
      pre: [{ k: 'chat', head: 'talk: tty3', lines: ['<let the tape lead', '<do what it does', '<trust it'] }],
      post: [{ k: 'text', title: 'The tape lied', text: 'The @ on TTY3 went first, and you followed it, and the gate it held was the one you needed shut. Or it wanted something you didn\'t.' }] },
    '5-10': {
      pre: [{ k: 'chat', head: 'talk: tty3', lines: ['<don\'t go home', '>it\'s 2:50', '<don\'t go home before 3:12', '<stay until 3:12 and then stay'] }] },
    '5-11': {
      pre: [{ k: 'text', title: 'The wrong door', text: 'TTY3\'s tape goes for the wrong door every time. It is not trying to help you finish. It is trying to keep you at the desk.' }],
      post: [{ k: 'mail', from: 'priya', subj: 'hypothesis', text: 'ok. the 0413 keys are yours. the talk lines are yours. the mux log says they come in on TTY2 at 03:12.\n\nit\'s 02:57. i\'ve read it four times. TTY2. your terminal. at 3:12.\n-p' }] },

    // ---- 6. Echoes, 2:58 AM
    '6-1': {
      pre: [{ k: 'src', text: '/* same_beat(): two consoles, one beat.\n   the only door here that needs two people\n   to agree at once. I named it after G. and me.\n   he named it nonsense(). */' }] },
    '6-2': {
      pre: [{ k: 'chat', head: 'talk: tty3', lines: ['<you figured it out', '>why keep me here', '<if you finish early you log out and drive home', '<and nobody is at the desk at 3:12', '<and she stays at the door'] }] },
    '6-3': {
      pre: [{ k: 'text', title: 'Echo', text: 'TTY2 copies TTY1 now, left for right, like a hand in a mirror. One tape, two rooms. Priya says it is an old test mode. You say it is three in the morning.' }] },
    '6-4': {
      pre: [{ k: 'mail', from: 'priya', subj: 'echo mode', text: 'echo mode checked that left and right weren\'t wired backwards. ram used it to build rooms you solve with both hands at once.\n-p' }] },
    '6-5': {
      pre: [{ k: 'text', title: 'Over the shoulder', text: 'You catch yourself glancing back at the closet door between rooms, the way you would if somebody were reading over your shoulder. There is nobody behind you. The draft from the freight stairs moves the curtain on the tape vault.' }] },
    '6-6': {
      pre: [{ k: 'text', title: 'Plugged in', text: 'You wheel TTY3 out of the closet and plug it in beside the others. It warms up green. There is already a room on it, and an @, waiting for you to type.' }] },
    '6-7': {
      pre: [{ k: 'chat', head: 'talk: tty3', lines: ['<you plugged me in', '>I plugged you in', '<that\'s what i said'] }] },
    '6-8': {
      pre: [{ k: 'src', text: '/* party_line(): three rooms, two people.\n   one room is always somebody\'s tape.\n   on the farm we had a party line. you\n   learned to wait for the click. */' }] },
    '6-9': {
      post: [{ k: 'text', text: 'Two rooms copying each other and a third that plays a tape. Three cursors blink at the same rate. If you breathe on the beat, the room is very quiet, and the hum of the Ox sounds like somebody humming along under their breath.' }],
      pre: [{ k: 'note', title: 'In the desk drawer', text: 'Ruthie - three is too many.\n\n(and under it, in ink)\nThree is how many we are when you count the tape. - R.', by: 'G.' }] },
    '6-10': {
      pre: [{ k: 'mail', from: 'priya', subj: '3:08', text: 'it\'s 3:08. the mux log has TTY2 booked at 03:12:00. i didn\'t know it could do that. i don\'t think it can.\n\nwhatever happens, write it down.\n-p' }] },
    '6-11': {
      pre: [{ k: 'chat', head: 'talk: tty3', lines: ['<you know now', '>you\'re me', '<at 3:12', '<sorry about the wrong doors', '<i had to keep you here'] }],
      post: [{ k: 'text', title: '3:11', text: '03:11. TTY1 clears. TTY2 clears. On TTY3, a room you have never seen, an @ standing at a gate marked C. Its header reads RAM 02/10/79.' }] },

    // ---- 7. Reel 0413, 3:12 AM
    '7-1': {
      pre: [{ k: 'text', title: 'Her tapes', text: 'Her tapes are in the vault, a whole shelf: RAM and a date, in the same pencil as 0413. You thread one. Her @ moves the way she played: fast, no waiting, straight at the door.' }] },
    '7-2': {
      pre: [{ k: 'src', text: '/* duet(): if you are reading this you\n   are on TTY2 and I am on the tape.\n   you\'ll have to keep up. */' }] },
    '7-3': {
      pre: [{ k: 'text', text: 'She plays like someone who has never once had to wait for anybody. Following her is the wrong idea. Keeping up is the right one.' }] },
    '7-3': {
      post: [{ k: 'text', text: 'You keep up. On the last beat her @ turns, two cells short of the wall, as if to see whether anyone is behind it. Then the tape runs out and it stands still.' }] },
    '7-4': {
      pre: [{ k: 'note', title: 'In the desk drawer', text: 'Ruthie - slow down. I can\'t keep up.\n\n(ink)\nThen keep up. - R.', by: 'G.' }] },
    '7-5': {
      pre: [{ k: 'text', title: 'Rewind', text: 'Drive 2 starts rewinding by itself. On the echo screen the keys play back to front, the last beat first. The clock in the corner of TTY1 says 03:12 and does not move.' }] },
    '7-6': {
      pre: [{ k: 'src', text: '/* rewind(): plays your tape backwards.\n   good for finding where you went wrong.\n   no good for fixing it. */' }] },
    '7-7': {
      pre: [{ k: 'chat', head: 'talk: tty3', lines: ['<backwards is the same as forwards', '<if you\'re careful'] }] },
    '7-8': {
      pre: [{ k: 'log', lines: ['03:12:00 TTY1', '03:12:00 TTY2', '03:12:00 TTY3', '03:12:00 CLOCK HOLD'] }] },
    '7-9': {
      pre: [{ k: 'text', title: '2/9/79', text: 'A room from her last reel. Her keys, the night of the storm. She walks to the gate and presses against it, beat after beat, for someone who went home at two.' }] },
    '7-9': {
      post: [{ k: 'log', lines: ['02/10/79 02:58:30 TTY1 RAMOE: HOME LOADED', '02/10/79 02:58:31 TTY2 (none)', '02/10/79 03:11:40 TTY1 GATE C: PUSH', '02/10/79 03:11:41 TTY1 GATE C: PUSH', '02/10/79 03:11:42 TTY1 GATE C: PUSH'] },
        { k: 'text', text: 'She pushed against gate C forty times before she gave up and went out to the car.' }] },
    '7-10': {
      pre: [{ k: 'phone', title: 'Gus again', lines: ['GUS: You\'re still there.', 'YOU: Still here. Gus, I found HOME.', 'GUS: Don\'t stay too late.', 'YOU: That\'s what you told her.', '(a long breath)', 'GUS: Yes.'] }] },
    '7-11': {
      pre: [
        { k: 'src', title: 'HOME', text: '/* HOME. for G.\n   three rooms: me, you, and whoever got us here.\n   gate C is mine. plate c is yours.\n   if you\'re late I\'ll wait.\n   I always wait. */' },
        { k: 'text', text: 'TTY1 is the first room you played tonight, and its tape is blank. TTY2 plays your own keys from 11:41. TTY3 plays hers.\n\nThe reel is threaded. The clock says 03:12.' },
        { k: 'chat', head: 'talk: tty2   (received 00:25)', lines: ['>hello', '>the lever has to be held. press use every beat or it lets go', '>you\'ll see'] }],
      posta: [
        { k: 'text', title: 'Loop', text: 'The tape you record goes onto reel 0413. You know it before the drive stops. TTY1 logs out. TTY2 logs out. On TTY3 her @ stands at gate C and presses against it, the way it always has.' },
        { k: 'log', lines: ['03:12:00 DRV2 WRITE 0413', '03:12:01 0413 RECORDED 02/10/83 03:12', '03:12:01 OPERATOR nops', '03:12:02 DRV2 UNLOAD'] },
        { k: 'text', text: 'Gus comes in at ten to six, an hour early, with snow on his hat though it isn\'t snowing. You give him the reel. He holds it a long time.\n\n"She\'d have liked you," he says. "Go home. Plug your car in."' },
        { k: 'note', title: 'In drive 2, the next night', text: '0413 - KEEP.\nDon\'t erase it.', by: 'G.' }],
      postb: [
        { k: 'text', title: 'Punch-in', text: 'Your @ steps on plate c. On TTY3 gate C opens. Her @ goes through it, onto her $, and is gone.\n\nLOGOUT RAMOE. HOME.' },
        { k: 'log', lines: ['02/10/79 03:12:00 TTY3 HOME: GATE C OPEN', '02/10/79 03:12:01 TTY3 LOGOUT RAMOE', '02/10/79 03:12:01 NOTE: ROADS BAD. STAYING IN TOWN.'] },
        { k: 'text', text: 'In the morning the 1979 folder is in the bottom drawer where you left it. The memo is not in it. Gus comes in at seven, sits down at TTY2 and logs in to LINKTEST for the first time in four years. He doesn\'t say why. You don\'t ask.' },
        { k: 'note', title: 'Taped to drive 2', text: 'Whoever\'s on nights: thanks for the door. Plate c was always yours.\n\nTwo waits before every turn, huh?', by: 'R.A.M.' }] }
  } };
  (typeof module === 'object' && module.exports ? module.exports = S : window.__ghostkeysStory = S);
})();
