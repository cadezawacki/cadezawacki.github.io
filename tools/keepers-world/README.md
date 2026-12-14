# Writing a Keepers world file

Every Keepers story runs on top of an open world: everything a room mentions can be
looked at, touched, smelled, weighed, taken, given away and put down, whether or not the
plot cares. The engine (`txt/widgets/keepers/keepers-world.js`) supplies the behavior and
the catalog (`keepers-catalog.js`) supplies ordinary kinds of thing. A **world file** says
what is in one story's rooms, what its people are like, and what the weather is doing.

    txt/widgets/keepers/keepers-world-<story id>.js

The story file itself is never edited. The world file is loaded beside it.

## The tool

    node tools/keepers-world/check.js <story>            # every room, the people, then a handling test
    node tools/keepers-world/check.js <story> <room> --text
    node tools/keepers-world/check.js <story> --quiet    # problems and totals only
    node tools/keepers-world/check.js --catalog          # kinds, materials, terrains, weathers, verbs

For each room it prints what already answers there and two lists:

- **KINDS UNANSWERED**: words in the room's own text that the catalog has a kind for and
  nothing answers to. Every one of these needs a thing. The goal is none.
- **nouns unanswered**: other nouns the text uses. Judge each: a real object in the scene
  gets a thing; a figure of speech, a person, a place name or an abstraction is left alone.

Then it picks up, smells, kicks, wears and reads every thing in every room and reports
anything that throws or reads wrong. It exits 1 on any problem.

## The file

```js
/* The world of "<title>" (keepers-story-<id>.js): what is in its rooms, and who its people are. */
(function (root) {
  'use strict';
  var W = {
    implicit: false,                 // this file names everything itself (always set this)
    weather: [ … ],
    rooms: { … },
    people: { … },
    items: { … }, features: { … },   // physical facts about the story's own things
    eggs: [ … ],
    kinds: { … }, materials: { … }   // only if the catalog lacks something
  };
  root.__KeepersWorlds = root.__KeepersWorlds || {};
  root.__KeepersWorlds.<id> = W;
  if (typeof module !== 'undefined' && module.exports) module.exports = W;
})(typeof window !== 'undefined' ? window : globalThis);
```

Plain ES5-style object data; no functions.

## Rooms

```js
rooms: {
  cottage: {
    terrain: 'cottage',              // a preset (see --catalog), or { like: 'cottage', floor: 'stone', walls: 'stone', over: 'wood', windows: true }
    owner: 'rune',                   // an npc id: this is their place, and they mind what leaves it while they are in it
    listen: 'the stove ticking, and wind in the chimney',     // completes “You stand still and listen: …”
    smell: 'cold ash, pipe smoke and damp wool',              // completes “You breathe in: …”
    dig: { text: '…', gives: 'tin', bare: '…' },              // outdoors: what a spade turns up (gives a hidden thing)
    things: {
      blotter: { is: 'blotter', desc: 'A green blotter, crossed with the ghosts of twelve years of signatures.' },
      …
    }
  }
}
```

The floor, walls, ceiling, air, the sky and the player's own body already exist in every
room; the terrain decides what they are made of. Do not add them.

### Things

The key is the thing's id within the room; by default it is also its name (`pipe_rack` →
“pipe rack”). A thing is either a catalog kind (`is:`) or spelled out (`cls`, `of`,
`size`, `kg`). A kind brings its class, material, size and weight; any field overrides.

