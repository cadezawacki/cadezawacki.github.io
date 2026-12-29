/* What the genie knows about food and drink */
(function () {
  const P = { id: 'food', qs: `
= Food: what sort
fruitk | {Is} a fruit? | fruity
vegk | {Is} a vegetable? | veggie greens
nutk | {Is} a nut or a seed? | nuts seeds peanut
berry | {Is} a berry? | berries
citrus | {Is} a citrus fruit, like a lemon or an orange? | lemon orange lime
bean | {Is} a bean, a pea or a lentil? | legume pod
leafy | {Is} the leaves of a plant? | leaf lettuce greens herb
flourk | {Is} made mostly of flour or grain? | bread pasta dough wheat rice grain cereal
meatk | {Is} meat, or made mostly of meat? | beef pork chicken
seafood | {Is} fish or seafood? | fish shrimp shellfish
dairy | {Is} milk, or made from milk? | dairy cheese cream butter
cheesek | {Is} a cheese? | cheese
candyk | {Is} candy? | sweets confectionery
cakek | {Is} a cake, a cookie, a pie or a pastry? | baked bakery dessert
dessert | Do people eat {it} as dessert? | after dinner sweet
snack | {Is} a snack? | munchies nibble
dish | {Is} a dish that somebody cooks, a meal? | meal plate recipe cooked
soupk | {Is} a soup or a stew? | broth bowl
sauce | {Is} a sauce, a dressing or a spread? | condiment topping dip
spice | {Is} a spice, an herb or a seasoning? | seasoning flavor herb
cerealk | {Is} a breakfast cereal? | bowl flakes
= Food: taste and feel
tsweet | {Is} sweet? | sugar taste
tsalty | {Is} salty? | salt taste
tsour | {Is} sour? | tart taste acid
tspicy | {Is} spicy, hot like chili? | spicy hot chili pepper taste
tbitter | {Is} bitter? | taste | fuzzy
crunchy | {Is} crunchy? | crisp crispy
creamy | {Is} creamy? | smooth cream
sticky | {Is} sticky? | gooey
juicy | {Is} juicy? | juice
chewy | {Is} chewy? | chew
= Food: how it grows
eatraw | Do people eat {it} raw, just as it grows? | uncooked fresh raw
peeled | Do you peel {it} before eating? | peel skin
pit | {Does} have a pit or a stone in the middle? | stone seed pit
seedsin | {Does} have seeds you can see? | seeds pips
ontree | {Does} grow on a tree? | tree orchard
onbush | {Does} grow on a bush or a vine? | bush vine shrub
grunder | {Does} grow under the ground? | root underground dig
cob | {Does} grow on a cob? | ear corn
spiky | {Is} spiky or prickly on the outside? | spikes thorns prickly
fuzzyskin | {Does} have fuzzy or hairy skin? | fuzz hairy skin
shellk | Do you crack a hard shell to get at {it}? | shell crack
= Food: what comes from where
fromcow | {Does} come from a cow? | beef milk cow
frompig | {Does} come from a pig? | pork pig
frombird | {Does} come from a chicken or another bird? | chicken egg poultry turkey
bees | {Is} made by bees? | bee honey
grapes | {Is} made from grapes, or {is} grapes? | grape wine ~colorful
= Food: what is in it
fruitin | {Is} fruit, or {does} have fruit in {it}? | fruit
inbun | {Is} eaten in a bun or between bread? | sandwich bun roll burger
hascheese | {Does} have cheese in or on {it}? | cheese
hasegg | {Does} have egg in {it}? | egg eggs
haschoc | {Does} have chocolate in {it}? | chocolate cocoa
hasrice | {Is} rice, or made with rice? | rice
hasnoodles | {Is} pasta or noodles, or made with {them}? | pasta noodles spaghetti
hasmeat | {Does} have meat in {it}? | meat beef pork chicken
hastomato | {Does} have tomato in {it}? | tomato
haspotato | {Is} made from potatoes? | potato
hascorn | {Is} made from corn? | corn maize
hasnut | {Does} have nuts or peanuts in {it}? | nuts peanut
= Food: how it is made
cookedf | {Is} cooked before eating? | cooked boiled heated
baked | {Is} baked in an oven? | bake oven bakery
fried | {Is} fried? | fry oil deep-fried
grilled | {Is} grilled or barbecued? | grill barbecue roasted
pickled | {Is} pickled, or kept in vinegar or brine? | pickle vinegar brine
dried | {Is} dried? | dry dehydrated
= Food: how it is sold and kept
frozenf | {Is} kept in the freezer? | frozen freezer ice
fridge | {Is} kept in the fridge? | refrigerator chilled
canned | {Does} come in a can? | can tin
bottled | {Does} come in a bottle? | bottle
bagged | {Does} come in a bag? | bag packet
wrapper | {Does} come in a wrapper? | wrapped wrapper bar
boxed | {Does} come in a box or a carton? | box carton
= Food: how it is eaten
fingerfood | Do you usually eat {it} with your hands? | hands fingers finger food
spoon | Do you eat {it} with a spoon? | spoon bowl
chopsticks | Do people eat {it} with chopsticks? | chopsticks asian
onstick | {Does} come on a stick? | stick skewer
handful | Do you eat {it} by the handful, in many small pieces? | handful pieces bits
sliced | {Is} cut into slices to eat? | slice slices
straw | Do people drink {it} through a straw? | straw
iced | {Is} drunk with ice in {it}? | ice cubes
foam | {Does} have foam on top? | froth foam bubbles head
= Food: what it looks like
bigapple | {Is} bigger than an apple? | size large big
holes | {Does} have a hole or holes in {it}? | hole ring
layers | {Does} have layers? | layered
filled | {Is} filled or stuffed with something? | stuffed filling
wobbly | {Does} wobble? | jiggle jelly
melts | {Does} melt in your hand or in the sun? | melt
= Food: when and where
breakfast | {Is} eaten for breakfast? | morning
movies | Do people eat {it} at the movies? | cinema theater
fair | Do people eat {it} at a fair or a carnival? | fair carnival circus amusement park
bbq | Do people eat {it} at a barbecue? | barbecue cookout grill
thanksgiving | {Does} have to do with Thanksgiving? | holiday november
fastfood | Can you get {it} at a fast-food restaurant? | fast food drive-through
pizzatop | Do people put {it} on a pizza? | pizza topping
insalad | Do people put {it} in a salad? | salad
= Food: what it does to you
healthy | {Is} good for you? | healthy diet vitamins | fuzzy
fancy | {Is} a fancy, expensive treat? | luxury gourmet expensive | fuzzy
cry | Can {it} make you cry when you cut {it}? | tears cry
pops | {Does} pop or crackle? | pop crackle
chewgum | Do you chew {it} for a long time without swallowing? | chew gum
= Drinks
alcohol | {Does} have alcohol in {it}? | alcoholic drunk beer wine liquor booze
spirit | {Is} a strong liquor, like whiskey or vodka? | liquor spirits shot hard
cocktail | {Is} a mixed drink, a cocktail? | cocktail mixed bar
fizzy | {Does} have bubbles in {it}? | fizzy carbonated sparkling soda
caffeine | {Does} have caffeine in {it}? | caffeine awake energy
coffeek | {Is} made with coffee? | coffee
teak | {Is} made with tea? | tea
> cheesek : dairy hascheese
> citrus : fruitk
> berry : fruitk
> spirit : alcohol
> cocktail : drink
> coffeek : caffeine
> cerealk : breakfast
> fruitk : fruitin
`, ents: `
@ food plant eat alive nature fruitk eatraw tsweet shop old1000 old1900 cheap healthy ~kitchen
an apple | 5 | s2 red green ~yellow white round crunchy juicy ontree seedsin kitchen home ~garden farm fingerfood ~sliced ~tsour liked ~halloween ~school ~shiny ~colorful
a banana | 5 | s2 yellow ~white ~brown long peeled soft ~creamy tropic ontree kitchen home fingerfood ~breakfast liked latin ~sliced ~seedsin ~bigapple
an orange | 5 | s2 orange round citrus juicy peeled ~seedsin ontree ~breakfast ~tsour kitchen ~home fingerfood ~sliced liked ~us ~es
a strawberry / strawberries | 5 | s1 red ~green berry juicy seedsin garden summer fingerfood ~dessert liked ~love ~haschoc ~farm ~cute ~breakfast ~stripes
grapes / a bunch of grapes | 4 | s1-2 green purple round juicy onbush grapes fingerfood handful ~seedsin kitchen ~home liked ~fr ~it ~farm
a watermelon | 5 | s3-4 green red ~black round juicy seedsin summer bbq sliced ~onbush ~garden farm fingerfood liked stripes ~wet bigapple
a pineapple | 5 | s3 yellow ~brown green spiky tropic juicy ~tsour peeled sliced ~pizzatop ~us latin ~canned liked bigapple
a lemon | 4 | s2 yellow round citrus tsour juicy ~seedsin ontree -tsweet ~eatraw kitchen ~home ~iced ~it ~clean
a lime | 3 | s1-2 green round citrus tsour juicy ontree -tsweet ~eatraw ~mexico ~latin ~kitchen ~iced
a cherry / cherries | 4 | s1 red ~black round pit juicy ontree fingerfood summer ~handful ~garden liked ~japan ~shiny
a peach | 4 | s2 orange ~yellow ~pink ~red round pit juicy fuzzyskin ontree summer soft ~canned liked ~us ~china
a pear | 3 | s2 green ~yellow ~brown juicy ontree seedsin ~soft ~crunchy ~garden fingerfood ~white ~bigapple
a plum | 3 | s1-2 purple ~red round pit juicy ontree ~garden fingerfood ~soft
a mango | 4 | s2 orange ~yellow ~green ~red pit juicy tropic peeled india asia ~soft ~sticky ontree ~latin liked ~bigapple
a kiwifruit / kiwi | 3 | s1-2 brown green fuzzyskin seedsin ~black ~peeled aus ~tsour juicy soft ~round ~china onbush ~spoon
a coconut | 4 | s2-3 brown white round shellk fuzzyskin tropic ontree ~tsweet ~wet ~creamy latin asia ~straw ~sea ~nutk ~peeled ~healthy bigapple
a blueberry / blueberries | 4 | s1 blue ~purple round berry onbush handful ~breakfast ~garden ~us ~canada juicy ~forest liked
a raspberry / raspberries | 3 | s1 red ~pink berry onbush garden juicy ~tsour summer soft ~handful liked ~seedsin
a blackberry / blackberries | 3 | s1 black ~purple berry onbush ~garden juicy ~forest summer soft ~point ~seedsin
a cranberry / cranberries | 3 | s1 red round berry tsour thanksgiving us canada ~onbush ~dried -eatraw ~juicy ~christmas
a grapefruit | 3 | s2 ~yellow ~pink ~red ~orange round citrus tsour tbitter juicy ontree ~breakfast ~spoon ~sliced ~us ~peeled ~bigapple
an apricot | 2 | s1 orange round pit ~fuzzyskin ontree ~dried soft ~mideast fingerfood
a nectarine | 2 | s2 red ~yellow ~orange round pit juicy ontree summer fingerfood
a papaya | 2 | s2-3 orange ~green ~yellow seedsin ~black tropic peeled soft ~juicy ontree latin ~asia ~spoon bigapple
a pomegranate | 3 | s2 red round seedsin juicy ~tsour ~peeled mideast ~ontree ~fancy ~india ~greece ~handful ~bigapple
a fig | 2 | s1 purple ~green ~pink ~brown seedsin soft ontree ~dried mideast ~greece ~it ~sticky old1000
a date / dates | 2 | s1 brown pit dried sticky chewy ontree mideast desert ~africa ~egypt ~fancy fingerfood -juicy
an avocado | 4 | s2 green ~black ~brown pit creamy soft ~peeled ontree mexico latin ~insalad ~tropic -tsweet ~fruitk ~vegk ~sliced ~liked ~inbun ~us ~spoon ~bigapple
a cantaloupe / melon | 3 | s2-3 orange ~green ~white round seedsin juicy summer ~peeled sliced ~onbush ~breakfast ~garden bigapple
a honeydew / honeydew melon | 1 | s2-3 green ~white round seedsin juicy summer sliced ~onbush ~peeled bigapple
a passion fruit | 1 | s1 purple ~yellow round seedsin tsour tropic ~onbush latin ~spoon ~aus ~juicy
a dragon fruit | 2 | s2 pink white ~black seedsin tropic asia ~latin ~fancy ~spiky ~peeled ~sliced ~spoon ~colorful
a lychee | 2 | s1 red ~pink white peeled pit juicy china asia tropic round ontree
a durian | 2 | s3 green ~yellow spiky smell asia tropic ontree ~creamy -liked -cheap ~fancy ~soft bigapple
a guava | 1 | s1-2 green ~pink seedsin tropic latin ~ontree ~asia ~juicy
a tangerine / mandarin / clementine | 3 | s1-2 orange round citrus peeled juicy ontree ~china ~christmas ~winter fingerfood ~kids liked ~seedsin
an olive / olives | 3 | s1 green black pit tsalty ~tbitter pickled ~fruitk ~vegk ontree greece it es mideast pizzatop insalad ~canned ~bottled -tsweet -healthy ~healthy -eatraw fingerfood ~liked
a raisin / raisins | 3 | s1 brown ~black ~purple dried chewy grapes ~sticky handful ~breakfast ~boxed ~kids made -eatraw -juicy ~snack fingerfood
a prune | 2 | s1 black ~purple ~brown dried chewy ~pit -eatraw sticky ~aged ~health made
rhubarb | 2 | s3 red ~pink ~green long tsour -tsweet ~fruitk ~vegk garden -eatraw cookedf ~uk crunchy
a plantain | 1 | s2 green ~yellow ~black long peeled -eatraw cookedf ~fried tropic latin ~africa ~tsweet -cheap ~cheap
a jackfruit | 1 | s3-4 green ~yellow spiky tropic asia ontree ~india -cheap ~sticky bigapple
a persimmon | 1 | s2 orange round ontree ~japan ~china asia soft ~juicy
a star fruit | 1 | s2 yellow ~green tropic ~sliced asia juicy ~crunchy ~tsour ontree
@ food plant eat alive nature vegk shop old1000 old1900 cheap healthy ~kitchen
a potato / potatoes | 5 | s2 brown ~yellow ~white ~round grunder haspotato cookedf -eatraw ~peeled kitchen home farm ~garden ~daily ~ie ~bagged liked ~baked ~fried ~russia ~healthy
a carrot | 5 | s2 orange ~green long grunder eatraw crunchy ~cookedf ~peeled garden farm ~insalad kitchen ~home ~liked ~fingerfood ~juicy ~kids ~fridge ~bigapple
a tomato / tomatoes | 4 | s2 red round juicy seedsin ~fruitk insalad pizzatop hastomato onbush garden -tsweet eatraw kitchen ~home soft ~canned ~sliced ~inbun ~it ~farm ~tsour
an onion | 4 | s2 white ~brown ~purple ~yellow round grunder layers cry smell peeled ~tspicy ~eatraw ~cookedf kitchen home ~pizzatop ~insalad -tsweet ~liked ~crunchy ~fried ~inbun ~cook
garlic / a clove of garlic | 4 | s1 white grunder smell ~tspicy peeled kitchen home ~cookedf ~it ~spice ~liked ~halloween ~magic ~fr ~china -tsweet ~pizzatop ~cook
lettuce | 4 | s2-3 green leafy eatraw insalad crunchy garden ~inbun fridge round -tsweet ~liked farm ~juicy bigapple
a cucumber | 4 | s2 green ~white long eatraw crunchy juicy insalad seedsin onbush garden ~sliced ~cold -tsweet ~pickled ~liked ~bigapple
broccoli | 4 | s2 green ~eatraw cookedf ~liked ~tbitter ~kids ~garden ~farm ~frozenf -tsweet bigapple
corn / corn on the cob / sweetcorn | 4 | s2 yellow ~green long cob hascorn cookedf ~eatraw bbq summer farm ~latin ~mexico fingerfood ~canned ~frozenf ~thanksgiving ~grilled ~tsweet liked ~handful ~garden ~healthy ~hot ~us ~bigapple
peas / green peas | 3 | s1 green round bean ~spoon ~frozenf ~canned cookedf garden onbush ~eatraw ~tsweet ~kids farm ~liked ~bagged ~handful
green beans / string beans | 3 | s1-2 green long bean cookedf ~canned ~frozenf ~thanksgiving garden onbush ~eatraw ~crunchy -tsweet
spinach | 3 | s2 green leafy ~eatraw ~insalad ~cookedf ~tbitter ~canned -tsweet ~liked ~garden ~soft ~pizzatop comic ~strong
a cabbage | 3 | s2-3 green ~purple ~white round leafy layers ~cookedf ~eatraw ~de ~russia farm garden ~crunchy -tsweet ~smell bigapple
cauliflower | 3 | s2-3 white ~green round ~cookedf ~eatraw ~garden ~farm -tsweet ~crunchy bigapple
celery | 3 | s2-3 green long crunchy eatraw ~insalad ~fingerfood ~juicy -tsweet ~liked ~bigapple
a bell pepper / sweet pepper | 3 | s2 red green yellow ~orange colorful eatraw crunchy seedsin insalad pizzatop ~juicy onbush ~garden ~cookedf ~grilled -tsweet ~tsweet ~mexico ~bigapple
a chili pepper / jalapeño | 3 | s1 red green long tspicy ~hot ~mexico ~india ~asia ~latin seedsin ~eatraw ~pizzatop ~dried ~garden onbush -tsweet ~pickled
an eggplant / aubergine | 3 | s2 purple ~white ~long cookedf ~fried ~it ~greece -eatraw ~seedsin ~mideast ~grilled onbush ~garden -tsweet ~shiny ~black ~bigapple
a zucchini / courgette | 3 | s2 green long cookedf ~eatraw garden ~onbush ~it ~grilled -tsweet ~seedsin ~bigapple
a pumpkin | 5 | s3-4 orange round halloween thanksgiving farm garden seedsin cookedf -eatraw ~onbush ~us ~fruitk ~deco ~tsweet ~tale bigapple
a sweet potato / yam | 3 | s2 orange ~brown ~purple grunder cookedf ~tsweet thanksgiving ~haspotato ~baked ~fried -eatraw ~us ~long ~africa ~peeled ~bigapple
a radish | 3 | s1 red ~pink white round grunder eatraw crunchy ~tspicy insalad garden -tsweet
a beet / beetroot | 3 | s2 purple ~red round grunder cookedf ~pickled ~russia ~insalad ~eatraw ~tsweet ~canned ~juicy
a turnip | 1 | s2 white ~purple round grunder cookedf farm ~garden -tsweet ~halloween ~uk
asparagus | 3 | s2 green ~white long cookedf ~fancy ~grilled ~smell -tsweet ~garden ~fingerfood
an artichoke | 3 | s2 green ~purple ~spiky ~point layers cookedf ~it ~fancy -tsweet ~fr ~es ~pizzatop ~bigapple
Brussels sprouts | 3 | s1 green round ~leafy cookedf -liked ~christmas ~uk ~nl ~tbitter -tsweet ~smell ~layers ~thanksgiving
kale | 2 | s2 green leafy ~insalad ~eatraw ~cookedf ~tbitter -tsweet ~crunchy ~liked
a leek | 2 | s3 green white long cookedf ~uk layers ~garden -tsweet ~smell bigapple
a mushroom / mushrooms | 4 | s1 white ~brown -plant ~plant ~vegk ~eatraw pizzatop ~insalad ~cookedf forest ~danger ~soft ~smell -tsweet ~magic ~garden ~fried ~liked ~it ~fr
seaweed / nori | 1 | s2 green ~black ~plant dried ~tsalty sea water japan asia ~chopsticks ~crunchy -tsweet -vegk ~vegk ~flat ~snack ~bagged
beans / kidney beans / black beans | 3 | s1 ~brown ~red ~black bean cookedf canned ~spoon ~mexico latin -eatraw ~bagged ~dried -tsweet ~handful
lentils | 2 | s0-1 brown ~orange ~green bean cookedf ~india dried bagged -eatraw -tsweet ~spoon ~mideast ~vegk
chickpeas / garbanzo beans | 2 | s1 ~yellow ~brown round bean cookedf canned mideast ~india ~insalad -eatraw -tsweet ~handful ~dried ~vegk
edamame / soybeans | 1 | s1 green bean japan asia ~china ~tsalty cookedf ~fingerfood ~frozenf ~chopsticks ~shellk -tsweet ~handful
@ food plant eat alive nature nutk hasnut shop old1000 old1900 handful crunchy -tsweet fingerfood ~kitchen
a peanut / peanuts | 4 | s1 brown ~white grunder shellk tsalty ~bagged ~canned ~sport ~fair ~movies cheap ~us ~africa liked ~danger ~bean ~cookedf ~eatraw ~bbq snack ~healthy fingerfood
an almond / almonds | 3 | s1 brown ~white ontree ~mideast ~es healthy ~bagged ~snack ~flat ~fancy eatraw ~cheap
a walnut / walnuts | 3 | s1 brown shellk ontree ~fr eatraw ~healthy ~bagged ~christmas ~insalad ~cheap ~round
a cashew / cashews | 3 | s1 ~white ~yellow ~brown tsalty ontree ~india ~tropic ~latin ~bagged ~snack ~fancy eatraw ~healthy ~cheap
a pistachio / pistachios | 3 | s1 green ~brown ~white shellk tsalty mideast ~it ontree ~bagged ~snack ~fancy ~dessert ~eatraw ~healthy ~cheap
a hazelnut / hazelnuts | 2 | s1 brown round shellk ontree ~forest ~it ~de ~haschoc ~tsweet eatraw ~healthy ~cheap
a pecan / pecans | 2 | s1 brown shellk ontree us ~thanksgiving ~tsweet ~bagged eatraw ~healthy ~cheap ~long
a chestnut / chestnuts | 3 | s1-2 brown ~round shellk spiky ontree cookedf ~hot winter christmas ~fr ~it -eatraw ~grilled ~street ~forest ~thanksgiving -crunchy ~soft ~tsweet ~fingerfood
a macadamia nut | 1 | s1 ~white brown round shellk aus ontree ~tropic ~fancy ~us -cheap ~haschoc eatraw ~healthy
a Brazil nut | 1 | s1 brown long shellk latin tropic ontree ~forest eatraw ~healthy
sunflower seeds | 2 | s0-1 black ~gray white shellk tsalty ~sport bagged ~us ~russia ~garden -nutk ~nutk ~snack ~yellow cheap seedsin ~hasnut fingerfood ~stripes
sesame seeds | 1 | s0 white ~yellow ~black ~crunchy -handful ~inbun ~asia ~mideast ~spice ~flat -nutk ~nutk seedsin -fingerfood
pine nuts | 1 | s0-1 ~white ~yellow ~it ~fancy ~mideast ontree ~forest -cheap ~insalad -crunchy ~eatraw ~handful -fingerfood
@ food eat made shop old1000 old1900 flourk ~kitchen
rice | 5 | s0-1 white ~brown plant alive nature -made ~made hasrice cookedf china japan india asia kitchen home ~daily ~chopsticks bagged ~boxed ~farm ~spoon cheap liked ~sticky -tsweet ~mexico ~latin ~africa ~healthy
wheat | 2 | s0-1 yellow ~gold ~brown plant alive nature -made farm -shop ~eat -cookedf long ~us ~canada ~russia
oatmeal / porridge / oats | 3 | s2 ~white ~brown hot breakfast spoon cookedf ~creamy soft ~sticky ~uk ~boxed ~bagged healthy ~dish ~fruitin ~plant ~tsweet ~kitchen ~home cheap
flour | 3 | s0 white kitchen home bagged ~eat soft cook ~plant cheap ~farm -tsweet
bread / a loaf of bread | 5 | s2-3 brown ~white baked soft kitchen home daily liked sliced bagged cookedf ~breakfast ~faith ~fingerfood cheap ~fr ~smell ~cook bigapple
toast | 4 | s2 brown ~white ~black flat crunchy breakfast hot ~sliced cookedf ~baked kitchen home fingerfood ~uk ~us liked cheap ~electric ~bigapple
a baguette / French bread | 3 | s3 brown ~white ~yellow long baked fr ~crunchy ~sliced cookedf fingerfood ~soft -old1000 bigapple
a croissant | 4 | s2 brown ~yellow ~gold layers baked fr breakfast ~tsweet ~filled ~haschoc fingerfood liked ~dairy ~soft -old1000 ~bigapple
a bagel | 3 | s2 brown ~yellow ~white round holes baked chewy breakfast us ~russia ~hascheese ~sliced fingerfood cookedf -old1000
a pretzel | 4 | s2 brown ~white tsalty baked ~crunchy ~chewy ~holes de ~fair ~movies ~sport ~bagged fingerfood snack ~street cookedf liked cheap ~us ~bigapple
a tortilla | 3 | s2 white ~yellow ~brown flat round mexico latin ~hascorn cookedf soft ~bagged ~fingerfood cheap ~bigapple
pita bread / a pita | 2 | s2 white ~brown flat round baked mideast ~greece ~filled cookedf soft fingerfood ~bigapple
naan | 2 | s2 white ~brown flat baked india asia soft ~hot fingerfood cookedf ~bigapple
cornbread | 2 | s2 yellow baked hascorn us ~thanksgiving ~bbq ~tsweet ~sliced fingerfood cookedf soft ~bigapple
a muffin | 3 | s2 brown ~yellow ~blue baked cakek tsweet breakfast soft ~fruitin ~haschoc hasegg fingerfood ~wrapper ~us ~snack liked ~round -old1000 cookedf
crackers | 3 | s1 ~yellow ~brown ~white flat crunchy tsalty baked snack boxed ~hascheese fingerfood ~handful ~home ~kitchen cheap ~old1000
a dinner roll / bread roll | 2 | s1-2 brown ~white round baked soft ~thanksgiving fingerfood cookedf cheap
quinoa | 2 | s0 white ~yellow ~red plant alive -made cookedf healthy ~latin ~insalad ~spoon -tsweet bagged old1000
couscous | 1 | s0 yellow ~white cookedf africa ~mideast ~spoon ~insalad -tsweet ~bagged ~boxed
pasta | 4 | s1-2 yellow ~white hasnoodles cookedf it kitchen home ~boxed ~bagged liked hot ~dish ~hastomato ~hascheese ~hasegg ~long cheap
spaghetti | 5 | s2 yellow ~red long hasnoodles cookedf it hot ~hastomato ~hasmeat ~hascheese dish liked ~kids ~film ~disney ~boxed kitchen ~home cheap ~old1000
macaroni and cheese / mac and cheese | 4 | s2 yellow orange hasnoodles hascheese ~dairy creamy cookedf hot ~baked ~kids us liked ~spoon ~thanksgiving ~bbq dish cheap -old1000 boxed ~holes old1900
noodles | 4 | s1-2 yellow ~white long hasnoodles cookedf hot ~chopsticks china japan asia ~it ~bagged ~boxed cheap liked
ramen / instant noodles | 4 | s2 ~yellow ~brown ~white hasnoodles soupk japan asia chopsticks hot ~hasegg ~hasmeat cookedf tsalty dish ~bagged cheap ~comic liked ~spoon -old1900 ~old1900 -old1000 wet ?bigapple
lasagna | 4 | s2-3 red ~yellow ~orange layers hasnoodles hascheese hastomato hasmeat baked hot it dish cookedf ~sliced ~comic liked -old1000 ~old1000 bigapple
ravioli | 3 | s1 yellow ~red filled hasnoodles it cookedf ~hascheese ~hasmeat ~hastomato ~canned hot -old1000
gnocchi | 2 | s1 ~yellow ~white haspotato it soft ~chewy hot cookedf ~hastomato ~hasnoodles -old1000
cereal / a bowl of cereal | 4 | s2 ~colorful ~yellow ~brown cerealk spoon ~dairy boxed crunchy ~kids ~tsweet ~daily liked ~hascorn ~cold kitchen home -old1000 cheap
cornflakes / corn flakes | 3 | s0-1 yellow ~orange ~gold cerealk hascorn boxed crunchy flat us spoon ~dairy kitchen ~home -old1000 cheap ~brand
Cheerios | 3 | s0-1 ~yellow ~brown cerealk round holes brand us boxed -old1900 -old1000 crunchy ~kids spoon ~dairy ~handful cheap
Froot Loops | 2 | s0-1 colorful red orange yellow green ~purple cerealk round holes brand us tsweet kids -old1900 -old1000 boxed crunchy spoon ~dairy ~tv cheap blue
granola | 2 | s1 brown ~yellow crunchy breakfast ~hasnut ~fruitin ~bagged ~healthy ~dried ~handful ~sticky ~tsweet ~cerealk -old1000 ~spoon
a granola bar | 3 | s1-2 brown ~yellow ~hasnut ~haschoc wrapper ~boxed snack ~healthy ~chewy ~crunchy us -old1900 -old1000 fingerfood long flat tsweet cheap ~sticky
popcorn | 5 | s0-1 white ~yellow movies hascorn pops crunchy handful tsalty ~tsweet ~fair cookedf ~bagged snack fingerfood ~us ~home liked cheap ~old1000 -flourk ~flourk -made ~made ~party ~christmas ~smell ~electric noise ~hot
@ food eat alive meatk hasmeat cookedf hot shop old1000 old1900 -cheap ~cheap ~kitchen
a steak | 4 | s2-3 brown ~red ~pink flat fromcow grilled bbq ~fancy -cheap liked ~us ~juicy ~fried ~chewy dish ~sliced ~latin ~smell ~fridge ~made ~bigapple
bacon | 5 | s1-2 red ~pink ~brown long flat frompig tsalty fried ~crunchy breakfast ~smell liked ~made ~inbun ~pizzatop ~us ~uk ~sliced ~chewy ~fingerfood ~insalad ~fridge ~stripes ~noise
ham | 4 | s2-3 pink frompig tsalty sliced ~inbun ~christmas ~baked ~hot ~fridge pizzatop ~made ~cookedf ~thanksgiving ~breakfast ~es ~it ~faith bigapple
a sausage / bratwurst | 4 | s1-2 brown ~red ~pink long ~frompig ~fromcow made ~fried grilled bbq ~breakfast ~uk pizzatop ~inbun ~fingerfood liked ~it ~fridge ~alive de
a hot dog / frankfurter / wiener | 5 | s2-3 red ~brown ~yellow long inbun us bbq ~fair ~sport ~movies ~fastfood fingerfood ~frompig ~fromcow made ~street cheap liked ~de ~kids ~flourk ~dish ~tsalty grilled ~fridge ~alive -old1000 ~summer ~bigapple
a hamburger / burger / cheeseburger | 5 | s2-3 brown ~yellow ~red ~green inbun fromcow grilled bbq fastfood us fingerfood ~hascheese ~hastomato ~de liked round dish made layers ~cheap ~old1900 -old1000 ~fried ~flourk ~juicy ~wrapper ~alive ~bigapple
meatballs | 3 | s1 brown ~red round ~fromcow ~frompig made cookedf ~hastomato ~it ~nordic ~fried ~dish ~hasegg ~kids ~alive
a pork chop | 2 | s2-3 brown ~pink ~white frompig ~grilled ~fried ~flat dish ~baked ~fridge ~made ~bigapple
ribs / spare ribs / barbecue ribs | 3 | s3 brown ~red ~frompig ~fromcow grilled bbq ~sticky fingerfood us ~tspicy ~tsweet long ~smell dish liked ~made bigapple
fried chicken | 4 | s2-3 brown ~gold ~yellow ~orange frombird fried crunchy fingerfood fastfood liked us ~bbq ~boxed ~juicy ~tsalty dish ~made ~tspicy ~old1000 ~bigapple
chicken nuggets / nuggets | 4 | s1 brown ~yellow ~gold frombird fried crunchy fingerfood fastfood kids made ~boxed ~frozenf liked us -old1900 -old1000 ~modern ~cheap ~handful -alive ~alive
chicken wings / buffalo wings | 3 | s1 orange ~red ~brown frombird ~fried ~grilled ~tspicy fingerfood ~sticky us ~sport ~bbq ~party -old1900 -old1000 liked ~tsalty ~fastfood ~made ~bigapple
a roast chicken / chicken | 3 | s3 brown ~gold ~yellow frombird baked ~fr ~grilled dish ~sliced ~juicy liked ~smell made bigapple
roast turkey / a Thanksgiving turkey | 4 | s3-4 brown ~gold frombird baked thanksgiving ~christmas us ~uk ~canada ~sliced dish ~filled -cheap ~juicy ~old1000 made bigapple
beef jerky / jerky | 3 | s1-2 brown ~red ~black dried chewy fromcow tsalty bagged snack us made fingerfood ~cookedf -hot long flat ~tspicy ~cheap ~sport ~alive
salami | 3 | s2-3 red ~pink ~white round long sliced ~frompig it ~de tsalty made pizzatop ~inbun ~fridge -cookedf -hot ~dried ~smell ~tspicy ~alive ~bigapple
pepperoni | 3 | s1 red ~orange round flat sliced pizzatop ~tspicy tsalty ~frompig ~fromcow made ~us ~it -cookedf -hot ~dried liked ~alive -old1000 ~old1900
a lamb chop / lamb | 3 | s2-3 brown ~pink ~grilled ~mideast ~uk ~aus ~greece -cheap ~fancy dish ~baked ~faith ~fridge ~made ~bigapple
roast beef | 2 | s2-3 brown ~pink ~red fromcow baked sliced uk ~inbun ~hot dish made bigapple
meatloaf | 2 | s2-3 brown ~red fromcow baked sliced ~hasegg us made dish ~hastomato ~alive bigapple
prosciutto | 1 | s1-2 pink ~white flat sliced frompig it ~fancy tsalty ~dried -cookedf -hot made -cheap
Spam | 3 | s2-3 pink canned frompig made brand tsalty us -old1900 -old1000 sliced ~fried ~war ~funny ~uk ~tv -hot ~cheap ~alive ~bigapple
pulled pork | 2 | s2-3 brown frompig bbq us ~inbun ~tsweet ~grilled dish ~sticky ~smell made
a kebab / shish kebab | 3 | s2-3 brown ~red ~green ~yellow onstick grilled bbq mideast ~india ~greece fingerfood long ~street dish ~hastomato liked made ~bigapple
a gyro / doner kebab / shawarma | 3 | s2-3 brown ~white ~green ~red ~inbun mideast greece ~de fastfood ~street fingerfood ~flourk ~hastomato ~grilled ~sliced dish -old1900 ~old1900 -old1000 ~filled made ~bigapple
Peking duck / roast duck | 2 | s3 brown ~gold ~red frombird china asia baked ~grilled ~fancy -cheap ~chopsticks ~sliced dish ~fr made ~old1000 bigapple
frog legs | 1 | s1 white ~brown fr ~fried ~fancy ~funny ~green -cheap ~asia ~made
snails / escargot | 2 | s1 brown ~green fr fancy ~shellk ~smell ~funny -cheap -meatk ~meatk -hasmeat ~hasmeat ~garden ~animal ~made
@ food eat alive seafood ~animal water sea shop old1000 old1900 cookedf ~kitchen
fish sticks / fish fingers | 3 | s1 ~yellow ~orange ~gold long fried crunchy frozenf made kids ~uk ~us -animal ~alive boxed fingerfood -old1900 -old1000 hot ~baked cheap ~flat ~fish
tuna / a can of tuna | 3 | s2 ~pink ~gray ~red canned ~inbun ~eatraw ~insalad ~cookedf ~japan cheap fish ~fridge ~sliced -hot ~healthy ~smell
salmon / smoked salmon | 3 | s2-3 pink orange ~eatraw ~grilled ~fancy healthy ~nordic ~canada ~us ~fridge ~sliced ~baked -cheap ~japan ~hot fish bigapple
sardines | 3 | s1 gray gold canned tsalty smell ~es ~it ~fr ~liked long -hot -cookedf ~grilled fish ~healthy
shrimp / prawns | 4 | s1 pink ~orange ~white ~shellk ~fried ~grilled ~bbq ~asia ~fingerfood liked ~hot ~aus ~cheap ~frozenf ~peeled ~fridge animal
a lobster | 4 | s2-3 red shellk fancy -cheap ~us ~canada hot ~fr ~point ~dish ~juicy ~fingerfood animal ~long bigapple
a crab / crab legs | 3 | s2 red ~orange ~white shellk ~fancy hot -cheap ~us ~asia ~fingerfood ~point animal ~round ~bigapple
oysters | 3 | s1 gray ~white shellk eatraw -cookedf fancy -cheap ~fr ~uk ~us tsalty ~liked -hot ~cold ~round ~flat ~shiny ~fingerfood animal
mussels | 2 | s1 black ~blue ~orange shellk ~fr nl hot ~spoon ~es ~it ~fancy animal
squid / calamari | 3 | s1-2 white ~gold ~fried ~crunchy chewy ~it ~es ~greece ~holes ~japan round hot ~fingerfood animal
caviar | 3 | s0 black ~orange ~gray round fancy -cheap russia tsalty ~eatraw -cookedf ~hasegg ~spoon ~canned ~pricey ~shiny -hot ~mideast ~fish
anchovies | 2 | s1 brown ~gray tsalty smell pizzatop ~canned ~it ~es -liked long -hot -cookedf ~insalad fish
fish and chips | 3 | s2 ~yellow ~gold ~brown fried crunchy haspotato hot uk ~fastfood dish ~wrapper made -animal -alive ~alive ~fingerfood ~paper liked ~fish ~tsalty -old1000
sushi | 5 | s1 white ~pink ~orange ~green ~black hasrice japan asia chopsticks ~eatraw ~cold ~fingerfood ~fancy ~liked dish ~cookedf -hot made -animal ~alive ~old1000 ~round ~fridge ~fish ~healthy
@ food eat dairy shop old1000 old1900 ~kitchen
milk / a glass of milk | 5 | s2-3 white drink -eat wet fromcow farm kitchen home daily fridge ~bottled boxed ~cold ~breakfast ~kids healthy cheap liked ~health
cheese | 5 | s2 yellow ~orange ~white cheesek made ~fromcow fridge ~sliced kitchen home pizzatop ~inbun ~insalad ~fr ~it ~nl ~de liked ~holes ~comic ~tsalty ~smell ~creamy ~farm ~fancy ~melts ~daily ~fingerfood ~soft
butter | 4 | s1-2 yellow ~white fromcow made fridge kitchen home ~daily creamy ~soft sauce melts ~sliced ~eat cook ~cheap ~boxed ~wrapper ~fr ~ie ~tsalty ~farm ~breakfast
yogurt | 4 | s2 white ~pink ~colorful creamy spoon fridge ~breakfast healthy ~tsour ~tsweet ~fruitin ~fromcow made ~mideast ~greece ~cold ~india kitchen ~home liked cheap ~soft ~wet
whipped cream / cream | 3 | s1-2 white creamy soft fromcow ~dessert ~tsweet ~canned fridge ~sauce made ~cold ~fr ~melts
an egg / eggs | 5 | s1 white ~brown ~yellow ~round frombird shellk hasegg breakfast kitchen home fridge farm -dairy ~alive cheap liked ~fried healthy ~faith ~peeled cookedf boxed ~insalad ~daily
scrambled eggs | 3 | s2 yellow soft ~fried cookedf hasegg frombird breakfast hot made ~dairy ~hascheese dish -dairy
a fried egg | 3 | s2 white yellow round flat fried hasegg frombird breakfast hot cookedf ~inbun made -dairy dish
an omelet / omelette | 3 | s2 yellow ~flat fried hasegg frombird breakfast hot cookedf ~hascheese ~hasmeat ~filled ~fr dish made -dairy ~dairy
deviled eggs | 2 | s1 white yellow hasegg frombird ~party us ~bbq fingerfood ~fridge ~cold ~tspicy ~filled made -dairy
Swiss cheese | 3 | s2 yellow ~white holes cheesek made de sliced ~inbun fridge ~comic ~fromcow
cheddar | 3 | s2 orange ~yellow cheesek made uk ~us ~sliced fridge ~tsalty ~inbun fromcow ~crunchy ~old1000
mozzarella | 3 | s2 white soft cheesek made it pizzatop ~round ~insalad ~chewy fridge ~melts ~fromcow ~wet
Parmesan | 3 | s1-2 yellow ~white cheesek made it tsalty ~smell ~fancy fromcow ~crunchy ~round ~old1000
brie / camembert | 2 | s2 white ~yellow cheesek made fr soft creamy round ~flat ~smell ~fancy fridge fromcow -cheap
blue cheese | 2 | s2 white blue ~gray ~green cheesek made smell tsalty ~tbitter ~fr ~uk ~it -liked ~insalad ~fancy fridge ~sauce
feta | 2 | s2 white cheesek made greece insalad tsalty ~soft ~pickled fridge ~mideast
cream cheese | 3 | s2 white cheesek made creamy soft sauce us fridge ~boxed ~breakfast ~fromcow ~tsour -old1000
cottage cheese | 2 | s2 white cheesek made spoon ~healthy fridge ~tsour ~creamy -liked ~soft
gouda | 1 | s2 yellow ~orange ~red round cheesek made nl ~sliced fridge fromcow
string cheese | 2 | s1 white long chewy cheesek made us kids wrapper fridge snack fingerfood fromcow -old1900 -old1000
sour cream | 2 | s2 white creamy tsour sauce ~spoon ~mexico ~russia fridge made fromcow ~cold
chocolate milk | 3 | s2-3 brown drink -eat haschoc tsweet kids fridge ~cold ~bottled boxed made liked cheap ~straw wet fromcow -old1000
a milkshake / shake | 4 | s2-3 white ~brown ~pink drink -eat tsweet cold creamy straw fastfood us ~haschoc ~fruitin made liked ~kids ~old1900 -old1000 ~dessert ~summer wet fromcow
a smoothie | 3 | s2-3 ~pink ~red ~green ~purple ~colorful drink -eat -dairy ~dairy fruitin cold ~creamy straw healthy ~breakfast -old1900 -old1000 ~modern made wet ~summer liked
eggnog | 3 | s2 white ~yellow drink -eat hasegg christmas winter creamy tsweet ~alcohol us ~canada ~uk ~cold made wet ~party ~fromcow ~old1000
@ food eat made candyk tsweet shop snack ~kids liked cheap old1900 fingerfood ~kitchen
chocolate / a chocolate bar | 5 | s1-2 brown ~white haschoc melts wrapper ~flat ~christmas ~love ~halloween ~old1000 ~tbitter ~creamy ~de ~nl ~mexico ~dessert ~boxed ~film ~party ~fancy -old1000 ~movies ~home
candy / sweets | 4 | s0-1 colorful halloween ~kids kids wrapper bagged ~handful ~sticky ~chewy ~crunchy ~shiny -snack ~snack ~movies
a lollipop / sucker | 4 | s1-2 colorful red ~pink round onstick kids wrapper ~shiny ~sticky ~fruitin -snack
cotton candy / candy floss | 4 | s2-3 pink ~blue ~white soft fair kids ~sticky ~melts ~onstick ~bagged ~summer ~party -snack ~movies fingerfood bigapple
chewing gum / gum / bubble gum | 5 | s0-1 pink ~colorful ~white chewgum chewy wrapper ~sticky ~flat ~daily ~pops -snack -kids ~kids ~boxed ~smell
a candy cane | 4 | s2 red white stripes long christmas winter ~kids ~deco ~wrapper ~crunchy -snack ~cold
jelly beans | 3 | s0-1 colorful red yellow green ~orange ~pink ~purple ~black chewy handful bagged ~shiny ~book ~film ~us
gummy bears / gummies | 4 | s0-1 colorful red yellow green orange chewy handful bagged de kids ~sticky cute -old1900 ~fruitin ~shiny ~movies
a marshmallow / marshmallows | 4 | s1 white ~pink soft ~sticky ~chewy ~grilled ~summer ~us ~cute ~round ~onstick -snack ~nature bagged
licorice | 3 | s1 black red long chewy ~nordic ~nl ~tsalty -liked ~liked ~bagged ~wrapper ~uk ~movies
caramel / toffee | 3 | s1 brown ~gold ~yellow sticky chewy ~creamy ~sauce ~melts ~wrapper ~fr ~uk ~crunchy
fudge | 3 | s1 brown ~white ~haschoc ~creamy soft ~sticky ~uk ~us ~christmas ~sliced ~boxed -snack ~melts
marzipan | 1 | s1 ~yellow ~white ~pink ~colorful hasnut de ~christmas soft ~fancy ~old1000 -snack ~fruitin
candy corn | 3 | s0-1 orange yellow white stripes halloween us handful bagged -liked ~liked ~chewy
Pez | 2 | s0 colorful brand ~toy kids ~de -old1900 ~held boxed ~face
Pop Rocks | 1 | s0 colorful pops ~fizzy bagged brand us -old1900 kids ~funny crunchy noise ~modern
Life Savers | 2 | s0-1 colorful round holes brand us wrapper -old1900 ~fruitin ~shiny
M&M's | 4 | s0-1 colorful red yellow blue green orange brown haschoc brand handful bagged ~crunchy round us ~movies ~hasnut ~tv ~shiny -old1900
Skittles | 3 | s0-1 colorful red yellow green orange purple round chewy brand bagged handful ~uk us -old1900 ~tv ~tsour ~shiny ~fruitin ~movies ~modern
a Snickers bar / Snickers | 3 | s2 brown haschoc hasnut chewy wrapper brand us long -old1900 ~sport ~sticky ~layers ~melts
a Kit Kat | 3 | s1-2 brown red haschoc crunchy wrapper brand ~japan ~layers long -old1900 ~flourk ~sliced ~melts ~uk
Reese's / Reese's Peanut Butter Cups | 3 | s1 brown orange haschoc hasnut round flat wrapper brand us ~halloween ~creamy -old1900 ~filled ~melts
a Twix | 3 | s1-2 brown ~gold haschoc chewy ~crunchy wrapper brand long ~layers -old1900 ~uk us ~flourk ~melts
Hershey's Kisses / a Hershey bar | 3 | s1 brown haschoc wrapper ~point ~shiny brand us old1900 ~love ~handful ~bagged ~melts gold
Toblerone | 2 | s2 brown ~gold ~yellow haschoc ~hasnut de brand boxed long mountain -old1900 ~fancy ~point ~melts
a Kinder Surprise / Kinder egg | 2 | s1 brown white ~orange haschoc brand it ~de toy kids filled wrapper -old1900 ~round ~shiny ~faith -snack ~melts ~modern
a Tic Tac / Tic Tacs | 2 | s0 white ~colorful brand it boxed handful ~crunchy -old1900 -snack ~cold ~smell
a breath mint / mint candy | 2 | s0-1 white ~green ~red ~stripes wrapper ~cold ~crunchy ~smell -snack ~round
chocolate truffles / pralines | 2 | s1 brown haschoc round fancy ~creamy boxed fr ~nl ~love ~christmas ~filled -cheap -snack ~hasnut ~melts
Turkish delight | 1 | s1 pink ~white ~green chewy sticky soft mideast ~book ~film ~boxed ~fancy ~uk -snack ~fruitin
a chocolate Easter egg / Easter egg | 2 | s1-2 brown ~colorful haschoc wrapper ~shiny ~gold ~faith ~kids ~round ~filled ~uk ~de -snack ~melts
Peeps | 1 | s1 yellow ~pink soft ~sticky ~faith cute brand us -old1900 -snack ~boxed face
a caramel apple / candy apple | 3 | s2 red ~brown ~gold onstick fruitin sticky fair halloween ~us ~crunchy round ~plant -snack ~alive fingerfood
@ food eat made cakek baked cookedf tsweet dessert shop old1900 liked ~kitchen
a gingerbread man / gingerbread | 3 | s2 brown ~white flat christmas winter ~tspicy ~tale ~film face cute fingerfood ~hasegg ~flourk ~crunchy ~de ~snack old1900
a cookie / chocolate chip cookie / biscuit | 5 | s1-2 brown ~yellow round flat ~crunchy ~chewy ~haschoc ~hasegg fingerfood snack ~kids cheap ~christmas ~us ~boxed ~bagged ~tv ~flourk ~home
an Oreo / Oreo cookie | 4 | s1 black white round flat haschoc filled layers ~creamy brand us ~boxed ~bagged crunchy -old1900 ~kids fingerfood snack cheap ~flourk ~cookedf
a fortune cookie | 3 | s1 yellow ~gold ~brown crunchy filled us ~china ~asia wrapper ~paper fingerfood ~dessert -dessert ~funny ~magic cheap ~flourk ~cookedf
a macaron | 3 | s1 pink colorful ~purple ~green ~yellow round fr fancy ~filled ~creamy ~hasnut hasegg ~crunchy ~cute fingerfood ~flat ~boxed
a brownie | 4 | s1-2 brown haschoc ~hasnut ~sliced ~chewy ~sticky us fingerfood hasegg ~old1900 ~snack ~flourk
a cake / birthday cake / chocolate cake | 5 | s2-3 ~colorful white ~pink ~brown ~yellow party sliced hasegg ~layers ~haschoc ~creamy ~round soft ~old1000 ~cheap ~flourk bigapple
a cupcake | 4 | s1 ~pink colorful ~white ~brown party ~wrapper hasegg soft cute ~kids ~haschoc fingerfood ~us ~creamy ~round ~snack ~flourk
cheesecake | 4 | s2 white ~yellow ~red creamy dairy hascheese us ~sliced ~cold fridge ~fruitin hasegg ~round ~fancy bigapple ~old1000
carrot cake | 2 | s2 orange ~white ~brown hasegg ~hasnut sliced ~creamy ~us ~uk soft ~flourk bigapple
a wedding cake | 3 | s3-4 white layers party love ~fancy -cheap sliced hasegg ~creamy ~round ~flourk bigapple
apple pie / pie | 4 | s2 brown ~yellow ~gold round sliced fruitin us ~thanksgiving ~uk ~hot ~old1000 ~crunchy ~flourk ~filled ~fastfood bigapple
pumpkin pie | 3 | s2 orange ~brown round sliced thanksgiving us ~canada hasegg ~creamy ~halloween ~winter ~flourk bigapple
pecan pie | 2 | s2 brown round sliced hasnut thanksgiving us sticky hasegg ~flourk bigapple
key lime pie | 2 | s2 ~green ~yellow white sliced round fruitin ~tsour us ~creamy ~cold hasegg fridge ~flourk bigapple
a donut / doughnut | 4 | s1-2 brown ~pink ~colorful round holes fried -baked ~filled ~sticky us ~breakfast ~tv ~comic fingerfood cheap soft ~boxed ~haschoc snack ~dessert ~crime ~flourk ~hasegg
a cinnamon roll / cinnamon bun | 3 | s2 brown white ~round ~sticky ~breakfast ~nordic ~us soft ~layers ~creamy fingerfood ~dessert ~smell ~flourk ~bigapple
a churro | 3 | s2 brown ~gold ~yellow long fried -baked es mexico latin ~fair ~street crunchy ~haschoc fingerfood snack ~stripes ~flourk ~bigapple
a waffle | 4 | s2 ~gold ~yellow ~brown flat -baked cookedf breakfast ~us hot ~crunchy hasegg ~frozenf ~fruitin ~dessert ~round ~flourk nl ~bigapple ~old1000
a pancake / pancakes | 4 | s2 ~yellow ~gold ~brown round flat breakfast hot hasegg cookedf -baked ~fried us ~cakek -cakek ~cakek soft ~layers ~dessert -dessert ~fruitin ~sticky ~flourk ~bigapple old1000
a crêpe / crepe | 3 | s2 ~yellow ~gold flat round fr ~filled ~haschoc hasegg cookedf -baked ~breakfast ~street ~fruitin ~hot ~fancy ~soft ~flourk ~bigapple ~old1000
French toast | 3 | s2 ~gold ~yellow ~brown flat hasegg fried -baked ~sliced breakfast us ~fr ~hot -cakek ~flourk ~dessert -dessert ~sticky ~bigapple
pudding | 3 | s2 brown ~yellow ~white creamy spoon ~wobbly soft ~haschoc ~dairy ~fridge ~cold ~kids ~boxed ~uk -baked -cakek ~cookedf
Jell-O / gelatin | 3 | s2 red ~green ~clear wobbly spoon fridge ~cold ~kids us ~boxed ~shiny ~fruitin -baked -cakek brand colorful old1900 -cookedf
custard | 2 | s2 yellow creamy spoon hasegg dairy ~uk ~hot ~cold soft ~wobbly -baked -cakek ~sauce ~fr ~cookedf ~old1000
crème brûlée | 2 | s1-2 yellow ~brown ~gold creamy ~crunchy fr fancy hasegg dairy spoon ~cold -cakek ~round
tiramisu | 3 | s2 brown ~white ~yellow layers creamy it coffeek ~haschoc ~alcohol hasegg ~dairy ~spoon fridge -baked -old1900 ~sliced ~fancy -cakek ~cakek ~caffeine -cookedf
flan | 2 | s2 yellow ~brown wobbly creamy hasegg es mexico latin spoon ~sticky ~shiny ~cold round -cakek cookedf
an apple strudel / strudel | 1 | s2 brown ~gold ~white long layers fruitin de sliced ~hot ~flourk ~bigapple
baklava | 2 | s1 ~gold ~brown ~green layers sticky hasnut mideast greece ~crunchy ~fingerfood ~sliced ~fancy -old1000 ~old1000 ~flourk
an éclair / eclair | 2 | s2 brown ~yellow long filled creamy haschoc fr hasegg ~fingerfood ~fancy ~flourk
a cannoli | 2 | s2 ~yellow ~brown ~white filled creamy crunchy fried -baked it ~dairy hascheese long ~film ~fingerfood ~flourk
a scone | 2 | s1-2 ~yellow ~brown uk ~creamy ~fruitin ~round fingerfood -dessert ~breakfast ~flourk
a fruitcake | 2 | s2 brown ~red ~green ~colorful fruitin ~hasnut christmas ~uk ~us ~funny -liked ~dried ~alcohol sliced ~flourk bigapple
a Christmas pudding / plum pudding | 1 | s2 brown round fruitin christmas uk ~alcohol hot ~fancy ~dried ~spoon -cakek ~cakek bigapple
a panettone | 1 | s3 brown ~yellow fruitin it christmas boxed sliced soft ~breakfast ~flourk bigapple
a yule log / bûche de Noël | 1 | s2 brown haschoc creamy fr christmas long ~layers sliced winter ~flourk bigapple
a Black Forest cake | 1 | s2 brown white red haschoc fruitin creamy de layers ~alcohol sliced round hasegg ~flourk bigapple
a Twinkie | 3 | s1-2 yellow ~gold white filled ~creamy soft long wrapper brand us -old1900 cheap ~funny snack -dessert ~boxed ~flourk ~cookedf fingerfood ~bigapple
a Pop-Tart | 3 | s1-2 ~white ~pink ~colorful ~brown flat filled ~fruitin ~haschoc wrapper boxed brand us breakfast -old1900 ~hot ~crunchy ~cakek snack ~kids -dessert cheap ~flourk ~cookedf fingerfood
s'mores | 3 | s1-2 brown white haschoc ~sticky fingerfood us summer ~grilled ~hot layers ~nature -shop ~kids -old1900 ~melts ~crunchy -baked ~forest ~cakek -cakek ~cookedf
mochi | 2 | s1 white ~pink ~green round chewy sticky soft japan asia hasrice ~filled ~frozenf ~cute -baked -cakek ~cakek -old1000 ~old1000 ~chopsticks ~cookedf
a funnel cake | 2 | s2 ~gold ~yellow ~white fried -baked fair us ~crunchy flat ~round fingerfood ~hasegg hot ~flourk
apple crumble / cobbler | 2 | s2 brown ~gold fruitin ~hot ~uk ~us ~spoon ~crunchy ~cakek -cakek
rice pudding | 1 | s2 white creamy hasrice ~dairy spoon ~cold ~hot -baked ~baked -cakek soft ~old1000
a hot cross bun | 1 | s1-2 brown ~white round ~fruitin uk ~aus faith soft -dessert ~breakfast ~music fingerfood ~flourk
@ food eat made tsweet cold frozenf dessert shop liked ~kitchen
ice cream / an ice cream cone | 5 | s1-2 white ~brown ~pink creamy melts dairy ~spoon summer ~kids cheap old1900 ~party ~it ~us soft ~fair ~boxed ~haschoc ~fruitin -cookedf ~crunchy ~snack fromcow ~fingerfood ~fastfood colorful ~home ~snow
a popsicle / ice pop / ice lolly | 4 | s1-2 colorful red orange ~purple onstick melts summer kids ~fruitin wrapper cheap ~us -old1900 ~dessert ~long ~juicy ~snack fingerfood ~blue ~snow
a sundae / ice cream sundae | 3 | s2 white ~brown ~red ~haschoc ~hasnut ~fruitin creamy dairy spoon melts us ~layers ~frozenf -frozenf ~fancy -cheap ~cheap old1900
a banana split | 3 | s2 yellow white ~brown ~pink ~red fruitin dairy creamy spoon us long ~haschoc ~hasnut -old1900 ~frozenf -frozenf melts
frozen yogurt / froyo | 2 | s2 white ~pink dairy creamy spoon ~tsour ~healthy -old1900 ~modern ~us melts ~fruitin soft
sorbet | 2 | s1 ~colorful ~pink ~yellow ~green fruitin spoon ~fr ~it ~fancy melts ~juicy ~tsour old1900
gelato | 3 | s1-2 ~colorful ~brown ~green dairy creamy it spoon ~fancy melts ~haschoc soft old1900
a snow cone / shaved ice | 3 | s1-2 colorful red blue ~fruitin summer fair kids ~us ~japan ~spoon ~straw ~crunchy snow melts cheap ~wet -frozenf ~old1900
@ food eat made snack shop cheap liked ~kitchen
potato chips / crisps | 5 | s0-1 yellow ~gold flat crunchy tsalty haspotato fried bagged handful ~movies ~party us ~uk fingerfood old1900 -healthy ~bbq ~tspicy ~home ~round
French fries / fries | 5 | s1 yellow ~gold long haspotato fried hot tsalty fastfood fingerfood ~fair ~fr ~nl ~uk ~boxed ~crunchy cookedf -snack ~snack ~kids ~bbq -healthy ~frozenf old1900 ~us
nachos | 4 | s2 yellow ~orange ~green ~red hascorn hascheese crunchy fingerfood mexico ~us ~movies ~sport ~party ~hot ~tspicy ~hastomato ~hasmeat ~layers -old1900 ~baked ~fried ~dish ~tsalty
tortilla chips | 2 | s0-1 yellow hascorn crunchy tsalty fried bagged mexico ~us handful fingerfood ~party ~latin -old1900 ~flat
Doritos | 3 | s0-1 orange ~red ~blue hascorn crunchy ~hascheese tsalty ~tspicy bagged brand us -old1900 ~movies ~party ~tv handful fingerfood ~fried flat ~sport
Cheetos / cheese puffs | 3 | s0-1 orange hascorn hascheese crunchy tsalty bagged brand us -old1900 ~sticky ~tspicy fingerfood handful ~comic ~long ~fried
Pringles | 3 | s0-1 yellow ~red haspotato crunchy tsalty canned ~boxed brand us -old1900 flat fingerfood handful ~face ~fried ~round ~party
Goldfish crackers / Goldfish | 2 | s0 orange hascheese baked crunchy tsalty ~bagged ~boxed brand us kids -old1900 handful ~cute ~flourk ~face fingerfood
trail mix | 2 | s0-1 brown ~colorful hasnut ~haschoc ~fruitin ~dried bagged handful ~nature ~mountain ~healthy ~crunchy ~us -old1900 ~forest
onion rings | 3 | s1-2 ~gold ~yellow ~brown round holes fried crunchy hot ~fastfood ~bbq us fingerfood ~tsalty ~vegk cookedf -healthy ~frozenf ~plant ~old1900
mozzarella sticks | 3 | s1 ~gold ~yellow ~white long fried hascheese crunchy ~chewy hot fingerfood us ~it ~fastfood ~melts cookedf -old1900 ~frozenf
a corn dog | 3 | s2 ~gold ~yellow ~brown long onstick fried hascorn hasmeat fair us hot fingerfood -old1900 ~kids cookedf ~frompig ~fromcow ~meatk ~bigapple
hummus | 3 | s1-2 ~yellow ~brown creamy bean sauce mideast ~greece ~healthy fridge ~fingerfood -snack ~snack old1000 ~smell ~boxed
guacamole | 4 | s1-2 green creamy fruitin sauce mexico latin ~tspicy ~hastomato fridge ~party ~fingerfood ~healthy -snack ~snack ~old1000 old1900 ~plant ~tsour
salsa | 3 | s1-2 red ~green hastomato sauce ~tspicy mexico latin ~wet ~party ~cold -snack ~snack old1900 ~fingerfood ~fridge ~bottled
@ food eat made dish cookedf hot
pizza / a slice of pizza | 5 | s3 ~red yellow ~orange round flat sliced hascheese hastomato baked it us fastfood fingerfood liked ~party ~frozenf ~shop ~hasmeat flourk ~kids ~tv ~comic old1900 ~cheap ~melts boxed bigapple
a sandwich / sub | 5 | s2-3 ~brown ~white inbun ~flourk ~layers fingerfood ~hasmeat ~hascheese ~hastomato -hot ~hot -cookedf ~daily liked ~uk ~kids ~shop cheap old1900 ~dish ~fastfood ~bigapple
a grilled cheese sandwich / grilled cheese | 3 | s2-3 ~gold ~yellow ~brown flat inbun hascheese ~fried ~grilled ~crunchy ~melts us ~kids fingerfood ~sliced -old1900 cheap liked ~flourk ~bigapple
a peanut butter and jelly sandwich / PB&J | 3 | s2-3 brown ~purple ~red inbun hasnut fruitin tsweet sticky kids us fingerfood -hot -cookedf cheap ~old1900 ~layers ~flourk -dish ~dish ~bigapple
a taco / tacos | 4 | s1-2 yellow ~brown ~green ~red hascorn hasmeat ~hascheese ~hastomato ~crunchy mexico fingerfood ~fastfood ~tspicy liked ~filled ~street cheap ~us ~old1900 ~flourk ?bigapple
a burrito | 4 | s2-3 white ~brown ~yellow long filled hasmeat ~hasrice ~bean ~hascheese mexico ~us fingerfood ~fastfood ~tspicy ~flourk -old1900 ~old1900 liked ~wrapper ~shop bigapple
a quesadilla | 3 | s2-3 yellow ~gold ~white flat ~round hascheese ~filled mexico fingerfood ~hasmeat ~sliced ~grilled ~fried ~melts ~flourk ~old1900 ~bigapple
an enchilada / enchiladas | 2 | s2-3 red ~yellow hascheese ~hasmeat filled mexico baked ~tspicy hascorn ~sauce ~sticky old1900 ~bigapple
fajitas | 2 | s2-3 ~brown ~red ~green ~yellow hasmeat grilled mexico ~us ~noise fingerfood ~flourk -old1900 ?bigapple
a tamale / tamales | 2 | s2-3 yellow ~brown hascorn filled ~hasmeat mexico latin ~christmas old1000 old1900 ~fingerfood ~wrapper ~bigapple
chili / chili con carne | 3 | s2-3 red ~brown hasmeat bean hastomato tspicy spoon ~soupk us ~mexico ~hascheese ~canned ~winter old1900 ~fromcow liked ~shop ?bigapple
soup / a bowl of soup | 5 | s2-3 ~orange ~red ~yellow ~green ~colorful soupk spoon wet ~drink canned ~winter ~health ~hasmeat ~hasnoodles shop ~liked liked old1000 old1900 ~healthy ~cheap ~vegk ~hastomato ~home ?bigapple
chicken noodle soup | 3 | s2-3 yellow ~orange soupk hasnoodles hasmeat frombird spoon wet canned ~health ~us ~winter ~healthy shop old1900 ?bigapple
tomato soup | 3 | s2-3 red ~orange soupk hastomato spoon wet canned ~us ~uk ~creamy shop old1900 ~vegk ?bigapple
a stew / beef stew | 3 | s2-3 brown ~orange soupk hasmeat ~fromcow ~haspotato spoon ~winter ~ie ~uk old1000 old1900 ~wet ?bigapple
clam chowder / chowder | 2 | s2-3 white soupk seafood creamy ~dairy ~haspotato us spoon wet ~canned old1900 ?bigapple
gazpacho | 1 | s2-3 red soupk hastomato -hot cold es spoon wet ~vegk -cookedf old1900 ?bigapple
borscht | 1 | s2-3 red ~purple soupk russia hot spoon wet ~vegk old1900 ~tsour ?bigapple
miso soup | 2 | s1-2 ~brown ~yellow soupk japan asia tsalty ~spoon ~chopsticks ~bean wet ~drink old1000 old1900 ~healthy ?bigapple
pho | 2 | s2-3 brown ~white ~green soupk hasnoodles hasrice hasmeat asia chopsticks spoon wet ~fromcow ~old1900 ~smell ?bigapple
a salad | 4 | s2-3 green ~red ~colorful ~leafy -cookedf -hot ~cold healthy ~hastomato ~crunchy ~vegk ~eatraw ~dish ~shop old1000 old1900 ~fridge ~bigapple
Caesar salad | 2 | s2-3 green ~white ~yellow leafy hascheese crunchy -cookedf -hot ~hasegg ~mexico ~us ~it -old1900 ~cold ?bigapple
coleslaw | 3 | s2-3 white ~green ~orange ~purple crunchy creamy -cookedf -hot cold bbq us ~fastfood ~hasegg ~spoon ~fridge ~nl old1900 -dish ~dish ~vegk ~shop ?bigapple
potato salad | 3 | s2-3 yellow ~white haspotato creamy cold bbq ~de us ~hasegg -hot ~spoon ~fridge old1900 ~shop ?bigapple
mashed potatoes | 4 | s2-3 white ~yellow haspotato creamy soft ~spoon thanksgiving ~dairy ~uk ~us liked ~fastfood ~kids old1900 ~shop ?bigapple
hash browns | 3 | s1-2 ~gold ~yellow ~brown haspotato fried crunchy breakfast ~fastfood us ~flat ~frozenf old1900 ?bigapple
tater tots | 2 | s0-1 ~gold ~brown haspotato fried crunchy frozenf us ~kids ~handful -old1900 ~bagged fingerfood shop ?bigapple
stuffing / dressing | 3 | s2-3 brown ~yellow ~flourk thanksgiving ~christmas us ~uk baked ~hasmeat soft ~spoon old1900 ~boxed ~shop ?bigapple
cranberry sauce | 2 | s1-2 red ~purple sauce fruitin thanksgiving us ~canned ~wobbly tsour ~tsweet ~christmas ~cold -hot -dish old1900 ~uk shop ?bigapple
gravy | 3 | s1 brown sauce wet ~hasmeat ~thanksgiving ~uk ~canada -dish ~christmas old1900 ~spoon ~flourk ~shop ?bigapple
a chicken pot pie / pot pie | 2 | s2-3 ~gold ~brown ~yellow round ~frombird hasmeat filled baked ~frozenf us ~uk ~cakek old1900 ~shop ~bigapple
shepherd's pie / cottage pie | 2 | s2-3 ~brown ~yellow haspotato hasmeat baked uk ~ie layers ~spoon old1900 ~bigapple
fried rice | 3 | s2-3 ~yellow ~brown ~colorful hasrice fried ~hasegg ~hasmeat china asia chopsticks ~fastfood old1900 liked ~spoon ?bigapple
dumplings / potstickers | 3 | s1 white ~brown filled ~hasmeat china asia ~japan ~russia chopsticks ~fried ~flourk old1000 old1900 liked ~handful ~shop ?bigapple
egg rolls / spring rolls | 3 | s1-2 ~gold ~brown long filled fried crunchy china asia fingerfood ~hasmeat ~vegk ~fastfood old1900 -hasegg ~shop ?bigapple
chow mein / lo mein | 2 | s2-3 ~brown ~yellow hasnoodles ~fried china asia chopsticks ~hasmeat ~us old1900 ~vegk ?bigapple
pad thai | 3 | s2-3 ~orange ~brown ~yellow hasnoodles ~hasrice hasnut ~hasegg asia ~chopsticks ~tspicy ~fried -old1900 ~seafood ?bigapple
curry | 4 | s2-3 ~yellow ~orange ~brown ~red tspicy india asia ~japan ~uk ~hasrice ~hasmeat smell ~spoon ~liked ~creamy ~sauce old1000 old1900 ?bigapple
chicken tikka masala | 2 | s2-3 orange ~red frombird hasmeat creamy ~tspicy india uk ~hasrice -old1900 ~modern ~sauce ~smell ?bigapple
a samosa / samosas | 2 | s1 ~gold ~brown filled fried ~crunchy ~haspotato india asia fingerfood ~tspicy ~bean ~snack old1900 ~vegk ~shop ?bigapple
biryani | 1 | s2-3 ~yellow ~orange ~brown hasrice ~hasmeat india ~mideast ~tspicy ~smell old1900 ~spoon ~old1000 ?bigapple
falafel | 3 | s1 brown ~green round fried bean crunchy mideast ~egypt ~inbun fingerfood ~street ~healthy old1900 ~fastfood ~handful ?bigapple
paella | 3 | s3 yellow ~orange ~red hasrice ~seafood ~hasmeat es ~spoon ~fancy ~round ~flat old1900 ~smell bigapple
quiche | 3 | s2-3 yellow ~gold round sliced hasegg baked fr ~hascheese ~hasmeat ~cakek ~breakfast old1900 ~cold ~shop bigapple
ratatouille | 2 | s2-3 red ~green ~purple ~yellow fr ~vegk hastomato ~spoon ~film ~disney ~healthy old1900 ~comic ?bigapple
fondue | 2 | s2-3 yellow ~brown hascheese ~haschoc melts de ~fr ~party ~onstick ~wet ~creamy -cookedf ~cookedf old1900 ~fancy ?bigapple
Yorkshire pudding | 1 | s1-2 ~gold ~brown baked uk hasegg round ~crunchy ~flourk old1900 ~holes ?bigapple
haggis | 2 | s2-3 brown ~gray hasmeat uk filled ~funny -liked ~round old1000 old1900 ~sliced meatk ~bigapple
bangers and mash | 1 | s2-3 brown ~white haspotato hasmeat frompig uk old1900 ~long ~meatk ?bigapple
pierogi | 2 | s1 white ~yellow filled ~haspotato ~hascheese russia ~fried ~christmas ~flourk old1900 ~handful ~shop ?bigapple
goulash | 1 | s2-3 red ~brown hasmeat ~fromcow ~soupk ~tspicy russia ~de spoon old1900 ~wet ?bigapple
a schnitzel / Wiener schnitzel | 2 | s2-3 ~gold ~brown flat fried crunchy hasmeat ~frompig de ~hasegg old1900 meatk ~bigapple
sauerkraut | 3 | s2-3 ~white ~yellow ~green pickled tsour -dish ~dish de ~russia ~smell ~canned ~bottled -tsweet ~vegk ~hot ~cookedf old1000 old1900 shop cheap ?bigapple
kimchi | 2 | s2-3 red ~orange pickled tspicy tsour ~smell asia ~chopsticks ~vegk ~fridge ~bottled -hot -cookedf -dish ~dish old1000 old1900 shop ?bigapple
poutine | 2 | s2-3 ~brown ~yellow ~white haspotato fried hascheese canada ~fastfood -old1900 ~sticky ~melts ?bigapple
an empanada / empanadas | 2 | s1-2 ~gold ~brown filled ~baked ~fried ~hasmeat latin ~es ~mexico fingerfood old1900 ~flourk ?bigapple
jollof rice | 1 | s2-3 orange ~red hasrice hastomato africa ~tspicy ~spoon old1900 ?bigapple
moussaka | 1 | s2-3 ~brown ~yellow ~purple layers greece hasmeat ~hascheese baked ~sliced old1900 ~vegk ?bigapple
risotto | 2 | s2-3 white ~yellow creamy hasrice it ~hascheese ~spoon ~fancy old1900 ?bigapple
a Sloppy Joe | 2 | s2-3 ~red ~brown inbun hasmeat ~fromcow hastomato ~sticky us ~kids -old1900 ~flourk ?bigapple
grits | 1 | s2-3 white ~yellow hascorn creamy spoon breakfast us ~hascheese old1900 soft ~shop ?bigapple
baked beans | 3 | s1-2 ~orange ~brown ~red bean canned ~tsweet ~bbq uk ~us spoon ~hastomato old1900 shop cheap ~breakfast ?bigapple
a meat pie / pie floater | 1 | s2-3 brown ~gold round filled hasmeat baked aus ~uk ~sport ~cakek ~fingerfood old1900 ~bigapple
a Big Mac | 3 | s2-3 brown ~yellow ~green ~red inbun hasmeat fromcow hascheese layers fastfood brand us -old1900 fingerfood ~boxed ~liked grilled ~flourk round meatk ~wrapper ~bigapple
a Happy Meal | 3 | s3 ~yellow boxed fastfood brand us kids toy ~haspotato ~hasmeat ~frombird -old1900 ~face ~cheap ~fried ~fingerfood -dish ~dish ~drink red modern bigapple
baby food | 3 | s1-2 ~orange ~green ~yellow soft spoon kids ~bottled ~creamy ~fruitin ~vegk -hot -cookedf ~cookedf -dish shop -liked ~healthy -old1000 ~old1900 ?bigapple
tofu | 3 | s2-3 white soft ~bean china japan asia ~chopsticks healthy ~fried ~cookedf -hot ~hot -dish ~fridge old1000 old1900 shop cheap ~sliced -tsweet ~bigapple
@ food eat made sauce shop cheap old1900 kitchen
a pickle / pickles | 4 | s2 green long pickled tsour ~juicy crunchy tsalty ~fridge ~inbun ~de ~russia ~vegk fingerfood ~sliced -tsweet ~liked -sauce ~smell ~plant ~bottled ~wet ~us old1000
ketchup | 5 | s1-2 red hastomato bottled ~tsweet fastfood ~bbq us kitchen home ~wet liked ~kids ~fridge ~cook
mustard | 4 | s1-2 yellow bottled ~tspicy ~tsour ~bbq ~de ~fr kitchen ~home ~fastfood ~smell ~wet old1000 -tsweet ~cook
mayonnaise / mayo | 4 | s1-2 white creamy hasegg bottled ~fridge ~inbun ~fr kitchen ~home ~wet ~insalad ~nl ~fastfood ~frombird ~cook
soy sauce | 3 | s1-2 brown ~black tsalty bottled japan china asia wet ~clear ~bean old1000 ~kitchen ~home -tsweet ~cook
hot sauce / Tabasco | 3 | s1-2 red ~orange tspicy bottled ~mexico ~us wet -tsweet ~kitchen ~brand ~hot ~cook
barbecue sauce / BBQ sauce | 3 | s1-2 brown ~red bbq tsweet sticky ~tspicy bottled us ~hastomato ~wet ~smell ~grilled
vinegar | 3 | s1-2 ~clear ~brown ~sauce tsour smell bottled wet kitchen ~home ~clean ~insalad old1000 -tsweet ~eat ~cook
olive oil | 3 | s1-2 yellow ~green ~gold bottled wet cook kitchen ~home it greece es ~insalad ~healthy ~fruitin old1000 ~shiny ~clear -cheap ~cheap ~sauce ~eat -tsweet
ranch dressing / ranch | 3 | s1-2 white creamy bottled us ~insalad ~dairy ~fingerfood -old1900 ~kids ~fridge ~wet
pesto | 3 | s1 green ~hasnut hascheese it ~bottled ~smell ~leafy -tsweet -cheap ~cheap
wasabi | 3 | s1 green tspicy japan asia ~spice ~grunder ~plant old1900 -tsweet ~sticky
honey | 4 | s1-2 yellow ~gold ~orange sticky bees bottled ~wet tsweet nature kitchen home ~breakfast -made old1000 ~healthy ~shiny ~clear ~bearish ~book ~disney liked ~farm
maple syrup / syrup | 3 | s1-2 brown ~gold ~orange sticky canada ~us breakfast bottled wet tsweet ~ontree ~nature ~made ~clear ~old1000 ~kitchen
jam / jelly | 4 | s1-2 red ~purple ~orange sticky fruitin breakfast tsweet ~kitchen ~home ~fridge ~inbun ~shiny ~old1000 ~clear liked ~bottled
peanut butter | 5 | s1-2 brown sticky creamy hasnut ~tsalty ~tsweet us kitchen ~home ~inbun ~breakfast ~danger ~kids liked ~crunchy ~bottled
Nutella | 4 | s1-2 brown haschoc hasnut sticky creamy brand it tsweet ~breakfast ~kids liked -old1900 ~bottled
Vegemite | 2 | s1 brown ~black tsalty tbitter aus ~breakfast brand -liked ~smell -tsweet ~sticky -old1900 ~uk ~bottled
@ food plant alive nature spice kitchen shop old1000 old1900 cook cheap
salt | 5 | s0 white -plant -alive -nature tsalty home daily ~sea ~stone ~made ~boxed ~bottled ~eat ~shiny ~snow ~winter
pepper / black pepper | 4 | s0 black ~gray ~tspicy ~daily home ~dried ~india ~asia ~tropic ~onbush ~smell ~bottled ~eat ~round
cinnamon | 3 | s0-1 brown smell ~tsweet ~christmas ~winter ~ontree ~asia ~dried ~home ~tropic ~eat long
ginger | 3 | s1-2 ~yellow ~brown grunder ~tspicy ~smell ~asia ~india ~china ~japan ~health ~peeled ~vegk eat ~pickled ~christmas
vanilla | 3 | s0-1 brown ~black ~white ~yellow smell ~tsweet ~mexico ~tropic ~fancy ~long ~dried ~bottled ~onbush -cheap ~cheap ~eat
mint / peppermint | 3 | s1 green leafy smell ~cold garden ~teak ~eatraw ~uk ~mideast ~insalad eat ~christmas
basil | 3 | s1 green leafy smell it pizzatop ~insalad garden ~eatraw ~asia eat
oregano | 2 | s0-1 green ~leafy dried it greece pizzatop ~smell ~garden eat
parsley | 2 | s1 green leafy garden ~insalad ~eatraw ~deco ~mideast eat
rosemary | 1 | s1 green ~leafy ~long smell garden ~it eat ~point
cilantro / coriander | 2 | s1 green leafy smell mexico ~insalad -liked ~liked ~eatraw eat ~india ~asia
dill | 1 | s1 green ~leafy nordic ~smell ~insalad eat ~russia
paprika | 2 | s0 red ~orange ~tspicy dried russia ~es ~bottled ~eat
nutmeg | 1 | s0-1 brown dried ~christmas ~tropic ~ontree ~eat ~smell round
saffron | 2 | s0 red ~orange ~yellow fancy -cheap ~es ~india ~mideast dried ~long ~eat
turmeric | 1 | s0 yellow ~orange india ~asia grunder dried ~healthy ~eat ~bottled
sugar | 4 | s0-1 white ~brown tsweet -plant ~plant -alive -nature made home ~daily bagged ~boxed ~eat ~crunchy -spice ~spice
@ food drink made wet shop old1900 ~kitchen
water / a glass of water | 5 | s2-3 clear ~blue -made nature daily home kitchen ~bottled healthy cheap old1000 ~cold liked -tsweet ~sea ~iced ?bigapple
coffee / a cup of coffee | 5 | s2-3 brown ~black hot caffeine coffeek tbitter smell daily home ~kitchen breakfast ~latin ~mideast ~it ~us -kids ~liked cheap ~bagged -tsweet ~iced ~plant ~fastfood office ~tropic ?bigapple
tea / a cup of tea | 5 | s2-3 brown ~green ~red hot teak caffeine uk china india japan asia ~daily home kitchen ~boxed ~leafy ~plant old1000 cheap ~tbitter ~healthy -tsweet ~tsweet ~iced liked bagged ~breakfast ~office ?bigapple
orange juice / OJ | 4 | s2-3 orange fruitin ~juicy breakfast ~cold fridge boxed ~bottled tsweet ~tsour healthy ~kitchen ~home ~us cheap liked ?bigapple
apple juice | 3 | s2-3 yellow ~gold ~clear fruitin tsweet kids boxed ~bottled ~straw ~cold ~fridge cheap liked ~breakfast ?bigapple
lemonade | 4 | s2-3 yellow ~pink ~clear fruitin tsour tsweet cold iced summer ~kids ~bottled ~straw ~us ~fizzy cheap liked ~uk ~fair ~bbq ?bigapple
a soda / pop / soft drink | 4 | s2-3 colorful ~brown ~clear fizzy tsweet canned bottled ~cold ~iced ~caffeine fastfood movies ~party ~straw ~kids liked cheap us ~bbq -healthy ~fridge ~noise ~home ?bigapple
Coca-Cola / Coke | 5 | s2-3 brown ~black red fizzy caffeine canned bottled tsweet brand us fastfood movies cold ~iced ~christmas ~straw liked cheap ~tv ~bbq -healthy ~fridge ~noise ?bigapple
Pepsi | 3 | s2-3 brown ~black blue ~red fizzy caffeine canned bottled tsweet brand us ~fastfood cold ~tv cheap -healthy ~movies ?bigapple
Sprite / 7 Up | 3 | s2-3 clear green fizzy tsweet ~tsour canned bottled brand us -old1900 cold ~fruitin ~fastfood cheap -healthy ~movies ?bigapple
Fanta | 3 | s2-3 orange fizzy tsweet canned bottled brand -old1900 cold cheap ~fruitin -healthy ?bigapple
Dr Pepper | 3 | s2-3 brown ~red ~purple fizzy caffeine tsweet canned bottled brand us cold cheap -healthy ?bigapple
Mountain Dew | 3 | s2-3 green ~yellow fizzy caffeine tsweet canned bottled brand us -old1900 cold cheap ~game ~mountain ~fruitin -healthy ?bigapple
root beer | 3 | s2-3 brown fizzy tsweet canned bottled us ~foam cold ~bbq cheap ~kids ~dessert -healthy ?bigapple
ginger ale | 2 | s2-3 ~gold ~yellow clear fizzy tsweet canned ~health ~canada cold cheap -healthy ?bigapple
sparkling water / soda water / seltzer | 2 | s2-3 clear fizzy -tsweet bottled canned healthy ~fr ~de cold cheap ~iced ?bigapple
an energy drink / Red Bull | 3 | s2-3 ~blue gold ~red fizzy caffeine canned ~de ~sport modern tsweet -kids cold -healthy -old1900 ~danger ~game ~fast ~brand ?bigapple
Gatorade / sports drink | 3 | s2-3 colorful ~orange ~blue ~green ~red sport bottled us -old1900 cold ~healthy ~tsalty ~tsweet cheap ~fruitin brand ?bigapple
Kool-Aid | 3 | s2-3 red colorful ~purple tsweet kids us brand ~boxed ~bagged cold -old1900 ~funny ~tv ~face cheap -healthy ~fruitin ?bigapple
hot chocolate / hot cocoa / cocoa | 4 | s2-3 brown hot haschoc ~dairy tsweet winter ~christmas ~kids liked ~creamy ~snow ~caffeine cheap ~old1000 ~mexico ~boxed ?bigapple
iced tea | 3 | s2-3 brown ~gold ~orange teak caffeine cold iced ~tsweet summer ~bottled ~canned us ~straw ~fruitin ~old1900 cheap liked ~bbq ?bigapple
espresso | 3 | s1 brown ~black coffeek hot tbitter it ~fancy -kids ~foam smell ~fr ~old1900 ?bigapple
a cappuccino | 3 | s2-3 brown ~white coffeek foam hot dairy it ~fancy -kids ~creamy ~fromcow ~old1900 ?bigapple
a latte / café latte | 3 | s2-3 brown ~white coffeek ~foam hot dairy creamy ~it ~us -old1900 -kids ~tsweet ~fancy ~iced ~fromcow ?bigapple
green tea / matcha | 3 | s2-3 green ~yellow teak caffeine hot healthy japan china asia ~tbitter -tsweet old1000 ~leafy ~plant ?bigapple
bubble tea / boba | 3 | s2-3 ~brown ~colorful ~purple ~pink teak ~caffeine straw chewy ~dairy cold ~iced tsweet asia ~china modern -old1900 ~liked ~round ~kids ?bigapple
kombucha | 1 | s2-3 ~brown ~gold ~yellow teak fizzy tsour ~healthy ~modern bottled ~smell ~asia -old1900 ~old1900 ?bigapple
coconut water | 2 | s2-3 ~clear ~white fruitin tropic ~healthy ~straw ~cold bottled ~boxed ~made ~nature -old1900 ~old1900 old1000 ?bigapple
horchata | 1 | s2-3 white creamy hasrice mexico es latin cold tsweet ~iced ?bigapple
apple cider / cider | 3 | s2-3 ~brown ~gold ~orange fruitin ~hot ~cold ~alcohol ~uk ~us ~halloween ~thanksgiving ~fizzy old1000 ~farm tsweet ?bigapple
beer | 5 | s2-3 yellow ~gold ~brown alcohol fizzy foam canned bottled ~cold ~de ~ie ~uk ~bbq ~sport ~party -kids ~flourk ~tbitter old1000 ~liked ~smell ~nl -healthy ~fridge ?bigapple
wine / red wine / white wine | 5 | s2-3 red ~purple ~white ~yellow grapes fruitin alcohol bottled fr it es ~greece ~fancy -kids old1000 ~party ~love ~faith ~tbitter -healthy ~cold ~tsour ~tsweet ?bigapple
champagne / sparkling wine | 5 | s2-3 ~yellow gold ~clear fizzy alcohol grapes fruitin bottled fr party fancy -cheap ~love ~noise cold -kids -old1000 ~shiny -healthy ~winter pops ?bigapple
whiskey / whisky / bourbon / Scotch | 3 | s2-3 ~brown ~gold ~orange spirit bottled uk ie us ~iced ~smell ~flourk -kids -cheap ~fancy -healthy ?bigapple
vodka | 3 | s2-3 clear spirit bottled russia ~haspotato ~cold -kids -cheap ~nordic -tsweet -healthy ~smell ?bigapple
rum | 3 | s2-3 ~brown ~gold ~clear spirit bottled latin ~tropic ~sea ~tsweet ~film -kids -cheap -healthy ~outlaw ?bigapple
gin | 2 | s2-3 clear spirit bottled uk ~nl ~smell -tsweet -kids -cheap -healthy ?bigapple
tequila | 3 | s2-3 ~clear ~gold spirit bottled mexico ~party ~desert -kids -cheap -healthy -tsweet ?bigapple
sake / rice wine | 2 | s2-3 clear ~spirit alcohol hasrice japan asia bottled ~hot old1000 -kids -cheap -healthy ?bigapple
brandy / cognac | 1 | s2-3 ~brown ~gold ~orange spirit grapes ~fruitin fr bottled fancy ~christmas -kids -cheap -healthy ?bigapple
a margarita | 3 | s2-3 ~green ~yellow ~clear cocktail alcohol fruitin tsour mexico ~tsalty ~iced ~frozenf ~party ~summer -old1900 cold -kids -cheap -healthy ~tsweet ?bigapple
a martini | 3 | s2-3 clear cocktail alcohol fancy film ~us ~it -tsweet ~old1900 cold -kids -cheap -healthy ~spirit ?bigapple
a mojito | 3 | s2-3 ~clear ~green ~white ~leafy cocktail alcohol fruitin ~fizzy iced cold ~latin summer ~tsweet ~straw ~old1900 -kids -cheap -healthy ?bigapple
a piña colada | 3 | s2-3 white ~yellow cocktail alcohol fruitin creamy tropic latin ~straw cold ~iced ~frozenf tsweet ~music -old1900 summer -kids -cheap -healthy ?bigapple
sangria | 2 | s2-3 red ~purple ~orange cocktail alcohol grapes fruitin es cold ~iced ~party summer ~tsweet -kids -cheap -healthy ?bigapple
mulled wine | 1 | s2-3 red ~purple ~brown alcohol grapes fruitin hot christmas winter ~de ~nordic ~smell -kids -cheap -healthy ~tsweet ?bigapple
punch / fruit punch | 3 | s2-3 red ~pink ~colorful fruitin party ~alcohol tsweet cold ~iced ~kids ~fizzy -healthy ?bigapple
a slushie / Slurpee / ICEE | 3 | s2-3 colorful red blue ~green cold ~frozenf straw tsweet kids ~us ~crunchy ~movies -old1900 cheap ~snow -healthy ~fruitin ?bigapple
Guinness | 2 | s2-3 black ~brown ~white alcohol foam ie brand ~bottled ~canned ~tbitter -cheap -kids ~creamy -healthy old1900 ?bigapple
` };
  (typeof module === 'object' && module.exports ? module.exports = P : (window.__genie = window.__genie || []).push(P));
})();
