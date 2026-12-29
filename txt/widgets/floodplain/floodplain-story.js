/* Floodplain: the story. Dell Anaya, a surveyor's apprentice, walks the Lamb River from the tarns to the sea with
 * Augusta Fenn's old sheet, which is wrong in places on purpose. Every text is short and kept in the field book.
 * A text is a string, or { f: flag, a: '…', b: '…' } (what an earlier choice made), or a list of those, joined. */
(function (X) { if (typeof module === 'object' && module.exports) module.exports = X; else window.__floodplainStory = X; })({
  start: 'Augusta Fenn drew this river forty years ago. Her knees won\'t carry her down it again, so the River Board is sending me with her sheet, a spade, and a field book. "Check every valley," she said. "Where my sheet is wrong, find out why before you fix it."',

  // each region: a letter or note when you arrive, and a talk when you leave
  regions: [
    { people: 'Mags Ivey keeps sheep at the high tarn. The Drum brothers farm the west slope.',
      intro: 'The Tarns. Snow still in the gullies. Fenn wrote on the back of the sheet: "Up here the rock decides. Dig where it gives, and watch where the first rain runs. It always tells the truth before the second rain lies."',
      end: 'Mags walked me to the last saddle. "The Drums say the tarn spills their way by right. I say it spills where the ground tips." She spat. "The ground never asked their father either."' },
    { people: 'Tobiah Rusk holds the key to every sluice on the hill. Noor Haddad farms the top terrace.',
      intro: [{ f: 'c1', a: 'Word of the tarn got here before me. Mags Ivey\'s sheep are on the hill\'s top pasture now, and nobody ran them off.', b: 'Word of the tarn got here before me. The Drums have put up a fence at the saddle, and the Board pinned my survey to it.' },
        ' Stair Hill is built, not grown: walls, steps, gates. Nothing here gets wet by accident.'],
      end: 'Tobiah gave the key back to its nail. "Noor wants the water first because she\'s on top. The bottom wants it first because they\'ve waited longest. I just want to sleep through one spring."' },
    { people: 'Hester Quill runs the mill. Ike Bramble fishes the narrows below it.',
      intro: [{ f: 'c2', a: 'The terraces kept their gates. Hester Quill says her race ran thin all spring, and she knows whose survey to thank.', b: 'The Board took the terrace gates. Hester Quill\'s race ran strong all spring. She shook my hand before I said my name.' },
        ' The valley pinches here. Sand on the inside bends, clay on the outside. Fenn: "Sand drinks. Clay holds. Know which you\'re standing on."'],
      end: 'Ike walked the bank with me at dusk. "Every bucket through that wheel is a bucket my fish never see. Hester\'s not wrong. She\'s just upstream of me."' },
    { people: 'Wendell Coyle builds roads for the county. Ada Lusk keeps the old barrow.',
      intro: [{ f: 'c3', a: 'The mill runs half days now and the narrows are full of fish.', b: 'The mill runs day and night. Ike Bramble has taken work hauling flour.' },
        ' At the crossroads the county road runs straight across the floodplain on a bank. The water has to go through its culverts or over its top.'],
      end: 'Ada Lusk swept the top of the barrow with a broom. "Your Board wants a straight road. My grandmother wants to stay where she was put. One of them has more time."' },
    { people: 'The Sayle sisters boil salt from a spring. The Marchands gig frogs in the ponds.',
      intro: [{ f: 'c4', a: 'The road bends around the barrow now. It costs a mile, and the county is still complaining.', b: 'The road runs straight past the barrow. Ada has planted thorn along the cut.' },
        ' Down here the river forgets where it was going. It doubles back and leaves ponds where it used to be.'],
      end: 'Opal Sayle tasted the ditch water and made a face. "Salt is a living. Rice is a living. The river only carries one of them well."' },
    { people: 'Lyle Hatch is warden of the old dike. Low Corley lies downstream of it.',
      intro: [{ f: 'c5', a: 'The salt run goes to the Sayles\' pans again, and the Marchands have their ponds.', b: 'The Board leased the salt spring. The Sayles work for wages now.' },
        ' The polders sit lower than the river beside them. Only the dike says otherwise. On Fenn\'s sheet the dike is whole. It isn\'t.'],
      end: 'The crack on my sheet was scraped out and drawn over, in an ink Fenn never used. The Board\'s copy came through Orrin Stade\'s office. Lyle Hatch read my notes twice. "Somebody didn\'t want to pay for a dike."' },
    { people: 'Celia Moss is harbor master at Amity. The Board meets there at the end of the month.',
      intro: [{ f: 'c6', a: 'Low Corley sent a cart of potatoes down the road after me, with a note: "For the one who mended the dike."', b: 'Low Corley is paying the Board\'s dike tax. Nobody in Amity will say Stade\'s name out loud.' },
        ' The Delta. The sea comes up the river twice a day, and the river has to wait for it to leave.'],
      end: 'The last valley is drawn. Tomorrow I give the Board its sheet. Celia Moss lent me her table and a lamp that smokes.' }
  ],

  // the field book: one entry before each valley
  notes: {
    'v1-1': 'First valley. A spring comes out of the rock above two houses. On the sheet it runs past them. It doesn\'t. Before it rains, find where the water would gather and give it somewhere else to go.',
    'v1-2': 'A ridge with two low places. Fenn drew the lower one on the left. It\'s on the right, by about a shovel\'s depth. Which way the tarn spills depends on which saddle is lower.',
    'v1-3': 'A rock bowl full to its lip, with a spring feeding it. The houses below were built when the spring ran dry. It runs now.',
    'v1-4': 'A bench on the hillside, a field on it that has never had enough water. A gully runs just past it, close enough to hear.',
    'v1-5': 'Mags Ivey brought her dog and sat on a rock to watch me dig. "Fenn was up here with a spade too. Didn\'t say much either."',
    'v1-6': 'Two things to fix in one valley. The section tool shows the ground along a line. Drag across the saddle and you\'ll see how much is in the way.',
    'v1-7': 'A cairn on the ridge marks where Fenn stood. She left a hook beside the height: a small mark, like a fishhook. It\'s next to a number that is wrong.',
    'v1-8': 'The Drum brothers want the tarn to spill west, onto their slope. Mags wants it east. Fenn\'s hooked number makes the east saddle look higher than it is.',
    'v1-9': 'The high tarn itself. Rain on the rock comes down fast and all at once. There\'s no soil to hold it.',
    'v1-10': 'The tarn\'s outlet. Everything above this point, I\'ve seen. Everything below, I haven\'t.',

    'v2-1': 'The first terrace. Each step holds a field, and each field drains to the one below. A wet house here means water skipped a step.',
    'v2-2': 'A sluice. Tap it while the rain is running and it opens, once. Too soon and the field below gets nothing. Too late and the dam goes over its spillway.',
    'v2-3': 'Snowmelt comes in from the top edge, slow at first and then not slow. The river is low when the rain starts and high when it ends.',
    'v2-4': 'Tobiah Rusk watched me open his gate. "Everybody wants it open. Nobody wants it open when they\'re standing under it."',
    'v2-5': 'Two benches, one above the other. What I dig for the upper one runs past the lower one first.',
    'v2-6': 'An ice tarn high on the hill, still frozen at the edges. When it goes, it goes in a day.',
    'v2-7': 'Noor Haddad\'s top terrace and the bottom terraces share one gate. Fenn hooked the gate\'s height on her sheet. As drawn, it favors the bottom.',
    'v2-8': 'Long stairs. Count the contours: every brown line is the same height apart. Where they crowd, the ground is steep.',
    'v2-9': 'A pond above the terraces, kept full for dry years. In a wet year it\'s the problem.',
    'v2-10': 'The top terrace. Noor\'s mother cut the first wall. "She didn\'t ask anyone. You don\'t, with a wall."',

    'v3-1': 'A mill wheel turns only if enough water passes it. The mill on the sheet is where the race was. I have to send water to where it is now.',
    'v3-2': 'A sand bank along the river with a low place in it. The river finds low places. A pile here would hold. Dig from sand and the pile is sand, and sand seeps.',
    'v3-3': 'Hester Quill measures her flow by the sound of the wheel. "When it sings, I eat. When it mutters, I don\'t."',
    'v3-4': 'The wheel pit. Fenn wrote: "A mill is a promise the river didn\'t make."',
    'v3-5': 'Clay holds water and won\'t let go. Fields on clay drown before they dry. Fields on sand dry before you notice.',
    'v3-6': 'Hester wants the weir higher. Ike wants it gone. Fenn hooked the weir\'s height: she drew it lower than it stands, and the mill\'s claim with it.',
    'v3-7': 'The tail race returns the mill\'s water to the river. Whatever the wheel takes, it gives back here, a little late.',
    'v3-8': 'An old gate above the mill. Open it when the river is high and the wheel turns all day.',
    'v3-9': 'Ike showed me the fish steps cut beside the weir. Half of them are dry. "Fish don\'t climb sand."',
    'v3-10': 'The bottom of the narrows. Below here the valley opens and the river slows down to think.',

    'v4-1': 'The county road crosses on a bank with a culvert under it. A culvert passes only so much water. The rest piles up behind the road until it goes over.',
    'v4-2': 'Two rains: the first from the west, the second from the east. Something that works for one can drown the other.',
    'v4-3': 'The barrow. Nothing may be dug on it, and it must not get wet. Ada Lusk says the last time water reached it was the year her mother was born.',
    'v4-4': 'A meadow behind the road with nowhere to drain but one small culvert. Wendell Coyle sized it. "It passed inspection," he said, which wasn\'t what I asked.',
    'v4-5': 'East squall. It comes over the far ridge without warning and leaves just as fast.',
    'v4-6': 'Coyle wants the road straight over the low ground beside the barrow. Fenn hooked that ground on her sheet. She drew it wetter than it is, too wet to build on.',
    'v4-7': 'Grave hill. Ada leaves a cup of water on the top stone. "Not for drinking. For remembering what it\'s like."',
    'v4-8': 'Wind from both sides today. I tied the sheet to the board with string and still chased it twice.',
    'v4-9': 'A causeway along the river, older than the road. Someone built it by hand, one basket at a time.',
    'v4-10': 'The last mile of the county road. Coyle drove me in his cart and talked about gravel the whole way.',

    'v5-1': 'A frog pond. It needs water at the end of the rain, not only during it. The Marchands gig frogs here at night with a lamp and a forked pole.',
    'v5-2': 'An oxbow, a loop the river left behind. It fills from below as well as above.',
    'v5-3': 'A salt spring. Its water is fine for nothing growing. If the salt reaches the rice, the field fails, however wet it is.',
    'v5-4': 'Reeds along the bend. Where reeds grow, water stands for a month a year. The sheet shows a road there.',
    'v5-5': 'Ruth Sayle runs the brine down a trench to her pans. In a big rain the trench runs wherever it likes.',
    'v5-6': 'The salt spring\'s run splits two ways: to the Sayles\' pans or into the river, where the Board wants it gone. Fenn hooked the run. She drew it toward the pans.',
    'v5-7': 'A tarn that tastes of salt, this far down. The spring under it is older than the river.',
    'v5-8': 'The slowest bend on the river. A leaf took twenty minutes to pass me.',
    'v5-9': 'Peepers in the hollow so loud I couldn\'t hear Opal from ten feet away. She was telling me where not to step.',
    'v5-10': 'A long oxbow with salt on one side and a pond on the other. Everything here wants a different amount of water.',

    'v6-1': 'The old dike has a crack the river has already found. The polder behind it is lower than the water. Fenn\'s sheet shows the dike whole.',
    'v6-2': 'Low Corley is downstream. Whatever I hold back here, they don\'t get. Whatever I let through, they get all of.',
    'v6-3': 'Lyle Hatch walks the dike every morning with a stick, tapping. "You can hear a bad spot. It sounds like it\'s thinking."',
    'v6-4': 'Four roofs in one polder. Nobody in this valley wants to be the house that floods so the others don\'t.',
    'v6-5': 'Low Corley needs the river to reach it. Their wells go brackish when it doesn\'t.',
    'v6-6': 'Under the scraped spot on my sheet I can see Fenn\'s crack, drawn in her brown. Someone drew the dike whole over it. Lyle wants the Board to pay. The Board wants the polder to pay.',
    'v6-7': 'Storm from both sides over the polder. The pump house roof is held on with rope.',
    'v6-8': 'A hollow where the polder drains to its pump. The culvert under the dike is small and old.',
    'v6-9': 'The dike road. Carts use the top of the dike because it\'s the only dry way through.',
    'v6-10': 'Two polders and one dike. Low Corley is watching from its church tower.',

    'v7-1': 'The tide comes up the river and holds it back. Water that would leave at low tide waits at high tide, and rises.',
    'v7-2': 'A salt marsh behind a low bank. The sea visits it twice a day.',
    'v7-3': 'Ebb. When the tide goes out, everything behind it hurries to follow.',
    'v7-4': 'Celia Moss walked me to the tide gate. "The sea doesn\'t argue. It just comes back."',
    'v7-5': 'Mudflats. The river has laid down everything it carried from the tarns. Some of this mud was a mountain.',
    'v7-6': 'Amity\'s fields and Low Corley\'s both want the last of the river. Fenn left one more hook, on the channel to Amity. She drew it deeper than it is.',
    'v7-7': 'Neap tide: the smallest of the month. The river gets its way, mostly.',
    'v7-8': 'Spring tide, nothing to do with spring. The sea comes highest when the moon is full or new.',
    'v7-9': 'The river splits into channels here and none of them is the river anymore.',
    'v7-10': 'The mouth of the Lamb. Everything I dug upstream ends up here as a little more water or a little less.'
  },

  // a line after some wins (most valleys let the land speak for itself)
  wins: {
    'v1-1': 'Dry. The spring runs past the houses now, the way the sheet said it should.',
    'v1-10': 'The Tarns are drawn. Fenn\'s hooks are in my book, every one.',
    'v2-2': 'Tobiah nodded at the gate. "Good. Now you\'ve held the key, you can stop asking for it."',
    'v2-10': 'Stair Hill is drawn.',
    'v3-1': 'The wheel sings.',
    'v3-10': 'Mill Narrows is drawn.',
    'v4-3': 'The barrow stayed dry. Ada didn\'t thank me. She swept it again.',
    'v4-10': 'Crossroads is drawn.',
    'v5-1': 'The frogs started before I had my boots off.',
    'v5-10': 'The Meanders are drawn.',
    'v6-1': 'The crack held. Lyle Hatch tapped it with his stick and listened for a long time.',
    'v6-10': 'The Polders are drawn.',
    'v7-10': 'The river is drawn, tarn to sea.'
  },

  // one question per region, asked after its choice valley: a keeps Fenn's hook, b draws it true
  choices: {
    'v1-8': { f: 'c1', q: 'On the new sheet, the east saddle:', a: { label: 'Keep Fenn\'s height', book: 'I copied Fenn\'s number for the east saddle, hook and all. On paper the tarn spills to Mags.' }, b: { label: 'Draw what I measured', book: 'I drew the east saddle at the height I measured. On paper the tarn now spills to the Drums.' } },
    'v2-7': { f: 'c2', q: 'On the new sheet, the shared gate:', a: { label: 'Keep Fenn\'s height', book: 'I kept the gate where Fenn drew it. The bottom terraces keep first water.' }, b: { label: 'Draw what I measured', book: 'I drew the gate true. The Board can hand out first water by its own rules now.' } },
    'v3-6': { f: 'c3', q: 'On the new sheet, the weir:', a: { label: 'Keep Fenn\'s height', book: 'I left the weir low on paper. The mill can\'t claim more than it shows.' }, b: { label: 'Draw what I measured', book: 'I drew the weir as it stands. Hester\'s claim is as big as her weir.' } },
    'v4-6': { f: 'c4', q: 'On the new sheet, the ground by the barrow:', a: { label: 'Keep Fenn\'s marsh', book: 'I kept Fenn\'s marsh beside the barrow. Nobody builds a road on a marsh.' }, b: { label: 'Draw what I measured', book: 'I drew the ground by the barrow dry, which it is. Coyle will have his straight road.' } },
    'v5-6': { f: 'c5', q: 'On the new sheet, the salt run:', a: { label: 'Keep Fenn\'s run', book: 'I drew the salt run to the Sayles\' pans, the way Fenn did.' }, b: { label: 'Draw what I measured', book: 'I drew the salt run straight to the river. The spring is open to anyone with a lease.' } },
    'v6-6': { f: 'c6', q: 'The crack under Stade\'s ink:', a: { label: 'Show it, and who hid it', book: 'I drew the crack and wrote beside it whose office the copy came from. Let the Board read that aloud.' }, b: { label: 'Show it, say nothing more', book: 'I drew the crack and nothing else. The Board can ask its own questions.' } },
    'v7-6': { f: 'c7', q: 'On the new sheet, Amity\'s channel:', a: { label: 'Keep Fenn\'s depth', book: 'I kept the channel deep on paper. Amity keeps its share.' }, b: { label: 'Draw what I measured', book: 'I drew the channel at its real depth. Low Corley will ask for more, and get it.' } }
  },

  // the sea: by how many hooks were kept, and how well the river was kept
  endings: {
    commons: { title: 'The Commons Sheet', text: 'I gave the Board Fenn\'s river with her hooks still in it, and a list of every one. Stade asked why I\'d copied mistakes. I said they weren\'t mine and weren\'t mistakes. The Board can\'t divide what the sheet won\'t let it see. Fenn wrote back one line: "Now you know why."' },
    board: { title: 'The Board\'s Sheet', text: 'I gave the Board the river as it is, every height measured, no hooks. It\'s the best sheet of the Lamb anyone has drawn. They will divide the water by it, fairly by their rules. Fenn wrote back: "It\'s true. Make sure it\'s also yours."' },
    two: { title: 'Two Sheets', text: 'I drew the river twice. The Board got the true heights. Celia Moss keeps the other, with Fenn\'s hooks, in the harbor office where anyone can ask to see it. Stade called it a forgery. Lyle Hatch, who had come down for the meeting, laughed out loud.' },
    dry: ' Not one roof on the Lamb got wet behind me, from the tarns to the sea.',
    wet: ' Some roofs got wet behind me. I wrote their names in the back of the book.',
    stade: ' Stade has left the Board. Nobody in Amity asked where he went.'
  },

  // free play and the daily: no story, a line from the field book's back pages
  back: [
    'Water doesn\'t go downhill. It goes to the nearest place that\'s lower, and then the next.',
    'A contour line is a shoreline waiting for a flood.',
    'Where the lines crowd, run. Where they spread, wade.',
    'Every spade of earth goes somewhere. Choose where.',
    'The first rain shows you the land. The second shows you what you did to it.',
    'A sluice is a decision you make once.',
    'Sand drinks. Clay holds. Rock argues.'
  ],

  // the first valley teaches, one line at a time
  coach: [
    'Brown lines are heights. Water runs across them, downhill',
    'Drag from a high spot to a low one: one shovelful moved',
    'Tap Rain to see where the water goes',
    'Keep the houses dry. Undo takes a shovelful back'
  ]
});