| field | meaning |
| --- | --- |
| `is` | a catalog kind: `'lamp'`, `'chair'`, `'magnifying glass'` |
| `name` | what it is called in text, lower case, no article: `'brass lamp'` |
| `also` | other words for it, comma-separated: `'lamp, light'` (the words of `name` already count) |
| `cls` | its class when not a kind (see below) |
| `of` | material: decides feel, smell, taste, knock, whether it burns or tears |
| `size` | `[width, depth, height]` in centimeters |
| `kg` | weight in kilograms |
| `many` | `true` for plurals (“pencils”): grammar becomes they/them/some |
| `article` | override `a`/`an`/`some`; `proper: true` for names that take no article |
| `desc` | what *examine* says. One to three sentences in the story's own voice |
| `text` | what *read* says (labels, spines, notices, letters) |
| `feel`, `smell`, `taste` | a phrase that completes “…: ___.” / “smells of ___.” / a sentence for taste |
| `sound` | a full sentence for *listen to* |
| `fine` | what a magnifying glass shows: completes “Through the glass: ___.” |
| `tags` | words people may like or dislike: `'book flower food tool drink toy keepsake'` |
| `owner` | an npc id: plainly theirs. They stop you taking it while they watch (unless they like you), and notice later if you took it while they were out |
| `take: false` | stays where it is; `fixedText` says why in a sentence |
| `bolted: true` | fastened down: it will not be lifted, weighed, shoved or shaken (`fixedText` says why) |
| `in` | the key of a container in this room that it starts inside |
| `holds`, `lid`, `open`, `locked`, `lockedText` | containers: liters it holds; has a lid; starts open; a condition that must hold to open it, and what is said otherwise |
| `openIf` | a container the story itself opens and shuts (a drawer with a flag of its own): it is open exactly while this condition holds |
| `carry: [kg, liters]` | bags and coats: how much more you can carry while wearing it |
| `gives` | what carrying it lets you do: `measure weigh magnify light north cut write dig tie time far dry warmth` |
| `under`, `behind`, `found` | what *look under*, *look behind*, *search* turn up (see Secrets) |
| `hidden: true` | not in the room until something reveals it |
| `if` | a condition: it is only there while this holds (see Conditions) |
| `verbs` | its own answer to any verb: `{ kick: '…', play: '…' }` (see Verbs) |
| class extras | `lit` (Light), `cold` (Fire: unlit), `view`, `opens` (Window), `near: true`, `far` (View), `stopped: 'ten past four'` (Clock), `play` (Instrument), `pet` (Creature), `eat`, `drink`, `endless` (Food, Drink), `on`, `off` (Machine), `back` (Picture) |

A bare string is shorthand for `{ desc: '…' }` when the key names a catalog kind:
`kettle: 'A kettle, furred white inside.'`

Any text field may be a list of rules, the first that holds winning:

```js
desc: [{ if: 'ch>=2', say: 'The stove, lit now, ticking as it warms.' }, 'A black iron stove, cold for days.']
```

### Classes

What a thing *is* decides what it does.

- **Prop**: an ordinary object you can pick up. **Fixture**: one you cannot.
- **Furniture**, **Seat**, **Bed**, **Table**: sit, lie, look under, shove.
- **Container** (box, jar, cup), **Cabinet** (drawer, cupboard: has a lid, not portable),
  **Bag** (worn over the shoulder; frees a hand and adds carrying weight).
- **Wearable**: put on, take off. **Tool**: `gives` a capability while carried.
- **Readable**, **Picture**: `text`, `back`. **Food**, **Drink**: eaten and gone.
- **Light** (lit, put out), **Fire** (stove, hearth), **Machine** (switch on), **Instrument**
  (play), **Clock** (tells the time), **Mirror**, **Window** (shows the weather), **Door**.
- **Plant**, **Creature** (pet, feed), **Substance** (water, dust, smoke: no edges),
  **View** (seen from here, not here: the hill, the sea, a far light).

Weight and size are real. A player carries 10 kg, has two hands, and pockets for small
things (longest side 32 cm or less, a liter or less). Over 25 kg cannot be lifted; over
70 cm long takes both arms. So give honest numbers: a paperweight 0.4 kg, a kitchen chair
5 kg, an anvil 40 kg.

### Secrets

```js
rug: { is: 'rug', under: { text: 'You turn back a corner of the rug. A small brass key lies in the dust.', reveals: 'key', again: 'Only the paler boards where the key lay.' } },
key: { name: 'brass key', also: 'key', cls: 'Prop', of: 'brass', size: [5, 2, 0.5], kg: 0.02, hidden: true }
```

`under`, `behind` and `found` take a string, or `{ text, reveals, again, if }`. Hidden
things are pure reward: a coin, a pressed flower, a love letter, a toy soldier. **They must
never be something the plot needs, and never give away a solution.**

