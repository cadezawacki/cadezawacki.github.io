/* Sheepdog: the story of the year, told by the dog. Nine knows perhaps a third of the words people say;
 * the ones it knows are in *stars* (shown bold), how a thing was said is in _underscores_.
 * before[key]: scenes before a field is first played; after[key]: after it is first won (keys from sheepdog-fields.js).
 * Each scene: { id, title, when, pic: 'what:season:light', beats: [≤ 60 words each] }. */
(function () {
  'use strict';
  const S = { before: {}, after: {}, all: [], endings: {}, endingNames: {}, choice: null };
  let part = '';
  const sc = (id, title, when, pic, beats) => { const s = { id, title, when, pic, beats, part }; S.all.push(s); return s; };
  const before = (key, ...list) => { S.before[key] = (S.before[key] || []).concat(list); };
  const after = (key, ...list) => { S.after[key] = (S.after[key] || []).concat(list); };

  // ======================================================================== February
  part = 'Kennel Nine';
  before('yard', sc('p-shelter', 'Kennel Nine', 'February', 'city:winter:night', [
    'In the city I was *Nine*. That was the number on my door, and the people in green said it so often that it turned into my name.',
    'Kennel Nine had a drain in the floor and a dog on each side of me who barked at the hours. I did not bark. I watched the door and learned the footsteps.',
    'One morning a new set of footsteps came, slow, in boots that smelled of rain and something alive. A woman. She looked at me a long time and said one word I knew: *dog*.',
    'Then a word I did not know, said _flat_, as if it settled something. The door opened. That was the last time I saw the drain.'
  ]), sc('p-truck', 'The Long Road', 'February', 'farm:winter:dusk', [
    'The truck smelled of hay and an old dog. The old dog was there too, gray in the face, lying on a sack. He lifted his lip at me once, to be clear, and went back to sleep.',
    'The woman drove for most of the day. Her name, I worked out later, was *Mags*. She said almost nothing. When she did, it was to the old dog.',
    'We stopped where the road ran out. Cold air, wet stone, and a smell I had never met, warm and greasy and everywhere at once.',
    'Sheep. Out in the dark, a whole hillside of them, breathing.'
  ]));
  after('yard', sc('a-yard', 'Five', 'February', 'farm:winter:day', [
    'I ran at them, the first morning. Of course I did. They went five ways at once and Mags said a word I would hear a great deal: _No._',
    'The second time I went slow, and they went together, like water poured from one bucket into another. The gate swung shut behind them.',
    'Mags did not say *good*. She nodded, which I would learn is the same thing, only rarer.'
  ]));
  after('slow', sc('a-slow', 'The Old Dog', 'February', 'farm:winter:day', [
    'The gray dog is called *Bran*. He sleeps by the stove and gets up only for Mags. When he walks, one back leg swings out a little, like a gate on a bad hinge.',
    'He watched me work from the porch. When I came back, he sniffed my ear, then the other ear, and lay down again. I think I passed something.'
  ]));
  after('lie', sc('a-lie', 'Down', 'February', 'farm:winter:day', [
    '*Lie down* is the word that does the most. I did not believe it. Everything in me wants to go.',
    'But when I dropped, the sheep stopped running from me and started looking at me instead. They chewed. They forgot. Then I could ask them for something.',
    'Mags said, _quiet_, “That’s the whole job.” I knew *job* from the city. It meant the man who took the trash.'
  ]));
  after('painted', sc('a-painted', 'Paint', 'February', 'farm:winter:day', [
    'Some sheep wear color on their backs. Red, blue, the gold of a yolk. Mags paints them with a stick from a can, and the painted ones go where she says.',
    'I do not know why. I think the paint is a kind of word, written on the wool, that only she can read.'
  ]));
  after('long', sc('a-long', 'Wide', 'February', 'farm:winter:day', [
    'The long field taught me *wide*. If you come at them straight, they run straight. If you swing out, far out, in a big curve like a thrown stick, you arrive behind them and they never saw you leave.',
    'Mags drew the curve in the air with her crook. Bran watched it the way other dogs watch a ball.'
  ]));
  after('frost', sc('a-frost', 'Frost', 'February', 'farm:winter:day', [
    'Some mornings the grass is white and goes *crack* under my feet. The sheep stand in clouds of their own breath and do not want to be anywhere else.',
    'Mags put an old coat in my box. It smells of Bran and of a man I have never met.'
  ]));
  after('wallgap', sc('a-letter', 'The Letter', 'February', 'farm:winter:dusk', [
    'A letter came today, in a long envelope. Mags read it at the table and then read it again, standing up.',
    'She said one word to Bran, a hard short word I did not know, and put the letter in the drawer with the string and the matches. Then she went out to the sheep in the dark and stayed there a long time.'
  ]));
  after('sleepy', sc('a-sleepy', 'Barking', 'February', 'farm:winter:day', [
    'The old ewes in the low field will not move for a quiet dog. I tried creeping. I tried staring. They chewed at me.',
    'So I barked, once, and they all stood up at the same moment like people at a door. Mags laughed. I had not heard her laugh before. It sounded rusty.'
  ]));
  after('corners', sc('a-danny', 'Danny', 'February', 'farm:winter:day', [
    'A car came up the lane, shiny and too low for the ruts. A young man got out in thin shoes. Mags called him *Danny*. He called her _Aunt_ something.',
    'He talked a long time, fast, with his hands. I caught *money* and *sell* and *spring*. Mags looked at the hill the whole time he talked.',
    'When he left, he held out his hand to me. It smelled of soap and coffee. I let him touch my head. He did not know where the ears go.'
  ]));
  after('kennel', sc('a-kennel', 'Numbers', 'February', 'farm:winter:dusk', [
    'Mags let them in by their numbers today: one, then two, then three. I am learning numbers. I used to be one.',
    'In the evening she sat with the drawer open and the long letter on her knee. She said *Nine*, and I came, and she put her hand on my back and kept it there.'
  ]));

  // ======================================================================== March, April
  part = 'Lambing';
  before('lamb', sc('p-lambing', 'Lambing', 'March', 'farm:spring:night', [
    'Lambing time means nobody sleeps. Mags goes out with a lamp every two hours. I go with her. Bran stays by the stove, which Mags says is his right.',
    'The lambs come out folded and wet. Within the hour they stand. Within the day they bounce, straight up, all four feet at once, for no reason at all.',
    'I would like to do that. I have tried. It is harder than it looks.'
  ]));
  after('lamb', sc('a-lamb', 'Following', 'March', 'farm:spring:day', [
    'A lamb will not go where you push it. A lamb goes where its mother goes, and that is the only rule a lamb has.',
    'So you do not work the lamb. You work the mother, and the lamb comes along like a thought she is having.'
  ]));
  after('mud', sc('a-mud', 'Mud', 'March', 'farm:spring:day', [
    'It rained for nine days. I counted, because nine is mine. The low gate is a pond and the yard is soup.',
    'Mags said a long word at the mud with a lot of sounds in it. Bran thumped his tail on the floor. I think it was a word they both knew from before me.'
  ]));
  after('twins', sc('a-twins', 'Twins', 'March', 'farm:spring:dusk', [
    'Number one had twins: one white, one with a black sock. She keeps losing count of them and calling, and they keep answering from two places.',
    'Mags wrote something in the book she keeps by the door. She writes every lamb. She writes slower than she talks, which is saying something.'
  ]));
  after('shed', sc('a-shed', 'The Shed', 'March', 'farm:spring:night', [
    'In the lambing shed the light is yellow and the air is warm and full of small noises. Mags sleeps sitting up on a bale. I sleep against her boots.',
    'Bran came out to the shed tonight, slow, across the wet yard. He lay down by the door where the cold comes in, between it and the lambs. Nobody told him to.'
  ]));
  after('lostlamb', sc('a-lostlamb', 'Crying', 'April', 'farm:spring:day', [
    'A lamb got through the hedge and could not get back. It cried the whole morning. Its mother cried back. Neither of them thought to move.',
    'I brought her to it. Then they both stopped crying at the same moment, the way a faucet stops.',
    'Mags said *good dog*. Two words. I have them both now.'
  ]));
  after('water', sc('a-water', 'Water', 'April', 'farm:spring:day', [
    'Sheep think water is the end of the world. They will stand at the edge of a stream a sheep could step over and look at it like it owes them money.',
    'There is one place they trust, the bridge, because a thousand sheep went over it before them. They like a thing that has been done before. So, I find, do I.'
  ]));
  after('plank', sc('a-gil', 'Gil Haskett', 'April', 'farm:spring:day', [
    'A man stood at the far wall watching me take them over the plank bridge. Big coat, small hat, a pipe he did not light. Next to him sat a dog like nothing I had seen.',
    'She was red and white and perfectly still. Not lying, not standing. Waiting, as if the field might ask her a question at any moment and she wanted to be ready.',
    'Mags called him *Gil*. The dog, she did not name. She did not need to.'
  ]));
  after('f41', sc('a-41', 'Forty-One', 'April', 'kiln:spring:day', [
    'There is a ewe with a crooked ear and a yellow tag that says 41. She is not fast and she is not clever. But every time I look away she is gone.',
    'Always the same way: up past the thorn trees to the old stone oven on the hill. Mags calls it the *kiln*. Forty-one stands in its mouth and looks out like it is her house.',
    'Mags will not say why. When I bring 41 back, she scratches the crooked ear and calls her _old girl_.'
  ]));
  after('nursery', sc('a-book', 'The Book', 'April', 'farm:spring:dusk', [
    'Mags showed Danny the lambing book. Pages and pages. Each line a lamb, each lamb a mark.',
    'Danny turned the pages fast, then slower. He asked a question with *how many* in it. She told him. He whistled, low, the way you whistle at weather.',
    'He stayed for supper. He gave Bran his crust. Bran took it gently, like a gentleman.'
  ]));
  after('showers', sc('a-showers', 'Rain', 'April', 'farm:spring:day', [
    'Rain all April. The ewes smell like wet blankets and the lambs smell like milk. I smell like everything I have lain down in.',
    'Mags says there is a show in the village where dogs work for a crowd. She said it to Bran, not to me. Bran sighed through his nose.'
  ]));
  before('trial1', sc('p-trial1', 'The Show', 'April', 'show:spring:day', [
    'The village show smells of fried dough and diesel and a hundred strange dogs. There is a field with white posts in it, and people along the rope, quiet as sheep.',
    'Six ewes at the far end. Bring them down through the gates and into the little pen. That is all. That is everything.',
    'Duchess went before me. She did not make one mistake. Gil did not even whistle much. He just stood there, as if he were watching her think.'
  ]));
  after('trial1', sc('a-trial1', 'Rope', 'April', 'show:spring:dusk', [
    'Afterward a child put her hands through the rope and held them out to me. I let her. She smelled of sugar.',
    'Gil came and stood with Mags. They talked in the slow way of people who have known each other a long time and do not entirely like it.',
    'He said *Bran*, and *a good one*, and looked at me. Mags said nothing. On the drive home she hummed.'
  ]));

  // ======================================================================== May
  part = 'Hedge Country';
  before('hedges', sc('p-may', 'May', 'May', 'farm:spring:day', [
    'In May the hedges go white with blossom and smell so sweet that the bees fall over. Every field is closed in green on all four sides.',
    'There is one gap in each hedge, and the sheep must find it. They will not look for it. That is my part.'
  ]));
  after('stile', sc('a-stile', 'Steps', 'May', 'farm:spring:day', [
    'A stile is a set of steps built into a wall, for people and for dogs. Not for sheep. A sheep looks at a stile the way I look at a bath.',
    'Mags went over it like a girl. Bran went over it like a sack of potatoes. I went over it like a dog who has found out something useful.'
  ]));
  after('geese', sc('a-geese', 'The Geese', 'May', 'farm:spring:day', [
    'The geese belong to nobody and fear nobody. They live by the pond and rule it.',
    'I tried walking past them slowly, the way you walk past sheep. That was a mistake. A goose is not a sheep. A goose is a fist with wings.',
    'Run past them fast and they scatter. Bark once and they leave. Dawdle and you will be sorry.'
  ]));
  after('goosegreen', sc('a-goosegreen', 'A Small War', 'May', 'farm:spring:day', [
    'I won the second fight with the geese. Mags pretended not to see. Bran looked at me from the porch, very straight-faced. I believe he had had his own war with them, long ago, and lost it.'
  ]));
  after('bridges', sc('a-bank', 'The Bank', 'May', 'farm:spring:day', [
    'Mags put on her good coat and drove to town. She came back with her mouth in a line and another long envelope.',
    'That night she sat on the step with Bran and talked to him for an hour. I heard *Danny* and *money* and *December*, which I did not know, though I could hear it was a long way off and getting closer.'
  ]));
  after('drove', sc('a-drove', 'The Old Road', 'May', 'farm:spring:day', [
    'The drove road runs between two hedges, older than the farm, older than the village. Sheep have gone along it for so long that the ground has sunk into a trough.',
    'Walking it, I could smell them all. Every sheep and every dog that ever went this way. I was not the first, and that was a good feeling, like a warm wall at your back.'
  ]));
  after('shedding', sc('a-shedding', 'Sorting', 'May', 'farm:spring:day', [
    'Today Mags stood at the gate and let only the painted ones through. The others she turned with her crook, quick as a door.',
    'This is called *shedding*. It is the hardest thing I have tried: to bring them close, and then to open the flock like a hand, and let only the right ones out.'
  ]));
  after('bran', sc('a-bran', 'Bran at the Gap', 'May', 'farm:spring:dusk', [
    'Bran came out with us today and lay down in the left gap of the hedge, and would not move for anyone.',
    'He was not working. He was teaching. The sheep would not go near him. I took them through the other gap, and he got up and walked home ahead of me, slow, his bad leg swinging.',
    'At supper he let me lie on the warm side of the stove. That has never happened.'
  ]));
  after('buttercups', sc('a-buttercups', 'Gold', 'May', 'farm:spring:day', [
    'The big field went yellow overnight. Thirty sheep and every one of them with gold dust on its nose.',
    'Danny came up with a camera and lay in the buttercups taking pictures of the flock. He took one of me. He said _look here_, and I did, because I have learned that people mostly want to be looked at.'
  ]));
  after('mayfair', sc('a-mayfair', 'The Fair', 'May', 'show:spring:dusk', [
    'At the May fair a man bought Gil a drink and Gil bought him one back, and they talked about a man’s farm as if the man were dead.',
    'Mags left early. In the truck she put her hand on Bran’s head and kept it there the whole way. It was my turn to sit on the sack.'
  ]));

  // ======================================================================== June
  part = 'Shearing';
  before('gather', sc('p-june', 'Shearing', 'June', 'farm:summer:day', [
    'In June the shearers come, three of them, with machines that buzz like a field of bees. Every sheep on the farm has to be brought in, all on one day.',
    'Mags was up at four. I was up at four. Bran was up at four, and then lay down again by the door to supervise.'
  ]));
  after('gather', sc('a-gather', 'All of Them', 'June', 'farm:summer:day', [
    'I brought them from the three corners of the farm into one river of wool. It took all morning. My feet hurt. My heart was going like a bird’s.',
    'The shearers clapped when the last ewe went in. One of them said a word to Mags that made her look at me in a new way, as if I had grown.'
  ]));
  after('fills', sc('a-fills', 'Full', 'June', 'farm:summer:day', [
    'The pen fills slowly, the way a bowl fills under a faucet. Push and they jam in the gate. Wait and they flow.',
    'I am learning to wait. It is the hardest word.'
  ]));
  after('turpin', sc('a-turpin', 'Turpin', 'June', 'farm:summer:day', [
    'The ram is called *Turpin*. He has a head like a stone and an opinion like a stone. If you stand near him, he will tell you about it.',
    'He knocked me flat today. Mags laughed until she had to sit on the wall. Then she showed me: move with purpose, never linger, and he respects you. Mostly.'
  ]));
  after('hot', sc('a-hot', 'Shade', 'June', 'farm:summer:day', [
    'On a hot day the sheep go under the trees and stand in the shadow like they are waiting for a bus.',
    'Bran and I lay in the cool of the barn. He snored. I watched the dust in the light. It was the best afternoon of my life so far, and nothing happened in it.'
  ]));
  after('black', sc('a-black', 'The Black One', 'June', 'farm:summer:day', [
    'There is a black ewe who does the opposite of everything. Walk at her, she comes closer. Lie down, she leaves.',
    'Mags says every flock has one, and the trick is not to fight her but to walk the other way and let her follow. I tried it. It worked. I felt foolish and also very clever.'
  ]));
  after('race', sc('a-race', 'The Race', 'June', 'farm:summer:day', [
    'The race is a narrow lane of hurdles that the sheep must go through one at a time. They hate it. They look at it the way I looked at the shelter van.',
    'But at the far end is the pen, and the clippers, and then cool and lightness. They come out the other side smaller and surprised, and kick up their heels.'
  ]));
  after('shorn', sc('a-shorn', 'Shorn', 'June', 'farm:summer:dusk', [
    'Without their wool the sheep look like other animals entirely, thin and white and nervous. They jump at shadows.',
    'Danny came and helped roll fleeces. He was bad at it and then a little less bad. Mags showed him twice. On the third time she just watched, and he did it right, and neither of them said anything about it.'
  ]));
  after('shadow', sc('a-shadow', 'Turpin and Shadow', 'June', 'farm:summer:day', [
    'Turpin and the black ewe, together, in one field. Mags called them _trouble and his shadow_. I understood the tone if not the words.',
    'Bran met me at the gate afterward and walked beside me all the way up the yard, his shoulder against mine.'
  ]));
  after('bet', sc('a-bet', 'The Bet', 'June', 'farm:summer:day', [
    'The shearers bet Mags I could not pen ten sheep in under a minute. She took the bet.',
    'I do not know how much the bet was for. I know that afterward the shearers paid her, and she bought fried chicken for everyone, and Bran and I had the skin.'
  ]));
  after('woolday', sc('a-woolday', 'Wool Day', 'June', 'farm:summer:dusk', [
    'The wool went away on a truck, in great sacks taller than Mags. She stood in the lane and watched it go.',
    'Danny came in his low car and they sat on the wall and he showed her papers. I heard *price* and *the hill* and *Gil*. She shook her head, once. He put the papers away.',
    'He did not leave until dark. I think that was the point.'
  ]));
  before('trial2', sc('p-trial2', 'The County Trial', 'June', 'show:summer:day', [
    'The county trial is bigger than the show. There are judges in a box with a flag and a loudspeaker that says the names of dogs.',
    'It said mine. *Nine*. A hundred people heard it. I stood very still, the way Duchess stands, and waited for the field to ask me something.'
  ]));
  after('trial2', sc('a-trial2', 'A Ribbon', 'June', 'show:summer:dusk', [
    'Mags tied a ribbon to my collar. Red, I think. It flaps when I run, which I do not care for, but I let it, because of how she tied it.',
    'Gil came over. He crouched down and held out his hand, palm up. He smelled of pipe and Duchess. He said _she’s a good one, Mags_. He meant me.'
  ]));

  // ======================================================================== July, August
  part = 'The Hill';
  before('hill', sc('p-hill', 'The Hill', 'July', 'farm:summer:day', [
    'In summer the flock goes up the hill, where the grass is short and sweet and the wind never stops. Mags walks up behind them with her crook and does not hurry.',
    'From the top I could see the farm small below, and the road, and the village, and beyond it, a gray smudge that Mags said was the city.',
    'I looked at it a long time. Then I turned around.'
  ]));
  after('bracken', sc('a-bracken', 'Hiding', 'July', 'farm:summer:day', [
    'Bracken is taller than a sheep and smells like pepper. Sheep go into it to hide from the flies, and from me.',
    'You cannot see them. You have to walk in close and listen for the chewing. Then they burst out like birds.'
  ]));
  after('road', sc('a-road', 'The Cart', 'July', 'farm:summer:day', [
    'A cart comes along the lane on summer days, pulled by a brown horse with feet like dinner plates. The horse is called *Bishop*. He ignores me completely.',
    'You do not cross a flock in front of Bishop. You lie down and wait, and the cart goes by, and the man on it lifts one finger from the reins at Mags. That is a whole conversation, out here.'
  ]));
  after('haycart', sc('a-haycart', 'Hay', 'July', 'farm:summer:dusk', [
    'Haymaking. The whole valley smells of it, sweet and dusty. Danny drove the tractor and went in a crooked line and Mags let him.',
    'At the end of the day he lay flat on the bales with his arms out and said something to the sky. I lay next to him. He scratched the right place behind my ear without being told.'
  ]));
  after('wind', sc('a-wind', 'Scent', 'August', 'farm:summer:day', [
    'The wind carries me. I mean my smell. It goes ahead of me like a dog of its own, and the sheep downwind meet it before they meet me.',
    'So you come at them from downwind, or you come slow, or both. Mags licked her finger and held it up to show me. I licked mine too. It did not help.'
  ]));
  after('kiln41', sc('a-kiln41', 'The Kiln', 'August', 'kiln:summer:dusk', [
    'Forty-one went to the kiln again. This time Mags came up with me to fetch her.',
    'She stood in the mouth of the old oven a long while, with her hand flat on the stone. She said *Dad*. I know that word. Danny calls a man on his phone by it.',
    'Then she said, _quiet_, a whole sentence to the dark inside. I did not catch any of it. Forty-one did not move until she was done.'
  ]));
  after('whistles', sc('a-whistles', 'Whistles', 'August', 'farm:summer:day', [
    'Mags gave Bran his whistles today, the old ones, and he went out to work with me. Slow. Wide. Never one step more than needed.',
    'He goes left at one whistle, right at another, and walks straight in at a third. He hears them the way I hear my name.',
    'I worked the near side and he worked the far side, and the sheep came in like a closing door.'
  ]));
  after('twoatonce', sc('a-twoatonce', 'Two Dogs', 'August', 'farm:summer:dusk', [
    'Bran lay down after, longer than usual. His breath was loud. Mags sat by him on the floor and rubbed his chest in slow circles.',
    'I lay on his other side. He smelled tired and pleased. He put his chin on my back, which is the heaviest thing in the world and also the lightest.'
  ]));
  after('duchess', sc('a-duchess', 'Her Time', 'August', 'farm:summer:day', [
    'Gil brought Duchess to do the same field I do, and she did it in a minute and a half. Mags timed it. Then Mags timed me.',
    'Gil looked at the watch and then at me for a while. He said the word *National*. Mags said _no_. Gil said it again, softer. Mags did not say no the second time.'
  ]));
  after('sky', sc('a-sky', 'Sky Field', 'August', 'farm:summer:dusk', [
    'Danny came up the hill to find us, out of breath, in boots this time. He had a letter. He gave it to Mags and stood with his hands in his pockets.',
    'She read it. She handed it back. She said something with *December* and *the trial* and *Bran* in it. Danny looked at me, then at the hill, then at his boots.',
    'They walked down together. He carried her crook.'
  ]));

  // ======================================================================== September, October
  part = 'Fog and Sales';
  before('fog', sc('p-fog', 'Fog', 'September', 'farm:autumn:fog', [
    'In September the fog comes up from the valley in the mornings and swallows the hill. You cannot see your own tail.',
    'You listen instead. Sheep are never quiet for long. A cough, a bell, a bleat. Mags stands at the gate and calls me now and then, so I know where home is.'
  ]));
  after('bleats', sc('a-bleats', 'Voices', 'September', 'farm:autumn:fog', [
    'Each painted ewe has her own voice. Red is high. Blue is hoarse. Gold sounds like a gate that needs oil.',
    'I found them all in the fog by their voices. When I came out, Mags was smiling into her collar where she thought I could not see.'
  ]));
  after('tups', sc('a-tups', 'The Sale', 'September', 'show:autumn:day', [
    'The ram sale is where rams go to find new farms. Turpin did not go. Three young rams did, with numbers painted on their backs.',
    'Danny came to watch. He bid on nothing. But he stood by Mags at the rail and asked her questions, real ones, and listened to the answers.'
  ]));
  after('sorting', sc('a-sorting', 'Leaving', 'October', 'farm:autumn:day', [
    'Some of the ewes are leaving. Mags sorted them out and put them on the truck, and she did not look at them while she did it.',
    'Bran did not get up from the stove all day. When I lay down next to him, he licked my face once, which he has never done, and went back to sleep.'
  ]));
  before('tracks', sc('p-tracks', 'Tracks', 'October', 'farm:autumn:dusk', [
    'There were tracks in the mud by the stream this morning, bigger than mine. They smelled of the hill and of something I have never met that the back of my neck already knew.',
    'Mags looked at them a long time. She said *wolf*. Then she went and got the old lantern down from the beam in the barn and filled it.'
  ]));
  after('tracks', sc('a-tracks', 'Between', 'October', 'farm:autumn:dusk', [
    'I saw it, at the edge of the trees. Gray, long-legged, patient. It looked at the sheep, and then it looked at me.',
    'I did not run at it. I stood between. I barked, the loudest I have ever barked, and it turned and went away into the trees as if it had meant to all along.',
    'My legs shook for an hour afterward. Bran sniffed me all over and then lay against me until they stopped.'
  ]));
  after('dusk', sc('a-dusk', 'Gil at Dusk', 'October', 'farm:autumn:dusk', [
    'Gil came over at dusk with his gun on his shoulder and Duchess at his heel. He and Mags walked the boundary together in silence.',
    'Duchess walked beside me. She did not sniff me or ignore me. She just walked, matching me step for step, as if we were two halves of something.'
  ]));
  after('leafwind', sc('a-leafwind', 'Leaves', 'October', 'farm:autumn:day', [
    'The wind turns in October. It comes from one side and then the other and the leaves go round in circles like dogs before they lie down.',
    'The sheep do not like it. Neither do I. Everything smells of everywhere.'
  ]));
  after('foggeese', sc('a-foggeese', 'Peace', 'October', 'farm:autumn:fog', [
    'The geese and I have an arrangement now. I go fast past the pond, they pretend not to see me. Honor is satisfied.'
  ]));
  after('tin', sc('a-tin', 'The Tin', 'October', 'kiln:autumn:day', [
    'Forty-one went to the kiln again, and this time I went in after her, all the way to the back, where the stone is warm even in October.',
    'There was a tin there, in a hole in the wall, red with rust. I brought it out in my mouth. It was heavy.',
    'Mags opened it on the kitchen table. Paper, folded small. A ribbon, faded to pink. A photograph of a young man with a dog that looked like Bran.'
  ]), sc('a-tin2', 'For the Bad Year', 'October', 'farm:autumn:night', [
    'There was money in the tin, old money, rolled in a rubber band gone hard. And a note in pencil. Mags read it and then put her hand over her mouth.',
    'She said, _to Bran_, “He wrote *for the bad year*.” She laughed and cried at the same time, which I did not know people could do.',
    'Forty-one went to the kiln because her mother lambed there. Her mother’s mother too. The man in the photograph kept his tin where the sheep would watch it.'
  ]));
  after('drive', sc('a-drive', 'Down the Valley', 'October', 'farm:autumn:dusk', [
    'We brought the whole flock down from the hill for winter, across the stream, over the road, along the old drove. It took all day.',
    'Danny walked the last mile with us. At the yard gate he stopped and counted them through, out loud, like Mags does. He got the number right.'
  ]));
  before('trial3', sc('p-trial3', 'The Hill Trial', 'October', 'show:autumn:day', [
    'The hill trial is the last before the National. Gil said that if I placed here, they would let me go. Mags said nothing, which, from Mags, is a long speech.',
    'The course goes up and over rough ground, around a rock, into the wind. Bran rode in the truck with his head out the window the whole way, like a puppy.'
  ]));
  after('trial3', sc('a-trial3', 'An Invitation', 'October', 'show:autumn:dusk', [
    'A man in a tie gave Mags an envelope. Not a long one this time. A square one, with a crest.',
    'She showed it to Bran first. Then to me. Then to Danny, who read it out loud. *National*. *December*. *Nine*.',
    'December again. It keeps coming, that word, from both sides, like two dogs working one flock.'
  ]));

  // ======================================================================== November, December
  part = 'Snow';
  before('snow', sc('p-snow', 'Snow', 'November', 'snow:snow:day', [
    'The first snow came in the night without a sound. In the morning the world was gone and a new one was there, white and soft and full of my own footprints.',
    'I ran in it until I fell over. Mags watched from the door with her tea. Bran came out, put one paw in it, and went back in.'
  ]));
  after('drifts', sc('a-drifts', 'Drifts', 'November', 'snow:snow:day', [
    'The wind piles snow against the walls in drifts deeper than a sheep. Sheep get caught in them and stand there, patient, waiting to be found.',
    'I find them by the holes their breath makes. Mags digs them out with her hands.'
  ]));
  after('lantern', sc('a-lantern', 'Lantern', 'November', 'farm:winter:night', [
    'Winter nights come early. We work in the dark now, with Mags at the gate holding the lantern high.',
    'The sheep come toward the light. Everything comes toward the light out here. I think that is why she holds it.'
  ]));
  after('wolfmoon', sc('a-wolfmoon', 'Wolf Moon', 'November', 'snow:snow:night', [
    'Big moon. The wolf came again, closer, across the snow, where I could see every step it took. I stood between. I did not shake this time. Well, a little.',
    'Gil came running over the hill with Duchess and a flashlight. By the time he got there it was over. He looked at me in the moonlight for a long time and said nothing at all.'
  ]));
  after('ice', sc('a-ice', 'Ice', 'November', 'snow:snow:day', [
    'The stream froze. The sheep walked over it as if they had always meant to. All that fear, all spring and summer, and now they do not even look down.',
    'I tried it. My legs went four ways. Mags laughed so hard she had to hold the gate.'
  ]));
  after('lastbran', sc('a-lastbran', 'Bran', 'December', 'farm:winter:dusk', [
    'Bran came out to work with me today. Mags did not want him to. He went anyway, slow, through the snow, and lay down at the far side of the flock, and held it.',
    'When it was done, he did not get up for a while. Mags carried him home. He is not a small dog. She carried him the whole way.'
  ]), sc('a-lastbran2', 'The Stove', 'December', 'farm:winter:night', [
    'He sleeps by the stove now, all day and all night. Mags sleeps in the chair beside him. I lie across his feet so they stay warm.',
    'Sometimes in his sleep he runs. His legs go, his lip twitches, and I know he is out on the hill somewhere, young, with the man from the photograph whistling.'
  ]));
  after('whiteout', sc('a-whiteout', 'White', 'December', 'snow:snow:fog', [
    'Snow and fog together. The sky and the ground are the same thing. Only the sheep are real, gray shapes in the white.',
    'Mags tied a red rag to my collar so she could see me. Danny came up the lane on foot because his car could not make it.'
  ]));
  after('buyer', sc('a-buyer', 'The Buyer', 'December', 'farm:winter:day', [
    'A man came to look at the farm. Clean coat. He walked the yard with Danny and asked about the wells and the walls. He did not look at the sheep at all.',
    'I took the painted ones in front of him, one, two, three, and penned them, and he watched with his mouth a little open.',
    'At the car he said something to Danny. Danny said, _not yet_. I had not heard him say that before.'
  ]));
  after('longnight', sc('a-longnight', 'The Long Night', 'December', 'snow:snow:night', [
    'The longest night of the year. The wolf came back, and Bran got up from the stove for it.',
    'He could not run. He did not need to. He stood in the yard in the snow and lifted his gray head and barked, once, an old bark, deep as a well. The wolf stopped at the edge of the light.',
    'Then I went out past him, and it was gone.'
  ]));
  after('lastgather', sc('a-lastgather', 'The Last Gather', 'December', 'farm:winter:dusk', [
    'Every sheep on the farm, in from every corner, on the last week of the year. Forty-one came too, all by herself, from the kiln. She walked in at the gate as if she had been asked.',
    'Danny counted them through. Mags stood with her hand on the gatepost. Neither of them said what they were counting for.'
  ]));

  S.choice = sc('choice', 'December', 'December', 'farm:winter:night', [
    'The National is on the twentieth. The farm is sold or kept by the end of the month. Danny says the buyer will wait for an answer until after the trial.',
    'Gil says I can win it. Mags looked at me a long time tonight, and then at Bran by the stove, and then at the dark window where the hill is.',
    'She said *Nine*. Then a word with a question in it. I think she was asking me.'
  ]);
  S.choice.options = [{ label: 'Stay home', go: 'home' }, { label: 'Go to the National', go: 'national' }];

  before('national', sc('p-national', 'The National', 'December', 'show:winter:day', [
    'The National is a valley full of people and trucks and dogs who all look like Duchess. Danny drove. Bran stayed home with the neighbor’s girl, asleep, wrapped in the old coat.',
    'Mags held my face in her hands before we went out. She said a lot of words. I knew three. *Good*. *Nine*. *Home*.'
  ]));
  before('home', sc('p-home', 'Home', 'December', 'snow:snow:night', [
    'We did not go. On the night of the trial, the snow came in hard and the wolf came with it, and there was nobody on the farm but Mags and Danny and Bran and me.',
    'Mags lit the lantern. Danny held the gate. Bran lay by the door. It was my turn.'
  ]));

  part = 'Endings';
  S.endings.champion = [sc('e-champion', 'Champion', 'December', 'show:winter:dusk', [
    'The loudspeaker said my name last, and loudest. A cup, a check, a crowd. Duchess came over and touched her nose to mine, once, and went back to Gil.',
    'Gil shook Mags’s hand for a long time. Danny was on the phone, saying _no, no, we’re keeping it_ in a voice like a boy’s.'
  ]), sc('e-champion2', 'New Year', 'January', 'farm:winter:night', [
    'The money from the trial and the money from the tin paid off the long letters. Danny stays on weekends now. He is learning the whistles.',
    'Bran saw the new year in. He lay by the stove with the cup next to his head, and Mags filled it with water for him, and he drank from it, because he had earned it more than anyone.',
    'I am Nine. I live on a hill. That will do.'
  ])];
  S.endings.second = [sc('e-second', 'Second', 'December', 'show:winter:dusk', [
    'Duchess won. Of course she did. I came second, and nobody had ever come second to her by so little, the man in the tie said.',
    'Gil came across the field afterward with his hat in his hand. He said a long thing to Mags, slowly. I caught *the hill* and *rent* and *as long as you like*.'
  ]), sc('e-second2', 'Neighbors', 'January', 'farm:winter:night', [
    'Gil bought the low fields. Not the farm. Just the low fields, and he rents them back to Mags for a dollar a year, and they argue about it at the fence every Sunday.',
    'Danny stays. Bran saw the new year in by the stove. Duchess and I work the boundary together now, two halves of something.',
    'Next year, Mags says. I know *next year*. It means there will be one.'
  ])];
  S.endings.home = [sc('e-home', 'The Night of the Trial', 'December', 'snow:snow:night', [
    'I brought them all in through the snow, past the wolf and into the light. Every one. Forty-one last, from the kiln, walking slow.',
    'Danny closed the gate. He stood with his hands on it for a long time. Then he took out his phone and called the man in the clean coat and said, _no_.'
  ]), sc('e-home2', 'Home', 'January', 'farm:winter:night', [
    'We did not win anything. The tin paid some, and Danny paid some, and the rest, Mags says, the hill will pay, slowly, the way it always has.',
    'Bran saw the new year in by the stove. In the morning he went out with me one more time, just to the gate, and lay down there in the sun.',
    'I came from Kennel Nine. Now I come from here.'
  ])];
  S.endings['home-calm'] = [S.endings.home[0], sc('e-homecalm', 'Quiet', 'January', 'farm:winter:night', [
    'Not one of them ran. Mags said so afterward, to Danny, twice, as if she wanted him to remember it.',
    'We did not win anything. The tin paid some, and Danny paid some, and the rest the hill will pay, slowly. Danny is staying. He has my old box in his room.',
    'Bran saw the new year in by the stove, his head on my back. I came from Kennel Nine. Now I come from here.'
  ])];
  S.endingNames = { champion: 'Champion', second: 'Second to Duchess', home: 'Home', 'home-calm': 'Home, and quiet' };

  (typeof module === 'object' && module.exports ? module.exports = S : window.__sheepdogStory = S);
})();
