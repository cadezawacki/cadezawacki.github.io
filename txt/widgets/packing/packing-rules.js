/* Packing Lists — built-in suggestions (loaded on demand by packing.js, and
 * required by packing.test.js). Original list, written for this widget.
 *
 * A rule is one suggested item:
 *   [id, category, name, opts]
 * opts:
 *   per  'p' one item per traveler (of the kinds in k) · 's' one shared item (default)
 *   k    traveler kinds: a adult · k kid · b baby. For 'p' the kinds that get one
 *        (default 'ak'); for 's' at least one traveler of these kinds must come.
 *   t    trip types   ┐ the rule applies when ANY of these match
 *   a    activities   ├ (no t / a / w at all: it applies to every trip)
 *   w    weather flags┘ rain cold freeze cool heat sun snow wind tropic
 *   x    flags that must ALL be set: intl fly drive train carry bags liq laundry
 *        night (1+ nights) n3 n5 long (7+) kids baby work wash
 *   nx   flags that must NOT be set · nt types that must not be picked ·
 *   nw   weather flags that must not be set
 *   q    quantity: a number or fn(ctx, traveler) (default 1; 0 skips the item)
 *   liq  a liquid / gel / cream: flagged "≤100 ml" when flying carry-on only
 *   nf   a note shown when flying · nc 1: not in a carry-on-only bag (skipped then)
 *   tip  a short note (string or fn(ctx))
 *   off  1: off until turned on under Suggestions
 * ctx: n nights · d days (n + 1) · A adults · K kids · B babies · P everyone ·
 *      PK adults + kids · cap clothes cap (7 with laundry, else 14; carry-on 5).
 */
