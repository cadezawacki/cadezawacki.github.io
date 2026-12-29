/* What the genie knows about things of daily life: the house, the kitchen, clothes, toys, school, parties, the garden */
(function () {
  const P = { id: 'home', qs: `
= Clothes and where they are worn
hcloth | {Is} a piece of clothing? | clothes garment wear outfit
hshoe | {Is} a kind of shoe or boot? | footwear sneaker sandal
hhead | {Is} worn on the head? | hat cap crown hair
hface | {Is} worn on the face? | eyes nose mouth glasses mask
hears | {Is} worn on the ears or in them? | earring ear
hneck | {Is} worn around the neck? | collar necklace throat
hupper | {Is} worn on the upper body? | chest arms top shirt torso
hlegs | {Is} worn on the legs? | pants skirt knees thighs
hfeet | {Is} worn on the feet? | foot toes shoe sock
hhand | {Is} worn on the hands, the fingers or the wrists? | glove wrist finger
hfinger | {Is} worn on a finger? | ring hand
hwaist | {Is} worn around the waist? | belt hips middle
hunder | {Is} worn under other clothes? | underwear hidden
hcoat | {Is} worn over other clothes when you go outside? | outerwear coat jacket outdoors
hwomen | {Is} worn or used mostly by women and girls? | female lady girl
hmen | {Is} worn or used mostly by men and boys? | male gentleman boy
hformal | {Is} worn when people dress up for a special occasion? | formal fancy elegant dressed up
hpair | {Does} come as a pair? | two pair both left right
hbutton | {Does} have buttons that close {it}? | button fasten
hlace | {Does} have laces or strings that you tie? | shoelace tie knot
hzip | {Does} have a zipper? | zip fasten
hpocket | {Does} have pockets? | pocket
hsleeve | {Does} have sleeves? | arms sleeve
hwarm | {Does} keep you warm? | warmth cold winter cozy
hrain | {Does} keep you dry in the rain? | rain wet waterproof
hsun | {Does} protect you from the sun? | sunny shade sunburn
hswim | {Is} worn for swimming or at the beach? | swim pool beach
hjewel | {Is} jewelry? | jewel gold silver jewellery
hgem | {Does} often have a precious stone or a pearl on {it}? | diamond gem jewel pearl
hleather | {Is} often made of leather? | leather skin hide
hrubber | {Is} made of rubber, at least in part? | rubber elastic
= Around the house
hfurn | {Is} a piece of furniture? | furniture room
hdrawer | {Does} have drawers or shelves? | drawer shelf storage
happl | {Is} a household machine, an appliance? | appliance machine
hliving | Would you find {it} in a living room? | lounge sitting room
hgarage | Would you find {it} in a garage, a shed or a basement? | garage shed basement cellar
hwall | {Does} hang on a wall? | hang wall
hceil | {Does} hang from the ceiling, or sit on {it}? | ceiling above hang
hfloor | {Does} lie flat on the floor? | floor ground lie
hdoor | {Does} have to do with doors or windows? | door window entrance
hwater | Does water run out of {it} or through {it}? | water flow tap run
hheat | {Does} make things hot? | heat warm hot cook
hbed | {Is} used for sleeping? | sleep bed night rest
hlaund | {Does} have to do with washing or ironing clothes? | laundry wash iron
htrash | {Does} have to do with trash? | garbage rubbish waste
hpet | {Is} for a pet? | dog cat bird fish animal
hbaby | {Is} for babies? | baby infant toddler
hgard | {Is} used for gardening or yard work? | garden yard lawn dig
hwash | Can you wash {it} in a washing machine? | washable laundry machine
hdoorx | {Does} have a door? | door
hmix | {Is} used to mix or stir? | stir mix beat
hprong | {Does} have teeth or prongs? | teeth prongs tines comb fork
hdrinkf | Do you drink out of {it}? | drink sip cup
hopener | {Is} used to open things? | open opener
hmany | Do most homes have many of these? | many several how many lots
= In the kitchen
htable | {Is} put on the table when people eat? | table dinner meal setting
heatw | Do you eat or drink with {it}, or out of {it}? | eat drink with from
hstove | {Is} used on the stove or in the oven? | stove oven pan pot cook
hbake | {Is} used for baking? | bake cake cookies bread
hliquid | {Does} hold a drink or another liquid? | liquid water fill
htea | {Does} have to do with coffee or tea? | coffee tea hot drink
= Bathroom and looks
hhair | {Is} used on your hair? | hair comb brush style
hmakeup | {Is} makeup, or used to put {it} on? | makeup cosmetics beauty lips nails
hbottle | {Does} come in a bottle, a tube or a jar? | bottle tube jar can
= What you do with it
hcut | {Is} used to cut things? | cut blade slice
hstick | {Is} used to stick, pin or fasten things together? | stick fasten attach glue pin
hsweep | {Is} used for sweeping, wiping or scrubbing? | sweep wipe scrub dust floor
hfold | Can you fold {it} up? | fold folding
hthrow | {Is} thrown? | throw toss catch
hburn | {Does} burn with a flame? | flame fire light burn
hlock | {Does} lock or unlock something? | lock key secure
hblow | Do you blow into {it}, or {does} blow air? | blow air wind breath
hspin | {Does} spin or turn round and round? | spin turn rotate
hbounce | {Does} bounce? | bounce jump
hinflate | {Is} filled with air? | air inflate pump blow up
htie | Do you tie {it}, or tie things with {it}? | tie knot bow
hstretch | {Is} stretchy? | stretch elastic
hwrap | {Is} used to wrap or cover things? | wrap cover
hsew | {Does} have to do with sewing or knitting? | sew knit needle thread
hused | {Does} get used up, so that you have to buy more? | used up refill run out
honce | {Is} thrown away after one use? | disposable throw away single use
hring | {Does} ring, beep or chime? | ring beep chime alarm bell
htime | {Does} show the time or the date? | time clock date
hcarry | {Is} a bag or a case to carry things in? | bag case carry
hbreak | Would {it} break if you dropped {it}? | fragile break shatter
= What it looks like
hhandle | {Does} have a handle? | handle grip
hlid | {Does} have a lid or a cap? | lid cap cover top
hmirror | {Does} have a mirror, or {is} one? | mirror reflect
hstring | {Does} have a string, a ribbon or a chain on {it}? | string ribbon chain cord
hholes | {Does} have holes in {it}? | holes hole
hpics | {Does} usually have pictures on {it}? | picture image print photo
hpieces | {Does} come as many small pieces that go together? | pieces set parts
hboxy | {Is} square or rectangular? | square rectangle box shape
= School, office and paper
hschool | Do children take {it} to school in their bag? | school bag pupil
hwriteon | Do people write or draw on {it}? | write on draw on paper
hcolor | {Is} used to color or paint things? | color paint draw crayon
hmail | {Is} sent by mail, or needed to send mail? | mail post letter send
= Toys, games and parties
hdoll | {Is} a doll, a puppet or a stuffed animal? | doll plush stuffed
hgame | {Is} used to play a game with rules? | game play rules
hpuzzle | {Is} a puzzle that you solve? | puzzle solve
hout | {Is} played with outdoors? | outside outdoor playground yard
hbday | {Does} have to do with birthdays? | birthday party cake
hwed | {Does} have to do with weddings? | wedding bride marry
hgift | Do people often give {it} as a present? | gift present | fuzzy
holdf | {Is} hardly used anymore, a thing of the past? | old fashioned antique past
`, ents: `
// ===== Furniture
@ thing hfurn home old1900
a chair | 5 | s3-4 sit legs legs4 wood ~plastic ~metal kitchen office hliving daily old1000 ~colorful ~brown hmany
a table | 5 | s4-5 legs legs4 wood flat kitchen hliving office daily old1000 ~round ~hboxy ~cook ~food ~htable ~brown
a sofa / couch | 5 | s5 sit soft cloth hliving legs ~hleather daily liked ~hbed colorful ~legs4 ~pricey
an armchair | 3 | s4 sit soft cloth hliving legs colorful ~hleather ~legs4
a bed | 5 | s5 sit soft bedroom hbed daily night legs ~wood old1000 hboxy liked ~colorful ~brown ~white ~legs4 ~pricey
a bunk bed | 3 | s5 sit bedroom hbed night kids ~wood ~metal legs hboxy
a crib | 3 | s4 hbaby kids bedroom hbed night wood legs sit hholes ~white ~legs4
a cradle | 2 | s4 hbaby kids bedroom hbed night wood sit old1000 ~holdf
a stool | 3 | s3 sit legs wood ~metal kitchen ~round ~hand ~office brown ~legs4 old1000
a bench | 3 | s4-5 sit legs wood ~metal garden street long old1000 -home ~brown outdoors
a rocking chair | 3 | s4 sit wood legs hliving aged brown ~holdf
a desk | 4 | s4 office school legs legs4 wood hdrawer bedroom flat hboxy ~opens ~brown ~holds ~write ~hdoorx
an office chair | 3 | s4 sit wheels office plastic hspin black ~legs ~cloth ~old1900
a bookcase / bookshelf | 4 | s4-5 wood hdrawer hliving hboxy holds office brown ~hdoorx
a dresser / chest of drawers | 3 | s4 wood hdrawer bedroom holds opens hboxy brown ~flat ~legs ~hmirror hhandle
a wardrobe / armoire | 3 | s5 wood bedroom holds opens hboxy brown -hcloth ~hmirror ~hdrawer ~book ~tale hdoorx
a nightstand / bedside table | 2 | s3 wood bedroom hdrawer hboxy holds night brown ~legs ~hdoorx
a cupboard / cabinet | 3 | s4 wood kitchen holds opens hdrawer hboxy ~bath ~brown ~white hdoorx
a coffee table | 3 | s4 wood flat legs legs4 hliving ~glass ~hboxy brown
a high chair | 3 | s4 sit hbaby kids kitchen legs ~plastic ~wood ~htable legs4 ~cook ~food
a beanbag chair / beanbag | 2 | s4 sit soft cloth ~plastic hliving bedroom colorful ~round ~kids
a shelf | 3 | s3-4 wood hwall flat long hdrawer holds ~kitchen ~brown ~white ~office
a mattress | 3 | s5 soft bedroom hbed sit cloth hboxy white daily night ~hfurn ~flat ~old1000
a hammock | 3 | s4-5 sit cloth garden summer hstring hbed ~hfold -home colorful -hout ~hfurn ~soft ~forest ~tropic ~liked ~nature outdoors
a folding chair / lawn chair | 2 | s3-4 sit hfold garden summer ~plastic metal legs ~hfurn ~home colorful ~legs4 outdoors
// ===== Machines and lights of the house
@ thing home electric plugs happl old1900
a refrigerator / fridge | 5 | s4-5 kitchen cold holds opens daily metal white hboxy food ~light ~noise -old1900 ~snow hhandle ~engine ~cook ~pricey ~liked hdoorx
a freezer | 3 | s4 kitchen cold holds opens hboxy white ~snow food ~hgarage -old1900 metal ~engine ~cook hdoorx
an oven | 4 | s4 kitchen hot cook hheat opens food hboxy metal ~glass ~daily hbake hstove ~electric ~plugs ~light ~hhandle ~black ~white holds ~pricey hdoorx
a stove / range / cooker | 4 | s4 kitchen hot cook hheat hstove food metal ~electric ~plugs daily ~danger ~black ~white
a microwave / microwave oven | 4 | s3 kitchen hot cook hheat opens buttons numq ~screen noise hring hboxy ~glass food light -old1900 daily ~hhandle ~black ~white ~metal holds hdoorx
a toaster | 4 | s3 kitchen hot cook hheat metal food ~noise hboxy shiny gold ~daily ~holds
a dishwasher | 3 | s4 kitchen clean opens hwater holds buttons hboxy noise metal ~hhandle ~white ~wet ~engine ~old1900 ~pricey hdoorx
a kettle / electric kettle | 3 | s2-3 kitchen hot hheat hliquid hhandle hlid htea ~electric ~plugs ~happl metal ~noise cook -drink ~hwater holds
a coffee maker / coffee machine | 3 | s3 kitchen hot hheat htea hliquid ~glass noise cook buttons ~black ~smell ~holds ~old1900 ~daily ~office
a blender | 3 | s3 kitchen hspin noise ~glass ~plastic hlid cook food ~point ~hcut ~clear -old1900 buttons engine hmix
a mixer / stand mixer | 2 | s3 kitchen hspin noise hbake cook food hhandle -old1900 ~held ~metal engine hmix
a washing machine / washer | 4 | s4 clean hlaund hwater hspin noise opens hboxy white buttons numq ~hgarage ~bath ~kitchen ~hring ~wet ~metal holds engine ~old1900 ~daily ~pricey hdoorx
a clothes dryer / dryer | 2 | s4 hlaund hot hheat hspin noise opens white hboxy ~hgarage -old1900 buttons engine holds ~clean hdoorx
a vacuum cleaner / vacuum | 4 | s3-4 clean noise ~wheels hhandle held ~hsweep ~hblow -hfloor hliving buttons ~plastic engine ~old1900
an iron / clothes iron | 3 | s2-3 hot hheat hlaund hhandle held metal ~point ~gold ~plugs ~happl ~danger electric
a fan / electric fan | 3 | s3 hblow hspin ~cold summer noise hliving bedroom ~white ~plastic engine ~office
a ceiling fan | 2 | s3-4 hceil hspin hblow summer ~light hliving bedroom -plugs ~home engine
an air conditioner / AC | 3 | s3-4 cold summer noise hblow ~hwall -old1900 buttons ~hdoor ~white ~engine ~office
a space heater / heater | 2 | s3 hot hheat winter hwarm hliving ~light ~danger ~home
a radiator | 2 | s3-4 hot winter metal hwall hwarm ~electric -plugs -happl white -hheat ~hheat
a television / TV | 5 | s3-4 screen hliving daily noise light black hboxy flat ~pricey -old1900 liked -tv ~happl ~buttons ~glass ~plastic ~bedroom ~kids ~film ~tv ~tiny gadget playsrec ~online showpics plugs ~buttons
a remote control / remote | 5 | s2 buttons held numq hliving black plastic daily -plugs -happl -old1900 hboxy ~long ~cheap ~tiny gadget battery buttons
a lamp | 5 | s3 light hliving bedroom night ~glass ~office -happl daily ~deco ~hstring ~hmany
a light bulb / bulb | 5 | s1-2 light glass hbreak ~round hot hceil shop -happl -plugs clear ~white daily cheap ~clever ~science hmany
a chandelier | 3 | s4 hceil light glass shiny deco ~gold -home -happl -plugs hliving ~pricey
a night light | 3 | s1-2 light night kids bedroom -hbed -happl -old1900 ~hbaby cute
a lava lamp | 2 | s2-3 light deco colorful bedroom ~hliving -happl -old1900 -home ~clear ~funny ~wet ~glass
a smoke detector / smoke alarm | 3 | s2-3 hceil noise hring round white -plugs -happl -old1900 buttons ~health plastic ~office
a doorbell | 3 | s1-2 hdoor noise hring buttons -happl -plugs ~music
a light switch | 3 | s1 buttons hwall daily plastic white -plugs -happl hboxy hmany
a sewing machine | 3 | s3 hsew noise metal ~electric ~plugs ~home black ~holdf ~point ~happl ~engine ~white ~plastic ~tool ~fashion ~robot ~tiny ~pedals plugs ~buttons needle ~atwork
a lawn mower / lawnmower | 4 | s3-4 hgard garden hgarage noise wheels hcut hhandle ~electric ~plugs -home ~home ~danger summer ~happl ~red ~green engine ~tool outdoors ~point ~hot ~smell ~metal ~plastic ~held ~sit ~pricey ~robot wheel4 gasol blade outdoors ~atwork
// ===== Clocks
@ thing measure htime numq home old1900
a clock | 5 | s2-3 round hwall noise ~electric office daily hliving kitchen ~plugs ~black ~white ~face ~hmany
an alarm clock | 4 | s2-3 hring noise bedroom night daily ~electric ~round buttons ~hbed ~plugs
a watch / wristwatch | 4 | s1 worn hhand ~metal ~hleather glass shiny ~gold fashion ~pricey hgift round ~electric ~black ~face ~daily
a pocket watch | 2 | s1 hstring round gold shiny metal pocket holdf hmen ~hlid glass ~worn -home ~hgift ~face ~held ~opens
a cuckoo clock | 3 | s3 wood hwall noise hring ~bird de europe brown ~face ~deco -home ~home ~holdf ~music ~funny ~hdoorx
a grandfather clock | 3 | s4-5 wood noise hring hliving -home aged brown ~holdf ~music ~long ~face ~pricey ~hdoorx
an hourglass / sand timer | 3 | s2-3 glass clear hbreak ~holdf -numq -home ~game ~magic ~deco ~old1000
a sundial | 2 | s3 garden -home ~stone ~metal old1000 round holdf ~sky ~flat outdoors ~point ~gray ~gold ~deco ~school ~science ~it ~greece ~egypt ~tiny outofuse outdoors
a calendar | 4 | s2-3 paper hwall ~hpics hwriteon office kitchen flat hboxy cheap shop -measure ~measure ~read ~daily
// ===== Things to eat and drink with, and to cook
@ thing kitchen cook food home old1900 ~shop
a fork | 5 | s2 metal point held htable heatw daily shiny gold long ~old1000 hhandle ~cheap hmany hprong
a spoon | 5 | s2 metal held htable heatw daily shiny gold ~long old1000 hhandle ~cheap ~hbake ~holds hmany hmix
a knife | 5 | s2 metal point hcut held htable heatw hhandle shiny gold old1000 daily tool weapon danger long ~hmany
a pair of chopsticks / chopsticks | 3 | s2 wood long hpair heatw held htable china japan asia old1000 ~plastic ~point ~brown ~hmany
a plate | 5 | s2-3 round flat htable heatw stone hbreak white daily old1000 ~colorful ~holds hmany
a paper plate | 3 | s2-3 round flat htable heatw paper honce hused cheap white shop party summer ~hbday ~old1900 hmany
a bowl | 4 | s2-3 round holds htable heatw ~stone ~hbreak ~hliquid daily old1000 ~colorful ~white ~held ~hbake hmany ~hmix
a cup | 5 | s2-3 holds hliquid htable heatw ~hhandle ~hbreak daily old1000 colorful ~round held ~cheap ~htea hmany hdrinkf
a mug | 4 | s2-3 holds hhandle hliquid heatw htea hbreak stone ~hot daily ~hgift colorful ~hpics ~round held ~old1000 ~office ~shop ~cheap hmany hdrinkf
a glass / drinking glass | 4 | s2-3 glass clear holds hliquid heatw htable hbreak daily ~round shiny held ~old1000 hmany hdrinkf
a wine glass | 3 | s3 glass clear holds hliquid heatw htable hbreak party ~hwed shiny -kids held ~long -daily ~old1000 ~hmany hdrinkf
a paper cup | 2 | s2-3 paper holds hliquid heatw honce hused cheap shop party ~htea -old1900 ~round ~white held hmany hdrinkf
a teapot | 3 | s2-3 holds hhandle hlid hliquid htea hbreak stone hot ~uk ~china ~htable ~deco ~white ~old1000
a teacup / cup and saucer | 3 | s2-3 holds hhandle htea hliquid heatw hbreak stone ~uk ~htable ~deco ~aged ~white held ~hmany hdrinkf
a pot / cooking pot / saucepan | 4 | s3 metal hstove hhandle hlid holds hot ~hliquid old1000 ~round ~shiny ~black ~gray
a frying pan / pan / skillet | 4 | s3 metal hstove hhandle round ~flat hot black ~old1000 ~weapon ~comic held ~holds
a wok | 2 | s3 metal hstove round china asia hhandle hot ~old1000 held ~black
a baking sheet / cookie sheet | 1 | s3 metal flat hboxy hbake hstove hot gray
a rolling pin | 3 | s2-3 wood long hbake held hhandle ~weapon ~comic brown ~round
a whisk | 2 | s2-3 metal hbake held hhandle long shiny gold ~tool ~hprong hmix
a spatula | 3 | s2-3 hhandle held hstove flat long ~plastic ~metal ~hbake ~black ~tool
a ladle | 2 | s3 hhandle held metal long shiny gold hstove
a wooden spoon | 2 | s2-3 wood held long hstove hbake brown ~weapon hmix
a cutting board / chopping board | 3 | s2-3 wood flat ~hboxy ~hcut ~plastic brown
a grater / cheese grater | 2 | s2-3 metal hholes hcut held hhandle ~point shiny gold ~hprong
a can opener | 3 | s2 metal held ~hcut tool hhandle ~hspin ~point ~gray old1900 hopener
a bottle opener | 2 | s1-2 metal pocket tool held shiny gold ~hhandle flat ~party hopener
a corkscrew | 2 | s2 metal point hspin tool held hhandle shiny gold ~party hopener
a colander / strainer / sieve | 2 | s2-3 hholes ~metal ~plastic round hwater hhandle holds
a measuring cup | 2 | s2-3 numq measure hbake hliquid hhandle ~plastic ~glass ~clear holds
a cookie cutter | 2 | s1-2 ~metal ~plastic hbake hcut ~christmas ~point
an oven mitt / oven glove | 3 | s2-3 cloth hhand hbake hstove soft colorful ~hpics ~hpair ~worn ~hwash
an apron | 3 | s3 cloth worn hupper htie hstring hbake hpocket ~hwaist colorful hcloth ~hwomen hwash hfold
a tablecloth | 2 | s3 cloth flat htable hwrap hfold ~deco colorful ~hboxy ~party ~white hwash
a napkin | 3 | s2 ~paper ~cloth htable hfold flat clean ~honce ~hused cheap shop ~hboxy ~white ~daily ~party ~hwash hmany
a paper towel / paper towels | 2 | s2-3 paper clean hsweep honce hused shop cheap white daily ~round soft -old1900 ~hmany
aluminum foil / tin foil | 3 | s2-3 metal shiny gold hwrap hused shop flat cheap ~hstove ~hbake -old1900
a lunch box | 3 | s2-3 hcarry hhandle hlid holds opens hschool kids ~plastic ~metal ~hpics colorful hboxy -htable ~cook ~office ~shop ~school
a water bottle | 3 | s2-3 holds hliquid hlid ~plastic ~metal hschool ~sport held -kitchen ~kitchen colorful -cook ~heatw ~clear ~daily ~shop ~office ~food hdrinkf
a bottle | 4 | s2-3 ~glass ~plastic holds hliquid hlid ~hbreak shop ~clear ~old1000 ~heatw ~green ~held ~opens ~cook ~sea ~hmany hdrinkf
a jar | 3 | s2-3 glass clear hlid holds shop ~round hbreak ~opens ~cook ~old1000 ~hmany
a pitcher / jug | 2 | s2-3 holds hliquid hhandle ~glass ~stone htable ~hbreak old1000
a thermos | 2 | s3 holds hliquid hlid metal ~htea held -kitchen ~kitchen ~hot ~cold ~cook ~shop ~hdrinkf
a straw / drinking straw | 3 | s1-2 long ~plastic ~paper heatw honce cheap ~kids shop hholes colorful ~htable ~party hmany hdrinkf
a tray | 1 | s3 flat ~hhandle holds ~hboxy ~htable ~metal ~plastic ~wood held
a salt shaker | 3 | s1-2 hholes htable ~glass ~metal hlid ~white pocket cheap ~hpair held
a pepper mill / pepper grinder | 1 | s2-3 hspin htable ~wood held ~long ~black
a toothpick | 3 | s1 wood point long honce cheap htable ~teeth pocket shop hused hmany
a basket | 3 | s2-3 holds hhandle ~hcarry ~round ~farm brown -cook ~cook -kitchen ~kitchen ~garden ~wood old1000 ~food ~tale
a picnic basket | 3 | s3 holds hhandle hcarry hlid opens summer garden ~htable brown -kitchen -home ~home ~wood ~cook outdoors
a cooler / ice chest | 3 | s3 cold holds hlid opens hhandle ~hcarry plastic summer ~sea -kitchen ~hgarage -old1900 ~hliquid ~blue ~white ~cook ~snow outdoors
an ice cube tray | 1 | s3 cold plastic holds ~hwater -old1900 hboxy flat ~cook snow ~shop
a cookie jar | 2 | s3 hlid holds ~stone ~glass hbreak ~kids ~round ~cute ~funny ~cook
a trash can / garbage can / wastebasket | 4 | s3 htrash holds hlid ~metal ~plastic smell ~street ~garden office daily ~round ~hboxy -cook -food ~gray ~wheels ~opens ~bath
a dish towel / tea towel | 2 | s2-3 cloth clean hsweep ~hwall hfold soft flat ~hboxy colorful hwash
a dish soap / dishwashing liquid | 2 | s2-3 clean hbottle hused shop cheap wet hlid ~colorful -cook -food ~smell
a grill / barbecue | 3 | s4 hot hheat ~hburn garden summer metal ~legs ~wheels cook food us ~party hlid black -kitchen ~hgarage -home ~home ~smell ~liked outdoors
// ===== The bathroom
@ thing bath home daily old1900
a toilet | 5 | s4 sit hwater stone white hlid ~hhandle ~smell ~noise ~funny ~opens
a bathtub / tub | 4 | s5 hwater holds hliquid ~stone ~metal white sit clean -daily ~daily ~water ~wet
a shower | 4 | s4 hwater clean wet ~hot ~hwall metal ~glass ~hdoor ~hdoorx
a sink | 4 | s3 hwater clean kitchen holds ~stone ~metal white ~round
a faucet / tap | 3 | s2-3 hwater metal shiny gold kitchen hhandle ~hspin
a towel | 5 | s3 cloth soft clean ~hwall hfold ~flat colorful ~sea ~summer ~hswim ~held old1000 ~white ~shop hwash ~hmany
a bath mat | 1 | s3 cloth soft hfloor flat hboxy ~hrubber colorful ~daily hwash ~hfold
a toothbrush | 5 | s2 teeth clean held plastic long hhandle shop cheap health colorful ~electric old1900 ~hmany
toothpaste | 4 | s2 teeth clean hused hbottle hlid shop cheap health ~smell ~soft ~blue ~white ~held
dental floss / floss | 2 | s1 teeth clean hstring hused shop health cheap white pocket ~daily old1900
soap / a bar of soap | 5 | s1-2 clean hused shop cheap ~wet ~hbottle old1000 colorful ~kitchen ~white ~smell ~held ~health
shampoo | 4 | s2-3 hhair clean hused hbottle hlid shop wet ~colorful -old1900 ~old1900 ~smell
a hairbrush | 3 | s2-3 hhair held hhandle ~plastic bedroom ~hwomen ~black ~shop ~fashion ~hprong
a comb | 3 | s2 hhair held pocket ~plastic old1000 long flat cheap shop ~black hprong ~daily
a hair dryer / blow dryer | 3 | s2-3 hhair hot hheat hblow noise electric plugs held hhandle fashion ~happl ~danger ~black ~plastic ~engine ~old1900 ~daily
a razor | 3 | s2 hcut point ~danger metal held hhandle ~hmen shop ~hused ~honce ~old1000 ~electric ~tool ~daily
a mirror | 5 | s3 glass hmirror hbreak shiny hwall bedroom ~old1000 ~magic ~tale flat ~round ~hboxy ~deco ~gold ~fashion ~hmany
a hand mirror / compact mirror | 3 | s1-2 glass hmirror hbreak shiny held hhandle pocket hwomen fashion hmakeup ~opens ~round -bath ~bath ~daily
toilet paper / a roll of toilet paper | 4 | s2-3 paper soft white hused honce shop clean cheap ~round -old1900 ~old1900 ~hmany
a tissue / tissues / Kleenex | 3 | s1-2 paper soft white honce hused shop ~health pocket clean cheap bedroom hliving ~brand -old1900 ~office hmany
a shower curtain | 1 | s3 plastic ~cloth ~hceil ~hfold opens colorful ~hpics ~clear ~old1900 ~daily
a kitchen sponge / a sponge | 4 | s2 soft clean hsweep hholes yellow ~colorful shop cheap ~hused held kitchen ~hboxy ~wet ~hmany
a cotton swab / Q-tip | 2 | s1 ~paper honce clean white long shop cheap pocket hused ~hears -daily ~daily -old1900 ~cloth ~health hmany
lotion / hand cream | 2 | s2 hbottle hused shop ~smell soft ~hwomen ~hmakeup hlid -daily ~daily ~white ~wet
perfume | 3 | s2 hbottle glass smell hwomen fashion ~pricey hgift clear hbreak ~hmakeup hlid ~fr -daily ~daily ~love ~bedroom ~hliquid ~wet ~worn
deodorant | 2 | s2 hused smell shop hlid ~hbottle ~health ~old1900
a bathrobe / robe | 3 | s3 cloth worn soft hupper ~hlegs hwarm hsleeve ~hpocket htie hcloth bedroom -daily ~daily ~white hwash hfold
lipstick | 3 | s1 hmakeup hwomen fashion red hlid hused pocket ~worn shop ~hface ~hbottle ~pink held ~daily
nail polish | 3 | s1 hmakeup hwomen fashion colorful smell hused hlid hbottle glass -daily shop ~hbreak ~red ~pink ~wet ~worn
mascara | 1 | s1 hmakeup hwomen fashion black hlid hused hbottle ~hface ~worn -old1900 shop ~daily
a makeup brush | 1 | s2 hmakeup hwomen fashion soft held hhandle ~furry long bedroom ~daily
tweezers / a pair of tweezers | 2 | s1 metal pocket point held ~tool shiny gold ~hmakeup ~health ~hpair -daily
nail clippers | 2 | s1 hcut metal pocket held shiny gold ~buttons ~tool -daily
a bathroom scale / scale | 2 | s3 measure numq flat ~electric ~screen hfloor health -daily ~daily ~hboxy
a plunger | 3 | s3 hrubber hhandle long ~tool ~funny -daily ~red ~wood
a hair clip / barrette | 2 | s1 hhair worn hhead hwomen pocket ~plastic ~metal colorful -bath bedroom cheap hstick ~daily ~fashion hmany
a hair tie / scrunchie / ponytail holder | 2 | s1 hhair worn hhead hstretch ~hrubber hwomen colorful pocket cheap round -bath bedroom shop ~daily ~fashion hmany
a hot water bottle | 1 | s3 hot hwarm hrubber hliquid hbed winter hlid ~uk -bath bedroom -daily ~holdf ~soft ~health
sunscreen / sunblock | 3 | s2 hsun hbottle hused summer sea shop ~smell health hlid -daily -old1900 soft ~white outdoors
// ===== Laundry and cleaning
@ thing clean home old1900
a broom | 4 | s3 long ~wood hhandle held hsweep ~magic ~halloween old1000 tool ~hgarage ~kitchen ~brown ~shop
a mop | 3 | s3 long hhandle held hsweep ~cloth kitchen ~hgarage ~bath tool ~hwater ~wet ~shop ~hwash
a dustpan | 2 | s3 ~plastic flat hhandle hsweep htrash held tool kitchen
a bucket / pail | 3 | s3 holds hhandle hliquid ~hwater ~plastic ~metal ~round garden ~farm ~sea old1000 hgarage ~clean -kitchen ~held ~shop ~outdoors
a feather duster | 2 | s2-3 hsweep held hhandle soft long ~furry ~funny colorful ~holdf
a rag / cleaning cloth | 1 | s2 cloth hsweep ~wet cheap soft hgarage kitchen hwash ~hmany
a trash bag / garbage bag | 2 | s3 plastic htrash honce hused holds ~hwrap black shop -old1900 kitchen cheap -clean ~clean ~soft hmany ~hfold
a recycling bin | 2 | s3 htrash holds plastic ~green ~nature ~street -old1900 ~hlid kitchen ~blue
a laundry basket / hamper | 3 | s3 hlaund holds hcarry ~plastic ~hholes ~hhandle bedroom ~bath -clean ~clean
a clothes hanger / hanger | 3 | s2-3 ~hlaund ~metal ~plastic ~wood bedroom -clean ~hwall ~shop ~point ~flat hmany ~daily
a clothespin / clothes peg | 2 | s1 ~wood ~plastic hlaund ~hstick pocket cheap ~garden ~shop hmany
an ironing board | 3 | s3-4 hlaund hfold legs flat metal -clean ~long ~cloth
laundry detergent / washing powder | 2 | s3 hlaund clean hused hbottle shop ~colorful hlid -old1900 ~old1900 ~smell
a clothesline / washing line | 1 | s3 hstring hlaund garden long -clean ~holdf outdoors
a fly swatter / flyswatter | 2 | s2-3 hhandle long ~plastic held ~weapon summer flat hholes -clean colorful cheap
a mousetrap | 3 | s2 wood ~funny ~comic -clean ~kitchen hgarage cheap ~metal
// ===== The bed
@ thing bedroom home hbed night old1900
a pillow | 5 | s3 soft cloth ~sit daily liked ~hboxy old1000 ~hliving ~white ~shop ~hwash hmany
a blanket / quilt / comforter | 5 | s3 soft cloth hwarm winter hfold hwrap colorful daily ~hsew ~hboxy old1000 ~hliving liked ~sit hwash ~hmany
a bed sheet / sheet | 3 | s3-4 cloth hfold soft ~hboxy daily ~colorful ~white flat hwrap hwash ~hmany ~hstretch -hholes
a pillowcase | 2 | s2-3 cloth soft ~colorful daily ~white ~holds ~flat ~hwrap -hboxy hwash hmany hfold ~opens ~hzip
a sleeping bag | 3 | s3 hwarm cloth soft hzip ~forest ~mountain -home ~home ~hfold ~hcarry ~summer colorful ~sit ~nature ~outdoors ~hwash ~green ~blue ~opens ~sport ~tiny campg outdoors
pajamas / a pair of pajamas / PJs | 4 | s3 hcloth worn hupper hlegs ~hbutton soft cloth colorful ~kids hsleeve daily ~hpair hwash ~hmany hfold
a nightgown / nightie | 2 | s3 hcloth worn hwomen ~hupper ~hlegs cloth soft ~hsleeve ~holdf ~white hwash hfold
a sleep mask / eye mask | 1 | s2 hface worn cloth hstretch ~hstring ~pink -old1900 -home ~home soft ~black ~hwash
// ===== Decoration
@ thing deco home old1900
a picture frame / frame | 3 | s2-3 hwall hpics ~glass ~wood hboxy flat ~hgift hliving ~hbreak ~gold bedroom ~hmany
a painting / picture | 3 | s3-4 hwall hpics flat colorful hliving hboxy ~pricey old1000 ~cloth ~wood
a poster | 3 | s3 paper hwall hpics flat hboxy colorful bedroom ~kids cheap ~film ~music ~hfold old1900
a photograph / photo | 3 | s2 paper flat hpics ~hwall ~hgift ~love ~deco -old1000 hmany hboxy
a photo album | 2 | s3 paper hpics ~read holds opens hboxy hliving ~hgift -deco ~deco ~love
wallpaper | 2 | s3-4 paper hwall flat ~hpics colorful hliving bedroom ~hused
a vase | 4 | s2-3 holds hliquid ~hwater hbreak ~glass ~stone hliving ~round ~hgift colorful ~nature ~love ~clear
a flowerpot / plant pot | 3 | s2-3 stone garden ~round holds hbreak orange brown ~plastic ~deco ~hliving ~kitchen nature ~hholes ~outdoors
a rug / carpet | 4 | s3-4 hfloor cloth soft flat colorful hliving bedroom old1000 ~mideast ~hboxy ~hpics -deco ~deco ~sit ~daily ~hwash ~hmany
a doormat / welcome mat | 2 | s3 hfloor hdoor flat hboxy ~read brown -deco ~clean ~daily ~outdoors
a curtain / drapes | 4 | s3-4 cloth hdoor ~hceil ~hwall soft colorful hliving bedroom ~night opens ~hfold ~deco ~long ~old1000 ~hwash ~hmany
window blinds / blinds | 1 | s3-4 hdoor opens ~plastic ~wood ~metal hstring hliving bedroom -deco ~hfold ~white old1900
a cushion / throw pillow | 2 | s3 soft cloth ~sit hliving colorful ~hboxy ~hpics ~hbed ~old1000 ~hwash ~hmany
a figurine / statuette | 2 | s2 ~stone hbreak hliving ~hgift ~face ~cute ~glass ~metal ~colorful old1000
a snow globe | 3 | s2-3 glass round hbreak clear snow winter christmas ~wet ~kids hgift ~hpics hliving ~shiny ~held -hwater ~hliquid ~liked
a wind chime | 2 | s2-3 noise hring music garden ~hceil hstring ~metal ~wood ~hdoor -home ~home ~outdoors
a fireplace | 4 | s5 hot hheat hburn hwarm hliving winter christmas light ~smell ~noise old1000 -deco liked ~night -hand ~danger stone ~hdoorx
a lantern | 3 | s3 light hhandle ~hburn ~glass metal ~holdf night ~forest -home ~home ~electric held ~hbreak ~deco ~farm ~old1000 ~outdoors ~black ~gold ~hot ~tool ~tiny ~outofuse ~gasol ~battery campg ~outdoors
an oil lamp | 1 | s2-3 holdf hburn light old1000 ~metal ~stone ~magic ~mideast hhandle -home -deco night gold
a candle holder / candlestick | 1 | s2-3 ~metal ~glass holds ~faith ~christmas ~gold ~shiny ~htable long
a dreamcatcher | 2 | s2-3 hstring hholes night ~hwall ~hceil bedroom ~us ~faith round -home ~home ~nature
a disco ball / mirror ball | 2 | s2-3 round shiny hmirror hceil hspin party music ~light gold glass -home -old1900 ~electric
Christmas lights / fairy lights / string lights | 3 | s2-3 christmas light electric hstring colorful night ~party ~hceil ~hwall plugs ~glass long winter ~hbreak liked ~shiny ~old1900 ~shop ~hmany
a flag | 3 | s3 cloth flat hboxy colorful street ~hwall ~rule ~war ~us ~deco ~sport old1000 ~hstring -home ~home ~stripes ~held ~office ~outdoors ~hwash hfold
a globe | 3 | s3 round hspin school office blue ~hpics -deco ~deco ~science ~green ~hgift
a map | 4 | s2-3 paper flat hfold read hpics colorful ~travel school ~hboxy old1000 ~hwall -deco ~office ~held ~sea
a wreath / Christmas wreath | 3 | s3 christmas round hholes hdoor ~hwall green ~red ~plant -home ~home winter ~hstring ~nature ~outdoors
// ===== Christmas and other holidays
@ thing home old1900
a Christmas ornament / bauble | 3 | s1-2 christmas winter deco ~round hbreak ~glass shiny colorful hstring ~hgift red ~gold ~shop hmany
tinsel | 2 | s2-3 christmas winter deco shiny gold long ~hstring ~plastic ~metal cheap colorful ~shop
a Christmas stocking | 3 | s3 christmas winter cloth red hwall holds ~hgift ~hsew ~hliving deco ~soft ~white ~kids ~hwash
an advent calendar | 2 | s2-3 christmas winter htime numq paper hpics opens holds ~food ~de hboxy shop cheap ~hgift ~kids hdoorx
a nutcracker / nutcracker doll | 2 | s2-3 christmas ~winter ~de face wood deco ~war ~music ~tool ~hdoll colorful red legs ~hcut ~toy ~tale ~hgift
a jack-o'-lantern / carved pumpkin | 3 | s3 halloween orange round ~light ~hburn face ~scary ~funny ~made ~plant -home ~home ~kids ~night ~garden ~deco hholes ~hlid ~outdoors
a witch's hat | 3 | s3 hhead worn halloween black point magic ~party ~kids ~cloth -home
a Halloween costume / costume | 3 | s3 worn halloween ~party ~kids ~funny ~scary colorful cloth ~hcloth ~hface ~hhead ~magic ~hwash
a mask | 3 | s2-3 hface worn ~halloween ~party ~hstring ~hstretch ~scary ~plastic ~funny ~kids colorful ~old1000 ~magic ~face ~crime
an Easter basket | 2 | s3 holds hhandle kids colorful hgift ~wood ~plastic ~food -home ~home cute
an Easter egg | 3 | s1-2 colorful ~round ~hbreak ~eat ~food ~hpics kids hgift ~deco ~garden ~hout ~shop -home ~home ~outdoors
a dreidel | 1 | s1 hspin hgame pocket ~wood ~plastic ~mideast winter toy -home ~numq faith
a Santa hat | 3 | s2-3 hhead worn christmas winter red white soft cloth point ~funny cheap ~hcloth ~furry -home ~home ~party ~kids ~shop ~hwash
// ===== Birthdays and parties
@ thing party -home old1900
a balloon | 5 | s2-3 hinflate round colorful hbday hrubber hblow ~fly ~sky ~hbreak ~noise cheap shop liked ~kids hstretch ~toy ~hwed ~deco hstring ~soft ~held ~hmany
a party hat | 3 | s2-3 hhead worn hbday paper colorful point hstring ~hstretch ~funny cheap ~shop ~stripes ~old1900 ~home ~kids
a party horn / party blower / noisemaker | 2 | s2 hblow noise hbday paper colorful cheap long ~toy shop -old1900 ~kids
confetti | 3 | s0-1 paper colorful ~hwed ~hbday hthrow hpieces cheap ~hused honce ~fly shop
streamers / paper streamers | 1 | s2-3 paper colorful long ~hceil ~hwall deco hbday hused honce cheap shop
a piñata / pinata | 3 | s3 hbday paper colorful hceil hstring mexico holds ~food hbreak kids ~hpics ~funny toy ~cute ~round
a greeting card / birthday card | 3 | s2 paper hpics read hwriteon ~hmail hbday hfold ~hgift ~christmas ~love shop hboxy cheap talk ~home ~music ~hmany
a present / gift / wrapped gift | 5 | s2-3 hgift holds hboxy colorful hwrap hbday christmas ~paper ~hstring liked ~kids opens ~hpics ~hwed ~home ~deco
wrapping paper / gift wrap | 3 | s3 paper hwrap colorful hpics hbday christmas hused shop flat hfold cheap ~home honce ~shiny
a ribbon / bow | 3 | s2 cloth long htie ~hwrap colorful deco ~hgift ~hhair ~shiny ~hstring cheap shop ~home ~hwed ~christmas -party ~party old1000 ~worn ~hwomen ~soft
a birthday candle | 3 | s1 hbday hburn light hot hused honce colorful cheap shop long ~food ~stripes ~home ~kids ~hmany
fireworks / a firework | 4 | s2-3 hburn light noise sky fly ~us colorful night danger ~china ~summer hot ~old1000 liked -home outdoors
a sparkler | 2 | s2 hburn light held hot long night ~danger shiny ~us ~summer cheap ~kids ~hwed ~gold outdoors
// ===== Keys, locks, money, bags
@ thing old1900
a key | 5 | s1 metal hlock hdoor pocket ~shiny held daily old1000 home ~hholes gold ~hmany hprong ~hopener
a padlock / lock | 3 | s1-2 metal hlock ~hdoor held pocket ~shiny ~gold old1000 ~crime ~home ~numq ~strong
a keychain / key ring | 2 | s1 metal ~round ~hlock pocket ~hgift daily home ~colorful shiny ~hpics ~gold cheap
a doorknob / door handle | 1 | s1-2 hdoor ~round metal ~shiny ~gold held hhandle daily home hspin ~old1000 hmany
a door | 4 | s4-5 wood hdoor opens hhandle daily ~hlock flat hboxy old1000 home -hand ~glass ~brown ~white hmany
a window | 4 | s3-4 glass clear hdoor opens hbreak flat hboxy daily home ~old1000 ~hlock -hand ~shiny ~white hmany
a safe | 3 | s3-4 metal hlock money holds opens numq crime strong ~pricey ~office hhandle hboxy -hand ~black ~gray hdoorx
a piggy bank | 4 | s2-3 money holds kids pink ~stone ~plastic hbreak cute ~toy hholes ~hgift home bedroom ~round face legs legs4 ~tail
a coin | 5 | s1 metal round flat money pocket gold shiny numq hpics old1000 cheap ~hthrow home ~held ~daily hmany
a dollar bill / bill / banknote / paper money | 3 | s1-2 paper money flat numq hpics green pocket hfold hboxy home ~daily us ~hmany
a credit card / bank card | 3 | s1 plastic flat money pocket numq hboxy daily ~shiny colorful -old1900 home ~held ~hmany
a wallet | 4 | s2 hleather money holds pocket ~hcarry hfold ~hmen daily ~hgift home opens ~hzip ~hpocket ~brown ~black ~fashion
a purse / handbag | 4 | s2-3 hcarry holds hwomen fashion hleather hhandle ~hstring ~hzip colorful ~pricey ~hgift home opens ~worn ~hpocket ~money
a backpack / schoolbag / rucksack | 4 | s3 hcarry holds hzip ~kids cloth ~worn ~hupper colorful hpocket ~sport ~travel home school ~mountain ~hhandle ~hschool ~opens ~daily office ~street ~outdoors ~hwash
a suitcase | 4 | s3-4 hcarry holds hhandle ~wheels ~hzip opens hboxy ~hlock ~plastic ~hleather home ~black ~colorful ~travel
a briefcase | 2 | s3 hcarry holds hhandle hleather office ~hmen hboxy ~hlock ~money opens ~holdf ~black ~brown
a shopping bag / tote bag | 1 | s3 hcarry hhandle holds shop ~paper ~cloth ~plastic home cheap colorful ~hpics ~street ~hwash hfold
a plastic bag | 3 | s2-3 plastic holds hcarry ~honce shop cheap ~hhandle ~flat ~nature home -old1900 ~danger white ~soft ~clear ~daily ~street hmany hfold
a paper bag | 1 | s2-3 paper holds hcarry shop brown cheap hfold ~honce home ~food ~htrash ~hmany
a box / cardboard box | 4 | s3 paper holds opens hboxy brown ~hmail ~hfold ~hlid cheap home hgarage ~htrash ~hmany
a package / parcel | 3 | s2-3 paper holds hmail hboxy brown hwrap ~hstring ~hgift ~opens home ~numq ~talk
an umbrella | 5 | s2-3 hrain hfold opens hhandle long held ~point ~cloth ~colorful ~uk street ~hsun home ~wet ~buttons ~black ~metal ~shop outdoors
a beach umbrella / parasol | 2 | s3-4 hsun sea summer opens hfold colorful long ~stripes ~point ~hrain -home ~cloth outdoors
a walking stick / cane | 2 | s3 long held hhandle wood aged ~health ~holdf ~home brown ~metal ~outdoors
a handkerchief / hankie | 3 | s1-2 cloth flat hfold soft pocket ~clean ~health ~hboxy held ~hmen ~holdf ~magic home ~colorful ~hgift white ~cheap hwash
a folding fan / hand fan | 1 | s2 hblow hfold held summer ~japan ~china ~es hpics colorful ~paper ~deco ~hwomen opens ~holdf old1000
a magic wand / wand | 3 | s2 magic long held ~point ~kids ~toy ~film ~tale ~black ~wood ~shiny ~halloween
// ===== Clothes
@ thing hcloth worn cloth colorful home bedroom fashion old1900 hfold ~shop
a sweater / jumper / pullover | 5 | s3 hupper hwarm winter hsleeve soft ~hgift ~christmas ~hsew ~furry ~daily ~hwash ~hmany
a T-shirt / tee | 5 | s3 hupper summer daily ~hpics hsleeve ~sport -old1900 ~old1900 ~hgift soft ~white ~cheap hwash hmany
a shirt / dress shirt / button-down shirt | 4 | s3 hupper hsleeve hbutton ~hmen daily ~blue ~office ~hformal ~hpocket ~old1000 ~soft ~white hwash hmany
a blouse | 2 | s3 hupper hsleeve ~hbutton hwomen ~office ~hformal ~soft ~white hwash
a dress | 5 | s3 hwomen hupper hlegs ~hformal ~party ~hzip ~hsleeve ~summer ~hwed old1000 ~kids ~soft ~liked hwash ~hmany
a wedding dress / wedding gown / bridal gown | 3 | s3 hwomen hupper hlegs hformal hwed white party love -colorful -home ~hsleeve ~hzip ~hbutton soft -bedroom ~hlace -daily -long ~pricey ~liked
a skirt | 4 | s3 hwomen hlegs hwaist ~hzip ~hbutton ~summer old1000 ~soft ~daily hwash
a pair of pants / pants / trousers / slacks | 4 | s3 hlegs hwaist hpocket hzip hbutton daily ~hpair ~office -colorful ~colorful ~long ~blue ~black ~gray ~soft hwash hmany
a pair of jeans / jeans / blue jeans | 5 | s3 hlegs hwaist hpocket hzip hbutton blue -colorful us daily ~hpair liked ~long hwash ~hmany
a pair of shorts / shorts | 4 | s3 hlegs hwaist summer ~hpocket ~hzip ~sport ~hpair ~sea ~hswim hwash
leggings / tights | 2 | s3 hlegs hwomen hstretch ~hunder ~hwaist ~sport ~hpair soft ~black hwash
a jacket | 4 | s3 hupper hcoat hsleeve ~hzip ~hbutton hpocket ~hwarm ~hleather ~daily ~winter ~blue ~hrain ~soft ~black outdoors ~hwash
a coat / overcoat / winter coat | 5 | s3 hupper hcoat hsleeve hbutton ~hzip hpocket hwarm winter ~long ~snow ~gray ~brown ~old1000 ~soft ~black outdoors ~hwash
a raincoat | 3 | s3 hupper hcoat hrain hsleeve ~plastic yellow ~hbutton ~hzip ~hpocket ~wet ~kids ~cloth outdoors ~hwash
a hoodie / hooded sweatshirt | 4 | s3 hupper hsleeve hwarm hpocket ~hzip ~hhead ~sport -old1900 ~hcoat ~black soft ~gray ~daily hwash
a vest / waistcoat | 2 | s3 hupper ~hbutton ~hzip ~hformal ~hmen ~hpocket ~hwarm ~soft ~hwash
a suit | 4 | s3 hupper hlegs hformal hmen hbutton hpocket hsleeve office ~hwed -colorful ~pricey ~daily ~black ~gray ~blue ~bedroom
a tuxedo | 3 | s3 hupper hlegs hformal hmen ~hwed black white party hbutton hsleeve -colorful -daily -home ~music ~bedroom ~pricey
a tie / necktie | 4 | s2 hneck hmen hformal office htie long colorful ~hgift ~daily ~stripes ~hpics ~soft ~hmany
a bow tie | 3 | s1 hneck hmen hformal ~party htie ~hwed ~funny ~red ~stripes ~black
a scarf | 4 | s2-3 hneck hwarm winter long soft ~htie hgift ~snow ~stripes ~hwomen ~old1000 ~outdoors ~hwash
a bra | 2 | s2 hwomen hunder hupper ~hstretch ~hstring daily ~hpair ~soft ~black ~white ~pink ~fashion hwash
underwear / underpants / panties | 3 | s2 hunder ~hlegs hwaist daily ~hstretch ~funny ~hpair soft ~white ~cheap ~fashion hwash hmany
a pair of socks / socks / a sock | 5 | s2 hfeet hpair ~hwarm ~hunder daily soft cheap ~hstretch ~hgift ~stripes ~hsew ~christmas -fashion ~fashion old1000 ~white hwash hmany
a swimsuit / bathing suit | 4 | s2-3 hswim summer sea hstretch ~hwomen ~hupper ~hlegs -daily ~sport ~wet ~soft water ~outdoors hwash
swim trunks / bathing trunks | 2 | s2 hswim summer sea hmen hlegs hwaist ~hpocket -daily ~hstring ~wet ~soft water ~outdoors hwash
a bikini | 3 | s1-2 hswim summer sea hwomen ~hpair ~hupper ~hlegs ~hstring -old1900 -daily ~liked ~soft water ~outdoors hwash
overalls / dungarees | 2 | s3 hlegs hupper hbutton hpocket farm ~kids ~hpair ~holdf ~blue hwash
a kimono | 3 | s3 japan asia hupper hlegs hsleeve htie ~hwomen colorful ~hformal old1000 -daily -home ~hpics -long ~soft ~bedroom ~hwash
a sari | 1 | s3 india asia hwomen colorful ~hwrap ~hformal old1000 -home ~home -bedroom ~long ~soft ~hwash
a kilt | 2 | s3 uk hmen hlegs hwaist stripes ~hformal ~music -home -daily ~old1000 ~bedroom
a poncho | 1 | s3 ~hrain hupper hcoat ~hwarm ~mexico ~latin ~plastic ~stripes -home ~home ~soft outdoors ~hwash
a cape / cloak | 2 | s3 ~hupper hcoat ~hneck ~magic ~halloween ~super ~comic old1000 ~holdf -home -daily ~htie -long ~red ~black ~soft ~bedroom ~tale ~hwash
a tutu | 3 | s2-3 hwomen hlegs hwaist pink kids ~music soft ~hstretch -daily ~cute -home ~home ~hwash
a cardigan | 1 | s3 hupper hbutton hsleeve hwarm ~hwomen soft ~aged ~hpocket ~hsew ~hwash
a corset | 1 | s3 hwomen hupper holdf hlace htie old1900 ~hunder -home -daily ~hformal ~hstring ~bedroom ~hfold
a belt | 4 | s2 hwaist hleather long ~hmen -colorful -cloth ~metal hholes ~hgift ~brown ~black old1000 ~daily ~hfold
suspenders | 1 | s2 hupper ~hmen ~holdf hstretch ~hpair ~hbutton long -daily
a onesie / baby romper | 2 | s2 hbaby kids hupper hlegs hbutton soft cute ~hsleeve ~hpics ~pink ~blue ~white ~fashion hwash
a bib | 2 | s2 hbaby kids hneck htie ~htable ~cute ~plastic ~hpics -hcloth ~hcloth kitchen -bedroom ~soft ~white ~cook -daily food hwash
a diaper / nappy | 3 | s2 hbaby kids hunder ~hlegs hwaist honce hused ~plastic white soft shop ~smell ~hstick -fashion ~cloth ~funny ~hwash
// ===== Gloves, hats, scarves and other things worn
@ thing worn home old1900
a pair of gloves / gloves / a glove | 4 | s2 hhand hpair hwarm winter ~hleather soft ~snow cloth ~fashion ~hcloth ~colorful ~garden ~hgard ~old1000 outdoors ~hwash
a pair of mittens / mittens | 3 | s2 hhand hpair hwarm winter snow soft ~hsew cloth ~christmas colorful ~hcloth ~hstring ~kids outdoors ~hwash ~cheap
earmuffs | 3 | s2-3 hears hhead hwarm winter snow soft ~hpair ~furry cloth colorful ~kids ~hcloth ~round old1900 outdoors ~hwash
a hat | 5 | s2-3 hhead ~hwarm ~hsun fashion colorful old1000 ~cloth hcloth ~black ~magic ~outdoors ~hmany
a baseball cap / cap | 4 | s2-3 hhead hsun ~sport us ~summer cheap ~hpics cloth hcloth colorful ~fashion ~hmen ~kids ~daily outdoors ~hwash
a top hat | 3 | s2-3 hhead hmen hformal black ~round ~magic ~holdf ~uk ~party -colorful hcloth -home ~funny ~aged ~cloth
a cowboy hat | 3 | s2-3 hhead us ~hmen brown ~hleather hsun farm ~desert -home ~home hcloth ~cloth ~summer ~film outdoors
a beanie / knit cap / winter hat | 3 | s2 hhead hwarm winter snow soft ~hsew cloth hcloth colorful ~stripes cheap outdoors ~hwash
a sun hat / straw hat | 1 | s3 hhead hsun summer ~sea hcloth ~hwomen yellow ~farm ~round outdoors
a sombrero | 3 | s3 hhead mexico latin hsun round ~desert ~summer ~colorful ~funny ~party -home ~music hcloth ~cloth outdoors
a beret | 1 | s2 hhead fr soft cloth ~black ~hwomen hcloth ~fashion ~red ~war ~round
a graduation cap / mortarboard | 2 | s3 hhead school black hboxy hformal ~party hstring hthrow -daily -home hcloth ~cloth ~flat
a chef's hat | 1 | s2-3 hhead white cook food ~fr cloth hcloth -home ~kitchen
a crown | 4 | s2-3 hhead gold metal shiny rule hgem pricey old1000 tale ~myth ~kids ~hjewel -home ~one -fashion ~red ~uk ~point ~round
a tiara | 3 | s1-2 hhead hwomen hjewel hgem shiny gold ~rule ~hwed ~party ~tale ~pricey -home ~kids metal ~fashion ~old1000
a headband | 1 | s1-2 hhead hhair ~hwomen ~hstretch ~plastic ~sport ~fashion colorful bedroom -old1900 ~old1900
a veil | 2 | s2-3 hhead ~hface hwomen hwed white cloth ~clear ~faith soft -home ~hformal old1000 ~fashion ~party
a wig | 3 | s2-3 hhead hhair furry ~funny ~colorful ~fashion -home ~old1000 ~halloween
a bandana | 2 | s2 cloth ~hneck ~hhead htie colorful red ~us hfold cheap ~farm ~hcloth flat ~outdoors hwash
a pair of sunglasses / sunglasses / shades | 4 | s2 hface hsun summer ~glass ~plastic ~hpair hfold fashion ~daily ~hbreak -old1900 shiny ~hgift black ~sea ~shop outdoors
a pair of glasses / glasses / eyeglasses | 4 | s2 hface glass clear hfold health ~hbreak ~hpair ~aged ~read ~black ~fashion old1900 ~daily
a monocle | 1 | s1 hface glass round holdf hmen ~hstring ~gold old1900 -home ~funny ~aged clear
a pair of swim goggles / goggles | 3 | s2 hface hswim sea clear hstretch sport ~hpair ~hrubber -old1900 ~home water plastic summer ~outdoors ~colorful ~cheap ~tiny wornhead protect ~outdoors
// ===== Jewelry
@ thing hjewel worn shiny fashion home old1000 hgift ~deco
a necklace | 4 | s1-2 hneck hstring hwomen gold ~hgem ~pricey ~round ~love pocket ~deco ~metal ~hmany
a pearl necklace | 2 | s1-2 hneck hgem hstring white round hwomen ~aged ~sea -home ~home ~pricey
a bracelet | 3 | s1 hhand ~hwomen round ~hstring pocket ~hgem ~colorful gold ~metal ~hmany
a ring | 4 | s1 hhand hfinger round gold ~hgem pocket ~love ~pricey ~magic metal ~hmany
a wedding ring / wedding band | 4 | s1 hhand hfinger round gold hwed love party ~hgift ~pricey ~hpair pocket metal -colorful ~faith ~daily
an engagement ring / diamond ring | 3 | s1 hhand hfinger round ~gold hgem hwed love pricey hwomen pocket metal ~clear ~old1000 old1900
a pair of earrings / earrings / an earring | 3 | s1 hears hpair hwomen ~gold ~hgem pocket ~pricey ~point ~round ~colorful ~metal ~hmany
a brooch / pin | 1 | s1 hupper hwomen ~hgem point ~hstick ~aged pocket ~gold ~holdf ~deco
a locket | 3 | s1 hneck hstring opens hpics love hwomen pocket ~round ~holdf ~aged metal gold ~old1000 old1900
a pair of cufflinks / cufflinks | 1 | s1 hmen hformal ~hhand hpair metal pocket ~gold ~hgem -home ~home old1900
a jewelry box | 3 | s2-3 -hjewel -worn holds opens hlid bedroom ~music ~hwomen ~wood ~deco ~hmirror ~hdrawer ~hboxy ~shiny ~fashion
a music box | 3 | s2-3 -hjewel -worn music noise hspin ~holdf opens hlid ~wood deco ~kids ~hboxy -shiny ~shiny ~bedroom -fashion -old1000 ~hdoll old1900 ~liked ~metal ~holds ~cute ~tiny playsrec
// ===== Shoes
@ thing hshoe worn hfeet hpair home fashion old1900 ~shop
a pair of shoes / shoes / a shoe | 5 | s2-3 ~hlace ~hleather daily old1000 colorful ~brown ~black ~hrubber ~tale ~outdoors ~hmany
a pair of sneakers / sneakers / tennis shoes / running shoes | 4 | s2-3 hlace sport hrubber ~cloth ~white colorful daily ~us -old1900 ~liked ~outdoors ~hwash ~hmany
a pair of boots / boots / a boot | 4 | s2-3 hleather ~hlace ~hzip ~winter ~hrain ~snow ~long old1000 ~farm ~hwarm ~hrubber ~brown ~black outdoors
a pair of rain boots / rain boots / rubber boots / wellies | 2 | s2-3 hrain hrubber ~wet yellow ~farm garden ~kids colorful ~uk ~hgard ~fashion outdoors
a pair of sandals / sandals | 3 | s2-3 summer ~sea ~hleather old1000 ~hstring ~hholes brown ~hswim ~outdoors
a pair of flip-flops / flip-flops | 3 | s2-3 summer sea hswim hrubber plastic cheap colorful ~noise -old1900 ~flat ~outdoors
a pair of slippers / slippers | 3 | s2-3 soft cloth hwarm bedroom ~furry ~night ~aged ~hgift ~funny ~daily ~liked ~fashion ~hwash
a pair of high heels / high heels / stilettos | 3 | s2-3 hwomen fashion hformal ~point ~hleather ~party ~daily ~hwed ~black ~red
a pair of clogs / clogs / wooden shoes | 1 | s3 wood nl ~holdf yellow ~farm -home noise ~hpics ~old1000 ~fashion
a pair of ice skates / ice skates | 4 | s3 snow winter cold sport point hlace -home ~home ~cold ~kids ~hleather -daily ~white ~metal -fashion outdoors ~black ~danger ~cloth ~travel ~old1000 ~liked ~nordic ~canada ~dances ~tiny ~standon ~racing blade wornfeet ~hockeyg ~outdoors
a pair of roller skates / roller skates / Rollerblades / inline skates | 4 | s3 wheels sport hlace kids ~travel ~fast ~colorful ~hrubber -daily ~home -fashion outdoors ~danger ~metal ~plastic ~toy ~street ~liked ~tiny muscle ~standon wornfeet outdoors
a shoelace / shoelaces | 2 | s1-2 hlace htie hstring long cloth -hshoe ~worn -hfeet ~hfeet cheap ~shop colorful ~white ~daily -fashion ~hwash
// ===== Toys
@ thing toy kids home old1900 ~shop
a teddy bear | 5 | s2-3 hdoll soft furry cloth brown cute liked bedroom ~hbed ~night face hgift ~christmas ~old1900 ~hsew legs ~bearish ~hwash
a doll | 5 | s2-3 hdoll face legs ~hwomen ~plastic ~cloth old1000 ~cute hgift ~scary ~hhair bedroom colorful ~hmany
a stuffed animal / plush toy / soft toy | 3 | s2-3 hdoll soft ~furry cloth cute liked face hgift bedroom ~hbed colorful ~legs ~hwash ~hmany
a rag doll | 1 | s2-3 hdoll cloth soft face legs ~holdf ~hsew ~cute ~tale colorful ~hwash
a puppet / hand puppet | 3 | s2-3 hdoll cloth face ~tv ~funny ~worn ~hhand colorful ~soft ~hsew ~held ~old1000 ~hwash
a marionette / string puppet | 1 | s2-3 hdoll hstring wood face ~it ~tale ~holdf legs ~funny -home ~music held ~old1000
an action figure | 3 | s2 hdoll plastic face legs ~film ~comic ~super -old1900 pocket ~strong colorful ~hpieces
a toy car / model car | 3 | s1-2 wheels ~plastic ~metal pocket colorful ~fast -old1900 ~old1900 ~cheap ~held ~hmany
a toy train / model train / train set | 2 | s2-3 wheels ~metal ~electric ~noise ~christmas hpieces colorful ~pricey ~long ~engine
a dollhouse | 3 | s3-4 holds ~plastic ~hwomen opens ~hpieces ~deco colorful ~hboxy bedroom ~pricey ~wood hdoorx
a rocking horse | 3 | s4 wood sit legs ~tail ~hhandle ~christmas ~holdf brown ~white ~horsek ~legs4 face
a toy box / toy chest | 1 | s3-4 holds hlid opens wood ~plastic bedroom colorful hboxy ~hfurn ~toy
a ball | 5 | s2-3 round hbounce hthrow sport ~hrubber colorful hout garden cheap old1000 ~hinflate shop ~held liked ~hgame ~kids outdoors
a beach ball | 3 | s3 round hinflate ~hbounce hthrow sea summer colorful plastic hout ~stripes cheap shop -home ~home ~hswim ~soft ~water ~garden outdoors
a bouncy ball / rubber ball / super ball | 2 | s1 round hbounce hrubber pocket colorful cheap ~shop ~hthrow ~shiny -old1900 ~old1900 ~outdoors
a kite | 4 | s3 fly sky hstring hout colorful ~paper ~cloth ~plastic ~summer ~china ~old1000 flat ~tail ~garden ~sea ~held -home ~home liked ~shop ~kids ~cheap outdoors ~stripes ~wood ~tiny wind strings rope outdoors
a yo-yo | 3 | s1 hstring round hspin pocket ~plastic ~wood colorful ~old1000 cheap held ~hthrow ~shop
a spinning top / top | 2 | s1 hspin ~round ~wood point old1000 pocket colorful ~holdf ~noise cheap
a jump rope / skipping rope | 3 | s2 hstring long hhandle hout ~sport ~hschool cheap colorful held ~hwomen ~garden outdoors ~plastic ~cloth ~street ~school ~tiny rope gym ~boxingg ~outdoors
a hula hoop | 3 | s3 round plastic hspin hout colorful ~sport ~old1900 -old1000 ~summer ~garden outdoors
a frisbee / flying disc | 4 | s2-3 round flat plastic hthrow fly hout summer sport ~sea garden colorful -old1900 ~brand ~hgame ~held ~sky ~kids ~cheap outdoors ~liked ~us ~tiny throwit ~teamsp outdoors
a jigsaw puzzle / puzzle | 4 | s2-3 hpuzzle hpieces paper hpics colorful ~hboxy ~hgift -kids ~kids ~clever ~hliving ~shop ~flat ~liked
a Rubik's Cube / magic cube | 4 | s2 hpuzzle hspin plastic colorful hboxy -kids ~kids ~clever ~russia ~europe -old1900 ~modern ~brand ~hgift held ~pocket
toy blocks / building blocks | 3 | s1-2 hpieces wood hboxy colorful ~numq ~hpics ~hbaby ~cheap old1900 hmany
Lego / Lego bricks | 4 | s1 hpieces plastic colorful hboxy ~hholes brand nordic -old1900 ~film ~game ~pricey ~clever liked hgift hmany ~one ~red ~yellow ~business y1950 y1990 y2000 blockbuild
a marble / marbles | 3 | s1 glass round shiny pocket hpieces colorful ~clear ~hthrow hgame ~old1000 ~holdf hout cheap hmany
a die / dice / a pair of dice | 4 | s1 hboxy numq hthrow hgame white pocket ~plastic old1000 ~hpair ~money ~kids cheap shop held stripes ~game ~hmany
a deck of cards / playing cards / cards | 4 | s2 paper hpieces numq hpics hgame flat hboxy pocket red black white shop cheap ~magic old1900 ~money -kids ~held ~hgift ~game ~hmany
dominoes / a domino | 3 | s1 hpieces hgame ~numq black white hboxy pocket ~wood ~plastic -kids ~kids ~old1000 ~aged ~flat stripes ~game hmany ~work ~liked ~china kbgame y1950 y1990 y2000
a board game | 3 | s3 hgame hpieces paper hboxy hpics colorful ~hliving -kids ~kids ~numq ~hgift ~flat ~opens ~liked ~game
a dartboard / darts / a dart | 3 | s1-3 hgame hthrow point numq ~hwall ~danger sport ~uk -kids -home ~home colorful ~metal ~round ~weapon ~red ~green ~black ~stripes ~fly ~plastic ~held ~party ~tiny throwit aimsp
a water gun / squirt gun / water pistol | 4 | s2-3 hwater plastic summer hout colorful ~weapon held ~garden ~funny ~buttons ~water ~wet ~old1900 ~cheap outdoors ~war ~tiny trigger sprays aimsp shoots outdoors
a slingshot | 3 | s2 hstretch hrubber ~weapon ~wood held ~danger hout ~hthrow -home ~home ~funny old1900 ~kids outdoors ~brown ~metal ~plastic ~cheap ~faith ~comic ~tiny ~rope aimsp shoots outdoors
a jack-in-the-box | 1 | s2-3 opens hlid hspin ~music noise face funny ~scary holdf hboxy colorful hhandle
a rattle / baby rattle | 2 | s2 hbaby noise held hhandle plastic colorful cute ~round ~old1000 ~cheap
a kaleidoscope | 1 | s2 ~glass ~hpics colorful hspin ~round ~science ~holdf held ~clear ~long
soap bubbles / bubble wand / bubbles | 3 | s1-2 hblow round clear wet hout summer hbottle ~fly ~colorful cheap shiny ~soft ~hused shop liked held ~garden outdoors
a sandbox / sandpit | 2 | s5 hout garden ~sit holds ~wood hboxy -home ~home summer -hand outdoors
a swing / swing set | 3 | s4-5 sit hout garden ~wood ~metal -home ~home -hand hstring ~liked outdoors
a slide / playground slide | 3 | s5-6 hout garden ~metal ~plastic long -home ~sit -hand ~fast colorful outdoors
a seesaw / teeter-totter | 2 | s5 hout garden long ~wood ~metal sit -home -hand hhandle ~colorful outdoors hpair
a trampoline | 4 | s5-6 hbounce hout garden round hstretch ~legs ~sport -home ~home -hand -old1900 ~black ~sit ~kids ~liked outdoors ~flat ~soft ~blue ~danger ~metal ~cloth ~summer ~giant ~gym outdoors
a pinwheel | 2 | s2-3 hspin ~hblow hout colorful ~paper ~plastic held ~summer -home ~home cheap ~garden ~long outdoors
a water balloon | 1 | s1-2 hrubber hthrow hbreak wet summer hout colorful cheap ~round -home ~home ~funny hliquid ~water outdoors
a snowman | 4 | s4 snow cold winter white face hout ~christmas ~nature -home ~made -cheap -toy ~toy ~cute ~film ~liked ~round old1900 ~old1000 ~garden ~kids outdoors
a snowball | 3 | s1-2 snow cold winter white round hthrow ~wet ~made -home hout ~funny ~weapon ~nature old1000 held old1900 ~kids outdoors
a sandcastle | 3 | s3 sea summer -home hout yellow ~brown ~hbreak ~made ~deco ~nature outdoors
a paper airplane / paper plane | 3 | s2 paper fly hthrow hfold point cheap white ~sky ~flat -home ~home ~funny -hschool ~wings ~office ~school ~tiny throwit ~outdoors
a whistle / referee's whistle | 4 | s1 hblow noise pocket ~metal ~plastic ~sport ~hstring held cheap ~music ~kids -kids ~shop ~outdoors ~shiny ~gold ~worn ~kids ~tiny ~instrum ~emerg blown ~alarm ~teamsp ~basketg ~soccerg ~footballg ~atwork
a boomerang | 3 | s2-3 hthrow fly wood aus ~weapon hout ~sport ~old1000 held -home ~home brown ~colorful outdoors ~plastic ~comic ~tiny throwit outdoors
a nesting doll / matryoshka / Russian doll | 2 | s2 hdoll wood face russia europe colorful hpieces opens holds ~deco ~hgift ~cute ~old1900 -kids ~kids ~round
a toy soldier / tin soldier | 2 | s1 hdoll ~metal ~plastic face legs war red pocket ~holdf ~tale ~christmas ~hpieces ~colorful
a whoopee cushion | 2 | s2 hinflate hrubber funny noise ~hblow ~sit cheap pink ~round flat -home ~home soft
a rubber duck / rubber ducky | 4 | s2 yellow hrubber ~plastic bath water ~wet cute face ~bird ~hbaby noise cheap shop funny ~liked ~old1900
a toy wagon / little red wagon | 2 | s3-4 wheels red ~metal hhandle holds hout ~us ~garden ~travel -home ~home ~sit outdoors
// ===== Baby things
@ thing hbaby kids home old1900
a pacifier / dummy / binky | 3 | s1 ~hface ~plastic hrubber pocket ~hstring cute ~daily ~colorful old1900 ~cheap
a baby bottle | 3 | s2-3 hliquid plastic hlid heatw hrubber ~kitchen ~clear holds ~daily held ~cook hdrinkf
a stroller / baby carriage / pram | 3 | s3-4 wheels hhandle street hfold ~sit -hand ~black ~garden ~cloth travel outdoors
a baby car seat / car seat | 2 | s3 sit plastic ~hstring ~travel -old1900 ~health ~black ~cloth ~outdoors
a baby monitor | 1 | s2 electric noise ~screen talk night -old1900 bedroom ~buttons ~plugs ~modern
a baby mobile / crib mobile | 1 | s2-3 hceil hspin hstring ~music colorful hbed bedroom deco cute ~hpics
a playpen | 1 | s4 ~legs hholes ~hfloor ~hfold ~wood ~plastic hliving -hand
a changing table | 1 | s4 hfurn legs ~wood hdrawer ~bedroom -hand ~flat
// ===== School and office
@ thing office school write held old1900 shop
a pencil | 5 | s2 long point wood yellow cheap hschool hused ~home pocket held ~daily hmany
a pen / ballpoint pen | 5 | s2 long ~plastic ~metal ~hlid daily cheap pocket hschool ~home ~hused ~buttons -old1900 ~old1900 ~point ~blue ~black hmany
a fountain pen | 1 | s2 long ~holdf hlid ~gold ~pricey ~hgift ~black ~shiny pocket -shop ~home ~metal ~school
a quill / feather pen | 2 | s2 long holdf old1000 ~wings ~made ~magic ~book -shop ~point -office -school ~soft ~white
a marker / felt-tip pen | 3 | s2 hcolor hlid colorful long hschool ~smell hused ~home cheap -old1900 plastic ~kids ~hpieces ~hmany
a highlighter | 2 | s2 hcolor hlid yellow long ~hschool hused ~home -old1900 cheap plastic ~read ~colorful -kids
a crayon / crayons | 4 | s1 hcolor colorful kids hschool long cheap hused ~hpieces ~smell home ~round office ~hbreak hmany
colored pencils / a colored pencil | 2 | s2 hcolor colorful wood hschool kids long point ~hpieces home ~hused office cheap hmany
a paintbrush / brush | 3 | s2 hcolor hhandle long ~wood soft ~furry ~hschool ~home -write ~write ~office cheap ~school
paint / a can of paint | 2 | s2-3 hcolor hbottle hlid wet colorful smell hused hgarage ~home -write -held ~hschool ~office ~school
a chalkboard / blackboard | 3 | s4-5 hwriteon black ~green hwall flat hboxy -held -shop ~holdf ~stone -hand -write ~write
a whiteboard | 2 | s4 hwriteon white hwall flat hboxy -held -shop -old1900 ~modern -hand -write ~write ~plastic
an eraser / rubber | 3 | s1 hrubber pocket hschool pink cheap ~write -write ~write ~home hused ~white
a pencil sharpener / sharpener | 3 | s1 hcut ~metal ~plastic pocket hschool ~hspin hholes -write ~home ~electric cheap
a ruler | 3 | s2-3 long flat numq measure ~plastic ~wood ~metal hschool hboxy -write ~write ~home ~science ~tool cheap
a calculator | 4 | s2 numq buttons electric screen ~measure ~science hschool ~money -old1900 hboxy ~home -write ~black ~plastic ~shop ~gray ~tool ~modern ~cheap ~clever ~robot ~tiny gadget ~keyboard battery compute buttons ~atwork
a notebook | 4 | s2-3 paper hwriteon ~read hschool flat hboxy ~hpics colorful hused ~home opens -write ~write ~hgift ~held ~daily cheap ~hmany
a diary / journal | 3 | s2-3 paper hwriteon read ~love ~hlock ~hgift bedroom ~night hboxy home ~book opens -office -school ~school -write ~write ~hwomen ~kids ~held ~shop
a book | 5 | s2-3 paper read ~hpics hboxy home opens old1000 ~daily hliving bedroom ~hgift liked -write -held ~held ~book hschool ~numq ~shop hmany
a dictionary | 2 | s2-3 paper read hboxy hschool -write -held ~held ~clever home opens ~book ~shop
a newspaper | 4 | s2-3 paper read flat hfold hpics ~daily ~holdf hused honce cheap ~numq home -write -school ~held ~gray ~hmail ~talk ~office ~street
a magazine | 3 | s2-3 paper read hpics colorful ~shiny ~fashion hboxy cheap home -write -school ~held ~hmail flat ~office ~hmany
a comic book / comic | 3 | s2-3 paper read hpics colorful comic ~kids ~super funny home -write -office -school ~school cheap ~held ~flat
a coloring book | 2 | s3 paper hpics hwriteon kids ~hschool ~read home hboxy -write -held ~held cheap ~office
a sticky note / Post-it | 2 | s1 paper hwriteon hstick yellow hboxy -old1900 ~modern pocket hused flat cheap ~brand ~home ~write ~talk ~school hmany
a paper clip | 3 | s1 metal pocket hstick shiny gold cheap ~long -write -school ~school ~home hmany
a stapler | 3 | s2-3 metal hstick buttons ~noise ~hhandle -write ~home ~school ~point ~black ~held ~tool ~shop
tape / a roll of tape / sticky tape / Scotch tape | 3 | s1-2 hstick hused ~round clear plastic hschool ~hwrap ~hgift cheap home -write ~held -old1900 ~brand ~school
glue / a glue stick | 4 | s1-2 hstick hbottle hused hschool cheap hlid ~wet ~smell home -write ~kids ~white
a rubber band | 3 | s1 hstretch hrubber round pocket cheap ~hthrow ~colorful home -write -held ~held ~hstick ~hhair ~school hmany
a thumbtack / pushpin | 2 | s1 point ~metal hstick ~hwall pocket ~colorful -write -held cheap ~home ~school hmany
a hole punch | 1 | s2-3 hholes metal buttons -write ~home -shop ~gray ~held ~school
a folder / file folder | 2 | s3 ~paper ~plastic flat holds hboxy hschool hfold colorful -write ~home ~held cheap ~school
a pencil case | 2 | s2-3 holds hzip hschool kids colorful ~cloth ~plastic hcarry ~home -write ~hboxy opens office ~cheap
a sheet of paper / paper | 4 | s2 paper flat white hwriteon hfold hboxy cheap hschool hused home -held old1000 ~write ~daily hmany
an envelope | 4 | s2 paper hmail flat hboxy white hwriteon ~hstick holds ~opens talk cheap ~honce home -write -held -school ~hmany ~hfold
a postage stamp / stamp | 4 | s1 paper hmail hpics flat hstick numq colorful talk cheap hboxy ~money ~holdf -write -held pocket home -school ~shop ~hused ~honce ~hmany
a postcard | 4 | s2 paper hmail hpics hwriteon talk flat hboxy ~travel colorful cheap ~summer -write -held pocket -school ~home -office read ~shop
a letter | 3 | s2 paper hmail read hwriteon talk flat hfold ~love old1000 -held -write ~write ~home -school -shop ~holdf
a passport | 3 | s1-2 paper hpics pocket ~rule hboxy numq flat -write -held -school -shop -cheap home -office ~office ~blue ~red opens ~read ~travel
a ticket | 4 | s1 paper numq flat hboxy ~travel ~film ~sport ~music pocket ~honce ~read ~money -write -school -office ~shop ~cheap ~colorful ~hpics ~held
a bookmark | 2 | s1-2 paper flat long ~read ~hpics cheap pocket ~hgift -write -held -office ~colorful ~home ~hstring ~school
a scroll | 1 | s2 paper long read holdf old1000 ~round ~myth ~egypt ~rule -write -held ~held -office -school -shop ~magic
a sticker | 3 | s1 ~paper ~plastic hstick hpics colorful kids pocket flat cheap -write -held hschool ~home ~round ~office ~school ~hmany
a crossword puzzle / crossword | 2 | s2 paper hpuzzle numq hwriteon read hboxy ~clever ~aged -held -school -office -write ~write home ~black ~white
a bell / hand bell / church bell | 4 | s2 metal noise hring music ~faith ~christmas ~hhandle ~gold ~shiny old1000 ~hceil ~home -school ~school -write -shop ~round ~office ~party ~tiny ~giant ~instrum struck ~rope alarm ~outdoors
an abacus | 3 | s2-3 ~measure hpieces wood old1000 ~china ~asia holdf -write -shop colorful ~clever ~science -hschool ~held ~office ~round ~brown ~metal ~plastic ~toy ~kids ~cheap ~money ~russia ~japan ~tiny ~outofuse compute ~atwork
// ===== Sewing
@ thing hsew home old1900
a needle / sewing needle | 3 | s1 metal point long pocket ~danger held shiny gold old1000 hholes shop ~tool cheap ~hmany
a spool of thread / thread | 2 | s1 hstring long colorful cloth cheap ~round shop ~wood ~held ~hmany
a button | 3 | s1 round pocket hholes ~plastic colorful cheap ~hstick ~worn old1000 shop ~flat hmany
a zipper / zip | 4 | s2 ~metal ~plastic long hzip hstick ~hcloth ~worn -old1900 ~noise ~gold ~shop ~shiny hprong
a safety pin | 3 | s1 metal point pocket hstick shiny gold ~hbaby cheap shop ~hmany
a thimble | 1 | s1 metal hfinger ~worn pocket ~hholes ~holdf gold shiny ~aged ~old1000
a ball of yarn / yarn / wool | 3 | s2 round soft hstring cloth colorful ~aged ~furry ~shop old1000
a pair of knitting needles / knitting needles | 2 | s2 long point ~metal ~wood hpair held ~aged ~hwomen ~shop
a pincushion | 1 | s1-2 soft round ~hholes red ~cute cloth ~point
// ===== Garden and yard
@ thing garden hgard old1900
a rake | 3 | s3 long hhandle ~wood hgarage ~farm tool held -home ~home ~metal ~hsweep ~point outdoors hprong ~green ~brown ~plastic ~clean ~old1000 ~tiny ~digs ~crops outdoors ~atwork
a shovel / spade | 4 | s3 long hhandle metal ~wood hgarage farm tool held ~snow ~sea ~home old1000 ~point ~holds outdoors ~red ~brown ~gold ~plastic ~winter ~tiny digs builder ~crops outdoors ~atwork
a hoe | 2 | s3 long hhandle wood farm tool held old1000 ~home ~metal ~hcut outdoors ~brown ~tiny ~blade digs crops outdoors ~atwork
a pair of garden shears / pruning shears / clippers | 2 | s2-3 hcut metal point held hhandle tool hgarage ~home ~danger ~hpair outdoors
a garden hose / hose | 3 | s3 hwater long hrubber green hgarage summer ~plastic ~home ~kids ~water ~wet held outdoors
a watering can | 3 | s2-3 hwater hliquid hhandle hholes ~metal ~plastic green holds ~home ~cute ~water held ~tool ~nature outdoors
a sprinkler / lawn sprinkler | 2 | s2-3 hwater ~hspin summer ~kids wet ~home ~metal ~plastic ~water outdoors ~green ~moves ~toy ~farm ~robot ~tiny ~crops sprays outdoors
a wheelbarrow | 4 | s4 wheels hhandle holds metal farm hgarage ~old1000 ~home ~green ~red -hand ~tool outdoors ~wood ~plastic ~held muscle cargo ~digs builder outdoors ~atwork
a garden gnome | 3 | s2-3 deco face red hbreak stone funny ~cute ~de -hgard ~home ~tale ~aged colorful -hmen ~legs outdoors
a bird feeder | 2 | s3 holds ~hpet nature ~wood -hgard ~home ~food ~clear ~plastic hstring -hholes outdoors
a birdhouse | 2 | s3 wood holds hholes nature ~hpet -hgard ~home ~deco ~cute ~forest ~hboxy ~opens outdoors ~hdoorx
a doghouse / kennel | 3 | s4 hpet wood ~holds -hgard ~home ~cute ~red -hand hboxy hholes ~hdoor outdoors ~hdoorx
a fence / picket fence | 3 | s5 ~wood ~metal ~street ~hholes old1000 ~home ~brown -hand -hgard ~hgard ~long ~white farm ~hdoor ~point outdoors
a scarecrow | 3 | s4 farm face ~scary ~halloween ~film ~funny cloth ~wood -home ~legs yellow brown ~hgard -hand -hcloth ~nature outdoors ~paper ~deco ~old1000 ~book ~hat ~crops outdoors ~atwork
a tent | 4 | s5 cloth ~hfold ~mountain ~summer ~hbed ~hzip ~sea opens ~holds -hgard ~travel ~sport -home ~home colorful ~point -hand ~garden ~forest ~nature outdoors ~hdoorx ~soft ~orange ~green ~blue ~sit ~desert ~old1000 ~rope campg outdoors ~place ~old1000 ~night pinside ~phome
a mailbox / letterbox | 3 | s2-3 hmail ~metal ~hdoor holds opens ~hlid ~us -hgard home ~red ~blue ~wood ~numq ~talk street ~garden outdoors ~hdoorx
// ===== Pets
@ thing hpet ~home old1900
a dog collar / collar | 2 | s1-2 hneck ~worn ~hleather ~hstring colorful ~hholes ~metal cheap ~outdoors
a dog leash / leash | 3 | s2-3 hstring long ~hleather held hhandle street colorful ~cheap outdoors
a pet bowl / dog bowl | 2 | s2-3 holds ~heatw kitchen round ~metal ~plastic hfloor food ~hliquid ~colorful cheap
a birdcage / cage | 2 | s3 metal hholes holds opens ~hhandle ~gold ~hceil ~deco ~old1000 hdoorx
a fish tank / fishbowl / aquarium | 3 | s3 glass clear hwater wet holds hbreak ~round hliving ~light ~electric ~sea ~deco ~nature hliquid ~water
a litter box | 2 | s3 plastic ~htrash smell holds hboxy hfloor
a scratching post | 1 | s3 cloth ~wood ~furry -held ~long ~round ~toy
a dog bed / pet bed | 1 | s3 soft cloth hbed ~round hfloor ~sit cute ~hliving ~hwash
// ===== More things of the house
@ thing home old1900
a candle | 5 | s2 light hot hburn hused night ~deco shop ~christmas ~party ~hbday ~faith old1000 ~smell ~long white colorful cheap ~htable hliving ~hgift ~held ~hbreak ~round ~danger ~liked ~hmany
a pair of scissors / scissors | 5 | s2 hcut metal point held hholes ~hhandle hschool office kitchen ~shiny ~gold tool ~danger ~hpair cheap shop ~old1000 ~hsew ~plastic ~daily ~opens school
a match / matches / a box of matches | 4 | s1 wood hburn hot hused honce shop cheap pocket ~danger long ~hboxy ~kitchen ~hpieces -old1000 ~red light held hmany
a lighter | 3 | s1 hburn hot pocket ~metal ~plastic held ~buttons ~light ~danger shop -old1900 ~old1900 ~hused ~cheap ~colorful
a rope | 4 | s3 long hstring htie ~cloth hgarage ~farm ~sea ~mountain ~sport old1000 ~tool ~hfold -home ~home ~danger ~brown ~held strong ~outdoors
a piece of string / string | 3 | s1-2 long hstring htie cheap ~cloth ~white ~shop ~held old1000 ~kitchen pocket
a chain | 2 | s2-3 metal long strong hstring ~hlock ~shiny ~gray ~hgarage old1000 -home ~home ~noise
a ladder / stepladder | 4 | s4-5 ~metal ~wood hgarage ~tool ~hfold old1000 ~danger -hand ~long ~farm ~legs ~legs4 ~hgard ~outdoors ~brown ~gray ~garden ~emerg builder ~outdoors ~atwork
a horseshoe | 3 | s2 metal farm ~round hholes ~hwall ~hdoor old1000 -home ~gray ~hthrow ~deco ~outdoors ~black ~worn ~cheap ~sport ~tiny ~throwit outdoors
a treasure chest | 3 | s3-4 holds opens hlid wood gold money ~hlock ~sea ~tale ~film old1000 ~pricey holdf -home brown ~hgem ~shiny ~magic ~hhandle
a crystal ball | 1 | s2-3 glass round clear magic hbreak shiny ~scary -home ~deco ~light ~halloween ~old1000
firewood / a log | 2 | s2-3 wood hburn ~hot brown nature ~winter ~made ~hgarage -home ~home ~hliving ~hpieces ~long forest ~outdoors
` };
  (typeof module === 'object' && module.exports ? module.exports = P : (window.__genie = window.__genie || []).push(P));
})();
