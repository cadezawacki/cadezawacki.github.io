/* What the genie knows about made-up figures I: cartoons, children's books, fairy tales, games, comics, toys, mascots and holidays */
(function () {
  const P = { id: 'figures', qs: `
= Which film or show they are from
pixar | {Is} from a Pixar film? | toy story cars nemo incredibles animation
dreamworks | {Is} from a DreamWorks film? | shrek kung fu panda madagascar dragon animation
looney | {Is} from Looney Tunes? | bugs bunny warner cartoon
simpsons | {Is} from The Simpsons? | springfield homer bart cartoon
toystory | {Is} from Toy Story? | woody buzz toys pixar
lionking | {Is} from The Lion King? | simba pride rock africa disney
frozenw | {Is} from Frozen? | elsa anna arendelle disney
shrekw | {Is} from Shrek? | ogre far far away
incredibles | {Is} from The Incredibles? | superhero family pixar
peterpan | {Is} from Peter Pan? | neverland hook tinker bell
wonderland | {Is} from Alice in Wonderland? | alice rabbit hole
oz | {Is} from The Wizard of Oz? | dorothy emerald city yellow brick road
pooh | {Is} from Winnie the Pooh? | hundred acre wood bear
dprincess | {Is} one of the Disney princesses? | princess disney
spongew | {Does} live in Bikini Bottom, with SpongeBob? | spongebob sea cartoon
scoobyw | {Is} from Scooby-Doo? | mystery gang
smurfw | {Is} from The Smurfs? | smurf blue village
sesame | {Is} from Sesame Street? | muppet elmo street
muppetshow | {Is} from The Muppet Show? | kermit muppets puppets
peanuts | {Is} from Peanuts, with Charlie Brown and Snoopy? | comic strip
ghibli | {Is} from a Studio Ghibli film? | miyazaki totoro japan anime
emotion | {Is} a feeling that came to life? | inside out joy sadness
= Which comics, games and books
marvel | {Is} from Marvel? | comics avengers superhero
dccomics | {Is} from DC Comics? | superman batman justice league superhero
gotham | {Does} live in Gotham City, with Batman? | batman joker villain
spidey | {Is} a friend or foe of Spider-Man? | spiderman villain
avengers | {Is} one of the Avengers? | marvel team superhero
xmen | {Is} one of the X-Men, or up against them? | mutant marvel
nintendo | {Is} from a Nintendo game? | mario zelda pokemon switch console
mariow | {Is} from the Mario games? | super mario mushroom kingdom
pokemon | {Is} from Pokémon? | pokemon pikachu ash trainer
pokecreature | {Is} a Pokémon creature {itself}? | pokemon monster
sonicw | {Is} from the Sonic games? | sonic sega hedgehog
arcade | {Is} from an old arcade game? | arcade retro 1980s coin
seuss | {Is} from a Dr. Seuss book? | cat in the hat grinch rhymes
dahl | {Is} from a Roald Dahl book? | wonka matilda chocolate factory
= What kind of story
adultcartoon | {Is} from a cartoon made for grown-ups? | adult animation
preschool | {Is} from a show for very young children? | preschool toddler little
pbook | {Is} from a picture book for small children? | picture book bedtime story
printcomic | {Did} start out in comic books or a newspaper comic strip? | comics strip newspaper
first1950 | {Was} already around before 1950? | old classic black and white age
= What they are
upright | {Does} walk on two legs, like a person? | stand walk
clothed | {Does} wear clothes? | dressed naked shirt pants
duckk | {Is} a duck, or like one? | animal bird
rabbitk | {Is} a rabbit, or like one? | animal bunny hare
pigk | {Is} a pig, or like one? | animal hog
frogk | {Is} a frog or a toad? | animal
dinok | {Is} a dinosaur or a dragon? | animal reptile
elephantk | {Is} an elephant, or like one? | animal mammoth trunk
snowman | {Is} a snowman? | snow winter
objectlife | {Is} an everyday object that came to life? | thing alive
vehiclec | {Is} a car, a train or another vehicle that is alive? | car truck engine
madeoffood | {Is} made of food? | edible cookie candy
fairy | {Is} a fairy? | wings magic
witch | {Is} a witch, a wizard or a sorcerer? | magic spell
mermaid | {Is} a mermaid, or half fish? | sea tail
baby | {Is} a baby? | toddler infant
ninja | {Is} a ninja? | martial arts
pirate | {Is} a pirate? | sea ship
cowboy | {Is} a cowboy or a cowgirl? | west sheriff
spy | {Is} a spy or a secret agent? | agent secret
kungfu | {Is} known for kung fu or karate? | martial arts fight
group | {Is} a whole group of lookalikes rather than one figure? | many team
ispet | {Does} belong to somebody as a pet? | owner pet
duo | {Is} best known as one half of a famous pair? | pair two friends
= What they look like
gloves | {Does} wear white gloves? | hands
dress | {Does} wear a dress or a gown? | clothes skirt
crown | {Does} wear a crown or a tiara? | king queen princess
hairbow | {Does} wear a bow on {its} head? | ribbon hair
cape | {Does} wear a cape? | cloak superhero
mask | {Does} wear a mask over {its} face? | hidden face
armor | {Does} wear armor or a metal suit? | suit helmet
overalls | {Does} wear overalls? | dungarees clothes
necktie | {Does} wear a tie or a bow tie? | clothes
sailor | {Does} dress like a sailor? | navy sea
spikyc | {Does} have spiky hair? | spiky hair
bigears | {Does} have very big ears? | ears
oneeye | {Does} have only one eye? | eye cyclops
blocky | {Is} square, or made of blocks? | cube shape
chestlogo | {Does} wear a letter or a sign on {its} chest? | emblem logo symbol
tattoo | {Does} have tattoos? | ink skin
= Powers and what they carry
secretid | {Does} have a secret identity? | disguise hidden name
changes | {Does} turn into a different body or creature? | transform shapeshift
icepower | {Can} make ice or snow? | freeze cold power
firepower | {Can} make fire or breathe it? | flame burn power
stretchy | {Can} stretch {its} body like rubber? | stretch power
invisible | {Can} turn invisible? | vanish power
mindread | {Can} read minds? | telepathy power
webs | {Does} spin webs? | spider
sword | {Does} carry a sword? | blade weapon fight
archer | {Does} shoot with a bow and arrows? | archery weapon
gun | {Does} carry a gun or a blaster? | weapon shoot
= Habits and details
nowords | {Does} get by without speaking real words? | silent speak talk mute
chaser | {Is} always chasing somebody, and never catching {them}? | chase hunt
chased | {Is} always running away from somebody who wants to catch {them}? | run escape
lovesfood | {Is} known for loving one food above all? | favorite food eat hungry
carrot | {Does} have to do with carrots? | vegetable nose
candy | {Does} have to do with candy or chocolate? | sweets
egg | {Does} have to do with eggs? | egg
magicsleep | {Does} fall into a long magic sleep? | sleep spell
stepfamily | {Does} a mean stepmother play a part in {its} story? | stepmother wicked
undersea | {Does} live under the sea? | ocean underwater
stoneage | {Does} live in the Stone Age? | caveman prehistoric
rich | {Is} very rich? | money wealthy millionaire
= Mascots and holidays
mascot | {Is} the mascot of a company, seen in {its} ads? | brand advertising logo
cereal | {Is} on a box of breakfast cereal? | breakfast mascot
fastfoodm | {Does} stand for a fast-food restaurant? | burger restaurant mascot
puppet | {Is} a puppet? | muppet strings hand
nightvisit | {Does} visit homes at night while children sleep? | holiday night
> pokecreature : pokemon nintendo
> mariow : nintendo
> spidey : marvel
> avengers : marvel super
> xmen : marvel
> gotham : dccomics
> dccomics : comic
> marvel : comic
> toystory : pixar
> incredibles : pixar super
> pixar : disney
> dprincess : disney royal woman
> lionking : disney
> frozenw : disney
> spongew : undersea
> undersea : sea water
> duckk : bird
> mermaid : water sea
> snowman : snow cold winter
> seuss : book
> dahl : book
> pbook : book kids
> preschool : kids
> sesame : puppet
> muppetshow : puppet
> ninja : kungfu
> rabbitk : mammal furry
> pigk : mammal
> elephantk : mammal
> frogk : animal
> dinok : reptile
> nightvisit : night
> cereal : ~shop
> toyc : ~toy
> seuss : us
> crown : hat
> cape : costume
> mask : costume
`, ents: `
// ===== Disney: Mickey and friends
@ character drawn comic disney tv us moves legs upright talking kids liked funny gang
Mickey Mouse / Mickey | 5 | s3-4 man mousek black red white ~yellow gloves bigears tail clothed hero cute ~catch ~tiny -old1900 -modern era4 first1950 ~preschool ~mascot ~host
Minnie Mouse / Minnie | 5 | s3-4 woman mousek black red pink white hairbow dress gloves bigears tail clothed cute ~tiny love -old1900 -modern era4 first1950 ~preschool stripes ~sidekick
Donald Duck / Donald | 5 | s3-4 man duckk white blue yellow orange hat sailor clothed water ~catch ~tiny -old1900 -modern era4 first1950 ~preschool ~necktie ~sea ~sidekick
Daisy Duck / Daisy | 3 | s3-4 woman duckk white purple pink hairbow clothed ~tiny love -old1900 -modern era4 first1950 ~preschool ~sidekick
Goofy | 4 | s4 man dogk -tail black orange green blue hat clothed gloves catch -clever -old1900 -modern era4 first1950 ~preschool ~bigears sport ~sidekick
Pluto | 4 | s3 man dogk legs4 -upright -talking yellow orange black nowords ispet sidekick cute -old1900 -modern era4 first1950 ~preschool
Scrooge McDuck | 3 | s3-4 man duckk aged rich money hat glasses ~beard blue red white clothed uk business clever -old1900 -modern era4 first1950
Huey, Dewey and Louie | 3 | s2-3 man child duckk group -one red blue green white hat clothed ~tiny -old1900 -modern era4 first1950
Chip 'n' Dale / Chip and Dale | 3 | s1-2 man mousek brown black tiny duo -one tail cute forest ~chased -old1900 -modern era4 first1950 ~garden
// ===== Disney princesses, heroes and villains (humans)
@ character human drawn disney film comic us moves legs upright clothed kids liked ?furry s4
Snow White | 5 | woman dprincess darkhair blue yellow red hairbow dress hero forest tale de sings stepfamily magicsleep cute old1900 -modern era4 first1950
Cinderella | 5 | woman dprincess blond blue white dress ~crown hero tale fr stepfamily magic night love old1900 -modern era4 first1950 fr sings
Aurora / Sleeping Beauty / Briar Rose | 4 | woman dprincess blond pink blue dress crown hero tale fr de magicsleep forest love sings old1900 -modern era4 first1950 ~old1900 ~first1950
Ariel / the Little Mermaid | 5 | woman dprincess mermaid ~fish ~legs ~upright ~clothed redhair green purple tail undersea sings hero tale nordic love cute old1900 -modern era4 first1950 ~old1900 ~first1950 ~modern red
Belle | 4 | woman dprincess darkhair brown yellow blue dress hero tale fr love clever sings old1900 -modern era4 first1950 ~old1900 ~first1950 ~modern
Jasmine / Princess Jasmine | 3 | woman dprincess darkhair blue mideast desert tale love -old1900 modern era4 -first1950 ~fly ~sings
Pocahontas | 3 | woman dprincess darkhair brown nature forest sings hero -old1900 modern era4 -first1950 -tale dress
Mulan | 4 | woman dprincess darkhair china soldier sword hero strong clever -crown -old1900 modern ~era5 ~era4 -first1950 ~kungfu ~dress ~armor ~myth ~sings
Tiana | 3 | woman dprincess darkhair green dress food frogk changes hero love tale music -old1900 modern era5 -first1950 ~kitchen sings
Rapunzel | 4 | woman dprincess blond purple pink dress magic tale de hero old1900 -modern era4 first1950 ~crown ~old1900 ~first1950 ~modern ~era5 sings painter ~powers
Merida | 3 | woman dprincess pixar redhair green blue dress archer uk hero strong -old1900 modern era5 -first1950 red
Moana | 4 | woman dprincess darkhair red orange sea water tropic aus sings hero strong -old1900 modern era5 -first1950 -kids kids explorer ~leader
Elsa | 5 | woman royal frozenw ~dprincess blond blue icepower powers magic snow winter cold dress ~crown sings hero -old1900 modern era5 -first1950 ~mountain ~tale leader
Anna | 3 | woman royal frozenw ~dprincess redhair green purple dress snow winter sings hero funny -old1900 modern era5 -first1950 ~red ~tale
Kristoff | 2 | man frozenw blond snow winter mountain sidekick love strong -old1900 modern era5 -first1950 ~cold ~hat ~sings ~sidekick
Aladdin | 4 | man ~royal darkhair purple white red ~hat mideast desert tale hero ~outlaw love old1900 -modern era4 first1950 ~old1900 ~first1950 ~modern ~fly ~sings
Peter Pan | 4 | man child peterpan fly green hat ~sword hero uk book magic ~old1900 -modern era4 first1950 ~nightvisit ~sky ~night ~redhair powers
Tinker Bell / Tink | 5 | woman -human fairy tiny s1 wings fly magic blond green peterpan sidekick ~nowords ~light uk book cute ~old1900 -modern era4 first1950 dress powers
Wendy Darling / Wendy | 2 | woman child peterpan blue dress hairbow ~fly uk book ~old1900 -modern era4 first1950 -upright upright darkhair ~sidekick
Captain Hook | 4 | man peterpan villain pirate red black darkhair beard hat sword uk book sea water aged ~scary ~old1900 -modern era4 first1950 -liked ~chased point ~danger outlaw
Alice | 4 | woman child wonderland blond blue white dress hairbow hero uk book clever old1900 -modern era4 first1950 ~explorer
the Mad Hatter | 3 | man wonderland hat green necktie uk book funny party magic old1900 -modern era4 first1950
the Queen of Hearts | 3 | woman royal wonderland villain crown red black dress uk book catch scary -liked old1900 -modern era4 first1950 leader
Mowgli | 3 | man child darkhair red -clothed ~clothed india tropic forest book uk hero old1900 -modern era4 first1950 ~old1900 ~first1950
Lilo | 3 | woman child darkhair red us tropic hero duo cute -old1900 modern era5 -first1950 dress ~water ~summer
Mirabel | 2 | woman glasses darkhair latin magic sings hero -old1900 modern era5 -first1950 dress
Prince Charming | 2 | man royal tale ~shrekw ~villain love old1900 -modern era4 first1950 -liked ~liked ~crown ~cape ~sword ~darkhair
the Evil Queen / the wicked queen | 3 | woman royal villain witch tale de black purple crown magic changes stepfamily catch scary aged -liked -kids kids old1900 -modern era4 first1950 dress cape ~danger ~leader ~powers
Maleficent | 4 | woman villain fairy witch horns black purple green magic changes ~dinok tale fr scary -liked -human -old1900 -modern era4 -first1950 dress ~cape ~firepower ~point ~danger powers
Ursula | 4 | woman villain witch mermaid ~human purple black white magic changes sings scary -liked undersea -old1900 modern era4 -first1950 ~dress ~danger ~tale powers
Cruella de Vil | 3 | woman villain black white red ~dogk rich fashion uk book scary -liked -old1900 -modern era4 -first1950 -dogk outlaw
Jafar | 3 | man villain witch red black beard hat mideast desert magic changes scary -liked -old1900 modern era4 -first1950 ~cape ~danger ~outlaw ~powers hat rich mideast magic
Gaston | 2 | man villain darkhair red yellow strong fr sings -liked -clever -old1900 modern era4 -first1950 ~danger ~liked
Mother Gothel | 1 | woman villain darkhair red witch magic aged -liked -old1900 modern era5 -first1950 de dress ~tale ~powers
the Fairy Godmother | 3 | woman fairy aged white gray blue magic tale fr catch ~shrekw old1900 -modern era4 first1950 -upright upright ~clothed ~dress ~human ~fly powers
the Blue Fairy | 2 | woman fairy blond blue light magic fly it book old1900 -modern era4 first1950 dress ~human ~wings powers
Flynn Rider | 2 | man darkhair beard outlaw hero love funny -old1900 modern era5 -first1950 ~sings
Geppetto | 2 | man aged beard white gray glasses it book wood old1900 -modern era4 first1950 -wood
Pinocchio | 5 | man child toyc wood puppet made touch red yellow blue hat necktie it book hero magic cute old1900 -modern era4 first1950 ~changes ~human ~point ~tale darkhair ~sings
Wreck-It Ralph / Ralph | 3 | man ~giant big1 s5 brown red strong game hero -old1900 modern era5 -first1950
Maui | 3 | man ~myth powers changes darkhair tattoo strong giant big1 s5 aus tropic sea sings funny -clothed ~clothed -old1900 modern era5 -first1950 ~human ~water myth ~giant
// ===== Disney animals and others
@ character animal drawn disney film comic us moves legs talking kids liked
Simba | 5 | s4-5 man catk legs4 tail yellow orange brown hero royal lionking africa ~child cute -old1900 modern era4 -first1950 ~sings leader
Mufasa | 3 | s5 man catk legs4 tail yellow orange brown red royal lionking africa strong -old1900 modern era4 -first1950 leader
Scar | 4 | s5 man catk legs4 tail brown black villain lionking africa clever scary -liked -old1900 modern era4 -first1950 s4-5 ~danger ~sings
Nala | 2 | s5 woman catk legs4 tail yellow lionking africa love -old1900 modern era4 -first1950 s4-5
Timon | 4 | s2 man mammal furry tail brown orange upright tiny sidekick duo lionking africa funny catch sings -old1900 modern era4 -first1950 s2-3
Pumbaa | 4 | s3-4 man pigk legs4 tail brown orange red sidekick duo lionking africa funny catch sings smell lovesfood -old1900 modern era4 -first1950 ~food
Rafiki | 3 | s3-4 man apek tail colorful aged clever magic lionking africa funny -old1900 modern era4 -first1950 ~upright ~sidekick
Zazu | 1 | s2 man bird fly blue sidekick lionking africa -old1900 modern era4 -first1950 ~upright ~tiny
Dumbo | 4 | s4 man elephantk baby child legs4 tail gray bigears fly -talking nowords cute -old1900 -modern era4 first1950 ~sky
Bambi | 4 | s3-4 man mammal furry legs4 tail brown white stripes forest nature child cute -talking talking de book -old1900 -modern era4 first1950
Thumper | 3 | s2 man rabbitk legs4 tail gray white bigears forest sidekick cute -old1900 -modern era4 first1950 s2-3 ~tiny
Baloo | 4 | s5 man bearish gray ~upright india tropic forest sings funny sidekick lovesfood book uk old1900 -modern era4 first1950 ~old1900 ~first1950 ~legs4 ~food
Bagheera | 2 | s4 man catk legs4 tail black india tropic forest clever book uk old1900 -modern era4 first1950 ~old1900 ~first1950 s4 ~sidekick
Shere Khan | 3 | s5 man catk legs4 tail orange black stripes villain india tropic forest danger scary -liked book uk old1900 -modern era4 first1950 ~old1900 ~first1950 s4-5
Kaa | 1 | s5 man reptile -legs long green yellow villain magic india tropic forest scary -liked book uk old1900 -modern era4 first1950 ~old1900 ~first1950 ~danger
King Louie | 2 | s4 man apek orange royal sings funny india tropic forest -old1900 -modern era4 -first1950 ~upright ~villain leader
Jiminy Cricket | 3 | s1 man insect tiny upright clothed black green blue hat necktie sidekick sings clever it book old1900 -modern era4 first1950 ~gloves
the Cheshire Cat | 3 | s3 man catk tail pink purple stripes invisible magic wonderland uk book funny clever old1900 -modern era4 first1950 legs4
the White Rabbit | 3 | s2-3 man rabbitk white red bigears upright clothed wonderland uk book catch measure old1900 -modern era4 first1950
Sebastian | 3 | s2 man red undersea sidekick sings latin funny -old1900 modern era4 -first1950 tiny ~tale
Flounder from The Little Mermaid / Flounder | 2 | s2 man fish -legs yellow blue stripes undersea sidekick cute child -old1900 modern era4 -first1950 ~tiny
King Triton | 1 | man ~human human mermaid royal beard white crown magic undersea aged strong -old1900 modern era4 -first1950 -talking -animal ~tale leader
Iago | 1 | s2 man bird fly red sidekick villain mideast funny -old1900 modern era4 -first1950 ~upright ~tiny
the Beast | 4 | s5 man monster ~human furry brown blue royal changes love tail horns fr tale ~scary strong hero -talking upright clothed old1900 -modern era4 first1950 ~old1900 ~first1950 ~modern ~animal ~giant
Olaf | 4 | s3-4 man snowman -animal white ~legs carrot sidekick frozenw funny cute catch sings -talking -old1900 modern era5 -first1950 upright ~made ~round ~summer ~powers
Sven | 2 | s5 man mammal furry legs4 tail brown horns frozenw snow ispet -talking nowords -old1900 modern era5 -first1950 winter sidekick
Stitch / Experiment 626 | 5 | s2-3 man alien -animal ~animal blue bigears furry ~dogk ~monster ispet duo funny cute us tropic space -old1900 modern era5 -first1950 -talking ~upright ~legs4 astronaut ~powers
Mushu | 3 | s2 man dinok red tiny sidekick china funny ~firepower -old1900 modern ~era5 ~era4 -first1950 legs4 ~powers
Pascal | 1 | s1 man reptile green tiny sidekick ispet nowords -talking cute -old1900 modern era5 -first1950 legs4
Judy Hopps | 3 | s3 woman rabbitk gray blue bigears upright clothed crime hero clever -old1900 modern era5 -first1950 ~carrot ~detective
Nick Wilde | 3 | s3-4 man dogk orange green necktie upright clothed ~outlaw clever funny -old1900 modern era5 -first1950 animal mammal furry talking tail ~sidekick
Lumière | 2 | s2 man objectlife -animal gold light hot fr sings love funny -old1900 modern era4 -first1950 -talking made s2-3 ~shiny ~sidekick
Mrs. Potts | 2 | s2 woman objectlife -animal white blue round stone aged kitchen sings -old1900 modern era4 -first1950 -talking made s2-3 ~sidekick
Baymax | 3 | s5 man robot -animal white soft health cute big1 ~marvel -old1900 modern era5 -first1950 -talking made -legs legs upright ~round ~fly electric ~science ~powers ~giant
// ===== Pixar
@ character drawn comic pixar us moves kids liked
Woody / Sheriff Woody | 5 | s2-3 man toyc toystory cowboy hat brown yellow red blue cloth ~plastic made touch legs upright clothed hero catch gang -old1900 modern era4 -first1950 ~duo ~human darkhair tiny
Buzz Lightyear / Buzz | 5 | s2-3 man toyc toystory astronaut white green purple plastic made touch armor wings ~fly legs upright clothed hero catch gang funny ~light -old1900 modern era4 -first1950 ~duo ~gun ~human ~electric ~hat ~costume tiny
Jessie | 3 | s2-3 woman toyc toystory cowboy redhair hat red white blue cloth made touch legs upright clothed gang fast -old1900 modern ~era5 ~era4 -first1950 ~human ~red ~plastic ~sidekick tiny
Mr. Potato Head | 3 | s2 man toyc toystory brown plastic made touch ~madeoffood beard hat ~bigears legs gang funny ~home -old1900 -modern era4 ~first1950 ~upright toy tiny
Rex | 3 | s2 man toyc toystory dinok green plastic made touch legs tail upright gang funny -old1900 modern era4 -first1950 ~animal ~sidekick ~talking tiny
Hamm | 2 | s2 man toyc toystory pigk pink plastic made touch money legs legs4 gang funny clever -old1900 modern era4 -first1950 ~animal ~tail ~sidekick ~talking tiny
Slinky Dog / Slinky | 2 | s2 man toyc toystory dogk brown metal long made touch legs legs4 gang -old1900 modern era4 -first1950 ~animal ~plastic toy ~sidekick ~talking tiny
Bo Peep / Little Bo Peep | 2 | s2 woman toyc toystory blond pink blue white dress hat stone made touch legs upright clothed tale uk love -old1900 modern era4 -first1950 ~human ~farm ~tale tiny dress toystory
Lotso / Lots-o'-Huggin' Bear | 2 | s2-3 man toyc toystory bearish pink purple soft cloth made touch smell villain legs upright -liked -old1900 modern era5 -first1950 ~animal ~talking tiny
Forky | 2 | s2 man toyc toystory objectlife white plastic made touch legs funny cute -old1900 modern era5 -first1950 upright tiny
Lightning McQueen | 4 | s5 man vehiclec red metal wheels engine fast sport hero catch made -legs -old1900 modern era5 -first1950 ~shiny ~robot
Mater / Tow Mater | 3 | s5 man vehiclec brown metal wheels engine sidekick funny farm made -legs -clever -old1900 modern era5 -first1950 ~robot
Nemo | 5 | s1 man animal fish child orange white stripes undersea talking hero cute tiny aus -old1900 modern era5 -first1950
Marlin | 3 | s1 man animal fish orange white stripes undersea talking tiny aus -old1900 modern era5 -first1950
Dory | 4 | s1-2 woman animal fish blue yellow undersea talking funny catch sidekick cute aus -old1900 modern era5 -first1950
Sulley / James P. Sullivan | 4 | s5 man monster ~scary blue purple stripes furry horns big1 tail legs upright strong duo hero cute -old1900 modern era5 -first1950 ~soft ~giant
Mike Wazowski / Mike | 4 | s2-3 man monster -scary green round oneeye legs upright duo sidekick funny tiny -old1900 modern era5 -first1950
Boo | 3 | s3 woman child human baby darkhair pink cute legs -old1900 modern era5 -first1950 upright clothed ~nowords ~sidekick
WALL-E the robot / WALL-E | 4 | s3 man robot yellow brown metal made -legs ~wheels nowords ~space love hero cute -old1900 modern era5 -first1950 ~electric ~engine astronaut
EVE | 3 | s3 woman robot white shiny metal made -legs fly space love ~light -old1900 modern era5 -first1950 ~nowords ~electric astronaut
Remy | 3 | s2 man animal mousek gray blue tail food fr hero clever talking cute -old1900 modern era5 -first1950 ~upright ~lovesfood legs ~legs4 kitchen food ~hat tiny
Carl Fredricksen / Carl | 3 | s4 man human aged glasses white gray legs upright clothed hero fly -old1900 modern era5 -first1950 ~explorer aged glasses
Dug | 3 | s3 man animal dogk legs4 brown talking ispet funny catch cute -old1900 modern era5 -first1950 ~sidekick
Mr. Incredible / Bob Parr | 3 | s4 man human incredibles strong powers red black mask secretid legs upright clothed blond hero gang -old1900 modern era5 -first1950 chestlogo ~war
Elastigirl / Helen Parr | 3 | s4 woman human incredibles stretchy powers red black mask secretid darkhair legs upright clothed hero gang -old1900 modern era5 -first1950 chestlogo
Jack-Jack | 2 | s2 man child baby human incredibles powers changes ~firepower redhair red legs cute gang -old1900 modern era5 -first1950 ~upright clothed ~chestlogo ~nowords ~hot
Edna Mode | 2 | s3 woman human incredibles ~super fashion glasses darkhair black tiny legs upright clothed funny catch clever -old1900 modern era5 -first1950 dress ~scientist ~sidekick ~tiny
Joy | 3 | s3 woman emotion yellow blue light legs upright clothed hero funny cute -old1900 modern era5 -first1950 dress gang
Sadness from Inside Out | 3 | s2-3 woman emotion blue glasses legs upright clothed cute -old1900 modern era5 -first1950 gang
Anger from Inside Out | 3 | s2-3 man emotion red ~firepower ~hot legs upright clothed necktie funny -old1900 modern era5 -first1950 gang firepower hot bald round s2 -long
Fear from Inside Out | 1 | s3 man emotion purple necktie legs upright clothed funny -old1900 modern era5 -first1950 gang long bald ~scary s3 -round
Miguel | 2 | s3 man child human darkhair red white latin mexico plays sings music hero legs upright clothed -old1900 modern era5 -first1950
Mei Lee / Mei | 1 | s3 woman child human glasses darkhair red changes canada china legs upright clothed hero -old1900 modern era5 -first1950
// ===== DreamWorks and other studios
@ character drawn comic film us moves kids liked funny
Shrek | 5 | s5 man dreamworks shrekw ~monster ~scary ~giant big1 green brown ~bigears legs upright clothed hero love forest smell ~uk -cute book -old1900 modern era5 -first1950 legs ~monster
Donkey from Shrek | 4 | s4 man animal dreamworks shrekw horsek legs4 gray talking sidekick catch sings -old1900 modern era5 -first1950 ~bigears legs ~farm
Princess Fiona / Fiona | 4 | woman human dreamworks shrekw royal redhair green dress ~crown changes ~monster strong kungfu legs upright clothed love hero -old1900 modern era5 -first1950 legs ~red night
Puss in Boots | 3 | s2 man animal dreamworks shrekw catk tail orange hat sword clothed legs upright talking cute es tale -old1900 modern era5 -first1950 clothed ~old1900 ~first1950 legs s3 fr
Lord Farquaad | 3 | man human dreamworks shrekw villain royal tiny darkhair red legs upright clothed -liked -old1900 modern era5 -first1950 ~rich legs ~leader ~tiny
Po | 3 | s5 man animal dreamworks bearish black white kungfu china hero lovesfood legs upright clothed talking cute -old1900 modern era5 -first1950 legs s4-5 ~food
Hiccup | 3 | s4 man human dreamworks child brown nordic hero ~fly legs upright clothed clever book uk -old1900 modern era5 -first1950 legs ~darkhair ~explorer
Toothless | 4 | s5 man animal dreamworks dinok black wings fly legs legs4 tail firepower ispet nowords nordic cute -old1900 modern era5 -first1950 legs ~sky ~sidekick ~powers ~giant
Alex the lion / Alex | 3 | s5 man animal dreamworks catk legs4 tail yellow brown orange dances talking -old1900 modern era5 -first1950 ~upright legs s4-5 ~africa ~gang
Marty the zebra / Marty | 3 | s5 man animal dreamworks horsek legs4 black white stripes talking africa -old1900 modern era5 -first1950 ~upright legs ~gang
King Julien | 3 | s3 man animal dreamworks apek tail gray royal crown dances sings catch africa talking -old1900 modern era5 -first1950 upright legs tropic leader
the Penguins of Madagascar / Skipper | 3 | s2 man animal dreamworks bird -fly black white group -one spy clever talking -old1900 modern era5 -first1950 upright legs s2-3 ~water gang
Gru | 4 | s4 man human bald black gray ~villain ~scientist legs upright clothed russia hero -old1900 modern era5 -first1950 legs ~science outlaw
the Minions / a Minion | 5 | s2-3 man yellow blue overalls glasses ~oneeye group -one nowords sidekick lovesfood legs tiny cute -old1900 modern era5 -first1950 upright clothed ~round ~food ~party ~man gang
the Boss Baby | 2 | s2 man child baby human bald black white necktie business clever legs upright clothed dreamworks -old1900 modern era5 -first1950 legs s3
Poppy | 2 | s2 woman dreamworks pink colorful tiny royal sings dances legs upright clothed hero ~toyc -old1900 modern era5 -first1950 ~crown legs ~party leader pink sings hairbow
Scrat | 3 | s2 man animal mousek tail brown nowords chaser snow cold tiny -old1900 modern era5 -first1950 ~upright legs ~legs4 ~winter
Coraline | 2 | s3 woman child human blue yellow legs upright clothed hero scary ~scary book -old1900 modern era5 -first1950 legs
the Iron Giant | 2 | s7 man robot metal gray giant big2 fly alien space made hero -old1900 modern ~era5 ~era4 -first1950 -kids kids book upright ~made legs astronaut
Roger Rabbit | 3 | s4 man animal rabbitk white red blue bigears overalls necktie upright clothed talking catch ~disney comic -old1900 modern era4 -first1950 gloves ~chased legs
Rumi | 2 | s4 woman human darkhair purple sings dances music powers hero legs upright clothed asia -old1900 modern era5 -first1950 legs
Baby Shark from Pinkfong | 3 | s2 animal fish child baby yellow -legs sings music catch preschool asia cute -old1900 modern era5 -first1950 -film tv undersea ~talking ~tiny
// ===== Looney Tunes
@ character animal drawn comic tv film looney us moves legs talking kids liked funny
Bugs Bunny | 5 | s3-4 man rabbitk gray white bigears tail upright gloves carrot lovesfood catch hero clever chased -old1900 -modern era4 first1950 ~food ~astronaut ~host ~gang
Daffy Duck | 3 | s3 man duckk black orange white upright catch -old1900 -modern era4 first1950 ~fly ~water ~gang
Porky Pig | 3 | s3 man pigk pink blue upright clothed necktie catch -old1900 -modern era4 first1950 ~gloves ~tail ~farm
Elmer Fudd | 3 | s4 man -animal human bald hat red brown gun chaser upright clothed catch -clever -old1900 -modern era4 first1950 ~villain
Tweety | 4 | s1 man bird yellow tiny fly chased ispet cute catch -old1900 -modern era4 first1950 ~upright ~baby ~duo
Sylvester | 4 | s3 man catk tail black white chaser catch ~upright -old1900 -modern era4 first1950 ~ispet ~duo ~legs4 ~villain
Wile E. Coyote | 4 | s4 man dogk brown chaser nowords ~upright desert clever -old1900 -modern era4 ~first1950 -talking ~duo ~legs4 ~villain
the Road Runner | 4 | s3 man bird -fly blue purple fast chased nowords desert catch -old1900 -modern era4 ~first1950 -talking ~upright ~duo tail
Yosemite Sam | 3 | s3 man -animal human redhair beard hat cowboy gun tiny villain upright clothed catch -liked ~liked -old1900 -modern era4 first1950 ~chaser outlaw ~tiny
Pepé Le Pew | 2 | s2 man mammal furry tail black white stripes smell fr love ~upright -old1900 -modern era4 first1950 ~chaser s3 chaser
Speedy Gonzales | 3 | s1 man mousek tail fast mexico hat white yellow red catch tiny upright clothed -old1900 -modern era4 -first1950 ~bigears ~chased
Taz the Tasmanian Devil / Taz | 3 | s3 man mammal furry brown fast aus nowords lovesfood ~scary ~upright upright -old1900 -modern era4 -first1950 ~food
Marvin the Martian | 3 | s3 man alien -animal space black green red hat ~villain clothed upright -old1900 -modern era4 ~first1950 gun astronaut
Foghorn Leghorn | 1 | s3 man bird -fly white farm catch upright -old1900 -modern era4 first1950
// ===== Cartoons on TV, old and newer
@ character drawn comic tv us moves legs kids liked funny
Tom | 5 | s3 man animal catk tail gray blue white chaser duo nowords ~upright film -old1900 -modern era4 first1950 ~ispet ~legs4 ~villain ~host
Jerry | 5 | s1 man animal mousek tail brown tiny chased duo clever nowords cute film -old1900 -modern era4 first1950 ~bigears ~host
Scooby-Doo / Scooby | 5 | s5 man animal dogk legs4 tail brown black stripes talking scoobyw lovesfood catch ispet ~detective gang hero film -old1900 -modern era4 -first1950 ~duo s4-5 ~food host
Shaggy / Shaggy Rogers | 3 | s4 man human blond green brown beard scoobyw lovesfood catch ~detective gang upright clothed -clever film -old1900 -modern era4 -first1950 ~duo ~food sidekick
Fred Jones | 3 | s4 man human blond white blue orange necktie scoobyw detective gang upright clothed leader -old1900 -modern era4 -first1950 -rule -leader -rule ~sidekick
Velma | 4 | s4 woman human glasses darkhair orange red scoobyw detective clever catch gang upright clothed -old1900 -modern era4 -first1950 ~sidekick
Daphne | 3 | s4 woman human redhair purple green scoobyw detective gang upright clothed fashion dress -old1900 -modern era4 -first1950 ~red ~sidekick
Fred Flintstone | 3 | s4 man human darkhair black orange stripes blue necktie stoneage catch gang upright clothed hero -old1900 -modern era4 -first1950 ~host
Barney Rubble | 3 | s4 man human blond brown stoneage sidekick gang upright clothed tiny -old1900 -modern era4 -first1950 -tiny
Wilma Flintstone | 1 | s4 woman human redhair white dress stoneage gang upright clothed -old1900 -modern era4 -first1950 ~red ~sidekick
Dino | 2 | s5 man animal dinok purple legs4 tail ispet stoneage cute -old1900 -modern era4 -first1950 ~sidekick
Yogi Bear | 4 | s5 man animal bearish brown green hat necktie upright lovesfood catch forest ~outlaw clever talking -old1900 -modern era4 -first1950 ~clothed ~legs4 ~food ~host
Woody Woodpecker | 3 | s2 man animal bird red blue white upright catch fly film -old1900 -modern era4 first1950 s2-3 ~forest host talking
Popeye | 4 | s4 man human sailor hat white blue black tattoo strong lovesfood catch hero sea water love upright clothed printcomic film -old1900 -modern era4 first1950 ~food host powers
Olive Oyl | 3 | s4 woman human darkhair black red long love upright clothed printcomic -old1900 -modern era4 first1950 ~dress ~sidekick
Bluto | 1 | s5 man human villain beard darkhair black blue strong sailor big1 upright clothed -liked printcomic -old1900 -modern era4 first1950 ~water ~sea
Betty Boop | 3 | s4 woman human darkhair red dress sings upright clothed film -old1900 -modern era4 first1950 ~host
Felix the Cat | 3 | s3 man animal catk black white tail ~upright film -old1900 -modern era4 first1950 ~nowords ~legs4 ~host ~talking
Casper the Friendly Ghost / Casper | 3 | s3 man child undead -scary white fly ~invisible cute -legs film -old1900 -modern era4 first1950 ~night ~halloween ~host ~powers
the Pink Panther | 3 | s4 man animal catk pink tail upright nowords film music clever -old1900 -modern era4 -first1950 host
Mr. Magoo | 1 | s4 man human aged bald upright clothed -old1900 -modern era4 ~first1950 host
Mighty Mouse | 1 | s2 man animal mousek super powers fly strong cape yellow red hero tiny upright -old1900 -modern era4 first1950 host talking
Alvin and the Chipmunks / Alvin | 3 | s1 man child animal mousek red hat sings music gang tiny upright clothed -old1900 -modern era4 -first1950 ~host talking
Inspector Gadget | 1 | s4 man human detective hat gray ~robot catch funny upright clothed -clever -old1900 modern era4 -first1950 ~science host ~super
He-Man | 2 | s4 man human blond brown red sword powers strong catch hero toyc ~toyc upright -old1900 modern era4 -first1950 ~armor ~host ~super
Skeletor | 2 | s4 man ~undead villain blue purple magic witch scary -liked upright -old1900 modern era4 -first1950 ~costume ~leader
She-Ra | 1 | s4 woman human blond white gold sword powers strong hero upright -old1900 modern era4 -first1950 ~costume host ~super sword cape ~crown
Optimus Prime | 3 | s7 man robot red blue metal giant big2 vehiclec ~vehiclec leader hero catch ~toyc made upright film -old1900 modern era4 -first1950 changes ~wheels ~engine -rule ~rule
Bumblebee the Transformer | 2 | s6 man robot yellow black metal giant big2 vehiclec ~vehiclec hero made upright film ~nowords -old1900 modern era4 -first1950 changes ~stripes ~wheels ~engine
the Teenage Mutant Ninja Turtles / Ninja Turtles / Leonardo / Michelangelo / Donatello / Raphael | 4 | s4 man animal reptile tail green ninja mask ~sword lovesfood group -one gang hero catch upright talking printcomic film -old1900 modern era4 -first1950 ~clothed ~street ~food host ~super
Shredder | 1 | s4 man human villain armor metal mask ninja japan scary -liked upright -old1900 modern era4 -first1950 ~point ~danger -metal ~costume costume ~leader ~outlaw
the Smurfs / a Smurf | 4 | s1 man smurfw tiny blue white hat group -one gang forest nl cute printcomic film -old1900 -modern era4 -first1950 upright clothed ~chased ~fr ~man host
Papa Smurf | 1 | s1 man smurfw tiny blue red white hat beard aged magic leader nl printcomic -old1900 -modern era4 -first1950 upright clothed ~witch -rule ~rule ~fr ~powers
Smurfette | 3 | s1 woman smurfw tiny blue white blond dress hat nl cute printcomic -old1900 -modern era4 -first1950 upright clothed ~fr dress smurfw
Gargamel | 3 | s4 man human smurfw villain witch magic chaser black bald aged scary -liked nl printcomic -old1900 -modern era4 -first1950 upright clothed ~fr ~powers
Strawberry Shortcake | 2 | s3 woman child human redhair pink red hat dress toyc smell cute -old1900 ~modern era4 -first1950 upright clothed ~toyc
the Care Bears / a Care Bear | 3 | s3 animal bearish colorful group -one toyc soft cute gang love film -old1900 modern era4 -first1950 ~cloth ~host ~powers talking
My Little Pony / Twilight Sparkle / Rainbow Dash | 3 | s3 animal horsek legs4 tail purple pink colorful ~woman group -one toyc magic ~fly ~wings ~horns cute talking gang film -old1900 modern era4 -first1950 ~powers
// ===== Nickelodeon, Cartoon Network and the like
@ character drawn comic tv us moves legs kids liked funny
SpongeBob SquarePants / SpongeBob | 5 | s1-2 man ~animal spongew yellow brown white red necktie blocky upright clothed hero catch food duo tiny cute film -old1900 modern ~era5 ~era4 -first1950 ~kitchen ~sings host ~talking
Patrick Star | 4 | s1-2 man ~animal spongew pink green purple ~point upright duo sidekick -clever tiny film -old1900 modern ~era5 ~era4 -first1950 clothed talking
Squidward Tentacles / Squidward | 3 | s2 man ~animal spongew green blue brown plays music upright clothed -liked ~liked tiny -old1900 modern ~era5 ~era4 -first1950 ~villain talking
Mr. Krabs / Eugene Krabs | 3 | s2 man ~animal spongew red blue money rich food business upright clothed catch tiny -old1900 modern ~era5 ~era4 -first1950 animal ~villain talking
Sandy Cheeks | 3 | s2 woman animal mousek tail spongew brown white hat cowboy kungfu clever scientist upright clothed talking tiny -old1900 modern ~era5 ~era4 -first1950 clothed ~sidekick
Plankton | 3 | s0-1 man ~animal spongew green oneeye villain clever scientist ~chaser tiny -liked -old1900 modern ~era5 ~era4 -first1950 upright ~outlaw ~talking
Dora the Explorer / Dora | 5 | s3 woman child human darkhair pink orange purple explorer latin preschool school catch hero upright clothed sings -old1900 modern ~era5 ~era4 -first1950 ~tropic host
Boots | 3 | s2 man animal apek tail red preschool sidekick talking cute upright -old1900 modern ~era5 ~era4 -first1950 ~clothed s2-3 ~tropic ~latin
Swiper | 2 | s3 man animal dogk tail blue orange mask outlaw villain preschool catch talking upright -old1900 modern ~era5 ~era4 -first1950 ~clothed ~chaser ~villain ~latin
Blue / Blue's Clues | 3 | s3 woman animal dogk legs4 tail blue preschool school nowords ispet cute -old1900 modern era4 -first1950 ~detective ~talking
Peppa Pig / Peppa | 5 | s2-3 woman child animal pigk pink red dress preschool uk upright clothed talking hero -old1900 modern era5 -first1950 host ~gang
George Pig / George | 3 | s2 man child animal pigk pink blue green ~baby preschool uk upright clothed talking catch -old1900 modern era5 -first1950 s3 ~sidekick ~gang
Bluey | 5 | s3 woman child animal dogk tail blue preschool aus upright talking hero cute -old1900 modern era5 -first1950 ~legs4 host ~gang
Bingo from Bluey | 3 | s3 woman child animal dogk tail orange preschool aus upright talking cute -old1900 modern era5 -first1950 ~legs4 ~sidekick ~gang
Chase / Chase from Paw Patrol | 3 | s3 man animal dogk legs4 tail blue brown hat crime preschool talking hero gang -old1900 modern era5 -first1950 ~clothed ~ispet ~host ~detective
Marshall / Marshall from Paw Patrol | 3 | s3 man animal dogk legs4 tail white black red stripes hat preschool talking gang -old1900 modern era5 -first1950 ~clothed ~ispet
Skye / Skye from Paw Patrol | 2 | s3 woman animal dogk legs4 tail pink brown ~fly preschool talking gang -old1900 modern era5 -first1950 ~clothed ~ispet
Tommy Pickles | 3 | s2 man child baby human bald blue hero upright -old1900 modern era4 -first1950 clothed s3 ~host ~gang
Angelica Pickles | 1 | s3 woman child human blond purple dress ~villain upright clothed -old1900 modern era4 -first1950 ~hairbow ~gang
Cosmo and Wanda | 2 | s1 fairy duo -one green pink crown fly magic tiny -old1900 modern era5 -first1950 ~upright clothed wings ~host ~sidekick powers fairy duo crown wings magic powers
Jimmy Neutron | 1 | s3 man child human darkhair red scientist clever upright clothed hero film -old1900 modern era5 -first1950 host
Danny Phantom | 1 | s4 man child ~undead white black invisible fly powers secretid hero upright clothed -old1900 modern era5 -first1950 chestlogo ~human ~darkhair ~costume costume host ~super
Aang | 3 | s4 man child human bald blue yellow orange tattoo powers magic ~fly hero asia upright clothed -old1900 modern era5 -first1950 ~explorer ~host ~gang
Zuko | 1 | s4 man human darkhair red ~villain firepower powers royal asia upright clothed -old1900 modern era5 -first1950 ~gang
Dexter | 2 | s3 man child human redhair glasses white scientist clever tiny upright clothed -old1900 modern era4 -first1950 host -tiny
the Powerpuff Girls / Blossom / Bubbles / Buttercup | 3 | s2 woman child group -one super powers fly fast strong pink blue green cute hero gang -old1900 modern ~era5 ~era4 -first1950 upright clothed dress ~hairbow s3 host
Johnny Bravo | 1 | s4 man human blond black glasses strong upright clothed catch -clever -old1900 modern ~era4 -first1950 -blond darkhair host
Finn the Human / Finn | 2 | s3 man child human hat white blue sword hero duo upright clothed -old1900 modern era5 -first1950 ~explorer ~host
Steven Universe | 1 | s3 man child human darkhair pink red powers hero upright clothed -old1900 modern era5 -first1950 host ~super
Ben Tennyson / Ben 10 | 2 | s3 man child human brown green white changes alien powers hero upright clothed -old1900 modern era5 -first1950 darkhair host ~super ~alien
Phineas Flynn / Phineas | 2 | s3 man child human redhair orange white disney duo clever hero upright clothed -old1900 modern era5 -first1950 summer ~sings ~scientist ~host
Perry the Platypus / Agent P | 3 | s2 man animal mammal tail blue green orange spy hat disney ispet nowords ~upright -old1900 modern era5 -first1950 s2-3 ~legs4 ~water ~sidekick ~tiny
Dr. Doofenshmirtz | 2 | s4 man human villain scientist white black darkhair disney de upright clothed funny -old1900 modern era5 -first1950 ~outlaw
Kim Possible | 2 | woman child human s4 redhair black green spy kungfu hero disney catch upright clothed -old1900 modern era5 -first1950 ~sport ~costume host
Miraculous Ladybug / Marinette | 2 | s4 woman child human darkhair red black stripes mask secretid super powers fr hero upright clothed -old1900 modern era5 -first1950 ~changes ~host ~insect
Rick Sanchez / Rick | 3 | s4 man human aged scientist clever blue white duo adultcartoon space -kids upright clothed -old1900 modern era5 -first1950 astronaut ~host ~outlaw
// ===== The Simpsons and cartoons for grown-ups
@ character human drawn comic tv us moves legs upright clothed ?furry funny liked s4
Homer Simpson / Homer | 5 | man simpsons ~adultcartoon yellow white blue bald ~beard lovesfood catch -clever hero gang film -old1900 modern era4 -first1950 ~food ~host
Marge Simpson / Marge | 3 | woman simpsons ~adultcartoon yellow blue green dress gang -old1900 modern era4 -first1950
Bart Simpson / Bart | 5 | man child simpsons ~adultcartoon yellow red blue spikyc ~outlaw catch hero gang s3 -old1900 modern era4 -first1950 ~host
Lisa Simpson / Lisa | 4 | woman child simpsons ~adultcartoon yellow red spikyc dress clever plays music gang s3 -old1900 modern era4 -first1950 ~scientist
Maggie Simpson / Maggie | 3 | woman child baby simpsons ~adultcartoon yellow blue hairbow nowords gang s2 cute -old1900 modern era4 -first1950 s3
Mr. Burns / Montgomery Burns | 3 | man simpsons ~adultcartoon yellow green aged bald villain rich money business catch -liked -old1900 modern era4 -first1950 ~necktie ~outlaw
Ned Flanders | 3 | man simpsons ~adultcartoon yellow green pink darkhair beard glasses catch -old1900 modern era4 -first1950
Krusty the Clown / Krusty | 3 | man simpsons ~adultcartoon yellow white green comedian host costume -old1900 modern era4 -first1950 ~party
Peter Griffin | 3 | man adultcartoon white green glasses -kids catch -clever gang -old1900 modern ~era5 ~era4 -first1950 ~darkhair ~host
Stewie Griffin | 3 | man child baby adultcartoon red yellow overalls clever ~villain ~uk -kids gang s2 -old1900 modern ~era5 ~era4 -first1950 s3
Brian Griffin | 2 | man -human animal dogk legs4 tail white talking ispet clever writer adultcartoon -kids gang -old1900 modern ~era5 ~era4 -first1950 ~legs4 upright ~sidekick
Eric Cartman / Cartman | 3 | man child adultcartoon red blue yellow hat ~villain catch -kids -liked gang s3 -old1900 modern ~era4 -first1950 ~lovesfood ~sings ~outlaw
Kenny McCormick / Kenny | 1 | man child adultcartoon orange hat nowords -kids gang s3 -old1900 modern ~era4 -first1950
Bender | 3 | man -human robot gray metal made adultcartoon ~outlaw catch space -kids -old1900 modern ~era5 ~era4 -first1950 ~shiny ~gold astronaut
Leela / Turanga Leela | 1 | woman adultcartoon oneeye purple space -kids strong -old1900 modern ~era5 ~era4 -first1950 astronaut
// ===== Comic strips
@ character drawn comic printcomic us moves kids liked funny
Garfield | 5 | s3 man animal catk tail orange black stripes lovesfood ispet ~talking catch ~upright film tv -old1900 ~modern era4 -first1950 legs ~legs4 ~food ~host
Odie | 3 | s3 man animal dogk legs4 tail yellow brown nowords ispet sidekick -clever tv -old1900 ~modern era4 -first1950
Snoopy | 5 | s3 man animal dogk legs4 tail white black peanuts ispet nowords ~fly dances ~upright hero ~christmas tv film cute -old1900 -modern era4 ~first1950 ~hat writer ~astronaut ~sidekick ~talking ~gang
Charlie Brown | 4 | s3 man child human peanuts ~bald yellow black ~stripes hero catch sport upright clothed tv film ~christmas -old1900 -modern era4 ~first1950 legs ~halloween sport ~host ~gang
Lucy van Pelt | 3 | s3 woman child human peanuts darkhair blue dress ~villain upright clothed tv -old1900 -modern era4 ~first1950 legs ~gang
Linus van Pelt | 3 | s3 man child human peanuts red blue ~stripes clever upright clothed ~halloween ~christmas tv -old1900 -modern era4 ~first1950 legs halloween ~sidekick ~gang
Woodstock | 2 | s1 man animal bird peanuts yellow tiny fly nowords sidekick tv cute -old1900 -modern era4 -first1950 ~upright legs
Calvin | 3 | s3 man child human blond red black stripes duo hero clever upright clothed -old1900 modern era4 -first1950 ~spikyc legs
Hobbes | 3 | s4 man animal catk tail orange black stripes toyc ~cloth ~soft duo clever ~upright talking -old1900 modern era4 -first1950 legs ~sidekick
// ===== Comics and books from Europe
@ character drawn comic moves kids liked
Tintin | 3 | s4 man human ~child ~blond ~redhair blue brown explorer detective nl printcomic hero book film legs upright clothed clever -old1900 -modern era4 first1950 ~spikyc ~fr astronaut
Snowy | 1 | s2 man animal dogk legs4 tail white ispet sidekick nl printcomic talking -old1900 -modern era4 first1950 s3 ~fr
Captain Haddock | 1 | s4 man human beard darkhair blue sailor hat sea aged nl printcomic catch funny legs upright clothed -old1900 -modern era4 first1950 water ~fr ~explorer ~sidekick
Asterix | 3 | s3 man human tiny blond beard hat ~wings powers strong fr printcomic hero clever funny legs upright clothed film -old1900 -modern era4 -first1950 ~tiny ~gang
Obelix | 3 | s5 man human big1 redhair beard blue white stripes strong fr printcomic sidekick lovesfood funny legs upright clothed film -old1900 -modern era4 -first1950 ~food ~gang
Lucky Luke | 1 | s4 man human cowboy gun fast hat yellow nl printcomic hero legs upright clothed -old1900 -modern era4 first1950 ~fr cowboy gun fast
Miffy | 2 | s1 woman child animal rabbitk white bigears nl book pbook preschool cute legs upright clothed -old1900 -modern era4 -first1950 dress ~host ~talking ~tiny
Babar | 2 | s5 man animal elephantk gray green royal crown fr book pbook legs upright clothed talking -old1900 -modern era4 first1950 bigears ~africa ~host leader ~giant
the Little Prince | 3 | s3 man child human royal blond green yellow space fr book clever legs upright clothed -old1900 -modern era4 first1950 -comic -drawn ~drawn ~explorer astronaut alien
Pippi Longstocking | 3 | s3 woman child human redhair strong ~stripes nordic book funny legs upright clothed -old1900 -modern era4 first1950 -comic -drawn ~drawn ~dress red
Maya the Bee | 1 | s1 woman animal insect yellow black stripes wings fly tiny de book cute legs talking tv -old1900 -modern era4 first1950 host
// ===== Children's books
@ character book moves legs kids liked
Winnie the Pooh / Pooh Bear / Pooh | 5 | s2-3 man animal bearish yellow red pooh toyc ~cloth ~soft lovesfood uk disney drawn comic tv forest cute talking upright clothed -clever hero -old1900 -modern era4 first1950 ~preschool ~food ~us ~host ~gang
Tigger | 4 | s2-3 man animal catk tail orange black stripes pooh toyc ~cloth uk disney drawn comic tv forest talking upright funny catch -old1900 -modern era4 first1950 ~soft ~us ~sidekick ~gang
Piglet | 3 | s1-2 man animal pigk pink pooh toyc ~cloth uk disney drawn comic tv forest talking upright tiny cute -old1900 -modern era4 first1950 ~soft ~us ~sidekick ~gang pink pigk pooh tiny
Eeyore | 3 | s3 man animal horsek legs4 tail gray pooh toyc ~cloth uk disney drawn comic tv forest talking -old1900 -modern era4 first1950 ~bigears ~soft ~us ~sidekick ~gang
Peter Rabbit | 4 | s2 man animal rabbitk brown blue bigears tail ~upright clothed uk pbook garden ~carrot ~lovesfood talking hero cute drawn ~old1900 -modern era4 first1950 s2-3 ~legs4 ~forest ~comic tiny
Paddington Bear / Paddington | 4 | s3 man animal bearish brown blue red hat upright clothed uk ~latin lovesfood talking hero cute film ~drawn -old1900 -modern era4 -first1950 ~tropic ~food ~comic
Curious George | 3 | s2 man animal apek brown -tail nowords pbook preschool ispet ~child funny cute drawn tv us -old1900 -modern era4 first1950 ~upright s3 ~tropic comic ~explorer host
Clifford the Big Red Dog / Clifford | 3 | s7 man animal dogk legs4 tail red giant big2 ispet pbook preschool tv drawn cute ~talking us -old1900 -modern era4 -first1950 ~comic host
Arthur / Arthur Read | 3 | s3 man child animal mammal glasses yellow brown school ~preschool upright clothed talking tv drawn comic hero us -old1900 ~modern era4 -first1950 comic host
Charlotte / Charlotte's Web | 2 | s0-1 woman animal insect gray tiny webs clever farm talking us -old1900 -modern era4 ~first1950 ~film ~drawn
Stuart Little | 2 | s1 man animal mousek white tiny upright clothed talking us film ~drawn -old1900 -modern era4 first1950
Aslan | 3 | s5 man animal catk legs4 tail yellow royal magic clever hero uk film ~drawn talking -old1900 -modern era4 ~first1950 leader powers
the caterpillar from The Very Hungry Caterpillar | 4 | s1 animal insect green red lovesfood changes tiny pbook preschool us cute -old1900 -modern era4 -first1950 -legs legs ~wings ~garden ~food ~comic drawn
Max from Where the Wild Things Are / Max | 3 | s3 man child human white costume crown royal pbook us hero upright clothed -old1900 -modern era4 -first1950 comic drawn
the Gruffalo | 3 | s5 man monster ~scary brown purple furry horns big1 pbook uk forest drawn -old1900 modern ~era5 ~era4 -first1950 upright ~giant
Madeline | 1 | s3 woman child human redhair hat yellow blue pbook fr us upright clothed -old1900 -modern era4 first1950 dress drawn
Frog and Toad | 2 | s2 man animal frogk green brown duo -one pbook us talking upright clothed -old1900 -modern era4 -first1950 ~water ~garden drawn
Where's Waldo / Waldo / Wally | 3 | s4 man human glasses hat red white stripes pbook uk explorer upright clothed -old1900 modern era4 -first1950 drawn
Matilda / Matilda Wormwood | 3 | s3 woman child human darkhair dahl uk powers clever hero film upright clothed -old1900 modern era4 -first1950 ~dress ~drawn
Willy Wonka | 4 | s4 man human hat purple brown dahl uk candy food rich clever film upright clothed ~funny -old1900 -modern era4 -first1950 ~necktie ~scientist
the Oompa-Loompas / an Oompa-Loompa | 3 | s2 man tiny orange green white group -one sings dahl uk candy film upright clothed funny -old1900 -modern era4 -first1950 ~human s2-3 ~sidekick ~gang
the BFG / the Big Friendly Giant | 2 | s6 man giant big2 bigears dahl uk film ~drawn aged upright clothed -old1900 modern era4 -first1950 ~human
Fantastic Mr. Fox / Mr. Fox | 1 | s3 man animal dogk tail orange dahl uk clever ~outlaw film drawn upright clothed talking -old1900 -modern era4 -first1950 ~forest
the Grinch | 5 | s4 man monster ~scary green furry villain ~hero christmas winter seuss pbook hat red film tv drawn catch upright -liked ~liked mountain -old1900 -modern era4 -first1950 ~clothed ~snow comic ~host
the Cat in the Hat himself | 4 | s4 man animal catk black white red hat stripes necktie seuss pbook funny upright clothed drawn talking -old1900 -modern era4 -first1950 tail
Horton the Elephant / Horton | 2 | s6 man animal elephantk gray seuss pbook ~egg drawn talking legs4 -old1900 -modern era4 first1950 bigears ~tail ~giant
the Lorax | 3 | s2 man orange yellow beard tiny nature forest seuss pbook drawn film upright -old1900 -modern era4 -first1950
Sam-I-Am / Green Eggs and Ham | 2 | s2 man seuss pbook egg hat red drawn upright clothed catch -old1900 -modern era4 -first1950 ~human s3
Thing One and Thing Two | 2 | s3 man seuss pbook blue red duo group -one drawn upright clothed funny -old1900 -modern era4 -first1950 ~sidekick ~gang
// ===== Fairy tales, fables and nursery rhymes
@ character tale book moves legs kids europe
Little Red Riding Hood | 4 | s3 woman child human red hat forest de fr hero upright clothed cute old1900 -modern era4 first1950 dress cape liked ~drawn
the Big Bad Wolf | 4 | s4 man animal dogk tail gray brown villain scary danger forest ~upright talking catch ~disney -liked old1900 -modern era4 first1950 ~chaser ~legs4 ~us ~outlaw ~drawn
Goldilocks | 3 | s3 woman child human blond forest uk ~outlaw upright clothed hero food old1900 -modern era4 first1950 dress liked ~drawn
the Three Little Pigs | 4 | s3 man animal pigk pink group -one uk ~disney talking upright clothed clever old1900 -modern era4 first1950 ~farm liked ~us ~drawn gang
Hansel and Gretel | 3 | s3 child human duo -one forest de candy ~stepfamily hero clever upright clothed old1900 -modern era4 first1950 liked ~man ~woman ~drawn
Rumpelstiltskin | 3 | s2 man tiny aged beard ~villain magic gold de clever upright clothed old1900 -modern era4 first1950 ~human s3 ~liked ~drawn
Jack and the Beanstalk / Jack | 3 | s3 man child human uk hero ~outlaw ~sky upright clothed old1900 -modern era4 first1950 liked ~drawn
the Giant from Jack and the Beanstalk | 2 | s7 man giant big2 villain uk catch sky scary upright clothed -liked old1900 -modern era4 first1950 ~human ~danger ~drawn
the Gingerbread Man | 4 | s1-2 man madeoffood candy brown tiny fast chased catch us ~christmas upright -europe cute old1900 -modern era4 first1950 made ~eat ~kitchen ~shop liked food ~sings ~drawn
the Frog Prince | 3 | s1 man animal frogk green royal crown changes love de talking old1900 -modern era4 first1950 ~upright ~water ~liked ~drawn ~talking
the Ugly Duckling | 3 | s2 man animal bird ~duckk gray white changes nordic ~disney old1900 -modern era4 first1950 s2-3 ~fly ~water liked ~drawn ~talking
Thumbelina | 1 | s0-1 woman human tiny ~fly nordic ~nature love old1900 -modern era4 first1950 upright clothed ~dress ~garden liked ~drawn tiny fairy
the Snow Queen | 2 | s4 woman royal villain icepower magic snow winter cold white crown nordic old1900 -modern era4 first1950 upright clothed dress ~human ~tale ~leader powers ~drawn icepower crown cold
the Emperor's New Clothes / the naked emperor | 2 | s4 man human royal crown ~clothed nordic funny -clever old1900 -modern era4 first1950 upright ~liked leader ~drawn
the Pied Piper of Hamelin / the Pied Piper | 2 | s4 man human plays music colorful red yellow hat de magic upright clothed old1900 -modern era4 first1950 ~liked ~powers ~drawn plays music
Ali Baba | 1 | s4 man human mideast -europe catch money upright clothed hero old1900 -modern era4 first1950 ~old1000 liked ~drawn
Humpty Dumpty | 3 | s2 man egg round white ~legs ~madeoffood uk -tale ~tale ~upright old1900 -modern era4 first1950 s2-3 liked ~drawn
the Little Red Hen | 1 | s2 woman animal bird red farm food talking old1900 -modern era4 first1950 -europe ~upright s3 liked ~drawn
Chicken Little | 2 | s1 man child animal bird sky catch ~disney talking -europe old1900 -modern era4 first1950 cute upright s2 ~farm liked ~us ~drawn
the Nutcracker | 3 | s2 man toyc soldier wood royal hat red christmas winter de russia music dances made upright old1900 -modern era4 first1950 liked
the Sugar Plum Fairy | 1 | s2 woman fairy dances music christmas russia pink ~candy old1900 -modern era4 first1950 upright clothed ~dress ~crown s4 liked
the Seven Dwarfs / Dopey / Grumpy | 4 | s2 man tiny beard aged hat group -one gang sings de disney drawn forest funny old1900 -modern era4 first1950 upright clothed ~human s3 ~mountain liked ~tiny
// ===== The Wizard of Oz
@ character oz book film us moves legs upright kids liked
Dorothy Gale / Dorothy | 4 | s3 woman child human darkhair blue white red dress hairbow hero farm clothed ~old1900 -modern era4 first1950 ~explorer ~gang
the Scarecrow | 3 | s4 man ~human cloth soft yellow brown hat farm sidekick -clever clothed funny ~old1900 -modern era4 first1950 made ~gang hat
the Tin Man / the Tin Woodman | 3 | s4 man ~robot metal gray shiny hat sidekick love ~old1900 -modern era4 first1950 ~human gold ~gang
the Cowardly Lion | 3 | s5 man animal catk tail yellow brown talking sidekick funny ~old1900 -modern era4 first1950 ~legs4 ~gang
the Wicked Witch of the West | 4 | s4 woman witch villain green black hat fly magic scary halloween clothed -liked ~old1900 -modern era4 first1950 dress human ~danger ~sky powers
Glinda the Good Witch / Glinda | 2 | s4 woman witch ~fairy blond pink white crown magic ~fly dress clothed ~old1900 -modern era4 first1950 human powers
Toto | 2 | s2 man animal dogk legs4 tail -upright black ispet tiny cute ~old1900 -modern era4 first1950 s2-3 ~farm sidekick
// ===== Holidays
@ character moves legs kids liked
Santa Claus / Father Christmas / Saint Nick / Santa | 5 | s4 man human aged beard white red hat christmas winter snow nightvisit fly magic catch us europe ~nordic ~old1000 ~glasses upright clothed film tv book old1900 -modern era4 first1950 -modern ~cold ~sky ~night ~comic us ~powers ~drawn
Mrs. Claus | 2 | s4 woman human aged white red christmas winter snow ~glasses ~food upright clothed dress old1900 -modern era4 first1950 ~us food ~hat
Rudolph the Red-Nosed Reindeer / Rudolph | 5 | s4 man animal mammal furry legs4 tail brown red horns light fly christmas winter snow hero ~talking cute tv ~drawn music us -old1900 -modern era4 first1950 ~cold ~sky ~comic ~host ~powers
Frosty the Snowman / Frosty | 4 | s4 man snowman white black hat christmas ~carrot magic music tv drawn upright cute us -old1900 -modern era4 ~first1950 ~made ~round ~comic ~us ~powers
the Easter Bunny | 5 | s3 man ~animal rabbitk white pink colorful bigears egg candy nightvisit ~magic us de old1900 -modern era4 first1950 -modern ~upright ~carrot animal ~legs4 ~garden ~shop us ~powers ~drawn ~talking
the Tooth Fairy | 5 | woman ~human fairy tiny wings fly magic white pink nightvisit money ~health us -old1900 -modern era4 first1950 -modern ~upright clothed ~dress powers ~drawn
Jack Frost | 2 | s4 man icepower snow winter cold white blue magic ~myth ~fly upright old1900 -modern era4 first1950 ~nightvisit ~human ~us powers ~drawn
the Sandman | 1 | s4 man aged night magic nightvisit de nordic upright old1900 -modern era4 first1950 ~human ~us ~beard powers ~drawn
Father Time | 1 | s4 man human aged beard white measure ~myth upright old1900 -modern era4 first1950 ~us ~powers ~drawn
Jack Skellington | 3 | s5 man undead ~scary white black long royal halloween christmas sings hero disney drawn comic film upright clothed necktie us -old1900 modern era4 -first1950 ~night ~halloween leader
Oogie Boogie | 1 | s5 man monster villain green halloween disney drawn film scary -liked us -old1900 modern era4 -first1950 upright ~giant
the Elf on the Shelf | 3 | s2 man toyc tiny red white hat christmas winter nightvisit touch made ~home us -old1900 modern era5 -first1950 ~upright clothed nowords ~soft ~plastic ~cloth toy ~powers
// ===== Nintendo and other video games
@ character game drawn moves legs kids liked
Mario / Super Mario | 5 | s4 man human nintendo mariow anime japan ~it ~us beard darkhair red blue hat overalls gloves hero catch upright clothed film tv -old1900 modern era4 -first1950 ~arcade ~duo ~mascot ~comic ~us ~sport ~powers ~gang
Luigi | 4 | s4 man human nintendo mariow anime japan ~it beard darkhair green blue hat overalls gloves sidekick duo upright clothed film -old1900 modern era4 -first1950 ~comic ~gang
Princess Peach / Peach | 4 | s4 woman human royal nintendo mariow anime japan blond pink dress crown upright clothed film -old1900 modern era4 -first1950 ~comic leader
Bowser / King Koopa | 4 | s6 man reptile ~dinok ~monster nintendo mariow anime japan villain royal green yellow orange redhair horns tail firepower giant big1 strong ~sings upright scary -liked film -old1900 modern era4 -first1950 ~spikyc ~chaser ~point ~hot ~danger ~comic leader ~outlaw ~powers
Yoshi | 4 | s4 man animal dinok nintendo mariow anime japan green white tail egg sidekick lovesfood upright cute -old1900 modern era4 -first1950 ~clothed ~nowords ~tropic ~food ~comic ~talking
Toad from Mario / Mario's Toad | 3 | s2 man nintendo mariow anime japan white red blue stripes tiny sidekick upright clothed cute -old1900 modern era4 -first1950 s3 ~hat
Donkey Kong / DK | 4 | s5 man animal apek nintendo ~mariow anime japan brown red necktie strong ~giant ~villain lovesfood arcade -old1900 modern era4 -first1950 film ~upright ~clothed ~nowords tropic ~food ~comic
Wario | 3 | s4 man human nintendo mariow anime japan villain yellow purple beard hat overalls gloves money ~smell lovesfood upright clothed funny -old1900 modern era4 -first1950 ~food ~outlaw
Waluigi | 2 | s5 man human nintendo mariow anime japan villain purple black beard hat overalls gloves long upright clothed catch funny -old1900 modern ~era5 ~era4 -first1950 s4-5 ~sidekick
Princess Daisy / Daisy from Mario | 1 | s4 woman human royal nintendo mariow anime japan redhair orange yellow dress crown upright clothed -old1900 modern era4 -first1950
Link | 4 | s4 man human nintendo anime japan blond green brown hat sword archer ~bigears nowords hero magic upright clothed -old1900 modern era4 -first1950 ~forest ~comic ~explorer ~powers
Princess Zelda / Zelda | 4 | s4 woman human royal nintendo anime japan blond pink white dress crown magic clever upright clothed -old1900 modern era4 -first1950 ~leader ~powers
Ganon / Ganondorf | 2 | s5 man nintendo anime japan villain redhair beard black magic witch ~monster changes giant big1 scary -liked upright clothed -old1900 modern era4 -first1950 ~danger powers
Samus Aran | 3 | s4 woman human nintendo anime japan armor orange red gun space alien ~blond hero upright clothed strong -old1900 modern era4 -first1950 ~mask astronaut -alien
Kirby | 3 | s1-2 man nintendo anime japan pink red round tiny lovesfood ~fly changes cute hero ~legs -old1900 modern era4 -first1950 upright ~nowords ~soft ~space ~food ~comic ~astronaut powers ~alien
Isabelle | 2 | s3 woman animal dogk tail nintendo anime japan yellow upright clothed cute talking -old1900 modern era5 -first1950 ~dress
Pikachu | 5 | s1-2 pokecreature mousek tail anime japan yellow red black ~man tiny ~ispet sidekick cute nowords tv film -old1900 modern era4 -first1950 ~upright ~bigears ~lovesfood animal ~soft ~legs4 comic ~us ~detective powers ~talking
Charizard | 3 | s5 pokecreature dinok anime japan orange wings fly firepower tail strong upright tv -old1900 modern era4 -first1950 ~nowords animal ~hot comic powers ~giant
Charmander | 3 | s2 pokecreature reptile anime japan orange tail firepower changes cute upright tv -old1900 modern era4 -first1950 ~nowords animal s2-3 ~hot comic ~powers ~tiny
Bulbasaur | 3 | s2 pokecreature animal ~plant anime japan green legs4 cute tv -old1900 modern era4 -first1950 ~nowords animal s2-3 comic ~powers ~tiny
Squirtle | 3 | s2 pokecreature reptile anime japan blue tail water cute upright tv -old1900 modern era4 -first1950 ~nowords animal s2-3 comic ~powers ~tiny
Jigglypuff | 3 | s1 pokecreature anime japan pink round sings cute tiny tv -old1900 modern era4 -first1950 upright ~nowords ~animal ~soft comic powers
Eevee | 2 | s1-2 pokecreature mammal furry anime japan brown legs4 tail changes cute tiny tv -old1900 modern era4 -first1950 ~nowords animal comic ~powers
Mewtwo | 2 | s4 pokecreature anime japan purple gray tail mindread powers ~villain strong clever upright film -old1900 modern era4 -first1950 ~animal ~fly comic ~powers
Meowth | 2 | s2 pokecreature catk tail anime japan white yellow talking villain outlaw upright tv -old1900 modern era4 -first1950 animal s3 comic ~powers ~tiny gang
Snorlax | 2 | s6 pokecreature anime japan blue white giant big1 lovesfood upright tv -old1900 modern era4 -first1950 ~nowords ~animal ~round ~food comic ~powers ~mammal
Gengar | 1 | s3 pokecreature ~undead anime japan purple ~scary upright tv -old1900 modern era4 -first1950 ~nowords ~animal comic ~halloween powers
Ash Ketchum / Ash | 3 | s3 man child human pokemon nintendo anime japan darkhair red white blue hat hero catch upright clothed tv film -old1900 modern ~era4 -first1950 comic ~explorer
Sonic the Hedgehog / Sonic | 5 | s3 man animal mammal sonicw ~anime ~japan blue red white fast spikyc gloves upright hero catch talking film tv -old1900 modern era4 -first1950 ~clothed ~mascot ~point ~comic ~us ~sport ~host powers anime
Tails / Miles Prower | 3 | s2 man animal dogk sonicw ~anime ~japan orange yellow white tail fly gloves upright clever sidekick child talking film -old1900 modern era4 -first1950 ~clothed s3 ~comic ~scientist anime
Knuckles | 1 | s3 man animal mammal sonicw ~anime ~japan red gloves strong upright talking film -old1900 modern era4 -first1950 ~clothed ~comic ~sidekick anime
Dr. Eggman / Dr. Robotnik | 3 | s4 man human sonicw ~anime ~japan villain scientist clever beard bald glasses red black ~egg upright clothed -liked film -old1900 modern era4 -first1950 ~gloves ~chaser ~comic anime
Pac-Man | 5 | s1-2 man arcade anime japan yellow round lovesfood chased ~face -legs nowords hero -old1900 modern era4 -first1950 ~food ~comic ~us ~powers
Ms. Pac-Man | 2 | s1-2 woman arcade yellow red round hairbow chased ~face -legs nowords -old1900 modern era4 -first1950 ~food
the Pac-Man ghosts / Blinky / Pinky / Inky / Clyde | 2 | s1-2 undead -scary arcade anime japan red pink orange blue colorful group -one villain chaser -legs nowords -old1900 modern era4 -first1950 ~halloween ~monster gang
Steve from Minecraft / Steve | 4 | s4 man human blocky blue purple brown darkhair nowords ~nordic hero ~film upright clothed -old1900 modern era5 -first1950
a Creeper | 4 | s4 monster green blocky legs4 villain scary danger nowords group -one -old1900 modern era5 -first1950 ~night
Lara Croft | 3 | s4 woman human darkhair green brown explorer gun hero strong uk -kids ~film upright clothed -old1900 modern era4 -first1950 ~us
Master Chief | 3 | s4 man human armor green metal hat gun soldier war space hero -kids upright clothed us -old1900 modern era5 -first1950 ~mask ~danger -metal astronaut
Kratos | 2 | s5 man human bald beard white red tattoo greece ~myth war strong -kids ~villain upright clothed -old1900 modern era5 -first1950 ~sword s4-5 ~danger us ~powers
Crash Bandicoot | 3 | s3 man animal mammal furry orange blue aus hero funny upright clothed lovesfood -old1900 modern era4 -first1950 ~tropic ~comic us
Spyro the Dragon / Spyro | 2 | s3 man animal dinok purple wings fly horns tail firepower hero tiny legs4 -old1900 modern ~era5 ~era4 -first1950 us powers talking ~tiny
Red from Angry Birds / the Angry Birds | 3 | s1 bird red ~fly egg nordic -legs film -old1900 modern era5 -first1950 ~talking
Cloud Strife | 1 | s4 man human blond spikyc sword anime japan hero -kids upright clothed -old1900 modern ~era4 -first1950
Ryu from Street Fighter / Ryu | 2 | s4 man human darkhair white red kungfu anime japan hero catch upright clothed -old1900 modern era4 -first1950 -kids ~sport ~powers
Chun-Li | 2 | s4 woman human darkhair blue kungfu china anime japan strong upright clothed -old1900 modern era4 -first1950 -kids dress ~sport ~powers kungfu blue
Scorpion from Mortal Kombat / Scorpion | 2 | s4 man ~undead ninja yellow black mask catch firepower -kids scary upright clothed us -old1900 modern era4 -first1950 ~danger us ~powers
Freddy Fazbear | 2 | s5 man robot bearish brown hat necktie scary danger villain night -kids upright made us -old1900 modern era5 -first1950 ~clothed ~animal ~metal electric ~monster ~talking
// ===== Anime and manga
@ character anime japan drawn comic tv moves legs upright kids liked
Goku / Son Goku | 4 | s4 man ~human ~alien darkhair ~blond spikyc orange blue kungfu strong powers fly lovesfood changes hero catch clothed -old1900 modern era4 -first1950 ~space ~food astronaut ~host alien
Vegeta | 3 | s4 man ~human ~alien royal darkhair spikyc blue white strong powers fly ~villain changes clothed -old1900 modern era4 -first1950 ~space astronaut ~leader alien spikyc
Naruto Uzumaki / Naruto | 4 | s4 man child human blond spikyc orange black ninja powers hero catch lovesfood clothed -old1900 modern ~era5 ~era4 -first1950 ~food host
Sasuke Uchiha / Sasuke | 3 | s4 man child human darkhair blue ninja sword powers ~villain clothed -old1900 modern ~era5 ~era4 -first1950 ~spikyc
Monkey D. Luffy / Luffy | 3 | s4 man human darkhair hat red blue pirate stretchy powers lovesfood hero sea water catch clothed -old1900 modern ~era4 -first1950 ~food ~explorer ~outlaw gang
Sailor Moon / Usagi Tsukino | 3 | s4 woman child human blond sailor blue red white powers magic secretid hero love clothed dress -old1900 modern era4 -first1950 crown ~changes ~night ~costume ~astronaut host ~super gang
Doraemon | 3 | s3 man robot catk blue white red round magic clever cute made -old1900 -modern era4 -first1950 ~animal ~fly ~metal host ~powers ~talking blue
Totoro / My Neighbor Totoro | 4 | s6 ghibli film -tv gray white furry giant big1 bigears nowords forest nature magic cute ~animal -old1900 modern era4 -first1950 ~round ~soft ~fly ~powers ~mammal ~catk
Chihiro | 2 | s3 woman child human darkhair pink ghibli film -tv magic hero clothed -old1900 modern era5 -first1950
Kiki | 2 | s4 woman child human witch fly black red darkhair hairbow ghibli film -tv dress clothed hero -old1900 modern era4 -first1950 ~sky powers
No-Face | 1 | s5 ghibli film -tv ~undead black white mask nowords ~scary magic -old1900 modern era5 -first1950 ~powers
Ponyo | 2 | s1-2 woman child ~fish mermaid red changes ghibli film -tv sea water cute magic -old1900 modern era5 -first1950 ~dress ~undersea food powers
Hello Kitty | 5 | s2 woman animal catk white red pink hairbow nowords ~mascot toyc touch cute -comic ~comic -old1900 ~modern era4 -first1950 clothed ~dress ~overalls ~soft ~shop ~comic ~host ~toyc -talking
Anpanman | 1 | s3 man madeoffood super powers fly red brown preschool hero -old1900 ~modern era4 -first1950 ~eat host
Tanjiro Kamado / Tanjiro | 3 | s4 man child human darkhair redhair green black ~stripes sword ~powers hero -kids clothed -old1900 modern era5 -first1950
Nezuko Kamado / Nezuko | 2 | s4 woman child ~undead ~monster darkhair pink nowords powers -kids clothed -old1900 modern era5 -first1950
Saitama / One-Punch Man | 2 | s4 man human bald yellow red white cape super powers strong funny hero clothed -old1900 modern era5 -first1950 cape bald yellow
Izuku Midoriya / Deku | 2 | s4 man child human green super powers strong hero school clothed -old1900 modern era5 -first1950 ~spikyc
// ===== Superheroes and their foes
@ character super printcomic film tv ~drawn moves legs upright clothed strong ?furry ~kids us
Superman / Clark Kent | 5 | s4 man human ~alien dccomics powers fly fast blue red yellow cape chestlogo darkhair secretid ~glasses hero space liked gang catch -old1900 -modern era4 first1950 ~human ~sky astronaut alien
Batman / Bruce Wayne | 5 | s4 man human gotham black gray ~yellow cape mask chestlogo secretid rich -powers detective night clever darkhair hero gang scary ~scary liked catch -old1900 -modern era4 first1950 ~kungfu ~duo ~host
Wonder Woman / Diana Prince | 4 | woman human dccomics red blue gold crown darkhair royal ~greece ~myth powers ~fly ~sword hero gang liked secretid ~secretid -old1900 -modern era4 first1950 ~armor chestlogo ~war
the Flash | 4 | s4 man human dccomics red yellow fast powers mask chestlogo secretid hero gang liked -old1900 -modern era4 first1950
Aquaman | 3 | s4 man human dccomics sea water undersea blond beard orange green royal powers hero gang -old1900 -modern era4 first1950 liked leader
Green Lantern | 3 | s4 man human dccomics green black mask fly powers chestlogo space hero gang -old1900 -modern era4 first1950 ~secretid ~light liked darkhair astronaut
Robin the Boy Wonder | 3 | s3 man child human gotham red green yellow mask cape sidekick -powers duo hero -old1900 -modern era4 first1950 darkhair liked chestlogo secretid
Supergirl | 2 | s4 woman human ~alien dccomics blond blue red cape chestlogo fly powers hero -old1900 -modern era4 -first1950 liked secretid ~human ~sky ~space astronaut alien
Shazam / Captain Marvel of DC | 2 | s4 man ~child human dccomics red yellow cape chestlogo changes powers fly hero -old1900 -modern era4 first1950 secretid liked darkhair
Catwoman | 3 | s4 woman human gotham ~villain outlaw ~catk black mask -powers darkhair crime -old1900 -modern era4 first1950 ~secretid ~liked
the Joker | 4 | s4 man human gotham villain green purple white catch scary danger crime -powers clever -strong -liked ~costume -costume -old1900 -modern era4 first1950 ~necktie ~costume outlaw
Harley Quinn | 4 | s4 woman human gotham villain blond red blue black -powers crime funny ~costume -old1900 modern era4 -first1950 ~liked outlaw sidekick
Lex Luthor | 3 | s4 man human dccomics villain bald rich business clever scientist -powers -costume crime -liked -old1900 -modern era4 first1950 ~necktie ~danger outlaw
the Penguin from Batman / Oswald Cobblepot | 3 | s3 man human gotham villain black white hat tiny ~glasses -powers crime rich -strong -costume -liked -old1900 -modern era4 first1950 ~necktie outlaw -tiny
the Riddler | 3 | s4 man human gotham villain green hat clever -powers crime -strong catch -liked -old1900 -modern era4 ~first1950 outlaw
Poison Ivy | 2 | woman human gotham villain redhair green powers nature crime -strong -costume -old1900 -modern era4 -first1950 ~red ~garden ~costume outlaw
Bane | 2 | s5 man human gotham villain mask strong giant big1 scary -liked -old1900 modern era4 -first1950 ~danger outlaw ~powers ~giant
Mr. Freeze | 2 | s4 man human gotham villain icepower armor bald blue white cold crime -liked -old1900 -modern era4 -first1950 ~danger snow ~winter scientist outlaw ~powers icepower armor cold
Spider-Man / Peter Parker | 5 | s4 man ~child human spidey red blue mask webs secretid ~insect chestlogo powers hero catch liked darkhair -old1900 -modern era4 -first1950 ~street ~scientist ~host ~detective ~gang
Miles Morales | 3 | s4 man child human spidey black red mask webs secretid invisible powers hero darkhair liked ~printcomic -old1900 modern era5 -first1950 chestlogo spidey webs mask black red
Iron Man / Tony Stark | 4 | s4 man human avengers armor metal red gold fly rich scientist clever business beard darkhair -powers ~powers ~robot hero ~light gang liked -old1900 -modern era4 -first1950 ~mask ~chestlogo ~shiny ~metal ~electric ~sky ~hat ~astronaut
Captain America / Steve Rogers | 4 | s4 man human avengers blue red white chestlogo soldier war blond powers ~mask ~hat hero leader gang liked -old1900 -modern era4 first1950 -rule ~rule ~leader
the Hulk / Bruce Banner | 4 | s6 man human avengers green purple giant big1 changes scientist -costume ~monster ~scary catch powers gang -old1900 -modern era4 -first1950 ~human ~danger liked ~sport darkhair powers
Black Widow the Avenger / Natasha Romanoff | 4 | s4 woman human avengers redhair black spy -powers ~gun kungfu russia hero gang -old1900 -modern era4 -first1950 ~red ~danger liked ~war
Hawkeye | 3 | s4 man human avengers archer purple -powers blond hero gang -old1900 -modern era4 -first1950 liked ~war
Black Panther the superhero / T'Challa | 3 | s4 man human avengers black ~catk mask royal leader africa fast powers hero gang liked -old1900 -modern era4 -first1950 ~kungfu ~rich
Doctor Strange | 3 | s4 man human ~avengers witch magic powers red blue cape beard darkhair hero -old1900 -modern era4 -first1950 ~fly liked
Captain Marvel / Carol Danvers | 3 | woman human avengers blond fly powers red blue gold chestlogo space hero gang -old1900 -modern era4 -first1950 ~light ~sky liked astronaut ~alien
Ant-Man | 3 | s4 man human avengers tiny ~insect red black mask powers hero funny gang -old1900 -modern era4 -first1950 liked ~scientist ~giant
Thanos | 4 | s6 man marvel villain giant big1 purple gold alien space armor -human ~bald -costume scary danger -liked -old1900 ~modern era4 -first1950 ~clothed ~war astronaut ~leader powers
Groot | 3 | s5 man marvel plant wood brown big1 alien space -human -costume catch cute liked sidekick gang -old1900 -modern era4 -first1950 -clothed ~nowords liked astronaut powers ~giant
Rocket Raccoon / Rocket | 3 | s2 man marvel animal mammal tail brown gray gun talking alien space -human -costume funny tiny gang -old1900 ~modern era4 -first1950 s3 liked astronaut ~sidekick alien gun
Star-Lord / Peter Quill | 3 | s4 man human marvel space mask gun music red hero funny gang -old1900 ~modern era4 -first1950 ~fly liked ~darkhair astronaut ~alien
Venom | 3 | s5 man spidey villain alien black white monster scary webs big1 -human ~human ~hero -old1900 modern era4 -first1950 -clothed chestlogo ~danger ~space ~astronaut ~outlaw powers
the Green Goblin | 3 | s4 man human spidey villain green purple mask fly scary -liked -old1900 -modern era4 -first1950 ~danger ~scientist outlaw ~powers
Doctor Octopus / Doc Ock | 3 | s4 man human spidey villain metal glasses scientist clever -costume -liked -old1900 -modern era4 -first1950 ~danger ~metal outlaw ~powers
Wolverine of the X-Men / Logan | 4 | s4 man human xmen yellow blue darkhair beard ~mask canada powers hero catch liked -old1900 ~modern era4 -first1950 point ~danger gang
Deadpool | 4 | s4 man human marvel red black mask funny catch sword gun -kids powers ~hero ~villain -old1900 modern era4 -first1950 ~danger liked ~outlaw
Storm | 3 | s4 woman human xmen white black fly powers ~cape africa hero -old1900 ~modern era4 -first1950 ~sky liked gang
Professor X / Charles Xavier | 3 | s4 man human xmen bald mindread aged clever leader -costume -strong powers school hero -old1900 -modern era4 -first1950 liked -rule ~leader gang
Magneto | 3 | s4 man human xmen villain hat red purple cape metal aged powers -liked -old1900 -modern era4 -first1950 ~fly ~danger -metal ~leader powers gang
the Thing | 3 | s5 man marvel orange stone strong big1 blue catch -costume gang hero -old1900 -modern era4 -first1950 ~chestlogo ~human liked astronaut powers ~giant
the Human Torch | 2 | s4 man human marvel firepower fly hot blond catch powers gang hero -old1900 -modern era4 -first1950 chestlogo light liked astronaut
Mr. Fantastic | 2 | s4 man human marvel stretchy scientist clever blue darkhair leader powers gang hero -old1900 -modern era4 -first1950 chestlogo liked -rule astronaut -leader -rule
the Invisible Woman | 1 | s4 woman human marvel invisible blond blue powers gang hero -old1900 -modern era4 -first1950 chestlogo liked astronaut
Daredevil | 2 | s4 man human marvel red mask horns night ~powers secretid hero -old1900 -modern era4 -first1950 ~chestlogo liked ~redhair ~detective
the Silver Surfer | 1 | s4 man marvel gold shiny space fly alien bald -costume powers -old1900 -modern era4 -first1950 -clothed liked astronaut
Ghost Rider | 2 | s4 man marvel undead firepower scary black powers ~villain ~hero -old1900 ~modern era4 -first1950 ~human ~light hot ~liked
Nick Fury | 2 | s4 man human avengers spy bald black -powers -costume leader gang -old1900 -modern era4 -first1950 liked -rule ~beard ~leader
the Scarlet Witch / Wanda Maximoff | 3 | woman human avengers witch magic red powers ~crown gang ~villain -old1900 -modern era4 -first1950 ~fly liked ~redhair
Vision | 1 | s4 man avengers robot red green yellow fly cape powers made gang -old1900 -modern era4 -first1950 ~made liked
Doctor Doom | 1 | s4 man human marvel villain armor metal mask green magic royal leader scary -liked -old1900 -modern era4 -first1950 ~cape ~danger ~metal ~scientist
// ===== Toys and dolls
@ character toyc made touch us legs kids
Barbie | 5 | s2 woman human plastic blond pink fashion dress ~home film ~drawn upright clothed liked -old1900 -modern era4 -first1950 ~duo ~human ~shop toy tiny
Ken | 3 | s2 man human plastic blond duo love film ~drawn upright clothed -old1900 -modern era4 -first1950 ~human toy ~liked tiny
G.I. Joe | 2 | s2 man human plastic soldier war green hat upright clothed tv ~drawn -old1900 -modern era4 -first1950 ~gun ~human toy ~liked ~darkhair tiny
Raggedy Ann | 2 | s2 woman cloth soft redhair blue white dress book cute upright clothed -old1900 -modern era4 first1950 ~human toy ~liked ~drawn ~tiny
Labubu | 3 | s1-2 monster ~scary ~cute furry soft point china colorful brown pink fashion -old1900 modern era5 -first1950 upright nowords ~plastic ~cloth toy ~liked tiny
Emmet / Emmet from The Lego Movie | 2 | s1 man plastic blocky orange hat film drawn ~nordic catch sings hero upright clothed -old1900 modern era5 -first1950 ~human toy liked tiny
// ===== Mascots
@ character mascot us moves legs
Ronald McDonald | 4 | s4 man human fastfoodm redhair red yellow white costume comedian food ~scary tv upright clothed -old1900 -modern era4 -first1950 ~street ~liked ~kids ~party
the Burger King mascot | 2 | s4 man human royal crown fastfoodm mask food ~scary beard tv upright clothed -old1900 -modern era4 -first1950 ~liked ~leader
Grimace | 2 | s4 fastfoodm purple monster -scary round furry food cute ~drawn upright -old1900 -modern era4 -first1950 ~soft liked ~kids ~giant
Chuck E. Cheese | 2 | s4 man animal mousek fastfoodm party kids costume hat upright clothed -old1900 ~modern era4 -first1950 ~lovesfood ~liked kids ~drawn talking
Tony the Tiger | 4 | s5 man animal catk tail orange black white blue red stripes cereal catch food strong sport drawn tv upright talking -old1900 -modern era4 ~first1950 ~clothed s4-5 liked ~kids ~comic
the Trix Rabbit | 2 | s3 man animal rabbitk white bigears cereal catch chaser food drawn tv upright talking -old1900 -modern era4 -first1950 ~liked ~kids ~comic
Toucan Sam | 2 | s2 man animal bird blue colorful cereal catch food tropic drawn tv talking fly -old1900 -modern era4 -first1950 ~upright ~liked ~kids ~comic
Cap'n Crunch | 2 | s4 man human sailor hat blue white cereal food aged ~beard sea drawn tv upright clothed -old1900 -modern era4 -first1950 ~water ~liked ~kids ~comic beard
Lucky the Leprechaun | 2 | s2 man tiny green hat cereal ie magic catch food drawn tv upright clothed -old1900 -modern era4 -first1950 ~liked ~kids ~comic ~redhair
Count Chocula | 1 | s3 man undead -scary cereal halloween brown food drawn upright clothed -old1900 -modern era4 -first1950 ~cape candy ~night ~liked ~kids ~comic ~costume
the Pillsbury Doughboy | 3 | s2 man madeoffood white blue hat food soft cute tv catch upright -old1900 -modern era4 -first1950 ~clothed ~made ~eat ~round ~kitchen ~shop liked ~kids ~comic ~drawn tiny
the Michelin Man / Bibendum | 3 | s5 man white round soft fr wheels ~drawn ~old1900 -modern era4 first1950 upright -wheels ~wheels ~liked ~giant
Mr. Peanut | 2 | s3 man madeoffood brown yellow black hat ~glasses necktie food upright clothed drawn -old1900 -modern era4 first1950 gloves ~eat ~shop ~liked
the Kool-Aid Man | 2 | s5 man madeoffood ~drink red round glass ~wet catch funny tv upright -old1900 ~modern era4 -first1950 ~objectlife ~made ~kitchen ~shop ~liked ~kids ~drawn ~giant
the M&M's / Red and Yellow | 3 | s1-2 man madeoffood candy colorful red yellow round group -one food funny tv upright cute -old1900 modern era4 -first1950 ~clothed gloves ~made ~eat shop liked ~kids ~comic ~man ~woman drawn ~tiny
the Energizer Bunny | 3 | s2 man animal rabbitk pink toyc plays music electric glasses tv upright -old1900 modern era4 -first1950 ~clothed bigears ~animal ~liked ~drawn
Chester Cheetah | 1 | s4 man animal catk orange glasses food drawn tv upright -old1900 modern era4 -first1950 ~liked ~comic talking
the Geico Gecko | 3 | s1 man animal reptile green tiny money ~uk talking tv ~drawn upright -old1900 modern ~era5 ~era4 -first1950 ~liked
Mr. Clean | 1 | s4 man human bald white strong clean drawn tv -old1900 -modern era4 -first1950 upright clothed ~shop ~liked
the Jolly Green Giant | 2 | s7 man giant big2 green food plant catch drawn tv -old1900 -modern era4 first1950 upright ~clothed ~human ~plant ~shop ~liked
Mr. Monopoly / Rich Uncle Pennybags | 3 | s4 man human aged rich money beard hat black white necktie game drawn upright clothed -old1900 -modern era4 first1950 ~liked
Smokey Bear | 3 | s5 man animal bearish brown blue hat forest nature hot ~hero catch drawn upright clothed talking -old1900 -modern era4 first1950 -hot liked ~comic
McGruff the Crime Dog | 1 | s4 man animal dogk tail gray crime detective drawn tv upright clothed talking -old1900 modern era4 -first1950 ~liked ~hat
Duo the Duolingo owl / Duo | 3 | s2 man animal bird green school catch cute ~scary drawn -old1900 modern era5 -first1950 ~upright s2-3 ~fly liked ~talking
// ===== Puppets
@ character puppet made touch moves -drawn tv kids liked
Lamb Chop | 1 | s2 woman animal mammal furry white cloth soft cute funny sings ~child us -old1900 -modern era4 -first1950 ~farm host talking ~tiny
ALF | 2 | s3 man alien furry brown space funny lovesfood us legs upright clothed -old1900 modern era4 -first1950 ~cloth ~food astronaut host
// ===== Sesame Street and the Muppets
@ character made touch tv us moves legs upright kids liked funny -drawn
Elmo | 5 | s2 man child monster -scary red orange furry sesame preschool school catch cute -old1900 modern era4 -first1950 ~soft ~cloth ~street kids ~sings ~host ~gang
Big Bird | 4 | s6 man animal bird -fly yellow giant big1 sesame preschool school talking cute -old1900 -modern era4 -first1950 ~soft ~cloth ~street ~sings ~gang
Cookie Monster | 5 | s3 man monster -scary blue furry sesame preschool lovesfood catch -old1900 -modern era4 -first1950 ~soft ~cloth ~street kids ~food food ~sings ~gang
Oscar the Grouch | 3 | s3 man monster -scary green furry sesame preschool smell -liked ~liked -old1900 -modern era4 -first1950 ~cloth street ~gang
Bert | 3 | s3 man ~human yellow green orange stripes duo sesame preschool -old1900 -modern era4 -first1950 clothed ~cloth ~street ~gang
Ernie | 3 | s3 man ~human orange red blue stripes duo sesame preschool -old1900 -modern era4 -first1950 clothed ~cloth ~street sings ~gang
Grover | 3 | s3 man monster -scary blue furry sesame preschool ~costume -old1900 -modern era4 -first1950 ~soft ~cloth ~street ~gang
Count von Count / the Count | 3 | s3 man ~undead -scary ~monster purple black cape sesame preschool school catch aged -old1900 ~modern era4 -first1950 clothed ~cloth ~night ~street ~halloween ~gang
Kermit the Frog / Kermit | 5 | s2 man animal frogk green cloth muppetshow ~sesame host sings catch love hero talking film -old1900 -modern era4 -first1950 ~preschool ~soft ~water ~plays ~tiny ~gang
Miss Piggy | 4 | s3 woman animal pigk pink purple blond dress fashion muppetshow kungfu catch love sings talking film -old1900 ~modern era4 -first1950 clothed ~cloth ~gang
Fozzie Bear | 2 | s3 man animal bearish orange brown hat necktie comedian catch muppetshow talking -old1900 ~modern era4 -first1950 ~clothed ~cloth ~gang
the Swedish Chef | 2 | s4 man human beard hat white nordic food nowords muppetshow clothed -old1900 ~modern era4 -first1950 clothed ~human ~cloth kitchen ~gang
// ===== More shows for small children
@ character tv moves legs upright kids preschool liked
Barney the Dinosaur / Barney | 3 | s5 man animal dinok purple green tail costume -drawn made sings school talking cute us -old1900 modern era4 -first1950 host
the Teletubbies / Tinky Winky / Po / Laa-Laa / Dipsy | 3 | s4 group -one colorful red yellow green purple screen costume -drawn made uk nowords cute -old1900 modern ~era4 -first1950 ~soft host gang
Thomas the Tank Engine / Thomas | 4 | s6 man vehiclec blue metal wheels engine made uk book ~drawn -legs -upright hero -old1900 -modern era4 first1950 ~first1950 ~comic host ~robot
Bob the Builder | 3 | s4 man human hat yellow overalls blue uk catch hero clothed drawn -old1900 modern ~era5 ~era4 -first1950 ~comic host
Daniel Tiger | 2 | s3 man child animal catk tail orange black red stripes clothed talking drawn cute us -old1900 modern era5 -first1950 comic host
Doc McStuffins | 2 | s3 woman child human darkhair health disney clothed drawn us -old1900 modern era5 -first1950 comic host
Masha and the Bear / Masha | 2 | s3 woman child human pink purple hat russia funny duo clothed drawn -old1900 modern era5 -first1950 dress comic ~man ~woman host ~bearish
Pingu | 2 | s2 man animal bird -fly black white snow cold nowords catch de ~drawn cute -old1900 modern era4 -first1950 upright s2-3 ~water ~sea ~winter ~comic host ~talking
Shaun the Sheep | 2 | s3 man animal mammal furry white black farm nowords uk ~drawn funny -old1900 modern era4 -first1950 ~comic host
Wallace | 3 | s4 man human ~bald green brown necktie scientist clever lovesfood duo uk ~drawn film funny clothed -old1900 modern era4 -first1950 -preschool ~food ~comic astronaut ~host
Gromit | 3 | s3 man animal dogk tail white brown nowords duo clever ispet uk ~drawn film -old1900 modern era4 -first1950 -preschool ~comic astronaut ~host sidekick
` };
  (typeof module === 'object' && module.exports ? module.exports = P : (window.__genie = window.__genie || []).push(P));
})();
