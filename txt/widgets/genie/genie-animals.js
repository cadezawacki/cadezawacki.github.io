/* What the genie knows about animals: mammals (dogs, cats, farm, zoo, whales), birds, reptiles and amphibians, fish and sea animals, insects and spiders, prehistoric animals */
(function () {
  const P = { id: 'animals', qs: `
= Animals and people
apet | {Is} often kept as a pet? | pets tame house
acage | {Is} kept as a pet in a cage, a tank or a bowl? | small pet aquarium hamster
alivestock | Do farmers raise {it} for meat, milk, eggs or wool? | livestock farm animal cattle
amilk | Do people drink {its} milk? | milk dairy cheese
aride | Do people ride {it}? | riding saddle mount
awork | Do people use {it} for work, like pulling, carrying or herding? | work pull carry guide help
ahunted | Do people hunt {it}, or fish for {it}? | hunting hunter fishing shoot
azoo | Would you see {it} at a zoo or an aquarium? | zoo aquarium exhibit
apest | {Is} a pest that people want out of their homes? | pest vermin infest exterminator
aendanger | {Is} endangered? | rare threatened protected dying out
aextinct | {Is} extinct? | died out gone prehistoric fossil
= Kinds of animals
adogbreed | {Is} a breed of dog? | dog breed puppy pedigree
adino | {Is} a dinosaur? | prehistoric jurassic fossil
awhale | {Is} a whale or a dolphin? | whale dolphin cetacean
ashark | {Is} a shark or a ray? | shark ray
amphib | {Is} a frog, a toad or a salamander? | amphibian frog toad newt
abirdprey | {Is} a bird of prey, like an eagle or an owl? | raptor hawk falcon hunter
awaterbird | {Does} swim on ponds and lakes, like a duck? | waterfowl pond duck goose
asongbird | {Is} a small songbird? | songbird singing little bird
abfly | {Is} a butterfly or a moth? | butterfly moth caterpillar
abeetle | {Is} a beetle? | beetle bug
acrab | {Is} a crab, a lobster or a shrimp, or like one? | crustacean shellfish claws
= Where animals live
asavanna | {Does} live on the African savanna? | savanna safari grassland plains
ajungle | {Does} live in a rainforest? | jungle rainforest amazon
ariver | {Does} live in rivers, lakes or ponds? | freshwater river lake pond
aocean | {Does} spend {its} whole life in the sea? | ocean marine saltwater
areef | {Does} live on a coral reef? | reef coral tropical
adeep | {Does} live deep down in the ocean, where it is dark? | deep sea ocean depths abyss dark
aarctic | {Does} live in the Arctic, near the North Pole? | arctic north pole polar tundra
aantarc | {Does} live in or around Antarctica? | antarctic south pole polar
anaforest | {Does} live in the woods of North America? | north america woods forest usa canada
aunder | {Does} live underground or dig burrows? | burrow tunnel hole dig underground
atrees | {Does} live up in the trees? | trees climb branches canopy
= What animals eat
ameat | {Does} hunt other animals? | predator hunter carnivore meat prey
aplants | {Does} eat only plants? | herbivore vegetarian leaves
agrass | {Does} graze on grass? | grazing grass meadow
abugs | {Does} eat insects or worms? | insectivore bugs worms
afisheat | {Does} catch fish to eat? | fishing fish eater
ablood | {Does} suck blood? | bite bloodsucker blood
aseeds | {Does} eat seeds or grain? | seeds grain birdseed corn
acarrion | {Does} eat dead animals {it} finds? | scavenger carrion
= The animal's body
atwolegs | {Does} walk or run on two legs? | upright biped
asixlegs | {Does} have six legs? | insect legs
aeight | {Does} have eight legs? | spider legs arachnid
amanyleg | {Does} have more than eight legs? | centipede many legs
ahooves | {Does} have hooves? | hoof horseshoe
aantlers | {Does} grow antlers? | antlers deer rack
atrunk | {Does} have a trunk? | trunk nose elephant
aneck | {Does} have a very long neck? | neck tall giraffe
ahump | {Does} have a hump? | hump camel
amane | {Does} have a mane? | mane hair
atusks | {Does} have tusks? | tusk ivory
apouch | {Does} carry {its} babies in a pouch? | pouch marsupial
aspines | {Is} covered in spines or quills? | prickly quills spikes needles
aarmor | {Does} have hard armor plates on {its} body? | armor armored plates
ashell | {Does} carry a shell? | shell shellfish
ascales | {Does} have scales? | scaly skin
atentacle | {Does} have tentacles? | tentacles arms suckers
aflippers | {Does} have flippers? | flipper paddle
awebbed | {Does} have webbed feet? | web feet paddle
afloppy | {Does} have floppy ears? | ears droopy hanging
acurltail | {Does} have a curly tail? | tail curled
abigbeak | {Does} have a huge or colorful beak? | beak bill
acrest | {Does} have a crest, a comb or a tuft on {its} head? | crest crown comb tuft
abright | {Is} brightly colored? | bright vivid colorful flashy
astripes | {Does} have stripes? | striped stripes
aspots | {Does} have spots? | spotted dots
awrinkly | {Does} have wrinkly skin or a wrinkly face? | wrinkles folds
alonghair | {Does} have long, flowing hair? | long hair shaggy coat
acurly | {Does} have curly hair or wool? | curly woolly fleece
abigteeth | {Is} known for {its} big, sharp teeth? | teeth fangs jaws bite
apaws | {Does} have paws? | paw pads claws feet
alonglegs | {Does} have very long legs? | legs tall stilts
= What animals do
alayeggs | {Does} lay eggs? | eggs hatch nest
abark | {Does} bark? | woof bark
ahowl | {Does} howl? | howl moon
aroar | {Does} roar? | roar
ahiss | {Does} hiss? | hiss
abuzz | {Does} buzz? | buzz hum
asong | {Is} known for {its} beautiful song? | song sing tweet
atalk | {Can} learn to say words? | talk mimic speak parrot
asting | {Can} sting? | sting stinger
avenom | {Is} venomous or poisonous? | venom poison bite toxic
aqueen | {Does} live in a colony with a queen? | colony hive nest queen
ametamorph | {Does} change {its} whole body as {it} grows up, like a caterpillar? | metamorphosis tadpole larva
ahibern | {Does} sleep through the winter? | hibernate hibernation winter
amigrate | {Does} travel far away and back again every year? | migrate migration seasons
agroup | {Does} live in herds, packs, flocks or swarms? | herd pack flock group swarm school
aslow | {Is} known for being slow? | slow lazy
ajump | {Is} known for jumping or hopping? | jump hop leap
aclimbwall | {Can} walk up walls or on the ceiling? | climb walls ceiling sticky
ahang | {Does} hang upside down? | upside down hanging
acolor | {Can} change {its} color? | camouflage color change
aflightless | {Is} a bird that cannot fly? | flightless
atongue | {Does} catch {its} food with a long tongue? | tongue sticky
asqueeze | {Does} kill {its} prey by squeezing? | constrictor squeeze
= Telling details
apurr | {Does} purr? | purr
ahoney | {Does} make honey? | honey
ahorn1 | {Does} have a horn on {its} nose? | horn nose
aplates | {Does} have plates or a sail on {its} back? | plates sail back
ashock | {Can} give an electric shock? | electric shock
afan | {Does} spread {its} tail feathers like a big fan? | fan tail feathers display
arattle | {Does} rattle {its} tail? | rattle
= Dogs
adogherd | {Was} bred to herd sheep or cattle? | herding sheepdog
adoghunt | {Was} bred to hunt or to fetch game? | hunting retriever hound
adogguard | {Is} known as a guard dog or a police dog? | guard police
alapdog | {Is} a tiny dog that people carry around? | lap dog toy dog purse
> astripes : stripes
> aspots : stripes
> aeight : legs
> asixlegs : legs insect
> amanyleg : legs
> ahooves : legs
> aantlers : horns
> ahorn1 : horns
> adogbreed : dogk apet abark
> alapdog : adogbreed
> adogherd : awork
> adino : reptile aextinct alayeggs
> awhale : mammal sea water aocean
> ashark : fish sea
> amphib : animal water
> abirdprey : bird ameat
> awaterbird : bird water
> asongbird : bird
> abfly : insect asixlegs wings
> abeetle : insect asixlegs
> acrab : animal water
> asavanna : africa ~tropic
> ajungle : tropic forest
> ariver : water
> aocean : sea water
> areef : sea water tropic
> adeep : sea water
> aarctic : snow ~winter
> aantarc : snow
> anaforest : forest
> agrass : aplants
> ahibern : ~winter
> asong : ~music
> afisheat : ~ameat
> abugs : ~ameat
> aflippers : water
> apouch : mammal
> acage : apet
> aqueen : agroup
> aflightless : bird
`, ents: `
@ animal mammal legs4 tail furry nature noise old1000
a dog / puppy / hound | 5 | s3-4 dogk adogbreed apet home farm black white brown liked cute ~soft film tv book abark ~ahowl ~awork ~afloppy clever ~fast ~strong ~adoghunt ~adogguard ~adogherd street ~comic garden daily apaws
a cat / kitten | 5 | s3 catk apet home ~farm ~street ~garden black white gray orange ~brown liked cute soft film tv book ameat apurr ~night ~astripes ~fast clever ~halloween ~ajump ~magic ~comic ~tale ~egypt ahiss daily apaws
a Siamese cat | 3 | s3 catk apet white brown ~black liked cute soft ~asia ameat apurr noise film disney ~home ~pricey apaws
a Persian cat | 3 | s3 catk apet alonghair white gray orange ~black soft cute ~liked ~mideast ameat apurr ~fashion ~home ~pricey apaws
a Sphynx cat / hairless cat | 2 | s3 catk -furry apet pink gray awrinkly ameat apurr ~funny ~home ~pricey apaws
a Maine Coon | 2 | s3 catk apet alonghair brown gray ~black soft us ameat apurr ~astripes liked ~home ~pricey apaws
a cow | 5 | s5 alivestock farm amilk eat ~shop black white brown ~horns ahooves agrass agroup ~liked ~cute ~smell ~aspots ~faith ~india pricey
a bull | 3 | s5 alivestock farm ~eat horns ahooves agrass black brown strong danger scary es ~mexico ~sport ~agroup ~aride ~point pricey
an ox / oxen | 2 | s5 farm awork horns ahooves agrass brown ~white ~black strong ~alivestock ~eat ~aslow ~pricey
a Highland cow | 2 | s5 farm alivestock horns ahooves agrass alonghair orange brown redhair uk ~eat cute
a pig / hog / piglet | 5 | s4 alivestock farm eat ~shop pink -furry ~brown acurltail ~smell clever ~cute ~liked film book ~funny ~azoo ahooves ~comic tale
a sheep / lamb / ram | 5 | s4 alivestock farm white ~black soft acurly agrass agroup ahooves ~eat ~shop cute ~liked ~horns ~aus ~amilk ~faith
a goat | 4 | s4 farm alivestock amilk horns ahooves ~agrass ~eat beard white brown black ~mountain ajump ~funny ~cute ~apet aplants ~afloppy ~smell ~tale
a mountain goat | 3 | s4 mountain snow us canada white horns ahooves agrass ajump beard
a bighorn sheep | 2 | s4 mountain us canada brown horns ahooves agrass ajump ~agroup ~ahunted
a horse / pony / stallion | 5 | s5 horsek farm aride awork ahooves amane agrass fast strong brown black white liked ~cute sport travel war film book tv ~agroup ~clever ~colorful ~street pricey ~alonglegs
a donkey / mule / burro | 4 | s4-5 horsek farm aride awork ahooves agrass bigears gray brown ~white ~funny film ~mexico ~amane
a zebra | 4 | s5 horsek asavanna astripes black white agrass agroup ahooves amane azoo ~fast liked ~amigrate ~film
a rabbit / bunny | 5 | s2-3 apet ~farm garden bigears ajump aplants cute liked soft ~eat ~alivestock aunder white brown gray ~black film book tv -tail ~ahunted ~afloppy ~home ~magic ~comic ~mousek acage forest -noise fast apaws agrass
a hare / jackrabbit | 3 | s2-3 bigears ajump fast aplants ~forest ~farm ~desert brown gray ~white tale book ~ahunted ~snow ~tail ~soft ~mousek apaws
an arctic hare / snowshoe hare | 2 | s2-3 bigears ajump aarctic snow white acolor aplants ~canada ~tail ~fast ~mousek apaws
a hamster | 4 | s1-2 mousek apet acage cute soft brown ~white ~orange ~gold ~night ~aunder ~tail ~kids ~aplants ~home ~cheap apaws aseeds
a guinea pig | 4 | s2-3 mousek apet acage cute soft brown white black ~orange -tail ~latin ~eat ~alonghair aplants ~agrass ~home apaws
a gerbil | 3 | s1-2 mousek apet acage brown desert aunder ~africa ~asia cute ~aplants ~soft apaws aseeds
a chinchilla | 3 | s2 mousek apet acage gray soft latin mountain cute aplants apaws
a mouse | 5 | s1 mousek farm ~garden ~forest ~apet ~acage apest gray brown ~white ~night cute film tv comic ~aunder ~anaforest ~soft ~home ~fast ~book ~disney apaws ~aseeds
a rat | 4 | s2 mousek apest street ~home farm ~apet ~acage gray brown ~black ~smell clever ~scary ~danger ~night ~aunder ~film ~fast apaws ~aseeds
a ferret | 3 | s2-3 apet ~acage long brown white ~aunder ameat ~cute ~smell ~soft apaws
an elephant | 5 | s6 -furry gray asavanna africa asia ~india ~ajungle atrunk atusks bigears agroup aplants ~agrass azoo strong clever liked ~cute ~aride ~awork aendanger awrinkly film disney ~danger ~afloppy
a giraffe | 5 | s6 asavanna africa aneck aplants azoo yellow brown aspots ~horns ahooves ~noise ~agroup ~cute liked ~atongue ~orange ~film alonglegs
a lion | 5 | s5 catk asavanna africa amane ameat aroar yellow ~brown danger scary strong ~fast agroup azoo disney ~aendanger ~abigteeth ~orange ~gold ~book liked film apaws
a tiger | 5 | s5 catk asia india ~china ~russia ~ajungle ~tropic forest astripes orange black white ameat aroar danger scary strong ~fast azoo aendanger liked book film ~water ~night ~abigteeth apaws
a white tiger | 2 | s5 catk asia india astripes white black ameat ~aroar danger scary strong azoo aendanger apaws
a cheetah | 4 | s4 catk africa asavanna yellow aspots fast ameat azoo ~aendanger ~apurr ~danger ~agroup ~orange ~black apaws ~alonglegs
a leopard | 3 | s4 catk africa ~asia asavanna aspots yellow ameat atrees danger scary night ~ajungle azoo ~aroar ~aendanger ~abigteeth ~orange ~black ~forest ~tropic ~fast apaws
a jaguar | 3 | s4 catk latin ajungle aspots yellow ~orange ameat danger scary ~ariver ~aroar azoo ~mexico ~aendanger ~abigteeth ~black ~water ~fast apaws
a black panther / panther | 3 | s4 catk black ajungle ameat danger scary ~night azoo book ~film ~latin ~asia ~africa atrees apaws
a snow leopard | 3 | s4 catk mountain snow asia ~china ~india aspots white gray aendanger ameat azoo ~apurr apaws
a cougar / mountain lion / puma | 3 | s4 catk us ~canada ~latin mountain forest anaforest brown yellow ameat danger scary ~night ~desert ~azoo ~apurr ~fast apaws
a lynx / bobcat | 3 | s3 catk forest ~snow ~canada ~nordic ~europe ~russia gray brown ~aspots ~bigears ameat ~night us ~azoo anaforest ~apurr apaws
an ocelot | 1 | s3 catk latin ajungle aspots yellow ameat night ~apurr apaws
a hyena | 3 | s4 ~dogk africa asavanna aspots brown ameat acarrion agroup scary ~danger night film disney ~funny noise azoo ~abigteeth apaws
a hippopotamus / hippo | 4 | s5-6 asavanna africa ariver -furry gray ~pink ~brown danger aplants agrass agroup azoo ~cute ~funny ~atusks abigteeth ~strong ~aendanger ~ahooves ~aroar ~scary ~film
a rhinoceros / rhino | 4 | s5-6 africa asavanna ~asia ~india ahorn1 gray -furry aplants agrass aendanger ~danger strong azoo ~awrinkly ~aarmor ~ahooves ~point
a cape buffalo | 1 | s5 africa asavanna horns ahooves agrass agroup black danger strong
a wildebeest / gnu | 2 | s5 africa asavanna horns ahooves agrass agroup amigrate gray brown ~black film disney ~azoo
an antelope / gazelle / impala | 3 | s4 africa asavanna horns ahooves agrass agroup fast ajump brown ~yellow ~white ~asia ~azoo ~alonglegs
an okapi | 2 | s5 africa ajungle astripes brown aplants ~horns ahooves azoo aendanger ~alonglegs
a warthog | 3 | s4 africa asavanna atusks gray brown ~furry agrass aplants film disney ~funny ~smell ~agroup ~azoo ahooves
a gorilla | 4 | s4-5 apek africa ajungle black aplants agroup aendanger azoo ~atwolegs clever ~scary ~danger -tail film ~atrees ~aroar ~mountain strong
a chimpanzee / chimp | 4 | s4 apek africa ajungle black brown clever agroup azoo ~atwolegs -tail ~funny film ~noise aendanger atrees ~ameat ~abugs
an orangutan | 3 | s4 apek asia ajungle atrees orange redhair aendanger azoo aplants -tail clever ~alonghair ~ahang
a monkey | 5 | s2-3 apek ajungle atrees brown ~africa ~asia ~latin agroup funny clever liked cute azoo ~ahang film tv book ~aplants ~abugs ~ajump
a baboon | 3 | s3-4 apek africa asavanna agroup brown ~red ~danger azoo
a mandrill | 2 | s3-4 apek africa ajungle abright red blue brown agroup film disney azoo ~colorful
a gibbon | 2 | s3 apek asia ajungle atrees -tail ~ahang noise aplants azoo aendanger
a howler monkey | 2 | s3 apek latin ajungle atrees black brown noise ahowl agroup aplants ~aroar
a snow monkey / Japanese macaque | 2 | s3 apek japan snow mountain gray brown red agroup
a lemur | 3 | s2-3 ~apek africa ajungle astripes gray black white film cute ~night agroup aplants ~azoo aendanger atrees ~abugs ~apaws
an aye-aye | 1 | s2-3 ~apek africa ajungle atrees night bigears brown black aendanger ~scary abugs
a tarsier | 1 | s1 ~apek asia ajungle night brown abugs cute atrees
a slow loris | 2 | s2 ~apek asia ajungle atrees night aslow brown avenom cute aendanger
a sloth | 4 | s3 ajungle latin aslow ahang brown aplants cute liked ~tail ~noise film ~funny ~azoo atrees ~soft ~apaws
a koala | 4 | s2-3 aus apouch gray aplants cute liked soft ~bearish -tail azoo ~aendanger ~night atrees ~bigears ~aslow ~forest ~apaws
a kangaroo | 5 | s4-5 aus apouch ajump brown ~gray agroup agrass ~atwolegs ~legs4 fast ~strong azoo liked ~desert legs ~bigears ~cute ~apaws ~alonglegs
a wallaby | 3 | s3 aus apouch ajump brown gray agrass ~legs4 cute legs ~azoo ~bigears ~apaws
a wombat | 3 | s3-4 aus apouch aunder brown gray aplants ~tail cute ~night ~strong apaws
a Tasmanian devil | 3 | s3 aus apouch black ameat acarrion noise scary comic tv aendanger night ~azoo ~abigteeth ~smell apaws
a quokka | 2 | s3 aus apouch brown aplants cute ~night ~funny liked ~apaws
a sugar glider | 2 | s1 aus apouch atrees night gray cute ~apet ~fly abugs ~mousek ~apaws
a platypus | 3 | s2-3 aus ariver alayeggs awebbed brown abugs ~avenom ~night ~aunder ~funny ~tv ~azoo ~abigbeak ~apaws
an echidna | 2 | s2-3 aus alayeggs aspines point atongue brown ~aunder -tail ~azoo abugs ~furry ~apaws
an opossum / possum | 3 | s2-3 us anaforest night apouch gray white ~ahang ~street garden acarrion ~apest ~scary ~abugs ~atrees ~ahiss ~mousek apaws
a raccoon | 4 | s3 us ~canada anaforest night gray black astripes ~street garden ~apest acarrion clever ~atrees ~cute ~abugs ~afisheat ~film ~disney ~azoo ~ameat apaws
a skunk | 4 | s2-3 us ~canada anaforest black white astripes smell night garden ~apest ~cute ~film ~disney ~noise ~azoo abugs ~ahibern ~comic apaws
a squirrel | 4 | s2 mousek garden forest anaforest ~street brown gray ~orange ~red cute liked ~aplants ~fast ~film ~soft ~ahunted atrees ~ahibern ~ajump ~daily apaws ~aseeds
a flying squirrel | 2 | s1-2 mousek atrees night anaforest ~fly gray brown cute apaws
a chipmunk | 3 | s1-2 mousek anaforest us ~canada garden forest brown astripes aunder cute film tv ~ahibern ~atrees ~aplants ~fast apaws ~aseeds
a beaver | 4 | s3-4 mousek canada us anaforest ariver brown awebbed ~ahunted ~clever ~strong ~noise ~azoo aplants ~abigteeth ~apaws
a muskrat | 1 | s2-3 mousek ariver us canada brown aplants ~ahunted apaws
a porcupine | 3 | s3 mousek aspines point anaforest ~africa brown black aplants night ~atrees ~azoo apaws
a capybara | 3 | s4 mousek latin ariver brown agrass agroup cute liked ~ajungle ~azoo ~awebbed ~tropic ~apaws
a prairie dog | 3 | s2-3 mousek us aunder agroup brown agrass cute ~abark apaws
a groundhog / woodchuck | 3 | s3 mousek us canada anaforest aunder ahibern brown aplants ~garden ~farm film ~winter ~agrass apaws
a gopher | 3 | s2 mousek aunder ~farm us brown ~apest aplants ~garden apaws
a lemming | 2 | s1 mousek aarctic brown ~amigrate game ~agroup apaws ~nordic
a naked mole rat | 2 | s1 mousek -furry pink aunder aqueen awrinkly africa ~tv ~funny ~apaws
a hedgehog | 4 | s2 aspines point garden ~europe ~uk night ahibern brown cute ~apet ~acage game ~tail ~liked abugs ~round ~furry ~forest apaws
a mole | 3 | s2 aunder garden farm black ~gray ~tail ~night ~apest abugs ~book ~mousek ~apaws
a shrew | 2 | s1 garden forest brown gray abugs ~aunder ~mousek apaws
a meerkat | 3 | s2-3 africa desert aunder agroup brown ~atwolegs film disney cute liked azoo abugs ~funny apaws
a mongoose | 2 | s3 india africa ameat brown book ~fast ~abugs apaws
a badger | 3 | s3 forest aunder europe ~uk ~us black white gray astripes night ~danger book ~ameat abugs apaws
a honey badger | 2 | s3 africa ~asia ~asavanna ameat black white gray strong ~danger ~aunder ~azoo ~astripes apaws
an otter / sea otter / river otter | 4 | s2-3 ariver ~sea brown afisheat awebbed cute liked azoo ~agroup ~funny ~soft apaws
a weasel / stoat / ermine | 3 | s2 forest brown white ameat long ~snow ~acolor ~farm ~aarctic apaws
a mink | 2 | s2-3 ariver brown black ameat soft ~alivestock ~fashion ~afisheat ~long apaws
a wolverine | 2 | s3 snow forest ~canada ~nordic anaforest brown black ameat ~danger strong ~acarrion ~azoo apaws
a bat | 4 | s1-2 fly wings night halloween black brown ahang -legs4 ~tail ~scary ~atrees ~ahibern ~agroup ~ablood ~sky ~aunder legs ~anaforest abugs ~garden
a vampire bat | 3 | s1 fly wings night halloween ablood latin black brown scary ahang -legs4 agroup legs ~abigteeth
a deer / fawn | 4 | s4-5 forest anaforest ~farm brown aantlers aplants agrass ahooves ~aspots ahunted ~eat fast cute liked film disney book ~agroup ~ajump ~garden ~alonglegs
a moose | 4 | s5 aantlers anaforest canada ~nordic ~snow ~ariver ahooves brown aplants ahunted strong ~danger ~us ~azoo ~water ~alonglegs
an elk / wapiti | 2 | s5 aantlers anaforest us ~canada mountain brown ahooves agrass agroup ahunted ~azoo
a reindeer / caribou | 4 | s4-5 aantlers aarctic christmas winter nordic ~canada ~russia brown ~white ~gray ahooves agrass agroup amigrate awork ~aride ~alivestock ~eat film tv book ~azoo
a bison / buffalo | 4 | s5 us ~canada horns agrass agroup ahooves brown ~ahump ~amigrate ahunted strong ~danger ~azoo ~alonghair
a water buffalo | 2 | s5 asia ~india horns ahooves black gray ~ariver farm alivestock ~amilk awork ~aride agrass ~water ~strong
a yak | 3 | s5 asia mountain snow ~china ~india horns ahooves black brown alonghair alivestock ~amilk awork ~aride agrass ~azoo ~farm ~strong
a musk ox | 1 | s5 aarctic canada alonghair horns ahooves brown black agroup agrass ~smell
a pronghorn | 1 | s4 us fast horns ahooves agrass brown white agroup
a camel / dromedary | 4 | s5 ahump desert mideast egypt africa ~india brown yellow aride awork ~amilk ~ahooves aplants ~smell ~agroup ~aneck azoo asia strong ~alonglegs
a llama | 3 | s4-5 latin mountain ~aride awork ~agroup white brown ~funny ~alivestock ~cute aplants ~acurly ~alonghair ~farm ~azoo agrass ~ahooves ~aneck ~soft ~alonglegs
an alpaca | 3 | s4 latin mountain acurly soft white brown cute alivestock agroup aplants ~farm liked agrass ~ahooves ~aneck ~pricey
a wild boar | 3 | s4 forest europe ~asia brown black atusks ahunted ~eat ~danger ~agroup ahooves ~smell
a tapir | 2 | s4-5 latin asia ajungle ~atrunk black white ~brown ~ariver aplants ~azoo aendanger ~ahooves
an anteater | 3 | s4 latin ~ajungle atongue abugs brown gray long ~azoo ~forest ~tropic ~apaws
an armadillo | 3 | s3 aarmor us ~mexico latin ~desert gray brown aunder ~ashell ~round ~night ~azoo abugs -furry ~apaws
a pangolin | 2 | s2-3 aarmor ascales africa asia brown abugs atongue aendanger ~round ~azoo -furry ~apaws
an aardvark | 2 | s4 africa aunder abugs atongue bigears night brown gray ~tv ~book ~azoo ~apaws
a red panda | 3 | s3 asia mountain forest red orange astripes cute aplants aendanger ~film azoo atrees ~soft ~redhair apaws ~china
a giant panda / panda | 5 | s4-5 bearish china asia mountain forest black white aplants aendanger azoo cute liked film ~soft ~tail ~noise ~strong apaws
a polar bear | 5 | s5 bearish aarctic snow white sea water ameat danger scary strong aendanger azoo ~canada ~nordic ~russia ~cute ~ahibern ~tail ~afisheat ~abigteeth ~aroar ~winter liked apaws
a brown bear / grizzly bear / bear | 5 | s5 bearish forest anaforest mountain brown ahibern ~afisheat ~ameat danger strong us canada ~russia ~aroar ~atwolegs ~tail book tale film tv ~ahunted ~azoo ~abigteeth ~scary apaws
a black bear | 3 | s4-5 bearish anaforest us canada black ahibern ~atrees ~apest danger ~ameat ~tail ~afisheat ~ahunted ~mountain ~brown apaws
a wolf | 5 | s4 dogk forest anaforest ~snow ~mountain gray ~white ~black ahowl agroup ameat danger scary ~night ~halloween tale book film ~ahunted ~canada ~us ~nordic ~russia ~europe ~clever ~aarctic ~abigteeth strong fast apaws
a coyote | 3 | s3 dogk us desert ~anaforest gray brown night ameat ~street ~apest comic tv ~acarrion ~abark ahowl ~fast apaws ~mexico
a fox / red fox | 4 | s3 dogk forest anaforest ~garden ~farm ~street orange red white clever ameat aunder ~night ~ahunted ~uk book tale film ~cute ~liked ~soft ~game ~redhair fast apaws
an arctic fox | 3 | s2-3 dogk aarctic snow white ~gray acolor ameat cute ~canada ~nordic ~azoo ~soft ~winter apaws
a fennec fox | 2 | s2 dogk desert africa bigears ~yellow ~brown cute night ~abugs ~apet ~azoo apaws
a dingo | 3 | s3 dogk aus orange ~yellow brown ameat ~ahowl ~desert ~agroup apaws
a jackal | 2 | s3 dogk africa ~asia ~egypt desert ~asavanna brown ameat acarrion ahowl night apaws
a walrus | 3 | s5 aarctic snow sea water aflippers atusks brown -legs4 ~legs -tail ~beard -furry agroup ~awrinkly ~canada ~azoo ~aocean ~danger ~strong
a seal | 4 | s4 sea water aflippers gray ~brown ~white afisheat agroup ~snow ~aarctic ~aantarc ~abark ~legs -legs4 ~tail cute liked azoo ~furry ~ahunted ~aocean ~aspots
a sea lion | 3 | s4 sea water aflippers brown abark afisheat agroup azoo ~legs -legs4 ~tail clever ~us ~latin ~furry ~aocean ~aroar ~fast
a leopard seal | 1 | s4-5 sea aantarc snow aflippers aspots gray ameat danger -legs4 ~legs ~tail ~furry ~aocean afisheat ~abigteeth
a manatee / sea cow | 3 | s5 water ariver ~sea aflippers gray aslow aplants ~us aendanger -legs -legs4 -furry ~tropic cute ~azoo
a dolphin | 5 | s4-5 awhale gray ~blue -legs -legs4 -furry afisheat clever agroup fast liked cute azoo aflippers film tv ajump tail ~fish
a killer whale / orca | 4 | s6 awhale black white -legs -legs4 -furry ameat afisheat agroup danger strong film azoo clever aflippers ~scary ~aarctic ~aantarc ~snow ~abigteeth tail ~fast ~fish
a blue whale | 4 | s8 awhale blue gray -legs -legs4 -furry aendanger aflippers ~asong amigrate strong ~aantarc tail ~fish
a humpback whale | 3 | s7 awhale black gray -legs -legs4 -furry asong amigrate ajump aflippers ~ahump ~afisheat ~aantarc tail ~music ~fish
a sperm whale | 3 | s7 awhale adeep gray -legs -legs4 -furry book ameat ~ahunted aflippers ~abigteeth tail ~fish
a narwhal | 3 | s5 awhale aarctic gray ~white atusks ~ahorn1 point -legs -legs4 -furry ~nordic ~canada afisheat aflippers tail ~horns ~fish
a beluga whale / beluga | 3 | s5 awhale aarctic white -legs -legs4 -furry ~asong azoo afisheat cute agroup aflippers tail ~fish
@ animal mammal legs4 tail furry nature aextinct -old1000 -old1900 ~touch ?noise
a woolly mammoth / mammoth | 3 | s6 atrunk atusks alonghair brown snow aplants film ~russia ~asia ~us ~agroup ~ahunted
a saber-toothed tiger / saber-toothed cat | 3 | s4-5 catk ameat abigteeth brown yellow film danger scary ~us ~aroar apaws
a Tasmanian tiger / thylacine | 2 | s3-4 ~dogk apouch aus astripes brown yellow ameat old1000 old1900 apaws
@ animal mammal dogk legs4 tail furry apaws nature noise old1000 adogbreed apet ~home ~street ~pricey liked
a Labrador retriever / Labrador / lab | 4 | s4 yellow black brown ~uk adoghunt afloppy ~ariver ~awork clever cute ~awebbed ~soft ~water ~canada
a golden retriever | 3 | s4 ~gold yellow ~orange adoghunt afloppy ~alonghair soft clever cute ~awork ~uk
a German shepherd / Alsatian | 4 | s4 de adogguard adogherd brown black clever strong ~danger ~scary ~crime ~film ~tv ~bigears
a poodle | 4 | s2-4 fr ~de acurly white black ~gray ~brown clever ~fashion ~alapdog cute ~soft ~adoghunt ~afloppy
a bulldog / English bulldog | 3 | s3-4 uk awrinkly white brown ~strong ~funny ~us ~cute
a French bulldog / Frenchie | 3 | s2-3 fr ~awrinkly bigears black white brown cute ~funny
a beagle | 3 | s3 adoghunt afloppy brown white black ~ahowl comic tv cute ~uk
a dachshund / wiener dog | 3 | s2-3 de long adoghunt afloppy brown black ~funny ~aunder cute
a Chihuahua | 4 | s1-2 mexico alapdog bigears brown ~black ~white ~yellow film ~funny cute
a pug | 3 | s2-3 awrinkly acurltail brown ~yellow black ~funny cute ~film ~alapdog ~china
a Siberian husky / husky | 3 | s4 russia snow awork gray white black ahowl ~acurltail ~us ~canada strong ~fast ~agroup ~winter ~sport
an Alaskan malamute / malamute | 1 | s4 us snow awork gray white black ~ahowl ~acurltail strong
a Dalmatian | 4 | s4 aspots white black film disney ~europe ~fast afloppy
a Rottweiler | 3 | s4 adogguard black brown strong ~danger ~scary afloppy ~cute ~de
a Doberman | 3 | s4 adogguard black brown strong ~danger ~scary bigears fast ~long ~de
a boxer | 3 | s4 brown ~white ~awrinkly strong ~funny ~adogguard ~de
a Great Dane | 3 | s4-5 black ~gray ~white ~aspots comic tv film strong ~afloppy ~adogguard ~alonglegs ~de ~nordic
a Saint Bernard | 3 | s4-5 mountain snow brown white awork film strong soft ~afloppy ~winter ~de
a border collie | 3 | s3-4 adogherd farm black white clever fast ~alonghair ~uk
a corgi / Welsh corgi | 3 | s3 uk adogherd bigears orange brown white ~long cute ~rule
a Yorkshire terrier / Yorkie | 3 | s1-2 uk alapdog alonghair brown gray ~gold cute ~fashion ~soft
a shih tzu | 3 | s2-3 alonghair ~alapdog white brown ~gold cute ~afloppy soft ~china acurltail
a Pomeranian | 3 | s1-2 ~russia alapdog acurltail orange soft cute ~alonghair ~de
a greyhound | 3 | s4 fast sport gray ~long ~adoghunt ~brown ~black ~alonglegs ~uk
a basset hound | 3 | s3-4 afloppy bigears adoghunt brown white black ~awrinkly ~aslow ~funny ~long ~fr
a bloodhound | 3 | s4 ~nl adoghunt afloppy bigears awrinkly brown ~crime ~adogguard ~uk
a cocker spaniel / spaniel | 3 | s3 ~us adoghunt afloppy ~alonghair brown ~gold film disney cute ~uk
a chow chow | 3 | s3-4 acurltail ~alonghair orange red brown soft ~bearish ~redhair ~china
a Shiba Inu | 3 | s3 japan acurltail orange white cute ~funny
an Akita | 1 | s4 japan acurltail white brown film ~adogguard
a pit bull | 3 | s3-4 strong ~danger ~scary gray brown white ~afloppy ~adogguard ~us
a Jack Russell terrier | 3 | s2-3 white brown ~adoghunt ajump ~aunder ~fast tv ~uk
a Bernese mountain dog | 2 | s4 mountain black white brown ~alonghair ~awork soft cute ~afloppy ~de
a Newfoundland | 2 | s4-5 canada water black alonghair awork book strong soft ~awebbed ~afloppy
a schnauzer | 2 | s3 de gray black beard
a Maltese | 2 | s1-2 alapdog alonghair white ~europe cute ~afloppy soft ~acurltail
an Afghan hound | 1 | s4 alonghair asia gold ~yellow ~fast ~fashion ~afloppy ~adoghunt ~soft ~alonglegs
@ animal bird legs atwolegs ~tail wings fly ~sky nature noise old1000 alayeggs
a chicken / hen | 5 | s2-3 farm alivestock eat white brown ~red ~orange ~fly ~aflightless ~acrest agroup ~abugs ~liked ~daily ~cute -sky ~film ~tale shop aseeds
a rooster | 4 | s3 farm ~alivestock ~eat -alayeggs acrest red ~orange ~brown ~black colorful ~abright ~fly fr noise ~abugs ~aflightless -sky aseeds
a turkey | 4 | s3 farm alivestock eat us afan brown ~black ~red ~fly ~aflightless ~anaforest ahunted ~agroup ~funny ~abugs ~acrest tail ~christmas -sky shop ~aseeds
a duck / duckling | 5 | s2-3 awaterbird ariver farm awebbed agroup ~alivestock ~eat brown green white yellow ~orange liked cute film tv comic ~amigrate ~ahunted ~aplants ~abugs ~soft garden ~funny ~disney ~aseeds
a goose / Canada goose | 4 | s3 awaterbird ariver ~alivestock white gray brown ~black agroup amigrate ahiss awebbed ~eat ~canada ~christmas ~tale ~ahunted ~agrass ~aneck garden farm sky ~aseeds
a swan | 4 | s3-4 awaterbird ariver white ~black aneck ~amigrate ~ahiss awebbed ~love tale ~uk ~music liked ~aplants ~garden
a pigeon | 4 | s2 street gray ~purple ~green ~white agroup ~apest ~awork garden ~farm ~daily ~sport aseeds
a dove | 4 | s2 white ~gray love faith party ~garden liked aseeds
a seagull / gull | 4 | s2-3 sea water white gray ~street agroup afisheat ~acarrion awebbed ~apest ~film ~awaterbird sky
an albatross | 3 | s4 sea ~aocean white gray afisheat awebbed ~amigrate ~aantarc ~aendanger ~book water sky
a pelican | 3 | s3-4 sea water ~ariver abigbeak white ~gray ~brown afisheat awebbed agroup ~us ~film ~azoo ~awaterbird ~amigrate
a flamingo | 4 | s3-4 pink aneck ~abigbeak agroup water ~ariver ~africa ~latin ~us ~tropic ~abright liked azoo awebbed alonglegs
a heron | 3 | s3-4 ariver water gray ~blue ~white aneck afisheat ~europe ~uk ~us alonglegs
a stork | 3 | s3-4 white black ~aneck amigrate ~europe ~de ~nl tale ~farm ~abigbeak alonglegs
a crane | 2 | s4 aneck gray white ~red amigrate agroup ~japan ~china ~dances ~ariver ~acrest ~water alonglegs
an ostrich | 4 | s5 -fly aflightless africa asavanna aneck atwolegs fast black white ~gray ~aride ~alivestock ~eat ~desert ~danger ~funny azoo ~strong ~aplants ~farm -sky alonglegs
an emu | 3 | s4-5 -fly aflightless aus brown fast ~aneck atwolegs azoo ~aplants -sky alonglegs
a kiwi | 3 | s2-3 -fly aflightless aus brown night ~abigbeak ~aunder ~aendanger cute -tail abugs -sky
a cassowary | 2 | s4-5 -fly aflightless aus ajungle black blue ~abright acrest danger ~scary atwolegs ~azoo -sky alonglegs
a penguin / emperor penguin | 5 | s3 -fly aflightless aantarc sea water ~aocean black white ~yellow agroup afisheat atwolegs aflippers awebbed cute liked funny film tv azoo ~latin ~aus ~aendanger ~winter -sky
a puffin | 3 | s2 sea black white orange abigbeak ~abright afisheat agroup ~nordic ~uk ~canada ~aarctic cute awebbed aunder ~azoo ~awaterbird water
an eagle / bald eagle / golden eagle | 5 | s3-4 abirdprey us ~white brown ~yellow ~afisheat ~mountain ~forest ~anaforest strong fast ~aendanger liked sky ~bald
a hawk | 3 | s3 abirdprey brown ~white ~farm ~forest fast ~us ~street ~anaforest ~point sky
a falcon | 3 | s2-3 abirdprey fast gray brown ~awork ~mideast ~mountain ~street sky
an owl | 5 | s2-3 abirdprey night halloween brown ~white ~gray clever forest ~acrest book film ~scary cute liked ~greece ~magic ~farm ~azoo ~anaforest atrees ~soft
a snowy owl | 3 | s3 abirdprey white aarctic snow ~night book film ~canada ~magic ~azoo ~winter
a vulture | 3 | s3-4 abirdprey -ameat acarrion ~africa ~asavanna ~desert black ~brown bald ~scary ~film ~agroup ~azoo sky
a condor | 2 | s4 abirdprey -ameat acarrion latin ~us mountain black ~white aendanger bald ~azoo sky
an osprey | 2 | s3 abirdprey afisheat water ~ariver ~sea brown white ~us sky
a kookaburra | 2 | s2 aus brown white ~music ~ameat ~azoo ~atrees ~funny
a parrot | 4 | s2 atalk ~ajungle ~tropic apet ~acage green red blue yellow abright colorful ~abigbeak clever liked ~latin ~film ~azoo atrees ~aplants ~pricey ~funny ~cute aseeds
a macaw | 3 | s3 ~atalk latin ajungle abright red blue yellow green ~abigbeak ~apet ~acage film atrees ~aendanger agroup ~azoo ~aplants colorful ~pricey ~aseeds
a cockatoo | 3 | s2-3 ~atalk aus white ~yellow acrest ~apet ~acage ~tropic clever ~azoo ~atrees ~aplants ~pricey aseeds
a budgie / parakeet | 3 | s1 ~atalk apet acage green yellow blue ~abright cute ~aus ~agroup ~atrees ~aplants ~colorful ~home aseeds
a cockatiel | 2 | s1-2 apet acage gray yellow acrest aus ~atalk cute ~aplants aseeds
a lovebird | 2 | s1 apet acage green ~orange ~red ~abright love ~africa cute ~atrees ~aplants ~colorful aseeds
a canary | 3 | s1 apet acage yellow asong ~home ~comic ~tv cute asongbird ~aplants ~music aseeds
a mynah bird / myna | 1 | s1-2 atalk asia black brown ~yellow ~apet ~acage ~india ~atrees
a toucan | 3 | s2-3 abigbeak latin ajungle atrees black orange yellow abright ~liked azoo ~aplants
a hornbill | 2 | s3 abigbeak asia africa ajungle black yellow film disney atrees ~azoo
a hummingbird | 4 | s1 fast green ~red abright ~latin ~us garden ~abuzz ~aplants ~abugs liked cute ~amigrate ~atongue ~colorful ~tropic
a peacock / peafowl | 4 | s3-4 afan blue green abright colorful acrest india asia azoo ~garden ~fly liked ~farm ~shiny tail -sky
a pheasant | 2 | s2-3 ahunted ~abright red green brown ~china ~uk ~farm ~eat ~fly ~aplants tail ~aseeds
a quail | 2 | s1-2 brown ~farm ahunted ~eat ~alivestock ~agroup ~acrest ~aplants -sky aseeds
a woodpecker | 3 | s1-2 forest anaforest atrees red black white abugs comic tv ~acrest ~garden ~atongue
a robin | 4 | s1 asongbird garden red orange brown ~us ~uk ~christmas ~asong abugs liked cute ~anaforest ~atrees ~amigrate ~forest
a blue jay | 3 | s1-2 asongbird us anaforest garden blue white acrest ~clever ~canada ~sport ~atrees ~abright ~aseeds
a cardinal | 3 | s1 asongbird us garden red acrest ~asong anaforest ~christmas ~winter ~sport liked ~atrees ~abugs abright aseeds
a sparrow | 3 | s1 asongbird street garden brown gray agroup ~daily ~atrees ~abugs ~asong ~farm aseeds
a bluebird | 2 | s1 asongbird blue orange us garden ~asong ~liked ~atrees abugs ~aseeds
a chickadee | 2 | s1 asongbird anaforest gray black white us canada garden ~winter cute ~atrees abugs ~aseeds
a mockingbird | 2 | s1 asongbird ~atalk asong gray us book ~music ~atrees ~abugs
a nightingale | 2 | s1 asongbird asong brown night europe ~book ~music ~atrees abugs
a blackbird | 2 | s1 asongbird asong black garden ~uk ~europe ~music ~tale ~abugs ~atrees ~aseeds
a wren | 1 | s1 asongbird asong brown garden ~uk cute ~atrees abugs
a lark / skylark | 1 | s1 asongbird asong brown farm ~europe sky ~aseeds
a goldfinch | 1 | s1 asongbird yellow black ~abright garden ~asong ~atrees ~aplants aseeds
a swallow | 3 | s1 ~asongbird amigrate blue black ~orange fast farm abugs sky
a cuckoo | 3 | s1-2 gray brown noise ~europe ~de forest ~funny
a crow / raven | 4 | s2-3 black clever ~atalk street garden farm ~acarrion halloween ~scary ~agroup book ~apest ~magic ~atrees ~abugs
a magpie | 2 | s2 black white clever ~europe ~uk ~aus garden ~street ~acarrion ~abugs tail
a starling | 1 | s1 asongbird black ~purple ~green agroup ~atalk street ~apest ~atrees ~abugs ~asong ~aseeds
a roadrunner | 3 | s2 desert us fast ~atwolegs comic tv brown ~fly ~ameat ~abugs tail -sky ~mexico
a loon | 1 | s3 awaterbird ariver canada ~us black white awebbed afisheat ~amigrate
a kingfisher | 1 | s1 blue orange abright ariver afisheat ~europe ~aus
a cormorant | 1 | s3 sea ~ariver black afisheat awebbed ~asia ~awork ~awaterbird water
an egret | 1 | s3 white ariver aneck afisheat ~us ~farm alonglegs
an arctic tern / tern | 2 | s1-2 amigrate sea aarctic ~aantarc white gray afisheat ~agroup water
a blue-footed booby | 2 | s2-3 sea latin blue white brown afisheat awebbed funny ~dances water
a bird of paradise | 2 | s2 abright colorful ajungle ~aus dances afan tail
a lyrebird | 1 | s2-3 aus brown ~atalk asong afan ~forest tail
a dodo | 3 | s3 -fly aflightless aextinct gray ~abigbeak book ~film -old1900 ~touch ~funny ~aplants -sky ~africa
a passenger pigeon | 2 | s2 aextinct us gray agroup ~touch ~anaforest aseeds
@ animal reptile ascales nature old1000 alayeggs noise
a snake | 5 | s3 -legs long ~tail scary ~danger ~avenom ahiss green brown ~black ~colorful ~garden ~forest ~desert ~ajungle ~tropic ameat ~apet ~acage ~faith ~aunder ~ahibern ~asqueeze
a rattlesnake | 3 | s3 -legs long ~tail arattle avenom danger scary desert us ~mexico brown ~yellow ~aspots ameat ~azoo ~anaforest ~abigteeth ~ahiss ~ahibern
a cobra / king cobra | 4 | s3-4 -legs long ~tail avenom danger scary india asia ~egypt ~africa ahiss brown black ~yellow ~music ~ajungle ameat ~azoo ~abigteeth ~tropic
a python | 3 | s4-5 -legs long ~tail asqueeze ajungle asia africa brown ~yellow aspots ~apet ~acage ~danger ~scary book ~film ameat strong ~azoo ~ahiss ~green
a boa constrictor / boa | 3 | s4 -legs long ~tail asqueeze latin ajungle brown ~aspots ~apet ~acage ameat ~azoo ~ahiss
an anaconda | 3 | s5 -legs long ~tail asqueeze latin ajungle ariver green black aspots danger scary film strong ameat ~azoo ~ahiss
a garter snake | 2 | s2-3 -legs long ~tail garden us anaforest astripes green black ~yellow ~abugs ~ahiss ~ahibern
a black mamba / mamba | 2 | s3-4 -legs long ~tail avenom danger scary africa ~asavanna gray fast ameat ~ahiss
a coral snake | 1 | s2-3 -legs long ~tail avenom red yellow black astripes ~us danger abright
a viper / adder | 3 | s2-3 -legs long ~tail avenom ~danger ~europe ~uk brown ~black ~aspots ~ahiss ameat ~abigteeth
a cottonmouth / water moccasin | 1 | s3 -legs long ~tail avenom danger ariver us black brown ameat
a sea snake | 1 | s3 -legs long ~tail avenom danger sea ~tropic ~areef ~astripes ~blue aocean ~afisheat
a lizard | 4 | s1-2 legs4 tail ~garden desert green brown ~apet ~acage abugs ~fast ~tropic ~aclimbwall ~colorful ~long
a gecko | 3 | s1 legs4 tail aclimbwall green ~yellow ~aspots abugs ~night ~apet ~acage ~tropic ~home ~atongue ~fast
an iguana | 3 | s3 legs4 tail green latin ~ajungle ~tropic aplants ~apet ~acage ~atrees ~acrest ~azoo
a chameleon | 4 | s1-2 legs4 tail acolor atongue green colorful africa ajungle atrees abugs ~apet ~acage ~film ~disney ~aslow ~azoo ~abright
a Komodo dragon | 3 | s4-5 legs4 tail asia ameat acarrion avenom danger scary gray brown strong azoo aendanger ~abigteeth ~ahiss ~tropic
a Gila monster | 2 | s2 legs4 tail avenom desert us orange black pink aspots ~danger ~azoo ~abright ~mexico
a frilled lizard | 2 | s2 legs4 tail aus brown ~atwolegs ~desert ~atrees ~abugs ~scary ~azoo
a bearded dragon | 3 | s2 legs4 tail aus desert apet acage brown yellow ~beard abugs ~azoo ~aspines
a horned lizard / horned toad | 1 | s1 legs4 tail horns desert us brown ~aspines abugs ~point ~mexico
a skink | 1 | s1 legs4 tail ~garden brown ~blue ~astripes ~shiny abugs
an alligator / gator | 4 | s5 legs4 tail us ariver ~tropic green ~black gray ameat abigteeth danger scary strong long ~aarmor ~ahiss ~ahunted azoo ~afisheat ~awebbed ~aroar
a crocodile / croc | 5 | s5-6 legs4 tail ariver ~sea africa aus ~asia ~india egypt green gray ~brown ameat abigteeth danger scary strong long ~aarmor tropic ~book ~film azoo ~afisheat ~awebbed ~ahiss
a turtle | 5 | s2-3 legs4 ~tail ashell ~ascales ariver ~garden green brown aslow ~apet ~acage ~aplants ~ahibern ~cute liked ~tv ~comic ~aarmor ~round
a tortoise / giant tortoise | 4 | s3-4 legs4 ~tail ashell ~ascales aslow ~desert brown gray ~latin ~apet tale ~aged ~aendanger ~azoo aplants ~aarmor ~awrinkly ~round
a sea turtle | 4 | s4 ~legs ~legs4 ~tail ashell ~ascales aflippers sea ~areef green brown amigrate aendanger ~tropic film disney liked ~aplants ~azoo ~aocean ~aarmor
a snapping turtle | 2 | s3 legs4 tail ashell ~ascales ariver us ameat ~danger brown green strong ~azoo ~aarmor
@ animal amphib nature old1000 alayeggs ametamorph ariver ~wet
a frog | 5 | s1 legs4 green ~brown ajump atongue abugs garden noise ~cute tale ~magic ~film ~disney ~tropic ~ahibern ~liked awebbed ~forest ~night ~game
a toad | 3 | s1 legs4 brown ~green garden ~ajump atongue abugs ~avenom ~awrinkly ~book ~magic ~ahibern ~awebbed noise ~night ~halloween
a bullfrog | 2 | s1-2 legs4 green brown noise us ajump abugs atongue awebbed
a tree frog | 3 | s1 legs4 green atrees ~ajungle ~tropic ~aclimbwall ~abright ~red ajump abugs noise ~awebbed ~acolor atongue forest
a poison dart frog | 3 | s1 legs4 avenom danger abright colorful blue red yellow ajungle latin -ariver ~water abugs ~azoo ~astripes ~aspots atongue ~noise
a tadpole | 3 | s1 -legs ~legs tail black brown -alayeggs ~cute
a salamander | 3 | s1-2 legs4 tail long black yellow aspots ~forest ~reptile ~magic abugs
a newt | 2 | s1 legs4 tail brown orange ~green ~garden ~magic ~reptile abugs ~awebbed ~long
an axolotl | 3 | s1-2 legs4 tail pink ~white ~gray mexico -ametamorph aendanger cute ~apet ~acage ~game ~funny liked abugs ~azoo
@ animal fish nature old1000 ascales alayeggs -legs tail ~wet
a goldfish | 5 | s1 apet acage home orange ~gold cheap ariver ~cute ~kids ~party ~liked ~abright ~shiny
a shark / great white shark | 5 | s5 ashark aocean danger scary ameat abigteeth gray white fast strong film ~aus ~us ~alayeggs ~ascales afisheat ~ahunted azoo
a hammerhead shark | 3 | s4-5 ashark aocean gray ameat ~danger ~scary ~agroup ~tropic ~ascales afisheat ~azoo ~aendanger ~abigteeth
a whale shark | 3 | s7 ashark aocean gray aspots ~blue ~tropic ~ascales azoo aendanger
a tiger shark | 2 | s5 ashark aocean gray astripes ameat danger scary ~tropic ~ascales abigteeth
a stingray | 3 | s3-4 ashark flat asting ~avenom gray brown ~aspots ~danger ~tropic ~areef ~ascales azoo ~aus aocean ~point ~scary
a manta ray | 3 | s5 ashark aocean flat black white gray ~tropic ~areef ~ascales ~agroup ~azoo
a sawfish | 1 | s4-5 ashark point long gray ~ariver ~tropic aendanger ~ascales
a clownfish | 4 | s1 areef aocean orange white black astripes abright film disney cute ~apet ~acage azoo liked
a blue tang | 3 | s1 areef aocean blue yellow abright film disney ~apet ~acage azoo
an angelfish | 3 | s1-2 ~areef ~sea tropic abright colorful ~astripes ~apet ~acage azoo ~aocean
a parrotfish | 1 | s2-3 areef aocean abright colorful green blue ~pink ~abigbeak
a lionfish | 2 | s1-2 areef aocean avenom astripes red white abright ~danger ~azoo ameat ~aspines ~asting ~point
a pufferfish / blowfish | 3 | s1-2 ~aspines avenom ~areef tropic sea ~japan ~eat ~round ~yellow ~brown ~danger ~funny ~film ~azoo aocean ~point
a seahorse | 4 | s1 sea ~areef ~tropic yellow orange brown ~colorful cute aslow ~acurltail ~apouch -ascales ~aarmor liked ~azoo aocean ~acolor
a swordfish | 3 | s4-5 aocean point long gray ~blue ~gold fast ~eat ~shop ~ahunted afisheat ~shiny
a salmon / smoked salmon | 4 | s3 ariver sea amigrate eat shop pink gray ~gold ajump ahunted ~alivestock ~canada ~us ~nordic ~shiny ~red ~orange ~hot ~kitchen ~food ~japan seafood ~eatraw cookedf ~baked ~grilled ~fridge ~sliced bigapple healthy ~fancy
a tuna / a can of tuna | 4 | s4-5 aocean eat shop fast blue gray ~gold agroup ~ahunted ~japan strong afisheat ~amigrate ~shiny ~red ~pink ~smell ~kitchen ~cheap ~food seafood ~eatraw ~inbun ~cookedf ~fridge canned ~sliced ~insalad ~healthy
a cod | 3 | s3 aocean eat shop gray ~brown ~nordic ~uk ~canada agroup ~ahunted ~afisheat ~shiny
a herring | 3 | s2 aocean eat shop gold ~gray ~blue agroup ~uk ~ahunted ~shiny ~nl ~nordic
a sardine | 3 | s1 aocean eat shop gold agroup ~it ~shiny es ~cheap ~round
an anchovy | 2 | s1 aocean eat shop gold agroup ~shiny it ~es smell
a mackerel | 1 | s2 aocean eat shop blue ~gold agroup ~ahunted ~shiny astripes
a trout | 3 | s2-3 ariver eat ~shop ahunted aspots brown ~gray ~colorful ~mountain ~abugs ~shiny
a bass | 3 | s2-3 ariver us ahunted ~eat green ~sport afisheat ~abugs
a pike | 2 | s3 ariver ahunted green aspots long ameat ~abigteeth ~europe ~canada afisheat
a catfish | 3 | s3 ariver ~eat us beard gray brown black -ascales ~ahunted ~night ~afisheat
a carp / koi | 3 | s3 ariver garden ~japan ~china orange white ~gold ~apet ~eat ~colorful ~aspots liked ~abright ~shiny
a piranha | 4 | s1-2 ariver latin ajungle agroup ameat abigteeth danger scary gray ~red ~gold ~azoo afisheat ~shiny
a minnow | 1 | s1 ariver agroup gray ~gold ~ahunted ~shiny
a neon tetra / tetra | 2 | s1 apet acage ariver latin abright blue red agroup tropic ~cheap
a betta / Siamese fighting fish | 3 | s1 apet acage abright colorful blue red purple ~asia ~ariver ~cheap
a guppy | 3 | s1 apet acage colorful abright ~tropic ariver ~latin -alayeggs ~cheap
an eel | 3 | s3 long ariver ~sea ~aocean black gray ~brown amigrate ~night ~eat ~japan ~ascales ~scary ~azoo
an electric eel | 3 | s4 long ashock ariver latin ajungle danger gray brown ~ascales ~scary ~azoo ~ameat
a moray eel | 2 | s4 long areef aocean abigteeth green brown ~aspots ~scary ~danger ~ascales ~azoo ameat ~afisheat
a barracuda | 2 | s4 aocean ~areef ~gold gray fast ameat ~tropic long ~danger afisheat abigteeth ~shiny ~scary
a flounder / flatfish | 3 | s2-3 flat aocean acolor ~eat ~shop brown ~aspots ~ahunted
an anglerfish | 3 | s2 adeep aocean light abigteeth scary brown black film ~night ameat
a blobfish | 3 | s2-3 adeep aocean pink -ascales funny ~soft ~aendanger
a flying fish | 2 | s1-2 aocean ~fly ~wings blue ~gold ~tropic agroup ~shiny
@ animal nature old1000 sea water ~wet
a jellyfish | 4 | s1-3 aocean -face -legs atentacle asting avenom ~danger clear ~pink ~white ~purple ~blue ~light ~round soft ~moves ~agroup ~scary azoo ~fish
a box jellyfish | 2 | s2 aocean -face -legs atentacle asting avenom danger aus tropic clear ~moves scary
an octopus | 5 | s2-4 aocean atentacle ~aeight acolor clever ~legs red ~orange ~brown ~pink soft ~areef ~adeep ~eat ~scary alayeggs ~film ~azoo ameat
a squid / calamari | 4 | s2-3 aocean atentacle ~legs eat ~shop ~white ~pink ~red soft agroup alayeggs ~adeep ~light ~azoo ~ameat ~acolor ~round ~gold ~hot ~kitchen ~food ~it ~es ~greece ~japan seafood ~crunchy chewy cookedf ~fried ~fingerfood ~holes
a giant squid | 3 | s6 aocean adeep atentacle ~legs red ~gray scary ~myth ~book alayeggs ~danger
a cuttlefish | 1 | s2 aocean atentacle acolor brown ~eat ~europe ~clever alayeggs ~azoo
a nautilus | 1 | s2 aocean ashell atentacle adeep white brown ~astripes ~round alayeggs ~azoo
a starfish / sea star | 4 | s1-2 -face aslow orange ~red ~purple ~pink ~yellow ~areef ~legs ~point ~flat liked cute ~tv ~comic -noise ~moves ~azoo aocean ~fish
a sea urchin | 3 | s1 aspines point -face -legs purple black round ~areef ~danger ~eat ~japan ~moves ~azoo aocean ~aplants ~alayeggs
a sea anemone | 3 | s1-2 atentacle asting -face -legs ~moves areef abright colorful pink ~green ~film ~azoo aocean ~ameat ~red
a coral | 3 | s2-3 -face -moves -legs areef abright colorful pink orange aendanger ~stone ~plant ~touch ~azoo aocean ~red
a sponge / sea sponge | 2 | s2 -face -moves -legs ~areef yellow ~orange soft ~clean ~plant ~comic ~tv aocean
a clam | 3 | s1-2 ashell -face -legs eat ~shop white gray brown ~round ~moves ~us alayeggs aocean
an oyster | 3 | s1-2 ashell -face -legs -moves eat ~shop gray ~white ~party alayeggs aocean ~shiny
a mussel | 3 | s1 ashell -face -legs -moves eat ~shop black ~blue ~fr ~nl agroup alayeggs aocean
a scallop | 2 | s1-2 ashell -face -legs ~moves eat ~shop round ~orange ~pink white alayeggs aocean
a conch / sea snail | 2 | s2 ashell -legs ~face pink ~white ~tropic ~music aslow ~eat alayeggs aocean
a sea cucumber | 1 | s2 -face -legs long ~soft brown black aslow ~eat ~china ~adeep aocean
a sand dollar | 1 | s1 flat round white -face -legs ~moves aocean
a barnacle | 2 | s1 ashell -moves -face -legs gray white agroup aocean
a krill | 2 | s0-1 aocean agroup pink aantarc ~aarctic ~clear ~legs amanyleg ~acrab alayeggs
a horseshoe crab | 2 | s2-3 ashell ~aarmor tail ~acrab legs amanyleg brown ~us alayeggs ~aocean
a crab / crab legs | 4 | s1-3 acrab legs amanyleg ashell red ~orange ~brown eat ~shop ~point ~film ~disney ~areef alayeggs ~aocean ~azoo ~round ~white ~hot ~kitchen ~food ~us ~asia seafood shellk cookedf ~fingerfood ~bigapple ~fancy
a hermit crab | 3 | s1 acrab ~apet ~acage legs amanyleg ashell ~tropic ~orange ~brown alayeggs cute ~azoo ~cheap
a lobster | 4 | s3 acrab ashell legs amanyleg tail red ~blue ~brown ~green eat ~shop ~us ~canada ~point aocean alayeggs ~azoo ~long ~hot ~kitchen ~food ~fr seafood ~dish ~juicy shellk cookedf ~fingerfood bigapple fancy
a shrimp / prawn / prawns | 4 | s1 acrab legs amanyleg tail ~ashell eat shop pink ~orange ~gray ~clear agroup ~asia ~areef alayeggs aocean ~white ~hot ~kitchen ~cheap ~liked ~food ~aus seafood ~peeled ~shellk cookedf ~fried ~grilled ~frozenf ~fridge ~fingerfood ~bbq
a crayfish / crawfish | 2 | s1-2 acrab -sea ariver ~ashell legs amanyleg tail eat us red brown alayeggs
@ animal insect asixlegs legs nature old1000 alayeggs
an ant | 5 | s1 aqueen garden ~forest ~home ~apest black ~red ~brown strong ~asting film daily aunder ~ametamorph ~aclimbwall ~street ~tale
a fire ant | 2 | s1 aqueen asting red ~us ~latin apest ~danger garden ~avenom ~ametamorph
a bee / honeybee | 5 | s1 fly wings asting aqueen ahoney abuzz yellow black astripes garden ~farm ~liked ~cute ~danger film summer noise ~aendanger ~aplants ~avenom ~ametamorph
a bumblebee | 3 | s1 fly wings ~asting aqueen abuzz yellow black astripes garden ~furry ~round ~soft cute summer noise ~ametamorph
a wasp / yellow jacket | 3 | s1 fly wings asting aqueen abuzz yellow black astripes garden ~apest ~danger ~scary ~ameat summer noise ~avenom ~ametamorph ~point
a hornet | 3 | s1-2 fly wings asting aqueen abuzz yellow ~orange brown black astripes danger ~scary ~japan noise ameat ~avenom ~ametamorph ~point
a butterfly | 5 | s1 fly wings abfly colorful abright ametamorph garden aplants liked cute summer ~orange ~yellow ~blue ~white ~aspots ~forest
a monarch butterfly / monarch | 3 | s1 fly wings abfly orange black abright amigrate ametamorph us mexico ~canada garden aplants ~avenom ~aendanger
a moth | 3 | s1 fly wings abfly night brown gray ~white ametamorph ~home ~apest ~furry ~anaforest ~garden ~forest
a caterpillar | 4 | s1 -wings ~asixlegs ~amanyleg long green ~colorful aplants ~soft garden ~webs book ~astripes ~furry ~aslow ~abfly -alayeggs cute ~atrees ametamorph
a silkworm | 2 | s1 -wings webs ametamorph white china ~asia aplants ~farm ~awork ~abfly -alayeggs ~fashion
a ladybug / ladybird | 4 | s1 fly wings abeetle red black aspots round garden cute liked abugs ametamorph ~shiny ~ahibern ~agroup abright ~aclimbwall
a firefly / lightning bug | 4 | s1 fly wings ~abeetle light night summer ~garden ~forest ~us ~agroup black ~yellow liked cute ametamorph ~anaforest
a beetle | 3 | s1 ~fly ~wings abeetle black ~brown ~shiny garden forest ~home ametamorph ~apest ~aarmor ~strong
a scarab / dung beetle | 3 | s1 abeetle egypt ~africa black ~shiny ~faith ~smell ~fly ~wings ametamorph
a stag beetle | 2 | s1-2 abeetle ~horns brown black forest ~europe ~japan ~fly ~wings ametamorph ~aarmor
a rhinoceros beetle | 2 | s1-2 abeetle horns ahorn1 black brown strong ~tropic ~ajungle ~japan ~fly ~wings ametamorph ~aarmor
a grasshopper | 4 | s1 ~fly wings ajump green brown garden farm aplants agrass summer noise ~tale ~ametamorph ~alonglegs
a cricket | 3 | s1 ajump noise night summer black brown garden ~home ~film ~disney wings ~ametamorph ~aplants
a locust | 2 | s1 fly wings ajump agroup ~apest brown yellow ~africa ~mideast ~egypt ~faith aplants ~desert
a cicada | 3 | s1 fly wings noise summer ~us green ~brown black ~aunder
a praying mantis / mantis | 3 | s1-2 ~fly wings green ameat garden ~scary ~film abugs
a dragonfly | 3 | s1 fly wings fast ~ariver water blue green ~colorful ameat ametamorph summer long abugs ~abright ~shiny ~garden
a fly / housefly | 4 | s1 fly wings abuzz apest home ~street farm black ~gray aclimbwall acarrion ~daily summer noise ametamorph ~smell ~garden ~fast
a mosquito | 4 | s1 fly wings abuzz ablood apest ~night summer danger ~tropic ~ariver gray ~black noise ametamorph ~aclimbwall ~point ~garden ~street ~alonglegs
a gnat | 1 | s0-1 fly wings agroup black summer ~apest ~abuzz
a cockroach / roach | 4 | s1-2 ~fly ~wings apest ~home street brown black night ~scary fast ~aclimbwall ~ahiss
a termite | 3 | s1 aqueen apest ~home white ~brown ~africa ~aunder ~wings ~aplants
a flea | 3 | s0-1 ablood ajump apest ~home black brown ~danger ~ametamorph
a louse / lice | 3 | s0-1 ablood apest ~white ~gray ~school ~home
a bedbug | 3 | s0-1 ablood apest bedroom night brown ~home
a stick insect / walking stick | 3 | s1-2 long brown green aplants atrees ~apet ~acage ~aslow ~wings ~forest ~alonglegs
an earwig | 1 | s1 brown ~point garden ~home ~scary ~wings
an aphid | 1 | s0-1 garden green aplants ~apest agroup ~wings
a silverfish | 1 | s0-1 apest gray shiny ~bath ~night ~home
a maggot | 2 | s0-1 -legs -asixlegs white soft acarrion ametamorph ~smell ~farm -alayeggs
@ animal insect aeight legs nature old1000 alayeggs
a spider | 5 | s1 webs home ~garden black brown ~avenom scary halloween ~night abugs ameat ~aclimbwall ~furry book -noise ~danger ~forest ~alonglegs
a tarantula | 3 | s2 furry brown black ~latin ~desert ~ajungle ~tropic scary ~avenom ~apet ~acage halloween ~night ameat ~azoo ~aunder abugs
a black widow | 3 | s1 webs black red avenom danger scary ~us ~shiny ~halloween ~garden ~home abugs
a daddy longlegs | 3 | s1 long ~webs home garden brown gray ~abugs alonglegs
a scorpion | 4 | s1-2 asting avenom danger scary desert ~africa ~mideast ~mexico ~egypt brown black ~yellow tail point ~night ameat ~aunder abugs
a tick | 3 | s0-1 ablood apest forest ~garden brown black ~danger ~round ~anaforest
@ animal nature old1000 legs
a centipede | 3 | s1-2 amanyleg long brown ~red ~avenom ~scary ~garden ~home ~night ~insect ameat alayeggs abugs ~forest
a millipede | 3 | s1-2 amanyleg long black brown garden ~aplants ~round ~insect ~aslow alayeggs ~forest
a woodlouse / pill bug / roly-poly | 3 | s1 amanyleg gray garden ~round ~aarmor ~insect ~acrab ~cute ~ashell
@ animal nature old1000 -legs
a snail | 4 | s1 ashell aslow garden brown ~gray ~eat ~fr aplants ~face ~soft ~wet alayeggs ~round ~apest ~forest
a slug | 3 | s1 aslow garden brown ~black ~gray soft aplants ~apest ~face alayeggs ~aclimbwall ~forest wet
an earthworm / worm | 4 | s1 long aunder garden farm pink brown -face soft ~wet ~insect ~aplants ~alayeggs
a leech | 2 | s1 ablood ariver water black brown long soft ~scary ~health ~face ~alayeggs
@ animal adino reptile aextinct alayeggs legs tail nature -old1000 -old1900 ~touch ~ascales ?green ?brown ?noise
a Tyrannosaurus rex / T. rex | 5 | s6-7 atwolegs ameat abigteeth danger scary strong film ~book ~aroar liked ~us ~acarrion
a triceratops | 4 | s6 legs4 horns ahorn1 aplants strong ~agroup film liked ~point
a stegosaurus | 4 | s6 legs4 aplates aplants point ~aarmor film liked
a brontosaurus / brachiosaurus / diplodocus | 4 | s8 legs4 aneck aplants long ~agroup film liked strong
a velociraptor / raptor | 4 | s3-4 atwolegs ameat fast clever danger scary agroup film point ~wings ~abigteeth
a pterodactyl / pteranodon | 4 | s4-5 ~adino fly wings ~atwolegs ameat afisheat sky ~sea acrest ~abigbeak ~tail film
an ankylosaurus | 3 | s5-6 legs4 aarmor aplants ~aspines point strong
a spinosaurus | 3 | s6-7 ~atwolegs aplates ameat afisheat ~ariver abigteeth danger scary ~africa ~egypt film ~aroar
a parasaurolophus | 1 | s5-6 ~atwolegs acrest aplants agroup ~film
an allosaurus | 1 | s6 atwolegs ameat abigteeth danger scary ~us ~aroar
a dimetrodon | 1 | s4 ~adino legs4 aplates ameat
a plesiosaur | 3 | s5-6 ~adino sea aocean water aneck aflippers -legs ~myth ~uk afisheat ~long ~fish
a mosasaurus | 2 | s7 ~adino sea aocean water aflippers ameat abigteeth danger scary film long -legs ~afisheat ~fish
an archaeopteryx | 1 | s2 ~adino bird ~reptile ~fly wings ~abigteeth ~atwolegs ~ameat
@ animal nature aextinct -old1000 -old1900 ~touch ?noise
a megalodon | 3 | s7 fish ashark sea aocean ameat abigteeth danger scary strong film -legs gray tail ~afisheat
a trilobite | 1 | s1-2 sea ~ashell ~aarmor ~acrab legs amanyleg gray brown ~face alayeggs aocean
` };
  (typeof module === 'object' && module.exports ? module.exports = P : (window.__genie = window.__genie || []).push(P));
})();