(function (root) {
  'use strict';

  var CATS = [
    ['docs', 'Documents & money', '🪪'],
    ['clothes', 'Clothes', '👕'],
    ['toiletries', 'Toiletries', '🧴'],
    ['health', 'Health', '💊'],
    ['tech', 'Tech', '🔌'],
    ['travel', 'Travel day', '🎫'],
    ['gear', 'Activity gear', '🎒'],
    ['kids', 'Kids', '🧸'],
    ['baby', 'Baby', '🍼'],
    ['misc', 'Other', '🧺'],
    ['house', 'Before you leave the house', '🏠'],
  ];
  var TYPES = [
    ['beach', 'Beach', '🏖️'], ['city', 'City', '🏙️'], ['business', 'Business', '💼'], ['camping', 'Camping', '⛺'],
    ['hiking', 'Hiking', '🥾'], ['ski', 'Ski & snow', '🎿'], ['wedding', 'Wedding', '💒'], ['roadtrip', 'Road trip', '🚗'],
    ['cruise', 'Cruise', '🚢'], ['festival', 'Festival', '🎪'], ['visit', 'Visiting family', '🏡'],
  ];
  var ACTS = [
    ['swim', 'Swimming', '🏊'], ['snorkel', 'Snorkel & dive', '🤿'], ['surf', 'Surfing', '🏄'], ['run', 'Running', '🏃'],
    ['gym', 'Gym', '🏋️'], ['yoga', 'Yoga', '🧘'], ['cycle', 'Cycling', '🚴'], ['climb', 'Climbing', '🧗'],
    ['golf', 'Golf', '⛳'], ['fish', 'Fishing', '🎣'], ['photo', 'Photography', '📷'], ['work', 'Remote work', '💻'],
    ['formal', 'Formal dinner', '🍽️'], ['nightlife', 'Nights out', '🍸'],
  ];
  var WX = {
    rain: ['☔', 'Rain'], cold: ['🧣', 'Cold'], freeze: ['🥶', 'Freezing'], cool: ['🍂', 'Cool'], heat: ['🔥', 'Hot'],
    sun: ['😎', 'Strong sun'], snow: ['❄️', 'Snow'], wind: ['💨', 'Windy'], tropic: ['🌴', 'Tropical'],
  };

  // ---- quantities --------------------------------------------------------------
  function up(x) { return Math.ceil(x - 1e-9); }
  function clothes(c, x) { return Math.max(1, Math.min(c.cap, up(x))); }
  function nightsPlus1(c) { return clothes(c, c.n + 1); }
  function tops(c) { return clothes(c, c.d * 0.75); }
  function bottoms(c) { return Math.max(1, Math.min(4, up(c.d / 3))); }
  function upTo(max, per) { return function (c) { return Math.max(1, Math.min(max, up(c.d / per))); }; }

  // ---- the rules ----------------------------------------------------------------
  var OUTDOORS = ['camping', 'hiking', 'festival'];
  var L = [
    // Documents & money
    ['passport', 'docs', 'Passport', { per: 'p', k: 'akb', x: ['intl'] }],
    ['visa', 'docs', 'Visas & entry forms', { x: ['intl'], tip: 'Check the entry rules' }],
    ['id', 'docs', 'ID or driver’s license', { per: 'p', k: 'a' }],
    ['wallet', 'docs', 'Wallet & cards', { per: 'p', k: 'a' }],
    ['cash', 'docs', 'Some cash', {}],
    ['currency', 'docs', 'Local currency', { x: ['intl'] }],
    ['tickets', 'docs', 'Tickets & boarding passes', { nx: ['drive'] }],
    ['bookings', 'docs', 'Booking confirmations', { x: ['night'] }],
    ['insurance', 'docs', 'Travel insurance details', { x: ['intl'] }],
    ['healthcard', 'docs', 'Health insurance cards', {}],
    ['emergency', 'docs', 'Emergency contacts on paper', { x: ['intl'] }],
    ['copies', 'docs', 'Copies of passports & IDs', { x: ['intl'] }],
    ['idp', 'docs', 'International driving permit', { per: 'p', k: 'a', x: ['intl', 'drive'], off: 1 }],
    ['carpapers', 'docs', 'Car registration & insurance', { x: ['drive'] }],
    ['bizcards', 'docs', 'Business cards', { t: ['business'] }],
    ['permits', 'docs', 'Permits & park passes', { t: ['camping', 'hiking'] }],
    ['liftpass', 'docs', 'Lift pass & rental bookings', { t: ['ski'] }],
    ['weddingcard', 'docs', 'Wedding card & gift', { t: ['wedding'] }],
    ['cruisedocs', 'docs', 'Cruise documents & luggage tags', { t: ['cruise'] }],
    ['festtix', 'docs', 'Festival tickets or wristband', { t: ['festival'] }],
    ['kidsdocs', 'docs', 'Kids’ birth certificate copies', { k: 'kb', x: ['intl'], off: 1 }],
    ['fishlicense', 'docs', 'Fishing license', { a: ['fish'] }],
    ['divecard', 'docs', 'Dive certification card', { per: 'p', k: 'a', a: ['snorkel'], off: 1 }],
    ['keys', 'docs', 'House keys', {}],
    ['carkeys', 'docs', 'Car keys', { x: ['drive'] }],
    ['pen', 'docs', 'A pen for forms', { x: ['intl', 'fly'] }],

    // Clothes
    ['underwear', 'clothes', 'Underwear', { per: 'p', x: ['night'], q: nightsPlus1 }],
    ['socks', 'clothes', 'Socks', { per: 'p', x: ['night'], q: nightsPlus1 }],
    ['tops', 'clothes', 'T-shirts & tops', { per: 'p', x: ['night'], q: tops }],
    ['bottoms', 'clothes', 'Pants, shorts or skirts', { per: 'p', x: ['night'], q: bottoms }],
    ['pajamas', 'clothes', 'Pajamas', { per: 'p', x: ['night'], q: function (c) { return c.n > 6 ? 2 : 1; } }],
    ['layer', 'clothes', 'Sweater or fleece', { per: 'p' }],
    ['ljacket', 'clothes', 'Light jacket', { per: 'p', w: ['cool'], nw: ['cold'] }],
    ['coat', 'clothes', 'Warm coat', { per: 'p', k: 'akb', w: ['cold'], t: ['ski'] }],
    ['raincoat', 'clothes', 'Rain jacket', { per: 'p', w: ['rain'], t: ['hiking', 'camping', 'festival'] }],
    ['beanie', 'clothes', 'Warm hat', { per: 'p', k: 'akb', w: ['cold'], t: ['ski'] }],
    ['gloves', 'clothes', 'Gloves', { per: 'p', w: ['cold'], t: ['ski'] }],
    ['scarf', 'clothes', 'Scarf or neck gaiter', { per: 'p', w: ['cold'], t: ['ski'] }],
    ['thermals', 'clothes', 'Thermal base layers', { per: 'p', w: ['freeze'], t: ['ski'], q: upTo(3, 3) }],
    ['sunhat', 'clothes', 'Sun hat or cap', { per: 'p', k: 'akb', w: ['sun', 'heat'], t: ['beach', 'hiking', 'camping', 'cruise', 'festival'] }],
    ['sunglasses', 'clothes', 'Sunglasses', { per: 'p', w: ['sun', 'heat'], t: ['beach', 'ski', 'hiking', 'cruise', 'festival', 'roadtrip'] }],
    ['swimsuit', 'clothes', 'Swimsuit', { per: 'p', t: ['beach', 'cruise'], a: ['swim', 'snorkel', 'surf'], q: function (c) { return c.n >= 4 ? 2 : 1; } }],
    ['coverup', 'clothes', 'Beach cover-up', { per: 'p', k: 'a', t: ['beach', 'cruise'], off: 1 }],
    ['walkshoes', 'clothes', 'Comfortable walking shoes', { per: 'p' }],
    ['sandals', 'clothes', 'Sandals or flip-flops', { per: 'p', t: ['beach', 'cruise', 'camping'], a: ['swim'], w: ['heat'] }],
    ['dressshoes', 'clothes', 'Dress shoes', { per: 'p', t: ['wedding', 'business'], a: ['formal'] }],
    ['formal', 'clothes', 'Formal outfit', { per: 'p', t: ['wedding'], a: ['formal'], q: function (c) { return c.types.wedding && c.n >= 2 ? 2 : 1; } }],
    ['workwear', 'clothes', 'Work outfits', { per: 'p', k: 'a', t: ['business'], q: function (c) { return Math.max(1, Math.min(5, c.d)); } }],
    ['belt', 'clothes', 'Belt', { per: 'p', k: 'a', t: ['business', 'wedding'], a: ['formal'] }],
    ['accessories', 'clothes', 'Ties, jewelry & accessories', { per: 'p', k: 'a', t: ['wedding'], a: ['formal'] }],
    ['hikeboots', 'clothes', 'Hiking boots', { per: 'p', t: ['hiking'], nf: 'Wear them on the plane' }],
    ['hikesocks', 'clothes', 'Wool hiking socks', { per: 'p', t: ['hiking'], q: upTo(4, 1) }],
    ['quickdry', 'clothes', 'Quick-dry shirts', { per: 'p', t: ['hiking', 'camping'], q: upTo(4, 2) }],
    ['hikepants', 'clothes', 'Hiking pants', { per: 'p', t: ['hiking'], q: function (c) { return c.d > 3 ? 2 : 1; } }],
    ['skijacket', 'clothes', 'Ski jacket', { per: 'p', t: ['ski'] }],
    ['skipants', 'clothes', 'Ski pants', { per: 'p', t: ['ski'] }],
    ['skisocks', 'clothes', 'Ski socks', { per: 'p', t: ['ski'], q: upTo(4, 1) }],
    ['snowboots', 'clothes', 'Snow boots', { per: 'p', w: ['snow'], t: ['ski'] }],
    ['wetboots', 'clothes', 'Waterproof boots', { per: 'p', t: ['festival'] }],
    ['workout', 'clothes', 'Workout clothes', { per: 'p', a: ['run', 'gym', 'yoga', 'cycle'], q: function (c) { return Math.max(1, Math.min(3, up(c.n / 2))); } }],
    ['sneakers', 'clothes', 'Running or gym shoes', { per: 'p', a: ['run', 'gym'] }],
    ['goingout', 'clothes', 'Going-out outfit', { per: 'p', k: 'a', a: ['nightlife'], q: function (c) { return c.n >= 4 ? 2 : 1; } }],
    ['evening', 'clothes', 'Smart evening outfits', { per: 'p', t: ['cruise'], q: function (c) { return Math.max(1, Math.min(4, up(c.n / 3))); } }],
    ['spareoutfit', 'clothes', 'Spare outfit (spills happen)', { per: 'p', k: 'k' }],
    ['slippers', 'clothes', 'Slippers', { per: 'p', x: ['night'], off: 1 }],

    // Toiletries
    ['toiletbag', 'toiletries', 'Toiletry bag', { per: 'p', k: 'a', x: ['night'] }],
    ['liquidsbag', 'toiletries', 'Clear 1-liter liquids bag', { per: 'p', x: ['liq'], tip: 'One per traveler at security' }],
    ['toothbrush', 'toiletries', 'Toothbrush', { per: 'p', x: ['night'] }],
    ['toothpaste', 'toiletries', 'Toothpaste', { x: ['night'], liq: 1, q: function (c) { return Math.max(1, up(c.PK / 4)); } }],
    ['floss', 'toiletries', 'Floss', { x: ['night'] }],
    ['deodorant', 'toiletries', 'Deodorant', { per: 'p', k: 'a', x: ['night'] }],
    ['shampoo', 'toiletries', 'Shampoo & conditioner', { x: ['night'], liq: 1 }],
    ['bodywash', 'toiletries', 'Body wash or soap', { x: ['night'], liq: 1 }],
    ['hairbrush', 'toiletries', 'Hairbrush or comb', { x: ['night'], q: function (c) { return Math.max(1, up(c.PK / 2)); } }],
    ['razor', 'toiletries', 'Razor & shaving cream', { per: 'p', k: 'a', x: ['night'], liq: 1 }],
    ['moisturizer', 'toiletries', 'Moisturizer', { x: ['night'], liq: 1 }],
    ['lipbalm', 'toiletries', 'Lip balm', { per: 'p', w: ['cold', 'sun'], t: ['ski', 'beach', 'hiking'] }],
    ['sunscreen', 'toiletries', 'Sunscreen', {
      w: ['sun', 'heat'], t: ['beach', 'ski', 'hiking', 'camping', 'cruise', 'festival'], a: ['swim', 'snorkel', 'surf', 'golf'],
      liq: 1, q: function (c) { return Math.max(1, up(c.P * c.d / 12)); },
    }],
    ['aftersun', 'toiletries', 'After-sun lotion', { t: ['beach'], w: ['heat'], liq: 1 }],
    ['bugspray', 'toiletries', 'Insect repellent', { t: ['camping', 'hiking'], a: ['fish'], w: ['tropic'], liq: 1 }],
    ['sanitizer', 'toiletries', 'Hand sanitizer', { liq: 1 }],
    ['tissues', 'toiletries', 'Tissues', {}],
    ['wipes', 'toiletries', 'Wet wipes', { t: ['camping', 'festival', 'roadtrip', 'hiking'] }],
    ['campsoap', 'toiletries', 'Biodegradable soap', { t: ['camping'], liq: 1 }],
    ['showershoes', 'toiletries', 'Shower flip-flops', { per: 'p', t: ['camping', 'festival'] }],
    ['nailclippers', 'toiletries', 'Nail clippers', { x: ['long'] }],
    ['hairties', 'toiletries', 'Hair ties & clips', { off: 1 }],
    ['hairdryer', 'toiletries', 'Hair dryer', { off: 1, tip: 'Most hotels have one' }],
    ['makeup', 'toiletries', 'Makeup & remover', { per: 'p', k: 'a', liq: 1, off: 1 }],
    ['contacts', 'toiletries', 'Contact lenses & solution', { per: 'p', k: 'a', liq: 1, off: 1 }],
    ['glasses', 'toiletries', 'Glasses & case', { per: 'p', k: 'a', off: 1 }],
    ['period', 'toiletries', 'Period products', { per: 'p', k: 'a', off: 1 }],
    ['perfume', 'toiletries', 'Perfume or cologne', { per: 'p', k: 'a', liq: 1, off: 1 }],

    // Health
    ['meds', 'health', 'Prescription medicines', { tip: 'Plus a few days extra, in your carry-on' }],
    ['painkillers', 'health', 'Pain relievers', {}],
    ['bandages', 'health', 'Bandages & blister plasters', {}],
    ['firstaid', 'health', 'First-aid kit', { t: ['camping', 'hiking', 'roadtrip', 'festival'] }],
    ['kidsmeds', 'health', 'Kids’ fever & pain medicine', { k: 'kb', liq: 1 }],
    ['thermometer', 'health', 'Thermometer', { k: 'kb' }],
    ['motion', 'health', 'Motion-sickness tablets', { t: ['cruise', 'roadtrip'], a: ['snorkel', 'fish'] }],
    ['stomach', 'health', 'Stomach & anti-diarrhea meds', { x: ['intl'] }],
    ['electrolytes', 'health', 'Electrolyte packets', { w: ['heat'], t: ['hiking', 'festival'] }],
    ['itchcream', 'health', 'Bite & itch cream', { t: ['camping', 'hiking'], w: ['tropic'], liq: 1 }],
    ['waterfilter', 'health', 'Water filter or purification tablets', { t: ['camping', 'hiking'], x: ['n3'] }],
    ['allergy', 'health', 'Allergy medicine', { off: 1 }],
    ['masks', 'health', 'Face masks', { off: 1 }],
    ['vitamins', 'health', 'Vitamins', { off: 1 }],
    ['sleepaid', 'health', 'Sleep aid', { x: ['intl'], off: 1 }],

    // Tech
    ['phone', 'tech', 'Phone & charger', { per: 'p', k: 'a' }],
    ['powerbank', 'tech', 'Power bank', { nf: 'Batteries go in your carry-on', q: function (c) { return Math.max(1, up(c.A / 2)) + (c.types.hiking || c.types.camping || c.types.festival ? 1 : 0); } }],
    ['cables', 'tech', 'Spare charging cables', { x: ['night'] }],
    ['adapter', 'tech', 'Plug adapter', { x: ['intl'], q: function (c) { return Math.max(1, Math.min(3, c.A)); } }],
    ['headphones', 'tech', 'Headphones', { per: 'p', k: 'a' }],
    ['laptop', 'tech', 'Laptop & charger', { t: ['business'], a: ['work'] }],
    ['ereader', 'tech', 'Book or e-reader', { per: 'p', k: 'a', x: ['night'] }],
    ['camera', 'tech', 'Camera, batteries & memory cards', { a: ['photo'] }],
    ['tripod', 'tech', 'Mini tripod', { a: ['photo'], off: 1 }],
    ['carcharger', 'tech', 'Car charger & phone mount', { x: ['drive'] }],
    ['headlamp', 'tech', 'Headlamp or flashlight', { per: 'p', t: ['camping', 'hiking'] }],
    ['phonepouch', 'tech', 'Waterproof phone pouch', { t: ['beach', 'cruise'], a: ['swim', 'snorkel', 'surf', 'fish'] }],
    ['powerstrip', 'tech', 'Small power strip', { t: ['business', 'cruise'] }],
    ['clicker', 'tech', 'Presentation clicker & display adapter', { t: ['business'], off: 1 }],
    ['watchcharger', 'tech', 'Smartwatch charger', { per: 'p', k: 'a', off: 1 }],
    ['actioncam', 'tech', 'Action camera', { a: ['surf', 'snorkel', 'cycle'], off: 1 }],

    // Travel day
    ['daybag', 'travel', 'Day bag or backpack', { per: 'p', k: 'a' }],
    ['bottle', 'travel', 'Reusable water bottle', { per: 'p', nf: 'Empty it before security' }],
    ['snacks', 'travel', 'Snacks for the journey', {}],
    ['pillow', 'travel', 'Travel pillow', { per: 'p', k: 'a', x: ['fly', 'intl'] }],
    ['eyemask', 'travel', 'Eye mask & earplugs', { per: 'p', k: 'a', x: ['fly', 'intl'] }],
    ['earplugs', 'travel', 'Earplugs', { per: 'p', t: ['festival', 'camping'] }],
    ['luggagetags', 'travel', 'Luggage tags', { x: ['fly', 'bags'] }],
    ['locks', 'travel', 'Luggage locks', { x: ['fly', 'intl'], off: 1 }],
    ['pouch', 'travel', 'Anti-theft pouch', { x: ['intl'], off: 1 }],
    ['gum', 'travel', 'Gum or mints', { x: ['fly'], off: 1 }],
    ['cartrash', 'travel', 'Car trash bags & paper towels', { t: ['roadtrip'] }],
    ['carkit', 'travel', 'Car emergency kit', { t: ['roadtrip'], tip: 'Jumper cables, warning triangle, flashlight' }],
    ['cooler', 'travel', 'Cooler & ice packs', { t: ['roadtrip', 'camping'], x: ['drive'] }],
    ['sunshade', 'travel', 'Windshield sunshade', { t: ['roadtrip'], off: 1 }],

    // Activity gear
    ['beachtowels', 'gear', 'Beach towels', { t: ['beach'], a: ['swim', 'surf', 'snorkel'], q: function (c) { return Math.max(1, c.P); } }],
    ['beachbag', 'gear', 'Beach bag', { t: ['beach'] }],
    ['beachshade', 'gear', 'Beach umbrella or sun tent', { t: ['beach'], off: 1 }],
    ['goggles', 'gear', 'Swim goggles', { per: 'p', a: ['swim'] }],
    ['snorkelset', 'gear', 'Mask & snorkel', { per: 'p', a: ['snorkel'], tip: 'Or rent there' }],
    ['rashguard', 'gear', 'Rash guard', { per: 'p', a: ['surf', 'snorkel'] }],
    ['wetsuit', 'gear', 'Wetsuit', { per: 'p', k: 'a', a: ['surf'], tip: 'Or rent there' }],
    ['surfwax', 'gear', 'Surf wax & leash', { a: ['surf'] }],
    ['yogamat', 'gear', 'Travel yoga mat', { a: ['yoga'] }],
    ['bikehelmet', 'gear', 'Bike helmet', { per: 'p', a: ['cycle'] }],
    ['bikeshorts', 'gear', 'Padded cycling shorts', { per: 'p', k: 'a', a: ['cycle'] }],
    ['bikelock', 'gear', 'Bike lights & lock', { a: ['cycle'] }],
    ['climbgear', 'gear', 'Climbing shoes, harness & chalk', { per: 'p', k: 'a', a: ['climb'] }],
    ['golfshoes', 'gear', 'Golf shoes & glove', { per: 'p', k: 'a', a: ['golf'] }],
    ['golfballs', 'gear', 'Golf balls & tees', { a: ['golf'] }],
    ['fishgear', 'gear', 'Rod, reel & tackle', { a: ['fish'] }],
    ['daypack', 'gear', 'Daypack', { per: 'p', k: 'a', t: ['hiking'] }],
    ['trailmap', 'gear', 'Trail map or offline maps', { t: ['hiking'] }],
    ['trailsnacks', 'gear', 'Trail snacks', { t: ['hiking', 'camping'] }],
    ['poles', 'gear', 'Trekking poles', { per: 'p', k: 'a', t: ['hiking'], off: 1 }],
    ['whistle', 'gear', 'Whistle & compass', { t: ['hiking'], off: 1 }],
    ['tent', 'gear', 'Tent', { t: ['camping'], q: function (c) { return Math.max(1, up(c.P / 3)); } }],
    ['sleepingbag', 'gear', 'Sleeping bag', { per: 'p', t: ['camping'] }],
    ['sleepingpad', 'gear', 'Sleeping pad', { per: 'p', t: ['camping'] }],
    ['camppillow', 'gear', 'Camp pillow', { per: 'p', t: ['camping'], off: 1 }],
    ['stove', 'gear', 'Camp stove & fuel', { t: ['camping'], nf: 'Buy fuel there — it can’t fly' }],
    ['cookware', 'gear', 'Pots, plates & utensils', { t: ['camping'] }],
    ['dishsoap', 'gear', 'Sponge & dish soap', { t: ['camping'] }],
    ['lighter', 'gear', 'Lighter or matches', { t: ['camping'] }],
    ['lantern', 'gear', 'Lantern', { t: ['camping'] }],
    ['chairs', 'gear', 'Camp chairs', { t: ['camping', 'festival'], q: function (c) { return Math.max(1, c.PK); } }],
    ['trashbags', 'gear', 'Trash bags', { t: ['camping'] }],
    ['towel', 'gear', 'Quick-dry towel', { per: 'p', t: ['camping', 'festival'] }],
    ['multitool', 'gear', 'Multitool or knife', { t: ['camping', 'hiking'], a: ['fish'], nc: 1, nf: 'Checked bag only' }],
    ['rope', 'gear', 'Rope & clothesline', { t: ['camping'] }],
    ['skigoggles', 'gear', 'Ski goggles', { per: 'p', t: ['ski'] }],
    ['skihelmet', 'gear', 'Ski helmet', { per: 'p', t: ['ski'], tip: 'Or rent there' }],
    ['handwarmers', 'gear', 'Hand warmers', { t: ['ski'], w: ['freeze'], q: function (c) { return Math.max(2, Math.min(10, c.d)); } }],
    ['bootbag', 'gear', 'Ski boot bag', { t: ['ski'], off: 1 }],
    ['steamer', 'gear', 'Travel steamer or wrinkle spray', { t: ['wedding'] }],
    ['lanyard', 'gear', 'Lanyard for the key card', { per: 'p', t: ['cruise'] }],
    ['magnets', 'gear', 'Magnetic hooks', { t: ['cruise'], off: 1 }],
    ['fannypack', 'gear', 'Fanny pack or small crossbody', { per: 'p', k: 'a', t: ['festival'] }],
    ['hostgift', 'gear', 'Gift for your hosts', { t: ['visit'] }],
    ['notebook', 'gear', 'Notebook & pen', { t: ['business'], a: ['work'] }],
    ['binoculars', 'gear', 'Binoculars', { t: ['hiking', 'cruise'], off: 1 }],
    ['drybag', 'gear', 'Dry bag for valuables', { t: ['camping'], a: ['snorkel', 'surf', 'fish'] }],

    // Kids
    ['comfort', 'kids', 'Favorite toy or comfort item', { per: 'p', k: 'kb' }],
    ['kidsbooks', 'kids', 'Books, coloring & small games', { k: 'k', q: function (c) { return Math.max(1, c.K); } }],
    ['kidstablet', 'kids', 'Tablet & kids’ headphones', { k: 'k' }],
    ['kidsnacks', 'kids', 'Snacks for the kids', { k: 'k' }],
    ['kidsbag', 'kids', 'Kids’ backpack', { per: 'p', k: 'k', x: ['fly'] }],
    ['booster', 'kids', 'Car seat or booster', { per: 'p', k: 'k', x: ['drive'], tip: 'Or book one with the rental car' }],
    ['floaties', 'kids', 'Swim vest or floaties', { per: 'p', k: 'k', t: ['beach', 'cruise'], a: ['swim'] }],
    ['beachtoys', 'kids', 'Beach toys (bucket & spade)', { k: 'k', t: ['beach'] }],
    ['kidwipes', 'kids', 'Wipes for sticky hands', { k: 'k', nt: ['camping', 'festival', 'roadtrip', 'hiking'] }],
    ['nightlight', 'kids', 'Night light', { k: 'k', x: ['night'], off: 1 }],
    ['potty', 'kids', 'Travel potty seat', { k: 'k', off: 1 }],

    // Baby
    ['diapers', 'baby', 'Diapers', {
      per: 'p', k: 'b', q: function (c) { return Math.min(60, c.d * 7); },
      tip: function (c) { return c.d * 7 > 60 ? 'Buy more there' : ''; },
    }],
    ['babywipes', 'baby', 'Baby wipes', { per: 'p', k: 'b', q: upTo(10, 3) }],
    ['swimdiapers', 'baby', 'Swim diapers', { per: 'p', k: 'b', t: ['beach', 'cruise'], a: ['swim'], q: upTo(10, 1) }],
    ['diapercream', 'baby', 'Diaper cream', { k: 'b', liq: 1 }],
    ['changingpad', 'baby', 'Changing pad', { k: 'b' }],
    ['diaperbags', 'baby', 'Diaper disposal bags', { k: 'b' }],
    ['onesies', 'baby', 'Baby outfits', { per: 'p', k: 'b', q: function (c) { return Math.max(2, Math.min(c.laundry ? 8 : 14, c.d * 2)); } }],
    ['sleepsuits', 'baby', 'Sleep sacks & pajamas', { per: 'p', k: 'b', x: ['night'], q: function (c) { return Math.max(2, Math.min(5, up(c.n / 2))); } }],
    ['bibs', 'baby', 'Bibs', { per: 'p', k: 'b', q: function (c) { return Math.min(6, c.d + 1); } }],
    ['burpcloths', 'baby', 'Burp cloths', { per: 'p', k: 'b', q: 3 }],
    ['bottles', 'baby', 'Bottles, formula or baby food', { per: 'p', k: 'b' }],
    ['spoons', 'baby', 'Baby spoons & snack cups', { per: 'p', k: 'b' }],
    ['bottlebrush', 'baby', 'Bottle brush & dish soap', { k: 'b', x: ['night'] }],
    ['pacifiers', 'baby', 'Pacifiers', { per: 'p', k: 'b', q: 2 }],
    ['swaddle', 'baby', 'Blanket or swaddle', { per: 'p', k: 'b' }],
    ['carrier', 'baby', 'Baby carrier', { k: 'b' }],
    ['stroller', 'baby', 'Stroller', { k: 'b' }],
    ['crib', 'baby', 'Travel crib', { k: 'b', x: ['night'], tip: 'Or ask the hotel for one' }],
    ['carseat', 'baby', 'Infant car seat', { per: 'p', k: 'b', x: ['drive'] }],
    ['babybath', 'baby', 'Baby shampoo & wash', { k: 'b', x: ['night'], liq: 1 }],
    ['snowsuit', 'baby', 'Snowsuit', { per: 'p', k: 'b', w: ['cold'], t: ['ski'] }],
    ['monitor', 'baby', 'Baby monitor', { k: 'b', x: ['night'], off: 1 }],
    ['teether', 'baby', 'Teething toys', { per: 'p', k: 'b', off: 1 }],
    ['nursing', 'baby', 'Nursing cover', { k: 'b', off: 1 }],

    // Other
    ['laundrybag', 'misc', 'Laundry bag', { x: ['night'] }],
    ['laundrysoap', 'misc', 'Travel laundry soap', { x: ['wash'], tip: 'Wash a few things midway' }],
    ['umbrella', 'misc', 'Umbrella', { w: ['rain'], nt: ['hiking', 'camping'], q: function (c) { return Math.max(1, up(c.A / 2)); } }],
    ['zipbags', 'misc', 'Zip bags', {}],
    ['shopbag', 'misc', 'Foldable shopping bag', { x: ['night'] }],
    ['clothesline', 'misc', 'Travel clothesline & clips', { x: ['wash'], off: 1 }],
    ['sewing', 'misc', 'Mini sewing kit', { x: ['long'], off: 1 }],
    ['cubes', 'misc', 'Packing cubes', { off: 1 }],
    ['stainpen', 'misc', 'Stain remover pen', { t: ['wedding', 'business'], off: 1 }],
    ['picnic', 'misc', 'Picnic blanket', { t: ['beach', 'festival'], off: 1 }],

    // Before you leave the house
    ['h-charge', 'house', 'Charge phones & power banks', {}],
    ['h-chargers', 'house', 'Grab chargers from the wall', {}],
    ['h-checkin', 'house', 'Check in online & save boarding passes', { x: ['fly'] }],
    ['h-passport', 'house', 'Check passport expiry & entry rules', { x: ['intl'] }],
    ['h-bank', 'house', 'Tell your bank you’re traveling', { x: ['intl'] }],
    ['h-maps', 'house', 'Download offline maps & shows', { x: ['night'] }],
    ['h-car', 'house', 'Check tires, oil & fuel', { x: ['drive'] }],
    ['h-ooo', 'house', 'Set an out-of-office reply', { x: ['n3'], nt: ['business'] }],
    ['h-mail', 'house', 'Pause mail & deliveries', { x: ['n5'] }],
    ['h-neighbor', 'house', 'Tell a neighbor, leave a spare key', { x: ['n5'] }],
    ['h-pets', 'house', 'Arrange pet care', { off: 1 }],
    ['h-plants', 'house', 'Water the plants (or ask someone)', { x: ['night'] }],
    ['h-fridge', 'house', 'Clear out perishable food', { x: ['n3'] }],
    ['h-dishes', 'house', 'Run the dishwasher', { x: ['night'], off: 1 }],
    ['h-trash', 'house', 'Take out the trash', { x: ['night'] }],
    ['h-unplug', 'house', 'Unplug appliances; iron & stove off', { x: ['night'] }],
    ['h-thermostat', 'house', 'Set the heating or AC to away', { x: ['night'] }],
    ['h-water', 'house', 'Turn off the water main', { x: ['long'] }],
    ['h-lights', 'house', 'Put a light on a timer', { x: ['n5'], off: 1 }],
    ['h-lock', 'house', 'Lock doors & windows', {}],
  ];

  var RULES = L.map(function (r, i) {
    var o = r[3] || {};
    var rule = { id: r[0], c: r[1], n: r[2], i: i, per: o.per === 'p' ? 'p' : 's' };
    rule.k = o.k || (rule.per === 'p' ? 'ak' : '');
    ['t', 'a', 'w', 'x', 'nx', 'nt', 'nw'].forEach(function (f) { if (o[f]) rule[f] = o[f].slice(); });
    rule.q = o.q == null ? 1 : o.q;
    if (o.liq) rule.liq = 1;
    if (o.nc) rule.nc = 1;
    if (o.nf) rule.nf = o.nf;
    if (o.tip) rule.tip = o.tip;
    if (o.off) rule.off = 1;
    return rule;
  });

  // ---- offline climate hints ---------------------------------------------------------
  // Place-name keywords → climate when the destination has no coordinates:
  // s southern hemisphere (seasons flipped) · t tropical · d hot desert. Coarse
  // on purpose: the forecast replaces it whenever the device is online.
  var CLIMATE = {
    s: ['australia', 'sydney', 'melbourne', 'brisbane', 'perth', 'adelaide', 'hobart', 'tasmania', 'canberra', 'gold coast',
      'new zealand', 'auckland', 'wellington', 'christchurch', 'queenstown', 'argentina', 'buenos aires', 'patagonia', 'mendoza',
      'ushuaia', 'bariloche', 'chile', 'santiago', 'valparaiso', 'uruguay', 'montevideo', 'paraguay', 'south africa',
      'cape town', 'johannesburg', 'durban', 'namibia', 'botswana', 'lesotho', 'eswatini', 'falkland', 'antarctica',
      'sao paulo', 'são paulo', 'florianopolis', 'porto alegre', 'curitiba'],
    t: ['thailand', 'bangkok', 'phuket', 'chiang mai', 'koh samui', 'vietnam', 'ho chi minh', 'saigon', 'da nang', 'cambodia',
      'siem reap', 'laos', 'malaysia', 'kuala lumpur', 'penang', 'borneo', 'singapore', 'indonesia', 'bali', 'jakarta', 'lombok',
      'philippines', 'manila', 'cebu', 'palawan', 'sri lanka', 'colombo', 'maldives', 'goa', 'kerala', 'mumbai', 'chennai',
      'caribbean', 'jamaica', 'barbados', 'aruba', 'curacao', 'curaçao', 'puerto rico', 'dominican', 'punta cana', 'cuba',
      'havana', 'bahamas', 'nassau', 'st lucia', 'saint lucia', 'grenada', 'trinidad', 'antigua', 'turks', 'virgin islands',
      'cayman', 'costa rica', 'panama', 'belize', 'honduras', 'guatemala', 'nicaragua', 'cancun', 'cancún', 'tulum',
      'yucatan', 'playa del carmen', 'cartagena', 'colombia', 'ecuador', 'rio de janeiro', 'salvador', 'brazil', 'amazon',
      'hawaii', 'honolulu', 'maui', 'kauai', 'fiji', 'tahiti', 'polynesia', 'samoa', 'tonga', 'kenya', 'nairobi',
      'mombasa', 'tanzania', 'zanzibar', 'seychelles', 'mauritius', 'madagascar', 'ghana', 'accra', 'nigeria', 'lagos',
      'senegal', 'dakar', 'uganda', 'rwanda', 'mozambique', 'cairns', 'darwin', 'guam', 'key west'],
    d: ['dubai', 'abu dhabi', 'emirates', 'qatar', 'doha', 'bahrain', 'oman', 'muscat', 'saudi', 'riyadh', 'jeddah',
      'egypt', 'cairo', 'luxor', 'sharm', 'hurghada', 'jordan', 'petra', 'wadi rum', 'kuwait', 'marrakech', 'morocco',
      'sahara', 'las vegas', 'phoenix', 'scottsdale', 'palm springs', 'death valley', 'tucson', 'atacama', 'namib'],
  };

  var API = { CATS: CATS, TYPES: TYPES, ACTS: ACTS, WX: WX, RULES: RULES, CLIMATE: CLIMATE, OUTDOORS: OUTDOORS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.__PackingRules = API;
})(typeof window !== 'undefined' ? window : this);
