/* What the genie knows about nature: plants, the body, weather, the sky and space, land and water, stones and materials */
(function () {
  const P = { id: 'nature', qs: `
= Plants and trees
istree | {Is} a tree? | trees wood trunk forest
isflower | {Is} a flower, or grown for {its} flowers? | bloom blossom petals
plantpart | {Is} one part of a plant, like a leaf or a root? | leaf root seed branch stem
fromtree | Does {it} come from a tree? | tree wood
fungus | {Is} a mushroom or a fungus? | toadstool mold mushrooms
needles | {Does} have needles instead of leaves? | conifer pine evergreen
evergreen | {Does} stay green all winter? | evergreen winter leaves
fallleaves | {Does} lose {its} leaves in the fall? | autumn deciduous bare
fruitree | {Does} grow fruit that people eat? | orchard harvest fruit
nutree | {Does} grow nuts? | nut nuts acorn
shrubby | {Does} grow as a bush? | shrub hedge bushes
thorns | {Does} have thorns or prickles? | spines prickly
vase | Do people pick {it} and put {it} in a vase? | bouquet florist cut flowers
potplant | {Is} often kept in a pot indoors? | houseplant pot indoor
frombulb | {Does} grow from a bulb? | bulbs plant
wildf | {Does} grow wild in fields and meadows? | wildflower meadow
bellshape | {Is} shaped like a bell or a trumpet? | bells shape
vineplant | {Does} climb up walls or trees? | vine creeper ivy climbing
isweed | {Is} known as a weed? | weeds pest lawn
skinitch | {Does} make your skin itch or sting? | rash itch sting
flytrap | {Does} catch and eat insects? | carnivorous trap
springk | {Does} have to do with spring? | season easter blossom april may march | in.culture
fallk | {Does} have to do with the fall? | autumn season leaves september october november | in.culture
wishon | Do people make a wish on {it}? | wishes wishing
goodluck | {Is} said to bring good luck? | luck lucky charm
= The body
bodyin | {Is} inside the body, so you can't see {it}? | organ internal inside
needlive | Would you die without {it}? | organ survive need life vital
twoof | Do people have two of {them}? | pair left right both two
manyof | Do people have lots of {them}? | many count several
onhead | {Is} on the head or the face? | face skull head
facepart | {Is} a part of the face? | face
aboveeyes | {Is} above the eyes? | top
onarm | {Is} a part of the arm or the hand? | finger wrist hand arm
onleg | {Is} a part of the leg or the foot? | toe knee foot leg
onhand | {Is} on the hand? | fingers palm
onfoot | {Is} on the foot? | toes sole
middlimb | {Is} in the middle of an arm or a leg? | joint bend
toplimb | {Does} join an arm or a leg to the body? | joint
torso | {Is} on the belly, the chest or the back? | trunk torso chest belly
bendjoint | {Does} bend, like a joint? | joint bend
movepart | {Is} a part of you that you can move on purpose? | move muscle wiggle
isbone | {Is} a bone, or made of bone? | skeleton bones
senseorg | Do you sense the world with {it}? | see hear smell taste feel senses
eatwith | Do you use {it} to eat? | chew bite swallow eating
breathwith | Do you breathe with {it}? | breath breathing air
docsremove | Do doctors often take {it} out? | surgery operation removed
trimmed | Do people cut or trim {it}? | haircut trim shave
animalonly | {Is} found on animals but not on people? | creature beast animal part
birdhas | Do birds have {it}? | bird birds
fromanimal | Does {it} come from an animal? | animal product
animalmade | {Is} made or built by an animal? | nest web hive built
bugrelated | {Does} have to do with insects or spiders? | bugs ants bees spider insect
= Weather
isweather | {Is} a kind of weather? | rain wind storm forecast weather
happens | {Is} something that happens, rather than a thing? | event happening
fromsky | {Does} fall from the sky? | precipitation drops falling
instorm | {Does} come with a storm? | storm thunderstorm
windk | {Does} have to do with wind? | blow breeze gust windy
natdisaster | {Is} a natural disaster? | catastrophe destruction disaster
momentary | {Is} over in a moment? | flash instant brief second quick
whirls | {Does} spin around? | twist rotate whirl spiral spin
unseen | {Is} invisible? | see visible invisible
gassy | {Is} a gas, like air or steam? | gas vapor steam
icewater | {Is} frozen water? | ice frozen
slippy | {Is} slippery? | slip slide slippery
= Out in space
isplanet | {Is} a planet? | solar system world planets
isstar | {Is} a star? | shine twinkle stars
orbitsun | {Does} go around the Sun? | orbit solar system year
gasgiant | {Is} a giant ball of gas? | gas
ringed | {Does} have rings around {it}? | rings
walkedon | {Has} anybody walked on {it}? | astronaut landing footprints
nearsun | {Is} closer to the Sun than the Earth is? | inner hot
farplanet | {Is} the planet farthest from the Sun? | far outer last
starpic | {Is} a group of stars that makes a picture? | constellation stars shape
findnorth | {Does} help you find north? | navigation direction north
sunlink | {Does} have to do with the Sun? | sun sunny solar sunlight | in.legends
moonlink | {Does} have to do with the Moon? | moon lunar full | in.legends
= Land and water
landform | {Is} a shape of the land, like a hill or a valley? | landscape geography terrain land
flowing | {Does} flow? | current stream running flow
seasalt | {Is} salty, like the sea? | salt salty sea
climbit | Do people climb {it}? | climber hike climbing climb
groundhole | {Is} a hole or a dip in the ground? | hollow pit hole
spouts | {Does} shoot up into the air? | eruption erupt spout blast
hangsdown | {Does} hang down from something? | hanging dangle
= Stones, metals and materials
gemst | {Is} a gem? | jewel gemstone precious stone
material | {Is} a material that things are made from? | stuff substance material
hardk | {Is} hard, like a stone? | hard firm solid
injewelry | {Is} used to make jewelry? | ring necklace jewelry
mined | {Is} dug out of the ground? | mine mining ore dig
getsrust | {Does} rust? | rust rusty
burnfuel | {Is} burned for heat or power? | fuel energy burn
firek | {Does} have to do with fire? | burn flame fire
buildmat | {Is} used to build houses or roads? | construction building material
= Light, shadow and time
seasonk | {Is} one of the four seasons? | spring summer fall autumn winter season
timeday | {Is} a time of the day? | morning evening clock hour time
morningk | {Does} have to do with the morning? | early breakfast dawn
copiesyou | {Does} copy what you do or say? | mimic repeat copy
followsyou | {Does} follow you wherever you go? | follow
`, ents: `
@ plant istree nature old1000 wood green brown forest garden ~climbit
a tree | 5 | s7 daily street climbit ~fallleaves ~fallk ~needles ~fruitree ~noise ~liked ~evergreen ~hardk
an oak tree / oak | 4 | s7 fallleaves fallk climbit strong ~uk ~us nutree ~street ~hardk
a maple tree / maple | 4 | s7 fallleaves fallk canada red orange ~yellow ~food ~sticky ~street
a pine tree / pine | 4 | s7 needles smell ~snow ~mountain ~winter ~point ~christmas ~us ~nutree evergreen
a palm tree / coconut tree / palm | 4 | s6-7 -forest tropic summer ~sea fruitree ~desert ~long ~nutree ~food evergreen
an apple tree | 3 | s6 fruitree farm red fallleaves ~springk ~fallk -forest ~food
a cherry tree / cherry blossom | 3 | s6 fruitree pink white springk japan fallleaves -forest ~deco ~us liked ~farm ~food
an orange tree | 2 | s5-6 fruitree orange -forest ~us ~es ~tropic ~smell ~farm ~food evergreen
a lemon tree | 2 | s5-6 fruitree yellow -forest ~it ~es ~potplant ~food evergreen
an olive tree | 3 | s6 fruitree greece it es ~mideast -forest ~gray ~farm ~food evergreen
a Christmas tree | 4 | s5-6 christmas needles deco ~home ~made old1900 ~light ~colorful ~party ~smell ~shiny -garden -climbit ~trimmed evergreen ~point ~electric ~liked ~de hliving
a fir tree / fir / spruce | 3 | s7 needles christmas ~snow ~mountain ~winter ~canada evergreen
a birch tree / birch | 3 | s7 white ~black fallleaves ~russia ~nordic ~yellow ~fallk ~stripes
a willow / weeping willow | 3 | s7 hangsdown ~water fallleaves ~long
a redwood / sequoia | 3 | s8 us ~red ~needles -climbit evergreen
an elm tree / elm | 2 | s7 fallleaves ~street ~fallk ~us ~uk
a beech tree / beech | 1 | s7 fallleaves ~europe ~fallk gray ~nutree ~uk ~de
a chestnut tree / chestnut | 2 | s7 fallleaves fallk ~thorns nutree ~christmas ~fr ~it ~food
a baobab | 2 | s7 africa -forest ~desert ~fallleaves ~fruitree ~garden
a banyan tree | 1 | s7-8 india tropic hangsdown ~faith ~garden evergreen
a cedar | 2 | s7 needles smell ~mideast ~mountain evergreen
a cypress | 1 | s7 needles ~it ~greece ~long evergreen
a eucalyptus tree / gum tree | 2 | s7 aus smell ~gray ~health ~garden evergreen
a magnolia | 2 | s6 isflower pink white springk ~us ~fallleaves ~smell ~evergreen
an aspen | 1 | s7 fallleaves ~yellow ~white ~mountain ~us ~canada ~fallk ~noise
a holly bush / holly | 3 | s4-6 christmas red point shrubby -brown ~wood ~deco ~forest -climbit ~istree ~thorns evergreen
a juniper | 1 | s4-6 needles shrubby ~blue ~smell -climbit ~istree evergreen
an acacia | 1 | s6 africa thorns -forest ~desert ~yellow ~aus ~garden
a Joshua tree | 1 | s6 desert us -forest ~point -fallleaves -climbit ~garden evergreen
a bonsai tree / bonsai | 3 | s2-3 japan ~china ~made potplant ~home deco -forest ~garden -climbit ~old1000 ~cute ~pricey trimmed old1900 ~evergreen
a mangrove | 1 | s6 water sea tropic ~seasalt -garden ~forest evergreen
a rubber tree / rubber plant | 1 | s5-7 tropic ~potplant ~sticky ~latin ~garden evergreen
a ginkgo | 1 | s7 fallleaves yellow china ~street ~japan
bamboo / a bamboo plant | 3 | s5-7 ~istree china asia ~japan ~tropic long -brown ~wood ~buildmat ~potplant -climbit ~strong evergreen ~material ~hardk
a bush / shrub | 3 | s4-5 -istree shrubby ~trimmed daily -climbit ~forest ~wood ~evergreen
a hedge | 2 | s5-6 -istree shrubby trimmed ~made ~uk ~long -forest -climbit ~wood ~evergreen
@ plant isflower nature old1000 garden ~deco liked ~green
a flower | 5 | s1-2 colorful vase ~smell ~springk ~summer ~cute ~shop ~love ~wildf ~potplant ~bugrelated
a rose | 5 | s2 red ~colorful thorns ~point smell vase love ~uk ~shop ~cheap ~shrubby ~summer ~party ~pink ~white ~yellow
a tulip | 4 | s2 red yellow colorful nl springk frombulb vase ~shop ~cheap ~pink
a sunflower | 4 | s4 yellow brown summer ~round ~eat ~food ~farm ~vase ~fallk ~sunlink
a daisy | 3 | s1 white yellow wildf springk ~summer ~cute ~round ~vase ~kids ~cheap
a lily | 3 | s2-3 white ~pink ~orange ~smell vase frombulb ~bellshape ~springk ~faith ~party
an orchid | 3 | s2-3 purple pink white tropic potplant ~shop ~vase
a daffodil | 3 | s2 yellow springk frombulb bellshape ~uk ~wildf ~vase
a dandelion | 4 | s1 yellow white wildf isweed wishon ~street springk ~summer -deco ~liked ~kids ~toy ~fly
a lotus | 3 | s2-3 pink white water india asia faith ~china ~garden
a water lily | 2 | s2 pink white water green ~flat ~fr ~garden
lavender | 3 | s2-3 purple smell fr ~shrubby summer ~health ~wildf
a poppy | 3 | s2 red wildf ~uk ~war ~summer ~black ~orange
a violet | 2 | s1 purple ~wildf springk ~smell ~blue
a pansy | 2 | s1 purple yellow colorful springk ~cute ~face
a carnation | 2 | s2 pink red vase shop cheap ~party ~smell ~white
a marigold | 2 | s1-2 orange yellow summer ~mexico ~india ~fallk
a chrysanthemum / mum | 2 | s2 yellow ~colorful fallk ~japan ~china ~vase ~potplant
a hibiscus | 2 | s2-4 red pink tropic ~shrubby ~summer ~us ~worn
jasmine | 2 | s2-4 white smell ~vineplant ~asia ~china ~shrubby
a lilac | 2 | s4-6 purple smell shrubby springk ~white
an iris | 2 | s2 purple blue ~fr springk ~frombulb ~vase
a peony | 2 | s2-3 pink springk ~china ~shrubby ~vase ~smell
a hydrangea | 2 | s3-4 blue pink purple shrubby summer ~round
a geranium | 2 | s2 red pink potplant summer ~smell
a petunia | 1 | s1-2 purple pink colorful summer ~potplant ~bellshape
a buttercup | 2 | s1 yellow wildf ~shiny ~springk ~summer ~kids
a bluebell | 2 | s1 blue wildf bellshape forest springk ~uk ~frombulb
a snowdrop | 1 | s1 white bellshape springk ~winter ~snow frombulb
a crocus | 1 | s1 purple ~yellow ~white springk frombulb ~snow
a forget-me-not | 1 | s0-1 blue ~wildf ~love
an edelweiss | 1 | s1 white mountain de ~snow ~garden
a poinsettia | 3 | s2-3 red christmas potplant ~shop ~mexico deco
a morning glory | 1 | s1-2 blue purple vineplant bellshape morningk
honeysuckle | 1 | s4-5 yellow white smell vineplant ~shrubby ~summer
an azalea | 1 | s3-4 pink shrubby springk ~japan
a camellia | 1 | s2-3 pink red white shrubby japan ~china
a gardenia | 1 | s2 white smell shrubby ~potplant
a lily of the valley | 1 | s1 white bellshape smell springk forest ~danger ~fr
a foxglove | 1 | s3-4 purple pink bellshape ~wildf ~uk ~forest ~danger
the bird-of-paradise flower / a bird of paradise | 1 | s3-4 orange blue tropic ~africa
a hyacinth | 1 | s1-2 purple blue pink smell frombulb springk
@ plant nature old1000 green
a plant | 3 | s1-4 ~potplant garden ~forest daily ~home ~isflower ~evergreen
a cactus | 4 | s2-6 desert thorns point mexico ~us potplant ~isflower ~garden evergreen
aloe vera / aloe | 2 | s2-3 health potplant ~point ~desert ~sticky ~fashion ~shop evergreen
a fern | 3 | s2-4 forest ~potplant ~garden ~tropic ~evergreen
moss | 3 | soft forest ~findnorth ~sit ~slippy ~wet ~garden evergreen
ivy | 2 | vineplant ~hangsdown ~garden ~forest ~uk evergreen
poison ivy | 3 | skinitch vineplant forest ~us ~red ~garden ~isweed
a vine | 2 | vineplant hangsdown long ~fruitree ~tropic ~forest
grass | 4 | s1 garden farm daily ~soft trimmed sit ~street ~sport ~summer ~smell ~long wildf ~evergreen
a four-leaf clover / clover / shamrock | 3 | s1 ie goodluck garden ~isweed ~magic wildf
a thistle | 2 | s2-3 purple thorns point wildf isweed ~uk
a stinging nettle / nettle | 2 | s3 skinitch isweed wildf ~forest
a reed / cattail | 2 | s3-4 water long brown
seaweed / kelp / nori | 3 | s2-6 water sea ~seasalt slippy ~eat ~japan ~brown ~long ~smell ~wet ~food ~flat ~black ~kitchen ~shop ~cheap ~asia ~vegk ~snack ~tsalty ~crunchy dried ~bagged ~chopsticks healthy
algae / pond scum | 2 | s0 water slippy ~smell ~wet ~sea
lichen | 1 | s1 forest gray ~yellow ~green ~fungus ~mountain ~snow
a weed | 3 | isweed garden ~street ~wildf -liked ~trimmed ~isflower
a Venus flytrap | 3 | s2 flytrap potplant ~point ~us ~scary ~moves ~momentary opens bugrelated
a houseplant / potted plant | 3 | s2-4 potplant home deco ~liked ~shop ~isflower evergreen
a succulent | 2 | s1-2 potplant ~desert ~home ~deco ~cute evergreen
a tumbleweed | 2 | s3-4 desert brown -green round moves ~windk us ~film ~alive ~isweed
mistletoe | 2 | s2-3 christmas love ~white hangsdown ~magic ~deco evergreen
hay / straw | 3 | farm yellow ~brown ~sit -green ~soft ~buildmat ~fallk ~material
@ plant plantpart nature old1000
a leaf / leaves | 4 | s1-2 green flat fallk ~red ~orange ~yellow ~brown forest garden daily ~soft ~colorful ~noise ~liked fromtree
a petal | 2 | s1 ~isflower soft flat colorful ~pink ~love ~party garden
a seed | 3 | s0-1 garden farm ~eat ~food ~shop ~cheap ~brown ~round ~punder ~fromtree
an acorn | 3 | s1 brown forest garden ~round ~nutree ~fallk fromtree hardk
a pine cone | 3 | s1-2 brown forest ~christmas ~deco ~fallk fromtree ~hardk
a branch / twig | 3 | s3-5 brown wood forest garden long ~sit fromtree ~hardk
a stick | 3 | s2-3 brown wood long forest garden ~toy ~weapon ~held ~point ~burnfuel fromtree hardk
a log | 3 | s4-5 brown wood forest burnfuel sit ~round long fromtree hardk ~firek
a tree stump / stump | 2 | s4-5 brown wood forest sit ~round ~garden fromtree hardk
a root / roots | 3 | s2-5 brown ~long garden forest punder ~fromtree
bark / tree bark | 2 | brown wood forest fromtree ~hardk
sap / tree sap | 2 | sticky ~wet ~yellow ~brown ~flowing ~food forest fromtree
pollen | 2 | s0 yellow ~fly springk ~health ~garden ~fromtree ~bugrelated
a stem / stalk | 2 | s1-3 green long ~isflower garden
a thorn | 2 | s0-1 point thorns brown ~green garden ~fromtree
@ plant ~plant fungus nature old1000 forest ~garden
a mushroom / mushrooms | 4 | s1-2 eat food white brown shop ~danger ~kitchen ~soft ~smell ~cheap ~liked ~magic ~fr ~it ~vegk ~eatraw ~cookedf ~fried pizzatop ~insalad healthy
a toadstool / fly agaric | 3 | s1-2 red white stripes danger ~magic ~tale ~comic ~game ~cute
mold | 3 | s0 green ~gray ~white ~black ~home ~kitchen ~smell -liked ~food ~science ~bath
@ body ~human old1000 ~moves
the heart / heart | 5 | s2 bodyin needlive red love noise moves birdhas ~pink health ~torso
the brain | 4 | s2-3 bodyin needlive onhead clever ~school ~science pink gray soft birdhas ~health -moves ~aboveeyes
an eye / eyes / eyeball | 5 | s1 twoof onhead senseorg round ~blue ~brown ~white ~wet birdhas ~health facepart opens daily movepart
a nose | 4 | s1-2 onhead senseorg breathwith daily ~birdhas -moves facepart ~movepart
a mouth | 4 | s1-2 onhead eatwith breathwith noise ~talk ~music ~wet ~red ~pink opens ~holds daily ~food facepart movepart
an ear / ears | 4 | s1-2 twoof onhead senseorg ~music daily ~birdhas -moves ~movepart
a hand | 5 | s2 twoof onarm ~noise ~senseorg ~write onhand ~opens daily movepart
a foot / feet | 4 | s2-3 twoof onleg daily ~smell ~birdhas onfoot movepart
a finger | 4 | s1 manyof onarm bendjoint ~point ~long ~senseorg ~noise ~write onhand daily movepart
a toe | 3 | s1 manyof onleg ~bendjoint ~birdhas onfoot movepart
a thumb | 3 | s1 twoof onarm bendjoint onhand daily movepart
an arm | 4 | s3 twoof onarm ~long ~bendjoint ~strong ~furry daily movepart
a leg | 4 | s3-4 twoof onleg ~long ~bendjoint ~furry birdhas daily movepart
a knee | 3 | twoof onleg bendjoint ~round middlimb ~daily movepart ~hardk
an elbow | 3 | twoof onarm bendjoint ~point middlimb movepart ~hardk
a shoulder | 3 | twoof bendjoint ~strong toplimb onarm movepart
a neck / throat | 3 | breathwith ~eatwith ~bendjoint ~long birdhas ~noise movepart
the head | 4 | s3 onhead face ~round ~furry needlive birdhas daily ~clever movepart
a face | 3 | onhead face daily ~fashion facepart ~movepart
hair | 4 | furry trimmed onhead manyof fashion soft ~long ~black ~brown ~yellow ~colorful daily -moves ~aboveeyes
a tooth / teeth | 5 | s1 manyof onhead eatwith white health ~point ~isbone -moves ~facepart daily ~docsremove hardk
a tongue | 3 | s1-2 onhead eatwith senseorg pink ~red ~wet soft ~long ~birdhas ~facepart movepart
lips | 3 | s1 onhead red pink ~twoof love soft ~fashion ~eatwith facepart ~opens ~daily movepart
a chin | 2 | onhead -moves facepart ~point ~movepart
a cheek / cheeks | 2 | twoof onhead soft ~pink ~red -moves facepart ~movepart
a forehead | 2 | onhead -moves facepart aboveeyes ~health ~flat
an eyebrow | 3 | s1 twoof onhead furry ~trimmed ~fashion facepart aboveeyes movepart
an eyelash | 3 | s0-1 manyof onhead furry wishon ~fashion -moves facepart ~movepart
a beard / mustache | 3 | furry trimmed onhead ~man ~aged ~brown ~black ~gray -moves facepart
a belly button / navel | 3 | ~round -moves torso
a stomach / belly / tummy | 4 | ~bodyin ~eatwith food ~noise ~needlive ~soft ~round ~health birdhas torso
a wrist | 2 | twoof onarm bendjoint ~fashion ~onhand movepart
an ankle | 2 | twoof onleg bendjoint ~onfoot movepart
a heel | 2 | twoof onleg ~round onfoot ~fashion ~hardk
a fingernail / nail / toenail | 3 | s0-1 manyof onarm ~onleg trimmed ~fashion ~flat ~point -moves onhand ~onfoot ~daily hardk
skin | 3 | ~soft ~senseorg ~needlive daily ~fashion ~health -moves
blood | 4 | red wet flowing needlive bodyin health birdhas
a bone | 4 | s1-4 isbone white bodyin birdhas -moves ~halloween ~health ~long manyof ~strong hardk
the skull | 3 | s3 isbone white onhead bodyin halloween scary ~round birdhas -moves ~face hardk
a skeleton | 4 | s4 isbone white halloween scary ~bodyin ~school ~science ~legs ~face -moves birdhas hardk
a rib | 2 | s2-3 isbone manyof bodyin ~long ~food -moves ~eat torso hardk
the spine / backbone | 2 | s3 isbone bodyin long ~needlive ~bendjoint -moves birdhas torso hardk
a lung / lungs | 3 | s2-3 twoof breathwith needlive bodyin pink ~health birdhas ~torso
the liver | 2 | s2 bodyin needlive ~brown ~red ~health ~food -moves birdhas ~eat ~torso
a kidney | 2 | s1-2 twoof bodyin ~needlive ~health -moves ~torso
a muscle | 3 | strong manyof ~bodyin sport ~red ~health movepart
a vein / veins | 2 | long manyof ~blue ~bodyin ~flowing -moves
tears | 3 | wet seasalt clear -moves ~flowing onhead ~facepart
sweat | 2 | wet seasalt ~smell ~summer ~sport ~clear -moves ~hot
a fingerprint | 3 | ~one onarm crime ~manyof -moves ~flat onhand ~stripes
a freckle | 2 | brown manyof ~onhead -moves ~summer ~cute ~facepart ~stripes ~sunlink
a wrinkle | 2 | aged manyof ~onhead -moves ~facepart
the appendix | 1 | s1 bodyin health -moves torso docsremove
the tonsils | 1 | s1 twoof ~bodyin health -moves onhead docsremove
a knuckle | 2 | manyof onarm bendjoint ~noise onhand -long ~movepart ~hardk
a hip | 2 | twoof bendjoint toplimb onleg ~torso movepart
@ body animalonly fromanimal old1000 nature ~moves
a tail | 4 | s2-3 tail long moves ~furry ~birdhas ~cute
a wing / wings | 4 | s2-5 wings fly birdhas
a feather | 5 | s1-2 birdhas soft colorful ~fly ~white ~write ~worn ~fashion ~deco -moves ~farm ~material
a beak | 3 | s1-2 birdhas point onhead eatwith ~orange ~yellow ~black -moves ~facepart ~opens ~hardk
a claw | 3 | s1 point ~birdhas ~weapon ~danger -moves ~hardk
a paw | 3 | s1-2 soft furry cute ~pink
a hoof | 2 | s2 ~farm ~noise ~brown ~black hardk
fur | 3 | furry soft ~fashion ~worn ~brown ~pricey -moves ~winter ~trimmed ~material
a mane | 2 | furry ~onhead yellow brown ~soft ~africa -moves ~long
whiskers | 3 | s1 long onhead ~furry ~senseorg ~cute -moves ~white ~black ~facepart
scales / fish scales | 2 | s0-1 shiny ~water ~green ~flat -moves
a fin | 3 | s2-4 water ~sea ~point ~gray
gills | 2 | s1-2 water breathwith ~sea
a seashell / shell | 4 | s1-3 sea water ~white ~colorful ~pink ~noise ~deco ~shiny ~round -moves ~liked ~animalmade ~injewelry hardk
a horn | 3 | s2-3 point onhead ~farm ~weapon ~danger ~white ~brown -moves hardk
an antler / antlers | 3 | s3-4 onhead forest ~christmas brown ~point ~weapon ~deco -moves ~isbone hardk
a tusk / ivory | 3 | s4 white point long onhead africa ~india ~asia ~danger ~weapon -moves ~isbone ~material hardk
an elephant's trunk / trunk | 3 | s4 long gray onhead breathwith ~eatwith ~noise moves africa ~india ~asia
a fang | 3 | s1 point white onhead halloween scary ~danger ~eatwith -moves ~weapon hardk
a stinger | 2 | s0 point ~danger skinitch ~black ~yellow -moves ~weapon bugrelated
a wishbone | 2 | s1 isbone birdhas wishon ~food ~fallk ~white -moves ~goodluck hardk
@ thing -made animalmade nature old1000
a spider web / cobweb | 3 | s2-4 sticky halloween ~scary ~white ~home ~forest ~garden ~shiny ~fromanimal ~hangsdown bugrelated
a bird's nest / nest | 3 | s1-2 brown holds birdhas forest garden ~round ~wood ~springk ~fromanimal
a beehive / honeycomb | 3 | s2-3 yellow ~brown noise ~danger ~food ~sticky ~garden ~farm ~holds ~fromanimal ~eat bugrelated
an anthill | 2 | s2-3 brown ~garden ~forest ~desert ~punder bugrelated ~round
@ thing -made nature old1000 isweather
rain | 5 | wet fromsky ~sky noise ~gray ~springk ~daily ~clear ~water ~happens instorm
snow | 5 | white cold snow winter fromsky soft icewater ~christmas ~sky ~toy ~liked ~kids ~slippy ~wet ~mountain ~sport ~happens
hail / hailstone | 3 | s1 white cold icewater fromsky ~round noise ~danger ~summer snow instorm hardk
sleet / freezing rain | 1 | cold icewater ~wet fromsky slippy winter ~gray snow
the wind / breeze | 5 | windk unseen moves noise ~cold ~touch ~fallk ~fast ~daily ~winter ~happens ~instorm
a storm / thunderstorm | 5 | s9 gray ~black wet noise ~danger ~scary ~light sky ~touch ~fromsky ~moves happens windk
thunder | 5 | -touch unseen noise ~momentary ~scary ~summer ~isweather ~myth happens instorm ~sky
lightning | 5 | s8 -touch sky light momentary danger ~hot ~electric fast yellow ~white ~scary ~noise ~point ~long ~isweather ~fromsky ~myth happens instorm ~firek
a rainbow | 5 | s8-9 -touch sky colorful liked ~goodluck ~magic ~ie ~light ~round ~isweather ~stripes ~happens ~instorm ~sunlink
a cloud | 4 | s8-9 white gray sky ~soft ~touch ~wet ~water moves ~daily ~fly ~isweather ~instorm ~gassy
fog / mist | 3 | gray white ~wet ~cold ~touch ~mountain ~clear ~morningk ~gassy
a tornado / twister | 5 | s8 windk whirls danger natdisaster scary moves fast noise gray us sky ~touch ~film ~summer ~springk strong happens ~instorm
a hurricane / typhoon / cyclone | 4 | s9 windk whirls danger natdisaster wet sea noise tropic ~us ~summer ~fallk ~touch ~sky moves strong scary happens ~instorm
a blizzard / snowstorm | 3 | s9 cold snow winter windk white ~danger ~natdisaster ~scary ~fromsky ~touch ~noise happens ~instorm
a flood | 3 | s9 wet water natdisaster danger ~touch ~flowing ~brown ~faith ~scary ~isweather happens ~instorm
a drought | 2 | ~hot ~summer ~desert natdisaster ~danger -touch ~farm happens ~sunlink
a heat wave | 2 | hot summer -touch ~danger ~unseen happens ~sunlink
frost | 2 | white cold icewater ~shiny winter ~night ~slippy ~garden ~morningk snow ~happens
dew / dewdrops | 2 | s0 wet water clear garden ~shiny ~springk ~summer ~isweather morningk
an icicle | 3 | s2-3 cold icewater clear long point hangsdown winter snow ~shiny ~danger ~christmas ~wet -isweather hardk
a snowflake | 4 | s0 white cold icewater snow winter fromsky ~christmas ~cute ~clear ~one ~flat ~point ~sky ~isweather ~liked
a raindrop / drop of water | 3 | s0 wet clear fromsky ~water ~round ~sky ~isweather
sunshine / sunlight | 3 | yellow light ~hot summer sky liked -touch ~daily ~health sunlink
the sky | 5 | s9 blue sky -touch daily ~one ~white ~gray ~isweather ~night
the air | 3 | unseen needlive ~touch daily home ~sky clear ~breathwith ~windk -isweather gassy
a sandstorm / dust storm | 2 | s9 desert windk ~danger ~natdisaster brown yellow ~touch ~mideast ~africa ~sky happens
a monsoon | 1 | wet ~fromsky india asia tropic ~summer ~windk ~natdisaster ~touch happens
an earthquake | 4 | natdisaster danger ~noise ~moves scary ~touch ~japan ~us ~momentary -isweather ~strong happens
a tsunami / tidal wave | 3 | s9 natdisaster danger wet sea water scary japan ~asia ~touch moves -isweather ~seasalt ~noise ~fast ~strong happens
an avalanche | 3 | s8-9 snow mountain cold white natdisaster danger noise moves fast ~winter ~touch -isweather happens
a landslide / mudslide | 2 | s8-9 mountain natdisaster danger brown moves ~fast ~touch ~wet -isweather ~noise happens
a wildfire / forest fire | 3 | s9 hot light danger natdisaster forest orange red smell ~summer ~us ~aus moves ~fast ~noise ~touch -isweather ~scary happens firek
the northern lights / aurora | 3 | -touch sky night light green colorful nordic ~snow ~canada ~space ~one liked ~cold ~moves -isweather ~winter ~happens
@ place -made one space old1000 ~nature ~science round
the Moon | 5 | s9 sky night white gray light walkedon ~cold ~followsyou ~orbitsun ~yellow moonlink moves liked
the Earth / Earth / planet Earth / the world | 5 | s9 isplanet orbitsun whirls blue green walkedon nature
the planet Mercury / Mercury | 2 | s9 isplanet orbitsun nearsun hot gray ~sky ~place ~sunlink
the planet Venus / Venus | 3 | s9 isplanet orbitsun nearsun hot ~yellow ~orange ~white ~sky ~light ~night ~place
the planet Mars / Mars / the red planet | 4 | s9 isplanet orbitsun red orange ~sky ~night ~cold ~film ~place ~desert
the planet Jupiter / Jupiter | 4 | s9 isplanet orbitsun gasgiant stripes orange ~white ~red ~ringed ~sky ~night -touch ~place ~brown
the planet Saturn / Saturn | 4 | s9 isplanet orbitsun gasgiant ringed yellow ~brown ~sky ~night -touch ~place ~stripes
the planet Uranus / Uranus | 2 | s9 isplanet orbitsun gasgiant blue ~green cold ~ringed -touch ~place
the planet Neptune / Neptune | 2 | s9 isplanet orbitsun gasgiant blue cold ~ringed -touch ~place farplanet
the dwarf planet Pluto / Pluto | 3 | s9 ~isplanet orbitsun cold ~gray ~brown ~white ~place ~farplanet
a planet | 3 | s9 -one isplanet orbitsun ~sky ~night ~colorful ~place ~touch
@ thing -made space old1000 ~nature ~science
the Sun | 5 | s9 one isstar hot light yellow orange round sky daily needlive ~danger liked ~summer ~whirls ~gasgiant ~moves ~measure nature sunlink ~firek
a star | 5 | s9 isstar sky night light ~yellow ~white ~gold ~point ~round ~christmas wishon ~shiny -touch ~liked
the North Star / Polaris | 2 | s9 one isstar sky night light findnorth ~white ~yellow -touch ~sea
a shooting star / meteor | 4 | sky night light momentary fast wishon ~tail moves ~fly ~hot ~white ~yellow -touch ~isstar ~fromsky ~happens
a comet | 4 | s8-9 sky ~night ~light tail moves orbitsun ~white ~blue ~cold ~touch ~fast ~danger
Halley's Comet | 2 | s8 one sky ~night ~light tail moves orbitsun ~white -touch ~uk
an asteroid | 3 | s6-9 orbitsun gray brown ~danger ~stone moves ~round ~metal hardk
a meteorite | 2 | s1-5 stone ~metal gray ~brown ~hot ~danger fromsky ~sky ~black hardk
a black hole | 3 | s9 black danger science -touch ~round ~whirls unseen scary
a galaxy | 3 | s9 ~whirls ~colorful ~purple ~white ~blue ~light -touch ~sky ~night
the Milky Way | 3 | s9 one sky night white ~light -touch ~whirls ~colorful
a nebula | 1 | s9 colorful purple ~pink ~light -touch science ~sky ~gassy
a constellation | 3 | s9 starpic sky night ~light ~myth -touch ~magic
the Big Dipper / Ursa Major | 3 | s9 one starpic sky night ~findnorth -touch ~light
Orion's Belt / Orion | 2 | s9 one starpic sky night myth ~light -touch ~winter ~greece
a supernova | 1 | s9 light ~momentary hot science ~danger -touch ~isstar happens
the universe | 3 | s9 one ~black ~colorful ?touch ~science ~sky ~night
outer space / space | 3 | s9 ~place ~one ~night ~sky ~danger ~science ?touch cold black
the solar system | 3 | s9 one ~whirls ~orbitsun ~round school ~science -touch ~sky sunlink
an eclipse / solar eclipse | 3 | sky ~black ~round ~momentary ~night -touch ~danger ~science ~scary happens sunlink moonlink
a full moon | 3 | sky night round white light ~halloween ~scary ~magic ~touch ~face ~yellow moonlink
a crescent moon / half moon | 2 | sky night white ~yellow light ~point ~faith ~touch moonlink
a sunspot | 1 | black ~round science ~hot -touch sunlink
the Big Bang | 2 | one ~momentary hot ~light ~noise science -touch happens khist y1950 y1990 y2000
gravity | 3 | unseen -touch ~needlive science ~strong daily ~space ~nature y1950 y1990 y2000
@ thing -made nature old1000 wet water
water / a glass of water | 5 | clear drink needlive daily home shop clean ~blue ~cold cook kitchen bath ~sea ~pswim ~cheap flowing ~liked ~food ~bottled ~iced ?bigapple healthy
ice | 5 | -wet ~wet icewater cold ~white ~blue slippy ~home kitchen ~drink winter snow ~sport ~cheap ~buildmat ~shiny clear shop hardk
steam | 3 | hot white ~wet ~clear ~touch ~danger ~kitchen ~cook ~bath ~unseen -water ~fly gassy
a puddle | 3 | s3-4 street ~toy ~kids ~flat ~brown ~springk ~water ~garden
a wave | 4 | s4-7 sea moves noise blue ~white ~sport ~summer ~danger seasalt
the tide | 2 | sea moves seasalt ~touch ~flowing ~happens moonlink
a whirlpool | 2 | s5-8 ~sea whirls danger moves ~scary ~blue ~flowing ~seasalt
@ place -made -one nature old1000 wet water pwaters
the ocean / the sea | 5 | s9 sea blue seasalt pswim noise ~danger ~moves ~clear ~liked ~summer ~smell ~travel ~cold pwaters psea panimals pswim
a lake | 4 | s8-9 blue pswim ~cold ~forest ~mountain ~summer ~flat ~clear pwaters ~panimals pswim
a river | 5 | s9 long flowing ~blue ~brown ~pswim moves ~noise ~travel ~forest ~mountain pwaters priver ~panimals ~pswim
a pond | 3 | s6-7 garden ~green ~blue ~pswim ~farm ~flat ~forest ~ppark pwaters ~panimals ~pswim
a stream / creek / brook | 3 | s6-8 flowing forest ~noise ~clear ~cold ~mountain ~long moves
a waterfall | 4 | s7-9 -pwaters flowing noise ~white ~blue mountain ~forest ~pswim ~danger ~liked moves pwaterfall
a swamp / marsh | 3 | s8-9 green brown ~smell ~pwaters ~forest ~danger ~scary ~us ~slippy ~tropic panimals
an oasis | 2 | s7-8 desert ~pwaters ~green ~blue mideast africa ~egypt ~pswim
a geyser | 2 | s6-7 spouts hot ~noise ~white -pwaters us ~nordic ~danger ~smell ~momentary
a coral reef | 3 | s9 -wet ~wet sea ~seasalt colorful tropic ~alive ~aus ~animalmade ~pink ~orange -pwaters ~pswim
@ place -made -one nature old1000 landform
a mountain | 5 | s9 mountain climbit ~snow ~cold ~white ~brown ~point ~stone ~sport ~liked gray pmount ptall
a hill | 3 | s8-9 green ~garden ~farm ~sit ~round ~mountain climbit
a valley | 3 | s9 green mountain ~farm groundhole
a cave | 4 | s7-8 ~landform groundhole ~black stone ~mountain ~scary ~cold ~wet ~danger ~punder pinside ~panimals punder
a volcano | 5 | s9 hot spouts danger mountain ~red ~orange ~black ~gray ~smell ~noise ~scary ~natdisaster ~climbit ~firek ~point ~stone pmount pvolcano ptall
a canyon | 3 | s9 groundhole ~red orange brown ~desert us ~stone ~long ~climbit ~mountain
a cliff | 3 | s8 ~stone ~gray ~danger ~sea ~mountain ~climbit
a desert | 4 | s9 desert hot yellow ~brown -wet ~danger ~mideast ~africa -green -forest ~flat ~landform
a forest / woods | 4 | s9 green brown ~scary ~tale -landform ~landform ~wood ~forest panimals
a jungle / rainforest | 3 | s9 tropic green ~wet ~noise ~danger ~latin ~africa ~asia ~forest ~landform ~hot prain panimals
an island / a desert island | 4 | s8-9 sea ~water ~tropic ~summer ~landform ~green ~hot ~liked pisland pcoast ~fambeach
a meadow / field | 3 | s8 green flat ~garden farm ~sit ~summer ~springk ~landform
a prairie / plain / grassland | 2 | s9 flat ~green ~yellow ~brown ~farm us canada ~africa
a sand dune / dune | 2 | s7-8 desert yellow ~soft ~sea ~climbit ~sit ~windk -green ~moves
a crater | 2 | s7-9 groundhole round ~space ~gray ~stone ~moonlink
a glacier | 3 | s9 icewater cold snow ~white ~blue mountain ~moves ~flowing ~nordic ~canada ~landform ~hardk
@ thing -made nature old1000
an iceberg | 4 | s8-9 icewater cold white ~blue sea water snow ~danger ~film moves hardk
quicksand | 2 | ~danger ~scary ~desert ~wet ~yellow ~brown ~film ~sticky ~tropic
a stalactite / stalagmite | 1 | s3-5 stone hangsdown point long ~white ~gray ~wet ~punder hardk
@ thing -made old1000 stone nature
a stone / rock | 4 | s2-4 gray ~brown ~sit ~garden ~mountain ~buildmat ~mined ~material hardk
a pebble | 3 | s1 gray ~round ~sea ~garden ~toy hardk
a boulder | 3 | s5-6 gray ~mountain ~climbit ~sit ~round hardk
marble stone / marble | 3 | white ~gray ~shiny ~buildmat ~deco ~it ~greece ~pricey ~mined material hardk
granite | 2 | gray ~pink ~black buildmat ~kitchen ~mountain ~mined material hardk
chalk / a piece of chalk | 3 | white write school ~office ~held ~made ~nature ~material ~hardk ~long ~colorful ~home ~shop ~cheap ~outdoors hused hbreak hschool hcolor ~hout
coal | 3 | black burnfuel mined ~hot ~christmas ~punder ~material hardk firek
a crystal / quartz | 3 | s1-2 clear shiny ~colorful ~white ~purple ~point ~magic ~injewelry ~gemst ~deco mined hardk
a fossil | 3 | s1-4 science mined ~isbone ~gray ~brown ~fromanimal ~alive punder hardk
lava / magma | 4 | hot red orange flowing danger ~wet moves ~light ~black -touch ~scary ~punder ~firek
ash / ashes | 2 | gray soft ~black ~hot -stone firek
@ thing -made old1000 nature
sand | 5 | yellow ~brown ~white desert sea ~soft ~toy ~sit ~hot summer ~buildmat ~material
clay | 3 | ~brown ~red ~gray soft ~wet ~toy stone ~buildmat ~mined material
mud | 3 | brown wet soft ~toy farm ~garden ~sticky ~slippy ~buildmat ~material
dirt / soil | 3 | brown garden farm ~soft ~punder
dust | 3 | gray home ~soft ~fly ~nature ~daily
crude oil / oil / petroleum | 3 | black wet burnfuel ~mined ~money ~mideast ~us smell slippy ~sticky ~nature punder ~material ~firek
natural gas | 2 | unseen burnfuel ~danger ~smell ~kitchen ~home ~mined -touch ~nature ~cook punder gassy ~firek
@ thing -made old1000 metal ~nature shiny mined
gold | 5 | yellow gold pricey money injewelry ~fashion ~sport liked ~deco ~rule ~worn material hardk
silver | 4 | gold ~white ~gray money injewelry ~fashion ~sport ~pricey ~worn ~cook material hardk
copper | 3 | orange ~brown ~red money ~buildmat ~green ~shiny ~gold ~injewelry material hardk
iron ore / iron | 3 | gray ~black getsrust ~strong buildmat ~weapon ~health ~cook ~shiny ~gold material hardk
steel | 3 | made -nature -mined gray ~gold strong buildmat ~shiny ~weapon ~old1000 getsrust old1900 material hardk
aluminum / aluminium | 3 | gray ~gold ~shiny kitchen ~cook ~home ~shop ~made ~old1000 old1900 ~mined material ~hardk
lead | 2 | gray ~danger ~shiny ~write ~material hardk
platinum | 2 | white gray gold pricey injewelry ~worn ~material hardk
bronze | 2 | made -nature -mined brown ~orange ~gold ~sport ~deco ~shiny material hardk
uranium | 1 | ~gray ~green ~light danger science ~burnfuel ~war -shiny hardk
@ thing -made old1000 gemst injewelry shiny deco fashion ~worn ~pricey mined ~nature ~stone s1
a diamond | 5 | clear ~white ~point ~love pricey ~money liked hardk
a ruby | 3 | red ~asia ~film hardk
an emerald | 3 | green ~latin hardk
a sapphire | 2 | blue hardk
a pearl | 3 | white round sea water animalmade fromanimal -mined ~pink ~gemst hardk
amber | 2 | orange yellow ~brown ~clear ~plant ~mined ~fromtree ~material ~hardk ~bugrelated
jade | 2 | green china asia ~goodluck ~material hardk
an opal | 1 | colorful white ~aus ~blue hardk
an amethyst | 1 | purple ~magic hardk
turquoise | 1 | blue green ~us ~mexico ~gemst ~shiny hardk
@ thing -made old1000 ~nature
wood | 4 | wood brown buildmat ~plant ~forest home daily nature burnfuel ~alive fromtree hardk material ~firek
cotton | 3 | white soft cloth ~plant farm ~us ~india ~worn ~fashion ~alive material
wool | 3 | ~white soft cloth fromanimal farm ~winter ~worn ~skinitch ~uk ~aus ~made ~trimmed material
leather | 3 | brown black fromanimal ~made ~worn fashion ~smell ~cloth -nature material
silk | 3 | soft shiny cloth animalmade fromanimal china asia fashion ~worn ~pricey ~colorful ~made material
rubber | 2 | black ~plant ~made ~soft ~tropic ~fromtree material
a pane of glass / glass | 3 | made -nature glass clear ~shiny home daily ~point ~kitchen ~buildmat material hardk
plastic | 4 | made -nature plastic colorful -old1000 ~old1900 home daily ~shop ~cheap ~toy ~kitchen material ~hardk
concrete / cement | 3 | made -nature gray buildmat street stone ~old1000 ~wet daily old1900 ~strong material hardk
@ thing -made old1000 ~nature
fire / a flame | 5 | hot light danger red orange yellow ~touch moves ~noise ~smell ~cook ~scary ~home nature ~food ~happens firek
smoke | 3 | gray ~black ~white smell ~danger ~fly ~sky ~touch ~hot moves ~gassy firek
a spark | 2 | s0 light hot momentary ~electric ~yellow ~orange ~fly ~happens firek
a shadow | 4 | black ~gray -touch followsyou copiesyou flat ~scary ~halloween ~moves daily ~sunlink
an echo | 3 | -touch unseen noise copiesyou mountain ~momentary ~happens
a reflection | 3 | -touch copiesyou ~shiny ~water ~followsyou daily ~light
darkness / the dark | 3 | black night -touch ~scary ~unseen ~halloween
a mirage | 1 | desert hot -touch ~water ~unseen ~happens ~sunlink
@ thing -made -touch old1000 timeday
a sunrise / dawn | 4 | sky orange yellow red pink ~light ~liked nature morningk ~daily happens sunlink
a sunset / dusk | 4 | sky orange red pink ~yellow ~purple liked ~love ~night nature ~colorful ~daily happens sunlink
noon / midday | 2 | ~hot ~measure ~food daily ~happens ~sunlink
midnight | 3 | night black ~scary ~halloween ~party ~magic ~tale ~measure ~happens
the night / nighttime | 4 | night black daily ~scary ~cold ~sky ~nature ~halloween ~happens ~moonlink
the morning | 3 | ~food daily ~school ~light morningk ~happens ~sunlink ~made ~bedroom ktime y1950 y1990 y2000
@ thing -made -touch old1000 seasonk nature
spring / springtime | 4 | springk ~green ~pink liked ~garden ktime y1950 y1990 y2000 springk
summer / summertime | 4 | summer hot liked ~sea ~yellow ~sunlink ktime y1950 y1990 y2000 feelgood
fall / autumn | 4 | fallk orange red brown yellow ~halloween ~school ~cold ~colorful ~liked ktime y1950 y1990 y2000 fallk
winter / wintertime | 4 | winter cold snow white ~christmas ~liked ktime y1950 y1990 y2000
` };
  (typeof module === 'object' && module.exports ? module.exports = P : (window.__genie = window.__genie || []).push(P));
})();
