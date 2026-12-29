/* Map Table — the ready-made maps. Each one is a small adventure: rooms with notes for the keeper,
 * secrets, traps and creatures. Drawn in letters (see fromMap in maptable.js):
 *   ' ' rock  # wall  . floor  , rubble  ~ water  = planks  " grass  T tree  + door  / open door  S secret door
 *   < > stairs  ^ trap  0 pillar  & chest  * fire  % table  _ bed  ! statue  o barrel  | shelf  $ well  x crate
 *   1–9 A–F room labels  @ the party  other small letters: the map's creatures (who)
 * who: letter → [name, kind, face (0 person, 1 beast, 2 undead, 3 ooze, 4 bug, 5 reptile, 6 fiend), hp, color, one of a kind, size, hidden, note]
 */
(function () {
  'use strict';
  const MAPS = [
    {
      id: 'herring', name: 'The Pickled Herring', style: 'ink', pad: '"', ground: '.',
      blurb: 'A harbor tavern where the beer has started to taste of salt. The brewer went down for a cask two days ago.',
      map: `
""""""""""""""""""""""""""""""""""""""""""
"T"""""""""""""""""""""""""""""""""""T""""
""""#####################"""""""""""""""""
""""#.|..|..#...*...|...#"""""T"""""""""""
""""#..4....#.....3.....#""""""""""""""T""
""""#.%..%..#..o....o.x.#"""""""""""""""""
""""###+#####%%%.######+#"""#############"
""""#.......#k..2..#..7.#"""#.........$.#"
""""#.%...%.#......#..>.#"""#..o....6...#"
""""#.......+......#+####"""/...........#"
""""#..1....#......#..5.#"""#..x....x.n.#"
""""#.p..%..###+####.|..#"""#############"
""""#*....p.......%.....#"""""""""""""""""
""""#.%.....p..%....%...#"""""""T"""""""""
""""##########/##########"""""""""""""""""
"""""""""""""".""""""""""""""""""""""""""""
"""""""T""""@@@@""""""""""""""T"""""""""""
""""""""""""""""""""""""""""""""""""""""""`,
      rooms: {
        1: ['Common room', 'Low beams, a fire that smokes when the wind is east. Fishermen at the tables go quiet when strangers come in, then loud again to show they were not listening. Old Fenn by the fire will trade gossip for a pie: "Dace sang going down. He did not sing coming back, because he did not come back."'],
        2: ['The bar', 'Mother Gall runs it with a ladle she uses as a gavel. She offers 20 silver to fetch Dace, 30 if he is "in one piece, or close". The ale really does taste of salt. Anyone who tastes it carefully (DC 12 Wis): it is seawater, not spoiled beer.'],
        3: ['Kitchen', 'A pot of chowder, a cat on the table, and a hatch in the floor that is nailed shut from above. Fresh nails. Gall says she did it "after the noises". Under the cutting board: Dace\u2019s spare key to the cellar door.'],
        4: ['The snug', 'A private room with a curtain. Two smugglers, Hesk and Moll, are pretending to play dice. They know there is an old tunnel under the cellar and want nobody to find it. A bribe of 10 gold buys silence; a good lie buys an alliance.'],
        5: ['Pantry', 'Sacks of onions, a wheel of cheese with bite marks too small for a dog. A crate marked "SALT, DO NOT" has the rest of its label scraped away.'],
        6: ['Stable yard', 'Tobin, the stable boy, saw a "wet man" walk out of the cellar door at midnight and into the sea. He is scared and will only talk to whoever feeds his horse first.'],
        7: ['Cellar stair', 'A narrow door with a heavy lock (DC 15 to pick, or the key from the kitchen). Wet footprints come up the steps. None go down.']
      },
      who: { k: ['Mother Gall', 'npc', 0, 18, 2, 1], p: ['Fisher', 'npc', 0, 6, 11], n: ['Tobin', 'npc', 0, 4, 9, 1] }
    },
    {
      id: 'undercellar', name: 'Under the Herring', style: 'stone',
      blurb: 'The tavern cellar, its casks, and the smugglers\u2019 tunnel nobody admits to.',
      map: `
                                      
 ##############          ########     
 #<....o.o.o..#          #..|...#     
 #......1.....#          #...6..#     
 #.o.o......o.#          #.&....#     
 #.....##+#####          ###S####     
 #.o.o.#..2..#             #.#        
 #######.....###############.#        
       #..^..+.......4......,#        
       ###+###.##########,,,.#        
         #.#  .#       #,,5,,#        
         #.#  .#       #,c,,,#        
       ###+###.#       ###+###        
       #..3..#.#         #.#          
       #.._..#.###########.#          
       #..%..#.......^.....#          
       #######.#####+#######          
             #.#   #.s...#            
             #.#   #..7..~~~~~        
             #.....#...s.~~~>~        
             #######~~~~~~~~~~        
                                      `,
      rooms: {
        1: ['Cask cellar', 'Forty casks, and every one has a tiny hole drilled near the bottom: the salt comes in through the floor drain, which gurgles. One cask is heavier and knocks back when knocked. Inside: Dace the brewer, hiding, cold, furious, and alive. He will not leave without "the good cask" (it weighs 200 pounds).'],
        2: ['Brewing room', 'Copper kettles gone green. The drain in the middle breathes out a smell of low tide. A ledger here lists deliveries "to the Ladies below" every new moon: one cask of the best, paid in pearls.'],
        3: ['Dace\u2019s cot', 'Where the brewer sleeps when the beer needs watching. A letter from someone signing as "the Third Sister": "Your beer is sweet. Ours is not. Trade or we take."'],
        4: ['Smugglers\u2019 tunnel', 'Older than the tavern. Hooks in the ceiling for lanterns, a rope along the wall, chalk arrows that point toward the sea. Two of the arrows point the wrong way: a joke, or a warning.'],
        5: ['Collapse', 'The ceiling came down here last spring. Loose rubble everywhere: difficult ground. A loud noise brings more down (DC 13 Dex, 2d6).'],
        6: ['Smugglers\u2019 store', 'Behind a secret door (DC 14 Investigation, or Hesk shows it). Brandy, lace, a chest with 60 gold and a brass spyglass. The smugglers will want it back.'],
        7: ['Sea door', 'The tunnel ends in a cave mouth half under water. The stair goes down into the dark water. Something has been dragging seaweed up the steps.']
      },
      who: { s: ['Drowned sailor', 'mon', 2, 22, 8], c: ['Crab swarm', 'mon', 4, 12, 7, 1] },
      traps: ['Loose step: whoever is first falls 10 feet onto rubble (DC 12 Dex, 1d6) and wakes the drowned.', 'Smugglers\u2019 tripwire: a bell rings far off in the store.']
    },
    {
      id: 'cistern', name: 'The Drowned Cistern', style: 'stone',
      blurb: 'Below the harbor, an old cistern where three sisters keep a court of the drowned.',
      map: `
                                              
      ~~~~~~                                  
     ~~~<~~~~~                                
    ~~~....~~~       ,,,,,                    
     ~~..1..~~,,,,,,,,..,,,,                  
      ~~....,,         ,..,,                  
        ,..,           ,.6.,                  
        ,..,           ,...,                  
       ,,..,,,       ,,..&.,                  
      ,,..2..,,,,,,,,,,..,,                   
      ,.w~~~..........,,                      
      ,..~~~~w.^..,,                          
      ,,..~~..,,  ,,                          
       ,,....,,    ,.,                        
         ,..,      ,.,,,,,,,                  
         ,..,      ,...3....,,,,              
       ,,,..,,,    ,,......~~~~,              
      ,,.....,,,    ,,.h~~~~~~~~,             
      ,..4..,,,,,,,,,...~~~!~~~~~,            
      ,,....,       ,,..~~~~~~~~,             
       ,,..,,        ,,...~~~~,,              
        ,..,          ,,.....,                
       ,,..,,          ,,.5.,                 
       ,....,           ,...,                 
       ,.._.,            ,..,                 
       ,,,,,,            ,,,                  
                                              `,
      rooms: {
        1: ['Landing', 'The stair from the sea door ends on a shelf of wet rock. The water is waist deep and so cold it aches. Carved into the wall: a tally of moons, and three crowns.'],
        2: ['Pool of mirrors', 'The black water reflects lights that are not there. Anyone who looks for long (DC 12 Wis) sees themselves drowned, and is frightened for a minute. Two drowned sailors stand in the pool, waiting for an order.'],
        3: ['The Sisters\u2019 court', 'A statue of a woman with a fish\u2019s tail rises from the pool. On her lap sits the First Sister, a sea hag who speaks politely and lies only about numbers. She wants the tavern\u2019s beer forever and will trade the brewer\u2019s life for it. She knows nothing about the "Third Sister": that one is new, and the other two are worried.'],
        4: ['Sleeping ledge', 'Seaweed beds. The Second Sister sleeps here in a nest of stolen nets. If woken she screams, and the pool rises a foot.'],
        5: ['The deep end', 'A crack in the floor leads to the open sea. Barnacles grow on a bed frame. This is where the Third Sister was born last month: from the salt in the tavern\u2019s drain. She is a small, angry thing of brine and wants a name more than anything.'],
        6: ['Hoard', 'A chest of sodden treasure: 240 silver, a pearl necklace (100 gold), and a brass key with the Pickled Herring\u2019s crest. Mother Gall\u2019s great-grandmother made a deal here. The key opens a box Gall does not know she has.']
      },
      who: { h: ['First Sister', 'mon', 6, 52, 5, 1], w: ['Drowned sailor', 'mon', 2, 22, 8] },
      traps: ['A sinkhole under the water: DC 13 Str or be pulled under for a round (1d6 cold).']
    },
    {
      id: 'tollhouse', name: 'The Tollhouse at Crane Ford', style: 'ink', day: 1, pad: '"', ground: '"',
      blurb: 'A river crossing where the toll went up last week, and the tollkeeper went missing.',
      map: `
""""T"T""""""""""""""~~~~""""""""""""""""""""T"T"
""T"TT"""""""T"""""""~~~~"""""""""TT""""""""TTT""
"T"""""""""""""""""""~~~~""""""""""TTT"""""""T"T"
"""""""""""""#######"~~~~""""""""""""T"""""""""""
""""""""""""""#..|.#"~~~~""""""""""""""""""""T"""
"..........."#.2._#"~~~~""""""""""""""""""""""""""
"@.........."""#...#"~~~~"""""""""""""""""""""""""
"@..........###+###~~~~~~""""""""""""""""""""""""
""""""..b....1......====....................."""""
"""""""....b........====..........3.........""""""
"""""""""""....""""~~~~~~"""""""""""""""""""""""""
"""""""""""..."""""~~~~~""""""""""""T"T""""""""""
""T""""""""..""""""~~~~""""""""""""TTTT""""""""""
"""T"""""""."""""""~~~~"""""""""""TT"TTT"""""""""
"""""""""".."""""""~~~~""""""""""TT"5"TTc""""""""
"""""""""..""""""""~~~~"""""""""""TT*TT""""""""""
""T"""""..4.""""""""~~~~""""""""""""TTT""""""""""
"""""""".!.."""""""~~~~""""""""""""""""""""""""""
"""""""""..""""""""~~~~""""""""""""""""""""""""""
""""""""""""""""""""~~~~~""""""""""""""""""""""""
""T""""""""""""""""""~~~~~""""""""""""""""T"""T""
"""TT"""""""""""""""""~~~~~""""""""""""""""TTT"""
"""""""""""""""""""""""~~~~""""""""""""""""""""""`,
      rooms: {
        1: ['The toll gate', 'A barrier pole across the road and a sign: TOLL 1 SILVER, crossed out, 1 GOLD, crossed out, YOUR BOOTS. Two "toll wardens" with brand-new badges wait here: bandits, who found the badges in the tollhouse. They are polite until someone refuses.'],
        2: ['The tollhouse', 'One room, a cot, a strongbox (empty, pried open), and the tollkeeper\u2019s journal. Last entry: "Crane came again. It speaks now. It wants the river back." A crossbow hangs over the door, still loaded.'],
        3: ['The far road', 'Wheel ruts, a dropped glove, and a heron feather as long as an arm.'],
        4: ['The old shrine', 'A moss-green statue of a crane with a woman\u2019s face. Offerings: fish bones, river stones, and a fresh copper coin. Whoever leaves a real gift (a song counts) hears a voice: "The keeper is with me. He took more than toll."'],
        5: ['The crane\u2019s nest', 'Deep in the wood, a nest of willow branches the size of a cart. The tollkeeper, Orrin Vash, sits in it, tied with reeds, ashamed: he raised the toll to pay a gambling debt and fished the shrine\u2019s pool empty. The Crane, a river spirit, will let him go if the toll returns to one silver and the fish come back. She is not interested in fighting. She is interested in being right.']
      },
      who: { b: ['Toll warden', 'mon', 0, 11, 1], c: ['The Crane', 'npc', 5, 45, 8, 1, 2] }
    },
    {
      id: 'ossuary', name: 'Saint Ottilie\u2019s Ossuary', style: 'stone',
      blurb: 'A crypt under a hill chapel where the bones were sorted with love, and someone has been unsorting them.',
      map: `
                                         
   #########                             
   #<..1..!#           ##########        
   #.......#           #|.|..|.|#        
   #...@@..#           #...6....#        
   ####+####           #........#        
      #.#              ####+#####
 ######.##########        #.#             
 #..............0.#########.#######      
 #.0..0..0..0...^......+......+..7#      
 #......2.......0.###########.#b.!#      
 #.0..0..0..0.....#         #.#####      
 #................#         #.#          
 #######+##########    ######+######     
       #.#             #..k.....k..#     
 #######.######        #.0.0.0.0.0.#     
 #...........#         #.....4.....#     
 #.!..3...!..S.........+.0.0.0.0.0.#     
 #...........#         #....k......#     
 #############         ######+######     
                            #.#          
                       ######+####       
                       #..o.5....#       
                       #..&.!.&..#       
                       ###########       
                                         `,
      rooms: {
        1: ['The stair down', 'The chapel above is locked; the key was under the mat, which says something about the village. A painted sign: "Walk softly. Count nothing."'],
        2: ['Hall of skulls', 'Thousands of skulls set into the walls in patterns: stars, ships, a smiling face. Someone has pried out a whole row and stacked them on the floor, by size. The pressure plate by the far pillar sets the skulls chattering: everyone within hears their own name.'],
        3: ['The quiet chapel', 'Three statues of Saint Ottilie with her lantern. One lantern is real and still burns, with no oil. Behind the east wall, a secret door (DC 15): the statue\u2019s lantern hand points at it.'],
        4: ['Long gallery', 'Bones in niches, each with a name card. Skeletons stand up as the party passes, look at them, and lie back down. Only if someone takes a bone do they stay up. Then all of them do.'],
        5: ['Ottilie\u2019s tomb', 'The saint\u2019s coffin, open and empty. Two chests of offerings: 300 copper, a silver lantern (it never goes out). The saint herself walks the crypt as a bone-white figure with a lantern, sorting the bones that the gravedigger\u2019s boy unsorts every night for spite. She asks the party to bring him to her. She means for a talk. He does not believe that.'],
        6: ['Bone library', 'Shelves of finger bones, labeled. A ledger records every soul in the crypt and the year they came. The last line is in a child\u2019s hand: "ME, NEXT."'],
        7: ['The boy\u2019s hideout', 'Pell, eleven, the gravedigger\u2019s son, hides here with a stolen candle and a pile of mixed-up bones. He thinks the saint wants to put him on a shelf. He wants his mother, who is on one.']
      },
      who: { k: ['Skeleton', 'mon', 2, 13, 11], o: ['Saint Ottilie', 'npc', 2, 66, 2, 1, 1, 1, 'Appears only when someone lights a candle in room 3.'], b: ['Pell', 'npc', 0, 4, 9, 1] },
      traps: ['Chattering skulls: DC 12 Wis or frightened for one minute.']
    },
    {
      id: 'margery', name: 'The Wreck of the Margery Ann', style: 'blue', day: 1, pad: '~', ground: '=',
      blurb: 'A merchant ship run aground on a sandbar with all her cargo and none of her crew.',
      map: `
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
~~~~~~~~#####################~~~~~~~~~~~~~~~~~~
~~~~~~###==&===#====o=o=====######~~~~~~~~~~~~~
~~~~~##==%=====#========x=========####~~~~~~~~~
~~~~##==_=1====+=o=====0=====2===x===###~~~~~~~
~~~~##=========#====>b========x==0===3=####~~~~
~~~~##==|======#=x======0============ow=w=##~~~
~~~~~##========#===o==5===o=====x=====#####~~~~
~~~~~~###======#====x========o====####~~~~~~~~~
~~~~~~~~###############/###########~~~~~~~~~~~~
~~~~~~~~~~~~~~~~~~~~~~~=~~~~~~~~~~~~~~~~~~~~~~~
~~~~~~~~~~~~~~~~~~~~~~~=~~~~~~~~~~~~~~~~~~~~~~~
~~~~~~~~~~~~~~~~~,,,,,,=,,,,,~~~~~~~~~~~~~~~~~~
~~~~~~~~~~~~~~,,,,,,,,,4,,,,,,,,~~~~~~~~~~~~~~~
~~~~~~~~~~~~~,,,,,,,,@@@@,,,,,,,,~~~~~~~~~~~~~~
~~~~~~~~~~~~~~~,,,,,,,,,,,,,,,,~~~~~~~~~~~~~~~~
~~~~~~~~~~~~~~~~~~~,,,,,,,,~~~~~~~~~~~~~~~~~~~~
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~`,
      rooms: {
        1: ['Captain\u2019s cabin', 'The log is open on the table. Last entry: "We sold the bell. Bosun says that was the mistake." The captain\u2019s bunk has a false bottom (DC 13): a second log, with prices for "passengers" who are not on the manifest.'],
        2: ['Main deck', 'Cargo lashed under tarps: crates of oranges, rolls of wool, and twelve barrels that slosh. Gulls watch from the rigging. Everything is wet, and in the middle of the deck the boards are warm.'],
        3: ['Forecastle', 'The crew\u2019s hammocks are full of seaweed shaped like sleeping men. When the tide turns, they sit up. They do not attack; they try to get back to work, and grow angry at anyone in the way.'],
        5: ['Hatch to the hold', 'The hatch is swollen shut and someone has chalked a bell on it, crossed out. Below, the hold is knee-deep in seawater and the cargo knocks against the hull with the swell, almost in rhythm, like someone knocking to be let out.'],
        4: ['The sandbar', 'The party\u2019s rowboat is pulled up here. The tide comes in at sunset: in four hours the bar is under water, and so is the way back.']
      },
      who: { w: ['Kelp sailor', 'mon', 3, 18, 4], b: ['The Bosun', 'mon', 2, 45, 7, 1, 1, 1, 'Hides in the hold below the hatch; comes up when the bell is mentioned.'] }
    },
    {
      id: 'hollin', name: 'Goblin Market Under Hollin Hill', style: 'ink',
      blurb: 'Once a month the goblins of Hollin Hill open their market to anyone with something strange to sell.',
      map: `
                                              
  ,,,,,,,,,                ,,,,,,,,,,,        
 ,,.......,,,          ,,,,,....%....,,       
 ,..1...@@..,,,,,,,,,,,,..2..o..%..x..,,      
 ,.......@@.,..........,,......g.....,        
 ,,,.......,,,,,,,,,,,..,,,,......g..,,       
   ,,,,,,,,,        ,,..,  ,,,,,,....,,,      
                    ,4.,      ,,,,....,       
                ,,,,,..,,,,,     ,,..,,       
              ,,......^.....,,,  ,..,         
             ,,..%..g...%.....,,,,..,         
             ,..*....3....%.g......,          
             ,,...%.....g.....%..,,           
              ,,,.........%...,,,             
                 ,,,,,..,,,,,,                
                     ,..,                     
          ,,,,,,,,,,,,..,,,,,,,,,,,           
         ,,....5..........x..6...,,           
          ,,..o.o.,,,,,,,,,...&...,           
           ,,,,,,,       ,,..m..,,            
                          ,,,,,,              
                                              `,
      rooms: {
        1: ['The front gate', 'A crack in the hill with a lantern on a pole. A goblin in a top hat (Skimble, the doorwarden) charges one secret to enter: a real one. Lies make his hat smoke. He writes each secret in a little book and sells them later.'],
        2: ['Stall row', 'Goblins sell eyes in jars (they blink), left boots, a bottled storm, maps to places that move. Prices are in odd things: a lock of hair, a memory of a birthday, a tooth (not your own). Bargaining is expected; walking away is an insult worth a duel of riddles.'],
        3: ['The market floor', 'Tables, music on bone flutes, roast mushrooms. Goblins everywhere. Anyone caught stealing is not attacked: they are auctioned. In the middle, the fire never needs wood.'],
        4: ['The crooked passage', 'Goblin children run their own toll here: one button each, or a song. They keep the buttons in a jar and will trade the whole jar for a real coin, which they think is a very large button.'],
        5: ['The Weigher\u2019s booth', 'Old Grandmother Nitch weighs things that cannot be weighed: guilt, luck, a name. She will buy a year of someone\u2019s life for a true answer to any one question. She always answers honestly. She never says the year whose.'],
        6: ['Back room', 'A mimic pretends to be the market\u2019s strongbox. It has eaten three thieves and is lonely. It will trade the contents of its stomach (90 gold, a silver dagger, a thief\u2019s glass eye) for a story it has not heard.']
      },
      who: { g: ['Goblin', 'npc', 0, 7, 4], m: ['Mimic', 'mon', 5, 58, 10, 1] },
      traps: ['A goblin "toll" net drops from the ceiling: DC 12 Dex or restrained until someone pays a button.']
    },
    {
      id: 'clockmaker', name: 'The Clockmaker\u2019s House', style: 'blue',
      blurb: 'A narrow town house where every clock is twelve minutes fast, and the clockmaker has not been seen for twelve days.',
      map: `
                                         
 ################################        
 #......#.......#|....|#........#        
 #..1...+...2...+..3...#...4....#        
 #.%..%.#.......#...!..#..&..x..#        
 #......#...%...#|....|#........#        
 ####/####/######+######+########        
 #..............................#        
 #...@@.....0.....5......0......#        
 #...@@.........................#        
 ####/#########+######S##########        
    #.....#.c........#.....#             
    #.6...#....7.....#..8..#             
    #.....#...%..%c..#..<..#             
    #######..........#######             
          ############                   
                                         `,
      rooms: {
        1: ['Front parlor', 'Doilies, a cold teapot, and eleven clocks all ticking together. The twelfth is missing from its hook. A visiting card on the tray: "Master Quill, we must talk about the commission. Do not make the bird."'],
        2: ['Dining room', 'Set for two. One chair is pulled out and its seat is marked with oil, as if someone heavy and metal sat there to eat nothing, politely.'],
        3: ['Workshop', 'Gears in labeled drawers, a lathe, plans for a mechanical songbird the size of a goose. In the margin: "It must not learn to want." The statue in the corner is a clockwork servant with its key removed. Wind it and it says "Ready" and nothing else.'],
        4: ['Store room', 'Crates of brass sheet, a chest of tools (fine, 50 gold). Four bird-shaped scorch marks on the floor, from tests.'],
        5: ['The long hall', 'A hallway the width of the house with portraits of clockmakers back seven generations. Their eyes are glass; they follow, and click. The pillars are pendulum housings: a pendulum swings through the hall every twelve seconds (DC 11 Dex or 2d6).'],
        6: ['Pantry', 'Food for one, untouched for a week. A note pinned with a fork: "I hid the key where it cannot hear it." (In the bread box, inside the bread.)'],
        7: ['Kitchen', 'The secret door to the cellar is behind the dresser (DC 14), where the ticking is loudest. Two clockwork servants are cleaning the same plate, over and over.'],
        8: ['Cellar stair', 'From below: birdsong, perfect and wrong. Master Quill is down there with the bird, which is finished. It learned to want. It wants him to keep making more of it.']
      },
      who: { c: ['Clockwork servant', 'mon', 6, 26, 2] },
      traps: []
    },
    {
      id: 'barrow', name: 'Beekeeper\u2019s Barrow', style: 'ink',
      blurb: 'An old grave mound where wild bees built their hive inside the dead king\u2019s ribs.',
      map: `
                                       
             #########                 
             #.b.....#                 
             #...6.b.#                 
             #..!&!..#                 
             ###+#####                 
               #.#                     
     ###########.###########           
     #.....#...........#.b..#          
     #..4..+.....5.....+..3.#          
     #.....#....,,,....#..b.#          
     #######.....^.....######          
           #.........#                 
           ####+######                 
              #.#                      
         ######+####                   
         #....2....#                   
         #..o...o..#                   
         #.........#                   
         ####+######                   
            #.#                        
   ,,,,,,,,,#.#,,,,,,,                 
  ,,"""""""",.,"""""""",               
  ,"""""""""1"""""""""""",             
  ,""""""""@@@@"""""""""",             
  ,,"""""""""""""""""""",,             
   ,,,,,,,,,,,,,,,,,,,,,               
                                       `,
      rooms: {
        1: ['The mound', 'A grassy hill with a stone door in its side, propped open with a beekeeper\u2019s smoker. Bees come and go. The village beekeeper, Hob Tarrant, went in to "talk to the queen" and sent his apprentice home.'],
        2: ['Antechamber', 'Grave goods: honey jars sealed for three hundred years and still good. The honey heals 1d4, and anyone who eats it dreams the king\u2019s last day.'],
        3: ['Wax room', 'The walls are covered in comb. Four giant bees guard it. They do not attack anyone who moves slowly and hums; they attack anyone with fire.'],
        4: ['Robber\u2019s end', 'A grave robber, long dead, still holding a sack: 40 gold and a bronze crown-band. His skeleton is covered in stings.'],
        5: ['The long chamber', 'Bones of warriors in a ring, swords crossed. In the middle, a pressure plate: stepping on it lowers a stone and lets in the swarm from above.'],
        6: ['The king\u2019s rest', 'The barrow king lies on a stone bed. His ribcage is a living hive and the queen bee sits where his heart was, as big as a cat. Hob is here, cross-legged, talking. The queen wants the hive moved to the village orchard, "where the dead king can hear children." The king, it seems, agrees. Hob needs help carrying it.']
      },
      who: { b: ['Giant bee', 'mon', 4, 9, 2] },
      traps: ['The swarm: 10-foot circle, 2d4 poison a round for three rounds unless smoked.']
    },
    {
      id: 'greve', name: 'The Salt Mine at Greve', style: 'stone',
      blurb: 'The miners struck something hollow at the bottom of the mine. Then they stopped coming up.',
      map: `
                                                
  #########                                     
  #<.1...|#                                     
  #..@@...#                                     
  #..@@..x#                                     
  ####/####                                     
     #.#         ,,,,,,,,                       
     #.###########......,,,,                    
     #......2......,,.,,.,..,,,                 
     #.###########.,,.m.4.m.,.,                 
     #.#         #.,.,......,,                  
     #.#         #.,,,,,.,,,,                   
   ###.###       #.#    ,.,                     
   #..3..#       #.#    ,.,,,,,,,,,             
   #.%.x.#       #.#    ,.........^.,           
   #.....#       #.#    ,,,,,,,,,,,.,           
   ##+####       #.#             ,.,            
    #.#          #.#        ,,,,,,.,,,,,        
    #..^.........#.#       ,,.........,,        
    #############..#      ,,.....5.....,,       
                #g.#      ,...m....m....,       
                #.6#      ,,....~~~.....,,      
                #..########.....~>~......,      
                #.........+.....~~~.....,,      
                ###########,,...........,       
                         ,,,,,,,,,,,,,,,,       `,
      rooms: {
        1: ['Lift head', 'The lift cage is at the bottom; its rope is cut clean. A ladder goes down beside it. The mine boss, Ilse Varro, waits up top with a lantern and a list of eleven names.'],
        2: ['Main gallery', 'Salt walls glitter in the light. Cart rails run through. Pickaxes lie where they were dropped, all pointing toward the deep end.'],
        3: ['Miners\u2019 rest', 'A table with eleven cups, still half full of tea. The tea is warm. It has been warm for four days.'],
        4: ['The salt cathedral', 'A cavern carved over a hundred years, with a salt altar the miners built for luck. The altar has been licked smooth. Two salt-crusted miners stand here, staring at nothing. They answer questions in each other\u2019s voices.'],
        5: ['The hollow', 'At the bottom of the mine, the miners broke into a pocket of black seawater that should not be here, 600 feet inland. The stair in the water goes down. The remaining miners are in the water up to their necks, calm, listening to something singing below. They can be pulled out (DC 13 Str each) and will be furious about it.'],
        6: ['Old workings', 'Collapsed tunnels from the first mine. A miner\u2019s ghost here, Old Toller, gives good directions and bad advice. He knows the singing is the sea "come to take its salt back".']
      },
      who: { m: ['Salt-crusted miner', 'mon', 0, 16, 11], g: ['Old Toller', 'npc', 2, 10, 8, 1] },
      traps: ['Bad shoring: the ceiling drops salt blocks (DC 13 Dex, 2d8).', 'Tripwire a miner left as a joke: a bucket of brine.']
    },
    {
      id: 'gullrock', name: 'The Lighthouse on Gull Rock', style: 'ink', day: 1, pad: '~', ground: ',',
      blurb: 'The light went out three nights ago, and two ships found the rocks instead.',
      map: `
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
~~~~~~~~~~~~~~~~,,,,,,,,,,~~~~~~~~~~~~~~~~
~~~~~~~~~~~,,,,,,,,,,,,,,,,,,,~~~~~~~~~~~~
~~~~~~~~~,,,,,,,,,########,,,,,,~~~~~~~~~~
~~~~~~~~,,,,,,,,,###......###,,,,,~~~~~~~~
~~~~~~~,,,,,,,,,##..<..3....##,,,,,~~~~~~~
~~~~~~,,,,,,,,,,#....!..%.._.#,,,,,~~~~~~~
~~~~~~,,,,,,,,,,#.........*..#,,,,,,~~~~~~
~~~~~,,,,,,,,,,,##.....|....##,,,,,,~~~~~~
~~~~~,,,,,,,,,,,,###..##/####,,,,,,,~~~~~~
~~~~~,,,,,,,,,,,,,,,#.#"",,,,,,,,,,,~~~~~~
~~~~~,,,,,,,""""""""".""""""""",,,,,,~~~~~
~~~~~,,,,,""""""""""".""""g"""""",,,,~~~~~
~~~~~,,,,"""#####""""2"""""""""""",,,~~~~~
~~~~~~,,,"""#.4.+""""."""""""""""",,~~~~~~
~~~~~~,,,"""#._q#"""".""""""""""",,,~~~~~~
~~~~~~~,,"""#####""""1""""""""""",,~~~~~~~
~~~~~~~~,,,"""""""""@@@@""""""""",,~~~~~~~
~~~~~~~~~,,,,""""""".==."""""""",,~~~~~~~~
~~~~~~~~~~,,,,,,,,,,.==.,,,,,,,,~~~~~~~~~~
~~~~~~~~~~~~~~~~~~~~=5==~~~~~~~~~~~~~~~~~~
~~~~~~~~~~~~~~~~~~~~====~~~~~~~~~~~~~~~~~~
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~`,
      rooms: {
        1: ['The path up', 'Gulls everywhere, loud and judgmental. Fresh boot prints: big ones, going up, and small ones going down and back up many times.'],
        2: ['The tower door', 'Open. A sign: "KEEPER IN. BELL IF URGENT." The bell is gone.'],
        3: ['Lamp room (ground floor)', 'The keeper\u2019s living room at the tower\u2019s foot: a bed, a stove, logbooks. Last entry, three nights ago: "Someone on the rock. Says they need the light more than ships do." The stair up to the lamp is blocked with furniture from above.'],
        4: ['Oil shed', 'The oil barrels are empty, not spilled: drained into a trough, as if something drank it.'],
        5: ['The landing', 'A wooden jetty. Wreckage from the two ships knocks against it: a figurehead, a sea chest (wet clothes, a sextant, 15 gold).']
      },
      who: { q: ['Lamp-oil ooze', 'mon', 3, 22, 2, 1, 1, 1, 'It drank the oil and glows faintly when it moves. It wants the lamp at the top of the tower.'], g: ['Gull swarm', 'mon', 1, 9, 11, 1, 0, 0, 'Harmless unless someone carries food; then they are a storm of beaks.'] },
      traps: []
    },
    {
      id: 'vault', name: 'The Mayor\u2019s Vault', style: 'blue',
      blurb: 'The mayor is out of town for one night. The town wants to know what is in the vault under the hall.',
      map: `
                                          
 ##########################               
 #......#....|..|...#.....#               
 #..1...+....2......+..3..#               
 #.@@...#.%......%..#..&..#               
 #.@@...#....|..|...#.....#               
 ###/######+###########+###               
   #.#    #.#         #.#
   #.######.###########.#######
   #.......^......w....4......#            
   #######.##################.#
         #.#                #.#
   #######+###      #########.#            
   #.........#      #.......#.#            
   #..5...x..#      #...6...S.#            
   #.x..x....#      #..&.&..###            
   #####+#####      #########              
       #.#                                  
   #####.#####################            
   #..........^.......7..c.c.#            
   ###########S###############            
             #.#                          
         #####.#####                      
         #....8....#                      
         #...&!&...#                      
         ###########                      
                                          `,
      rooms: {
        1: ['Records office', 'Ledgers in alphabetical order, except the "M" shelf, which is empty. A clerk sleeps at his desk, a cup of cold cocoa in his hand. He wakes if anyone opens a drawer: he is not loyal, just bored.'],
        2: ['Council chamber', 'A long table with the town\u2019s seal carved into it. Press the seal\u2019s center (DC 13 Investigation) and the stairs behind the portrait open.'],
        3: ['The mayor\u2019s office', 'A desk, a cabinet, and a strongbox: 120 gold, a letter from a land agent in the capital, "the river villages may be bought cheaply once they are flooded". A ring of keys hangs on a hook disguised as a coat hook.'],
        4: ['Guard corridor', 'A watchman, Brisk, walks the corridor every ten minutes and hums the same marching song. Each time he passes the far wall he knocks twice; that is the signal for the vault guard.'],
        5: ['Coin room', 'Town taxes in labeled crates. All present, all counted. That is the problem: the mayor\u2019s money is somewhere else.'],
        6: ['Deeds room', 'Behind a secret door. Chests of land deeds: the mayor bought every farm along the river last year, under his sister\u2019s name.'],
        7: ['The deep hall', 'Two clockwork guards stand at the far end. They let anyone with the mayor\u2019s ring pass, and anyone else gets one warning.'],
        8: ['The real vault', 'A statue of the mayor (flattering), two chests: plans for a dam upriver that would flood the farms he does not own, and the money to build it. Also: the town\u2019s original charter, which says no dam may be built without a vote. Whoever brings both into the open square will be a hero, or wanted, or both.']
      },
      who: { w: ['Brisk the watchman', 'npc', 0, 16, 3, 1], c: ['Clockwork guard', 'mon', 6, 33, 2] },
      traps: ['Bell wire under the carpet: the vault guards wake.', 'Pit with a net: DC 13 Dex or fall 10 feet into a cage.']
    },
    {
      id: 'frogtemple', name: 'Temple of the Patient Frog', style: 'stone', pad: '~', ground: '.',
      blurb: 'In the marsh, a sunken temple where frogfolk wait for a god who promised to come back.',
      map: `
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
~~~"""~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~""""~~~~~
~~""T""~~~~~~~~~~~~~~~~~~~~~~~~~~~~""TT""~~~~
~""@@"""~~~~~~~~~~~~~~~~~~~~~~~~~~~~""""~~~~~
~~"@@1""~~~~~~###########~~~~~~~~~~~~~~~~~~~~
~~~"""",,,,,,,#....2....#~~~~~~~~~~~~~~~~~~~~
~~~~~~~~~~~~~,+..0...0..#~~~~~~~~~~~~~~~~~~~~
~~~~~~~~~~~~~~#.........#############~~~~~~~~
~~~~~~~~~~~~~~#..0...0..+.....3..f..#~~~~~~~~
~~~~~~~~~~~~~~####+######.f~~~~~....#~~~~~~~~
~~~~~~~~~~~~~~~~~#.######..~~!~~.f..#~~~~~~~~
~~~~~~~~~~~~~~~~~#.######f.~~~~~..*.#~~~~~~~~
~~~~~~~~~~~~######+######..........##~~~~~~~~
~~~~~~~~~~~~#..........##########+##~~~~~~~~~
~~~~~~~~~~~~#..4..~~~..#~~~~~~~~#.#~~~~~~~~~~
~~~~~~~~~~~~#.....~~~..#~~~~~~###+#####~~~~~~
~~~~~~~~~~~~#..&.......#~~~~~~#.m.6...#~~~~~~
~~~~~~~~~~~~###########~~~~~~~#..~~~..#~~~~~~
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~#..~>~..#~~~~~~
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~#...5...#~~~~~~
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~#########~~~~~~
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~`,
      rooms: {
        1: ['The hummock', 'Dry ground among reeds. A frog sits on a post and watches the party for an hour without blinking. It is a frogfolk scout, Gloob-of-the-Third-Hatching, deciding if they are the god.'],
        2: ['Entry hall', 'Pillars carved like stacked frogs, each one a little more worn than the last. Mud everywhere, and footprints of webbed feet in neat lines, like a procession.'],
        3: ['Hall of waiting', 'A flooded hall with a statue of a frog the size of a house, its mouth open. Twenty frogfolk sit in the water and wait. They have waited for three hundred years. They are patient, polite, and very hungry for news.'],
        4: ['The egg room', 'Warm, damp, humming. Frogspawn in a pool, each egg the size of a fist. A chest of offerings: jade beads (80 gold), a bronze bell, a human sword with a famous name.'],
        5: ['The god\u2019s stair', 'Water shines with a light from below. The frogfolk elder, Mother Brekk, will let the party go down only if they promise to say, when they come back up, that the god is coming. The god is down there. It is a very old, very small frog, asleep. It is not coming. It is very comfortable.'],
        6: ['Elder\u2019s chamber', 'Mother Brekk lives here with her pipe and a collection of boots taken from visitors. She speaks Common, badly and with relish.']
      },
      who: { f: ['Frogfolk', 'npc', 5, 11, 4], m: ['Mother Brekk', 'npc', 5, 33, 9, 1] },
      traps: []
    },
    {
      id: 'mill', name: 'The Old Mill on the Marrow', style: 'ink', day: 1, pad: '"', ground: '"',
      blurb: 'The mill wheel has started turning at night, with the river frozen solid.',
      map: `
""""""""T"""""""""~~~~~~"""""""""""T""""""""
""T"""""""""""""""~~~~~~""""""""""""""""T"""
"""""""""""""""""""~~~~~~"""""""""""""""""""
""""""#########""""~~~~~~"""""TT""""""""""""
""""""#...|...#####~~~~~~"""""TTT"""""""""""
""""""#.2..._.+.g.0~~~~~~""""""T""""""""""""
""""""#....a..#.3.0~~~~~~"""""""""""""""""""
""""""###/#####...0~~~~~~""""""""""""""""""""
"""""""""."""""#+##~~~~~~"""""""""""""""""""
"""""""""."""""".""~~~~~~"""""""""""""""""""
"""""""""....1...."~~====~"""""""""""""""""""
"""""""""..@@@@...."~====~..................""
""""""""""........""~~~~~~"""""""""""4""""""""
"""""T"""""""""""""~~~~~~"""""""""""""""""""
"""""""""""""""""""~~~~~~"""""""""T""""""""""
""""""#####"""""""""~~~~~~""""""TTTT"""""""""
""""""#.5.+...."""""~~~~~~""""""T!TT"""""""""
""""""#..&#"""""""""~~~~~~"""""""TT""""""""""
""""""#####"""""""""~~~~~~""""""""""""""""""""
"""T"""""""""""""""""~~~~~~"""""""""""""""""""`,
      rooms: {
        1: ['Mill yard', 'Snow, a cart with a broken axle, and the creak of the wheel turning in a river that is frozen hard. The ice around the wheel is cut in a perfect circle, every morning.'],
        2: ['Miller\u2019s house', 'A cold hearth, a bed, a cradle with no child in it. The miller, Agna Rook, sits by the window with a shotgun-sized crossbow. She says the wheel turns because "my husband is still working. He does not know he died." She wants the party to tell him.'],
        3: ['The wheelhouse', 'Gears turn with nothing driving them. Flour falls from the stones, but no grain goes in. The flour is grave dirt. In the shadows of the gears, the miller\u2019s husband, Tamsin Rook, a cold, grinding ghost, keeps working. He talks about the harvest of eleven years ago.'],
        4: ['The ford', 'Across the bridge: the road to the village. The villagers will not cross at night.'],
        5: ['Root cellar', 'Sacks of last year\u2019s flour, real, untouched. A chest under the stair holds Tamsin\u2019s last letter, never sent: he knew the wheel was failing and went out on the ice to free it. Reading it to the ghost is the only way to end the haunting without a fight.']
      },
      who: { g: ['Tamsin Rook', 'mon', 2, 45, 8, 1, 1, 1, 'In the wheelhouse after dark.'], a: ['Agna Rook', 'npc', 0, 12, 7, 1] },
      traps: []
    },
    {
      id: 'archive', name: 'The Cartographers\u2019 Archive', style: 'blue',
      blurb: 'The guild\u2019s maps have started to change on their own, and one of them now shows the archive itself, with a room that is not there.',
      map: `
                                            
 ##############################             
 #|.|.|.|.|#........#|.|.|.|.|#             
 #.........#...2....#..m......#             
 #...1.....+...%....+....3....#             
 #|.|.|.|.|#...%....#|.|.|.|.|#             
 #.........#........#......m..#             
 #####/#####...@@...#####/#####             
     #.#   #...@@...#   #.#                 
 #####.#####...^....#####.##########        
 #.........#........#.........#....#        
 #...4.....+........+....5....S.7..#        
 #.|.|.|...#####/####...|.|.|.#.&..#        
 #.........#   #.#  #.........#....#        
 ###########   #.#  ############S###        
               #.#             #.#          
          ######+######        #.#          
          #...........#        #.#          
          #.0...6...0.#        #.#          
          #...%...%...##########.#          
          #.0.......0.+........8.#          
          #...........#..........#          
          #############..........#          
                      ############          
                                            `,
      rooms: {
        1: ['Coastal maps', 'Shelves of charts of the coast. On every one the coastline has moved a finger\u2019s width inland since last week. The ink is still wet.'],
        2: ['Reading room', 'The guild\u2019s archivist, Prudence Hale, works by lamplight. She is calm, precise, and has not slept in four days. She hired the party because "the maps are being rewritten, and I would like to know by whom."'],
        3: ['Star charts', 'Ceiling charts that show tomorrow\u2019s sky, a little wrong. Two map mimics lie among the scrolls: when they unroll they bite.'],
        4: ['Lost places', 'Maps of places that no longer exist: drowned towns, burned forests. One map is of a town that does not exist yet. Its name is the archivist\u2019s.'],
        5: ['Copy room', 'Desks and pens. The pens are moving by themselves, copying the guild\u2019s map of the archive. On the copy, there is a room east of here.'],
        6: ['The great table', 'A map of the whole country carved into a table. The rivers are filled with real water that moves. Someone has dug a new river through the middle, toward the capital.'],
        7: ['The room that is not there', 'Behind a secret door that appeared this morning. A small office with a chest, a lamp, and a person: a mapmaker\u2019s apprentice who died forty years ago and has been redrawing the world from the inside of a map. He is not evil. He is correcting mistakes. He thinks the archivist is one.'],
        8: ['The deep stacks', 'Long, dark, and full of the guild\u2019s oldest maps. Anything said here is written down on a scroll somewhere in the stacks.']
      },
      who: { m: ['Map mimic', 'mon', 3, 22, 10] },
      traps: ['A loose floor tile sets off the alarm bell (the archivist does not mind).']
    },
    {
      id: 'kiln', name: 'Kiln Street at Midnight', style: 'stone', pad: '"', ground: '.', day: 0,
      blurb: 'Someone is setting fires on the potters\u2019 street, one shop a night, and tonight is the last shop.',
      map: `
""""""""""""""""""""""""""""""""""""""""""""""
"T""""""""""""""""""""""""""""""""""""""""T"""
""""#######""#######""#######"""""#########"""
""""#..1..#""#..2..#""#..3..#"""""#...4...#"""
""""#.*.%.#""#.,,,.#""#.x.x.#"""""#.%.*.%.#"""
""""#.....#""#.,*,.#""#.....#"""""#.......#"""
""""###+###""###+###""###+###"""""####+####"""
""..........................................""
""....@@................w...................""
""....@@.............5......................""
""..........................................""
""""###+###""###+###""#####+#####""###+###"""""
""""#.....#""#.....#""#.........#""#.z...#"""""
""""#..6..#""#.7.|.#""#....8....#""#..9..#"""""
""""#.*.x.#""#.|.*.#""#.%k....%.#""#.&.*.#"""""
""""#######""#######""#....!....#""#######"""""
""""""""""""""""""""""###########"""""""""""""
""""""""""""""""""""""""""""""""""""""""""""""`,
      rooms: {
        1: ['Holloway\u2019s Pots', 'Burned out last week. Only the kiln survived, and inside it someone left a clay figure of a woman holding a match.'],
        2: ['The Fennick shop', 'Burned three nights ago. The fire started inside the kiln, which was cold. Ash on the floor in the shape of footprints, small ones.'],
        3: ['Bram\u2019s storehouse', 'Crates of unfired clay. Bram sleeps here with a bucket of water and a club. He suspects the Guild of Glaziers, who want the street for a glassworks.'],
        4: ['The glaziers\u2019 hall', 'Lit and warm. Two glaziers play cards and deny everything, truthfully. They did not set the fires. But their master paid someone to "make the street unpleasant", and that someone took the job too far.'],
        5: ['Kiln Street', 'Cobbles, lanterns, and a watchman who keeps falling asleep. Soot on the walls in the shape of a running child.'],
        6: ['Widow Pask\u2019s', 'Untouched. A fire elemental the size of a cat is asleep in her kiln, purring. She feeds it scraps. She is not going to tell anyone.'],
        7: ['The chandler', 'Untouched. Shelves of candles, every one lit tonight, because the chandler is terrified.'],
        8: ['The guildhall of potters', 'The last shop on the street, the one that will burn tonight. A statue of the street\u2019s founder. The fire-starter, a sad girl made of embers named Kit, was summoned by the glaziers\u2019 hired hedge-wizard and cannot go home until "the street is gone". Break the summoning circle (in her hand: a clay token) and she goes out, gratefully.'],
        9: ['Hedge-wizard\u2019s rooms', 'Rented under a false name. Candles, a summoning diagram, a chest with the glaziers\u2019 payment (75 gold) and a letter that names the master.']
      },
      who: { w: ['Watchman Pell', 'npc', 0, 11, 3, 1], k: ['Kit', 'mon', 6, 30, 7, 1, 1, 1, 'Appears at the guildhall at midnight.'], z: ['Hedge-wizard', 'mon', 0, 27, 5, 1] },
      traps: []
    },
    {
      id: 'icewell', name: 'The Ice Well of Saint Bree', style: 'blue',
      blurb: 'A holy well that freezes anyone who lies near it, and a village that has started lying a great deal.',
      map: `
                                           
              #########                    
              #...1...#                    
              #..@@...#                    
              #..@@...#                    
              ###+#####                    
           ######.######                   
           #...........#                   
           #.0.......0.#                   
           #..v..$.v...#                   
           #.0...2...0.#                   
           #....v......#                   
           ##+#######+##                   
       ######.#     #.######               
       #......#     #......#               
       #..3.d.#     #...4..#               
       #._._._#     #..&...#               
       ########     ###S####               
                      #.#                  
                    ###.###                
                    #..5..#                
                    #..!..#                    
                    #######                `,
      rooms: {
        1: ['The well house door', 'Frost flowers on the inside of the door. A sign: SPEAK TRUE OR SPEAK NOT.'],
        2: ['The well', 'A ring of white stone, water that steams with cold. Speak a lie within 30 feet and the liar\u2019s feet freeze to the floor (DC 13 Con or restrained for a minute). Three villagers stand here frozen to the knee: they came to swear an alibi.'],
        3: ['Pilgrims\u2019 cells', 'Bunks for pilgrims. A traveler, Daro Fisk, has been here a week and is very, very careful how he speaks. He knows the Reeve stole the well\u2019s silver bowl, and he cannot say so without proof, because he is not sure.'],
        4: ['The sacristy', 'Vestments, candles, and a chest with the well\u2019s offerings (40 silver). The silver bowl is missing from its shelf: a dust ring shows where it was.'],
        5: ['Saint Bree\u2019s shrine', 'A statue of the saint, hands cupped. The water froze when the bowl was taken, and it will thaw only when the bowl is returned, with the truth of who took it said aloud at the well.']
      },
      who: { v: ['Frozen villager', 'npc', 0, 6, 8], d: ['Daro Fisk', 'npc', 0, 9, 9, 1] },
      traps: []
    }
  ];
  // The sample adventure: three linked maps, the party at the tavern door.
  const SAMPLE = { name: 'Salt in the Beer', maps: ['herring', 'undercellar', 'cistern'] };
  const X = { MAPS, SAMPLE };
  if (typeof module === 'object' && module.exports) module.exports = X; else window.__maptableMaps = X;
})();
