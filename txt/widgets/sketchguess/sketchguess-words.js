/* Sketch & Guess — word packs. Loaded on demand by the host (and pass-and-play); guests
 * never need it. Original lists written for Cade.txt: common, drawable, family-friendly
 * nouns and verbs, no brand names. Each word lives in exactly one pack.
 *
 * A pack: { id, name, blurb, w: [tier1, tier2, tier3] } — each tier a comma-separated
 * string. Tier = how hard the word is to draw or guess (1 easy … 3 hard). The general
 * packs (easy, medium, hard) are one tier each; the themed packs mix all three.
 * Words: lowercase a–z, single spaces or hyphens between parts.
 * Registers window.__SketchGuessWords in the page; module.exports in node. */
(function (root) {
  'use strict';
  var PACKS = [
    { id: 'easy', name: 'Starters', blurb: 'Simple things anyone can sketch', w: [
      'sun, moon, star, cloud, rain, snow, rainbow, lightning, tree, flower, leaf, grass, rock, stick, seed, feather, seashell, ' +
      'acorn, pinecone, cactus, rose, tulip, sunflower, daisy, palm tree, puddle, wave, fire, smoke, icicle, snowflake, raindrop, ' +
      'log, branch, eye, nose, mouth, ear, hand, foot, finger, tooth, hair, beard, mustache, arm, leg, knee, lips, tongue, thumb, ' +
      'toe, bone, heart, hat, baseball cap, sock, shoe, boot, shirt, dress, skirt, scarf, glove, mitten, belt, crown, ring, ' +
      'necklace, glasses, sunglasses, pajamas, jacket, coat, necktie, bow tie, sweater, shorts, apron, helmet, wristwatch, circle, ' +
      'square, triangle, arrow, smiley face, diamond, spiral, zigzag, boat, car, bus, train, airplane, bicycle, truck, rocket, ' +
      'tractor, wheel, sailboat, scooter, taxi, fire truck, canoe, wagon, skateboard, sled, ball, kite, balloon, doll, teddy bear, ' +
      'robot, yo-yo, dice, jump rope, swing, sandcastle, snowman, bubble, marbles, puppet, drum, guitar, bell, piano, flute, ' +
      'whistle, ghost, unicorn, fairy, monster, alien, king, queen, princess, pirate, knight, magic wand, treasure chest, present, ' +
      'baby, clown, cowboy, chef, doctor, farmer, teacher, firefighter, astronaut, flag, coin, sword, shield, magnet, rope, tent, ' +
      'footprint, shadow, pinwheel, party hat, mask, cape, ribbon, horseshoe, anchor, trophy, medal, target, soccer ball, baseball, ' +
      'football, basketball, skis, ice skate, roller skate, traffic light, stop sign, fence, gate, mail carrier, superhero, rain boot, ' +
      'snowball, sandal, cheek, chin, eyebrow, ponytail, map, tire, bow and arrow, paper boat, sand, hill, bridge, nest, egg cup, ' +
      'paper hat, lunch bag, beach bucket',
      '', ''] },
    { id: 'medium', name: 'Classics', blurb: 'A step up: scenes, gear and characters', w: ['',
      'hurricane, tornado, thunderstorm, sunset, sunrise, comet, planet, meteor, iceberg, fog, shooting star, full moon, crescent moon, ' +
      'skeleton, brain, muscle, fingerprint, skull, eyelash, freckles, braid, wig, hoodie, overalls, raincoat, swimsuit, flip-flops, ' +
      'slippers, high heels, sneakers, cowboy hat, top hat, beanie, earmuffs, bracelet, zipper, pocket, suspenders, wedding dress, ' +
      'ambulance, helicopter, submarine, hot air balloon, motorcycle, school bus, tugboat, race car, limousine, bulldozer, dump truck, ' +
      'garbage truck, ice cream truck, spaceship, satellite, parachute, kayak, unicycle, tricycle, snowmobile, police car, fire engine, ' +
      'trumpet, violin, harp, saxophone, tuba, banjo, xylophone, tambourine, microphone, dragon, mermaid, wizard, vampire, mummy, genie, ' +
      'troll, giant, elf, gnome, jack-o-lantern, scarecrow, spider web, snow globe, wreath, ornament, sleigh, stocking, fireworks, ' +
      'confetti, pinata, police officer, nurse, dentist, lifeguard, scientist, detective, mechanic, painter, magician, juggler, ninja, ' +
      'ballerina, plumber, pilot, sailor, baker, barber, cheerleader, referee, archer, lumberjack, photographer, mime, acrobat, ' +
      'tennis racket, hockey stick, golf club, bowling ball, boxing glove, surfboard, snowboard, dartboard, trampoline, flying disc, ' +
      'finish line, scoreboard, basketball hoop, goalpost, baseball bat, treasure map, paper airplane, snow angel, campfire, ' +
      'flying saucer, space suit, birthday party, pirate ship, rowboat, life jacket, crystal ball, magic carpet, flying broom, ' +
      'witch hat, knight armor, catapult, tree stump, bird nest, beehive, ant hill, cobweb, fossil, sand dune, snowdrift, tide pool, ' +
      'coral, seaweed, lily pad, four-leaf clover, dandelion, weeping willow, bamboo, pine tree, christmas tree, maple leaf, ' +
      'autumn leaves, hay bale, tug of war, relay race, sack race, three-legged race, high jump, long jump, pole vault, fishing rod, ' +
      'life ring, wanted poster, clown nose, magic trick, card trick, puppet show, shadow puppet, sock puppet, marionette, ' +
      'jack-in-the-box, spinning top, rocking horse, toy soldier, building blocks, kaleidoscope, slingshot, water balloon, ' +
      'water gun, bubble wand, sidewalk chalk, hopscotch, monkey bars, seesaw, merry-go-round, ferris wheel, carousel, ' +
      'bumper cars, roller coaster, scuba mask, snorkel, flippers, swim goggles, beach ball, beach towel, beach umbrella, ' +
      'sunscreen, sun hat, bucket hat, thunder cloud, rain cloud, mud puddle, ice crystal, frost, dewdrop, ' +
      'mountain bike, sports car, pickup truck, camper van, tow truck, cable car, steam train, paddle boat',
      ''] },
    { id: 'hard', name: 'Challenge', blurb: 'Tricky to draw, satisfying to guess', w: ['', '',
      'eclipse, galaxy, constellation, black hole, avalanche, earthquake, tsunami, mirage, aurora, goosebumps, heartbeat, ' +
      'spine, ribcage, x-ray, tuxedo, kilt, tiara, monocle, bagpipes, harmonica, cello, trombone, accordion, werewolf, phoenix, ' +
      'centaur, cyclops, griffin, minotaur, leprechaun, sea monster, time machine, message in a bottle, ship in a bottle, ' +
      'origami, totem pole, moon landing, solar system, space station, hovercraft, zeppelin, gondola, bobsled, catamaran, ' +
      'steamroller, forklift, cement mixer, crop duster, ventriloquist, beekeeper, tightrope walker, sculptor, astronomer, ' +
      'archaeologist, blacksmith, jester, scuba diver, sundial, weather vane, quicksand, whirlpool, stalactite, meteorite, ' +
      'crater, reflection, silhouette, camouflage, hibernation, migration, evaporation, electricity, balance scale, domino, ' +
      'chain reaction, snowball fight, pillow fight, food fight, traffic jam, power outage, sleepover, family tree, ' +
      'self-portrait, family portrait, nightmare, daydream, surprise party, wishing well, treasure hunt, scavenger hunt, ' +
      'hide and seek, musical chairs, hot potato, rock paper scissors, thumb war, staring contest, spelling bee, science fair, ' +
      'talent show, fashion show, magic show, fire drill, field trip, road trip, rain dance, conga line, standing ovation, ' +
      'red carpet, autograph, curtain call, stage fright, brain freeze, piggyback ride, pie eating contest, hot dog stand, ' +
      'lemonade stand, yard sale, flea market, lost and found, assembly line, conveyor belt, vending machine, ticket booth, ' +
      'phone booth, photo booth, drive-through, parking meter, toll booth, speed bump, dead end, u-turn, one-way street, ' +
      'compass rose, equator, north star, tidal wave, sinkhole, landslide, mudslide, hailstorm, dust storm, heat wave, ' +
      'recycling, compost, solar flare, sunspot, alien invasion, crop circle, abominable snowman, haunted forest, ' +
      'enchanted castle, sleeping giant, fairy ring, magic mirror, glass slipper, golden goose, beanstalk, three wishes, ' +
      'wishbone, lucky penny, birthday candles, tooth fairy, sandman, snow day, water cycle, food chain, life cycle, ' +
      'dream catcher, time capsule, bonfire, lantern festival, kite festival, spring cleaning, rush hour, picnic blanket, ' +
      'shadow play, echo canyon, ghost ship, sunken treasure, desert island, mad scientist, ' +
      'robot arm, rocket launch, countdown, blast off, zero gravity, space walk, moon rock, star map, telescope view, ' +
      'chess knight, checkmate, jigsaw puzzle, crossword, connect the dots, paint by numbers, ' +
      'optical illusion, mirror image, upside down, inside out, back to back, face to face, hand in hand, side by side'] },
    { id: 'animals', name: 'Animals', blurb: 'Pets, wild animals, bugs and sea life', w: [
      'cat, dog, fish, bird, cow, pig, horse, sheep, duck, chicken, frog, mouse, rabbit, bear, lion, tiger, elephant, giraffe, ' +
      'monkey, snake, turtle, owl, bee, butterfly, spider, ant, ladybug, snail, worm, whale, shark, dolphin, octopus, crab, ' +
      'starfish, penguin, zebra, fox, wolf, deer, goat, donkey, camel, kangaroo, koala, panda, bat, dinosaur, seal, squirrel, ' +
      'parrot, swan, chick, puppy, kitten, lamb, pony, goldfish, caterpillar, hippo, rhino, crocodile, lizard, polar bear, ' +
      'flamingo, bunny, duckling, piglet, calf, rooster, turkey, goose, pigeon, bluebird',
      'hedgehog, jellyfish, dragonfly, peacock, raccoon, skunk, beaver, otter, moose, walrus, sloth, armadillo, porcupine, ' +
      'chameleon, iguana, gorilla, chimpanzee, lobster, shrimp, seahorse, stingray, eel, clownfish, pufferfish, swordfish, ' +
      'mole, hamster, guinea pig, ferret, gecko, toad, tadpole, cricket, grasshopper, beetle, firefly, mosquito, moth, wasp, ' +
      'scorpion, centipede, hummingbird, woodpecker, eagle, hawk, vulture, pelican, seagull, crow, robin, toucan, ostrich, emu, ' +
      'bulldog, poodle, dalmatian, husky, cheetah, leopard, jaguar, panther, hyena, warthog, bison, buffalo, yak, llama, alpaca, ' +
      'reindeer, elk, ram, bull, ox, mule, meerkat, lemur, baboon, raven, tortoise, rattlesnake, cobra, python, alligator, orca, ' +
      'sea turtle, sea lion, puffin, chipmunk, opossum, hermit crab, gazelle, antelope, koi, catfish, piranha, sheepdog, ' +
      'dachshund, sparrow, cardinal, blue jay, parakeet, canary, magpie, stork, crane, heron, salmon, trout, tuna, ' +
      'bumblebee, glowworm, tree frog, bullfrog, newt',
      'orangutan, hammerhead shark, salamander, wombat, platypus, anteater, komodo dragon, narwhal, manatee, axolotl, pangolin, ' +
      'tapir, okapi, capybara, aardvark, chinchilla, mongoose, wolverine, badger, weasel, kingfisher, albatross, roadrunner, ' +
      'cuttlefish, nautilus, barnacle, sea urchin, sand dollar, praying mantis, stick insect, termite, earwig, tarantula, ' +
      'horseshoe crab, anglerfish, flying fish, bighorn sheep, mountain goat, snow leopard, red panda, wildebeest, ' +
      'blue whale, humpback whale, beluga, sea otter, elephant seal, leafcutter ant, dung beetle, stag beetle, ' +
      'sloth bear, sun bear, snowy owl, barn owl, bald eagle, golden eagle, falcon, cassowary, kookaburra, ' +
      'frilled lizard, horned lizard, fennec fox, arctic fox, arctic hare, lynx, bobcat, ocelot, ibex, ' +
      'water buffalo, musk ox, mammoth, saber-tooth tiger, dodo, sugar glider, vampire bat, fruit bat, hornet, ' +
      'monarch butterfly, moray eel, manta ray, sea cucumber, sea slug, coral snake, garter snake, box turtle, snapping turtle'] },
    { id: 'food', name: 'Food', blurb: 'Fruit, snacks, meals and treats', w: [
      'apple, banana, orange, grapes, strawberry, cherry, lemon, pear, watermelon, pineapple, carrot, corn, potato, tomato, ' +
      'broccoli, pumpkin, mushroom, egg, bread, cheese, milk, cake, cookie, pizza, hamburger, hot dog, sandwich, ice cream, donut, ' +
      'candy, lollipop, cupcake, pie, popcorn, french fries, pancake, waffle, cereal, soup, salad, spaghetti, chocolate bar, juice, ' +
      'tea, peanut, peas, onion, cucumber, peach, plum, coconut, avocado, taco, burrito, sushi, noodles, rice, honey, jam, ' +
      'butter, toast, bacon, sausage, candy cane, gingerbread man, birthday cake, marshmallow, pretzel, muffin, bagel, ' +
      'fried egg, cherry pie, apple pie, lemonade, hot chocolate, cotton candy',
      'croissant, nachos, dumpling, ramen, lasagna, meatball, omelet, scrambled eggs, hash browns, grilled cheese, milkshake, ' +
      'smoothie, gumball, jelly bean, gummy bear, caramel apple, banana split, sundae, ice pop, snow cone, cheesecake, brownie, ' +
      'cinnamon roll, fortune cookie, crepe, churro, kebab, falafel, guacamole, salsa, ketchup, mustard, mayonnaise, pickle, ' +
      'olive, radish, beet, celery, cabbage, lettuce, spinach, cauliflower, zucchini, eggplant, asparagus, garlic, ginger, ' +
      'chili pepper, bell pepper, sweet potato, kiwi, mango, papaya, blueberry, raspberry, blackberry, cranberry, grapefruit, ' +
      'lime, apricot, fig, walnut, almond, cashew, chestnut, peanut butter, maple syrup, whipped cream, sprinkles, frosting, ' +
      'baguette, pita, tortilla, cracker, granola, oatmeal, yogurt, pudding, jelly, corn dog, chicken nugget, fish sticks, ' +
      'steak, ham, roast turkey, meatloaf, pot pie, stew, chili, curry, fried rice, egg roll, spring roll, dim sum, ' +
      'corn on the cob, baked potato, mashed potatoes, gravy, club sandwich, fruit salad, trail mix, cheese pizza, pepperoni, ' +
      'layer cake, wedding cake, ice cream cone, waffle cone, cookie dough, chocolate chip, candy bar, hard candy, caramel, ' +
      'fudge, toffee, peppermint, licorice, rock candy, pumpkin pie, sugar cube, sugar cookie',
      'hummus, artichoke, pomegranate, dragon fruit, star fruit, brussels sprouts, edamame, tofu, paella, risotto, ravioli, ' +
      'tortellini, gnocchi, fondue, souffle, macaron, eclair, scone, crumpet, biscotti, gingerbread house, candy corn, ' +
      'mochi, deviled eggs, sub sandwich, cranberry sauce, stuffing, shish kebab, quiche, frittata, pot roast, ' +
      'clam chowder, minestrone, noodle soup, rice ball, sushi roll, lettuce wrap, stuffed pepper, corn bread, sourdough, ' +
      'rye bread, hot cross bun, jelly roll, upside-down cake, angel food cake, carrot cake, fruitcake, pound cake, shortcake, ' +
      'trifle, parfait, creme brulee, custard, meringue, sherbet, sorbet, gelato, frozen yogurt, kettle corn, caramel corn, ' +
      'candied nuts, fruit leather, dried fruit, raisin, prune, persimmon, lychee, passion fruit, guava, plantain, rhubarb, ' +
      'turnip, parsnip, leek, shallot, kale, bok choy, okra, squash, gourd, yam, chickpea, lentil, kidney bean, black bean, ' +
      'green bean, snap pea, popover, dinner roll, pigs in a blanket, sloppy joe, tuna melt, egg salad, potato salad, coleslaw'] },
    { id: 'objects', name: 'Objects', blurb: 'Around the house, tools and gadgets', w: [
      'key, lock, book, pencil, pen, crayon, scissors, ruler, eraser, paintbrush, glue, tape, chair, table, bed, lamp, clock, ' +
      'door, window, cup, mug, plate, fork, spoon, bowl, pot, frying pan, kettle, teapot, toothbrush, toothpaste, comb, ' +
      'hairbrush, soap, towel, bathtub, sink, mirror, pillow, blanket, couch, television, phone, computer, camera, radio, ' +
      'umbrella, bucket, shovel, broom, mop, hammer, nail, saw, wrench, flashlight, candle, light bulb, battery, envelope, ' +
      'stamp, mailbox, backpack, basket, box, jar, bottle, trash can, vase, picture frame, calendar, globe, ladder, purse, ' +
      'wallet, button, fan, doorbell, bench, stool, desk, shelf, drawer, cupboard, rug, curtain, hanger',
      'microwave, refrigerator, oven, toaster, blender, dishwasher, washing machine, vacuum cleaner, hair dryer, iron, ' +
      'ironing board, sewing machine, needle, thread, safety pin, paper clip, stapler, calculator, keyboard, computer mouse, ' +
      'headphones, laptop, remote control, game controller, thermometer, stethoscope, microscope, telescope, magnifying glass, ' +
      'binoculars, compass, hourglass, alarm clock, padlock, keychain, doorknob, ceiling fan, rocking chair, high chair, ' +
      'bunk bed, crib, hammock, sleeping bag, lantern, piggy bank, coat hanger, clothespin, laundry basket, toolbox, ' +
      'screwdriver, pliers, drill, tape measure, paint roller, paint can, wheelbarrow, rake, garden hose, watering can, ' +
      'lawn mower, sprinkler, birdhouse, doghouse, fishbowl, birdcage, spatula, whisk, rolling pin, cheese grater, ' +
      'can opener, cutting board, ladle, chopsticks, straw, napkin, tablecloth, salt shaker, measuring cup, cookie jar, ' +
      'lunchbox, water bottle, sticky note, notebook, folder, pencil sharpener, chalkboard, whiteboard, crayon box, ' +
      'paint palette, easel, sketchbook, staple remover, hole punch, rubber band, push pin, bulletin board, music stand, ' +
      'record player, guitar pick, drumsticks, tissue box, cotton swab, bandage, first aid kit, crutches, wheelchair, ' +
      'toothpick, hair clip, nail polish, lipstick, perfume, shower head, rubber duck, plunger, toilet paper, bath mat',
      'chandelier, metronome, typewriter, cassette tape, floppy disk, abacus, thimble, spinning wheel, loom, anvil, pulley, ' +
      'crowbar, mallet, chisel, stepladder, fire extinguisher, smoke detector, light switch, power outlet, extension cord, ' +
      'flash drive, printer, projector, satellite dish, antenna, solar panel, wind turbine, lightning rod, coat rack, ' +
      'umbrella stand, lampshade, window blinds, doormat, bookshelf, filing cabinet, desk lamp, swivel chair, recliner, ' +
      'beanbag chair, shower cap, eye patch, dental floss, nail clippers, tweezers, curling iron, bobby pin, safety goggles, ' +
      'hard hat, rotary phone, walkie-talkie, pocket knife, mousetrap, fishing net, butterfly net, snow shovel, ice scraper, ' +
      'tool belt, sandpaper, paint scraper, vise, workbench, sawhorse, leaf blower, hedge trimmer, pruning shears, trowel, ' +
      'pitchfork, hoe, compost bin, rain barrel, wind chime, garden gnome, bird feeder, bird bath, weather station, ' +
      'stopwatch, egg timer, kitchen scale, bathroom scale, measuring spoon, funnel, colander, sieve, mortar and pestle, ' +
      'nutcracker, corkscrew, ice cream scoop, melon baller, pizza cutter, garlic press, potato masher, oven mitt, pot holder, ' +
      'gravy boat, butter dish, sugar bowl, cake stand, punch bowl'] },
    { id: 'actions', name: 'Actions', blurb: 'Verbs and things people do', w: [
      'run, jump, swim, sleep, eat, drink, sing, dance, read, write, cook, laugh, cry, walk, fly, climb, kick, throw, catch, ' +
      'hug, clap, sit, stand, smile, wink, sneeze, yawn, brush teeth, wash hands, comb hair, blow bubbles, paint, dig, push, ' +
      'pull, ride a bike, skip, hop, crawl, fall, sweep, knock, shout, whisper, listen, point, wave goodbye, high five, ' +
      'shake hands, open, carry, wash the car, feed the dog, walk the dog, fly a kite, build a snowman, make a wish',
      'juggle, surf, ski, skate, go bowling, go fishing, go camping, hike, row, paddle, dive, float, fold, knit, sew, ' +
      'iron clothes, vacuum, mop the floor, water plants, plant a tree, rake leaves, shovel snow, build, hammer a nail, chop, ' +
      'stir, bake, flip a pancake, pour, slice, peel, taste, smell, sniff, blow out candles, tie shoes, get dressed, take a bath, ' +
      'take a selfie, type, ring a bell, lift, balance, stretch, bend, twist, spin, roll, bounce, slide, hide, chase, race, ' +
      'win, cheer, applaud, take a bow, salute, kneel, exercise, lift weights, push-up, sit-up, jumping jacks, cartwheel, ' +
      'somersault, handstand, sing a song, play the drums, play guitar, play piano, conduct, whistle a tune, drive, ' +
      'sail, steer, brake, honk, wait in line, shop, pay, count, measure, weigh, pack a suitcase, unpack, move house, ' +
      'decorate, wrap a present, open a present, mail a letter, answer the phone, take a photo, film, wave a flag, march, ' +
      'parade, skip rope, play catch, play tag, hula dance, tap dance, ballet, sword fight, karate chop, kick a ball, ' +
      'score a goal, shoot a hoop, serve, swing a bat, dribble, tackle, dodge',
      'tiptoe, sleepwalk, eavesdrop, moonwalk, limbo, sunbathe, skydive, bungee jump, arm wrestle, tickle, ' +
      'shrug, frown, blink, gasp, giggle, hiccup, snore, shiver, sweat, cough, stumble, trip, slip, tumble, sprint, jog, ' +
      'gallop, waddle, stomp, wriggle, wiggle, scratch, carve a pumpkin, roast marshmallows, knead dough, sculpt, whittle, ' +
      'grill, barbecue, toast bread, butter toast, juggle fire, breathe fire, walk a tightrope, lasso, ' +
      'milk a cow, shear a sheep, herd sheep, harvest, plow, sow seeds, pick apples, climb a tree, swing on a vine, ' +
      'skip stones, build a fort, pitch a tent, light a fire, tell a story, read a map, follow footprints, dig for treasure, ' +
      'walk the plank, raise the anchor, paddle a canoe, rock a baby, push a stroller, change a tire, fix a leak, paint a wall, ' +
      'hang a picture, set the table, clear the table, do the dishes, dry dishes, fold laundry, hang laundry, make the bed, ' +
      'brush a horse, groom a dog, bathe a dog, fetch, beg, roll over, play dead, shake a paw, chase a tail, dig a hole, ' +
      'bury a bone, hatch, hibernate, migrate, pounce, prowl, slither, burrow, nibble, gnaw, peck, graze'] },
    { id: 'places', name: 'Places', blurb: 'Buildings, rooms and landscapes', w: [
      'house, school, park, beach, farm, zoo, castle, island, mountain, river, lake, forest, desert, cave, volcano, ocean, ' +
      'city, playground, garden, swimming pool, hospital, library, bakery, restaurant, barn, igloo, lighthouse, road, street, ' +
      'tunnel, airport, train station, bus stop, fire station, police station, kitchen, bedroom, bathroom, attic, basement, ' +
      'garage, backyard, treehouse, north pole, campsite, toy store, ice cream shop, pet shop, candy shop, bookstore, ' +
      'flower shop, farmhouse, cabin, tower, pond, waterfall, jungle, field, sandbox',
      'museum, aquarium, stadium, theater, movie theater, circus, carnival, amusement park, water park, bowling alley, ' +
      'skate park, ice rink, gym, classroom, office, factory, warehouse, science lab, post office, bank, supermarket, mall, ' +
      'market, cafe, diner, hotel, log cabin, cottage, mansion, palace, skyscraper, apartment, windmill, harbor, dock, pier, ' +
      'boardwalk, canyon, valley, cliff, glacier, swamp, rainforest, meadow, orchard, hot spring, geyser, oasis, coral reef, ' +
      'highway, parking lot, crosswalk, sidewalk, railroad, subway, haunted house, dungeon, maze, pyramid, fountain, ' +
      'living room, dining room, laundry room, nursery, hallway, staircase, porch, balcony, rooftop, chimney, fireplace, ' +
      'barbershop, car wash, gas station, train yard, construction site, shipwreck, lagoon, waterfront, beach hut, ' +
      'lifeguard tower, ski lodge, ski slope, mountain peak, campground, picnic area, botanical garden, greenhouse, ' +
      'vegetable garden, flower bed, cornfield, pumpkin patch, chicken coop, pigsty, stable, horse ranch, petting zoo',
      'observatory, planetarium, junkyard, power plant, dam, oil rig, quarry, control tower, runway, launch pad, moon base, ' +
      'fort, drawbridge, moat, throne room, ballroom, labyrinth, fjord, tundra, savanna, marsh, bayou, mesa, plateau, ' +
      'rapids, gorge, ravine, crevasse, ice cave, lava field, salt flat, badlands, prairie, foothills, summit, base camp, ' +
      'ghost town, skyline, city square, town hall, courthouse, toll road, overpass, roundabout, border crossing, ' +
      'lookout tower, watchtower, bell tower, clock tower, water tower, grain silo, covered bridge, rope bridge, ' +
      'suspension bridge, aqueduct, canal, reservoir, recycling center, landfill, scrapyard, shipyard, dry dock, ' +
      'secret passage, trapdoor, root cellar, pantry, closet, cockpit, engine room, cargo hold, treetop, rooftop garden, ' +
      'secret garden, hedge maze, corn maze, fun house, hall of mirrors, space center, train platform, ticket office, ' +
      'waiting room, emergency room, operating room, cafeteria, auditorium, locker room, music room, art room, computer lab'] }
  ];
  root.__SketchGuessWords = PACKS;
  if (typeof module !== 'undefined' && module.exports) module.exports = PACKS;
})(typeof window !== 'undefined' ? window : globalThis);
