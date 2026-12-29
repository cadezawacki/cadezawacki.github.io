/* Last Edition — the season: 45 nights in five parts, the people, the letters, the endings.
 * A story: text with pieces {id|…} (nested), p: 'id kind+value[*clue]' (f news, c color, q qualifier),
 * r: [cut ids, ids still in the paper (or a choice like h.1), the correction, 'Caller|what they said'],
 * h: three headlines (one may be too long, one may mislead), cap: captions, o: paragraph orders,
 * call: a source who calls in the middle and adds a paragraph, vary: text that depends on the archive. */
(function () {
  'use strict';
  const S = {};
  S.parts = [
    { title: 'Part One · March', sub: 'Overset' },
    { title: 'Part Two · April', sub: 'High Water' },
    { title: 'Part Three · May', sub: 'Two Stories, One Page' },
    { title: 'Part Four · June', sub: 'The Leak' },
    { title: 'Part Five · The Last Week', sub: 'The Last Edition' }
  ];
  S.weather = {
    3: ['Rain, then clearing. High #.', 'Raw and gray. High #.', 'Sleet by evening. High #.', 'Wind off the river. High #.', 'Fog early, sun late. High #.'],
    4: ['Showers. High #.', 'Rain all day. High #.', 'Clouds breaking. High #.', 'Thunder possible. High #.', 'Mild. High #.'],
    5: ['Sunny. High #.', 'Warm, a breeze. High #.', 'Showers late. High #.', 'Clear. High #.', 'Humid. High #.'],
    6: ['Hot. High #.', 'Storms by evening. High #.', 'Clear and dry. High #.', 'Hazy sun. High #.', 'Heat advisory. High #.'],
    7: ['Clear. High #.', 'Hot. High #.']
  };
  S.clues = {
    gate: 'March 5: Dorothea Szabo was last seen driving out the mill\'s east gate.',
    chest: 'March 9: Walter Gerrity left a cedar chest of mill maps.',
    north: 'March 10: the north intake\'s protection zone is closer to the river than the 1988 map shows.',
    kit: 'April 5: Szabo\'s survey instruments were not in her car.',
    outfall: 'April 7: the new outfall pipe would run past the north intake.',
    valve: 'April 9: night-shift workers are sometimes told to open "the bypass valve."',
    survey: 'April 20: the easement follows Szabo\'s 2019 survey, 200 feet closer than the 1988 map.',
    mondays: 'May 5: every dioxane sample was taken on a Monday morning.',
    signed: 'May 10: the 2019 survey files were signed out two days before Szabo vanished.',
    map88: 'May 24: Gerrity\'s 1988 map puts the line 200 feet farther from the intake.',
    sorrel: 'June 1: the paper\'s buyer shares an owner with the mill.',
    szaboline: 'June 3: a 2019 mill memo describes "moving the Szabo line."',
    ely: 'June 11: field notes from Ely, Nev.: "redrawn per C.O. 4/19. Not mine."',
    library: 'June 19: the 1988 map hangs in the library, "not in a drawer."',
    statement: 'June 24: Szabo says she refused to move the line.',
    pipe: 'June 25: the mill offers to move its pipe to the 1988 line.',
    ostler: 'June 26: a planning clerk says he was "asked to pull" the files.'
  };
  S.letters = {
    dry: [
      ['C. Fisk, Adams Street', 'To the Editor: Your front page this morning was accurate in every particular and I could not finish it. Those two facts may be related.'],
      ['Walt Mazur, Elm Street', 'To the Editor: I used to read the front page to my wife at breakfast. This morning she asked me to read the weather instead.'],
      ['Doris Ahn, Lakeside', 'To the Editor: You took out the part with the dog. There is always a part with a dog. It is why some of us subscribe.'],
      ['Gil Abernathy, Front Street Diner', 'To the Editor: My regulars used to argue about your front page. Today they argued about the coffee. Put the color back.'],
      ['Agnes Moy, Oriel Public Library', 'To the Editor: A newspaper should be true first. It should also, if possible, be something a person wants to read on a bus.'],
      ['C. Fisk, Adams Street', 'To the Editor: A list of facts is not a story, any more than a pile of bricks is a house. I have lived in houses.']
    ],
    warm: [
      ['C. Fisk, Adams Street', 'To the Editor: Nothing to correct this morning. I checked twice. I will check again at lunch.'],
      ['Ray Duda, River Road', 'To the Editor: I read the whole front page standing up at the mailbox. That has not happened since the 1980 Olympics.'],
      ['Sister Bernadette, St. Joseph\'s', 'To the Editor: Thank you for this morning\'s paper. It said what happened and what did not, and it was kind to both.'],
      ['Leon Fry, Fry\'s Towing', 'To the Editor: My wife cut out your front page and put it on the refrigerator. Usually only the grandchildren get the refrigerator.'],
      ['Prof. Lena Haskins, Oriel State', 'To the Editor: I am going to show this morning\'s front page to my students as an example of how to be short without being wrong.'],
      ['Gil Abernathy, Front Street Diner', 'To the Editor: Good paper today. I\'d tell you in person but you all work nights. There\'s pie for the copy desk if they want it.']
    ],
    cross: [
      ['C. Fisk, Adams Street', 'To the Editor: Two corrections in one morning. I have started a second shoebox.'],
      ['Teo Brandao, River First', 'To the Editor: When the paper gets the small things wrong, people stop believing it about the big things. The river is a big thing.'],
      ['Margit Szabo, Birch Lane', 'To the Editor: My sister is somewhere reading every word you print. Please get them right. She will notice.'],
      ['Ed Pulaski, American Legion', 'To the Editor: I have read your paper for 52 years and I have never canceled. I looked up how this morning.'],
      ['Rosa Ybarra, Ward 3', 'To the Editor: Your corrections this morning ran longer than some of your stories. Maybe the stories need the room.'],
      ['Dr. Nadia Petrosyan, Oriel State', 'To the Editor: In science, a result without its conditions is not a shorter result. It is a different one.']
    ]
  };
  S.endings = {
    front: { title: 'Above the Fold', head: 'State Reopens the River Line', deck: 'Attorney general cites the Ledger-Dispatch archive; Szabo returns to work; corrections stay on page 2', pic: 'river',
      text: ['The state attorney general opened a criminal investigation Monday into the altering of the 2019 county survey, citing "a public record kept, night by night, by the Oriel Ledger-Dispatch."',
        'Investigators asked for the paper\'s spring archive. Every thread they needed was in it: the gate, the Mondays, the valve, the map in the cedar chest.',
        'Dorothea Szabo went back to work Aug. 1, carrying the Duchess up the county building stairs herself. She said she had come home "because the paper kept its word, including the small ones."',
        'The new publisher, Glen Farrow, kept the night copy desk. Lew Pardo still runs it. The corrections column is on page 2.'],
      lines: [['Lew', 'Farrow came down to the desk tonight. Asked what the slot does. I said the slot decides what we can live without.'], ['Lew', 'He said, "And what can\'t we?" I said, "Ask the slot." Good night, Slot. Same time tomorrow.']] },
    tribune: { title: 'Scooped', head: 'Szabo Tells Her Story to the Tribune', deck: 'The Carver Falls paper prints the surveyor\'s account; the Ledger-Dispatch had the pieces first', pic: 'press',
      text: ['Dorothea Szabo gave her first interview Sunday, to the Carver Falls Tribune, 40 miles downriver.',
        'Asked why not the Ledger-Dispatch, which had printed nearly every part of the story first, she said: "They had it. I wasn\'t sure they\'d have it right."',
        'The Tribune\'s account ran two full pages. It quoted the Ledger-Dispatch eleven times, and its corrections column twice.',
        'Riverbend Media merged the two papers\' copy desks in September. The desk is in Carver Falls now.'],
      lines: [['June', 'We had every piece, Slot. Every one. She just didn\'t believe we\'d put them together without bending one.'], ['Lew', 'Trust takes all season to build. It took us a season to spend.']] },
    record: { title: 'The Paper of Record', head: 'Survey Inquiry Ends Without Charges', deck: 'Attorney general cites "too little in the public record"; Szabo returns; the Ledger keeps its readers', pic: 'records',
      text: ['The state attorney general closed its inquiry into the 2019 county survey Monday without bringing charges, saying there was "too little in the public record to show who redrew the line, or when."',
        'Much of that record would have been in the Ledger-Dispatch. Some of it was. The rest had been cut, on deadline, one honest line at a time.',
        'Dorothea Szabo returned to work Aug. 1. The county adopted the 1988 line. Kettle Valley Fiber built its pipe along it.',
        'Readers stayed with the paper. Circulation rose for the first time in nine years. They trusted it, they said. It never told them anything that wasn\'t so.'],
      lines: [['Lew', 'Clean season, Slot. Hardly a correction. Readers like us. And the one story that mattered, we printed in pieces too small to add up.'], ['Lew', 'Nobody ever got corrected for what they left out. That\'s the trouble with it.']] },
    newsprint: { title: 'Wrapping Paper', head: 'Ledger-Dispatch to Print Weekly', deck: 'Riverbend cites falling readership; the daily ends after 138 years', pic: 'mill',
      text: ['Riverbend Media said Monday that the Ledger-Dispatch would print once a week beginning in October, citing "a steady loss of readers and of their confidence."',
        'The state\'s survey inquiry ended without charges. The 2019 line stayed on the books for another year.',
        'The weekly will be printed in Columbus. The press on Water Street will be sold for parts. Ray Moncada asked to keep the bell.',
        'Kettle Valley Fiber, which makes newsprint, said it would continue to supply the paper.'],
      lines: [['Ray', 'Last run tonight. I rang the bell myself. Nobody heard it but me and the rollers.'], ['Lew', 'We weren\'t wrong all the time, Slot. Just often enough, and about too little.']] }
  };
  // ======================================================================
  // Part One · March · Overset
  // ======================================================================
  const P1 = [
    { id: 'm01', part: 1, date: '2027-03-02', over: 4, by: 'Gus Ferrante', slugline: 'the article about the Elm Street fire', pic: 'fire', caption: 'Firefighters on the roof of 214 Elm Street on Monday morning.',
      pre: [['Lew', 'Evening, Slot. Gus filed long on the Elm Street fire. Four lines too long, and the page closes at midnight. Strike what we can live without.'], ['Lew', 'Strike what we can live without. Not what keeps it true.']],
      text: `A fire gutted a vacant three-story building on Elm Street early Monday{c1|, sending a column of black smoke over the river that could be seen from the Route 9 bridge}.
No one was hurt. {s1|Two firefighters were taken to Kettle Valley Hospital{q1| as a precaution and released within the hour}.}
Fire Chief Ann Mulvey said the fire {q2|appeared to have started~started} in a basement storage room{c2| that once held shoe leather}. {f1|The cause is under investigation.}
Firefighters from three companies fought the blaze for two hours{c3|, working from ladder trucks on Elm and from the roof of the laundromat next door}. Elm Street was closed between Fourth and Sixth streets until noon.
{c4|Neighbors in coats over their pajamas watched from the steps of St. Casimir's Church. "It went up like a matchbook," said Irene Wojcik, 79, who has lived across the street since 1971.}
{f2|The building's owner, Brandt Holdings of Mercer, bought it at a county tax auction in January.} {c5|A company spokeswoman said it was "assessing the situation."}
{c6|For 61 years the ground floor was Palumbo's Shoe Repair, which closed in 2019.} {c7|Sal Palumbo, reached by telephone in Sarasota, Fla., said: "I left the radio on in there in 1961 and never turned it off. Maybe that was it."{q5| He was joking, he said. The building has had no electricity since 2020.}}`,
      p: 'c1 c2, s1 f2, q1 q, q2 q, c2 c1, f1 f1, c3 c1, c4 c2, f2 f1, c5 c1, c6 c1, c7 c2, q5 q',
      r: [['q1', 's1', 'An article Tuesday about the Elm Street fire said two firefighters were taken to the hospital. They went as a precaution and were released within the hour.', 'Capt. Joe Kuzma, Engine 2|Tell your readers I am fine. My mother has called four times.'],
        ['q2', '', 'An article Tuesday said the Elm Street fire started in a basement storage room. Fire Chief Ann Mulvey said it appeared to have started there; the cause has not been determined.'],
        ['q5', 'c7', 'An article Tuesday quoted Sal Palumbo as suggesting that a radio he left on in 1961 caused the Elm Street fire. Mr. Palumbo was joking. The building has had no electricity since 2020.', 'Sal Palumbo, Sarasota, Fla.|My radio is a Zenith and it is innocent.'],
        ['c6', 'c7', 'An article Tuesday quoted Sal Palumbo about the Elm Street building without saying who he is. Mr. Palumbo ran a shoe repair shop there for 61 years.'],
        ['', 'h.1', 'A headline Tuesday said a radio was blamed for the Elm Street fire. No one has blamed the radio. The cause is under investigation.']],
      h: ['Fire Guts Vacant Building on Elm Street', 'Old Radio Blamed in Elm Street Blaze', 'Three-Alarm Blaze Destroys Long-Vacant Elm Street Landmark'],
      brief: [['Rotary pancakes.', 'The Oriel Rotary Club served 1,900 pancakes Saturday, a record, and ran out of syrup at 10:40 a.m.'], ['Mill shift change.', 'Kettle Valley Fiber will move its night shift start to 10 p.m. from 11, the company said.']],
      post: [['Lew', 'Clean or not, you put a paper to bed. Gus says the shoe repair man called the newsroom to say hello to everyone.']] },

    { id: 'm02', part: 1, date: '2027-03-03', over: 5, by: 'June Tamaki', slugline: 'the article about water rates', pic: 'council', caption: 'The Oriel City Council at its meeting Tuesday night.',
      pre: [['June', 'Hi! June Tamaki, city hall. The water rate story. I know it is long. Council meetings are long. I tried to make it feel like you were there, which, sorry.'], ['Lew', 'Pick a headline too, Slot. It has to fit in two lines and tell the truth in both of them.']],
      text: `The Oriel City Council voted 5-2 on Tuesday to raise water rates by 4 percent{q1| for households that use more than 6,000 gallons a month}{f1|, the first increase since 2021}.
{f2|Most households will see no change{c5|, according to the city's estimate}.} About one in five homes uses more than 6,000 gallons{c2|, mostly those with lawns, pools or teenagers}.
{f3|The money will pay for a new filter at the north intake, which Water Superintendent Hollis Grant called "overdue, not urgent."}
{s1|Council members Arno Pike and Rosa Ybarra voted no{c6|, for opposite reasons}.} {s2|Mr. Pike said the city should "trim the payroll before it trims the public's wallet."} {s3|Ms. Ybarra said 4 percent was too little to fix "pipes older than my grandmother."}
{c3|The meeting ran three hours and 40 minutes. For the last hour the council debated whether the new rate schedule should be printed on blue paper or white. It will be white.}
The new rates take effect July 1.{c4| Residents can see their monthly use on the back of their bills, in a box most people have never noticed.}
{f4|Mayor Bev Tolliver, who votes only to break ties, said she supported the increase.}`,
      p: 'q1 q, f1 f1, f2 f2, c5 c1, c2 c1, f3 f2, s1 f2, c6 c1, s2 f1, s3 f1, c3 c2, c4 c1, f4 f1',
      r: [['q1', '', 'An article Wednesday said the City Council raised water rates by 4 percent. The increase applies only to households that use more than 6,000 gallons a month, about one in five.', 'Hollis Grant, Water Department|Eleven people have called to ask why their bill will go up. It won\'t. Please fix this before I unplug the phone.'],
        ['s3', 's2', 'An article Wednesday implied that Council member Rosa Ybarra voted against the water rate increase because it was too costly. She voted against it because it was too small.', 'Rosa Ybarra, Ward 3|I voted no because 4 percent buys about nine feet of pipe. Please say so.'],
        ['', 'h.1', 'A headline Wednesday said water bills would rise 4 percent for everyone. Only households that use more than 6,000 gallons a month will pay more.']],
      h: ['Council Raises Water Rates for Heavy Users', 'Water Bills to Rise 4% for Everyone', 'Split Council Approves Overdue but Not Urgent Filter for North Intake'],
      brief: [['Surveyor on leave.', 'Kettle County Surveyor Dorothea Szabo has not been at work since Feb. 26. Her office said she was "on leave."'], ['Bridge inspection.', 'The Route 9 bridge will close one lane Thursday for its yearly inspection.']] },

    { id: 'm03', part: 1, date: '2027-03-04', over: 5, by: 'Gus Ferrante', slugline: 'the article about the pharmacy burglary', pic: 'court', caption: 'The Kettle County Courthouse, where Dwayne Lusk was arraigned Wednesday.',
      pre: [['Gus', 'Burglary. Kept it tight. The lawyer gets the last word, where lawyers belong.'], ['Lew', 'Gus puts the denial at the bottom. The press cuts from the bottom when we run long. Think about that before you print over.']],
      text: `Oriel police arrested a 34-year-old man Wednesday and charged him with the Feb. 21 burglary of Kessler's Pharmacy on Grand Avenue.
{f1|Dwayne Lusk, of Spruce Street, {q1|is accused of prying~pried} open a back door and {q6|taking~took} $640 in cash{c1| and, for reasons police could not explain, a display rack of reading glasses}.} {q2|He has pleaded not guilty.}
{f2|Police Chief Ron Vasko said a neighbor's security camera recorded a man {q3|who appeared to be~} carrying a rack down the alley at 3:10 a.m.}
{c2|The pharmacy's owner, Ruth Kessler, said the burglar ignored a locked case of prescription drugs. "He went for the cough syrup and the readers," she said. "I've been in business 31 years and I still don't understand people."}
{f3|Mr. Lusk was released on $5,000 bond.} {f4|He is due back in court March 18.}
{q4|His attorney, Carla Mendes, said Mr. Lusk was working the night shift at the Kettle Valley Fiber mill at the time of the burglary{c3|, and that the mill's time cards would show it}.}`,
      p: 'f1 f3, q1 q, q6 q, c1 c1, q2 q, f2 f2, q3 q, c2 c2, f3 f1, f4 f1, q4 q, c3 c1',
      r: [['q1', 'f1', 'An article Thursday stated that Dwayne Lusk pried open a door at Kessler\'s Pharmacy. Mr. Lusk is accused of doing so; he has not been convicted.', 'Carla Mendes, attorney|"Pried." Not "is accused of prying." My client has a mother and she reads your paper.'],
        ['q6', 'f1', 'An article Thursday stated that Dwayne Lusk took cash from Kessler\'s Pharmacy. He is accused of taking it; he has not been convicted.'],
        ['q2', 'f1', 'An article Thursday about the Kessler\'s Pharmacy burglary omitted that Dwayne Lusk has pleaded not guilty.'],
        ['q3', 'f2', 'An article Thursday said a security camera recorded a man carrying a rack from Kessler\'s Pharmacy. Chief Ron Vasko said the man appeared to be carrying a rack; the video is dark and blurred.'],
        ['q4', 'f1', 'An article Thursday about the Kessler\'s Pharmacy burglary omitted that Dwayne Lusk\'s attorney says he was at work at the Kettle Valley Fiber mill when it happened.', 'Carla Mendes, attorney|My client\'s alibi was the last paragraph of the story. Then it was the paragraph you didn\'t print.'],
        ['', 'h.1', 'A headline Thursday said a camera caught the Kessler\'s Pharmacy burglar. A camera recorded a man who appeared to be carrying a rack; the man charged has pleaded not guilty.']],
      h: ['Man Charged in Pharmacy Burglary', 'Camera Catches Pharmacy Burglar', 'Spruce Street Man Charged in Burglary of Grand Avenue Pharmacy'],
      brief: [['Lost dog found.', 'Biscuit, a beagle missing since Feb. 9, was found Tuesday asleep in a canoe at Pell\'s Landing. He is fine.'], ['Library hours.', 'The Oriel Public Library will open at noon on Mondays starting this month.']] },

    { id: 'm04', part: 1, date: '2027-03-05', over: 5, by: 'June Tamaki', slugline: 'the article about the missing county surveyor', pic: 'portrait', caption: 'Dorothea Szabo, in a 2019 county photograph.',
      pre: [['June', 'Gus is stuck at the courthouse, so this is mine. I have never written a missing-person story. Is it bad that it reads like the first chapter of something?'], ['Lew', 'It is a missing woman, June. Write it like one.']],
      text: `Dorothea Szabo, 54, the Kettle County surveyor, has not been seen since Feb. 26, the Sheriff's Office said Thursday.
{f1|Her sister, Margit Szabo of Duluth, Minn., reported her missing on Monday{c1| after Ms. Szabo missed their Sunday phone call for the first time in 11 years}.}
{f2|Sheriff Del Amundsen said there was "no sign of foul play."} {f3|He said Ms. Szabo had told co-workers in January that she was "thinking about Arizona."}
{g1|She was last seen{c2| by a security guard} at the east gate of the Kettle Valley Fiber mill, where she had been resurveying a strip of riverbank for the county.}
{f4|Her county truck was parked in its usual spot at the county garage on Feb. 27.} {q3|Her own car, a green 2009 Subaru, has not been found.}
{c3|Co-workers describe Ms. Szabo as precise to a fault. "She once made a contractor move a fence four inches," said Deputy Surveyor Ken Ota. "He said nobody would notice. She said, 'The land will.'"}
{f5|Anyone with information is asked to call the Sheriff's Office at 555-0190.}
{c4|Ms. Szabo has been the county surveyor since 2008. She lives alone on Pell Road with a cat, which a neighbor is feeding.}`,
      p: 'f1 f2, c1 c1, f2 q, f3 f1, g1 f1*gate, c2 c1, f4 f1, q3 q, c3 c2, f5 f1, c4 c1',
      r: [['f2', 'g1', 'An article Friday about the disappearance of Kettle County Surveyor Dorothea Szabo omitted that Sheriff Del Amundsen said there was no sign of foul play.', 'Sheriff Del Amundsen|You put her at the mill gate and left out "no sign of foul play." Now I have forty calls about the mill.'],
        ['q3', 'f4', 'An article Friday said Dorothea Szabo\'s county truck was at the county garage but omitted that her own car, a green 2009 Subaru, has not been found.'],
        ['', 'h.1', 'A headline Friday said the county surveyor, Dorothea Szabo, vanished at the Kettle Valley Fiber mill gate. She was last seen there; there is no evidence she disappeared there.']],
      h: ['County Surveyor Missing Since Feb. 26', 'Surveyor Vanishes at Mill Gate', 'Sheriff Seeks Public\'s Help in Search for Missing Kettle County Surveyor'],
      brief: [['Ice out.', 'The ice went out on Lake Tamsin on Wednesday, nine days earlier than last year.'], ['Easement hearing.', 'The county will hold a hearing April 6 on a riverbank easement requested by Kettle Valley Fiber.']],
      post: [['Gus', 'Sheriff thinks she went to Arizona. Sheriff thinks a lot of things before lunch.']] },

    { id: 'm05', part: 1, date: '2027-03-08', over: 5, by: 'Marty Kowal', slugline: 'the article about Oriel FC', pic: 'soccer',
      pre: [['Marty', 'Marty Kowal, sports. I wrote it hot, Slot. I was there. I may have said things to the referee. Those are not in the story. Mostly.'], ['Lew', 'There is a photo tonight. Captions lie easier than headlines. Read them both.']],
      text: `Oriel FC and Lakeport United played to a 1-1 draw Sunday at Riverside Field, but the game will be remembered for the goal that wasn't.
In the 88th minute, Oriel forward Teo Brandao headed a corner kick off the underside of the crossbar. {f1|Referee Paul Dimmick ruled that the ball bounced in front of the line, not behind it, and waved play on.}
{f2|A video taken by a fan in the bleachers {q3|appears to show~shows} the ball landing several inches behind the line.}{c1| It had been viewed 41,000 times by Monday morning, or roughly twice the population of Lakeport.} {q4|The league does not review video, and its commissioner said the result will stand.}
{c2|"I heard it hit the grass behind the line," Brandao said. "Grass behind the line sounds different. Ask anyone."}
{s1|Dimmick, reached at home, said he had a clear view.} {c3|"I was eight yards away," he said. "The fan was 60 yards away and holding a hot dog."}
{f3|Lakeport scored first, on a 30-yard free kick by Owen Rask in the 52nd minute.} {f4|Oriel tied it in the 71st when Luis Ferreira knocked in a rebound.}
{c4|Oriel (3-2-1) plays at Carver Falls on Sunday. The fan who took the video, Danny Pruitt, 16, said he would bring a tripod.}`,
      p: 'f1 f2, f2 f2, q3 q, c1 c1, q4 q, c2 c2, s1 q, c3 c2, f3 f1, f4 f1, c4 c1',
      r: [['q3', 'f2', 'An article Monday said a fan\'s video shows Teo Brandao\'s header landing behind the goal line. The video appears to show that; it was taken from the bleachers and is blurry.'],
        ['q4', 'f2', 'An article Monday about Oriel FC\'s draw with Lakeport omitted that the league does not review video and that the 1-1 result will stand.'],
        ['s1', 'c3', 'An article Monday attributed to Teo Brandao a remark about a fan holding a hot dog. The remark was made by the referee, Paul Dimmick.', 'Teo Brandao, Oriel FC|I never said anything about a hot dog. I respect hot dogs. Please fix.'],
        ['s1 c3', 'f2', 'An article Monday about Oriel FC\'s disputed header omitted that the referee, Paul Dimmick, says he had a clear view of the play.'],
        ['', 'cap.1', 'A caption Monday said Teo Brandao scored the winning goal for Oriel FC. His header was ruled no goal, and the game ended 1-1.'],
        ['', 'h.1', 'A headline Monday said a video proves Oriel FC was robbed. The video appears to show the ball over the line; the league does not review video, and the result stands.']],
      h: ['Oriel Draws as Late Header Is Waved Off', 'Video Proves Oriel FC Was Robbed', 'Disputed 88th-Minute Header Leaves Oriel FC and Lakeport Level'],
      cap: ['Teo Brandao\'s 88th-minute header hits the crossbar Sunday at Riverside Field.', 'Teo Brandao heads in the winning goal for Oriel FC on Sunday.'],
      brief: [['Search for surveyor.', 'Volunteers searched the riverbank below the mill Saturday for Dorothea Szabo. They found a glove that was not hers.'], ['Maple season.', 'Sap is running at Hulme Farm. Tours begin Saturday.']] },

    { id: 'm06', part: 1, date: '2027-03-09', over: 5, by: 'Helen Daugherty', slugline: 'the obituary of Walter J. Gerrity', pic: 'portrait', caption: 'Walter J. Gerrity in 1996, the year he retired.',
      pre: [['Helen', 'Helen Daugherty, obituaries. I have written three thousand of these. Mr. Gerrity\'s widow corrected my spelling of "foreman" on the phone. She was right. Cut gently.']],
      text: `Walter J. Gerrity, who spent 41 years at the Kettle Valley Fiber mill and rose from the woodyard to foreman of the No. 2 paper machine, died Sunday at his home on Ash Street. He was 88.
{f1|His wife, Ilse, said the cause was heart failure.}
{f2|Mr. Gerrity was born in Oriel in 1938 and went to work at the mill at 17{c1|, stacking pulpwood for 85 cents an hour}.} {f3|He retired in 1996.}
{s1|In 1962 he spent two nights in the county jail{q1| after leading a walkout over a crushed hand on the night shift}.} {q2|The charges were dropped, and the mill put guards on the machine that year.}
{c2|Co-workers called him "the Ruler" because he kept a steel one in his shirt pocket and used it on everything, including sandwiches.}
{k1|He kept every map the mill ever drew of its grounds, rolled in a cedar chest in his garage, and could tell you where each pipe ran.}
{f4|Besides his wife of 61 years, he is survived by two daughters, Ann Gerrity Moss and Joan Gerrity; five grandchildren; and a brother, Frank.}
{f5|A funeral Mass will be said at 10 a.m. Friday at St. Casimir's Church.} {c4|The family asks that instead of flowers, people "go fix something that's broken."}`,
      p: 'f1 f1, f2 f2, c1 c1, f3 f1, s1 f1, q1 q, q2 q, c2 c2, k1 c2*chest, f4 f2, f5 f2, c4 c2',
      r: [['q1', 's1', 'An obituary Tuesday of Walter J. Gerrity said he spent two nights in jail in 1962 without saying why. He was arrested for leading a walkout over an injury at the mill; the charges were dropped.', 'Ilse Gerrity, Ash Street|Walt was arrested once, for being right. You made it sound like he robbed a bank.'],
        ['q2', 's1', 'An obituary Tuesday of Walter J. Gerrity omitted that the charges from his 1962 arrest were dropped and that the mill installed guards on the machine that year.'],
        ['', 'h.1', 'A headline Tuesday on the obituary of Walter J. Gerrity referred to his arrest in 1962 without saying that it came during a walkout over an injury and that the charges were dropped.']],
      h: ['Walter Gerrity, Mill Foreman, 88', 'Walter Gerrity, Once Jailed, Dies at 88', 'Walter J. Gerrity, Who Rose From the Woodyard to Foreman of No. 2, Dies'],
      brief: [['Easement map.', 'Kettle Valley Fiber filed a map with the county showing a new pipe route along the riverbank. It is based on a 2019 county survey.'], ['Spring sports.', 'Oriel High baseball opens at home April 3.']] },

    { id: 'm07', part: 1, date: '2027-03-10', over: 6, by: 'June Tamaki', slugline: 'the article about the city water report',
      pre: [['June', 'The water report. It is a press release, honestly. Except one line on page 14, which I put high because I am stubborn.']],
      text: `Oriel's drinking water met every state and federal standard last year, according to the city's annual water quality report, which will be mailed to households this week.
{f1|The report covers 1,140 samples taken from the city's two river intakes and 38 taps around town.}
{n1|One sample, taken Aug. 14 at the north intake{c1|, about a mile downstream of the Kettle Valley Fiber mill's outfall pipe}, showed elevated levels of a solvent called 1,4-dioxane{q1|, though still below the federal health advisory level}.}
{q2|A retest a week later was normal, and the city was not required to notify residents.}
{s1|Water Superintendent Hollis Grant said the city "followed the rules to the letter."} {c2|"Water is the only thing in Oriel that gets tested 1,140 times a year," he said. "I wish we did that with the roads."}
{f2|The report also notes that the city replaced 2.3 miles of lead service lines in 2026{c3|, the most in a single year since the program began in 2017}.}
{c4|Printed copies are available at City Hall and the library. The report is 24 pages long and includes a crossword puzzle, which Mr. Grant said was his idea.}
{f3|The full report is also posted on the city's website.}`,
      p: 'f1 f1, n1 f2, c1 c1*north, q1 q, q2 q, s1 f1, c2 c2, f2 f2, c3 c1, c4 c2, f3 f1',
      r: [['q1', 'n1', 'An article Wednesday about the city\'s water report omitted that the August sample with elevated 1,4-dioxane was still below the federal health advisory level.'],
        ['q2', 'n1', 'An article Wednesday about the city\'s water report omitted that a retest of the north intake a week after the August sample was normal.', 'Hollis Grant, Water Department|A woman on Birch Street is boiling her coffee twice. The retest was normal. It was in the press release.'],
        ['', 'h.1', 'A headline Wednesday said a solvent was found in the city\'s water. One sample of 1,140 showed elevated 1,4-dioxane, below the federal advisory level, and a retest was normal.']],
      h: ['City Water Met All Standards Last Year', 'Solvent Found in City Water', 'Annual Report Finds Oriel Drinking Water Met Every State and Federal Standard'],
      brief: [['Szabo search.', 'The Sheriff\'s Office said it has "no new information" on the county surveyor, missing since Feb. 26.'], ['St. Patrick\'s.', 'The parade steps off at noon Saturday on Grand Avenue. Bagpipes are expected.']] },

    { id: 'm08', part: 1, date: '2027-03-12', over: 6, by: 'June Tamaki', slugline: 'the article about the mill expansion poll',
      pre: [['Lew', 'A poll. Every number in a poll story is holding up another number. Pull one out and see what falls on your foot.']],
      text: `Most Kettle County voters support a proposed expansion of the Kettle Valley Fiber mill{q1|, according to a poll released Thursday by Oriel State College}.
{f1|Of the 412 likely voters surveyed, 54 percent said they favored the expansion and 38 percent opposed it.} {q2|The poll's margin of error is plus or minus 5 percentage points.}
{f2|Support was strongest among men over 50, at 71 percent, and weakest on Oriel's north side, at 39 percent{c1|, where the mill's smell is a regular topic of conversation}.}
{q3|The survey was paid for by the Kettle Valley Business Council, whose members include the mill.}
{c2|The poll was conducted by telephone and online from March 1 to 7.}
{c3|Lena Haskins, the political scientist who directs the poll, called the results "a snapshot, not a prophecy."{c5| She said the same thing in 2024, when the poll missed the mayor's race by nine points.}}
{f3|The City Council is expected to vote on the expansion this spring.} {f4|Arno Pike, the council's most vocal supporter of the project, called the poll "the voice of the people."} {c4|Rosa Ybarra, its most vocal opponent, called it "the voice of 412 people."}`,
      p: 'q1 q, f1 f3, q2 q, f2 f2, c1 c1, q3 q, c2 c1, c3 c1, c5 c1, f3 f1, f4 f1, c4 c2',
      r: [['q1', '', 'An article Friday stated as fact that most Kettle County voters support the mill expansion. That was the finding of a poll by Oriel State College.'],
        ['q2', 'f1', 'An article Friday about a poll on the mill expansion omitted its margin of error, plus or minus 5 percentage points. Support could be as low as 49 percent.'],
        ['q3', '', 'An article Friday about a poll on the mill expansion omitted that the survey was paid for by the Kettle Valley Business Council, whose members include the mill.', 'Prof. Lena Haskins, Oriel State|The Business Council paid for the poll. We say so on page one of the report. You did not.'],
        ['f1', 'c4', 'An article Friday quoted Council member Rosa Ybarra about "412 people" without saying that 412 is the number of voters the poll surveyed.'],
        ['', 'h.1', 'A headline Friday said Kettle County backs the mill expansion. A poll of 412 likely voters found 54 percent support, with a margin of error of 5 points.']],
      h: ['Poll Finds Support for Mill Expansion', 'County Backs Mill Expansion', 'Oriel State Poll Finds a Majority of Likely Voters Favor Kettle Valley Fiber Expansion'],
      brief: [['Lost and found.', 'A county surveyor\'s tripod was turned in at the Pell Road gas station. The county says it is not Ms. Szabo\'s.'], ['Smelt run.', 'No smelt yet at the river mouth, anglers report.']] },

    { id: 'm09', part: 1, date: '2027-03-15', over: 6, by: 'June Tamaki', slugline: 'the article about the mussel study', pic: 'lab', caption: 'Mussels in tanks at the Oriel State College biology laboratory.',
      pre: [['June', 'Science! A biologist at the college grew mussels in river water. I love her. She talks in footnotes. I put all the footnotes in.']],
      text: `Freshwater mussels grew 30 percent more slowly {q1|in laboratory tanks filled with~in} water taken from the Kettle River below the Kettle Valley Fiber mill, an Oriel State College biologist reported Friday.
{f1|The biologist, Dr. Nadia Petrosyan, raised two groups of 40 mussels for 10 weeks, one in water from above the mill and one in water from below it.}
{s1|"It is one study, in tanks, with one species," Dr. Petrosyan said. "It tells us where to look, not what we'll find."}
{f2|She has not identified what in the water might slow their growth{q4|, and said it could be something natural, such as silt from spring runoff}.}
{s2|Dale Wingo, a spokesman for the mill, said its discharge "meets every permit limit, every day."} {c2|"Mussels are wonderful," he added. "We have nothing against mussels."}
{c3|A single mussel filters about 10 gallons of water a day. The Kettle once held 23 species{c4|; Dr. Petrosyan has found 11}.}
{f3|The study will be published this summer in the journal Freshwater Biology.}
{f4|Dr. Petrosyan said she plans to repeat the experiment this summer in the river itself, in cages anchored below the outfall.}`,
      p: 'q1 q, f1 f2, s1 q, f2 f2, q4 q, s2 q, c2 c2, c3 c1, c4 c1, f3 f1, f4 f2',
      r: [['q1', '', 'An article Monday about a study of Kettle River mussels did not make clear that the mussels were raised in laboratory tanks, not in the river.'],
        ['s1', '', 'An article Monday about a study of Kettle River mussels omitted the caution of the researcher, Dr. Nadia Petrosyan, that it was "one study, in tanks, with one species."'],
        ['q4', 'f2', 'An article Monday about a study of Kettle River mussels omitted that Dr. Nadia Petrosyan said the cause of the slower growth could be natural, such as silt from spring runoff.'],
        ['s2', '', 'An article Monday about a study of Kettle River mussels omitted the response of the Kettle Valley Fiber mill, whose spokesman said its discharge meets every permit limit.'],
        ['s2', 'c2', 'An article Monday attributed to Dr. Nadia Petrosyan the remark "We have nothing against mussels." It was made by Dale Wingo, a spokesman for the Kettle Valley Fiber mill.', 'Dr. Nadia Petrosyan, Oriel State|I have several things against mussels, all of them scientific. I did not say that.'],
        ['', 'h.1', 'A headline Monday said the mill\'s discharge stunts mussels. A laboratory study found mussels grew more slowly in water from below the mill; the cause has not been identified.']],
      h: ['Mussels Grew Slower in Water From Below Mill', 'Mill Discharge Stunts Mussels', 'Oriel State Biologist Finds Mussels Grew 30 Percent More Slowly in Water From Below Mill'],
      brief: [['Council agenda.', 'The City Council will take up the mill\'s easement request April 13.'], ['Szabo\'s cat.', 'A neighbor reports that Dorothea Szabo\'s cat, Theodolite, is eating well.']],
      post: [['Harriet', 'Harriet Lind, publisher. I came down because I can\'t sleep. The mill buys a page a week. They also sell us the paper we print on. I\'m not telling you anything. I\'m only telling you.'], ['Lew', 'She wasn\'t telling you anything, Slot. Write that down.']] }
  ];
  // ======================================================================
  // Part Two · April · High Water
  // ======================================================================
  const P2 = [
    { id: 'a01', part: 2, date: '2027-04-01', over: 6, by: 'Gus Ferrante', slugline: 'the article about the flood', pic: 'flood',
      pre: [['Ray', 'Ray Moncada, pressroom. River is up, and so is the water in my basement. We print tonight if I have to stand in it. Midnight, Slot. Not a minute after.']],
      text: `The Kettle River is expected to crest at 19.5 feet Friday morning{q1|, if the rain stops tonight as forecast}, more than four feet above flood stage{c1| and the highest since the spring of 2011}.
{f1|Front Street was closed from the Route 9 bridge to Pell's Landing on Wednesday afternoon{c2|, and the city stacked sandbags around the pumping station at the north intake}.}
{f2|Officials asked residents of 40 homes in the Lowlands to leave{c3|; by evening most had, some with their dogs, one with a rowboat tied to the roof of his car}.}
{s1|Mayor Bev Tolliver declared a local emergency, which allows the city to ask for state help.} {c5|She called the declaration "paperwork, not panic."}
{f3|The Kettle Valley Fiber mill said it had shut down its wastewater treatment line as a precaution{q4| and would hold its discharge in storage ponds until the water drops}.}
{f4|The river rose three feet in 24 hours after 2.8 inches of rain fell on melting snow in the hills north of the city.}
{c4|At the Front Street Diner, which has flooded four times since 1972, owner Gil Abernathy moved the pie case to the second floor. "The pie goes up first," he said. "Then the register. Then me."}
{f5|The Red Cross opened a shelter at Oriel High School.}{c6| Eleven people and one parrot stayed there Wednesday night.}`,
      p: 'q1 q, c1 c1, f1 f2, c2 c1, f2 f2, c3 c1, s1 f1, c5 c1, f3 f2, q4 q, f4 f1, c4 c2, f5 f1, c6 c1',
      r: [['q1', '', 'An article Thursday said the Kettle River was expected to crest at 19.5 feet. The forecast assumed the rain would stop Thursday night, which it did not.'],
        ['q4', 'f3', 'An article Thursday said Kettle Valley Fiber shut down its wastewater treatment line during the flood but omitted that the mill said it would hold its discharge in storage ponds until the river drops.', 'Dale Wingo, Kettle Valley Fiber|Friend, three TV stations want to know if we are dumping into the flood. We are not. It was the second half of the sentence.'],
        ['', 'cap.1', 'A caption Thursday said floodwater was pouring from the Kettle Valley Fiber mill. The photograph shows Front Street near the Route 9 bridge.'],
        ['', 'h.1', 'A headline Thursday said Kettle Valley Fiber shut its treatment line as the river rose without saying that the mill is holding its discharge in storage ponds.']],
      h: ['River to Crest 4 Feet Above Flood Stage', 'Mill Shuts Treatment Line as River Rises', 'Kettle River Expected to Crest at 19.5 Feet, Highest Since 2011'],
      cap: ['Floodwater on Front Street near the Route 9 bridge on Wednesday.', 'Floodwater pours from the Kettle Valley Fiber mill on Wednesday.'],
      brief: [['Schools closed.', 'Lowlands Elementary will be closed Thursday and Friday.'], ['Easement hearing moved.', 'The City Council moved its hearing on the mill\'s easement to April 19 because of the flood.']] },

    { id: 'a02', part: 2, date: '2027-04-05', over: 7, by: 'Gus Ferrante', slugline: 'the article about Dorothea Szabo\'s car', pic: 'car', caption: 'A tow truck pulls Dorothea Szabo\'s car from the Kettle River at Pell\'s Landing on Sunday.',
      pre: [['Gus', 'Szabo\'s car is out of the river. I stood on that bank three hours. Trunk was empty. Everybody looked in the trunk. Nobody wrote it down but me.']],
      text: `A car belonging to the missing Kettle County surveyor, Dorothea Szabo, was pulled from the Kettle River on Sunday at Pell's Landing, where the falling floodwater had left its roof showing.
{f1|No one was inside{c3|, and divers searched the river bottom for three hours without finding anything}.}
{f2|Sheriff Del Amundsen said the car, a green 2009 Subaru, {q2|may have entered~entered} the water during the March floods.} {q3|He called that "a guess, not a finding."}
{s1|He said investigators had "not ruled out an accident, or anything else."}
{k1|The trunk was empty. Co-workers said Ms. Szabo kept her surveying instruments there{c1|, a $14,000 set that included a total station she called "the Duchess,"} and they have not been found.}
{f3|The driver's window was down about four inches.} {c2|A tow truck operator, Leon Fry, said the car "looked parked, not driven, into the river{q5|," but added that he was "a tow truck guy, not a detective~}."}
{s2|Ms. Szabo's sister, Margit, said the family was "holding on to the Arizona theory with both hands."}
{f4|The Sheriff's Office asked anyone who was at Pell's Landing between Feb. 26 and March 3 to call 555-0190.}`,
      p: 'f1 f2, c3 c1, f2 f2, q2 q, q3 q, s1 f1, k1 f1*kit, c1 c1, f3 f1, c2 c2, q5 q, s2 c1, f4 f1',
      r: [['q2', 'f2', 'An article Monday said Dorothea Szabo\'s car entered the Kettle River during the March floods. Sheriff Del Amundsen said it may have; he called that a guess.'],
        ['q3', 'f2', 'An article Monday about Dorothea Szabo\'s car omitted that Sheriff Del Amundsen called his account of how it entered the river "a guess, not a finding."'],
        ['q5', 'c2', 'An article Monday quoted a tow truck operator, Leon Fry, as saying Dorothea Szabo\'s car looked parked in the river but omitted that he said he was "a tow truck guy, not a detective."', 'Leon Fry, Fry\'s Towing|I said I\'m not a detective. Now people are asking me who did it.'],
        ['', 'h.1', 'A headline Monday said the sheriff believes Dorothea Szabo drove into the Kettle River. Sheriff Del Amundsen said her car may have entered the river during the flood and called that a guess.']],
      h: ['Missing Surveyor\'s Car Found in River', 'Surveyor Drove Into River, Sheriff Says', 'Divers Search Kettle River After Missing Surveyor\'s Subaru Is Found'],
      brief: [['River falling.', 'The Kettle crested at 20.3 feet Friday night and is falling about a foot a day.'], ['Front Street.', 'The city expects to reopen Front Street by Wednesday.']],
      post: [['June', '"The Duchess." She named her instrument. I would have liked her. I mean, I like her. Present tense.']] },

    { id: 'a03', part: 2, date: '2027-04-07', over: 7, by: 'June Tamaki', slugline: 'the article about the mill expansion', pic: 'mill', caption: 'The Kettle Valley Fiber mill from the Route 9 bridge.',
      pre: [['June', 'The mill expansion. Mr. Wingo called me "friend" four times in eleven minutes. I counted on my fingers under the table.'], ['Harriet', 'Harriet Lind. I read the budget, not the copy. But I read this one. Print what\'s true. Then I\'ll handle the phone.']],
      text: `Kettle Valley Fiber announced plans Tuesday for a $210 million expansion of its Oriel mill that it said would add {q1|up to~} 140 jobs{q2| over five years}.
{f1|The project would add a third paper machine and a new wastewater line, doubling the mill's discharge into the Kettle River{q3|, though the company said the water would be cleaner than what it releases now}.}
{k1|The plan requires the city to grant an easement along 1,900 feet of riverbank for a new outfall pipe{c1|, which would run from the mill's east gate toward the Route 9 bridge, past the city's north intake}.}
{s1|"This is the biggest investment in Oriel since the Second World War," said Dale Wingo, a company spokesman.} {q4|The company has not said how many of the jobs would go to people already on its payroll.}
{f2|The City Council must approve the easement, and the state must approve a new discharge permit.}
{f3|Mayor Bev Tolliver called the plan "a big deal, in every sense."} {f4|Council member Rosa Ybarra said she wanted to see "the water numbers before the job numbers."}
{c3|The mill, founded in 1903 as the Kettle Valley Pulp & Bag Co., employs 610 people.} {q6|It also makes the newsprint on which the Ledger-Dispatch is printed.}
{f5|Public hearings on the easement begin April 19.}`,
      p: 'q1 q, q2 q, f1 f2, q3 q, k1 f2, c1 c2*outfall, s1 f1, q4 q, f2 f2, f3 f1, f4 f1, c3 c1, q6 q, f5 f1',
      r: [['q1', '', 'An article Wednesday said the Kettle Valley Fiber expansion would add 140 jobs. The company said it would add up to 140 jobs.'],
        ['q2', '', 'An article Wednesday about the Kettle Valley Fiber expansion omitted that the company expects to add the jobs over five years.'],
        ['q3', 'f1', 'An article Wednesday said the Kettle Valley Fiber expansion would double the mill\'s discharge but omitted the company\'s statement that the water would be cleaner than its current discharge.'],
        ['q6', '', 'An article Wednesday about the Kettle Valley Fiber expansion omitted that the mill supplies the newsprint on which the Ledger-Dispatch is printed.', 'C. Fisk, Adams Street|You print on the mill\'s paper. You wrote about the mill. You did not mention the paper. I mention it.'],
        ['', 'h.1', 'A headline Wednesday said the Kettle Valley Fiber expansion would bring 140 jobs. The company said it would add up to 140 jobs over five years.']],
      h: ['Mill Plans $210 Million Expansion', 'Mill Expansion to Bring 140 Jobs', 'Kettle Valley Fiber Unveils $210 Million Plan for Third Paper Machine'],
      brief: [['Szabo case.', 'The state crime lab is examining Dorothea Szabo\'s car, the Sheriff\'s Office said.'], ['Bridge reopens.', 'Both lanes of the Route 9 bridge are open again.']] },

    { id: 'a04', part: 2, date: '2027-04-09', over: 7, by: 'June Tamaki', slugline: 'the article about the mill workers\' letter',
      pre: [['June', 'Nineteen men signed it, in Spanish. I translated it and checked it with two of them in the parking lot at 6 a.m. "A veces" means "sometimes." I wrote that in the margin, in red.']],
      text: `Nineteen workers at the Kettle Valley Fiber mill have signed a letter in Spanish to the City Council asking that the mill's expansion include "a real safety committee, not a poster."
{f1|The letter, which the Ledger-Dispatch translated{c1| and checked with two of the signers}, describes 12-hour shifts, a broken eyewash station and "managers who do not learn our names."}
{k1|It says workers on the night shift are {q2|sometimes~} told to open "the bypass valve" on the wastewater line "when the ponds are full."}
{q1|The letter does not say how often that happens or where the bypass leads.}
{s2|Dale Wingo, a mill spokesman, said the company "has never discharged untreated water into the Kettle River, period."} {q3|He did not answer when asked whether the mill has a bypass valve.}
{c2|The letter is written in careful, formal Spanish. It ends: "We like our work. We would like to keep our hands."}
{f2|The signers asked that their names not be published{c3|, saying they feared losing their jobs}.}
{f3|Council member Rosa Ybarra, who received the letter, said she would ask the mill to answer it in writing.}{c4| She said she would ask in Spanish.}`,
      p: 'f1 f2, c1 c1, k1 f2*valve, q2 q, q1 q, s2 q, q3 q, c2 c2, f2 f1, c3 c1, f3 f1, c4 c1',
      r: [['q2', 'k1', 'An article Friday quoted a workers\' letter as saying night-shift workers at Kettle Valley Fiber are told to open a bypass valve. The letter says they are sometimes told to; the Spanish words were "a veces."'],
        ['q1', 'k1', 'An article Friday about a letter from Kettle Valley Fiber workers omitted that the letter does not say how often the bypass valve is opened or where it leads.'],
        ['s2', 'k1', 'An article Friday about a letter from Kettle Valley Fiber workers omitted the company\'s statement that it has never discharged untreated water into the Kettle River.', 'Dale Wingo, Kettle Valley Fiber|Friend. Our denial was a full sentence. It had the word "period" in it.'],
        ['q3', 's2', 'An article Friday quoted a Kettle Valley Fiber spokesman, Dale Wingo, denying that the mill discharges untreated water but omitted that he did not answer when asked whether the mill has a bypass valve.'],
        ['', 'h.1', 'A headline Friday said workers say Kettle Valley Fiber dumps wastewater. Their letter says night-shift workers are sometimes told to open a bypass valve; it does not say where the bypass leads.']],
      h: ['Mill Workers\' Letter Asks for Safety Panel', 'Mill Dumps Wastewater, Workers Say', 'Nineteen Kettle Valley Fiber Workers Ask Council for a Real Safety Committee'],
      brief: [['Sandbags.', 'The city asks residents to return unused sandbags to the public works yard on Mill Road.'], ['Radio.', 'WKTL host Buzz Halloran says he has "big news" about the Szabo case Monday morning.']],
      post: [['Lew', 'Wingo called. Not about the letter. To ask how your weekend was. He doesn\'t know your name, Slot. That\'s how you know it was a nice call.']] },

    { id: 'a05', part: 2, date: '2027-04-12', over: 7, by: 'Gus Ferrante', slugline: 'the article about Commissioner Larry Voss', pic: 'court', caption: 'Larry Voss leaves the Kettle County Courthouse on Friday.',
      pre: [['Gus', 'County commissioner and a snowplow. Write your own joke, Slot. I wrote mine. Lew took it out.']],
      text: `Kettle County Commissioner Larry Voss was sentenced Friday to 30 days in jail{q1|, all of it suspended,} and a year of probation for driving while intoxicated in January.
{f1|Mr. Voss, 61, pleaded guilty to one count of driving while intoxicated.} {f2|Two other charges, reckless driving and leaving the scene, were dismissed under a plea agreement.}
{f3|His car struck a parked city snowplow on Grand Avenue at 1:40 a.m. on Jan. 9.} {f4|No one was hurt.}{c1| The snowplow, according to the city, "is fine and back at work."}
{s1|His blood alcohol level was 0.11 percent{c2|, above the legal limit of 0.08}.}
{c3|In court, Mr. Voss apologized to "the people of Kettle County and the snowplow driver, who was not in the snowplow at the time."}
{f5|He said he would not resign.} {s3|{q4|Two of the~The} other commissioners have called on him to step down.}
{f6|Judge Maureen Tully also ordered him to drive with an ignition lock for a year.}{c4| Mr. Voss said he would be getting rides "from my wife, who has opinions."}
{f7|His term ends in December 2028.}{q5| He has not said whether he will run again.}`,
      p: 'q1 q, f1 f2, f2 f1, f3 f2, f4 f1, c1 c1, s1 f1, c2 c1, c3 c2, f5 f2, s3 f1, q4 q, f6 f1, c4 c2, f7 f1, q5 c1',
      r: [['q1', '', 'An article Monday said Commissioner Larry Voss was sentenced to 30 days in jail. The sentence was suspended; he will not serve time unless he violates his probation.', 'Larry Voss, County Commissioner|My wife read that I am going to jail. I am not going to jail. She has opinions about this too.'],
        ['q4', 's3', 'An article Monday said the other Kettle County commissioners have called on Larry Voss to resign. Two of the other four have; two have not.'],
        ['', 'h.1', 'A headline Monday said Commissioner Larry Voss was sentenced to jail. His 30-day sentence was suspended; he received a year of probation.']],
      h: ['Commissioner Gets Probation in DWI Case', 'Commissioner Voss Sentenced to Jail', 'Kettle County Commissioner Larry Voss Sentenced in Snowplow Crash'],
      brief: [['Flood aid.', 'The state approved $1.2 million in flood aid for Kettle County.'], ['Opening day.', 'The Oriel High baseball opener, rained out twice, is rescheduled for Tuesday.']] },

    { id: 'a06', part: 2, date: '2027-04-13', over: 7, by: 'Gus Ferrante', slugline: 'the article about the letter read on WKTL',
      pre: [['Lew', 'Buzz Halloran read a letter on the radio. Now we have to write about a letter we would never have printed. Every word in it is somebody else\'s. Mind the quote marks.']],
      text: `A letter signed with the name of the missing county surveyor, Dorothea Szabo, and read on the air Monday by WKTL radio host Buzz Halloran {q1|was probably not~was not} written by her, the Sheriff's Office said.
{f1|The letter, postmarked in Tucson, Ariz., said Ms. Szabo was "safe, sunburned and done with Kettle County," and asked people to "stop looking in the river."}
{s1|Mr. Halloran read it twice on his morning show before calling the Sheriff's Office.} {c2|"I'm an entertainer," he said Monday afternoon. "I entertained."}
{f2|Sheriff Del Amundsen said the signature "doesn't look like hers," and that the letter misspelled the name of Ms. Szabo's sister.}
{f3|The Sheriff's Office has sent the letter to the state crime laboratory{c1|, which could take six weeks to report}.}
{s2|Margit Szabo said she heard the broadcast "in a parked car, crying, and then not crying, because Dottie would never say 'sunburned.' She burns. She would say 'burned.'"}
{f4|Anyone who knows who sent the letter is asked to call 555-0190.}
{c3|WKTL, at 1340 AM, has broadcast from a converted grain elevator on River Road since 1951. Mr. Halloran has hosted its morning show since 1994.}`,
      p: 'q1 q, f1 f2, s1 f1, c2 c2, f2 q, f3 f1, c1 c1, s2 c2, f4 f1, c3 c1',
      r: [['q1', '', 'An article Tuesday said a letter read on WKTL was not written by Dorothea Szabo. The Sheriff\'s Office said it was probably not written by her; the crime lab has not finished its analysis.'],
        ['f2', 'f1', 'An article Tuesday printed passages from a letter read on WKTL but omitted Sheriff Del Amundsen\'s reasons for doubting it: the signature, and a misspelling of Ms. Szabo\'s sister\'s name.'],
        ['s1', 'c2', 'An article Tuesday quoted the remark "I\'m an entertainer" without saying who made it. It was WKTL host Buzz Halloran.'],
        ['', 'h.1', 'A headline Tuesday described the letter read on WKTL as a letter from the missing surveyor, Dorothea Szabo. The Sheriff\'s Office said it was probably not written by her.']],
      h: ['Szabo Letter Read on Radio Is Likely Fake', 'Letter From Missing Surveyor Read on Air', 'Sheriff Doubts Tucson Letter Read by WKTL Host Is From Dorothea Szabo'],
      brief: [['Sandbag record.', 'Volunteers filled 41,000 sandbags during the flood, the city said.'], ['Easement.', 'The council hearing on the mill easement is Monday at 7 p.m.']],
      post: [['Gus', 'Halloran wants to come on the desk tomorrow and "explain himself." I told him we have a letters page. He said he doesn\'t write. I said I know.']] },

    { id: 'a07', part: 2, date: '2027-04-14', over: 7, by: 'Marty Kowal', slugline: 'the article about the Oriel High baseball opener',
      pre: [['Marty', 'Baseball is back. Rain delay, dodgeball, a home run into the principal\'s truck. Slot, this is the best story in the paper and it\'s on the front because the river ran out of news.']],
      text: `Oriel High lost its home opener to Carver Falls 7-6 in eight innings Tuesday, after a rain delay of an hour and 50 minutes and what coach Rich Dombrowski called "the longest afternoon of my adult life."
{f1|Carver Falls scored the winning run in the eighth on a two-out single by Jake Tilley{c1|, a sophomore who said afterward that he had "closed my eyes, honestly"}.}
{f2|Oriel had tied it 6-6 in the seventh on a home run by Maria Okonkwo{c2|, her first, which cleared the left-field fence and landed in the bed of a pickup belonging to the principal}.}
{f3|Oriel pitcher Sam Lutz allowed seven runs{q7|, only two of them earned,} in seven innings.}
{f4|Coach Dombrowski was ejected in the sixth{q8| for arguing a call at the plate}.} {c3|He watched the rest of the game from the parking lot, standing on the bumper of his car.}
{c4|The two teams spent the rain delay in the gym, where they played dodgeball. Carver Falls won that, too.}
{f5|Oriel (0-1) plays at Lakeport on Thursday.}`,
      p: 'f1 f2, c1 c1, f2 f2, c2 c2, f3 f1, q7 q, f4 f1, q8 q, c3 c1, c4 c2, f5 f1',
      r: [['q7', 'f3', 'An article Wednesday said Oriel pitcher Sam Lutz allowed seven runs against Carver Falls. Five of the runs were unearned, the result of errors.', 'Gary Lutz, Elm Street|Sam gave up two earned runs. Two. The other five were on the shortstop, who is my nephew, and now we are not speaking.'],
        ['q8', 'f4', 'An article Wednesday said Oriel coach Rich Dombrowski was ejected from the game against Carver Falls without saying why. He was ejected for arguing a call at the plate.'],
        ['', 'h.1', 'A headline Wednesday said Oriel pitcher Sam Lutz was shelled against Carver Falls. He allowed seven runs, five of them unearned.']],
      h: ['Millers Fall to Carver Falls in Eighth', 'Lutz Shelled as Millers Lose Opener', 'Okonkwo Homer Not Enough as Millers Drop Rain-Delayed Opener to Carver Falls'],
      mail: [['C. Fisk, Adams Street', 'To the Editor: Your account of the Millers\' opener spelled "dodgeball" as one word. Webster\'s agrees with you. I do not, but I am outnumbered, which is how I prefer to lose.']],
      brief: [['Lab results.', 'The state crime lab has received the WKTL letter, the Sheriff\'s Office said.'], ['Trout.', 'The Kettle River trout season opens Saturday below the Route 9 bridge.']] },

    { id: 'a08', part: 2, date: '2027-04-20', over: 8, by: 'June Tamaki', slugline: 'the article about the easement vote', pic: 'council', caption: 'Council member Arno Pike, center, during Monday\'s vote.',
      pre: [['June', 'Four to three. Mr. Pike voted yes. Mr. Pike also works for the mill. I put that in the second paragraph. I want it noted that it is in the second paragraph.']],
      text: `The Oriel City Council voted 4-3 on Monday to grant Kettle Valley Fiber an easement along the Kettle River for a new outfall pipe, clearing the first hurdle for the mill's $210 million expansion.
{s1|Council member Arno Pike cast the deciding vote.} {q1|Mr. Pike has worked part-time as a paid consultant for the mill since 2022{c1|, and said he saw no conflict because "I consult on trucks, not pipes"}.}
{k1|The easement follows a line drawn in a 2019 county survey{c2|, signed by the county surveyor, Dorothea Szabo, who has been missing since February}.}
{f1|The pipe would carry treated wastewater to a point 1,900 feet downstream of the mill{c4|, which the company says will dilute its discharge more quickly}.}
{s2|Council member Rosa Ybarra, who voted no, asked why the 2019 line runs 200 feet closer to the north intake than the line on the county's 1988 map.} {q2|City Attorney Neil Barra said the newer survey "supersedes the older one, as newer surveys do."}
{f3|The mill still needs a discharge permit from the state Department of Environmental Quality{c5|, which will hold its own hearing}.}
{c3|About 140 people attended the meeting, which ended at 11:52 p.m. A man in a fishing vest held a sign that said "PIPE DOWN" for three hours and 20 minutes without lowering it.}
{f4|Mayor Bev Tolliver did not vote.} {q4|The mayor votes only to break a tie.}`,
      p: 's1 f2, q1 q, c1 c1, k1 f1, c2 c1*survey, f1 f1, c4 c1, s2 f2, q2 q, f3 f2, c5 c1, c3 c2, f4 f1, q4 q',
      r: [['q1', 's1', 'An article Tuesday about the easement vote omitted that Council member Arno Pike, who cast the deciding vote, has worked as a paid consultant for Kettle Valley Fiber since 2022.', 'Rosa Ybarra, Ward 3|Mr. Pike\'s paycheck from the mill was in your reporter\'s notes. I watched her write it down.'],
        ['q2', 's2', 'An article Tuesday reported Council member Rosa Ybarra\'s question about the 2019 survey line but omitted the answer of City Attorney Neil Barra, who said the newer survey supersedes the older map.'],
        ['q4', 'f4', 'An article Tuesday said Mayor Bev Tolliver did not vote on the easement without explaining that the mayor votes only to break a tie.', 'Mayor Bev Tolliver|I did not "not vote." I am not allowed to vote. There is a difference and my mother would like it printed.'],
        ['', 'h.1', 'A headline Tuesday said the City Council cleared the Kettle Valley Fiber expansion. The council approved an easement; the mill still needs a state discharge permit.']],
      h: ['Council Grants Mill Its Riverbank Easement', 'Council Clears Mill Expansion', 'Pike Casts Deciding Vote as Council Grants Kettle Valley Fiber Its Easement'],
      brief: [['Crime lab.', 'The state crime lab has not finished examining the WKTL letter.'], ['Pothole season.', 'The city filled 812 potholes last week.']] },

    { id: 'a09', part: 2, date: '2027-04-23', over: 8, by: 'Helen Daugherty', slugline: 'the obituary of Pearl Ostrowski', pic: 'portrait', caption: 'Pearl Ostrowski at the Linotype in 1971.',
      pre: [['Lew', 'Pearl Ostrowski died. She set type here when type was metal. She\'d want this cut clean. She\'d want it cut by hand, but we work with what we have.']],
      text: `Pearl Ostrowski, who set type for the Ledger-Dispatch on a Linotype machine for 31 years, died Wednesday at Riverview Manor. She was 97.
{f1|Mrs. Ostrowski was often described as the first woman to work in the paper's composing room}{q2|, a title she corrected for 70 years: her mother, Agnes Kaminski, had run it for 11 months during World War II}.
{f2|She could set six lines of type a minute and read it upside down and backward{c1|, which she said ruined her for ordinary reading; she read the Sunday comics in a mirror}.}
{s1|In 1974 she was fired{q3| for refusing to set an advertisement she believed was a swindle}.} {q4|She was rehired two weeks later, after the advertiser was indicted.}
{c2|She kept a slug of type from the night of the 1969 moon landing, reading MAN WALKS ON MOON, on her kitchen windowsill.}
{f3|Her husband, Stanley, a pressman at the paper, died in 1999.} {f4|She is survived by a son, Paul, of Oriel; three grandchildren; and four great-grandchildren.}
{c3|"She proofread my wedding invitation and found two errors," said Lew Pardo, the paper's chief copy editor. "One of them was the date."}
{f5|Visiting hours are Sunday from 2 to 5 p.m. at Kowalski Funeral Home.}{c4| The family suggests gifts to the Oriel Public Library, "for the reading."}`,
      p: 'f1 f1, q2 q, f2 f1, c1 c2, s1 f1, q3 q, q4 q, c2 c2, f3 f1, f4 f2, c3 c2, f5 f2, c4 c1',
      r: [['q2', 'f1', 'An obituary Friday of Pearl Ostrowski described her as the first woman to work in the Ledger-Dispatch composing room. Her mother, Agnes Kaminski, ran it during World War II. Mrs. Ostrowski corrected this for 70 years.', 'Paul Ostrowski, son|Mother corrected that one for seventy years. I suppose it\'s my turn now.'],
        ['q3', 's1', 'An obituary Friday of Pearl Ostrowski said she was fired by the Ledger-Dispatch in 1974 without saying why. She refused to set an advertisement she believed was a swindle.'],
        ['q4', 's1', 'An obituary Friday of Pearl Ostrowski omitted that she was rehired two weeks after she was fired in 1974, once the advertiser she had refused to serve was indicted.'],
        ['', 'h.1', 'A headline Friday on the obituary of Pearl Ostrowski said she was fired in 1974 without saying she was rehired two weeks later, after the advertiser she refused to serve was indicted.']],
      h: ['Pearl Ostrowski, Ledger Typesetter, 97', 'Pearl Ostrowski, Fired by Ledger in 1974, Dies', 'Pearl Ostrowski, Who Set Type for the Ledger-Dispatch for 31 Years, Dies at 97'],
      brief: [['Chest of maps.', 'Ilse Gerrity, widow of the mill foreman Walter Gerrity, said she would give his maps "to someone who will read them."'], ['Mill permit.', 'The state will hold a hearing on the mill\'s discharge permit in June.']],
      post: [['Lew', 'Ilse Gerrity called. Walt\'s widow. She asked if anyone here wanted a cedar chest full of mill maps. I said yes before she finished the sentence.'], ['June', 'I\'m going Saturday. I\'m bringing a camera and cookies. You don\'t take a dead man\'s maps without cookies.']] }
  ];
  // ======================================================================
  // Part Three · May · Two Stories, One Page
  // ======================================================================
  const P3 = [
    { id: 'y01', part: 3, date: '2027-05-03', over: 8, by: 'Gus Ferrante', slugline: 'the articles about the Route 9 bridge and the St. Casimir\'s bake sale',
      pre: [['Lew', 'New thing tonight. Two stories, one column. They share the room, and each one needs its own headline. Don\'t starve one to feed the other.']],
      text: `The Route 9 bridge will close to all traffic for 11 weeks beginning June 1{q1|, if the state approves the contractor's schedule this week}, the city said Friday.
{f1|Inspectors found cracks in two of the bridge's steel bearings during the April inspection{q2|, which the state rated "serious but not urgent"}.}
{f2|Detours will send traffic over the Mill Road bridge, adding about 12 minutes to a trip downtown{c1| at rush hour}.}
{c2|The bridge opened in 1957. Its ribbon was cut by Gov. Harold Vance with a pair of scissors the city still keeps in a drawer at City Hall.}
##
The St. Casimir's Altar Society sold $9,412 worth of baked goods Saturday to pay for a new church boiler, a record for a bake sale in Kettle County{q3|, according to the society, which keeps the only records~}.
{f3|The top seller was a cherry pie by Agnieszka Wrobel, 91, which went for $210 at auction.}{c3| She said she "would have made two if anyone had told me."}
{c4|The sale opened at 8 a.m. By 9:15 the kolaczki were gone, and by 10 a man was offering $20 for the last loaf of rye "and I'll take the plate."}
{f4|The boiler will cost $31,000.}{c5| The parish has raised $22,600 so far, most of it in pie.}`,
      p: 'q1 q, f1 f2, q2 q, f2 f2, c1 c1, c2 c2, q3 q, f3 f1, c3 c1, c4 c2, f4 f1, c5 c1',
      r: [['q1', '', 'An article Monday said the Route 9 bridge will close for 11 weeks beginning June 1. The closing depends on the state approving the contractor\'s schedule.'],
        ['q2', 'f1', 'An article Monday about cracks in the Route 9 bridge omitted that the state rated them "serious but not urgent."', 'Ken Ota, County Engineering|Since your story ran, two people have driven forty minutes around my bridge. It is safe. It is closing in June, not falling in May.'],
        ['q3', '', 'An article Monday said the St. Casimir\'s bake sale set a Kettle County record. The record is the Altar Society\'s own; no one else keeps records of bake sales.', 'Sister Bernadette, St. Joseph\'s|St. Joseph\'s raised $9,600 in 2019. We do not keep records either. We keep receipts.'],
        ['', 'h.1', 'A headline Monday said the state called the Route 9 bridge unsafe. The state rated cracks in two bearings "serious but not urgent."'],
        ['', 'b.1', 'A headline Monday said the St. Casimir\'s bake sale set a county record. The record is the Altar Society\'s own claim.']],
      h: ['Route 9 Bridge to Close for 11 Weeks', 'Cracked Bridge Unsafe, State Says', 'Route 9 Bridge Will Close All Summer for Repair of Cracked Steel Bearings'],
      b: ['Pies Raise $9,412 for Boiler', 'Bake Sale Sets County Record', 'St. Casimir\'s Altar Society Raises $9,412 for a New Parish Boiler'],
      brief: [['Harriet Lind.', 'The publisher of the Ledger-Dispatch is meeting with "potential partners," the company said.'], ['North intake.', 'The state took new samples at the north intake last week.']] },

    { id: 'y02', part: 3, date: '2027-05-05', over: 8, by: 'June Tamaki', slugline: 'the article about the state water tests',
      pre: [['June', 'State lab results. The water department gave me the report at 9:40 p.m. I typed so fast I spelled "dioxane" four ways. Lew caught all four.']],
      text: `A state laboratory found the industrial solvent 1,4-dioxane in three of 12 water samples taken in April at Oriel's north intake, the city said Tuesday.
{s1|One of the three was above the state's advisory level{q1| for drinking water over a lifetime}.}
{f1|The city has turned off the north intake and is drawing all of its water from the south intake{c3| as a precaution}.}
{k1|All three samples were taken on Mondays{c1|, between 5 and 7 a.m., the lab's report shows}.}
{s2|Water Superintendent Hollis Grant said tap water "is safe to drink today and was safe to drink in April."} {q4|He said the state would retest next week.}
{s3|The Kettle Valley Fiber mill, about a mile upstream of the intake, said it uses 1,4-dioxane "in small quantities" and that its discharge "meets every limit."}
{c2|1,4-dioxane is used in solvents, paint strippers and some shampoos. The federal government considers it a likely carcinogen{q5| at high doses over many years}.}
{f2|Residents with questions can call the Water Department at 555-0122.}`,
      p: 's1 f2, q1 q, f1 f2, c3 c1, k1 c2*mondays, c1 c1, s2 f1, q4 q, s3 q, c2 c1, q5 q, f2 f1',
      call: { at: 2, who: 'Hollis Grant, Water Department', say: 'June gave me this number. One thing before you print. The retest isn\'t next week. The state did it today. All twelve samples came back clean. Put that in, and take out "next week."', after: 4,
        add: `{n1|A second round of state samples, taken Tuesday, found no 1,4-dioxane, Mr. Grant said late Tuesday night.}`, p: 'n1 f2',
        r: [['n1', '', 'An article Wednesday about 1,4-dioxane at the north intake omitted that a second round of state samples, taken Tuesday, found none.'],
          ['', 'q4', 'An article Wednesday said the state would retest the north intake next week. The retest was done Tuesday; all 12 samples were clean.']] },
      r: [['q1', 's1', 'An article Wednesday said one water sample from the north intake was above the state\'s advisory level for 1,4-dioxane without saying that the level is for a lifetime of drinking the water.'],
        ['s3', '', 'An article Wednesday about 1,4-dioxane at the north intake omitted the response of Kettle Valley Fiber, which said it uses the solvent in small quantities and meets every limit.'],
        ['q5', 'c2', 'An article Wednesday described 1,4-dioxane as a likely carcinogen without saying that the federal finding concerns high doses over many years.'],
        ['', 'h.1', 'A headline Wednesday said a cancer-causing chemical was found in Oriel\'s water. A solvent considered a likely carcinogen at high doses was found in three of 12 samples at one intake, which has been turned off.']],
      h: ['Solvent Found in 3 of 12 Intake Samples', 'Cancer-Causing Chemical Found in City Water', 'State Lab Finds 1,4-Dioxane in Three of 12 Samples From North Intake'],
      brief: [['Boiler fund.', 'St. Casimir\'s says an anonymous donor has covered the rest of its boiler.'], ['Bridge.', 'The state approved the Route 9 bridge schedule.']] },

    { id: 'y03', part: 3, date: '2027-05-07', over: 8, by: 'June Tamaki', slugline: 'the article about the mouse study', pic: 'lab', caption: 'Cages in Dr. Nadia Petrosyan\'s basement laboratory at Oriel State College.',
      pre: [['Lew', 'Mice. Two words in a science story carry all the weight: "in mice." Everyone knows that. Everyone cuts them anyway, at 11:50.']],
      text: `Mice given water laced with 1,4-dioxane developed liver changes in a study published this week by Oriel State College{q1|, but only at doses about 100 times higher than anything found in Oriel's water}.
{f1|Dr. Nadia Petrosyan, who led the study, gave 60 mice water with varying amounts of the solvent for six months.}
{s1|Changes appeared in {q2|four of the 20 mice~the mice} given the highest dose.} {q3|Mice given lower doses showed no changes.}
{s2|"Mice are not people," Dr. Petrosyan said. "But they are not nothing."}
{c1|The mice lived in a basement laboratory she calls "the Ritz," with a radio tuned to WKTL "for company." She said they seemed to prefer the farm report.}
{f2|The study was paid for by a state grant{c3| and reviewed by three outside scientists before publication}.}
{s3|Dale Wingo, the Kettle Valley Fiber spokesman, said the study "has nothing to do with our mill."} {c2|He said he had not read it.}
{f3|Dr. Petrosyan said her next study will use doses closer to what people might actually drink.}`,
      p: 'q1 q, f1 f2, s1 f2, q2 q, q3 q, s2 q, c1 c2, f2 f1, c3 c1, s3 q, c2 c1, f3 f1',
      r: [['q1', '', 'An article Friday about a study of 1,4-dioxane in mice omitted that the liver changes appeared only at doses about 100 times higher than anything found in Oriel\'s water.', 'Dr. Nadia Petrosyan, Oriel State|One hundred times. It was the most important number in the study and it was in the first sentence. Was.'],
        ['q2', 's1', 'An article Friday said liver changes appeared in the mice given the highest dose of 1,4-dioxane. They appeared in four of the 20 mice in that group.'],
        ['q3', 's1', 'An article Friday about a study of 1,4-dioxane in mice omitted that mice given lower doses showed no changes.'],
        ['s2', '', 'An article Friday about a study of 1,4-dioxane in mice omitted the caution of the researcher, Dr. Nadia Petrosyan, that "mice are not people."'],
        ['s3', 'c2', 'An article Friday appeared to say that Dr. Nadia Petrosyan had not read her own study. It was Dale Wingo, a Kettle Valley Fiber spokesman, who said he had not read it.'],
        ['', 'h.1', 'A headline Friday said Oriel water harms livers. A study found liver changes in some mice given doses about 100 times higher than anything found in the city\'s water.']],
      h: ['Solvent Changed Mouse Livers at High Doses', 'Oriel Water Harms Livers, Study Finds', 'Oriel State Study Finds Liver Changes in Mice Given Very High Doses of Dioxane'],
      brief: [['Water.', 'The north intake remains off. The city says the south intake can carry the load "through August."'], ['Lilacs.', 'The lilacs in Riverside Park are a week early.']] },

    { id: 'y04', part: 3, date: '2027-05-10', over: 9, by: 'Gus Ferrante', slugline: 'the article about the records annex fire', pic: 'records', caption: 'Smoke rises from the Kettle County records annex early Sunday.',
      pre: [['Gus', 'County records annex burned. Fire chief gave me a cause at the scene. Space heater. I wrote it down. She sounded sure. I\'m not, now, and I can\'t say why.']],
      text: `Fire damaged the Kettle County records annex on Courthouse Square early Sunday, destroying {q1|about a third of~} the county's land records, county officials said.
{f1|The fire began about 2:30 a.m. in a first-floor storage room{c1| and burned for an hour before a passing police officer saw smoke}.}
{s1|Fire Chief Ann Mulvey said it was caused by an electrical fault in an old space heater.}
{k1|County Clerk Joyce Amari said the surveyor's files for 2015 through 2020 were not in the building. They had been signed out on Feb. 24{c2|, she said, though the sign-out card burned}.}
{f2|Most older records were scanned in 2014 and can be restored{q2|, though Ms. Amari said maps drawn by hand "can be scanned, not replaced"}.}
{c3|Firefighters carried out 40 boxes of deeds in a human chain. Lt. Dana Reyes said she read a 1902 deed while she held it. "Somebody named Ezra sold a pig and two acres," she said. "Mostly the pig."}
{f3|The annex will be closed for at least a month.}{f4| Damage was estimated at $400,000.}`,
      p: 'q1 q, f1 f2, c1 c1, s1 q, k1 f2*signed, c2 c1, f2 f1, q2 c1, c3 c2, f3 f1, f4 f1',
      call: { at: 3, who: 'Chief Ann Mulvey, Fire Department', say: 'Your man has my space heater. Take it out. It was unplugged. We don\'t know what started this, and the state fire marshal is driving down in the morning. I said "heater" too fast. Fix it.', after: 2,
        add: `{n1|Chief Mulvey said late Sunday that the cause was undetermined and that the state fire marshal had been called in.}`, p: 'n1 f2',
        r: [['', 's1', 'An article Monday said the records annex fire was caused by a space heater. The heater was unplugged; the cause is undetermined, and the state fire marshal is investigating.', 'Chief Ann Mulvey|I called your desk at 11:41 about the heater. Somebody wrote it down and somebody else printed it anyway.'],
          ['n1', '', 'An article Monday about the records annex fire omitted that the state fire marshal has been called in to investigate.']] },
      r: [['q1', '', 'An article Monday said the records annex fire destroyed Kettle County\'s land records. It destroyed about a third of them; most can be restored from scans.'],
        ['', 'h.1', 'A headline Monday said a space heater caused the fire at the Kettle County records annex. The cause is undetermined.']],
      h: ['Fire Damages County Records Annex', 'Space Heater Fire Destroys County Records', 'Overnight Fire at Kettle County Records Annex Destroys a Third of Land Records'],
      brief: [['Mother\'s Day.', 'The Front Street Diner served 600 brunches Sunday and will not discuss it.'], ['Szabo case.', 'The Sheriff\'s Office says the Szabo case is "open and active."']] },

    { id: 'y05', part: 3, date: '2027-05-12', over: 7, by: 'June Tamaki', slugline: 'the articles about the mayoral poll and the Memorial Day parade',
      pre: [['Lew', 'Two stories again. A poll, and a parade. The parade is the one people will read. The poll is the one people will quote at you.']],
      text: `Mayor Bev Tolliver {q1|holds a lead within the poll's margin of error over~leads} Council member Arno Pike in the race for mayor, 44 percent to 41 percent{q2|, according to a poll by Oriel State College}.
{f1|The poll surveyed 380 likely voters from May 3 to 9.} {q3|Its margin of error is plus or minus 5 percentage points.}
{f2|Fifteen percent were undecided.}{c1| Lena Haskins, the poll's director, called the race "a coin toss with a coin nobody has flipped yet."}
{f3|The election is June 22.}
##
Oriel's Memorial Day parade will be four blocks long this year{q4|, down from 11, because of construction on Grand Avenue}.
{c2|The Oriel High band, the American Legion, two fire trucks and the 1931 Packard that has led every parade since 1958 will all fit, organizers said. "The Packard has done shorter," said Ed Pulaski, the Legion's commander. "It did 1974 in reverse."}
{f4|The parade steps off at 10 a.m. Monday at Fourth and Grand.}`,
      p: 'q1 q, q2 q, f1 f1, q3 q, f2 f1, c1 c2, f3 f1, q4 q, c2 c3, f4 f2',
      r: [['q1', '', 'An article Wednesday said Mayor Bev Tolliver leads Arno Pike in the race for mayor. Her lead in an Oriel State poll, 44 percent to 41, is within its margin of error.'],
        ['q2', '', 'An article Wednesday stated as fact that Mayor Bev Tolliver has 44 percent support and Arno Pike 41 percent. Those were the findings of a poll by Oriel State College.'],
        ['q3', 'f1', 'An article Wednesday about the mayoral poll omitted its margin of error, plus or minus 5 percentage points.', 'Prof. Lena Haskins, Oriel State|The margin of error is not decoration. It is the poll.'],
        ['q4', '', 'An article Wednesday said the Memorial Day parade would be four blocks long without saying why. It was shortened from 11 blocks because of construction on Grand Avenue.', 'Ed Pulaski, American Legion|People are asking if nobody wants to march. They want to. The street is dug up.'],
        ['', 'h.1', 'A headline Wednesday said Mayor Bev Tolliver leads Arno Pike in a new poll. Her lead is within the poll\'s margin of error.'],
        ['', 'b.1', 'A headline Wednesday said interest in the Memorial Day parade had faded. The parade was shortened because of construction on Grand Avenue.']],
      h: ['Mayor\'s Race Close, Poll Finds', 'Tolliver Leads Pike in New Poll', 'New Oriel State Poll Finds Tolliver and Pike Within Margin of Error'],
      b: ['Parade Shrinks to Four Blocks', 'Shortest Parade Ever as Interest Fades', 'Memorial Day Parade Cut to Four Blocks by Grand Avenue Construction'],
      brief: [['Fire marshal.', 'The state fire marshal is investigating the records annex fire.'], ['Pike signs.', 'Arno Pike has put up 400 lawn signs, his campaign said.']] },

    { id: 'y06', part: 3, date: '2027-05-14', over: 8, by: 'Gus Ferrante', slugline: 'the article about the WKTL letter',
      pre: [['Gus', 'Halloran says his producer wrote the Szabo letter. Producer says Halloran dictated it. Nobody says Szabo wrote it, which is the one thing I\'d like to know.']],
      text: `The letter signed with the name of the missing county surveyor, Dorothea Szabo, and read on WKTL in April was written as a joke by the station's producer{q1|, the station's morning host, Buzz Halloran, said Thursday}.
{s1|Mr. Halloran said the producer, Kyle Brandt, 24, mailed it to a friend in Tucson to be mailed back{c1|, "for the postmark, for realism"}.}
{q2|Mr. Brandt, reached by telephone, denied writing it. "Buzz dictated it," he said. "I typed. I'm a typist."}
{f1|The state crime laboratory confirmed last week that the handwriting was not Ms. Szabo's.}
{s2|Margit Szabo said she was "too tired to be angry and too angry to be tired."}
{f2|WKTL's general manager, Rita Okafor, said both men had been suspended for a week{c2| without pay}.}
{c3|Mr. Halloran said he would apologize on the air Monday. "I'll do the whole hour," he said. "I have a lot to say about myself."}
{f3|Sheriff Del Amundsen said no charges were planned{q4|, because mailing a false letter "is not, on its own, a crime in this state"}.}`,
      p: 'q1 q, s1 f2, c1 c1, q2 q, f1 f2, s2 c2, f2 f1, c2 c1, c3 c2, f3 f1, q4 q',
      r: [['q1', '', 'An article Friday stated as fact that a WKTL producer wrote the letter signed with Dorothea Szabo\'s name. That is the account of the host, Buzz Halloran; the producer denies it.'],
        ['q2', '', 'An article Friday about the WKTL letter omitted that the producer, Kyle Brandt, denies writing it and says Buzz Halloran dictated it.', 'Kyle Brandt, WKTL|I denied it. It was a whole paragraph. I\'m a typist, not a forger.'],
        ['q4', 'f3', 'An article Friday said the sheriff would not bring charges over the WKTL letter without saying why: mailing a false letter is not, on its own, a crime in the state.'],
        ['', 'h.1', 'A headline Friday said a WKTL producer wrote the fake Szabo letter. The host, Buzz Halloran, says so; the producer denies it.']],
      h: ['Radio Host Blames Producer for Letter', 'Producer Wrote Fake Szabo Letter', 'WKTL Host Buzz Halloran Says Producer Wrote the Tucson Letter as a Joke'],
      brief: [['Survey files.', 'The county clerk says she still does not know who signed out the surveyor\'s files in February.'], ['Graduation.', 'Oriel High graduates 214 seniors June 11.']] },

    { id: 'y07', part: 3, date: '2027-05-18', over: 9, by: 'June Tamaki', slugline: 'the article about the ethics complaint against Arno Pike', pic: 'podium', caption: 'Arno Pike speaks on the steps of City Hall on Monday.',
      pre: [['June', 'Pike says he\'s "cleared." The letter from the ethics commission says "no finding on the merits." Those are not the same sentence, Slot. I checked with a dictionary and a lawyer.']],
      text: `The state Ethics Commission has dismissed a complaint against Council member Arno Pike over his paid work for Kettle Valley Fiber{q1|, on procedural grounds and without ruling on whether he had a conflict of interest}.
{f1|The complaint, filed in April by a group called River First, said Mr. Pike should not have voted on the mill's easement while working as a consultant for the company.}
{f2|The commission said the complaint was filed 11 days after its 60-day deadline.}
{s2|"I've been cleared," Mr. Pike said Monday.} {q2|The commission's letter says it "makes no finding" on the merits.}
{f3|River First's founder, Teo Brandao, said the group would refile{c1| "with a calendar this time"}.}
{c2|Mr. Pike, who is running for mayor, spoke on the City Hall steps at noon, in the rain, under an umbrella printed with "PIKE: STRAIGHT TALK." It was inside out by the end.}
{f4|The mayoral election is June 22.}
{f5|Mr. Pike's consulting contract with the mill pays him $2,500 a month{c3|, according to a disclosure form he filed in January}.}`,
      p: 'q1 q, f1 f2, f2 f1, s2 f1, q2 q, f3 f1, c1 c1, c2 c2, f4 f1, f5 f2, c3 c1',
      r: [['q1', '', 'An article Tuesday about the dismissal of an ethics complaint against Arno Pike omitted that the commission dismissed it on procedural grounds and did not rule on whether he had a conflict of interest.'],
        ['q2', 's2', 'An article Tuesday quoted Arno Pike as saying he had been cleared by the state Ethics Commission but omitted that the commission\'s letter says it made no finding on the merits.', 'Rosa Ybarra, Ward 3|"Cleared" was his word. Your paper used to put his words in quote marks and the commission\'s words next to them.'],
        ['', 'h.1', 'A headline Tuesday said the state Ethics Commission cleared Arno Pike. It dismissed a complaint against him because it was filed late, and made no finding on the merits.']],
      h: ['Ethics Complaint Against Pike Dismissed', 'Ethics Panel Clears Pike', 'State Ethics Commission Dismisses Late Complaint Over Pike\'s Work for Mill'],
      brief: [['Maps.', 'Ilse Gerrity has given her husband\'s mill maps to the Ledger-Dispatch to copy before they go to the library.'], ['Petunias.', 'Volunteers planted 3,000 petunias on Grand Avenue, which is still dug up.']] },

    { id: 'y08', part: 3, date: '2027-05-20', over: 9, by: 'Marty Kowal', slugline: 'the article about the league cup final', pic: 'soccer', caption: 'Teo Brandao, center, heads in the winning goal Wednesday at Riverside Field.',
      pre: [['Marty', 'Oriel won the cup! Same referee as March! He wanted something written down and I wrote it down!'], ['Lew', 'You can move paragraphs tonight, Slot. A paragraph moved is a pronoun moved. Watch who "he" is.']],
      text: `Oriel FC won the Kettle Valley League Cup on Wednesday night, beating Lakeport United 2-1 at Riverside Field in front of 1,300 people{q6|, by the club's count}{c1|, the biggest crowd for a league game in Oriel since 1988}.
{f1|Luis Ferreira gave Oriel the lead in the 12th minute{c2| with a shot that went in off the post and, by some accounts, a seagull}.} {f2|Lakeport tied it in the 55th on a penalty.}
{s2|Teo Brandao scored the winner in the 80th minute, heading in a corner kick at the near post{c3|, nearly the same spot as his disallowed goal against Lakeport in March}.}
{s3|Lakeport's Owen Rask was sent off in the 85th minute for a second yellow card.}
{s4|He tore off his shirt and threw it at the referee, then sat on the ball for a full minute before his teammates carried him off.}
{c4|The referee, Paul Dimmick, who waved off Brandao's header in March, said this one was "obviously in." He added: "I want that written down."}
{f3|It is Oriel's first cup since 1996.}{c5| Several players celebrated by jumping into the Kettle River, which is 54 degrees.}`,
      p: 'q6 q, c1 c1, f1 f2, c2 c1, f2 f1, s2 f2, c3 c1, s3 f1, s4 c2, c4 c2, f3 f1, c5 c1',
      o: [['The goal, then the red card', '0123456'], ['The red card, then the goal', '0132456']],
      r: [['', 'o.1', 'Because of an editing error, paragraphs in an article Thursday about the league cup final were transposed, so that it appeared to say that Teo Brandao threw his shirt at the referee and sat on the ball. It was Lakeport\'s Owen Rask, who had been sent off.', 'Teo Brandao, Oriel FC|My mother read that I threw my shirt at a referee. I have never thrown anything at a referee. Not even a look.'],
        ['q6', '', 'An article Thursday gave the crowd at the league cup final as 1,300 people. That was Oriel FC\'s count; the league counted 940.', 'Walt Mazur, league secretary|Nine hundred and forty. I count them at the gate with a clicker. The club counts them with its heart.'],
        ['s3', 's4', 'An article Thursday about the league cup final appeared to say that Teo Brandao threw his shirt at the referee and sat on the ball. It was Lakeport\'s Owen Rask, who had been sent off.'],
        ['', 'h.1', 'A headline Thursday said Teo Brandao was sent off as Oriel FC won the cup. Lakeport\'s Owen Rask was sent off; Brandao scored the winning goal.']],
      h: ['Oriel FC Wins Cup, Beating Lakeport 2-1', 'Brandao Sent Off as Oriel Wins Cup', 'Brandao Header in the 80th Minute Gives Oriel FC Its First Cup Since 1996'],
      brief: [['Ethics.', 'River First refiled its complaint against Arno Pike on Wednesday, nine days early.'], ['Szabo.', 'Margit Szabo will speak at the library Tuesday about her sister.']] },

    { id: 'y09', part: 3, date: '2027-05-24', over: 10, by: 'June Tamaki', slugline: 'the article about Walter Gerrity\'s maps', pic: 'map', caption: 'Detail of a 1988 county map from Walter Gerrity\'s collection.',
      pre: [['June', 'Sixty-three maps. I laid them out on the newsroom floor and Lew made me take my shoes off. One of them is from 1988 and I can\'t stop looking at it.']],
      vary: { chest: ['{v1|As the Ledger-Dispatch reported in his obituary in March, Mr. Gerrity "could tell you where each pipe ran."}', '{v1|Mr. Gerrity, who died in March, "could tell you where each pipe ran," his widow said.}'] },
      text: `In a cedar chest in a garage on Ash Street, the late mill foreman Walter Gerrity kept 63 maps of the Kettle Valley Fiber mill and its riverbank, some older than the mill's current owners.
@chest@
{f1|His widow, Ilse Gerrity, lent the maps to the Ledger-Dispatch last week to be copied before they go to the Oriel Public Library{c4| in June}.}
{k1|A 1988 county map of the riverbank, signed by a surveyor named R. Haupt, puts the mill's property line 200 feet farther from the city's north intake than the line in the county's 2019 survey{c1|, on which the city based the easement it granted the mill in April}.}
{q3|The Ledger-Dispatch has not determined which line is correct. Survey lines can move for legitimate reasons, including better measurements and changes in the riverbank.}
{s1|City Attorney Neil Barra said the 2019 survey "is the legal record."} {f2|The surveyor who signed it, Dorothea Szabo, has been missing since Feb. 26.}
{c2|The maps are drawn in ink on linen. Some have coffee rings. One, from 1961, has a note in the margin in Mr. Gerrity's hand: "Pipe here. Don't tell Personnel."}
{c3|Mrs. Gerrity said her husband "would have liked people looking at his maps. He'd have hated them touching." She said this while touching them.}`,
      p: 'v1 c2, f1 f1, c4 c1, k1 f3*map88, c1 c1, q3 q, s1 q, f2 f2, c2 c2, c3 c2',
      r: [['q3', 'k1', 'An article Monday comparing a 1988 county map with the 2019 survey omitted that the newspaper has not determined which line is correct and that survey lines can move for legitimate reasons.', 'Neil Barra, City Attorney|Your story says a map disagrees with a survey. Your story used to say why that might be perfectly normal.'],
        ['s1', 'k1', 'An article Monday about Walter Gerrity\'s maps omitted the position of City Attorney Neil Barra that the 2019 survey is the legal record.'],
        ['', 'h.1', 'A headline Monday said an old map shows that the 2019 county survey was faked. The map differs from the survey by 200 feet; the newspaper has not determined which is correct.']],
      h: ['Old Map Puts Mill Line 200 Feet Away', 'Old Map Shows 2019 Survey Was Faked', '1988 County Map Puts Kettle Valley Fiber Property Line 200 Feet Farther From Intake'],
      brief: [['Parade.', 'Four blocks, the Packard, no rain.'], ['Library.', 'The Oriel Public Library will display the Gerrity maps in July.']],
      post: [['Harriet', 'The Lind family has owned this paper since 1889. Tomorrow I sign a letter of intent to sell it. I wanted you to hear that from me, not from the Tribune. Good night, Slot.'], ['Lew', 'Thirty-four years I\'ve worked this desk. First time the publisher said good night to the slot.']] }
  ];
  // ======================================================================
  // Part Four · June · The Leak
  // ======================================================================
  const P4 = [
    { id: 'j01', part: 4, date: '2027-06-01', over: 9, by: 'June Tamaki', slugline: 'the article about the sale of the Ledger-Dispatch', pic: 'press', caption: 'The Ledger-Dispatch press hall on Water Street.',
      pre: [['Harriet', 'You will write about us tonight like we are anybody. That\'s the rule. I made it in 1991 and I am not breaking it for myself.'], ['Lew', 'She means it. She also means "anybody" with an excellent lawyer.']],
      text: `The Lind family has agreed to sell the Oriel Ledger-Dispatch to Riverbend Media of Columbus, Ohio{q1|, in a deal expected to close July 1 if no one objects to the transfer of its printing license}.
{f1|Riverbend owns 31 small daily papers in six states.} {f2|The price was not disclosed.}
{k1|Riverbend is owned by Sorrel Holdings, an investment firm that also owns 22 percent of Kettle Valley Fiber's parent company{c1|, according to filings with the Securities and Exchange Commission}.}
{s1|"We do not tell our editors what to write," said Ben Kaczmarek, Riverbend's chief executive.} {q2|He said Riverbend "has no plans" to change the paper's staff "this year."}
{f3|Harriet Lind, the publisher, whose great-grandfather Amos Lind bought the paper in 1889, said the family "ran out of Linds before it ran out of news."}
{c2|She made the announcement in the newsroom at 4 p.m., standing on a chair. When she finished, the copy desk applauded, and then went back to work, because it was 4 p.m.}
{f4|The paper has 61 employees.}{q3| Its circulation, print and online, is about 21,000.}
{c3|The Ledger-Dispatch has printed every day but two since 1889: the morning after the 1913 flood and the morning after the 1952 Linotype strike, which lasted one night.}`,
      p: 'q1 q, f1 f1, f2 f1, k1 f3*sorrel, c1 c1, s1 q, q2 q, f3 f2, c2 c2, f4 f1, q3 c1, c3 c2',
      r: [['q1', '', 'An article Tuesday said the sale of the Ledger-Dispatch to Riverbend Media would close July 1. The closing depends on the transfer of the paper\'s printing license.'],
        ['k1', '', 'An article Tuesday about the sale of the Ledger-Dispatch omitted that Riverbend Media is owned by Sorrel Holdings, which also owns 22 percent of the parent company of Kettle Valley Fiber.', 'Rosa Ybarra, Ward 3|You left out who is buying you. It was in the filings. I read filings now. You taught me.'],
        ['q2', 's1', 'An article Tuesday said Riverbend Media has no plans to change the Ledger-Dispatch staff. Its chief executive, Ben Kaczmarek, said it had no plans to do so "this year."'],
        ['', 'h.1', 'A headline Tuesday said the Ledger-Dispatch was sold to the owners of Kettle Valley Fiber. The buyer, Riverbend Media, is owned by a firm that holds 22 percent of the mill\'s parent company.']],
      h: ['Lind Family Sells Ledger-Dispatch', 'Mill Owners Buy Ledger-Dispatch', 'After 138 Years, the Lind Family Agrees to Sell the Ledger-Dispatch to Riverbend Media'],
      brief: [['Bridge.', 'The Route 9 bridge is closed through Aug. 17.'], ['Election.', 'Absentee voting for the June 22 election begins Monday.']] },

    { id: 'j02', part: 4, date: '2027-06-03', over: 9, by: 'June Tamaki', slugline: 'the article about the leaked mill memo',
      pre: [['June', 'Somebody left an envelope on my windshield. Two pages from inside the mill. I have checked it four ways. I can\'t check who wrote it. Say exactly that.']],
      text: `A Kettle Valley Fiber memo dated Jan. 30, 2019, describes a plan for "moving the Szabo line" so that a new outfall pipe would sit outside the zone that protects the city's north intake{q1|, according to a copy obtained by the Ledger-Dispatch}.
{q2|The newspaper could not confirm who wrote the memo, which is unsigned.} {f1|Two former mill employees said its format and its internal codes matched memos they had seen.}
{k1|The memo says the county surveyor, Dorothea Szabo, "will not sign a line inside 1,500 feet" and recommends asking "Arno" to "get a second opinion from the county."}
{c1|The memo was printed on the mill's own paper, a heavy cream bond with a watermark of a pine tree, on what one former employee called "the good printer, on three."}
{s1|Dale Wingo, the mill's spokesman, said the memo was "a draft by a former employee who did not speak for the company{q4|," and that no line was ever moved~."}}
{f2|Ms. Szabo's 2019 survey was signed on Aug. 14, 2019{c2|, six months after the date on the memo}.} {f3|She has been missing since Feb. 26.}
{s2|Arno Pike did not return four calls on Wednesday.}
{f4|A copy of the memo has been given to the state Department of Environmental Quality.}`,
      p: 'q1 q, q2 q, f1 f1, k1 f3*szaboline, c1 c1, s1 q, q4 q, f2 f2, c2 c1, f3 f1, s2 f1, f4 f1',
      call: { at: 2, who: 'A woman who would not give her name', say: 'You have the memo. I printed it. If you say which printer, they will know which floor, and there are four of us on that floor. Please. Take out the printer.', after: 2,
        add: ``, p: '',
        r: [['', 'c1', 'An article Thursday described where a leaked Kettle Valley Fiber memo was printed. The source had asked the newspaper to leave out that detail, which could identify her.', 'A woman on three|They walked all four of us to the parking lot today. I asked you.']] },
      r: [['q1', '', 'An article Thursday quoted a Kettle Valley Fiber memo about "moving the Szabo line" as if its contents were established. The memo is a copy obtained by the Ledger-Dispatch.'],
        ['q2', '', 'An article Thursday about a leaked Kettle Valley Fiber memo omitted that the newspaper could not confirm who wrote it, and that it is unsigned.', 'Dale Wingo, Kettle Valley Fiber|Friend, your story read like we signed the thing. Nobody signed the thing.'],
        ['s1', 'k1', 'An article Thursday about a leaked Kettle Valley Fiber memo omitted the company\'s response that it was a draft by a former employee.'],
        ['q4', 's1', 'An article Thursday about a leaked Kettle Valley Fiber memo omitted the company\'s statement that no survey line was ever moved.'],
        ['', 'h.1', 'A headline Thursday said Kettle Valley Fiber moved the county survey line. A leaked, unsigned memo describes a plan to move it; the company denies that any line was moved.']],
      h: ['Leaked Memo Describes Plan for "Szabo Line"', 'Mill Moved Survey Line, Memo Shows', '2019 Kettle Valley Fiber Memo Describes a Plan for "Moving the Szabo Line"'],
      brief: [['Riverbend.', 'Riverbend Media named its regional editor, Glen Farrow, to "work with" the Ledger-Dispatch newsroom.'], ['Strawberries.', 'Pick-your-own opens Saturday at Haldane Farm.']],
      post: [['Harriet', 'Mr. Kaczmarek called me at home. He asked if the memo was "really front-page material." I said it was the only thing on the front page. He said he\'d noticed.']] },

    { id: 'j03', part: 4, date: '2027-06-07', over: 10, by: 'June Tamaki', slugline: 'the article about the fish advisory', pic: 'river', caption: 'The Kettle River below the Kettle Valley Fiber mill on Sunday.',
      pre: [['Lew', 'The state put out a fish advisory at 6 p.m. Sunday. It is two pages. One of those pages is maps. June read it three times. Read it once more, slowly, before you cut.']],
      text: `The state Department of Environmental Quality on Sunday advised people not to eat fish caught in {q1|a 3-mile stretch of~} the Kettle River{q2| below the Kettle Valley Fiber mill}, after tests found 1,4-dioxane in the water there.
{f1|Samples taken on four Mondays in May at the mill's outfall had levels {q3|up to~} 40 times the state's guideline for surface water.} {q4|Samples taken on other days were within the guideline.}
{s1|The advisory does not cover city tap water{q5|, which comes from the south intake while the north intake stays closed}.}
{k1|The state said it had asked the mill for its valve logs for "every Sunday night since January."}
{s2|A mill spokesman, Dale Wingo, said the company was "cooperating fully" and that the samples "were taken in a mixing zone where the law expects higher readings."}
{c1|At the Route 9 boat launch on Sunday evening, Ray Duda, 70, was releasing a 14-inch brown trout. "I've caught this fish before," he said. "I think he's caught me, too."}
{f2|The advisory will stay in place until at least four weeks of samples are within the guideline.}
{c2|Signs went up Sunday at seven fishing spots. Most are in English and Spanish. One, at Pell's Landing, is also in Polish, at the request of the St. Casimir's Altar Society.}`,
      p: 'q1 q, q2 q, f1 f2, q3 q, q4 q, s1 f1, q5 q, k1 f2, s2 q, c1 c2, f2 f1, c2 c2',
      call: { at: 3, who: 'Dr. Ines Albright, state Department of Environmental Quality', say: 'I\'m the one who wrote the advisory. Your reporter has "three miles." It\'s four point two. The map was revised at five. Please fix it, I\'d rather not do this on the radio.', after: 1,
        add: `{n1|The state revised its map Sunday evening, extending the advisory to 4.2 miles, to the Mill Road bridge.}`, p: 'n1 f2',
        r: [['n1', '', 'An article Monday said the state fish advisory covers a 3-mile stretch of the Kettle River. The state revised it Sunday evening to 4.2 miles, to the Mill Road bridge.'],
          ['', 'q1', 'An article Monday said the state fish advisory covers a 3-mile stretch of the Kettle River. The state revised it Sunday evening to 4.2 miles, to the Mill Road bridge.']] },
      r: [['q2', '', 'An article Monday said the state advised people not to eat fish from the Kettle River. The advisory covers only the stretch below the Kettle Valley Fiber mill.', 'Ray Duda, River Road|My grandson won\'t eat the fish from the north bend now. The north bend is above the mill. It\'s fine. Your paper said the whole river.'],
        ['q3', 'f1', 'An article Monday said 1,4-dioxane levels at the Kettle Valley Fiber outfall were 40 times the state guideline. That was the highest of the May samples.'],
        ['q4', 'f1', 'An article Monday about 1,4-dioxane at the Kettle Valley Fiber outfall omitted that samples taken on days other than Mondays were within the state guideline.'],
        ['s1', '', 'An article Monday about the state fish advisory omitted that it does not cover city tap water.', 'Hollis Grant, Water Department|My phone rang 300 times today. The water is fine. The fish are not. Different animals.'],
        ['s2', 'f1', 'An article Monday about the state fish advisory omitted the response of Kettle Valley Fiber, which said the samples were taken in a mixing zone where higher readings are expected.'],
        ['', 'h.1', 'A headline Monday said Oriel\'s water was unsafe. The state advisory concerns fish caught below the Kettle Valley Fiber mill, not city tap water.']],
      h: ['State Warns Against Eating Fish Below Mill', 'State: River Water Unsafe', 'State Tells Anglers Not to Eat Fish From the Kettle Below Kettle Valley Fiber'],
      brief: [['Absentee.', 'The county has mailed 2,900 absentee ballots.'], ['Gerrity.', 'Ilse Gerrity is at Riverview Manor, her family said, and "would like visitors who bring the newspaper."']] },

    { id: 'j04', part: 4, date: '2027-06-09', over: 10, by: 'June Tamaki', slugline: 'the article about the mill\'s denial', pic: 'podium', caption: 'Charles Vreeland, president of Kettle Valley Fiber, on Tuesday.',
      pre: [['June', 'The president of the mill held a news conference. In the lobby. He brought a valve. An actual valve, on a table, with a ribbon. I don\'t know what to tell you, Slot.']],
      text: `The president of Kettle Valley Fiber, Charles Vreeland, said Tuesday that the mill's wastewater bypass valve had been opened "twice in ten years, both times in emergencies{q1|," but acknowledged that the mill had not kept a written log of when it was opened~}."
{f1|Mr. Vreeland spoke for 22 minutes in the mill's lobby and took four questions.}
{s1|He said the Monday readings at the mill's outfall were caused by "a weekend cleaning cycle in the bleach plant, which is legal and permitted."} {q2|The state has not said whether it agrees.}
{s2|He said the leaked 2019 memo "was never acted on."} {q3|He did not say who wrote it.}
{k1|Asked whether the night shift opens the valve "when the ponds are full," as a letter from 19 workers said in April, Mr. Vreeland said, "Not on my watch."}{q4| He became president of the mill in 2023.}
{c1|A section of the valve, about the size of a fire hydrant, sat on a table beside him, tied with a green ribbon. A spokesman said it had been "retired" in a 2024 upgrade.}
{f2|The mill employs 610 people{c2| and has been in Oriel since 1903}.}
{f3|The state Department of Environmental Quality will hold a hearing on the mill's discharge permit June 24.}`,
      p: 'q1 q, f1 f1, s1 f2, q2 q, s2 f1, q3 q, k1 f2, q4 q, c1 c2, f2 f1, c2 c1, f3 f1',
      r: [['q1', '', 'An article Wednesday said Kettle Valley Fiber\'s president, Charles Vreeland, said the mill\'s bypass valve had been opened twice in ten years. It omitted his acknowledgment that the mill kept no written log of when it was opened.', 'Teo Brandao, River First|He said "no log" out loud. In the lobby. I was standing behind your reporter.'],
        ['q2', 's1', 'An article Wednesday reported Kettle Valley Fiber\'s explanation for its Monday readings without saying that the state has not said whether it agrees.'],
        ['q3', 's2', 'An article Wednesday about Kettle Valley Fiber\'s news conference omitted that its president, Charles Vreeland, did not say who wrote the leaked 2019 memo.'],
        ['q4', 'k1', 'An article Wednesday quoted Kettle Valley Fiber\'s president, Charles Vreeland, as saying the bypass valve was not opened "on my watch" but omitted that he became president in 2023.'],
        ['', 'h.1', 'A headline Wednesday said Kettle Valley Fiber admitted using its bypass valve. Its president said the valve was opened twice in ten years, in emergencies.']],
      h: ['Mill Chief Says Bypass Valve Rarely Used', 'Mill Admits Using Bypass Valve', 'Kettle Valley Fiber President Says Valve Was Opened Only Twice in Ten Years'],
      brief: [['Debate.', 'Mayor Bev Tolliver and Arno Pike will debate Thursday at Oriel State.'], ['Fireworks.', 'The city is "reviewing" its Fourth of July fireworks because of the bridge closure.']] },

    { id: 'j05', part: 4, date: '2027-06-11', over: 10, by: 'Gus Ferrante', slugline: 'the article about the envelope from Ely, Nev.', pic: 'records', caption: 'Pages of field notes received by the Ledger-Dispatch on Thursday.',
      pre: [['Lew', 'An envelope came to the desk. To me. "Corrections Editor." Nobody\'s called me that since 1996. Inside, eleven pages of field notes. In pencil. No name.'], ['Gus', 'Sheriff has the originals. We have copies. We have no idea, Slot. That\'s the story.']],
      text: `The Ledger-Dispatch received an envelope Thursday, postmarked June 7 in Ely, Nev., that contained what {q1|appear to be~are} copies of field notes from the 2019 county survey of the Kettle River bank.
{k1|The notes, in pencil on a surveyor's gridded pages, measure the line at 1,700 feet from the north intake{c1|, and say in the margin "redrawn per C.O. 4/19. Not mine."}}
{q2|The final 2019 survey, which the city used for the mill's easement, put the line at 1,480 feet.}
{s1|The envelope was addressed by hand to "Corrections Editor, Ledger-Dispatch."} {q3|It had no return address and no letter.}
{f1|The newspaper has given the originals to the Sheriff's Office{c2| and kept copies}.}
{s2|Margit Szabo, the missing surveyor's sister, looked at the copies on Thursday afternoon. She said the handwriting "could be hers." She asked to hold one page a little longer.}
{q4|The Ledger-Dispatch has not been able to determine who sent the envelope or whether the notes are genuine.}
{c3|Ely, a former copper town of about 4,000, is 1,900 miles from Oriel. Its post office is open until 4:30.}`,
      p: 'q1 q, k1 f3*ely, c1 c2, q2 q, s1 f1, q3 q, f1 f1, c2 c1, s2 c2, q4 q, c3 c1',
      r: [['q1', '', 'An article Friday said pages received by the Ledger-Dispatch are copies of field notes from the 2019 county survey. They appear to be; the paper has not determined whether they are genuine.'],
        ['q2', 'k1', 'An article Friday about pages of survey notes mailed to the Ledger-Dispatch omitted that the final 2019 survey put the line at 1,480 feet.'],
        ['q4', '', 'An article Friday about pages of survey notes mailed to the Ledger-Dispatch omitted that the newspaper could not determine who sent them or whether they are genuine.', 'Sheriff Del Amundsen|Your paper ran those notes like Dot wrote them. Maybe she did. I don\'t know that yet and neither do you.'],
        ['', 'h.1', 'A headline Friday said the missing surveyor, Dorothea Szabo, had written to the Ledger-Dispatch. The paper received unsigned pages of notes; it does not know who sent them.']],
      h: ['Survey Notes Arrive in Mail From Nevada', 'Missing Surveyor Writes to Ledger', 'Unsigned Pages of 2019 Survey Notes Mailed to the Ledger-Dispatch From Ely, Nev.'],
      brief: [['Debate.', 'About 400 people watched Thursday\'s mayoral debate, and one dog.'], ['Pike.', 'Arno Pike says he will "make an announcement" Monday.']],
      post: [['Lew', '"Corrections Editor." Whoever it is reads the little box on page 2. Nobody reads the little box on page 2.'], ['Lew', 'Somebody does.']] },

    { id: 'j06', part: 4, date: '2027-06-15', over: 10, by: 'June Tamaki and Marty Kowal', slugline: 'the articles about Arno Pike and Kettle Days',
      pre: [['Marty', 'Kettle Days! Rubber duck race! Three thousand ducks! Pike quits something, too, but the ducks are on time.']],
      text: `Council member Arno Pike said Monday that he had resigned his paid consulting job with Kettle Valley Fiber{q1|, but would remain a candidate for mayor in the June 22 election}.
{s1|"I'm doing this so voters can focus on the real issues," Mr. Pike said.} {q2|He did not say which issues he meant.}
{k1|Mr. Pike was asked about the 2019 mill memo that recommends asking "Arno" for "a second opinion from the county." He said, "There are a lot of Arnos."}{c1| There are two in the county phone book.}
{f1|He did not take further questions.}
##
About 3,000 rubber ducks will race down the Kettle River on Saturday as part of Kettle Days, the city's summer festival{q3|, though organizers moved the race above the mill because of the state fish advisory}.
{f2|The race starts at 2 p.m. at Riverside Park{c2| and ends at a net strung across the north bend}.}
{c3|The winning duck's owner gets $500 and a hand-painted trophy of a duck. The losing duck's owner gets a smaller trophy of a duck "looking embarrassed," said Peg Novak, who paints both.}
{f3|Kettle Days runs Friday through Sunday.}{c4| The pie contest is Saturday at noon. Agnieszka Wrobel is entered.}`,
      p: 'q1 q, s1 f1, q2 q, k1 f2, c1 c1, f1 f1, q3 q, f2 f2, c2 c1, c3 c2, f3 f1, c4 c1',
      r: [['q1', '', 'An article Tuesday said Arno Pike had resigned. He resigned his consulting job with Kettle Valley Fiber and remains a candidate for mayor.', 'Arno Pike|People are calling to say sorry I dropped out. I did not drop out. I dropped a job.'],
        ['q3', '', 'An article Tuesday about the Kettle Days duck race omitted that organizers moved it above the Kettle Valley Fiber mill because of the state fish advisory.'],
        ['', 'h.1', 'A headline Tuesday, which read in full "Pike Quits," suggested that Arno Pike had left the race for mayor. He quit his consulting job with Kettle Valley Fiber; he is still a candidate.'],
        ['', 'b.1', 'A headline Tuesday said the fish advisory had sunk the Kettle Days duck race. The race was moved upstream, above the mill.']],
      h: ['Pike Quits Mill Job, Stays in Race', 'Pike Quits', 'Arno Pike Resigns From Kettle Valley Fiber but Stays in Mayor\'s Race'],
      b: ['3,000 Ducks to Race Saturday', 'Fish Advisory Sinks Duck Race', 'Kettle Days Duck Race Moves Upriver, Above the Mill, for Saturday'],
      brief: [['Valve logs.', 'The state says Kettle Valley Fiber has turned over "some" valve records.'], ['Ilse Gerrity.', 'Ilse Gerrity, 89, is in hospice care.']] },

    { id: 'j07', part: 4, date: '2027-06-17', over: 10, by: 'June Tamaki', slugline: 'the article about the state fine against the mill',
      pre: [['June', 'Twelve thousand dollars. The mill made that in about six minutes today. I did the math. I\'m not allowed to put the math in. Lew says the readers can do math. I hope so.']],
      text: `The state fined Kettle Valley Fiber $12,000 on Wednesday for failing to keep records of when it opened the bypass valve on its wastewater line{q1|, but did not find that the mill had released untreated water into the Kettle River}.
{f1|The fine is the largest the state has issued against the mill since 2008.}{q2| It is the smallest fine the law allows for a violation that lasted more than a year.}
{k1|State investigators said the mill's electronic control system showed the valve opening "on at least 31 Sunday nights" since 2022{q3|, but that the system could not show how long it stayed open or how much water passed through}.}
{s1|Dale Wingo, the mill's spokesman, said the company would pay the fine and "keep paper logs, in ink, signed."} {c1|He said this was "a joke, friend, but also true."}
{f2|The state's investigation of the valve itself is continuing.}{q4| Investigators said a finding on discharges could take until fall.}
{c2|The state's report, 41 pages long, includes a photograph of the mill's valve log for 2023. It is a whiteboard, and it is blank.}
{f3|The mill's permit hearing is June 24.}`,
      p: 'q1 q, f1 f1, q2 q, k1 f2, q3 q, s1 f1, c1 c1, f2 f1, q4 q, c2 c2, f3 f1',
      r: [['q1', '', 'An article Thursday about a $12,000 state fine against Kettle Valley Fiber omitted that the state did not find that the mill released untreated water into the Kettle River.', 'Charles Vreeland, Kettle Valley Fiber|The state fined us for paperwork. Your paper made it sound like poison. Those are different words.'],
        ['q2', 'f1', 'An article Thursday said a $12,000 fine against Kettle Valley Fiber was the largest against the mill since 2008 but omitted that it was the smallest the law allows for the violation.'],
        ['q3', 'k1', 'An article Thursday said Kettle Valley Fiber\'s bypass valve opened on at least 31 Sunday nights but omitted that the mill\'s system could not show how long it stayed open or how much water passed.'],
        ['', 'h.1', 'A headline Thursday said Kettle Valley Fiber was fined for dumping. The state fined the mill for failing to keep valve records; it has not made a finding on discharges.']],
      h: ['State Fines Mill $12,000 Over Valve Records', 'Mill Fined for Dumping', 'State Fines Kettle Valley Fiber for Failing to Log Bypass Valve Openings'],
      brief: [['Ducks.', 'Duck No. 1,117, owned by Dmitri Haas, 8, won the Kettle Days race.'], ['Pie.', 'Agnieszka Wrobel won the pie contest, again.']] },

    { id: 'j08', part: 4, date: '2027-06-19', over: 10, by: 'Helen Daugherty', slugline: 'the obituary of Ilse Gerrity', pic: 'portrait', caption: 'Ilse Gerrity in her garden on Ash Street in 2019.',
      pre: [['Helen', 'Mrs. Gerrity asked me in April to write this when it came. She gave me notes. She underlined one sentence twice. I put it last. It has to stay, Slot.']],
      text: `Ilse Gerrity, who taught German and Latin at Oriel High School for 34 years and whose late husband's maps of the Kettle Valley Fiber mill became public this spring, died Thursday at Riverview Manor. She was 89.
{f1|Mrs. Gerrity was born in Bremen, Germany, in 1938, and came to Oriel in 1959 to marry Walter Gerrity{c1|, whom she had met when he was a soldier and she was selling him a map he did not need}.}
{c2|Her students called her "Frau G." Several said she was the only teacher at Oriel High who ever gave a grade of A+++, once, in 1981, for a translation of Catullus that she said "made him sound less pleased with himself."}
{f2|She is survived by a daughter, Liesl Gerrity of Madison, Wis.; two grandsons; and a great-granddaughter.}
{k1|Before she died, she gave her husband's 63 maps to the Oriel Public Library{q2|, on the condition that the 1988 county map be displayed where anyone could see it, "and not in a drawer"}.}
{f3|A memorial service will be held at the library{c3|, in the reading room,} on June 26 at 3 p.m.}
{s1|In the notes she left for this obituary, she underlined one sentence twice: "Walter said the river remembers. I say the paper should."}`,
      p: 'f1 f2, c1 c2, c2 c2, f2 f1, k1 f2*library, q2 q, f3 f1, c3 c1, s1 c3',
      r: [['f2', '', 'An obituary Saturday of Ilse Gerrity omitted her survivors: a daughter, Liesl Gerrity of Madison, Wis.; two grandsons; and a great-granddaughter.', 'Liesl Gerrity, Madison, Wis.|Mother would have caught it at breakfast. I\'m catching it for her.'],
        ['q2', 'k1', 'An obituary Saturday of Ilse Gerrity omitted the condition of her gift to the Oriel Public Library: that the 1988 county map be displayed where anyone could see it.', 'Agnes Moy, Oriel Public Library|We had a drawer picked out. Then we read her letter. It\'s on the wall by the door now.'],
        ['s1', '', 'Because of an editing error, an obituary Saturday of Ilse Gerrity omitted the sentence she asked to have printed at its end: "Walter said the river remembers. I say the paper should."', 'Helen Daugherty, obituaries|She underlined it twice. I told her it would run.'],
        ['f3', '', 'An obituary Saturday of Ilse Gerrity omitted the time and place of her memorial service: June 26 at 3 p.m. at the Oriel Public Library.'],
        ['', 'h.1', 'A headline Saturday described Ilse Gerrity as the widow of a mill foreman. She taught German and Latin at Oriel High School for 34 years.']],
      h: ['Ilse Gerrity, Oriel Teacher, 89', 'Mill Foreman\'s Widow Dies', 'Ilse Gerrity, Who Taught German and Latin at Oriel High for 34 Years, Dies at 89'],
      brief: [['Election.', 'Polls open Tuesday at 7 a.m. at 11 precincts.'], ['Library.', 'The Gerrity maps go on display Monday.']],
      post: [['Helen', 'Thank you for keeping her sentence.'], ['Lew', 'Phone for you, Slot. A lawyer from Reno. Says it\'s about a client who reads page 2.']] },

    { id: 'j09', part: 4, date: '2027-06-21', over: 11, by: 'Gus Ferrante', slugline: 'the article about Dorothea Szabo', pic: 'portrait', caption: 'Dorothea Szabo in a county photograph from 2017.',
      pre: [['Gus', 'Lawyer in Reno says Dot Szabo is alive and will talk to the state. Not to us. To the state. Margit is here, in the break room, with Lew. She brought the cat.']],
      text: `Dorothea Szabo, the Kettle County surveyor who disappeared in February, is alive and will give a statement to state investigators about the 2019 survey of the Kettle River bank{q1|, her lawyer said Sunday}.
{q2|The Ledger-Dispatch has not spoken to Ms. Szabo.} {f1|Her lawyer, Ruth Delacroix of Reno, Nev., said Ms. Szabo had "left on purpose, because she was afraid, and stayed away until she had a reason to trust someone."}
{k1|Ms. Delacroix said Ms. Szabo had sent the field notes received by this newspaper on June 10{q3|, and that the notes are hers}.}
{s1|She said Ms. Szabo had kept the original 2019 notes after she was told to redraw the line, and had pushed her car into the river at Pell's Landing herself.} {q4|Sheriff Del Amundsen said that if true, that "would be a crime, but a small one."}
{s2|Ms. Delacroix said her client had read the newspaper online every day since February, "starting with the corrections."}{c1| She did not say which ones.}
{f2|Margit Szabo said she had spoken to her sister by phone on Sunday for the first time in four months.} {c2|She said the first thing her sister asked about was the cat, Theodolite. The second was whether the Duchess had been found. Neither of them cried, she said, "until the cat."}
{f3|Ms. Szabo is expected to meet with state investigators this week{c3| in Carson City}.}`,
      p: 'q1 q, q2 q, f1 f2, k1 f2, q3 q, s1 f2, q4 q, s2 f1, c1 c1, f2 f1, c2 c3, f3 f1, c3 c1',
      r: [['q1', '', 'An article Monday stated as fact that Dorothea Szabo is alive and will speak to state investigators. That is the account of her lawyer, Ruth Delacroix.'],
        ['q2', '', 'An article Monday about Dorothea Szabo omitted that the Ledger-Dispatch has not spoken to her.', 'Sheriff Del Amundsen|Your story reads like you interviewed her. You interviewed a lawyer. So did I.'],
        ['q3', 'k1', 'An article Monday said Dorothea Szabo sent survey notes to the Ledger-Dispatch but omitted that her lawyer said the notes are hers.'],
        ['q4', 's1', 'An article Monday reported that Dorothea Szabo pushed her own car into the river but omitted that the sheriff said that would be a minor crime.'],
        ['', 'h.1', 'A headline Monday said Dorothea Szabo had been found. Her lawyer says she is alive; she has not been located by authorities or interviewed by the newspaper.']],
      h: ['Szabo Is Alive, Lawyer Says', 'Missing Surveyor Found', 'Missing County Surveyor Dorothea Szabo Is Alive and Will Talk to State, Lawyer Says'],
      brief: [['Polls.', 'Polls are open Tuesday from 7 a.m. to 8 p.m.'], ['Hearing.', 'The mill permit hearing is Thursday at 6 p.m. at Oriel High.']],
      post: [['Lew', 'Starting with the corrections. Thirty-four years I wrote that box and figured it was for the lawyers.'], ['Harriet', 'One more week of me, Slot. Let\'s make it a good one.']] }
  ];
  // ======================================================================
  // Part Five · The Last Week · The Last Edition
  // ======================================================================
  const P5 = [
    { id: 'l01', part: 5, date: '2027-06-23', over: 11, by: 'June Tamaki', slugline: 'the article about the election', pic: 'podium', caption: 'Mayor Bev Tolliver with supporters at the Front Street Diner on Tuesday night.', time: 150,
      pre: [['Ray', 'Election night. Nine of eleven precincts in at 11:40. Lakeside and the Lowlands are still counting by hand. I hold the press for nobody. I\'m holding it eight minutes.']],
      text: `Mayor Bev Tolliver {q1|led Arno Pike in unofficial returns~defeated Arno Pike} on Tuesday night, 5,118 votes to 4,402{q2|, with nine of the city's 11 precincts reporting}.
{q3|The two precincts still counting, Lakeside and the Lowlands, have about 1,900 registered voters.} {f1|Turnout was 41 percent, the highest for a city election since 2003.}
{s1|Mr. Pike did not concede.} {q4|He said he would "wait for every vote, like the mayor would."}
{s2|Ms. Tolliver spoke at the Front Street Diner at 11 p.m.} {c1|She said she was "not declaring anything except that the pie is very good."}
{f2|Ms. Tolliver, 63, a former school nurse, is seeking her third term.}
{k1|Mr. Pike, 55, made the mill expansion the center of his campaign. He resigned as a consultant to Kettle Valley Fiber last week, after a leaked memo mentioned "Arno."}
{f3|Council member Rosa Ybarra was re-elected in Ward 3 without opposition.}{c2| She spent the evening at home, she said, "reading filings."}
{c3|At the Pike campaign party at the Elks Lodge, a sheet cake that said "MAYOR PIKE" sat uncut until 11:30, when someone took a knife to the "M."}
{f4|The city clerk expects to certify the results on Friday.}`,
      p: 'q1 q, q2 q, q3 q, f1 f1, s1 f2, q4 q, s2 f1, c1 c2, f2 f1, k1 f2, f3 f1, c2 c1, c3 c2, f4 f1',
      r: [['q1', '', 'An article Wednesday said Mayor Bev Tolliver defeated Arno Pike. She led him in unofficial returns, with two precincts still counting.', 'Arno Pike|I lost. I know I lost. But I hadn\'t lost yet when you said so.'],
        ['q2', 'q1', 'An article Wednesday about the mayoral election omitted that the returns were from nine of the city\'s 11 precincts.'],
        ['q3', 'q1', 'An article Wednesday about the mayoral election omitted that the two precincts still counting have about 1,900 registered voters.'],
        ['', 'h.1', 'A headline Wednesday said Mayor Bev Tolliver won re-election. She led in unofficial returns; the results are to be certified Friday.']],
      h: ['Tolliver Leads Pike in Early Returns', 'Tolliver Wins Third Term', 'Mayor Bev Tolliver Leads Arno Pike With Nine of 11 Precincts Counted'],
      brief: [['Hearing.', 'The state hearing on the mill\'s permit is Thursday at Oriel High.'], ['Szabo.', 'Dorothea Szabo met with state investigators in Carson City, her lawyer said.']] },

    { id: 'l02', part: 5, date: '2027-06-24', over: 11, by: 'Gus Ferrante', slugline: 'the article about Dorothea Szabo\'s statement', pic: 'map', caption: 'A page from Dorothea Szabo\'s 2019 field notes, released by her lawyer.',
      pre: [['Gus', 'Dot\'s statement is four pages. Her lawyer sent it at 9 p.m. She says who told her to move the line. The state hasn\'t said it believes her. We print what she says she said.']],
      text: `The missing county surveyor, Dorothea Szabo, says she was told in April 2019 to move the line that protects Oriel's north intake 220 feet closer to the river intake{q1|, according to a statement released Wednesday by her lawyer}.
{k1|In the statement, Ms. Szabo says a county official told her the order came from "the County Office" and that a council member, Arno Pike, "would explain it." She says she refused, and that the final survey bearing her signature was "redrawn by someone else."}
{q2|The state has not said whether it has verified her account.} {s1|Mr. Pike, reached at home, said, "I don't remember that conversation, and I don't think it happened."}
{f1|Ms. Szabo says she left Oriel on Feb. 26 after finding her survey files signed out by someone else{c1| and her office door unlocked}.}
{s2|"I could not prove it, so I kept the notes and waited," she wrote. "I read the corrections every day. When the paper began fixing what it got wrong without being made to, I mailed it the notes."}
{f2|She says she pushed her own car into the river{q3| so that "people would stop looking for me in the wrong places"}.}
{c2|She also says the surveying instrument she called "the Duchess" is in her sister's garage, under a tarp, "where it has been since Christmas."}
{f3|Ms. Szabo has not said when she will return to Oriel.}`,
      p: 'q1 q, k1 f3*statement, q2 q, s1 q, f1 f2, c1 c1, s2 c2, f2 f1, q3 c1, c2 c2, f3 f1',
      r: [['q1', '', 'An article Thursday stated as fact that Dorothea Szabo was told in 2019 to move a survey line. That is her account, in a statement released by her lawyer.'],
        ['q2', '', 'An article Thursday about Dorothea Szabo\'s statement omitted that the state has not said whether it has verified her account.'],
        ['s1', 'k1', 'An article Thursday about Dorothea Szabo\'s statement omitted the response of Arno Pike, who said he did not remember the conversation she describes and did not think it happened.', 'Arno Pike|I answered. I picked up the phone at eleven at night and answered. Print the answer.'],
        ['', 'h.1', 'A headline Thursday said Arno Pike ordered the 2019 survey line moved. Dorothea Szabo says a county official told her Mr. Pike "would explain it"; Mr. Pike denies it.']],
      h: ['Szabo Says She Was Told to Move Line', 'Pike Ordered Line Moved, Szabo Says', 'In Statement, Missing Surveyor Says She Refused to Move the 2019 River Line'],
      brief: [['Results.', 'Mayor Bev Tolliver\'s lead grew to 1,104 votes with all precincts counted.'], ['Duchess.', 'Margit Szabo confirmed there is "a large instrument" in her garage.']] },

    { id: 'l03', part: 5, date: '2027-06-25', over: 11, by: 'June Tamaki', slugline: 'the article about the mill permit hearing', pic: 'council', caption: 'Residents line up to speak at the state hearing in the Oriel High gym on Thursday.',
      pre: [['June', 'Three hundred people in a gym. Eighty-one speakers. The mill announced a new pipe route at minute 190. I have a cramp in a finger I did not know I had.']],
      text: `Kettle Valley Fiber said Thursday that it would move its planned outfall pipe to follow the 1988 county line{q1|, if the state grants its discharge permit,} placing the pipe 200 feet farther from the city's north intake than in its original plan.
{f1|The announcement came three hours into a state hearing on the permit in the Oriel High gymnasium{c1|, where 81 people spoke and the air conditioning did not}.}
{s1|"We heard Oriel," said Charles Vreeland, the mill's president.} {q2|He said the new route would add $4 million to the cost of the expansion and delay it by a year.}
{f2|The state's hearing officer, Dr. Ines Albright, said the agency would decide on the permit by Sept. 30.} {q3|She said the state's investigation of the bypass valve and the 2019 survey "will be part of that decision."}
{k1|Teo Brandao of River First said the new route "proves the old one was wrong." Mr. Vreeland said it proved "nothing except that we listen."}
{c2|The 81st speaker was Agnieszka Wrobel, 91, who said she had come to say that she had lived by the river her whole life, "and I would like the river to outlive me, which at this point is not asking much."}
{f3|The City Council must now amend the easement it granted in April.}`,
      p: 'q1 q, f1 f1, c1 c1, s1 f1, q2 q, f2 f2, q3 q, k1 f2*pipe, c2 c3, f3 f1',
      r: [['q1', '', 'An article Friday said Kettle Valley Fiber would move its planned outfall pipe. The company said it would do so if the state grants its discharge permit.'],
        ['q2', 's1', 'An article Friday about Kettle Valley Fiber\'s new pipe route omitted that the company said it would add $4 million to the expansion and delay it by a year.'],
        ['q3', 'f2', 'An article Friday about the state\'s permit hearing omitted that its investigation of the bypass valve and the 2019 survey will be part of the decision.'],
        ['', 'h.1', 'A headline Friday said Kettle Valley Fiber admitted its original pipe route was wrong. The company said it would move the pipe; it did not say the original route was wrong.']],
      h: ['Mill Offers to Move Pipe to 1988 Line', 'Mill Admits Pipe Route Was Wrong', 'Kettle Valley Fiber Offers to Route Outfall Pipe Along the 1988 County Line'],
      brief: [['Certified.', 'The city certified Mayor Bev Tolliver\'s re-election.'], ['Riverbend.', 'Riverbend Media will name a new publisher Monday.']] },

    { id: 'l04', part: 5, date: '2027-06-26', over: 9, by: 'Gus Ferrante', slugline: 'the article about the Szabo case', pic: 'car', caption: 'Margit Szabo, left, and Sheriff Del Amundsen with the instrument known as "the Duchess" on Friday.',
      pre: [['Gus', 'Sheriff is closing the missing-person case. Opening a littering case. A Subaru counts as litter. I asked. I asked twice.']],
      text: `Sheriff Del Amundsen said Friday that he had closed the missing-person case of the county surveyor Dorothea Szabo{q1| and would charge her with a misdemeanor, improperly disposing of a vehicle in a waterway}.
{q2|The charge carries a fine of up to $1,000.} {f1|Ms. Szabo's lawyer said she would plead guilty "and pay it gladly."}
{s1|The sheriff said his office had spent about $38,000 searching for her{q3|, and that he would not ask her to repay it~}.}
{k1|He said his investigators had found that the 2019 survey files were signed out on Feb. 24 by a county planning clerk, Wade Ostler{q4|, who told them he was "asked to pull them" and did not say by whom}.}
{f2|Mr. Ostler has been placed on paid leave.} {q5|He has not been charged with anything.}
{c1|The Duchess, a yellow total station in a steel case, was carried out of Margit Szabo's garage on Friday by two deputies and the sheriff, who said it was "heavier than it has any right to be."}
{c2|"Tell my sister the cat is fine," Margit Szabo said. "Tell her the cat is very fat."}`,
      p: 'q1 q, q2 q, f1 f1, s1 f1, q3 q, k1 f2*ostler, q4 q, f2 f2, q5 q, c1 c2, c2 c2',
      r: [['q1', '', 'An article Saturday said the Sheriff\'s Office had closed its case against Dorothea Szabo. It closed the missing-person case and will charge her with a misdemeanor for improperly disposing of a vehicle in a waterway.'],
        ['q4', 'k1', 'An article Saturday said a county clerk, Wade Ostler, signed out the 2019 survey files but omitted that he told investigators he had been asked to pull them.'],
        ['q5', 'f2', 'An article Saturday about the county clerk Wade Ostler omitted that he has not been charged with anything.', 'Wade Ostler|My kids read it. Please say I haven\'t been charged. Because I haven\'t.'],
        ['', 'h.1', 'A headline Saturday said Dorothea Szabo had been charged with a crime over the 2019 survey. She is to be charged with a misdemeanor for pushing her car into the river.']],
      h: ['Szabo Case Closed; Car Charge Filed', 'Szabo Charged in Survey Case', 'Sheriff Closes Missing-Person Case and Files Misdemeanor Over Szabo\'s Car'],
      brief: [['Easement.', 'The City Council will vote July 6 on amending the mill easement.'], ['Heat.', 'The city opened cooling centers at the library and the Elks Lodge.']] },

    { id: 'l05', part: 5, date: '2027-06-27', over: 12, by: 'Helen Daugherty', slugline: 'the article about C. Fisk of Adams Street', pic: 'portrait', caption: 'Coralie Fisk at her kitchen table on Adams Street on Saturday.',
      pre: [['Lew', 'Coralie Fisk sent her thousandth letter to the editor. Helen went to see her. Mrs. Fisk served lemon bars and corrected Helen\'s grammar twice. Helen says both were fair.']],
      text: `Coralie Fisk of Adams Street has written 1,000 letters to the editor of the Ledger-Dispatch since 1974{q1|, according to her own count, which the newspaper has not checked~}.
{f1|The paper has printed {q2|about 640~all} of them.} {c1|She keeps carbons of every one in 31 shoeboxes in a hall closet, filed by year and, within each year, "by how cross I was."}
{f2|Mrs. Fisk, 84, taught fourth grade at Lowlands Elementary for 38 years.} {s1|She said she began writing to the paper "because it spelled my principal's name wrong, and somebody had to."}
{c2|Her letters are short, signed "C. Fisk, Adams Street," and almost always begin "To the Editor." The exception was 1986, when she began one "To Whoever Is Responsible for the Comics."}
{k1|Her 1,000th letter, which arrived Friday, is about this spring's corrections column. "You were wrong more often than I would like," it says, "and you said so more often than anyone I know. Keep the second habit when you lose the first."}
{s2|Asked whether she would keep writing under the paper's new owners, she said, "Of course. They will need me more."}
{f3|Mrs. Fisk is a widow. She has two daughters and a son, all of whom live within a mile of Adams Street{c3|, "out of loyalty or fear," she said}.}`,
      p: 'q1 q, f1 f1, q2 q, c1 c2, f2 f1, s1 c2, c2 c2, k1 f2, s2 c2, f3 f1, c3 c1',
      r: [['q1', '', 'An article Sunday said Coralie Fisk has written 1,000 letters to the Ledger-Dispatch. That is her own count, which the newspaper has not checked.'],
        ['q2', 'f1', 'An article Sunday said the Ledger-Dispatch has printed all of Coralie Fisk\'s letters. It has printed about 640 of them.', 'C. Fisk, Adams Street|To the Editor: You did not print all of them. I have the other 360 in a separate shoebox, marked "Their Loss."'],
        ['', 'h.1', 'A headline Sunday called Coralie Fisk the Ledger-Dispatch\'s harshest critic. Her letter that day praised the paper\'s corrections.']],
      h: ['C. Fisk, Adams Street, Writes No. 1,000', 'Ledger\'s Harshest Critic Writes Again', 'Coralie Fisk of Adams Street Sends Her 1,000th Letter to the Editor Since 1974'],
      brief: [['Attorney general.', 'The state attorney general has received the survey review.'], ['Heat.', 'It will be 96 degrees Wednesday.']] },

    { id: 'l06', part: 5, date: '2027-06-28', over: 10, by: 'June Tamaki', slugline: 'the article about the state survey inquiry',
      pre: [['June', 'State\'s preliminary finding. Preliminary. I want that word in the headline, the lead and tattooed on my arm. Lew says two out of three.']],
      text: `A {q1|preliminary~} state review has found that the 2019 county survey of the Kettle River bank was altered after Dorothea Szabo refused to sign it{q2|, the state Department of Environmental Quality said Sunday}.
{k1|The review found that the line in the final survey was redrawn in the county planning office{c1| on a computer that was used by three people} and moved the city's protection zone 220 feet toward the river.}
{q3|The review did not determine who redrew the line{q4| and said it would hand its findings to the state attorney general}.}
{s1|Arno Pike, the former council member and mill consultant who lost the mayoral election last week, said through a lawyer that he "never touched a survey in his life."}
{s2|Kettle Valley Fiber said it "had no role in drawing any county line"{q5| and would cooperate with the attorney general}.}
{f1|The review restores the 1988 line, 1,700 feet from the north intake, as the legal boundary{q6| until the county completes a new survey}.}
{c2|The new survey will be done by the county surveyor{c3|, who has said she will be back at work Aug. 1, "with the Duchess"}.}`,
      p: 'q1 q, q2 q, k1 f3, c1 c1, q3 q, q4 q, s1 q, s2 q, q5 q, f1 f2, q6 q, c2 c1, c3 c2',
      r: [['q1', '', 'An article Monday described the state\'s finding that the 2019 county survey was altered as final. It is a preliminary finding.', 'Dr. Ines Albright, DEQ|Preliminary. Third word of our release. I put it third so nobody could miss it.'],
        ['q2', '', 'An article Monday stated as fact that the 2019 county survey was altered. That is the finding of a preliminary review by the state Department of Environmental Quality.'],
        ['q3', 'k1', 'An article Monday about the state\'s survey review omitted that the review did not determine who redrew the line.', 'Wade Ostler|Three people used that computer. Your story made it sound like one.'],
        ['s1', 'k1', 'An article Monday about the state\'s survey review omitted the response of Arno Pike, who said through a lawyer that he never touched a survey.'],
        ['s2', 'k1', 'An article Monday about the state\'s survey review omitted the response of Kettle Valley Fiber, which said it had no role in drawing any county line.'],
        ['q6', 'f1', 'An article Monday said the state review restores the 1988 line as the legal boundary but omitted that it does so only until the county completes a new survey.'],
        ['', 'h.1', 'A headline Monday said Arno Pike altered the 2019 survey. The state review did not determine who redrew the line.']],
      h: ['Preliminary Review Finds Survey Was Altered', 'Pike Altered Survey, State Finds', 'State\'s Preliminary Review Finds the 2019 River Survey Was Altered in County Office'],
      brief: [['Publisher.', 'Riverbend Media named Glen Farrow publisher of the Ledger-Dispatch, effective July 1.'], ['Fireworks.', 'The city will decide Tuesday whether to hold its fireworks.']] },

    { id: 'l07', part: 5, date: '2027-06-29', over: 9, by: 'Gus Ferrante and June Tamaki', slugline: 'the articles about the fireworks and the new publisher',
      pre: [['Harriet', 'Two stories, Slot. One is about me leaving, so make it the short one.']],
      text: `Oriel will not hold its Fourth of July fireworks this year{q1|, because the Route 9 bridge, the usual viewing spot, is closed for repairs~}, the city said Monday.
{f1|The city will hold a band concert at Riverside Park instead{c1|, and the Oriel High band will play the 1812 Overture with a recording of cannons}.}
{c2|"Nobody is canceling the Fourth," said Mayor Bev Tolliver. "We're just turning it down."}
##
Glen Farrow, 47, a regional editor for Riverbend Media, will become publisher of the Ledger-Dispatch on Thursday{q2|, the first since 1889 not named Lind}.
{f2|Harriet Lind, 71, the publisher since 1991, will retire.} {s1|Mr. Farrow said Riverbend would "keep the corrections column on page 2, where it belongs."} {q3|He did not say whether the paper would keep its night copy desk.}
{c3|Ms. Lind said she would spend her retirement "reading the paper, which I have never once had time to do."}`,
      p: 'q1 q, f1 f1, c1 c1, c2 c2, q2 c1, f2 f2, s1 f1, q3 q, c3 c2',
      r: [['q1', '', 'An article Tuesday said Oriel had canceled its fireworks without saying why. The usual viewing spot, the Route 9 bridge, is closed for repairs.', 'Ken Ota, County Engineering|People think the fireworks were canceled because of the mill. It was my bridge. Again.'],
        ['q3', 's1', 'An article Tuesday about the new publisher of the Ledger-Dispatch, Glen Farrow, omitted that he did not say whether the paper would keep its night copy desk.', 'Lew Pardo, copy desk|You cut the line about us. I\'d have cut it too. That\'s the problem.'],
        ['', 'h.1', 'A headline Tuesday said the city canceled the Fourth of July. It canceled the fireworks; a band concert will be held at Riverside Park.'],
        ['', 'b.1', 'A headline Tuesday said Riverbend Media fired the Ledger-Dispatch publisher, Harriet Lind. She is retiring.']],
      h: ['No Fireworks This Year; Concert Instead', 'City Cancels the Fourth', 'Bridge Closure Ends Fireworks This Year, and a Band Concert Takes Their Place'],
      b: ['Farrow to Succeed Lind as Publisher', 'Riverbend Ousts Lind', 'Glen Farrow of Riverbend Media Will Succeed Harriet Lind as Publisher Thursday'],
      brief: [['Easement.', 'Council members say they have the votes to amend the mill easement.'], ['Heat.', '96 degrees. It was.']] },

    { id: 'l08', part: 5, date: '2027-06-30', over: 10, by: 'Marty Kowal', slugline: 'the article about the last game at Riverside Field', pic: 'soccer', caption: 'Oriel FC and Lakeport United shake hands at Riverside Field on Tuesday.',
      pre: [['Marty', 'Exhibition game, Oriel FC against Lakeport. Same referee! Again! He says he\'s retiring. I said, us too, kind of. Slot, one more sports page. Make it sing.']],
      text: `Oriel FC and Lakeport United played to a 1-1 draw Tuesday night in an exhibition game at Riverside Field{q1| that the clubs played to raise money for the Lowlands flood fund}.
{f1|The game raised $6,240{c1|, most of it in a bucket passed by Agnieszka Wrobel, who said she had been asked because "no one says no to a bucket from me."}}
{s1|Teo Brandao scored for Oriel in the 30th minute with a header{q2| that the referee, Paul Dimmick, allowed after consulting both linesmen}.}
{f2|Lakeport's Owen Rask tied it in the 70th minute{c2| and then, this time, kept his shirt on}.}
{s2|It was Mr. Dimmick's last game.} {c3|He has refereed in the Kettle Valley League for 29 years. At the final whistle, both teams lifted him onto their shoulders, and then, after some discussion, put him down.}
{c4|"I want it written down that I got the header right," Mr. Dimmick said. It is written down.}
{f3|The league season resumes in September.}`,
      p: 'q1 q, f1 f1, c1 c2, s1 f1, q2 q, f2 f1, c2 c1, s2 f1, c3 c2, c4 c2, f3 f1',
      r: [['q1', '', 'An article Wednesday about the Oriel FC exhibition game omitted that it was played to raise money for the Lowlands flood fund.'],
        ['q2', 's1', 'An article Wednesday about the Oriel FC exhibition game omitted that the referee, Paul Dimmick, allowed Teo Brandao\'s header after consulting both linesmen.', 'Paul Dimmick, retired|I consulted. I consulted both of them. After 29 years I would like credit for consulting.'],
        ['', 'h.1', 'A headline Wednesday said a referee robbed Oriel FC in its last game. The game was a 1-1 exhibition, and the referee allowed Oriel\'s goal.']],
      h: ['Oriel FC, Lakeport Draw for Flood Fund', 'Ref Robs Oriel Again', 'Brandao Header Counts This Time as Oriel FC and Lakeport Draw for Flood Fund'],
      brief: [['Tomorrow.', 'The Ledger-Dispatch\'s last edition under the Lind family is Thursday.'], ['Fireworks.', 'Concert at 8 p.m., Riverside Park.']],
      post: [['Lew', 'Last night, Slot. Tomorrow\'s front is yours, all of it. Harriet says one story, the whole season, as long as it fits. Everything you kept since March is in the archive. Everything you cut is not.']] },

    { id: 'l09', part: 5, date: '2027-07-01', over: 11, by: 'June Tamaki and Gus Ferrante', slugline: 'the article about the river line', pic: 'press', caption: 'The Ledger-Dispatch press hall, the night of June 30.',
      pre: [['Harriet', 'Last one, Slot. Write it from the archive. If we didn\'t print it then, we can\'t print it now. That\'s the rule. It was always the rule.'], ['Ray', 'Press is warm. Take your time. Not that much time.']],
      vary: {
        north: ['{v1|In March, a state report found the north intake\'s protection zone "drawn closer to the river than the 1988 map shows."}', '{v1|When the city first had reason to doubt the north intake\'s protection zone has never been made clear.}'],
        gate: ['{v2|Ms. Szabo was last seen in February driving out the mill\'s east gate, the one closest to the north intake.}', '{v2|Ms. Szabo was last seen in February.}'],
        outfall: ['{v3|The expansion needed a new outfall pipe that, as first drawn, ran past the north intake.}', '{v3|The expansion needed a new pipe along the riverbank.}'],
        valve: ['{v4|Night-shift workers wrote in April that they were sometimes told to open "the bypass valve."}', '{v4|Questions were later raised about how the mill handled its wastewater.}'],
        mondays: ['{v5|The solvent showed up only on Mondays, after Sunday nights.}', '{v5|The solvent showed up in some samples.}'],
        map88: ['{v6|Walter Gerrity\'s 1988 map put the line 200 feet farther from the intake than the 2019 survey.}', '{v6|An older map turned up that differed from the 2019 survey.}'],
        szaboline: ['{v7|A leaked 2019 memo described a plan for "moving the Szabo line."}', '{v7|There were reports that the line had been discussed inside the mill.}'],
        signed: ['{v8|The 2019 survey files were signed out of the county annex two days before she vanished, and the annex burned in May.}', '{v8|Some county records were lost in a fire in May.}']
      },
      text: `For four months, Oriel's newspaper and Oriel's river told the same story in pieces. This is what the Ledger-Dispatch printed, in order, and what it means.
{f1|In February, the county surveyor, Dorothea Szabo, disappeared.} @gate@
@north@
{f2|In April, Kettle Valley Fiber announced a $210 million expansion{c1| that it said would add up to 140 jobs over five years}.} @outfall@
@valve@ @mondays@
@map88@ @szaboline@ @signed@
{f3|On Sunday, a preliminary state review found that the 2019 survey had been altered after Ms. Szabo refused to sign it{q1|, though it did not say by whom}.}
{s1|Ms. Szabo says she kept her notes and waited until the paper "began fixing what it got wrong without being made to."}
{c2|She is due back at work Aug. 1. The Duchess has been cleaned. The cat is fat.}
{c3|This is the last edition of the Ledger-Dispatch published by the Lind family, which bought it in 1889. The corrections column is on page 2. It will be there tomorrow.}`,
      p: 'f1 f2, v1 f2, v2 f1, f2 f1, c1 c1, v3 f2, v4 f2, v5 f1, v6 f2, v7 f2, v8 f1, f3 f2, q1 q, s1 c2, c2 c2, c3 f2',
      r: [['q1', 'f3', 'An article Thursday said a state review found the 2019 survey had been altered but omitted that the review did not say by whom.'],
        ['', 'h.1', 'A headline Thursday said the mill moved the river line. A preliminary state review found the 2019 survey was altered; it did not say by whom.']],
      h: ['The River Line', 'The Mill Moved the River Line', 'How a Survey Line, a Missing Surveyor and a Mill Came Together on the Kettle'],
      brief: [['Concert.', 'About 2,000 people heard the 1812 Overture at Riverside Park.'], ['Thank you.', 'From all of us, since 1889.']] }
  ];
  S.stories = [].concat(P1, P2, P3, P4, P5);
  (typeof module === 'object' && module.exports ? module.exports = S : window.__lasteditionStories = S);
})();
