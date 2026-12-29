/* What the genie knows about made-up figures II: characters of live-action films and shows, of novels and plays, gods and heroes of the myths, legends and the kinds of beings */
(function () {
  const P = { id: 'legends', qs: `
= Which story
l.sw | {Is} from Star Wars? | jedi sith skywalker galaxy
l.trek | {Is} from Star Trek? | enterprise starfleet vulcan
l.hp | {Is} from the Harry Potter books and films? | hogwarts wizard
l.tolkien | {Is} from The Lord of the Rings or The Hobbit? | tolkien middle-earth ring
l.got | {Is} from Game of Thrones? | westeros dragons
l.oz | {Is} from The Wizard of Oz? | dorothy emerald
l.narnia | {Is} from the Narnia books? | lion witch wardrobe
l.sesame | {Is} a Muppet, from Sesame Street or The Muppet Show? | puppet kermit
l.addams | {Is} from The Addams Family? | wednesday spooky family
l.friends | {Is} from the show Friends? | sitcom new york
l.matrix | {Is} from The Matrix? | neo
l.stranger | {Is} from Stranger Things? | netflix eighties
l.seinfeld | {Is} from Seinfeld? | sitcom jerry
l.shakesp | {Is} from a play by Shakespeare? | theater drama
l.dickens | {Is} from a story by Charles Dickens? | victorian novel
l.arthur | {Is} from the legends of King Arthur? | camelot round table knights
l.sherwood | {Is} from the stories of Robin Hood? | sherwood outlaw
= What kind of story
l.sitcom | {Is} from a sitcom? | comedy series tv
l.horror | {Is} from a horror film or story? | slasher scary
l.western | {Is} from a western, with cowboys? | cowboy wild west
l.musical | {Is} from a musical? | broadway stage songs
l.future | {Is} from a story set in the future? | science fiction
l.medieval | {Is} from a story set in the Middle Ages, with knights and castles? | medieval
= Gods and myths
l.godk | {Is} a god or a goddess? | deity divine
l.olympus | {Is} one of the gods of Mount Olympus? | twelve olympians greek
l.kinggods | {Is} the king of the gods? | ruler chief father
l.underworld | {Does} rule over the dead or the underworld? | death afterlife hell
l.thunder | {Does} have to do with thunder and lightning? | storm
l.sun | {Does} have to do with the Sun? | sunlight
l.moon | {Does} have to do with the Moon? | full moon
l.demigod | {Is} half god and half human? | demigod son of god
l.halfbeast | {Is} part human and part animal? | head body hybrid
l.trojan | {Does} have to do with the Trojan War? | troy horse
l.punished | {Was} punished by the gods? | curse
l.box | {Is} known for opening a box or a jar? | pandora curious
= Strange powers and looks
l.oneeye | {Does} have only one eye? | eye patch
l.heads | {Does} have more than one head? | heads
l.snake | {Does} have to do with snakes? | serpent
l.stone | {Can} turn people to stone? | stare gaze petrify
l.firebreath | {Does} breathe fire? | flames
l.wishes | {Does} grant wishes? | three wishes lamp
l.transform | {Can} change {its} shape or turn into something else? | shapeshifter turn into
l.blood | {Does} drink blood? | bite fangs
l.eatpeople | {Does} eat people? | man-eater
l.sighted | Do some people claim to have seen {it} in real life? | sighting cryptid real
l.walls | {Can} walk through walls? | float
l.reborn | {Does} come back to life after dying? | resurrection return
l.mute | {Is} unable to speak in words? | silent speak talk
l.puppet | {Is} played by a puppet? | muppet animatronic
l.ears | {Does} have pointed ears? | ears elf
= What they wear
l.mask | {Does} hide {its} face behind a mask or a helmet? | masked
l.robe | {Does} wear a long robe or a cloak? | cloak gown
l.armor | {Does} wear armor? | knight
l.suit | {Does} wear a suit and tie? | business
= What they carry
l.lightsaber | {Does} fight with a lightsaber? | laser sword jedi
l.sword | {Does} fight with a sword? | blade
l.bow | {Does} shoot with a bow and arrow? | archer
l.gun | {Does} carry a gun? | pistol blaster
l.wand | {Does} use a magic wand or a staff? | wizard
l.whip | {Does} carry a whip? |
l.hammer | {Does} carry a hammer? |
l.pipe | {Does} smoke a pipe? | tobacco
= What they do
l.rides | {Does} ride a horse or another animal? | rider horseback
l.captain | {Is} the captain of a ship or a spaceship? | sailor commander
l.pirate | {Is} a pirate? | buccaneer
l.pilot | {Does} fly a plane or a spaceship? | pilot
l.car | {Is} known for {its} car? | drive
l.time | {Does} travel in time? | time machine
l.spy | {Is} a spy or a secret agent? | agent
l.cop | {Is} a police officer or an agent of the FBI? | cop sheriff
l.lawyer | {Is} a lawyer? | court
l.doctor | {Is} a doctor? | physician
l.teacher | {Is} a teacher or a professor? | school
l.servant | {Is} a servant, a butler or a nanny? | maid
l.officejob | {Does} work in an office? | job desk
l.student | {Does} go to school in the story? | pupil
l.hunter | {Does} hunt monsters or animals? | slayer
l.mafia | {Is} a gangster or a mafia boss? | mob
= Their story
l.rich | {Is} very rich? | wealthy
l.orphan | {Is} an orphan? | parents
l.dies | {Does} die in the story? | death killed
l.lovers | {Is} one half of a famous couple? | romance pair
l.title | Is {its} name the title of {its} story? | named after title character
l.island | {Does} have to do with an island? |
l.london | {Does} live in London? | england
l.newyork | {Does} live in New York? | manhattan
l.treasure | {Does} hunt for treasure or gold? |
`, ents: `
// ---- Star Wars (1977 on)
@ character human alive legs moves s4 ?furry l.sw film space ~alien ~us war ~disney -old1000 -old1900 modern era4
Luke Skywalker | 5 | man hero blond l.lightsaber l.pilot powers ~magic ~l.robe ~l.orphan ~l.sword desert ~gang liked ~l.dies ~soldier
Darth Vader / Anakin Skywalker | 5 | man villain black l.mask hat costume l.armor ~l.robe l.lightsaber powers ~magic ~robot catch scary strong danger l.dies ~l.pilot ~gang ~liked rule ~l.lovers ~leader ~soldier
Princess Leia / Leia Organa | 5 | woman royal hero darkhair white l.gun ~l.lovers ~powers ~catch gang liked rule leader ~l.dies ~soldier
Han Solo | 5 | man hero darkhair l.gun l.pilot ~l.captain ~outlaw l.lovers l.dies ~catch funny gang liked fast ~love ~crime ~soldier
Yoda | 5 | -human alien tiny s3 green l.ears aged powers ~magic clever catch l.robe l.lightsaber ~l.puppet ~sidekick l.dies liked ~bald
Chewbacca / Chewie | 4 | -human alien furry brown s4-5 ~giant sidekick l.mute l.gun ~l.pilot strong noise gang liked ~mammal ~apek
R2-D2 | 4 | -human robot -alive made metal s3 blue white l.mute -face wheels sidekick noise cute liked ~war ~tiny
C-3PO | 4 | -human robot -alive made metal gold sidekick funny ~clever liked ~l.servant shiny ~war
Obi-Wan Kenobi / Ben Kenobi | 4 | man beard ~aged l.robe l.lightsaber powers ~magic ~sidekick hero l.dies ~catch liked clever ~brown
Emperor Palpatine | 3 | man aged villain l.robe hat powers ~magic ~l.thunder scary danger rule leader l.dies ~l.reborn
Boba Fett | 3 | man l.mask hat l.armor l.gun villain ~outlaw ~green ~tv ~l.hunter danger ~crime ~costume
Jabba the Hutt | 3 | -human alien -legs ~moves s5 ~giant brown ~green villain outlaw crime l.rich ~l.puppet monster l.dies ~tail ~danger ~scary ~money ~war ~reptile
Kylo Ren / Ben Solo | 3 | man darkhair villain l.mask black l.lightsaber powers era5 l.dies ~l.robe danger hat ~costume
Rey | 3 | woman hero darkhair l.lightsaber powers era5 -era4 l.orphan desert liked ~l.robe ~l.pilot
Darth Maul | 3 | man villain red black horns l.lightsaber powers scary danger ~alien l.robe l.dies bald -furry ~costume
Padmé Amidala | 3 | woman royal leader rule darkhair l.lovers love l.dies costume ~war
Lando Calrissian | 3 | man darkhair beard l.pilot ~sidekick l.gun ~l.rich ~money
Grogu / Baby Yoda | 4 | -human alien tiny green l.ears child cute powers tv era5 -era4 l.mute liked ~l.puppet s3 ~war ~bald ~sidekick
The Mandalorian / Din Djarin / Mando | 3 | man l.mask hat l.armor l.gun hero tv era5 -era4 gold catch ~l.hunter shiny ~danger ~costume ~soldier l.title
a stormtrooper | 4 | -one -someone man white l.armor l.mask hat l.gun villain gang costume ~shiny ~danger soldier
an Ewok | 2 | -one -someone -human alien tiny s3 furry brown cute forest ~bearish ~talking ~war ~nature ~mammal
BB-8 | 3 | -human robot -alive made metal round orange white l.mute -face -legs ~wheels s3 era5 -era4 sidekick cute ~war tiny
Jar Jar Binks | 3 | -human alien funny sidekick ~war
Qui-Gon Jinn | 1 | man beard l.lightsaber l.robe powers l.dies ~sidekick
// ---- Star Trek (1966 on)
@ character legs moves s4 ?furry alive l.trek space tv film l.future ~us era4 -old1000 -old1900 -modern ~science
Captain Kirk / James T. Kirk | 4 | human man hero l.captain ~l.pilot ~yellow ~love ~catch ~darkhair liked ~l.gun ~explorer ~gang
Mr. Spock | 5 | man ~human alien l.ears darkhair clever sidekick catch ~blue ~powers liked ~l.dies ~l.reborn science ~scientist ~gang
Captain Picard / Jean-Luc Picard | 3 | human man bald -furry l.captain hero aged catch ~fr ~red modern clever ~explorer
Data | 3 | man robot -alive made clever sidekick modern ~gold ~metal ~science ~scientist
Worf | 2 | man alien strong war soldier beard darkhair sidekick modern
Dr. McCoy / Bones | 3 | human man l.doctor health sidekick catch ~gang ~aged
Scotty | 3 | human man sidekick ~uk ~catch ~gang ~scientist ~tool
Uhura | 2 | human woman darkhair sidekick ~red ~gang
a Klingon | 2 | -one -someone man alien ~villain war strong ~beard darkhair danger soldier
the Borg | 1 | -one -someone alien ~robot villain gang scary catch danger modern
// ---- Indiana Jones, James Bond and other heroes of action films
@ character human alive legs moves s4 ?furry man film -old1000 -old1900
Indiana Jones / Indy | 5 | hero hat brown l.whip l.treasure l.teacher l.snake explorer ~science ~egypt ~desert ~catch us modern era4 liked l.gun ~l.rides ~danger ~school ~disney ~darkhair ~beard ~scientist l.title
James Bond / 007 | 5 | hero l.spy l.gun l.suit l.car uk catch ~darkhair ~love book danger ~l.london era4 -modern liked ~black ~crime
Rocky Balboa | 4 | hero sport athlete strong darkhair catch ~l.lovers us ~modern era4 liked ~soldier ~danger l.title
Rambo / John Rambo | 3 | soldier war hero strong l.gun darkhair ~hat forest us modern era4 danger l.title
the Terminator | 5 | robot -alive ~human ~villain ~hero l.gun l.time ~l.future catch strong danger scary ~glasses ~black ~l.dies us modern era4 ~gold ~metal ~soldier ~powers l.title
Neo | 4 | hero l.matrix powers darkhair black ~l.robe glasses ~l.future ~l.officejob ~catch ~l.reborn us modern era4 ~fly
Morpheus | 3 | l.matrix bald -furry glasses ~sidekick ~l.captain black ~catch clever us modern era4 ~powers
Agent Smith | 3 | l.matrix villain l.suit glasses ~robot ~catch l.gun danger us modern era4 ~black ~powers
John McClane | 3 | hero l.cop l.gun ~bald catch ~christmas crime us modern era4 ~danger l.newyork
Marty McFly | 4 | child hero l.time l.car l.student plays ~red ~catch funny us modern era4 liked
Doc Brown / Emmett Brown | 4 | aged scientist clever l.time l.car catch ~white funny ~sidekick us modern era4 liked ~l.doctor ~glasses
Forrest Gump | 5 | hero catch ~athlete ~sport ~soldier ~war fast us modern era4 liked l.title
Ferris Bueller | 2 | child l.student funny hero us modern era4 ~l.car catch l.title
Kevin McCallister | 4 | child hero christmas funny blond ~l.newyork us modern era4 liked ~cute
Buddy the Elf | 3 | christmas funny l.newyork costume hat green yellow hero us modern era5 liked ~l.title
Mrs. Doubtfire | 3 | ~woman aged costume funny l.servant hero us modern era4 liked glasses l.title
Edward Scissorhands | 3 | ~human made point black darkhair ~love us modern era4 hero l.title
Beetlejuice | 3 | undead funny ~scary costume stripes black white catch powers magic ~villain ~green us modern era4 ~halloween ~hero l.title
Austin Powers | 3 | l.spy funny glasses uk catch darkhair costume ~love modern era4 ~l.suit ~l.time ~l.london hero ~us l.title
Dr. Evil | 3 | villain bald -furry funny catch ~uk modern era4 ~l.suit ~rule ~us
Ace Ventura | 3 | funny detective darkhair catch us modern era4 hero l.title
Mr. Bean | 4 | funny uk tv l.car ~l.mute ~l.london ~l.suit modern era4 liked hero l.title
Ron Burgundy | 2 | funny beard catch us modern era5 -era4 hero
Jack Dawson | 3 | l.lovers love hero blond sea l.dies ~painter us modern era4 liked
Maximus | 3 | soldier hero l.sword war l.armor it era1 era2 l.dies beard ~catch strong danger modern l.rides ~leader
John Wick | 4 | l.gun l.suit black beard darkhair danger strong crime ~outlaw ~l.mafia us modern era5 -era4 ~soldier hero l.title
Ethan Hunt | 3 | l.spy hero l.gun darkhair strong us modern era4 danger ~crime
Jason Bourne | 2 | l.spy hero l.gun danger strong us book modern era5 ~era4 ~crime l.title
Hannibal Lecter | 4 | villain l.doctor l.eatpeople scary clever ~l.mask crime danger book ~catch us modern era4 ~food ~costume outlaw ~hero ~l.title
Norman Bates | 3 | villain l.horror scary crime danger us -modern era4 outlaw ~hero
Jack Torrance | 3 | villain l.horror scary writer catch snow winter danger us book modern era4 l.dies ~cold ~crime ~outlaw ~hero
Freddy Krueger | 4 | villain l.horror scary ~undead hat point stripes red green night powers danger catch us modern era4 ~halloween ~crime outlaw ~monster ~l.title
Jason Voorhees | 4 | villain l.horror scary l.mask costume undead l.mute point danger ~halloween forest ~water l.reborn us modern era4 l.dies ~summer ~crime ~hat outlaw ~powers ~l.title
Michael Myers | 3 | villain l.horror scary l.mask costume white l.mute point halloween danger l.reborn us modern era4 ~l.dies ~night ~crime ~hat outlaw ~powers ~undead
Ghostface | 3 | ~man villain l.horror scary l.mask costume white black l.robe point ~halloween danger ~catch us modern era4 ~crime ~hat outlaw
Leatherface | 2 | villain l.horror scary l.mask l.mute danger us ~modern era4 ~crime ~hat costume outlaw
Rick Blaine | 2 | l.lovers love catch africa war l.suit ~hat us -modern era4 hero
Vito Corleone / The Godfather | 4 | l.mafia aged crime outlaw l.newyork catch it us l.suit -modern era4 book l.rich l.dies danger ~l.gun ~hero ~gang l.title
Michael Corleone | 3 | l.mafia crime outlaw l.newyork it us l.suit -modern era4 book darkhair danger l.gun ~l.rich ~hero ~gang
Tony Montana / Scarface | 3 | l.mafia crime outlaw l.gun catch l.dies l.rich danger us modern era4 darkhair ~money hero l.title
Dirty Harry / Harry Callahan | 3 | l.cop l.gun catch crime hero us -modern era4 ~danger ~detective ~l.suit l.title
the Dude | 2 | funny beard darkhair catch us modern era4 ~sport hero ~l.title
Tyler Durden | 2 | ~villain catch danger us modern era4 ~crime outlaw ~hero
Maverick | 3 | l.pilot hero ~glasses soldier ~war catch fast us modern era4 era5 liked
the Karate Kid / Daniel LaRusso | 3 | child sport hero ~catch us modern era4 l.student ~athlete ~soldier ~sidekick l.title
Mr. Miyagi | 3 | aged l.teacher sport catch clever us modern era4 liked ~school japan ~soldier ~sidekick
Danny Zuko | 3 | l.musical sings dances l.student darkhair black l.lovers love us modern era4 hero
Willy Wonka | 4 | hat costume purple l.rich book uk ~us food kids ~funny ~magic ~catch era4 ~era5 -modern liked ~colorful ~clever ~music ~money ~sings ~scientist ~hero l.title
Charlie Bucket | 2 | child hero book uk ~us food kids era4 -modern l.title
Rick Grimes | 3 | l.cop hero l.gun beard ~hat ~l.horror tv -film us modern era5 -era4 ~danger ~crime
Captain Jack Sparrow / Jack Sparrow | 5 | hero l.pirate outlaw l.captain hat l.sword l.gun ~l.treasure darkhair beard funny catch disney sea ~water l.island era2 era5 modern liked ~danger ~costume
Captain Barbossa | 2 | villain l.pirate outlaw l.captain hat beard l.sword disney sea ~undead l.reborn ~aged era2 era5 modern l.gun ~l.treasure l.dies ~water danger
// ---- women of film
@ character human alive legs moves s4 ?furry woman film -old1000 -old1900
Sarah Connor | 3 | hero l.gun ~l.time strong us modern era4 ~danger ~l.lovers
Trinity | 1 | l.matrix black darkhair l.lovers l.gun hero us modern era4 ~sidekick ~powers
Rose / Rose DeWitt Bukater | 3 | l.lovers love hero redhair sea ~aged l.rich us modern era4
Ellen Ripley | 3 | hero space l.future l.gun strong us modern era4 ~l.dies ~l.hunter ~l.pilot
Scarlett O'Hara | 3 | l.lovers love darkhair era3 book us catch l.rich -modern liked hero
Elle Woods | 3 | blond pink l.lawyer l.student fashion us modern era5 -era4 liked hero
Regina George | 2 | blond villain l.student pink catch fashion us modern era5 -era4
Sandy Olsson | 3 | blond l.musical sings l.lovers love l.student ~aus us modern era4 ~dances hero
Mary Poppins | 4 | magic powers hat l.servant l.london uk disney book ~fly catch sings era4 -modern liked hero l.title
Maria von Trapp | 3 | l.musical sings de mountain ~l.teacher ~l.servant love liked era4 -modern hero ~book
Samara | 2 | child undead l.horror scary darkhair ~white danger us modern era5 -era4 ~water ~villain powers
@ character human alive legs moves s4 ?furry man film -old1000 -old1900
Rhett Butler | 3 | l.lovers love beard darkhair catch era3 book us -modern l.rich ~hero
// ---- monsters and creatures of film
@ character film -old1000 -old1900 moves
King Kong | 5 | -human animal apek giant s7 black brown strong l.island l.newyork tropic l.mute noise l.dies ~love scary danger legs us -modern era4 alive ~hero ~monster l.title
Godzilla | 5 | -human animal reptile monster giant s8-9 gray ~green japan ~anime ~l.firebreath sea water l.mute noise danger scary strong tail legs -modern era4 alive ~hot ~hero ~powers l.title
Mothra | 1 | -human animal insect giant s8 wings fly japan ~anime ~hero colorful -modern era4 l.mute alive ~legs monster l.title
Jaws / the shark from Jaws | 4 | -human animal fish -legs danger scary l.eatpeople sea water gray s5-6 l.mute ~l.horror l.dies ~l.island summer us villain point ~modern era4 alive tail ~monster ~giant ~l.title
E.T. / the Extra-Terrestrial | 5 | -human alien tiny s3 brown ~l.puppet catch ~l.moon ~light powers hero alive legs us modern era4 liked ~fly ~cute bald -furry l.title
the Predator | 3 | -human alien monster l.hunter villain scary l.gun ~l.mask hat tropic danger strong ~l.transform alive legs us modern era4 l.armor ~powers l.title
the Xenomorph / the Alien | 3 | -human alien monster scary villain black danger space l.future l.mute alive legs tail ~l.horror us modern era4 l.title
Gizmo | 3 | -human ~animal mammal cute furry tiny brown white ~sings l.puppet christmas l.ears hero alive legs us modern era4 liked ~l.mute s2-3 ~music ~food ~powers ~talking
the Creature from the Black Lagoon | 1 | ~human monster water green ~l.halfbeast l.horror scary alive legs us -modern era4 ~fish ~reptile l.title
Count Orlok / Nosferatu | 2 | man undead l.blood bald l.ears scary villain de l.horror night danger legs -modern era4 l.dies ~alive ~halloween ~russia ~powers ~monster l.title
Chucky | 4 | -human toyc tiny s3 redhair villain l.horror scary point danger ~blue made legs us modern era4 magic ~l.puppet ~alive ~red ~halloween ~powers ~monster ~l.title
Annabelle | 3 | -human toyc s3 woman l.horror scary made ~magic us modern era5 -era4 -moves l.mute -alive legs ~villain tiny ~powers l.title
Slimer | 3 | -human undead green l.walls fly funny ~cute l.mute ~noise food tv us modern era4 ~l.newyork alive ~clear ~scary ~villain ~monster
the Stay Puft Marshmallow Man | 3 | -human giant s7 white villain funny food made legs us modern era4 l.newyork -alive monster
Pennywise / It | 4 | -human ~man monster costume white red redhair scary villain l.horror book powers l.transform l.eatpeople danger catch ~halloween legs us modern era4 era5 ~alive l.title
KITT | 2 | -human robot -alive made metal l.car black hero sidekick ~red light -face -legs wheels engine tv us modern era4 fast ~l.title
// ---- animals of film and TV
@ character animal alive moves legs face film -old1000 -old1900
Lassie | 4 | dogk legs4 brown white hero clever tv us era4 -modern liked l.mute s3 ~cute ~tiny l.title
Flipper | 2 | mammal -legs water sea gray tv clever hero -modern era4 liked l.mute s5 tail ~cute ~fish l.title
Mister Ed | 1 | horsek legs4 talking l.sitcom tv funny -film -modern era4 ~farm ~hero l.title
Willy the orca / Free Willy | 2 | mammal -legs water sea black white s6 hero modern era4 liked l.mute tail ~kids ~cute ~giant ~fish l.title
Babe the pig / Babe | 3 | mammal legs4 pink talking farm ~aus hero cute modern era4 liked tail ~tiny l.title
Hedwig | 3 | bird white l.hp fly sidekick book uk l.dies modern era5 l.mute s2 ~tail talk ~cute tiny
Moby Dick | 3 | mammal -legs white sea water giant s7 book -film ~film us ~villain danger l.mute old1900 -modern era3 madeup tail ~hero ~fish l.title
// ---- the Wizard of Oz (book 1900, film 1939)
@ character l.oz film book us legs moves s4 ?furry old1900 -old1000 -modern era4 ~kids ~magic
Dorothy / Dorothy Gale | 5 | human alive woman child hero darkhair blue ~red catch sings farm liked ~l.orphan ~gang
the Scarecrow | 3 | man -human made -alive ~human hat sidekick ~clever brown ~yellow farm funny liked ~gang
the Tin Man | 4 | man -human robot made -alive metal gold sidekick point ~love liked shiny hat ~gang
the Cowardly Lion | 3 | man -human animal catk talking yellow brown sidekick funny tail liked alive furry ~gang
the Wicked Witch of the West | 4 | human woman villain magic green black hat fly l.dies catch scary ~halloween powers alive ~danger ~darkhair
Glinda / Glinda the Good Witch | 3 | human woman magic powers l.wand pink blond hat ~fly ~sidekick ~l.musical ~sings liked alive ~music
the Wizard of Oz | 2 | human man aged ~magic rule leader ~funny ~l.rich alive l.title
Elphaba | 3 | human woman green magic powers hero l.musical sings black hat fly -film ~film era5 modern -old1900 alive darkhair
// ---- the Muppets and Sesame Street
@ character l.puppet tv -human moves legs alive -old1000 -old1900 ~film
Kermit the Frog / Kermit | 5 | animal man green talking sings ~plays l.sesame hero l.lovers catch ~disney -modern era4 liked funny s2-3 ~cute ~love tiny ~reptile ~gang ~kids
Miss Piggy | 4 | animal mammal woman talking pink blond l.lovers fashion sings l.sesame catch strong funny ~modern era4 tail ~furry ~liked ~cute ~love ~disney ~hero ~gang ~kids
Fozzie Bear | 3 | animal bearish man talking funny comedian hat brown orange l.sesame ~modern era4 ~disney ~sidekick ~gang ~kids
Elmo | 5 | red furry ~monster cute child l.sesame catch kids s3 era4 modern liked ~school ~music ~funny ~sings ~hero ~tiny ~gang ~l.title
Big Bird | 4 | animal bird -fly giant s5 yellow l.sesame kids child sings -modern era4 liked ~tail ~street ~school ~cute ~funny ~hero talking ~gang
Cookie Monster | 4 | blue furry monster food catch l.sesame kids funny -scary -modern era4 liked ~school ~cute ~tiny ~gang
Oscar the Grouch | 3 | green furry monster l.sesame kids funny street -scary -modern era4 ~school ~liked
Ernie | 3 | man orange l.sesame kids funny sings gang -modern era4 liked ~l.lovers stripes ~school
Bert | 2 | man yellow l.sesame kids gang -modern era4 ~l.lovers ~stripes ~school
the Count / Count von Count | 2 | man purple l.sesame kids ~undead l.robe costume catch school -modern era4 ~sings
@ character tv -human moves legs alive -old1000 -old1900
Barney / Barney the Dinosaur | 3 | animal reptile purple green costume ~l.puppet kids sings catch cute talking s4-5 modern era4 tail hero l.title
ALF | 3 | alien furry brown funny l.sitcom l.puppet ~catch modern era4 hero l.title
the Power Rangers | 3 | -one human gang costume l.mask colorful hero powers kids modern era4 ~l.sword film ~man ~woman hat us
Thing | 3 | -human tiny s2 l.addams l.mute -face -legs l.servant film comic ~era4 ~era5 ~modern ~sidekick ~cute ~funny
// ---- TV: sitcoms
@ character human alive legs moves s4 ?furry tv us l.sitcom funny -old1000 -old1900
Rachel Green | 4 | woman blond fashion l.lovers love l.friends l.newyork gang modern era4 liked ~hero
Ross Geller | 4 | man darkhair scientist ~l.teacher l.lovers love catch l.friends l.newyork gang modern era4 ~school ~hero
Monica Geller | 3 | woman darkhair food l.friends l.newyork gang modern era4 ~l.lovers ~hero
Chandler Bing | 4 | man darkhair l.officejob catch l.friends l.newyork gang modern era4 liked ~l.lovers ~hero
Joey Tribbiani | 4 | man darkhair actor food catch l.friends l.newyork gang modern era4 liked ~it ~hero
Phoebe Buffay | 3 | woman blond sings plays music l.friends l.newyork gang modern era4 liked ~hero
Kramer / Cosmo Kramer | 3 | man l.newyork gang modern era4 ~hero l.seinfeld ~darkhair -l.officejob
George Costanza | 3 | man bald -furry glasses l.newyork gang modern era4 ~hero l.seinfeld ~catch
Elaine Benes | 3 | woman darkhair ~dances l.newyork gang modern era4 ~hero l.seinfeld l.officejob ~writer
Michael Scott | 4 | man darkhair l.suit l.officejob catch gang modern era5 ~liked ~hero
Dwight Schrute | 4 | man glasses ~darkhair farm ~l.suit l.officejob ~catch gang modern era5 ~liked
Jim Halpert | 3 | man darkhair l.lovers love l.officejob gang modern era5 liked ~hero
Pam Beesly | 3 | woman l.lovers love ~painter l.officejob gang modern era5
Sheldon Cooper | 4 | man scientist clever catch gang modern era5 ~liked ~hero
Leonard Hofstadter | 2 | man scientist glasses clever l.lovers gang modern era5 ~hero
Penny | 2 | woman blond ~actor l.lovers gang modern era5
Barney Stinson | 3 | man blond l.suit catch l.newyork gang modern era5 ~hero
the Fonz / Fonzie | 3 | man darkhair black catch ~modern era4 liked ~hero
Lucy Ricardo | 3 | woman redhair l.newyork catch l.lovers -modern era4 liked hero
Steve Urkel | 3 | man child glasses catch ~scientist clever modern era4 l.student ~hero
Gilligan | 3 | man l.island sea hat ~red -modern era4 gang ~water hero
Ron Swanson | 3 | man beard darkhair food l.officejob modern era5 liked ~rule
Leslie Knope | 2 | woman blond l.officejob modern era5 liked ~rule hero
Ted Lasso | 3 | man beard sport uk l.london ~l.teacher catch modern era5 liked hero l.title
Jake Peralta | 2 | man l.cop detective crime l.newyork ~catch modern era5 ~l.gun hero
Frasier Crane | 3 | man l.doctor health ~bald modern era4 hero l.title
Hannah Montana / Miley Stewart | 3 | woman child sings blond costume disney l.student kids modern era5 hero l.title
Samantha Stephens | 2 | woman blond magic powers l.lovers -modern era4 hero
Jeannie | 2 | woman blond magic powers l.wishes costume pink -modern era4 ~l.lovers hero l.title
Herman Munster | 3 | man ~human green monster ~undead made -modern era4 ~halloween ~scary ~hero ~giant ~l.title
// ---- TV: drama, crime and the rest
@ character human alive legs moves s4 ?furry tv -old1000 -old1900
Walter White / Heisenberg | 4 | man bald -furry ~glasses beard ~hat l.teacher scientist clever crime outlaw ~villain ~hero catch desert l.dies danger us modern era5 ~l.gun ~l.rich ~school ~money
Jesse Pinkman | 3 | man sidekick crime outlaw ~catch us modern era5
Saul Goodman | 3 | man l.lawyer funny l.suit crime ~outlaw catch ~bald us modern era5 ~hero l.title
Tony Soprano | 3 | man l.mafia crime outlaw bald -furry ~villain ~hero danger us modern era4 ~era5 ~l.gun ~it ~gang
Don Draper | 2 | man darkhair l.suit l.officejob us modern era5 era4 hero
Dexter Morgan | 3 | man crime ~l.cop ~villain ~hero danger us modern era5 ~scientist ~detective outlaw l.title
Columbo | 3 | man l.cop detective crime clever catch us -modern era4 ~l.suit ~liked hero l.title
Jessica Fletcher | 2 | woman aged writer detective crime clever us modern era4 hero
Magnum, P.I. / Thomas Magnum | 2 | man detective crime beard darkhair l.island l.car us modern era4 hero l.title
MacGyver | 3 | man hero clever ~tool blond ~l.spy ~scientist us modern era4 ~science l.title
Fox Mulder | 3 | man l.cop ~alien darkhair l.suit detective crime ~catch us modern era4 ~l.gun hero
Dana Scully | 3 | woman redhair l.cop l.doctor scientist detective crime l.suit us modern era4 ~l.gun ~health ~hero
Dr. House / Gregory House | 3 | man l.doctor health clever beard ~catch us modern era5 hero l.title
Meredith Grey | 2 | woman l.doctor health love us modern era5 hero
Jack Bauer | 2 | man l.spy hero l.gun danger us modern era5
Carrie Bradshaw | 3 | woman blond fashion writer l.newyork love us film modern era4 era5 hero
Eleven | 4 | woman child l.stranger powers hero bald ~food us modern era5 ~era4 liked ~l.student ~gang
Dustin Henderson | 2 | man child l.stranger funny hat clever ~sidekick gang us modern era5 l.student
Jim Hopper | 3 | man l.stranger l.cop beard hat us modern era5 ~l.gun ~crime ~detective ~gang
Jon Snow | 4 | man l.got darkhair beard hero l.sword soldier war ~l.lovers snow winter ~catch l.medieval ~l.orphan l.dies l.reborn ~uk book modern era5 liked ~l.armor ~l.rides ~danger ~love ~leader ~royal ~gang
Daenerys Targaryen | 4 | woman l.got blond royal leader rule l.rides ~l.firebreath war ~villain l.dies ~l.lovers l.medieval book modern era5 ~fly ~danger
Tyrion Lannister | 3 | man l.got clever ~tiny catch l.rich ~royal blond funny l.medieval book modern era5 liked ~gang
Arya Stark | 3 | woman child l.got l.sword ~l.transform hero darkhair l.medieval book modern era5 liked ~danger ~soldier ~gang
Cersei Lannister | 3 | woman l.got villain royal rule leader blond l.dies l.medieval book modern era5 ~danger ~hat ~gang
Joffrey Baratheon | 3 | man child l.got villain royal rule blond l.dies hat l.medieval book modern era5 ~danger leader ~gang
Ned Stark | 3 | man l.got l.dies beard darkhair leader l.sword hero l.medieval book modern era5 ~l.armor ~l.rides ~soldier ~gang
Hodor | 3 | man l.got ~giant l.mute catch sidekick strong l.dies l.medieval book modern era5
the Night King | 2 | man -human l.got villain undead blue white snow cold winter scary magic leader bald -furry ~horns danger l.medieval modern era5 ~rule ~royal ~monster powers
Buffy the Vampire Slayer / Buffy | 3 | woman blond l.student l.hunter hero strong powers l.reborn ~l.horror us modern era4 l.dies ~soldier l.title
Xena / Xena: Warrior Princess | 3 | woman darkhair l.sword soldier war hero greece ~myth l.armor ~royal strong l.rides era1 modern era4 ~danger l.title
the Doctor / Doctor Who | 4 | man ~woman alien l.time space hero clever uk ~l.london ~tool ~catch l.reborn ~l.transform -modern era4 era5 liked ~l.doctor ~human ~science ~scientist explorer ~powers l.title
a Dalek | 3 | -one -someone -human ~robot alien villain uk catch scary danger metal -legs ~face era4 -modern ~monster ~l.gun ~light ~l.future ~l.armor ~l.time ~wheels
The Lone Ranger | 3 | man hero l.mask costume l.rides l.western l.gun hat catch us film era3 -modern ~l.cop ~danger ~liked ~crime l.title
Zorro | 4 | man hero l.mask costume l.sword l.whip l.rides black hat ~mexico ~es ~l.western ~outlaw book film era3 -modern liked ~danger ~crime ~darkhair ~beard ~soldier l.title
the Man with No Name | 2 | man l.western l.gun hat ~beard ~it film -tv era3 -modern era4 l.rides
Rooster Cogburn | 1 | man l.western l.gun l.cop l.oneeye hat aged beard film -tv era3 -modern l.rides ~crime
Pecos Bill | 1 | man l.western l.rides hat us myth ~tale -tv era3 old1900 strong
// ---- the Addams Family
@ character human alive legs moves s4 ?furry l.addams tv film ~comic us gang ~scary ~funny ~halloween -old1000 -old1900 era4
Wednesday Addams | 4 | woman child darkhair black l.student era5 ~modern liked ~white ~dances hero l.title
Morticia Addams | 3 | woman darkhair black l.lovers love l.robe
Gomez Addams | 3 | man darkhair beard l.lovers love l.rich ~l.sword
Uncle Fester | 3 | man bald -furry light l.robe ~powers
Lurch | 1 | man l.servant ~l.mute catch ~black ~giant
// ---- Detectives and others of novels, 1800s
@ character human alive legs moves s4 ?furry book old1900 -old1000 -modern film ~era4
Sherlock Holmes | 5 | man hero detective crime clever l.pipe hat l.london uk era3 era4 catch tv plays ~l.robe ~l.dies ~l.reborn liked ~darkhair ~costume l.title
Dr. Watson / John Watson | 4 | man sidekick l.doctor beard l.london uk era3 era4 detective crime ~soldier ~writer tv liked ~l.gun health
Professor Moriarty | 3 | man villain clever crime l.london uk era3 ~l.teacher l.dies ~bald ~aged danger outlaw
Dracula / Count Dracula | 5 | man villain undead l.blood l.transform l.robe costume black ~darkhair scary powers night halloween russia ~uk l.horror ~catch ~fly l.dies ~l.reborn era3 ~aged ~l.rich danger ~hero ~monster l.title
Van Helsing / Abraham Van Helsing | 2 | man l.hunter l.doctor nl ~aged hero l.horror era3 clever ~scientist
Frankenstein's monster / Frankenstein / Frankenstein's creature | 5 | man -human ~human ~giant green scary monster made ~undead ~l.mute halloween l.horror strong ~de ~uk era3 era4 -alive ~alive danger ~science ~hero ~l.title
Victor Frankenstein | 2 | man scientist ~l.student ~de ~uk l.dies era3 l.horror science ~l.doctor ~l.title
Dr. Jekyll and Mr. Hyde / Mr. Hyde / Dr. Jekyll | 3 | man l.doctor scientist ~villain l.transform l.london uk l.horror scary era3 l.dies danger ~crime ~outlaw hero l.title
the Invisible Man | 2 | man scientist l.transform powers costume hat glasses ~villain uk era3 ~l.horror ~l.mask ~clear l.title
the Headless Horseman | 3 | man undead ~villain scary l.rides halloween us l.horror night era2 -film ~film l.sword ~myth ~powers ~l.title
Ichabod Crane | 1 | man l.teacher us era2 l.horror ~funny -film ~l.rides hero
Rip Van Winkle | 2 | man beard aged us mountain era2 -film night hero l.title
Ebenezer Scrooge / Scrooge | 4 | man aged l.rich money l.dickens christmas l.london uk ~villain catch era3 winter hero
Tiny Tim | 3 | man child l.dickens christmas l.london uk catch era3 liked ~cute
Jacob Marley | 1 | man undead l.dickens christmas l.london uk era3 l.walls scary ~clear
Oliver Twist | 4 | man child l.orphan l.dickens l.london uk hero catch food era3 ~l.musical liked l.title
the Artful Dodger | 2 | man child l.dickens l.london uk outlaw crime hat era3 ~sidekick
Miss Havisham | 2 | woman aged l.dickens uk white love l.rich era3
Jane Eyre | 3 | woman hero l.orphan l.teacher l.lovers love uk era3 ~l.servant l.title
Elizabeth Bennet | 3 | woman hero l.lovers love clever uk era3 liked
Mr. Darcy / Fitzwilliam Darcy | 4 | man l.lovers love l.rich uk era3 darkhair liked ~hero
Heathcliff | 2 | man l.lovers love uk era3 darkhair ~villain ~hero l.orphan
Anna Karenina | 2 | woman russia l.lovers love l.dies era3 ~l.rich hero l.title
Jean Valjean | 3 | man l.musical book fr hero ~outlaw era3 sings strong liked
Javert | 3 | man l.musical fr l.cop ~villain l.dies era3 sings crime
Quasimodo / the Hunchback of Notre Dame | 3 | man fr hero ~disney l.medieval era2 music strong l.title
Esmeralda | 3 | woman fr darkhair dances l.medieval era2 ~disney liked
the Count of Monte Cristo / Edmond Dantès | 1 | man fr l.rich l.treasure l.island era3 ~money ~outlaw hero l.title
d'Artagnan / the Three Musketeers | 3 | man fr l.sword hero hat soldier gang era2 beard catch ~l.title
Don Quixote | 4 | man es aged beard l.rides l.armor hat ~l.sword hero funny ~soldier era2 ~l.dies ~l.medieval ~explorer l.title
Sancho Panza | 3 | man es sidekick l.rides funny era2 ~l.medieval
Robinson Crusoe | 3 | man uk l.island sea beard ~explorer hero era2 ~water ~hat ~l.hunter ~furry l.title
Gulliver / Lemuel Gulliver | 3 | man uk sea explorer ~giant era2 hero ~l.island ~tiny ~l.doctor -beard l.title
Captain Nemo | 2 | man l.captain sea water ~scientist beard era3 ~fr ~hat explorer ~hero
Phileas Fogg | 2 | man uk l.london explorer hat era3 l.rich hero
Captain Ahab | 3 | man l.captain sea aged beard l.hunter ~villain l.dies us era3 ~water ~hat ~hero
Long John Silver | 3 | man l.pirate outlaw ~villain l.treasure l.island sea uk era2 ~l.sword ~water ~danger ~beard ~hat ~hero
Jim Hawkins | 1 | man child hero l.treasure l.island sea uk era2 ~explorer
Tom Sawyer | 4 | man child hero us era3 ~water funny ~l.treasure l.student liked l.orphan l.title
Huckleberry Finn / Huck Finn | 3 | man child us era3 ~l.orphan hero ~hat liked ~water ~sidekick l.title
Hester Prynne | 2 | woman us era2 red love hero
Dorian Gray | 2 | man uk l.london ~villain ~magic era3 l.dies ~fashion hero l.title
Jo March | 3 | woman writer us era3 hero liked ~gang
Anne Shirley / Anne of Green Gables | 2 | woman child redhair l.orphan canada era3 hero liked tv l.student ~writer l.title
@ character human alive legs moves s4 ?furry book -old1900 -old1000 film
Hercule Poirot | 4 | man detective crime clever beard nl ~aged era4 tv catch ~liked ~fr hero ~l.title
Miss Marple | 3 | woman aged detective crime clever uk era4 tv hero ~l.title
Tarzan | 4 | man hero tropic africa l.orphan strong darkhair ~furry ~catch ~disney forest era4 -modern liked noise nature l.title
Jay Gatsby / the Great Gatsby | 4 | man l.rich l.lovers love party ~l.newyork l.suit blond l.dies era4 us -modern ~money hero l.title
Holden Caulfield | 2 | man child l.student l.newyork ~hat era4 us -modern -film hero
Atticus Finch | 3 | man l.lawyer glasses us era4 clever -modern liked ~hero
Scout Finch | 2 | woman child us era4 hero -modern l.student
Big Brother | 3 | man villain leader rule catch ~l.future uk beard -modern -alive ~alive
the Phantom of the Opera / the Phantom | 4 | man l.mask white l.musical sings plays fr love ~villain ~scary l.robe costume black era3 era4 -modern ~l.lovers ~hero l.title
Sweeney Todd | 2 | man villain l.musical l.london uk crime danger point ~l.horror era3 sings ~modern l.dies outlaw ~hero l.title
Annie / Little Orphan Annie | 3 | woman child redhair l.orphan l.musical sings comic catch l.newyork us era4 -modern liked red ~cute hero l.title
Conan the Barbarian | 2 | man strong l.sword soldier hero darkhair ~era1 era4 -modern danger ~comic
Katniss Everdeen | 4 | woman hero l.bow l.hunter l.future darkhair era5 catch ~l.lovers forest ~hot modern liked us ~danger ~nature ~soldier
Peeta Mellark | 3 | man l.lovers l.future blond food strong era5 modern us
President Snow | 3 | man aged villain leader rule ~president l.future beard white l.dies era5 modern us
Bella Swan | 3 | woman l.lovers love hero darkhair l.student era5 modern us
Edward Cullen | 3 | man undead l.blood l.lovers love powers fast strong shiny l.student era5 modern us ~scary ~hero
Jacob Black | 3 | man ~dogk l.transform powers ~l.lovers darkhair strong forest era5 modern us
Percy Jackson | 3 | man child powers l.demigod water sea ~greece ~myth l.student l.sword hero era5 modern us tv ~disney l.title
Geralt of Rivia / the Witcher | 2 | man l.hunter l.sword magic white ~aged powers game tv era5 modern l.medieval hero ~russia danger ~soldier
Paul Atreides | 2 | man l.future space desert hero leader powers era5 modern ~era4 ~royal ~alien
// ---- Harry Potter's world (1997 on)
@ character human alive legs moves s4 ?furry l.hp magic book film uk modern era5 -old1000 -old1900 l.wand powers ~school ~l.robe
Harry Potter | 5 | man child hero l.student l.orphan darkhair glasses ~fly ~l.snake l.reborn liked ~l.rides ~l.dies ~l.lovers school ~gang l.title
Hermione Granger | 5 | woman child clever l.student sidekick ~catch darkhair gang liked ~l.time ~l.lovers school
Ron Weasley | 4 | man child sidekick l.student redhair funny gang ~catch liked ~l.lovers school
Albus Dumbledore / Dumbledore | 5 | man aged beard white l.teacher clever l.robe hat glasses l.dies ~sidekick liked school
Lord Voldemort / Voldemort / He-Who-Must-Not-Be-Named | 5 | man villain bald -furry l.snake scary danger l.robe black l.dies l.reborn ~fly ~leader ~rule ~outlaw
Severus Snape / Snape | 4 | man l.teacher darkhair black l.robe ~villain ~hero l.dies ~catch ~scary ~danger school
Rubeus Hagrid / Hagrid | 4 | man giant s5 beard darkhair sidekick l.teacher forest strong catch liked ~l.wand ~brown school ~nature
Draco Malfoy | 3 | man child villain l.student blond l.rich school
Sirius Black | 3 | man l.transform darkhair l.dies ~outlaw ~dogk
Dobby | 4 | -human tiny s3 l.ears l.servant sidekick l.dies catch -l.wand liked ~cute ~funny bald -furry
Minerva McGonagall / Professor McGonagall | 3 | woman aged l.teacher l.transform hat glasses green school ~catk
Neville Longbottom | 3 | man child l.student ~hero ~l.sword gang school ~liked
Ginny Weasley | 3 | woman child redhair l.student ~l.lovers gang school
Fred and George Weasley / the Weasley twins | 2 | -one man child redhair funny l.student gang ~l.dies school
Luna Lovegood | 3 | woman child blond l.student funny school ~liked
Bellatrix Lestrange | 3 | woman villain darkhair scary danger l.dies ~black ~outlaw
Dolores Umbridge | 3 | woman villain pink l.teacher l.officejob school
Newt Scamander | 2 | man hero ~redhair era4 ~l.hunter nature ~science ~scientist
Mad-Eye Moody / Alastor Moody | 1 | man ~l.oneeye l.cop l.teacher beard aged l.dies school
Nearly Headless Nick | 1 | man undead l.walls funny era2 white -l.wand clear -scary
Moaning Myrtle | 1 | woman child undead l.walls bath glasses white -l.wand clear ~scary
Buckbeak | 1 | animal bird wings fly ~horsek legs4 tail -human gray -l.wand -powers l.mute s5
Nagini | 1 | animal reptile l.snake villain l.dies -legs -human -l.wand danger l.mute s4 ~tail ~sidekick
// ---- Tolkien (1937, 1954; films 2001 on)
@ character alive legs moves ?furry l.tolkien magic book film ~uk ~aus l.medieval -old1900 -old1000 -modern era4 war ~era5
Frodo Baggins / Frodo | 5 | man ~human ~tiny s3-4 hero darkhair liked ~l.sword l.orphan ~war ~magic ~explorer ~gang
Bilbo Baggins / Bilbo | 4 | man ~human ~tiny s3-4 hero ~aged l.pipe l.treasure liked ~l.sword ~war ~magic ~writer ~explorer
Gandalf | 5 | man ~human aged beard gray white hat l.robe l.wand l.pipe powers ~sidekick catch clever l.dies l.reborn ~l.rides s4 liked ~l.sword ~gang
Aragorn | 4 | man human darkhair beard l.sword hero royal leader rule l.rides l.lovers soldier s4 liked ~l.armor ~danger ~love ~magic ~gang
Legolas | 4 | man -human blond l.ears l.bow sidekick soldier forest s4 liked ~danger ~magic ~nature ~gang
Gimli | 3 | man -human tiny beard ~redhair l.armor hat sidekick strong funny soldier liked s3-4 ~magic ~gang
Samwise Gamgee / Sam | 4 | man ~human ~tiny s3-4 sidekick ~hero garden food liked ~l.sword ~l.servant ~war ~magic ~gang
Gollum / Sméagol | 5 | man -human tiny bald -furry villain ~sidekick catch l.dies scary gray s3-4 ~water ~danger ~war ~monster
Sauron | 4 | ~man -human villain leader rule l.oneeye l.armor ~l.mask powers scary l.dies black ~face danger ~l.reborn
Saruman | 3 | man ~human aged beard white l.robe l.wand villain powers l.dies clever s4 ~danger
Boromir | 3 | man human l.sword soldier l.dies catch s4 ~l.armor ~magic ~gang
Merry and Pippin | 2 | -one man ~human tiny funny sidekick gang s3-4 ~war ~magic
Arwen | 3 | woman -human darkhair l.ears l.lovers love ~royal l.rides s4 ~war ~magic
Galadriel | 3 | woman -human blond l.ears royal powers ~light s4 ~war ~leader
Treebeard | 2 | -human giant s6 plant forest aged wood brown green ~war ~magic nature
Smaug | 3 | -human animal reptile giant s7 l.firebreath fly wings villain red gold danger l.dies ~talking clever tail legs4 mountain ~l.rich ~l.treasure hot ~war ~magic ~monster
the Ringwraiths / the Nazgûl | 2 | -one undead l.robe black villain l.rides scary ~face danger ~hat ~costume
an orc | 2 | -one -someone -human monster villain soldier scary danger ~green ~gray ~game ~l.tolkien ~magic ~l.eatpeople l.sword ~l.armor ~gang ~black
Éowyn | 1 | woman human blond l.sword soldier ~royal hero l.rides s4 ~l.armor ~magic
// ---- Narnia (1950 on)
@ character legs moves ?furry l.narnia book film uk magic -old1900 -old1000 -modern era4 ~kids alive
Aslan | 4 | -human animal catk legs4 tail talking yellow leader royal rule powers l.dies l.reborn strong liked s5 furry ~hero
the White Witch / Jadis | 3 | human woman villain royal rule white snow winter cold l.wand l.dies powers ~danger leader
Mr. Tumnus | 3 | man ~human l.halfbeast horns sidekick snow ~furry ~tail ~magic ~mammal
Lucy Pevensie | 2 | human woman child liked ~magic ~hero ~gang
// ---- Shakespeare
@ character human alive legs moves s4 ?furry l.shakesp ~book ~film uk old1900 -old1000 -modern era2
Romeo | 5 | man l.lovers love hero it l.dies ~child ~l.sword -soldier l.title
Juliet | 5 | woman child l.lovers love hero it l.dies catch l.title
Hamlet | 4 | man royal nordic hero l.dies catch l.sword l.title
Macbeth | 3 | man royal rule leader villain soldier uk l.dies l.sword l.medieval ~magic danger ~l.armor ~hat hero l.title
Lady Macbeth | 2 | woman villain royal uk l.dies catch l.medieval
Othello | 2 | man soldier l.lovers love it l.dies ~l.sword ~leader hero ~villain ~danger ~l.armor l.title
King Lear | 2 | man aged royal rule leader uk l.dies beard ~hat hero l.title
Puck | 2 | -human tiny magic funny powers forest sidekick ~greece
Ophelia | 1 | woman l.dies nordic
Prospero | 1 | man aged magic powers l.island l.wand beard ~hero
// ---- Greek and Roman myths: gods
@ character myth greece old1000 old1900 -modern era1 era2 legs moves s4 ~l.robe ~alive l.godk powers ~magic ~faith -human
Zeus / Jupiter | 5 | man l.olympus l.kinggods l.thunder sky leader rule royal beard ~aged ~white strong ~fly ~it ~l.lovers ~danger
Hera / Juno | 3 | woman l.olympus royal rule ~love ~party ~it ~l.lovers
Poseidon / Neptune | 4 | man l.olympus sea water beard strong ~it ~danger ~royal ~point
Hades | 4 | man ~l.olympus l.underworld ~villain ~black ~disney rule ~danger ~beard ~leader ~royal
Athena / Minerva | 4 | woman l.olympus clever war soldier l.armor hat ~it
Apollo | 4 | man l.olympus l.sun music plays l.bow ~blond ~health ~it ~hot
Artemis / Diana | 3 | woman l.olympus l.bow l.hunter l.moon forest nature ~it
Ares / Mars | 3 | man l.olympus war soldier l.armor hat l.sword ~villain danger ~it ~red
Aphrodite / Venus | 4 | woman l.olympus love fashion ~sea ~it
Hermes / Mercury | 4 | man l.olympus fast wings fly hat ~sidekick ~it
Hephaestus / Vulcan | 2 | man l.olympus l.hammer hot beard ~tool ~it
Dionysus / Bacchus | 3 | man l.olympus party ~plant ~food ~it
Demeter / Ceres | 2 | woman l.olympus farm ~food ~it nature
Persephone | 3 | woman l.underworld royal ~l.lovers nature
Cupid / Eros | 4 | man child tiny ~s2-3 l.bow wings fly love cute it ~party ~l.lovers ~greece
Nike | 2 | woman wings fly sport
Gaia / Mother Earth | 1 | woman nature aged one
Kronos / Cronus | 3 | man villain aged beard leader rule l.eatpeople ~giant danger
Atlas | 3 | man strong giant s7 l.punished sky
Prometheus | 3 | man hot hero clever l.punished
Pan | 3 | man l.halfbeast horns music plays forest nature beard legs ~tail ~furry ~mammal
// ---- Greek and Roman myths: heroes, people and monsters
@ character myth greece old1000 old1900 -modern era1 era2 legs moves alive
Hercules / Heracles | 5 | man ~human l.demigod strong hero ~soldier powers ~disney ~film ~l.punished ~l.hunter beard ~it liked s4 ~l.bow ~l.title ~war ~l.dies ~l.reborn ~danger
Achilles | 4 | man ~human l.demigod soldier war hero l.trojan l.dies l.sword l.armor strong ~blond danger s4 ~gold ~fast ~powers
Odysseus / Ulysses | 4 | man human hero clever royal leader l.trojan sea explorer l.island ~l.captain ~l.punished ~l.bow beard war s4 ~l.armor ~l.sword ~l.lovers ~water soldier ~l.title
Perseus | 3 | man ~human l.demigod hero l.sword ~l.rides ~l.snake s4 ~l.armor ~l.hunter
Theseus | 3 | man human ~l.demigod hero royal l.sword s4 leader soldier ~l.island ~l.hunter
Jason | 2 | man human hero l.captain sea gang s4 ~l.sword ~l.treasure ~gold ~water ~explorer l.title
Helen of Troy | 3 | woman human ~l.demigod royal love l.lovers l.trojan fashion s4 ~blond
Hector | 1 | man human royal l.trojan soldier war l.dies hero s4 l.armor l.sword ~leader
Penelope | 1 | woman human royal l.lovers love s4 ~clever ~l.island ~l.trojan
Icarus | 4 | man human ~child wings fly l.sun sky l.dies ~l.punished sea s4
Daedalus | 1 | man human aged scientist wings fly clever s4 ~painter
Orpheus | 2 | man human music plays sings l.lovers love ~l.underworld l.dies s4
Narcissus | 3 | man human l.punished ~love s4 ~plant ~water ~fashion
King Midas / Midas | 4 | man human royal rule leader l.rich money gold ~l.punished ~catch aged ~beard s4 ~hat
Pandora | 3 | woman human s4 l.box
Sisyphus | 2 | man human royal l.punished s4 ~clever ~l.underworld ~strong ~l.reborn
Arachne | 2 | woman human ~insect s4 l.transform l.punished ~painter
Oedipus | 1 | man human royal rule leader s4 ~clever ~book ~l.punished
Circe | 2 | woman ~human magic powers l.island ~l.wand ~villain s4
Charon | 2 | man -human ~l.underworld aged beard l.robe water ~l.captain scary ~money
Romulus and Remus | 2 | -one man human child ~dogk ~l.orphan rule -greece -europe it ~leader ~royal
Medusa | 4 | woman -human monster l.snake l.stone scary villain l.dies ~l.halfbeast ~l.punished ~green danger powers ~reptile
Pegasus | 4 | -human animal horsek legs4 tail wings fly white ~hero ~sky l.mute s5 ~fast ~cute ~sidekick
the Minotaur | 4 | ~man -human ~animal monster l.halfbeast horns villain scary danger l.eatpeople strong l.dies l.island ~l.mute s4-5 ~furry ~tail ~mammal
Cerberus | 3 | -human animal dogk legs4 l.heads ~l.underworld monster scary black danger l.mute s5 ~giant
the Hydra | 2 | -human animal reptile monster l.heads l.snake water villain danger l.dies ~legs l.reborn l.mute s6-7 tail giant
the Cyclops / Polyphemus / a cyclops | 3 | ~one man -human monster giant s6 l.oneeye l.eatpeople villain l.island danger scary
a centaur | 3 | -one -someone man ~human l.halfbeast horsek legs4 tail ~l.bow forest ~clever s5
the Sirens / a siren | 3 | -one -someone woman ~l.halfbeast sings music sea water danger ~villain l.island ~fish ~bird ~powers ~monster
// ---- Norse myths
@ character myth nordic old1000 old1900 -modern era1 era2 legs moves s4 ~alive -human
Odin | 4 | man l.godk powers ~magic ~faith l.kinggods aged beard l.oneeye hat leader rule royal clever war ~l.wand ~film ~l.armor l.rides ~danger
Thor | 5 | man l.godk powers ~faith l.thunder l.hammer strong ~blond ~redhair beard hero ~film ~comic ~super war ~hat ~costume liked ~l.armor ~fly ~danger ~disney ~era5 ~leader ~royal ~soldier ~gang l.title
Loki | 4 | man l.godk powers ~magic ~faith villain l.transform clever ~funny ~film ~comic ~super ~green ~horns darkhair ~danger ~disney ~era5 ~hat ~royal l.title
Freya | 2 | woman l.godk powers ~faith love fashion ~magic
Fenrir | 2 | animal dogk legs4 tail giant s6 monster villain danger l.eatpeople furry gray l.mute
the Midgard Serpent / Jörmungandr | 1 | animal reptile l.snake -legs giant s9 sea water monster villain l.mute ~tail
Sleipnir | 1 | animal horsek tail gray fly l.mute s5 ~sidekick
a valkyrie | 2 | -one -someone woman ~human l.armor hat l.rides ~fly soldier war ~l.underworld ~l.sword ~music ~blond ~film ~comic ~strong ~hero ~liked
// ---- Egyptian myths
@ character myth egypt africa old1000 old1900 -modern era1 era2 legs moves s4 ~alive -human l.godk powers ~faith ~magic
Ra / Re | 3 | man l.sun l.halfbeast ~bird l.kinggods leader rule sky light hot yellow gold ~hat ~royal
Osiris | 3 | man l.underworld l.dies l.reborn green royal rule hat ~l.lovers leader ~undead
Isis | 3 | woman magic wings royal ~l.lovers ~fly
Horus | 2 | man l.halfbeast ~bird sky ~l.sun royal ~wings ~fly ~hat
Anubis | 4 | man l.halfbeast ~dogk black l.underworld scary ~gold ~furry ~mammal
Set / Seth | 1 | man villain l.halfbeast desert
Thoth | 1 | man l.halfbeast ~bird clever school ~writer
Bastet | 2 | woman catk l.halfbeast ~cute
// ---- other myths and old stories
@ character myth old1000 old1900 -modern legs moves alive
Gilgamesh | 1 | man ~human royal rule leader mideast era1 era2 strong hero ~l.demigod ~book s4 beard ~l.title
Quetzalcoatl | 2 | -human animal reptile l.godk powers ~faith l.snake wings ~fly mexico era1 era2 green ~colorful ~bird
the Monkey King / Sun Wukong | 3 | -human animal apek talking china powers l.transform magic hero funny strong l.wand fly book era2 tail
a kitsune | 1 | -one -someone -human animal dogk legs4 tail japan l.transform magic ~clever powers ~talking ~tiny
Sinbad the Sailor / Sinbad | 3 | man human hero sea l.captain explorer l.island l.treasure mideast era1 era2 ~tale s4 ~l.sword ~water
Ali Baba | 2 | man human mideast l.treasure ~tale catch ~crime era1 era2 s4 ~l.rich ~money
Beowulf | 2 | man human hero soldier strong nordic ~uk l.dies l.hunter ~book era1 era2 s4 l.sword ~l.armor ~danger ~leader ~royal l.title
Grendel | 1 | -human monster villain l.eatpeople l.dies nordic ~uk scary giant danger era1 era2
// ---- King Arthur
@ character human alive legs moves s4 ?furry myth l.arthur uk europe old1000 old1900 -modern l.medieval era1 era2 magic ~book ~film
King Arthur | 5 | man royal leader rule hero l.sword l.armor hat ~beard gang l.rides ~l.dies soldier war liked ~l.lovers ~magic ~l.title
Merlin | 4 | man aged beard powers l.wand hat l.robe clever ~sidekick ~l.transform ~disney liked ~l.teacher ~l.title
Sir Lancelot / Lancelot | 3 | man soldier l.sword l.armor l.rides l.lovers love ~fr ~hero gang
Guinevere / Queen Guinevere | 3 | woman royal l.lovers love
Morgan le Fay | 1 | woman villain powers ~l.transform ~royal ~darkhair
the Lady of the Lake | 1 | woman water powers ~l.sword ~sidekick
// ---- Robin Hood
@ character human alive legs moves s4 ?furry myth l.sherwood uk europe forest old1000 old1900 -modern l.medieval era2 ~film ~book gang
Robin Hood | 5 | man hero outlaw crime l.bow hat green ~l.lovers ~catch money ~disney liked ~l.sword ~danger ~nature ~beard ~leader ~soldier l.title
Maid Marian | 3 | woman l.lovers love
Little John | 3 | man ~giant strong sidekick outlaw ~beard
Friar Tuck | 3 | man ~bald ~faith funny food sidekick l.robe brown ~outlaw
the Sheriff of Nottingham | 3 | man villain ~leader money ~beard ~l.cop -gang ~l.sword ~danger ~crime
// ---- other legends and folk heroes
@ character human alive legs moves ?furry myth
William Tell | 2 | man de mountain l.bow hero ~music era2 -era1 old1900 s4 -old1000
Paul Bunyan | 3 | man giant s6-8 strong beard darkhair forest us ~tale ~red era3 old1900 -old1000 ~nature ~l.title
John Henry | 2 | man us strong hero l.hammer l.dies ~music era3 old1900 -old1000 s4
@ character -human legs moves myth
Babe the Blue Ox | 1 | animal mammal legs4 tail horns blue giant s6 us sidekick era3 alive l.mute ~furry ~farm -old1000 ~old1900
Bigfoot / Sasquatch | 5 | animal apek giant s5 furry brown forest mountain l.sighted us canada l.mute noise ~scary alive ~one ~danger ~strong ~old1000 ~old1900 ~nature ~monster
the Yeti / the Abominable Snowman | 3 | animal apek giant s5 white furry snow mountain asia l.sighted cold winter ~scary ~one alive l.mute ~old1000 ~old1900 ~monster
the Loch Ness Monster / Nessie | 5 | animal reptile water uk l.sighted giant s6 ~green ~gray -legs ~legs tail one alive ~cute l.mute ~old1000 ~old1900 monster
the chupacabra | 2 | animal monster latin l.blood l.sighted scary ~one alive ~legs4 l.mute s3 ~tail ~danger -old1000 -old1900 modern ~mexico ~villain ~mammal ~reptile ~tiny
Mothman | 1 | monster wings fly us l.sighted scary red alive -old1000 -old1900 -modern ~insect ~l.horror ~film night ~giant ~gray ~l.mute s4-5
the Jersey Devil | 1 | monster wings fly horns tail us l.sighted forest scary alive -old1000 old1900
the kraken | 3 | animal giant s8 sea water monster ~l.eatpeople danger nordic ~film ~legs -legs4 alive l.mute ~old1000 old1900 ~fish
a jackalope | 1 | -one -someone animal mammal legs4 horns ~l.western desert ~l.sighted us furry cute alive l.mute s2 ~tail -old1000 -old1900 tiny
Krampus | 3 | monster horns furry christmas winter de villain scary ~l.halfbeast tail ~alive ~danger ~old1000 old1900 ~powers ~mammal
the Boogeyman | 3 | ~man monster scary night bedroom ~one ~danger ~kids ~old1000 old1900 ~halloween villain ~powers ~l.horror ~l.transform ~black
the Sandman | 2 | man magic powers night bedroom ~tale ~kids ~old1000 old1900 ~fly ~aged ~liked ~music ~comic ~tv
the Grim Reaper / Death | 4 | ~man undead l.robe black point hat scary l.underworld halloween ~one -alive danger ~night ~old1000 old1900 ~costume powers
Mother Nature | 3 | woman nature powers ~aged green old1000 old1900 ~liked ~l.thunder ~sky
Father Time | 1 | man aged beard ~measure white ~old1000 old1900 ~powers ~l.robe ~point ~winter ~party
Uncle Sam | 3 | man human -myth us beard white hat red blue stripes costume rule war catch aged era3 era4 old1900 -modern
Bloody Mary | 2 | woman undead scary l.horror bath halloween ~l.walls alive ~danger -old1000 ~old1900 ~villain ~powers night ~l.dies ~royal ~kids ~uk
// ---- the kinds of beings
@ character -one -someone moves
a dragon | 5 | animal madeup reptile legs ~legs4 wings fly l.firebreath tail giant s6-8 green red danger scary monster ~l.treasure myth ~tale ~film ~book ~game ~china ~magic old1000 old1900 alive ~l.mute ~horns hot ~villain ~talking
a unicorn | 5 | animal madeup horsek legs4 tail horns white magic cute ~tale ~myth ~colorful ~pink ~kids ~uk old1000 old1900 alive liked l.mute s5 ~nature ~powers
a vampire | 5 | ~human ~man ~woman undead l.blood l.transform ~fly powers night halloween l.horror scary danger l.robe costume black ~point ~russia book film legs old1900 alive s4 ~fast ~old1000 ~myth ~villain ~monster ~l.reborn ~l.rich
a ghost | 5 | ~human undead l.walls white ~fly night halloween scary l.horror ~noise ~clear ~legs ~face l.sighted ~l.dies old1000 old1900 -touch ~film alive ~light ~danger ~myth ~powers ~kids ~cute
a genie | 5 | ~human ~man magic powers l.wishes blue mideast ~fly ~tale ~myth ~disney ~legs old1000 old1900 s4-6 ~bald ~l.servant ~l.transform ~funny ~liked ~danger ~sidekick ~asia ~giant
a mermaid | 5 | woman ~human l.halfbeast ~fish water sea tail ~sings ~tale ~myth ~disney ~l.sighted ~cute ~green ~colorful old1000 old1900 alive s4 ~blue ~nature ~powers ~l.island ~redhair ~blond ~royal ~liked ~kids ~fashion ~music
a witch | 5 | woman human magic powers l.wand fly hat black l.robe halloween ~scary ~villain ~tale ~aged ~green legs alive old1000 old1900 s4 ~danger ~costume ~l.transform ~night ~kids ~l.eatpeople forest
a wizard | 4 | man human magic powers l.wand hat l.robe beard aged clever ~book ~tale legs alive old1000 old1900 s4 ~costume ~l.medieval ~l.hp ~sidekick ~l.teacher ~l.transform ~liked
a werewolf | 4 | man ~human ~animal l.transform l.moon night halloween scary l.horror monster furry danger l.eatpeople forest ~film legs alive old1000 old1900 s4-5 ~tail strong ~myth ~villain dogk ~mammal ~powers
a zombie | 4 | ~human undead monster l.eatpeople l.horror scary halloween danger ~green ~gray ~l.mute film tv game legs alive s4 -old1000 ~old1900 ~villain l.reborn ~l.dies ~night
a fairy | 4 | woman ~human tiny s1-2 wings fly magic powers l.wand cute ~tale forest ~l.wishes ~light kids legs alive old1000 old1900 ~colorful ~nature ~myth
an elf | 4 | ~human l.ears magic ~forest ~christmas ~tiny ~green ~book ~tale legs alive old1000 old1900 s3-4 ~nature ~myth ~powers ~l.medieval ~l.bow ~hat ~cute ~kids ~l.servant ~blond ~liked ~winter
a dwarf | 3 | man ~human tiny beard mountain ~l.treasure ~book ~tale strong legs alive old1000 old1900 s3-4 ~myth ~nordic ~l.tolkien ~l.armor ~hat ~soldier ~gang ~funny ~kids ~l.medieval
a troll | 3 | -human monster ~giant nordic ~tale mountain forest ~villain ~scary ~green ~gray ~l.eatpeople legs alive old1000 old1900 s5-6 ~danger ~strong myth ~l.hp ~l.tolkien ~l.medieval ~night
an ogre | 3 | -human monster giant ~green ~l.eatpeople ~villain ~tale ~scary legs alive old1000 old1900 s5 strong ~myth ~l.medieval forest ~film ~l.mute ~bald ~danger
a giant | 3 | ~human man giant s6-7 ~tale ~l.eatpeople strong myth legs alive old1000 old1900 danger ~monster ~mountain ~villain ~scary ~noise
a goblin | 3 | -human monster tiny green ~villain ~l.ears ~scary ~tale ~game ~book legs alive old1000 old1900 s3 ~danger ~halloween ~myth ~bald ~l.medieval ~l.treasure ~l.hp ~mountain ~night
a gnome | 3 | man ~human tiny s2 beard hat red garden ~tale legs alive old1900 ~cute -old1000 ~nature ~de ~myth ~forest ~magic ~funny ~liked ~kids
a leprechaun | 4 | man ~human tiny s2-3 green hat beard ~redhair gold ~l.treasure ie magic ~l.wishes legs alive old1900 ~cute ~money ~old1000 myth ~powers
a phoenix | 3 | animal madeup bird wings fly red orange hot ~light l.reborn myth ~l.hp old1000 old1900 alive l.mute s3 l.dies legs tail ~tiny
a griffin | 2 | animal madeup bird ~catk legs4 wings fly tail myth ~gold old1000 old1900 alive l.mute s5 ~furry ~mammal
a sphinx | 3 | ~animal catk legs4 tail l.halfbeast ~wings egypt africa ~greece clever myth ~monster old1000 old1900 s5-6 ~talking desert ~l.eatpeople ~danger ~giant
a basilisk | 1 | animal madeup reptile l.snake giant ~l.stone l.hp danger scary -legs alive l.mute s6 ~tail old1000 old1900 myth ~monster
an alien / a little green man | 4 | alien space green ~gray ~fly l.sighted ~film ~tv ~tiny ~scary legs alive s3-4 -old1000 ~old1900 ~bald ~l.mute ~powers ~night ~us ~desert ~l.future ~monster ~danger
a banshee | 1 | woman undead noise ie scary ~fly ~alive ~legs ~halloween old1000 old1900 myth night ~white ~sings ~l.walls ~clear ~aged
// ---- more of film and TV
@ character human alive legs moves s4 ?furry -old1000 -old1900
RoboCop | 3 | man ~human robot l.cop l.gun l.armor l.mask hat crime hero gold l.future danger strong film us modern era4 l.title
the Ghostbusters | 3 | -one man gang hero funny l.hunter l.newyork science ~costume film us modern era4 liked catch l.title
Nancy Drew | 3 | woman child detective crime clever hero blond ~redhair book us era4 -modern l.title
Benoit Blanc | 2 | man detective crime clever hero l.suit catch film us modern era5 funny
Inspector Clouseau | 2 | man detective crime l.cop funny hero beard hat fr film -modern era4
Hawkeye Pierce | 2 | man l.doctor health soldier war funny hero darkhair tv us -modern era4
Archie Bunker | 2 | man aged l.sitcom tv funny hero us l.newyork catch -modern era4
Carlton Banks | 2 | man child l.sitcom tv funny dances l.rich l.student us modern era4
Tim Taylor / Tim the Tool Man | 2 | man l.sitcom tv funny hero tool catch us modern era4
Jigsaw | 3 | man villain l.horror scary danger crime outlaw catch ~l.puppet aged bald -furry ~l.mask film us modern era5 ~l.title
Carrie White | 2 | woman child l.horror powers l.student l.dies scary book film us -modern era4 hero redhair ~blond l.title
Napoleon Dynamite | 2 | man child funny glasses dances l.student catch redhair hero film us modern era5 l.title
@ character -human legs moves alive
the Demogorgon | 3 | monster l.stranger villain scary danger l.eatpeople l.mute tv us modern era5
a mummy / the Mummy | 4 | -one -someone man ~human undead monster scary l.horror egypt africa white halloween film l.reborn old1000 old1900 ~villain ~danger ~l.mask ~l.dies s4 ~myth l.title
` };
  (typeof module === 'object' && module.exports ? module.exports = P : (window.__genie = window.__genie || []).push(P));
})();
