/* Museum Traffic: the story of the Gilchrist Town Museum, told in notebooks, memos, letters, labels and the guest book.
 * beats: { id: { title, cards: [{ who, kind, head, text, sign }] } }  kind: note memo mail letter guest label news
 * Each exhibition opens with the beat of its own id; the last of a chapter ends with 'c<n>-out'. */
(function () {
  const people = {
    walt: { name: 'Walt Pruszynski' },
    pat: { name: 'Pat Ostrowski, Chair of the Board' },
    brandon: { name: 'Brandon Kiel, Kiel Visitor Analytics' },
    bev: { name: 'Beverly Gilchrist-Moody' },
    ruth: { name: 'Ruth Szabo' },
    agnes: { name: 'Agnes Szabo' },
    horace: { name: 'Horace T. Gilchrist' },
    herald: { name: 'The Gilchrist Herald' },
    museum: { name: '' },
    guest: { name: '' },
    danny: { name: 'Danny Szabo' }
  };
  const N = (text, head) => ({ who: 'walt', kind: 'note', head: head || 'Walt’s notebook', text });
  const M = (text, head) => ({ who: 'pat', kind: 'memo', head: head || 'Memo from the board', text });
  const B = (text, head) => ({ who: 'brandon', kind: 'mail', head: head || 'Email', text });
  const L = (text, head, who) => ({ who: who || 'bev', kind: 'letter', head: head || 'A letter', text });
  const G = (text, sign) => ({ who: 'guest', kind: 'guest', head: 'The guest book', text, sign });
  const T = (head, text) => ({ who: 'museum', kind: 'label', head, text });
  const H = (head, text) => ({ who: 'herald', kind: 'news', head, text });

  const beats = {
    // ------------------------------------------------------------------ 1. Duchess
    'c1-1': { title: 'The cow', cards: [
      N('First day for the new exhibit person. Welcome. Here is what I know after thirty-one years at that chair by the door: they come for Duchess, they look for about nine seconds, and they leave by the same door they came in.'),
      N('Nine seconds. I have it written down. 1994 to now, one tally a visitor. The churn by the radiator gets none. Try moving it where their feet already go.')
    ] },
    'c1-2': { title: 'Implement Hall', cards: [
      M('Welcome aboard. To be frank, attendance has dropped four years running and the county wants to see a plan. Please keep track of how long people stay. Our grant writer calls it “dwell time.” I call it the reason we still have a roof.'),
      N('Pat means well. Pat also counts the roof buckets every spring. People walk to the tractor because they can see it from the front room. They cannot see what they cannot see.')
    ] },
    'c1-3': { title: 'To the right', cards: [
      N('Something I noticed in 1989 and never told anybody: they turn right. Eight out of ten. Even the lefties. The left wall of this room has not been looked at since the Carter years.')
    ] },
    'c1-4': { title: 'The small picture', cards: [
      N('The little painting in the dairy room, the one of a kitchen window. Label says Dutch School, eighteenth century. I always thought it looked like the water tower on Fenwick Road. Dutch people did not have our water tower.'),
      N('There is a lady who comes Tuesdays at ten after two. She stands in front of it for one minute, then goes home. She has done that since before my hair went. Nobody else looks at it.')
    ] },
    'c1-5': { title: 'Barn doors', cards: [
      T('Hayloft door, 1911', 'From the Krol farm on Route 6. Note the hinge, hand-forged. The door is narrower than it looks. So is the doorway it now stands next to.'),
      N('A school group got stuck in that doorway in 2003. Nobody hurt. One boy said it was the best part. The tractor sits right where the line backs up.')
    ] },
    'c1-6': { title: 'Half a view', cards: [
      N('Here is a trick my wife taught me about the garden: plant the good thing behind something. People walk around to see it. She was right about most things.'),
      G('Where is the egg?? My brother said there is a blue egg. We could not find it. 3 stars.', 'Kayla, age 8')
    ] },
    'c1-7': { title: 'County fair', cards: [
      M('The board will visit Saturday to “see the new arrangement in action.” I will bring the clicker. Please make sure the champion ribbon is somewhere people can actually find it. Councilman Dudek’s grandfather won it.'),
      N('Four small things, three rooms, one cow. Saturday the whole board comes. Pat will stand where the jam is. Pat always finds the jam.')
    ] },
    'c1-out': { title: 'One season', cards: [
      M('The numbers from Saturday are encouraging. Average visit up from 11 minutes to 17. The board has voted to give the museum one more season. We have also engaged a consultant. His name is Brandon. He has graphs.'),
      N('Saturday a man stood at the churn for two whole minutes and told his son about his grandmother. I did not count that in seconds. I wrote down what he said.')
    ] },

    // ------------------------------------------------------------------ 2. Noon
    'c2-1': { title: 'Twelve o’clock', cards: [
      B('Hi! Excited to partner with you. Quick flag from the data: you have a massive peak load at 12:00. Every clock in the building strikes at once and visitors converge. Can we smooth that curve? Let’s circle back.'),
      N('He means the clocks. In 1977 Mr. Hendricks wound every one of them to strike together. They have struck together every day since. People come at noon on purpose. Spread the clocks out and let them walk to each one.')
    ] },
    'c2-2': { title: 'Tired feet', cards: [
      N('In 1994 the board took out the benches to save on upholstery. Since then the old folks do one lap and go home. My knees agree with them.'),
      N('The Tuesday lady used to sit on the bench across from the little window. Now she stands. I put a folding chair out for her once. She thanked me and did not use it.')
    ] },
    'c2-3': { title: 'Main Street in snow', cards: [
      T('Main Street in Snow, 1923', 'Oil on board. The painter is unknown. The awning is Lutz Hardware, which became Lutz True Value, which became the Dollar General.'),
      N('The long gallery is long. Halfway down, the tired ones turn around. The good snow picture is at the far end, where nobody gets to.')
    ] },
    'c2-4': { title: 'Small things', cards: [
      B('Love the watch room concept. Small objects have low “dwell density.” Industry best practice is to signpost low-visibility assets. A sign is low cost and high impact.'),
      N('He is right about the sign. I will not tell him.')
    ] },
    'c2-5': { title: 'The tour', cards: [
      N('Mrs. Lindqvist from the senior center brings a tour on the second Thursday. Nine of them and her flag. They go where the flag goes. The flag goes straight to the tall clocks and stays there.'),
      G('Lovely tour. Could not see the key case for Margaret’s hat.', 'The Thursday Group')
    ] },
    'c2-6': { title: 'This way', cards: [
      N('The watch room is around the corner, and they never find it. A painted hand on a stick, pointing. That is all a museum needed in 1950. Maybe it is all one needs now.')
    ] },
    'c2-7': { title: 'High noon', cards: [
      M('The Herald is sending a photographer at noon on Tuesday. Please make it look busy, but not too busy. Busy in a good way.'),
      N('Tuesday at noon. The Tuesday lady comes at 2:10. I do not want her to find the room still full of photographers.')
    ] },
    'c2-out': { title: 'Her name', cards: [
      H('Clocks draw a crowd', 'Gilchrist’s little museum rang in a busy noon on Tuesday, with visitors lining up to hear the Hendricks Tall Clock strike twelve. “We are thrilled,” said board chair Pat Ostrowski.'),
      N('The Tuesday lady signed the guest book today. First time in all these years. Ruth Szabo. She wrote one line: “The bench is back. Thank you.” I did not know her name. I have seen her four hundred times.')
    ] },

    // ------------------------------------------------------------------ 3. The Loan
    'c3-1': { title: 'The Harvest Wedding', cards: [
      M('Wonderful news. The Toledo museum has agreed to lend us The Harvest Wedding for six weeks. It is the most famous painting in northwest Ohio. It will be on the front of the Herald. Please make sure people can see it without trampling each other.'),
      N('The truck came at seven. Four men and a lady with white gloves who did not like my coffee. It is a big painting. People will come for it like they come for the cow, only more of them.')
    ] },
    'c3-2': { title: 'Violets in a Jar', cards: [
      L('The lending museum asked that “Violets in a Jar” travel with the big picture. Please give it a good spot. Everybody walks past it to get to the wedding. It is the size of a paperback.', 'Loan conditions', 'museum'),
      N('The violets are better than the wedding. I said so to the lady with the gloves. She agreed, very quietly, so the men would not hear.')
    ] },
    'c3-3': { title: 'Grandfather', cards: [
      L('As you surely know, my grandfather Horace T. Gilchrist gave this building to the town in 1952. His portrait has hung in the entrance for seventy years. I am told that during the loan it has been placed where no one can see it. I trust this is temporary.'),
      N('Nobody looks at Horace. I have counted. He is stern and brown and he hangs where the coats go. Mrs. Gilchrist-Moody writes about once a year. This year she wrote twice.')
    ] },
    'c3-4': { title: 'The line', cards: [
      B('Huge week. Visitor count up 340%. Average dwell at the wedding: 41 seconds. Average dwell everywhere else: almost nothing. Rope management will be key. Recommend a serpentine queue.'),
      N('Ruth did not come Tuesday. First Tuesday in years. The line went out the door at two.')
    ] },
    'c3-5': { title: 'Famous-thing hunters', cards: [
      N('A new kind of visitor: they walk in, phone up, straight to the famous one, photo, gone. Like getting gas. I call them famous-thing hunters. Brandon calls them “high-intent.”'),
      G('Came for the wedding. Saw the wedding. Good parking.', 'R. & J., Findlay')
    ] },
    'c3-6': { title: 'Which way out', cards: [
      N('Three people asked me today where the exit was. Two of them were standing next to it. The third was the fire marshal.'),
      M('The fire marshal has asked for exit signs “that a person can see.” Please see to it before Friday.')
    ] },
    'c3-7': { title: 'Members’ night', cards: [
      M('Members’ evening on Friday. Wine in the hall, couples, the art club. Mrs. Gilchrist-Moody will attend. Please make sure her grandfather is visible. Please.'),
      N('Couples do not like crowds. They drift to the corners and look at the small things together. On members’ night the corners are where the museum is.')
    ] },
    'c3-8': { title: 'The last week', cards: [
      N('Last week of the loan. Ruth came back Tuesday, at 2:10, and stood in line for twenty minutes to get to the little window. She looked at it for less than her minute. Then she went home.')
    ] },
    'c3-out': { title: 'My mother’s window', cards: [
      H('Wedding draws thousands', 'Over six weeks, more than 9,000 visitors came to see The Harvest Wedding in Gilchrist. “This shows what our museum can do,” said Ostrowski.'),
      G('Too many people to see my mother’s window. I will come back when it is quiet.', 'R. Szabo'),
      N('My mother’s window. I read it three times. The label says Dutch School. I am going down to the basement where the files are.')
    ] },

    // ------------------------------------------------------------------ 4. In the Round
    'c4-1': { title: 'The bronze', cards: [
      M('The Gilchrist Foundation has returned the Reclining Figure from storage. It was too heavy for the old floor. The new floor is ready, and so, I hope, is the public.'),
      N('A sculpture is not a picture. You have to walk around it. If you push it against the wall, you have a bronze picture of its back.')
    ] },
    'c4-2': { title: 'Three heads', cards: [
      T('Mayor Ezra Quill, 1902', 'Plaster bust. Quill served four terms and is remembered for the bridge, the bandstand, and the time he fell off both.'),
      N('The basement. Accession file 62.14, Kitchen Window. “Gift of the Gilchrist estate, 1962.” The words “Dutch School” are written in Horace’s handwriting, in pencil, with a question mark that somebody erased.')
    ] },
    'c4-3': { title: 'Dot', cards: [
      N('My friend Dot Wierzbicki came in her chair today. She has wanted to see the Diana since she was a girl. She could not get past the Sower. She waited by the door and I described it to her. I describe things well. It is not the same.'),
      B('Accessibility is a must-have, not a nice-to-have. Two meters of clear width on every route. That is the standard.')
    ] },
    'c4-4': { title: 'Among the columns', cards: [
      N('The trading floor of the old Feed Exchange. Grain prices on a blackboard, farmers shouting. Now it is quiet, columns and bronze. Columns hide things. Hiding is not always bad.')
    ] },
    'c4-5': { title: 'Updraft', cards: [
      T('Updraft, 1968', 'Painted steel. The sculptor taught shop at Gilchrist High and made this from the bumper of his own Buick. It must be seen from every side; he insisted.'),
      N('Mr. Nowicki made it. He was my shop teacher. He said a thing you can only see from one side is a sign, not a sculpture.')
    ] },
    'c4-6': { title: 'Sketchbooks', cards: [
      N('The art students come from the college. They sit down in front of a thing and draw it for an hour. They want space and quiet and they get mad at children. The children do not care.'),
      N('Ruth was here Tuesday. One of the students was drawing the little window. Ruth stood behind her and watched. She did not say anything, but she stayed longer than a minute.')
    ] },
    'c4-7': { title: 'The garden', cards: [
      L('I see the sculptures are now in the courtyard. My grandfather bought several of them in Cleveland in 1948. He had a good eye. I enclose a photograph of him with the boy.'),
      N('In Bev’s photograph, Horace and the bronze boy. And behind them, in the window of the Gilchrist kitchen, a woman with her hair tied up. She is holding a paintbrush.')
    ] },
    'c4-out': { title: 'The woman in the window', cards: [
      N('I took the photograph to Mrs. Kubiak at the historical society. She knew right away. Agnes Szabo. Kept house for the Gilchrists from 1946 to 1962. Painted on her days off. Nobody bought them.'),
      N('Szabo. Like Ruth. I am an old man and I sat on the steps of the historical society for a while.')
    ] },

    // ------------------------------------------------------------------ 5. Lights Low
    'c5-1': { title: 'The Orchard Hanging', cards: [
      T('The Orchard Hanging, about 1880', 'Wool on linen, embroidered by the women of the Gilchrist Grange over two winters. Light fades it. Please do not ask us to turn the lamps up.'),
      N('Dark rooms frighten some people. Others love them. In the dark you only see what is near you, so you have to bring the people near.')
    ] },
    'c5-2': { title: 'A spotlight', cards: [
      B('Lighting is a powerful nudge. Lit objects get up to 2x more attention. Low cost. Try the small pieces first.'),
      N('He keeps saying low cost. The lamps cost forty dollars. I bought two with my own money and put them on the expense sheet as “bulbs.”')
    ] },
    'c5-3': { title: 'The reading room', cards: [
      N('Upstairs, the reading room. Letters, ledgers, the minutes of the Feed Exchange. Mrs. Kubiak let me bring a box from the historical society. Agnes Szabo’s letters, 1946 to 1962. People read here, so it has to be quiet. The children have other ideas.'),
      L('Dear Mr. Gilchrist, I have finished the little picture of the kitchen window, the one you liked. You may have it, if you want it, for the hall. I would not know where else to put it. Respectfully,', 'Letter, March 1961', 'agnes')
    ] },
    'c5-4': { title: 'The Minnow', cards: [
      T('The Minnow, 1971', 'Built in this hall by the Gilchrist High shop class under Mr. Nowicki. Launched by crane through the roof, then brought back by crane in 1990. It cannot leave by the doors.'),
      N('The boat is in the way of everything. It was always in the way. We love it anyway.')
    ] },
    'c5-5': { title: 'Night pictures', cards: [
      N('Brandon wants to call this room “an immersive nocturnal experience.” It is the room where we keep the night paintings because the windows are bricked up. Same room.')
    ] },
    'c5-6': { title: 'The class', cards: [
      N('Third grade from Lincoln Elementary. Twenty-two of them, one teacher, one whistle. They want to see the boat. Upstairs, Mrs. Kubiak is reading Agnes’s letters and would like to finish one.'),
      G('THE BOAT WAS SO BIG. I want to live in it.', 'Marcus, 3rd grade')
    ] },
    'c5-7': { title: 'The letter', cards: [
      L('Dear Mr. Gilchrist, Thank you for hanging my picture. I saw it Sunday through the door. I wish it had my name on it, but I understand that a name like mine does not go in a museum. Respectfully,', 'Letter, June 1962', 'agnes'),
      N('June 1962. She left the Gilchrists that summer. Two weeks later Horace wrote “Dutch School?” on the file. I have the pencil marks right here.')
    ] },
    'c5-out': { title: 'What I owe her', cards: [
      N('I could fix the label tomorrow. Three words. But it is not my label to fix. The board owns the label. And Ruth has never once said a word about it.'),
      M('The county has scheduled our review for the spring. They will look at attendance, revenue, and “community value.” We are told the first two matter most. Please do your best with the after-hours events.')
    ] },

    // ------------------------------------------------------------------ 6. After Hours
    'c6-1': { title: 'Field trip', cards: [
      N('Two school buses at once. The teachers count heads every five minutes. The children count nothing. The cow will survive. The churn might not.')
    ] },
    'c6-2': { title: 'The café', cards: [
      M('Good news: the old ticket office is now a café. Coffee, pie from the Lutheran church, and Brandon’s idea, a “museum blend.” If people stay longer, they get hungry. If they get hungry, we sell pie.'),
      N('The pie is good. I want that on the record. The coffee is coffee.')
    ] },
    'c6-3': { title: 'Night of the Museums', cards: [
      H('Open late, all over town', 'Saturday, the library, the historical society and the Gilchrist Town Museum stay open until midnight. Free entry, live fiddle, and the famous cow in a party hat.'),
      N('The cow is not wearing a hat. I have drawn a line.')
    ] },
    'c6-4': { title: 'Someone in a cap', cards: [
      N('There was a young man in a gray cap Tuesday. He walked past the little window six times. He was not looking at it the way Ruth looks at it. He was looking at the screws.'),
      B('Theft risk is low in small museums but not zero. Line of sight from a guard covers 80% of incidents.')
    ] },
    'c6-5': { title: 'Two guards', cards: [
      N('The young man came back with a friend. I spotted them by the watches. I said, “Can I help you?” the way my mother said it, and they left. I have a feeling about him. Not a bad feeling. A sad one.')
    ] },
    'c6-6': { title: 'Lanterns', cards: [
      N('Lantern night in the dark room. Couples, mostly. I stand where I can see the glove case. Brandon would call this a “security posture.” I call it standing.')
    ] },
    'c6-7': { title: 'Midnight', cards: [
      N('Night of the Museums, midnight. The young man in the cap took the little window off the wall. Earl stopped him at the café door. He did not run. He said, “It’s my great-grandmother’s. She should have it back. She’s in it.”'),
      N('Danny Szabo. Ruth’s grandson. I did not call the police. I sat him down with a piece of pie and told him what I know. He told me what he knows.')
    ] },
    'c6-out': { title: 'Danny', cards: [
      L('Mr. Pruszynski, I’m sorry about the painting. My grandma doesn’t know. She would kill me. Her mom painted it in the Gilchrist kitchen. Grandma was six; she says she watched. She says it’s the only one anybody kept. Please don’t tell her I did this.', 'A letter', 'danny'),
      N('I won’t tell her. But I am going to tell the board the rest.')
    ] },

    // ------------------------------------------------------------------ 7. What Was Here
    'c7-1': { title: 'The labyrinth', cards: [
      B('Final report attached. Recommendation: a “discovery maze” to increase dwell time by up to 60%. People stay longer when they are lost.'),
      N('People stay longer when they are lost. I have read this sentence nine times. I am framing it.')
    ] },
    'c7-2': { title: 'Empty frames', cards: [
      N('In 1986 the roof leaked and the board sold eleven paintings to fix it. They kept the frames because nobody would buy those. The frames have been in the basement since. I remember every picture that was in them.'),
      T('What Was Here: a river', 'The Maumee in October, by Ida Lacey, 1931. Sold 1986. Brown water, one heron, a bridge that is gone now. You could hear it if you stood close. — W.P.')
    ] },
    'c7-3': { title: 'Walt’s labels', cards: [
      N('I wrote a label for each empty frame. What was in it, from memory. People stop and read them. They stop longer at the empty ones than they did at the full ones. I do not know what to make of that.'),
      G('I remember the girl reading! My mother took me to see her. I thought she was gone forever. She is a little bit here.', 'Carol D., Gilchrist')
    ] },
    'c7-4': { title: 'Tuesday', cards: [
      N('Ruth asked me today if she could sit down. I said of course. She said, “I’m getting old, Walter, and I would like one quiet minute with it before I can’t.” Nobody calls me Walter.'),
      N('Next Tuesday, 2:10, I would like her to have the room. Not empty. Just kind.')
    ] },
    'c7-5': { title: 'The board meets', cards: [
      M('The county review is Thursday. The board meets at noon in the museum itself, so members can see how visitors move. Mrs. Gilchrist-Moody will attend. So, I am told, will Mr. Pruszynski, who has asked for five minutes.'),
      N('Five minutes. I have thirty-one years of tallies and one letter from 1962. I will need four.')
    ] },
    'c7-6': { title: 'The Kitchen Window', cards: [
      L('Mr. Pruszynski, I have read Agnes Szabo’s letters. I did not know. My grandfather was a proud man and not always a fair one. I would like the label corrected and I would like to pay for it. And perhaps a better spot.', 'A letter', 'bev'),
      N('Bev. In all these years she never once signed with her first name.')
    ] },
    'c7-7': { title: 'What was here', cards: [
      M('The board has voted. The new label will read “Agnes Szabo, Kitchen Window, 1961.” The unveiling is Tuesday at 2:10. Someone insisted on the time.'),
      N('Everyone will come. The cow people, the clock people, the famous-thing hunters, Danny in a clean shirt, Bev in a hat. And Ruth. Give her the minute. Give everybody something.')
    ] },
    // ------------------------------------------------------------------ endings
    'end-name': { title: 'Agnes Szabo, 1961', cards: [
      T('Kitchen Window, 1961', 'Agnes Szabo (1912–1980). Oil on board. Painted at the kitchen table of the Gilchrist house on Fenwick Road; the water tower is still there. Long labeled “Dutch School.” Her daughter visits on Tuesdays.'),
      N('Ruth stood in front of it for a long time. Then she sat on the bench and stayed. Then she asked Danny to take her picture next to it. Then she went home at 3:30, which for Ruth is late.'),
      N('The county kept us open. Pat says it was the numbers. The numbers say people stayed, and looked. I have stopped counting seconds. I write down what they say.')
    ] },
    'end-loan': { title: 'A good season', cards: [
      H('Town museum stays open', 'The county will keep funding the Gilchrist Town Museum, citing strong attendance. A painting long labeled as Dutch has been reattributed to local artist Agnes Szabo.'),
      N('Ruth came to the unveiling and stood in the back. It was crowded. She came again the next Tuesday when it was not, and had her minute, and touched my arm on the way out. The label is right now. That is something.')
    ] },
    'end-tuesday': { title: 'Tuesdays', cards: [
      N('The county gave us one more year, no more. The label is fixed, at least. Ruth comes on Tuesdays. Some Tuesdays she can see it and some she can’t, for the people.'),
      N('I keep thinking a museum is just a room where someone gets to look at something for a minute. We are not there yet. Try again. I will be at my chair by the door.')
    ] }
  };

  const order = [];
  ['c1-1', 'c1-2', 'c1-3', 'c1-4', 'c1-5', 'c1-6', 'c1-7', 'c1-out', 'c2-1', 'c2-2', 'c2-3', 'c2-4', 'c2-5', 'c2-6', 'c2-7', 'c2-out',
    'c3-1', 'c3-2', 'c3-3', 'c3-4', 'c3-5', 'c3-6', 'c3-7', 'c3-8', 'c3-out', 'c4-1', 'c4-2', 'c4-3', 'c4-4', 'c4-5', 'c4-6', 'c4-7', 'c4-out',
    'c5-1', 'c5-2', 'c5-3', 'c5-4', 'c5-5', 'c5-6', 'c5-7', 'c5-out', 'c6-1', 'c6-2', 'c6-3', 'c6-4', 'c6-5', 'c6-6', 'c6-7', 'c6-out',
    'c7-1', 'c7-2', 'c7-3', 'c7-4', 'c7-5', 'c7-6', 'c7-7'].forEach(id => order.push(id));

  // The catalog: every piece with an invented caption
  const captions = {
    duchess: ['Duchess', 'Holstein, grand champion of the 1958 Wood County Fair. Gave 31,000 pounds of milk in her best year. Preserved 1963.'],
    allis: ['Red Allis tractor', 'Allis-Chalmers WC, 1938, driven on the Krol farm until 1979. Starts on the second try.'],
    wagon: ['Hay wagon', 'Built by the Ostrowski brothers, 1922. Carried hay, coffins and, once, a band.'],
    churn: ['Butter churn', 'Oak and iron, about 1890. Somebody carved “M.K. hates this” under the lid.'],
    mold: ['Butter mold, star', 'Cherry wood, about 1900. The star pressed into every pound sold from the Krol dairy.'],
    seeds: ['Seed packets, 1931', 'Gilchrist Feed & Seed. Sweet corn, “Golden Bantam.” Never planted.'],
    ribbon: ['Grand champion ribbon', 'Wood County Fair, 1958. Duchess’s, though Councilman Dudek’s family says otherwise.'],
    bottle: ['Milk bottle, Fenwick Dairy', 'Glass, 1940s. Deposit two cents. Returned to the museum, not the dairy.'],
    harmonica: ['Harmonica, found in a hayloft', 'Hohner Marine Band, key of C. Found in the Krol barn in 1985 with a note: “Sorry, Pa.”'],
    egg: ['Blue egg, Araucana', 'Laid in 1977 by a hen named Mrs. Roosevelt. Blown, painted by nobody; it is that color.'],
    spoon: ['Cream skimmer', 'Tin, about 1910. For lifting cream off the top of the milk pan.'],
    window: ['Kitchen Window', 'Oil on board. Long catalogued as “Dutch School, 18th century.” A water tower is visible through the glass.'],
    'p-hay': ['Hay Field, June', 'Oil on canvas by Lorna Fiske, 1934. The field is now the Kroger parking lot.'],
    'p-barn': ['Barn in Snow', 'Watercolor, 1950. The barn burned in 1962; the painting did not.'],
    'p-heifers': ['Three Heifers', 'Oil, 1911. Gift of the Grange. The middle heifer is said to be Duchess’s great-grandmother.'],
    'p-mill': ['The Mill Race', 'Oil, 1902. The Portage River at the old Gilchrist mill, before the dam.'],
    'p-fair': ['County Fair, Night', 'Oil, 1955. Ferris wheel, lights, and somebody’s lost balloon in the top corner.'],
    'p-farmer': ['Portrait of a Farmer', 'Oil, 1925. Sitter unknown. Hands painted far better than the face.'],
    almanac: ['Almanac Page, Framed', 'Gilchrist Farmers’ Almanac, 1909. Predicted a mild winter. It was not.'],
    tallclock: ['The Hendricks Tall Clock', 'Walnut case, brass works, 1868, by Amos Hendricks. Strikes noon with everyone else since 1977.'],
    tallclock2: ['Grandmother Clock', 'Pine, 1890s. Shorter than a tall clock, hence the name. Runs four minutes fast on purpose.'],
    'wc-school': ['Schoolhouse clock', 'From District School No. 4. Hung over the blackboard 1902–1956.'],
    'wc-station': ['Station clock', 'Nickel Plate Road depot, Gilchrist. The last passenger train left under it in 1959.'],
    'wc-kitchen': ['Kitchen clock', 'Enamel, 1930s. From the Gilchrist house kitchen. Stopped at 2:10.'],
    'wc-banjo': ['Banjo clock', 'Mahogany, about 1820, the oldest clock in town. Shaped like a banjo, plays like one too.'],
    mantel: ['Mantel clock, black slate', 'Slate and brass, 1880. Weighs as much as a second-grader.'],
    carriage: ['Carriage clock', 'Brass and glass, French, 1890s. Carried by a traveling salesman of ladies’ hats.'],
    watch1: ['Railroad watch', 'Hamilton 992, 1931. Railroad men had to set them against the depot clock each morning.'],
    watch2: ['Pocket watch with a dent', 'The dent is from a baseball, 1946. The watch kept time; the window did not survive.'],
    watch3: ['Lady’s watch, enamel', 'Swiss, 1910s, with forget-me-nots. Engraved “To H. from H.”'],
    key: ['Winding key', 'For the Hendricks Tall Clock. There were two. This is the one that was not lost.'],
    'p-noon': ['Noon, Main Street', 'Oil, 1949. Everyone in the picture is looking up at the bank clock.'],
    'p-hendricks': ['Amos Hendricks, Clockmaker', 'Oil, 1870. He is holding a gear and does not look happy about sitting still.'],
    'p-works': ['The Clock Works, 1940', 'Oil. The Hendricks factory at shift change. Now apartments.'],
    'p-snowtown': ['Main Street in Snow', 'Oil on board, 1923. Lutz Hardware, under a foot of snow.'],
    wedding: ['The Harvest Wedding', 'Oil on canvas, 1889. On loan from Toledo. A wedding in a wheat field; the dog in the corner is everyone’s favorite.'],
    tiny: ['Violets in a Jar', 'Oil on panel, 1902, 6 by 8 inches. Travels with the wedding by request of the lender.'],
    donor: ['Horace T. Gilchrist', 'Oil, 1950. Feed merchant, collector, donor of this building. He insisted on the gold frame.'],
    'p-squall': ['Lake Erie, Squall', 'Oil, 1919. Painted from the end of the Port Clinton pier. The boat makes it.'],
    'p-pears': ['Pears and a Knife', 'Oil, 1938. The knife is from the painter’s kitchen; the pears were eaten.'],
    'p-gloves': ['Woman in Green Gloves', 'Oil, 1927. The sitter ran the Gilchrist telephone exchange for thirty years.'],
    'p-toledo': ['Toledo at Dusk', 'Oil, 1951. The High Level Bridge with its lights coming on.'],
    'p-sacks': ['Number Four (Feed Sacks)', 'Oil and burlap, 1962. Made from sacks from the Feed Exchange, in this building.'],
    'p-orchard': ['Orchard, Late', 'Oil, 1930. Apples on the ground and nobody picking them.'],
    'p-flowers': ['Zinnias', 'Oil, 1944. Painted in a victory garden on Elm Street.'],
    'p-harbor': ['Sandusky Harbor', 'Oil, 1912. Ice in the harbor, coal in the boats.'],
    bronze: ['Reclining Figure', 'Bronze, 1948. Bought in Cleveland by Horace Gilchrist. Too heavy for the old floor.'],
    sower: ['The Sower', 'Bronze on granite, 1915, once in front of the Feed Exchange. Pigeons approved.'],
    diana: ['Diana, plaster cast', 'Cast of a Roman marble, made for the high school in 1911. She has lost one finger and gained a mustache, since removed.'],
    quill: ['Mayor Ezra Quill', 'Plaster, 1902. Four terms, one bridge, one bandstand.'],
    founderwife: ['Mrs. Hester Gilchrist', 'Marble, 1951. Horace’s wife. She ran the Feed Exchange books, which is why it made money.'],
    boy: ['Unknown Boy', 'Bronze, about 1890. Bought with the Reclining Figure. He is holding a frog, or a potato.'],
    updraft: ['Updraft', 'Painted steel, 1968, by Frank Nowicki, from the bumper of his Buick. Best seen from all sides.'],
    ribbonstudy: ['Ribbon Study', 'Bent aluminum, 1971, also Nowicki. His students called it the paper clip.'],
    plow: ['Plowman, bronze', 'Bronze, 1924. Commissioned by the Grange; the horse was cut for cost.'],
    orchardhanging: ['The Orchard Hanging', 'Wool on linen, about 1880, by the women of the Gilchrist Grange. Fades in light.'],
    hunt: ['The Hunt, a fragment', 'Wool, 1700s, Flemish. The rest of the hunt is in Pittsburgh.'],
    gown: ['Christening gown', 'Cotton lawn and lace, 1898. Worn by eleven babies in one family, the last in 1984.'],
    glove: ['Kid glove, one', 'Ladies’ glove, 1912, found in a Feed Exchange ledger, marking a page.'],
    minnow: ['The Minnow', 'Wooden sailboat, built in this hall in 1971 by the shop class. Too big for any door.'],
    'p-moon': ['Moonrise over the Grain Elevator', 'Oil, 1958. The elevator still stands. The moon still rises.'],
    'p-lamp': ['Lamplight', 'Oil, 1921. A woman sewing by a kerosene lamp. You can almost smell it.'],
    'p-dusk': ['Dusk at the Quarry', 'Oil, 1947. Swimmers, though it is not allowed.'],
    compass: ['Boat compass', 'Brass, 1920s, from a Lake Erie fishing tug. Points a little east of north.'],
    shell: ['Lake shells', 'Zebra mussels, 1991, collected by a Gilchrist Scout troop. Not a happy story.'],
    skate: ['Ice skate, 1912', 'Steel blade, leather boot. Found under the ice-house floor.'],
    teacup: ['Teacup from the Gilchrist house', 'Bone china, 1930s, one of a set of eight. Seven were broken by 1960.'],
    coins: ['Coins from the Feed Exchange till', 'The till as it was found when the Exchange closed in 1951: $4.37 and a button.'],
    model: ['Model of the Feed Exchange', 'Balsa and paint, 1:48, by the Historical Society, 1976. The roof lifts off.'],
    letters: ['Letters, 1918', 'Letters home from the Gilchrist boys in France. Most say “Do not worry.”'],
    f1: ['What Was Here: a river', 'Empty frame. Once: The Maumee in October, by Ida Lacey, 1931. Sold 1986.'],
    f2: ['What Was Here: a girl reading', 'Empty frame. Once: Girl Reading on a Porch, about 1905. Sold 1986.'],
    f3: ['What Was Here: a red barn', 'Empty frame. Once: Red Barn, Route 6, 1940. Sold 1986.'],
    f4: ['What Was Here: snow on the square', 'Empty frame. Once: First Snow, Courthouse Square, 1911. Sold 1986.'],
    f5: ['What Was Here: a ship', 'Empty frame. Once: Ore Boat Leaving Toledo, 1925. Sold 1986.'],
    f6: ['What Was Here: two pears', 'Empty frame. Once: Two Pears, 1938, sister to the one still here. Sold 1986.'],
    f7: ['What Was Here: the founder', 'Empty frame. Once: Horace Gilchrist as a young man, 1912. Sold 1986, at his family’s request.']
  };

  // The guest book after a day, by what stood out
  const guest = {
    good: [['Lovely afternoon. The cow is bigger in person.', 'The Hendersons, Fort Wayne'], ['We stayed two hours. We meant to stay twenty minutes.', 'Gail & Ron'], ['Best museum in Wood County. Also the only one I have been to.', 'Trevor'], ['Thank you for the benches!', 'Anonymous'], ['We came for the cow and stayed for the butter churn. Who knew.', 'Marv & Lou']],
    lost: [['Nice museum. Could not find the way out for a while.', 'Paula, Bowling Green'], ['Went around twice. Not on purpose.', 'D. M.'], ['Signs, please.', 'A tired dad']],
    crowd: [['Too crowded by the big one. Could not see a thing.', 'Linda K.'], ['Bumped into the same man four times. Hi, Steve.', 'Martha'], ['It was like the fair, but indoors.', 'Hank']],
    wheel: [['I could not get my chair through to the back rooms.', 'Dot W.'], ['Lovely what I could see of it.', 'Roy, in a wheelchair']],
    thief: [['Somebody took something? We saw the guards running.', 'Beth'], ['Exciting visit!!', 'Tyler, 11']],
    quiet: [['I stood at the little case for a long time. Thank you.', 'An old farmer'], ['I didn’t know we had things like this here.', 'Jen, Gilchrist'], ['Found a painting I had never noticed. Came back to see it again.', 'Sam']],
    tired: [['Need more places to sit.', 'Edna, 81'], ['My feet gave out before the museum did.', 'Earl']]
  };

  const X = { people, beats, order, captions, guest };
  (typeof module === 'object' && module.exports ? module.exports = X : window.__museumtrafficStory = X);
})();
