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
  const P1 = [
 {
  "id": "m01",
  "part": 1,
  "date": "2027-03-02",
  "over": 4,
  "by": "Gus Ferrante",
  "pic": "fire",
  "caption": "Firefighters on the roof of 214 Elm Street on Monday morning.",
  "text": "A fire gutted a vacant three-story building on Elm Street early Monday{c1|, sending a column of black smoke over the river that could be seen from the Route 9 bridge}.\nNo one was hurt. {s1|Two firefighters were taken to Kettle Valley Hospital{q1| as a precaution and released within the hour}.}\nFire Chief Ann Mulvey said the fire {q2|appeared to have }started in a basement storage room{c2| that once held shoe leather}. {f1|The cause is under investigation.}\nFirefighters from three companies fought the blaze for two hours{c3|, working from ladder trucks on Elm and from the roof of the laundromat next door}. Elm Street was closed between Fourth and Sixth streets until noon.\n{c4|Neighbors in coats over their pajamas watched from the steps of St. Casimir's Church. \"It went up like a matchbook,\" said Irene Wojcik, 79, who has lived across the street since 1971.}\n{f2|The building's owner, Brandt Holdings of Mercer, bought it at a county tax auction in January.} {c5|A company spokeswoman said it was \"assessing the situation.\"}\n{c6|For 61 years the ground floor was Palumbo's Shoe Repair, which closed in 2019.} {c7|Sal Palumbo, reached by telephone in Sarasota, Fla., said: \"I left the radio on in there in 1961 and never turned it off. Maybe that was it.\"{q5| He was joking, he said. The building has had no electricity since 2020.}}",
  "p": "c1 c2, s1 f2, q1 q, q2 q, c2 c1, f1 f1, c3 c1, c4 c2, f2 f1, c5 c1, c6 c1, c7 c2, q5 q",
  "r": [
   [
    "q1",
    "s1",
    "An article Tuesday about the Elm Street fire said two firefighters were taken to the hospital. They went as a precaution and were released within the hour.",
    "Capt. Joe Kuzma, Engine 2|Tell your readers I am fine. My mother has called four times."
   ],
   [
    "q2",
    "",
    "An article Tuesday said the Elm Street fire started in a basement storage room. Fire Chief Ann Mulvey said it appeared to have started there. The cause has not been determined."
   ],
   [
    "q5",
    "c7",
    "An article Tuesday quoted Sal Palumbo as suggesting that a radio he left on in 1961 caused the Elm Street fire. Mr. Palumbo was joking. The building has had no electricity since 2020.",
    "Sal Palumbo, Sarasota, Fla.|My radio is a Zenith and it is innocent."
   ],
   [
    "c6",
    "c7",
    "An article Tuesday quoted Sal Palumbo about the Elm Street building without saying who he is. Mr. Palumbo ran a shoe repair shop there for 61 years."
   ],
   [
    "",
    "h.1",
    "A headline Tuesday said a radio was blamed for the Elm Street fire. No one has blamed the radio. The cause is under investigation."
   ]
  ],
  "h": [
   "Fire Guts Vacant Building on Elm Street",
   "Old Radio Blamed in Elm Street Blaze",
   "Three-Alarm Blaze Destroys Long-Vacant Elm Street Landmark"
  ]
 },
 {
  "id": "m02",
  "part": 1,
  "date": "2027-03-03",
  "over": 5,
  "by": "June Tamaki",
  "text": "The Oriel City Council voted 5-2 on Tuesday to raise water rates by 4 percent{q1| for households that use more than 6,000 gallons a month}{f1|, the first increase since 2021}.\n{f2|Most households will see no change{q2|, according to the city's estimate}.} About one in five homes uses more than 6,000 gallons{c2|, mostly those with lawns, pools or teenagers}.\n{f3|The money will pay for a new filter at the north intake, which Water Superintendent Hollis Grant called \"overdue, not urgent.\"}\n{s1|Council members Arno Pike and Rosa Ybarra voted no{q3|, for opposite reasons}.} {s2|Mr. Pike said the city should \"trim the payroll before it trims the public's wallet.\"} {s3|Ms. Ybarra said 4 percent was too little to fix \"pipes older than my grandmother.\"}\n{c3|The meeting ran three hours and 40 minutes. For the last hour the council debated whether the new rate schedule should be printed on blue paper or white. It will be white.}\nThe new rates take effect July 1.{c4| Residents can see their monthly use on the back of their bills, in a box most people have never noticed.}\n{f4|Mayor Bev Tolliver, who votes only to break ties, said she supported the increase.}",
  "p": "q1 q, f1 f1, f2 f2, q2 q, c2 c1, f3 f2, s1 f2, q3 q, s2 f1, s3 f1, c3 c2, c4 c1, f4 f1",
  "r": [
   [
    "q1",
    "",
    "An article Wednesday said the City Council raised water rates by 4 percent. The increase applies only to households that use more than 6,000 gallons a month, about one in five."
   ],
   [
    "s3",
    "s2",
    "An article Wednesday implied that Council member Rosa Ybarra voted against the water rate increase because it was too costly. She voted against it because it was too small.",
    "Rosa Ybarra, Ward 3|I voted no because 4 percent buys about nine feet of pipe. Please say so."
   ],
   [
    "",
    "h.1",
    "A headline Wednesday said water bills would rise 4 percent for everyone. Only households using more than 6,000 gallons a month will pay more."
   ]
  ],
  "h": [
   "Council Raises Water Rates for Heavy Users",
   "Water Bills to Rise 4% for Everyone",
   "Split Council Approves Overdue but Not Urgent Filter for North Intake"
  ]
 }
];
  S.stories = [].concat(P1);
  (typeof module === 'object' && module.exports ? module.exports = S : window.__lasteditionStories = S);
})();