### Verbs

```js
bell: { is: 'bell', verbs: { ring: 'One flat note, and every gull on the roof goes up.', kick: 'It swings, and thinks about ringing, and does not.' } }
```

Keys are the game's verbs (`--catalog` lists them): `push pull turn kick hit shake squeeze
knock ring play wind open close climb sit standon lean eat drink taste wear cut burn clean
fold tear throw pet feed hug kiss wave count fix buy blow hide use switchon switchoff`.
A value is a string, rules, or `{ text, again, reveals, att: 'npc:-5', if }` (`att` moves
that person's opinion if they are in the room; it happens once).

### Conditions

Strings of tokens, all of which must hold; `a|b` is either; `!` negates.
`flag`, `ch>=2`, `has:item`, `gone:item`, `in:room`, `here:npc`, `solved:puzzle`,
`clue:id`, `att:npc>=1` (what a person thinks of the player: -2 hostile … 2 fond).
Use only flags, items, clues and puzzles the story file really has.

## People

```js
people: {
  halvard: {
    role: 'the ferryman',                       // how others refer to him: “Halvard, the ferryman”
    attitude: 0,                                // where he starts: -2 hostile, -1 wary, 0 neutral, 1 warm, 2 fond
    likes: 'tool rope fish tobacco',            // tags, kinds, materials or classes of gift that please
    dislikes: 'book paper',
    smell: 'tar, diesel and wet wool',          // completes “Halvard smells of ___.”
    height: 'a head taller than you',
    self: 'Halvard says he has run the boat since his father could not, and that is all there is to say about Halvard.',
    weather: 'Halvard looks at the sky the way other men read a newspaper. “Backing northerly,” he says. “It will hold till dark.”',
    knows: {                                    // what he says when asked about each other person (a line, or rules)
      tova: 'His whole face changes. Tova is his girl, he says; nine in the spring; sees more than is good for her.',
      eskil: '…'
    },
    gift: {                                     // particular gifts, by thing key or name, then kind, then tag; '*' is anything else
      tobacco: { say: 'Halvard turns the tin over twice and puts it inside his coat without a word. It is the most pleased you have seen him.', att: 20 },
      book: { say: 'Halvard holds the book at arm’s length, like a fish he means to throw back.', att: -2, keep: false }
    },
    react: { thank: 'Halvard grunts. From Halvard, that is a speech.' },   // his own manner for a verb done to him
    topics: {
      boat: { label: 'The boat', nouns: 'boat, ferry, engine', badge: true, say: 'Halvard talks about the boat as other men talk about a difficult brother.' },
      wife: { label: 'His wife', nouns: 'wife, mother, tova’s mother', say: 'Halvard is quiet for a while. She went in the winter of sixty-eight, he says, and Tova was two.' },
      debt: { label: 'What he owes', nouns: 'debt, money, owes, loan', secret: 1, deflect: 'Halvard finds something on the horizon that needs watching.', say: 'Halvard tells you, at last, what the new engine cost and who paid for it.' }
    }
  }
}
```

- **Topics** here are extra things a person can be asked about.
  - `badge: true`: offered as a suggestion like the story's own topics. Use sparingly.
  - otherwise **hidden**: never suggested, but it answers if asked, and autocomplete offers
    it once the player has typed two letters. A hint while talking reveals one.
  - `secret: 1` (or `2`): kept back until the person is warm (or fond) toward the player;
    until then `deflect` is said, and the topic becomes visible so the player knows to earn it.
  - `if`: a condition for the topic to exist at all.
- `out: 'ch>=1 ch<=3'`: while this holds the person is out of it (unconscious, trapped, not
  really there). They take no gifts and answer no thanks; `outText` is said instead (by
  default the story's own line for not being able to talk to them). A gift's `say` may be
  a list of rules like any other text.
- `gift`: a gift named by its own key is answered as written even when the thing is the
  person's own (otherwise they simply take their property back and thank you).
- `knows`: write one for every other person in the story. This is how the cast feels like
  a place where people know each other.
- Opinions move: gifts they like (+12), thanks, compliments, bringing back what is theirs;
  taking their things, insults, pushing. Players see a gauge once they have talked a while.

### The one rule about voice

Everything in a world file is **narration: reported speech and description, never a
spoken line.** Write “Halvard says the boat is older than he is”, not `@halvard: The boat…`
and not a paragraph of direct quotation. Recorded voices exist only for the story's own
lines; anything written as a spoken line here would play in silence. A few quoted words
inside narration (as in the examples above) are fine.

## Weather

```js
weather: [
  { is: 'clear', if: 'ch>=4', note: 'The storm has blown itself out.', temp: 'freezing' },
  { is: 'gale', if: 'ch=1' },
  'overcast'                                    // the first rule that holds wins; end with a plain default
],
daypart: 'night',                               // only for a story with no clock: day, dusk, night, dawn
clock: '21:40'                                  // likewise: the hour it starts at ('21:40-21:58' never gets later than
                                                // that), or one a chapter: { 1: '21:40', 2: '23:05' }
