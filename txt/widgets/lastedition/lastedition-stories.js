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
  S.clues = {};
  S.letters = { dry: [], warm: [], cross: [] };
  S.endings = {};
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
  S.stories = [].concat(P1, P2);
  (typeof module === 'object' && module.exports ? module.exports = S : window.__lasteditionStories = S);
})();
