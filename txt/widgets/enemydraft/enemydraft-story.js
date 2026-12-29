/* Enemy Draft: the campaign. Six lands, 51 battles, the letters both armies send to the depot at Wending Ford, five endings.
 * A battle: who you favor (the other army sends the requisition and gets what you send), the pool, six strips from your
 * camp to theirs ("ground+feature lane"), the sky, and what is special. sol: picks that win it at Normal (checked by the test).
 */
(function () {
  const people = {
    nico:    { name: 'Nico Brandt', role: 'clerk of the depot, fifteen' },
    ruy:     { name: 'Field Marshal Benedek Ruy', role: 'the Duchy of Osk' },
    stoat:   { name: 'Alderman Petra Stoat', role: 'Treasurer-General, the Hollin Towns' },
    pruitt:  { name: 'Mrs. Agathe Pruitt', role: 'Quartermaster, Depot Four' },
    tibo:    { name: 'Corporal Tibo Hask', role: 'drummer, both sides' },
    ottilie: { name: 'Ottilie Brash', role: 'cook, both sides, formerly a ship' },
    jory:    { name: 'Jory', role: 'giant, dictated to Nico' },
    abbot:   { name: 'Abbot Teodric', role: 'the Wending Wood, keeper of Margery' },
    fenwick: { name: 'Ivo Fenwick', role: 'Crown Assessor' }
  };
  // [id, from, text]
  const L = [
    // ---- 1 Wending Ford
    ['a1.1', 'stoat', 'Requisition No. 1. Item: six figures, fit for marching, for the Ferry Road. Item: one receipt. The Towns will pay at the usual rate, which is late. Send nothing that eats more than it fights.'],
    ['a1.2', 'nico', 'Q.M., the Duchy wants men for the Ferry Road too. Same road, same morning. I said we’d split the shelf: whatever the Towns don’t get goes east to the Marshal. That seems fair. Fair is what we do here, I think?'],
    ['a1.3', 'ruy', 'QUARTERMASTER! The Ferry Road is ours, and the figures you left me stood like oaks! I have ordered a medal struck. It will be very large. Who is the clerk who signs the margin with a little drawing of a duck?'],
    ['a2.1', 'ruy', 'Quartermaster, the Toll Bridge must fall to the Duchy by Thursday, Friday at the latest; I sit for a portrait on Saturday. Send me archers! Archers are what a marshal looks at from a hill.'],
    ['a2.2', 'nico', 'The sky over the bridge is the color of the Marshal’s ink. I’d bring a coat. Do archers bring coats?'],
    ['a2.3', 'stoat', 'Receipt enclosed for the Toll Bridge. The Duchy’s archers stood in the rain like wet laundry. Whoever chose them chose well. I do not like owing people. Itemize what I owe you.'],
    ['a3a.1', 'stoat', 'Requisition No. 4. Miller’s Rise. A cousin of a cousin has offered the Towns two generals. I do not want two generals. Two generals is how you get no general. Send what you think best.'],
    ['a3a.2', 'nico', 'The miller came by to complain that both armies trampled his barley. I gave him a sack of oats from each side’s account and wrote “barley” on both. Is that a lie or bookkeeping?'],
    ['a3b.1', 'ruy', 'The Long Meadow, Quartermaster! Grass to the horizon, a place made for cavalry by a generous Providence. Send me horses! Send me a lance with a ribbon on it!'],
    ['a3b.2', 'stoat', 'The Long Meadow is ours. The Marshal is said to have wept into his plume. I have sent him a bill for the plume.'],
    ['a4a.1', 'fenwick', 'To the depot at Wending Ford, from the Office of the Crown Assessor. The ferry toll is held in trust by this office while the war continues. A collector will march with the Towns to see the trust respected. Kindly include him.'],
    ['a4a.2', 'nico', 'The fog lifted at noon and the collector was standing alone in the reeds, counting. He asked me which side owns the depot. I said the depot owns the depot. He wrote that down.'],
    ['a4b.1', 'ruy', 'A shepherd has offered his flock to the Duchy as a moving wall. I think it is genius. My staff think it is sheep. Include him, and some hounds, for dignity.'],
    ['a4b.2', 'stoat', 'Item: one flock, returned to its shepherd, minus four. Item: hounds, fed. I am told the hounds ate the wall.'],
    ['a5a.1', 'pruitt', 'Depot Four to Depot Nine. The Marshal tells me you supply his left wing; I supply his right. This week I am also lending the Towns a hand, which is irregular, but so is your clerk’s handwriting. I’ll send you my leftovers. Do try to keep up.'],
    ['a5a.2', 'nico', 'Q.M., who is Pruitt? Her letter is typed. Who owns a typewriter? I dislike her already. Respectfully.'],
    ['a5a.3', 'pruitt', 'Adequate. Your spearmen were very straight. Mine are straighter.'],
    ['a5b.1', 'ruy', 'The orchard wall stands between the Duchy and its apples. I require something that opens walls: a sapper, a catapult, or a sufficiently angry man.'],
    ['a5b.2', 'nico', 'The wall didn’t open and the apples are fine. The Towns are making cider. They sent us a jug. I logged it as “ammunition.”'],
    ['a6.1', 'stoat', 'Requisition No. 9: the Ford. The whole Towns column crosses at dawn. Seven figures. If the Ford falls, the war is half done. If it doesn’t, it isn’t. That is all the strategy I have; I am a treasurer.'],
    ['a6.2', 'ruy', 'Tomorrow, the Ford! I have arranged for the wind to be at my back. If it isn’t, find me someone who arranges wind.'],
    ['a6.3', 'nico', 'Q.M., I worked it out tonight. Every figure on our shelf goes to one army or the other, and we choose which. We choose who wins. Do they know? Should we tell them? I’m going to sit on the step for a while.'],
    ['a6.4', 'nico', 'I’ve thought about it. I won’t tell anyone. But I’ve started a second ledger: what we sent, where, and why. Somebody should write it down.'],
    // ---- 2 The Peat Marches
    ['b1.1', 'ruy', 'The Marches! Peat, Quartermaster, is merely land that has not made up its mind. Send me horses to make it decide.'],
    ['b1.2', 'nico', 'Second ledger, entry one: the Marshal wants horses in a bog. If we send them, he loses. If we don’t, he loses slower. Q.M. says slower is also a choice.'],
    ['b1.3', 'stoat', 'The Causeway held. A snail took it at a pace I can only call fiscal. I would like six more.'],
    ['b2a.1', 'tibo', 'To the quartermaster. Corporal Tibo Hask, drum. You sent me to the Duchy in summer and the Towns in fall. I don’t mind. I only want to know which song to play. The moths here go for any light. Last night they ate a lantern.'],
    ['b2a.2', 'tibo', 'Played the Duchy’s march tonight and caught myself drumming the Towns’ ending. Nobody noticed. A cook on the other side clapped.'],
    ['b2b.1', 'ruy', 'The ditches are full of eels and Townsmen, and I am informed the Townsmen swim better. Unacceptable. Send me swimmers. Can a horse swim?'],
    ['b2b.2', 'nico', 'A horse can swim. It doesn’t want to. Neither did the Marshal’s.'],
    ['b3a.1', 'stoat', 'Requisition No. 14. A man calling himself a rainmaker has offered the Towns his services at a reasonable fee. I distrust reasonable fees. The bog road is dry and our snail is sulking.'],
    ['b3a.2', 'ottilie', 'To the depot. Ottilie Brash, cook: currently Towns, formerly Duchy, formerly a ship. A drummer across the bog plays the wrong ending to every march. Tell him I noticed. Don’t tell him I said so.'],
    ['b3b.1', 'tibo', 'Quartermaster, I’ve written a letter for the cook with the loud laugh in the Towns’ kitchen. If she ends up on your shelf, could it go with her? Fold it twice. It’s mostly about soup.'],
    ['b3b.2', 'nico', 'Second ledger, entry six: we are a post office now.'],
    ['b3b.3', 'ottilie', 'Got it. It was about soup. Tell the drummer to salt at the end, not the start, and that he plays like someone apologizing. Nicely.'],
    ['b4a.1', 'pruitt', 'Depot Four. I am sending the Towns my moths and you my worst. Keep your lantern away from your own lines. Incidentally, your figures to the Towns last month were curiously unfit for the ground. As if chosen for it.'],
    ['b4a.2', 'nico', 'Q.M.! She knows! Or suspects. Do we answer her? Not answer? I’ve chewed through the pencil.'],
    ['b4a.3', 'pruitt', 'You answered with figures rather than ink. Wise. Mine have been chosen the same way, for years. I thought I was the only one.'],
    ['b4b.1', 'jory', 'Jory here, the big one. The peat cutters say I’m sinking the road. Mum’s turnips need lifting before the frost. Whoever wins, can I go home after? (He also says thank you for the boots. — N.)'],
    ['b4b.2', 'nico', 'Jory sank to his knees in the peat and stayed there, smiling. He said it was the first sit-down he’d had since spring.'],
    ['b5.1', 'stoat', 'Requisition No. 19, the Drowned Church. Seven figures. The engineers say the bell tower is the only dry place in the Marches, which makes it strategy. I think it makes it a bell tower.'],
    ['b5.2', 'ruy', 'Quartermaster, for your ledger only. I am tired. The Marches are cold and my wife writes that the roses have blight. I would not mind if this war ended. I would mind very much if it ended badly. Burn this.'],
    ['b5.3', 'nico', 'We didn’t burn it. It’s in the second ledger, under “the Marshal has roses.”'],
    // ---- 3 Abbot's Wood
    ['c1.1', 'abbot', 'From Abbot Teodric of the Wending Wood. The armies intend to fight in our oak glade. Margery sleeps there until the thaw. She is a bear. Please send nothing loud. I would rather not write this letter twice, and Margery would rather not read it.'],
    ['c1.2', 'abbot', 'Margery woke. She has no interest in your war; she had an interest in a drummer’s lunch. I have sent her a basket of apples by way of apology from both sides, charged to the depot.'],
    ['c2a.1', 'stoat', 'Requisition No. 22. The charcoal burners will sell the Towns “rockets for celebrations.” Which celebrations, they don’t say. The wood is dry. Do with this what a sensible person would.'],
    ['c2a.2', 'nico', 'Half the wood burned. The Abbot wrote a letter so cross it scorched the envelope. I am only partly joking about the envelope.'],
    ['c2b.1', 'fenwick', 'From the Crown Assessor. Highwaymen in the Abbot’s Wood have relieved my collector of the ferry receipts. The Crown expects them recovered. A general with a heavy purse marches with the Towns. Do protect him.'],
    ['c2b.2', 'nico', 'The bandits robbed the general. The tax collector robbed the bandits. The general fined the collector. I’ve drawn a diagram and it’s still a circle.'],
    ['c3a.1', 'abbot', 'The abbey bees are in the south glade. They are not partisans. They are, however, easily provoked: chiefly by horses, and by people who say “just a few bees.”'],
    ['c3a.2', 'ruy', 'I lost to bees, Quartermaster. Write that in no ledger at all.'],
    ['c3b.1', 'ottilie', 'To the drummer, by way of the depot. Here is a recipe: leek and barley, enough for two kitchens. If your lot and mine camp in the same glade tonight, put it on at dusk and see who comes. I’ll do the same.'],
    ['c3b.2', 'tibo', 'To the cook. Put it on at dusk. Three of yours came over the ditch with bowls. We didn’t talk about the war. One of them knew my uncle.'],
    ['c3b.3', 'nico', 'Second ledger: twelve soldiers of two armies ate soup in the dark and went back to their own sides before dawn. Neither marshal knows. I feel like I swallowed a candle.'],
    ['c4a.1', 'pruitt', 'Depot Four. Since we are being honest in figures: the Marshal asked me to win this war in July. The Alderman asked me to lose it gracefully in August. I have been doing both, badly. Here are some balloons. I loathe balloons.'],
    ['c4a.2', 'pruitt', 'My falconer refuses to work for me again. He says I chose his side for him. He’s right. I would like to stop choosing for people. I don’t know how. Do you?'],
    ['c4b.1', 'abbot', 'A man in a fez offers to make Margery fight for whoever pays him. Margery has not been consulted. I will bless whichever side does not hire him. Unofficially.'],
    ['c4b.2', 'nico', 'Margery went back to sleep on a pile of Duchy cloaks. The Abbot says it’s the warmest she’s been in years. He has billed both armies for the cloaks.'],
    ['c5.1', 'stoat', 'Requisition No. 29. I will write this once. The Towns cannot afford another year. If the Duchy wins the wood, I can tell the council we were beaten by fire and weather, not by money. A treasurer can survive that defeat. Seven figures. Do not repeat this.'],
    ['c5.2', 'nico', 'Q.M., the Alderman just asked us to let her lose. The Marshal asked too, sort of, in the Marches. They both want out and neither can say so. Is that the whole war? Two people who can’t say one thing?'],
    ['c5.3', 'ruy', 'The wood is ours! The Alderman sent a very polite note and a cheese. I have never been so frightened.'],
    // ---- 4 The Salt Pans
    ['d1.1', 'fenwick', 'From the Crown Assessor. The Salt Road is a Crown road. Both armies will pay the war levy per figure per mile; snails by weight. I trust the depot’s ledgers will reflect this. I should like to see them.'],
    ['d1.2', 'nico', 'He wants to see the ledgers. Which ledger? I’m sleeping on the second one.'],
    ['d1.3', 'stoat', 'Our snails dried out halfway down the Salt Road and the Duchy’s did not. I begin to suspect geography of favoritism. Receipt enclosed.'],
    ['d2a.1', 'stoat', 'Requisition No. 32. Two mirror knights have arrived from the coast and want to fight for the Towns. They are very shiny and very expensive. If the sun is wrong, they are merely expensive. You decide.'],
    ['d2a.2', 'nico', 'The sun came up behind the Duchy and the mirrors flashed it straight into the Towns’ own archers. The Marshal called it divine favor. I called it Tuesday.'],
    ['d2b.1', 'fenwick', 'The booth at Salt Cross will be kept by two of my collectors. They are impartial: they take from whoever has the most. I believe it the fairest system ever devised.'],
    ['d2b.2', 'stoat', 'The collectors took my generals’ pay at the booth and both generals sulked for the whole battle. I have never sympathized with a sulk more.'],
    ['d3a.1', 'tibo', 'To the cook. I’m in the salt now. Our jester does the Marshal so well the Marshal laughs. Yesterday he did the Alderman and the Towns’ sentries laughed too, across the line. A whole minute nobody fought.'],
    ['d3a.2', 'ottilie', 'To the drummer. A minute is a start. Send me the jester’s best line and I’ll teach it to our pickets. If both sides laugh at one joke, who is the enemy? Also: wear a hat. You burn.'],
    ['d3a.3', 'nico', 'Second ledger: the line was “How many marshals does it take to win a war? We’ll let you know.” Both sides laughed. I don’t think it’s funny. I think it’s true.'],
    ['d3b.1', 'ruy', 'The well at Dry Cross is dry, Quartermaster, which is how it got the name, which nobody told me. My heavy horse are wilting. Send me a cook who can make soup from salt.'],
    ['d3b.2', 'ottilie', 'To the depot. The Marshal’s cook came to our lines for water. We gave it. Put that in your book, whichever is the true one.'],
    ['d4a.1', 'pruitt', 'Depot Four. I have found something in my old ledgers. The ferry toll this war is about has been paid to the Crown Assessor since the first week. Both sides pay him a levy to fight over a toll he collects. Nobody has audited him. As of today, I am.'],
    ['d4a.2', 'nico', 'She’s going after Fenwick. Do we help? We have the second ledger, every figure we sent and why. That’s either evidence or a confession.'],
    ['d4a.3', 'pruitt', 'Thank you for the figures; they made my point better than my letter. Keep your second ledger dry. The Assessor will inspect both depots in the spring.'],
    ['d4b.1', 'stoat', 'Requisition No. 37. The Duchy has hired two men who have worn both our colors. They change sides at about the quarter hour, toward whoever is winning. I don’t hold it against them. Half my council does the same.'],
    ['d4b.2', 'nico', 'The turncoats switched twice in one battle and ended up shaking hands with each other. They asked if the depot has work. I said we’d think about it. They’d understand the job.'],
    ['d5.1', 'stoat', 'Requisition No. 40. The Glass Flats. Seven figures. I enclose, unofficially, a list of councilors who would vote for peace if the Towns lost here “with dignity.” I don’t know what dignity weighs. You seem to.'],
    ['d5.2', 'fenwick', 'A courtesy note. The Crown observes that Depot Nine’s requisitions match both armies’ defeats with remarkable regularity. I’m sure there is an innocent explanation. I look forward to hearing it in the spring.'],
    ['d5.3', 'nico', 'He knows. Not everything, but enough. I’ve wrapped the second ledger in oilcloth and put it in the flour barrel. Ottilie says nobody ever looks in the flour.'],
    // ---- 5 Kettle Pass
    ['e1.1', 'ruy', 'The Pass, Quartermaster! The capital beyond! I can smell the parade. I require goats. I am told goats are the horses of mountains. I am told this by a goat.'],
    ['e1.2', 'stoat', 'The Switchbacks are ours. We lost two goats, who have apparently joined the Duchy. Item: two goats, outstanding.'],
    ['e2a.1', 'stoat', 'Requisition No. 43. The road crosses the frozen tarn. The council has bought, at great cost, a knight and a siege snail. Please explain to the council, gently, what ice is.'],
    ['e2a.2', 'nico', 'The ice broke under the Towns’ snail and it floated, which surprised everyone, the snail most. It’s stuck in the middle of the tarn. Both armies take turns feeding it.'],
    ['e2b.1', 'jory', 'Jory again. They’ve put me with the Duchy and my cousin Bram with the Towns. Bram’s bigger. Send us the same way and we fight together. Don’t, and we fight each other, and Mum will hear. (He means it. He cried a bit. — N.)'],
    ['e2b.2', 'jory', 'We didn’t hit each other. We sat down in the road and everyone walked around us. Bram says thank you. Mum says thank you. The turnips are lifted.'],
    ['e3a.1', 'ottilie', 'To the drummer. Snowed into a shepherd’s hut on the pass with four of mine and, as of an hour ago, three of yours, who knocked. We have barley, one onion and a fiddler. Come if you can find it. Follow the smell.'],
    ['e3a.2', 'tibo', 'To the cook. Found it. Brought the drum. Your fiddler and I played two marches at once and it came out a dance. We were up all night. I’d like to open a canteen. On the ford, maybe, where both sides come.'],
    ['e3a.3', 'nico', 'Second ledger: the canteen has a name. “The Wrong Ending.” Tibo says it’s because he always plays one. Ottilie says it’s how wars should end.'],
    ['e3b.1', 'ruy', 'The Kettle Gate! The last door to the capital! I require sappers, siege engines, and something that eats walls. Do you have a snail that eats walls? Apparently you do. Send it.'],
    ['e3b.2', 'stoat', 'The gate held. The Marshal’s snail is sitting outside it, looking at the wall as if it owes him money. I have some sympathy.'],
    ['e4a.1', 'pruitt', 'Depot Four, nearly in person. I’m coming up the pass with my last shelf and my old ledgers. This is the last battle in which I send you rubbish. After it, I’d like to sit down with you, the Alderman, the Marshal and a table. A large table, with sand on it.'],
    ['e4a.2', 'pruitt', 'I have arrived. Your clerk is taller than his handwriting. We compared ledgers. Between us we can prove the Assessor took a levy on every figure either of us ever sent. He has been paid by the war, for the war.'],
    ['e4b.1', 'fenwick', 'To Depot Nine. My fort at the top of the pass will be held for the Crown by men of neither army. I recommend the depot support them. I recommend it in the strongest terms, with reference to certain ledgers.'],
    ['e4b.2', 'nico', 'The Assessor’s fort fell to the Towns by afternoon. He wasn’t in it. The Marshal says he has gone down to the lake, to the palace, “to explain the war to the Duke.”'],
    ['e5.1', 'stoat', 'Requisition No. 48. The Pass. After this there is only the lake, the Duke, and whatever the Assessor is telling him. I would like to arrive at that conversation with my army mostly alive.'],
    ['e5.2', 'ruy', 'I write to you as one tired man to another. Whatever happens on the pass, I will go to the palace and say the war was a mistake, and mine. I would rather say it standing on a hill I have just taken.'],
    ['e5.3', 'nico', 'Everybody is going to the lake: the Marshal, the Alderman, Mrs. Pruitt, the Assessor, Tibo, Ottilie, Jory and Bram, and the snail, by cart. I’ve packed both ledgers and a sandwich.'],
    // ---- 6 Lake Osk
    ['f1.1', 'fenwick', 'The Duke has asked me to settle the war on the lakeshore with one more engagement, under my supervision. Depot Nine will supply, as usual. My own clerk will supply alongside you. I’m sure he will choose wisely.'],
    ['f1.2', 'pruitt', 'His clerk drafts like a man reading answers off his sleeve. Beat him, and the Duke will start asking who really chooses these armies.'],
    ['f1.3', 'nico', 'The Duke watched from the boathouse roof with a telescope and a cold. He asked who the depot people were. Mrs. Pruitt said, “The only adults in this war.” He laughed, then sneezed for a long time.'],
    ['f2a.1', 'stoat', 'Requisition No. 50. The boathouse, at night. The Duke likes a show. I don’t. Send the Towns whatever won’t drown.'],
    ['f2a.2', 'nico', 'The Duke applauded the boathouse battle. The Marshal bowed. The Alderman sent the Duke a bill for the applause.'],
    ['f2b.1', 'ruy', 'The lake has frozen at the edge and the Duke’s people have built a fair on it. We are to fight among the stalls. The Duke says it will be festive. I shall need a jester. I shall need several.'],
    ['f2b.2', 'ottilie', 'We set up a soup stall at the fair and both armies queued, in uniform, politely. Then they went and fought beside the hot chestnuts. I’ve never been so confused or so busy.'],
    ['f3a.1', 'pruitt', 'The Assessor has moved his strongbox onto a barge and drafts against us himself. The toll receipts are aboard. If the barge reaches the far shore, so does he.'],
    ['f3a.2', 'nico', 'We caught the barge. The strongbox held four years of ferry receipts and a ledger of levies paid by both armies. A better book than ours: more numbers, fewer ducks.'],
    ['f3b.1', 'nico', 'The Duke wants to see how we do it: one battle drafted on the palace sand table, in front of him. Everyone is watching. I have ironed my shirt. Twice.'],
    ['f3b.2', 'nico', 'The Duke watched every pick. At the end he said, “So it was you.” Then, “Thank goodness it was somebody.” Then he asked us to finish it. Choose how, he said.'],
    ['fD.1', 'ruy', 'Let me win the lake, Quartermaster. One last hill, one last parade, and then the roses. I promise to be insufferable for only a week.'],
    ['fT.1', 'stoat', 'Let the Towns win the lake. I will make the Duchy pay for the bridge and the Assessor pay for the war, and I will itemize both.'],
    ['fE.1', 'pruitt', 'Here is the trick neither of them can do alone: a battle both armies lose. Nobody routed, nobody crowned, enough of the other side walking home that nobody can call it a victory. Then they can both stop.'],
    ['fS.1', 'ottilie', 'Send them to the ford with full bowls: Tibo’s drum, my pot, Jory and Bram sitting in the road. Keep the kitchen standing. Let them try to fight around that.'],
    ['fP.1', 'pruitt', 'With both ledgers on the table the Duke can see where the war’s money went. The Assessor drafts against us one last time. Beat him quickly, before he gets to the fireplace with his books.'],
    // ---- endings
    ['endD.1', 'ruy', 'The parade went twice around the lake. The Towns paid for the bridge, and the Assessor was given a smaller office somewhere colder. I have retired to the roses. They are recovering. So am I.'],
    ['endD.2', 'stoat', 'The council blames me, which is correct. I have opened a small accounting firm. My first client is the Duchy, which cannot add.'],
    ['endD.3', 'nico', 'We closed the second ledger. Under the last line I wrote: “Somebody had to lose. We chose well enough.” Q.M. underlined “enough.”'],
    ['endT.1', 'stoat', 'The Duchy pays for the bridge in ten installments. The Assessor pays back his levies in forty. I have never been so happy, and I am keeping it to myself.'],
    ['endT.2', 'ruy', 'I have been defeated with great dignity and only a few plumes. I am writing my memoirs. Chapter one is about you, though I have changed your name to “a shadowy figure.”'],
    ['endT.3', 'nico', 'Second ledger, last line: “The Towns won. The Duchy lost well.” I think that’s the best thing you can say about a side.'],
    ['endE.1', 'ruy', 'Nobody won at the lake. Both armies walked home through the snow, cursing the weather and the depot. The Duke declared the matter “exhausted.” I have never been so grateful for a word.'],
    ['endE.2', 'stoat', 'Item: one war, lost by both parties, at reasonable cost. Item: one bridge, toll-free. Item: my thanks, which I seldom give, so don’t spend it all at once.'],
    ['endE.3', 'nico', 'Nobody knows. That’s the strangest part. Every year on the anniversary the Marshal sends the depot a cheese, and the Alderman sends a bill for it.'],
    ['endS.1', 'tibo', 'The armies met at the ford and found a canteen in the middle of it. The Wrong Ending serves both sides, no uniforms at the table. I play a march with a different ending every night.'],
    ['endS.2', 'ottilie', 'The Marshal and the Alderman came to supper and argued about salt. Nobody has fought since. I’m told this is called a truce. I call it Tuesday stew.'],
    ['endS.3', 'nico', 'The war ended because the soldiers stopped, and nobody has managed to start it again. I closed the second ledger and opened a tab.'],
    ['endP.1', 'pruitt', 'The Duke read both ledgers in one night. The Assessor was found trying to buy a boat. The toll is abolished, and Depots Four and Nine are now one office, the Ministry of Supply: a grand name for two people and a clerk.'],
    ['endP.2', 'stoat', 'The levies were returned to both treasuries. I wept. Only a little. Over the numbers.'],
    ['endP.3', 'nico', 'Mrs. Pruitt and Q.M. argue about everything, all day, at one desk. It’s the most peaceful thing I’ve ever heard.']
  ];
  const letters = {};
  L.forEach(x => { letters[x[0]] = { from: x[1], text: x[2] }; });

  // ---- the lands, row by row: one battle of each row is fought; the next row opens after a win
  const lands = [
    { name: 'Wending Ford', blurb: 'The depot sits on the ford with a ledger, a sand table and a clerk. The Duchy of Osk holds the east bank, the Hollin Towns the west. Both think the depot is theirs.', rows: [['a1'], ['a2'], ['a3a', 'a3b'], ['a4a', 'a4b'], ['a5a', 'a5b'], ['a6']] },
    { name: 'The Peat Marches', blurb: 'Downriver the ford becomes a bog both armies call home soil: fog in the mornings, moths at night, roads that sink if you look at them.', rows: [['b1'], ['b2a', 'b2b'], ['b3a', 'b3b'], ['b4a', 'b4b'], ['b5']] },
    { name: 'Abbot’s Wood', blurb: 'Above the Marches the road climbs into old forest owned by an abbey, a she-bear named Margery, and nobody else, according to the abbey.', rows: [['c1'], ['c2a', 'c2b'], ['c3a', 'c3b'], ['c4a', 'c4b'], ['c5']] },
    { name: 'The Salt Pans', blurb: 'South of the wood the road crosses salt flats where the light hurts, the wells belong to the Crown, and the Crown’s man has built a toll booth in the middle of nothing.', rows: [['d1'], ['d2a', 'd2b'], ['d3a', 'd3b'], ['d4a', 'd4b'], ['d5']] },
    { name: 'Kettle Pass', blurb: 'The last road to the capital climbs the Kettle: a fort at the top, a frozen tarn halfway, and snow that comes whenever someone says it won’t.', rows: [['e1'], ['e2a', 'e2b'], ['e3a', 'e3b'], ['e4a', 'e4b'], ['e5']] },
    { name: 'Lake Osk', blurb: 'The Duke’s palace stands on the lake, with a sand table in its great hall. Every road of the war ends here, and so does the war, one way or another.', rows: [['f1'], ['f2a', 'f2b'], ['f3a', 'f3b'], ['fD', 'fT', 'fE', 'fS', 'fP']] }
  ];
  // id: [name, favor, pool, strips, sky, extra]
  const B = {
    a1:  ['The Ferry Road', 'duchy', 'spear spear lancer knight archer cook drummer swords recruit poet cart shield', 'meadow road river+bridge1 mud mud meadow', 'clear', { shown: 2 }],
    a2:  ['The Toll Bridge', 'towns', 'archer archer slinger xbow halberd swords veteran coward recruit drummer shield lancer', 'meadow road river+bridge1 river meadow hill', 'rain', {}],
    a3a: ['Miller’s Rise', 'duchy', 'archer xbow catapult spear swords knight lancer cook oldgen younggen recruit herald', 'hill meadow road meadow hill hill', 'sun', { from: 0 }],
    a3b: ['The Long Meadow', 'towns', 'lancer knight horsearcher spear spear halberd archer drummer coward recruit cart swords', 'meadow meadow road meadow meadow road', 'wind', { from: 1 }],
    a4a: ['Fog on the Ferry', 'duchy', 'archer archer xbow lantern swords spear coward drummer veteran taxman knight cook', 'meadow river+bridge0 meadow road river meadow', 'fog', {}],
    a4b: ['The Sheepfold', 'towns', 'shepherd wolves wolves huntsman archer spear swords lancer recruit cook drummer halberd', 'meadow hill meadow meadow+hay1 hill meadow', 'clear', {}],
    a5a: ['Depot Four', 'duchy', 'spear swords archer lancer knight cook drummer poet coward recruit shield halberd', 'meadow road river+bridge1 meadow hill mud', 'clear', { rival: true }],
    a5b: ['The Orchard Wall', 'towns', 'sapper spear swords archer xbow catapult halberd recruit cook drummer shield veteran', 'meadow meadow meadow+gate1 meadow road meadow', 'clear', {}],
    a6:  ['The Ford', 'duchy', 'spear spear lancer knight archer xbow cook drummer coward oldgen younggen taxman shield swords', 'meadow road river+bridge1 river road hill', 'wind', { from: 1, foe: 7 }],

    b1:  ['The Causeway', 'towns', 'stilts knight lancer spear archer swimmer cook drummer shield snail recruit swords', 'mud road mud river road mud', 'rain', {}],
    b2a: ['Lantern Night', 'duchy', 'moths moths lantern archer xbow drummer swords spear knight coward cook veteran', 'meadow mud road mud meadow forest', 'night', {}],
    b2b: ['The Eel Ditches', 'towns', 'swimmer swimmer stilts archer slinger knight lancer spear swords cook recruit shield', 'river mud river+bridge2 river mud meadow', 'fog', {}],
    b3a: ['The Bog Road', 'duchy', 'stilts stilts rainmaker archer huntsman snail knight shield spear cook moths lantern', 'mud mud road mud forest mud', 'clear', {}],
    b3b: ['Marrow Fen', 'towns', 'snail scarecrow archer archer xbow drummer cook moths swords spear recruit lantern', 'mud river meadow mud road mud', 'fog', { tag: 'letters' }],
    b4a: ['Pruitt’s Moths', 'duchy', 'moths moths lantern drummer archer swords spear knight cook coward recruit veteran', 'mud meadow road mud forest mud', 'night', { rival: true, tag: 'pruitt' }],
    b4b: ['The Peat Cutters', 'towns', 'sapper stilts swimmer giant cook halberd archer slinger lantern recruit spear shield', 'mud road mud forest+hay1 mud river', 'rain', {}],
    b5:  ['The Drowned Church', 'duchy', 'moths lantern snail stilts swimmer rainmaker knight archer xbow drummer cook spear shield veteran', 'river mud road meadow+shrine1 mud river', 'fog', { rival: true, foe: 7 }],

    c1:  ['Margery Sleeps', 'towns', 'drummer beartamer wolves huntsman archer spear swords knight cook giant recruit shield', 'forest meadow forest+bear1 meadow forest meadow', 'clear', {}],
    c2a: ['The Charcoal Burners', 'duchy', 'fireworks fireworks archer bandit wolves lancer spear swords cook drummer rainmaker shield', 'forest forest meadow forest forest+hay0 meadow', 'wind', { from: 0 }],
    c2b: ['The Bandit Road', 'towns', 'bandit bandit taxman knight oldgen swords archer spear cook drummer recruit huntsman', 'forest road forest road forest meadow', 'night', {}],
    c3a: ['The Hives', 'duchy', 'beekeeper wolves wolves lancer knight huntsman archer spear swords cook fireworks shield', 'meadow forest+hives1 meadow forest meadow forest', 'clear', {}],
    c3b: ['Ottilie’s Soup', 'towns', 'cook cook giant witch chaplain archer spear swords drummer recruit wolves huntsman', 'forest meadow forest meadow forest meadow', 'night', { tag: 'letters', goal: { k: 'spare', n: 3 } }],
    c4a: ['Pruitt’s Falcon', 'duchy', 'falconer balloon balloon moths archer spear swords knight cook drummer lantern huntsman', 'meadow forest meadow forest meadow hill', 'wind', { from: 1, rival: true, tag: 'pruitt' }],
    c4b: ['The Abbot’s Bargain', 'towns', 'beartamer drummer fireworks giant wolves archer spear swords cook chaplain witch recruit', 'forest meadow forest+bear1 meadow forest meadow', 'night', {}],
    c5:  ['The Burning Wood', 'duchy', 'fireworks fireworks rainmaker beekeeper beartamer wolves huntsman archer bandit knight spear cook shield drummer', 'forest forest+hives0 forest+bear2 forest forest+hay1 forest', 'wind', { from: 1, foe: 7 }],

    d1:  ['The Salt Road', 'towns', 'snail snail cart cook knight archer slinger swords spear mirror recruit drummer', 'sand road sand road sand meadow', 'heat', {}],
    d2a: ['Mirror Noon', 'duchy', 'mirror mirror archer archer xbow huntsman swords spear shield cook knight recruit', 'sand sand road sand sand hill', 'sun', { from: 0 }],
    d2b: ['The Assessor’s Toll', 'towns', 'taxman taxman oldgen younggen knight mirror swords smith brewer bandit spear cook', 'road sand road+gate1 road sand road', 'heat', {}],
    d3a: ['The Jester’s Joke', 'duchy', 'jester jester turncoat brewer chaplain smith swords spear archer cook knight coward', 'sand meadow road sand road sand', 'sun', { from: 1, tag: 'letters' }],
    d3b: ['The Dry Well', 'towns', 'cook giant knight shield mirror snail swords spear archer slinger brewer recruit', 'sand sand+shrine1 sand road sand sand', 'heat', {}],
    d4a: ['Pruitt’s Ledger', 'duchy', 'taxman bandit oldgen younggen herald knight swords mirror cook archer slinger spear', 'road sand road sand road sand', 'sun', { from: 1, rival: true, tag: 'pruitt' }],
    d4b: ['The Turncoat', 'towns', 'turncoat turncoat jester herald drummer swords spear archer knight cook shield brewer', 'sand road sand meadow sand road', 'wind', { from: 0 }],
    d5:  ['The Glass Flats', 'duchy', 'mirror mirror snail cook taxman turncoat jester knight archer xbow slinger swords spear shield', 'sand sand sand+gate1 sand sand road', 'sun', { from: 1, rival: true, foe: 7 }],

    e1:  ['The Switchbacks', 'towns', 'goatrider goatrider knight lancer archer xbow spear swords cook drummer catapult recruit', 'hill road hill road hill hill', 'snow', {}],
    e2a: ['The Frozen Tarn', 'duchy', 'giant knight snail stilts goatrider recruit archer slinger spear swords cook drummer', 'meadow ice ice road ice hill', 'clear', {}],
    e2b: ['Little Jory', 'towns', 'giant giant cook cook spear halberd archer swords recruit drummer shield lantern', 'hill road hill meadow hill road', 'snow', { goal: { k: 'spare', n: 2 } }],
    e3a: ['The Snowed-In Canteen', 'duchy', 'cook drummer fiddler poet giant goatrider spear swords archer shield recruit chaplain', 'hill ice hill road ice hill', 'snow', { tag: 'letters' }],
    e3b: ['The Kettle Gate', 'towns', 'sapper sapper catapult snail giant spear swords archer xbow cook shield recruit', 'road hill road+gate1 road hill road', 'wind', { from: 1 }],
    e4a: ['Pruitt Comes Up the Pass', 'duchy', 'goatrider catapult giant cook sapper archer xbow spear swords knight drummer shield', 'hill hill ice road hill+gate1 hill', 'snow', { rival: true, tag: 'pruitt', boost: { hp: 1.05 } }],
    e4b: ['The Assessor’s Fort', 'towns', 'taxman catapult catapult sapper snail oldgen knight mirror swords spear archer cook', 'road hill+gate1 hill road ice hill', 'clear', { boost: { hp: 1.05 } }],
    e5:  ['The Pass Itself', 'duchy', 'goatrider giant catapult sapper cook knight lancer archer xbow spear swords shield drummer veteran', 'hill ice hill+gate1 road ice hill', 'snow', { foe: 7, shown: 0, boost: { hp: 1.08 } }],

    f1:  ['The Lakeshore', 'towns', 'spear halberd lancer knight archer xbow cook drummer swimmer stilts coward shield', 'river meadow road river+bridge1 hill mud', 'rain', { rival: true, rivalName: 'The Assessor’s clerk' }],
    f2a: ['The Boathouse', 'duchy', 'swimmer swimmer stilts moths lantern archer knight spear cook drummer xbow shield', 'river river+bridge0 meadow river forest meadow', 'night', {}],
    f2b: ['The Ice Fair', 'towns', 'giant goatrider stilts knight snail cook drummer fiddler jester archer spear swords', 'ice ice road ice meadow ice', 'snow', {}],
    f3a: ['The Assessor’s Barge', 'duchy', 'taxman bandit oldgen younggen herald mirror knight cook archer xbow spear swords', 'river road river meadow road river', 'clear', { rival: true, rivalName: 'The Assessor’s clerk', boost: { hp: 1.05 } }],
    f3b: ['The Old Sand Table', 'towns', 'moths lantern fireworks rainmaker giant cook knight snail mirror archer spear swords coward taxman', 'forest+bear1 river mud road+shrine2 sand hill', 'night', { foe: 7, shown: 0, boost: { hp: 1.05 } }],
    fD:  ['The Duchy’s Parade', 'duchy', 'oldgen younggen herald knight lancer spear swords archer xbow cook drummer shield catapult veteran', 'meadow road hill road river+bridge1 meadow', 'sun', { from: 0, rival: true, rivalName: 'The Assessor’s clerk', foe: 7, ending: 'duchy', boost: { hp: 1.08 } }],
    fT:  ['The Towns’ Accounts', 'towns', 'taxman cart smith brewer swords spear halberd archer slinger cook drummer knight oldgen younggen', 'road meadow road river+bridge1 road sand', 'heat', { rival: true, rivalName: 'The Assessor’s clerk', foe: 7, ending: 'towns', boost: { hp: 1.08 } }],
    fE:  ['A War Lost Well', 'both', 'coward coward cart halberd poet herald spear swords knight archer cook drummer', 'meadow road river+bridge1 meadow road meadow', 'snow', { ending: 'even', need: 'balance', goal: { k: 'mercy', n: 3 } }],
    fS:  ['The Soup Truce', 'both', 'cook cook drummer fiddler giant giant poet chaplain spear swords archer shield', 'meadow road river+bridge1 road meadow meadow', 'snow', { ending: 'soup', need: 'letters', goal: { k: 'spare', n: 4 } }],
    fP:  ['Two Depots', 'both', 'taxman bandit oldgen younggen herald mirror knight cook archer xbow spear swords', 'road river+bridge1 road meadow road river', 'clear', { ending: 'two', need: 'pruitt', rival: true, rivalName: 'Assessor Fenwick', goal: { k: 'quick', n: 40 }, boost: { hp: 1.05 } }]
  };
  // letters before and after each battle
  const PRE = { a1: ['a1.1', 'a1.2'], a2: ['a2.1', 'a2.2'], a3a: ['a3a.1'], a3b: ['a3b.1'], a4a: ['a4a.1'], a4b: ['a4b.1'], a5a: ['a5a.1', 'a5a.2'], a5b: ['a5b.1'], a6: ['a6.1', 'a6.2'],
    b1: ['b1.1', 'b1.2'], b2a: ['b2a.1'], b2b: ['b2b.1'], b3a: ['b3a.1'], b3b: ['b3b.1', 'b3b.2'], b4a: ['b4a.1', 'b4a.2'], b4b: ['b4b.1'], b5: ['b5.1', 'b5.2'],
    c1: ['c1.1'], c2a: ['c2a.1'], c2b: ['c2b.1'], c3a: ['c3a.1'], c3b: ['c3b.1', 'c3b.2'], c4a: ['c4a.1'], c4b: ['c4b.1'], c5: ['c5.1', 'c5.2'],
    d1: ['d1.1', 'd1.2'], d2a: ['d2a.1'], d2b: ['d2b.1'], d3a: ['d3a.1', 'd3a.2'], d3b: ['d3b.1'], d4a: ['d4a.1', 'd4a.2'], d4b: ['d4b.1'], d5: ['d5.1', 'd5.2'],
    e1: ['e1.1'], e2a: ['e2a.1'], e2b: ['e2b.1'], e3a: ['e3a.1', 'e3a.2'], e3b: ['e3b.1'], e4a: ['e4a.1'], e4b: ['e4b.1'], e5: ['e5.1', 'e5.2'],
    f1: ['f1.1', 'f1.2'], f2a: ['f2a.1'], f2b: ['f2b.1'], f3a: ['f3a.1'], f3b: ['f3b.1'], fD: ['fD.1'], fT: ['fT.1'], fE: ['fE.1'], fS: ['fS.1'], fP: ['fP.1'] };
  const POST = { a1: ['a1.3'], a2: ['a2.3'], a3a: ['a3a.2'], a3b: ['a3b.2'], a4a: ['a4a.2'], a4b: ['a4b.2'], a5a: ['a5a.3'], a5b: ['a5b.2'], a6: ['a6.3', 'a6.4'],
    b1: ['b1.3'], b2a: ['b2a.2'], b2b: ['b2b.2'], b3a: ['b3a.2'], b3b: ['b3b.3'], b4a: ['b4a.3'], b4b: ['b4b.2'], b5: ['b5.3'],
    c1: ['c1.2'], c2a: ['c2a.2'], c2b: ['c2b.2'], c3a: ['c3a.2'], c3b: ['c3b.3'], c4a: ['c4a.2'], c4b: ['c4b.2'], c5: ['c5.3'],
    d1: ['d1.3'], d2a: ['d2a.2'], d2b: ['d2b.2'], d3a: ['d3a.3'], d3b: ['d3b.2'], d4a: ['d4a.3'], d4b: ['d4b.2'], d5: ['d5.3'],
    e1: ['e1.2'], e2a: ['e2a.2'], e2b: ['e2b.2'], e3a: ['e3a.3'], e3b: ['e3b.2'], e4a: ['e4a.2'], e4b: ['e4b.2'], e5: ['e5.3'],
    f1: ['f1.3'], f2a: ['f2a.2'], f2b: ['f2b.2'], f3a: ['f3a.2'], f3b: ['f3b.2'] };
  const endings = {
    duchy: { name: 'The Duchy’s Parade', line: 'The war ended with a parade. Most people remember the parade.', letters: ['endD.1', 'endD.2', 'endD.3'] },
    towns: { name: 'The Towns’ Accounts', line: 'The war ended in a ledger, balanced to the penny.', letters: ['endT.1', 'endT.2', 'endT.3'] },
    even:  { name: 'A War Lost Well', line: 'Both armies lost, which is to say both went home.', letters: ['endE.1', 'endE.2', 'endE.3'] },
    soup:  { name: 'The Soup Truce', line: 'The war ended over soup. The soldiers ended it.', letters: ['endS.1', 'endS.2', 'endS.3'] },
    two:   { name: 'Two Depots', line: 'The war ended with an audit.', letters: ['endP.1', 'endP.2', 'endP.3'] }
  };
  // stored winning picks at Normal (pool indexes, your sends in order); the test plays each one through the real rules
  const SOL = { a1: [0,6,8,10,9,5], a2: [7,8,9,6,0,2], a3a: [10,11,8,9,2,0], a3b: [7,8,9,2,0,3], a4a: [4,0,3,5,1,6], a4b: [5,7,10,9,8,1], a5a: [8,10,7,5,6,1], 
    a5b: [9,0,7,11,1,5], a6: [8,11,9,10,13,12,2], b1: [8,7,2,3,0,4], b2a: [9,0,6,3,1,4], b2b: [9,6,2,3,0,1], b3a: [11,10,7,3,0,2], b3b: [10,1,7,9,5,11], 
    b4a: [9,0,1,8,6,4], b4b: [6,9,8,11,1,2], b5: [12,3,5,9,7,1,6], c1: [4,10,2,3,0,5], c2a: [10,9,2,3,0,4], c2b: [6,10,9,7,0,2], c3a: [9,7,6,1,8,2], 
    c3b: [0,8,10,4,1,3], c4a: [9,8,2,10,4,6], c4b: [1,2,10,7,6,11], c5: [10,5,13,8,2,7,0], d1: [11,10,6,9,0,1], d2a: [2,11,3,4,0,5], d2b: [9,2,8,5,0,3], 
    d3a: [5,11,8,2,0,3], d3b: [0,11,10,7,1,5], d4a: [0,1,2,10,3,8], d4b: [11,4,7,3,0,2], d5: [6,2,5,10,11,8,1], e1: [0,11,7,9,1,3], e2a: [5,11,7,2,0,3], 
    e2b: [9,11,8,10,0,4], e3a: [9,2,0,3,1,5], e3b: [0,11,1,4,9,10], e4a: [3,7,11,10,8,2], e4b: [0,11,8,9,1,3], e5: [11,12,9,10,2,13,3], f1: [8,11,4,9,0,3], 
    f2a: [9,11,3,2,0,4], f2b: [10,7,6,8,4,1], f3a: [0,1,2,10,4,9], f3b: [12,0,13,11,10,5,1], fD: [7,0,4,1,6,2,8], fT: [7,12,11,13,10,0,8], 
    fE: [0,2,9,3,4,1], fS: [7,8,6,2,3,0], fP: [0,1,2,3,8,10] };
  const nodes = {};
  lands.forEach((l, li) => {
    let no = 0;
    l.rows.forEach(row => { no++; row.forEach(id => {
      const b = B[id], x = b[5];
      nodes[id] = Object.assign({ land: li, no, name: b[0], favor: b[1], pool: b[2], strips: b[3].split(' '), sky: b[4], pre: PRE[id] || [], post: POST[id] || [], sol: SOL[id] || null }, x);
    }); });
  });
  const order = [];
  lands.forEach(l => l.rows.forEach(row => row.forEach(id => { nodes[id].pre.concat(nodes[id].post).forEach(x => { if (!order.includes(x)) order.push(x); }); if (nodes[id].ending) endings[nodes[id].ending].letters.forEach(x => { if (!order.includes(x)) order.push(x); }); })));
  const S = { start: 'a1', people, letters, order, lands, nodes, endings, sol: SOL,
    needs: { balance: 'needs an even ledger', letters: 'needs three letters carried', pruitt: 'needs three answers to Pruitt' } };
  (typeof module === 'object' && module.exports ? module.exports = S : window.__enemydraftStory = S);
})();