```

With a `clock`, a watch or any going Clock in the room tells the time, a minute passing a move.

Match what the story's text says the sky is doing in each chapter.

## The story's own things

The plot's items and features already work. Give them physical facts so they can be
weighed, smelled and measured like the rest (never `desc` or `text`: the story owns those):

```js
items: { toggle: { of: 'bone', size: [5, 1.5, 1.5], kg: 0.01 }, orders: { is: 'paper' } },
features: { stove: { is: 'stove', cold: true }, chessboard: { is: 'chessboard' } }
```

`also` lends one of them more words, for the parts its own description mentions:
`features: { body: { of: 'flesh', also: 'watch, beard, belt' } }` makes *examine watch*
answer with the body's own text.


## Oddities

```js
eggs: [
  { say: ['whistle', 'whistle a tune'], text: 'You whistle four bars of something. Out on the water, something whistles the fifth.' },
  { say: ['read the numbers', 'count in german'], text: '…', if: 'ch>=2' }
]
```

An egg with an `if` only answers while it holds; put a plainer one of the same words
after it for the rest of the time.
`text` may be a list of rules, like any other text.

Whole-line phrases a curious player might try in *this* story: its jokes, its period, its
setting. Fifteen to thirty of them. The engine already answers the classics (xyzzy, sudo,
swearing, 42 and so on), so make these particular to the story.

## What good looks like

- **Everything named is there.** Read each room's text, each feature's text, and what
  examining things says, and give every object in them a thing. When a desk's description
  lists a blotter, a pipe rack and a photograph, all three exist, and the photograph says
  who is in it.
- **Things beyond the text.** Each room also gets a few things the text did not mention
  but the place would plainly have: a coal scuttle by a stove, a calendar on a kitchen
  wall. Three to six per room, at least one of them takeable, and here and there
  something tucked under or behind something else.
- **Useful things exist somewhere.** Across the story, place at least: something to
  measure with, scales, a magnifying glass or lens, a bag (satchel, basket or rucksack),
  something to eat, something to drink, a wearable, a light, something to dig with if
  there is open ground, and a few gifts that particular people would love.
- **The story's voice and period.** Match the prose of the story file: its tense, its
  dryness, its vocabulary, its year. No object that could not be there.
- **No spoilers, no shortcuts.** Nothing may reveal the culprit, a code, a hiding place
  or any fact the plot makes the player earn; nothing may contradict what the story later
  establishes. Read the whole story file first, endings included.
- **No collisions.** Do not give a thing a name or `also` word that one of the story's
  own items, features or people in that room already answers to (the check output lists
  them under `story:`). If the story has a “desk”, do not add a “desk lamp” with
  `also: 'desk'`; call it a “brass lamp”.
- American spelling. Curly apostrophes and quotes (’ “ ”) in prose, as the story uses.

## Finishing

    node tools/keepers-world/check.js <story>                   # 0 problems, no KINDS UNANSWERED
    node txt/widgets/keepers/keepers-story-<story>.test.js      # the walkthrough still passes
    node tools/keepers-vo/test.js                               # recorded lines still line up
