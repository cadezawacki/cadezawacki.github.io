# Keepers voices: the vetted list and who plays whom

Voices the owner has listened to and likes, for parts now and later. A part in parentheses is
the owner's note on what the voice suits; a character's name there means that casting was asked
for. Anything else is a good voice for a fitting part, or for reading notes and letters.

Ids are from the ElevenLabs voice library (search the name in `creative_list_voices`, or on
elevenlabs.io). A row with no id has not been looked up yet.

## Men

| Voice | The owner's note | Id |
|---|---|---|
| Grandfather Joe - Gentle, warm & wise | older man | `0lp4RIz96WD1RUtvEu3Q` |
| Ralf Eisend | Father Eskil | `A9evEp8yGjv4c3WsIKuY` |
| Antonio - Grumpy Grandpa | Italian, middle-aged | |
| Ezekiel - raspy narrator | slow by default, creepy, a foreboding older man | |
| Gravel Midnight - Deep Grit Character | older man with a slight lisp | |
| Older Joe - Calm Authoritative | friendly middle-aged man | |
| Lawrence | middle-aged, slightly Scottish, not very deep | |
| Marv | middle-aged to older, sounds like a business professional | |
| Danish Khan | older, Indian accent, talks in a whisper | |
| Cole - Gritty-Rough-Strong | raspy older man | |
| Matthew Schmitz - Old Pirate Captain | older man, a broad West Country (the owner hears Scottish) | `4Vl3K2x290GidNvuaLm7` |
| Daniel - The Gruff Old British Wizard | gruff old British | `htZQqY7WtacRNV7s62Iy` |
| Desmond - Distinguished person | middle-aged, friendly, strong Scottish | |
| Arkadius - Old Storyteller | older, raspy, close to a whisper; old Scottish | `O4uxPTtvgxrA0QCLHI1J` |
| Grandpa Spuds Oxley | classic old friendly grandpa (an American Southern voice) | `NOpBlnGInO9m6vDvFkFC` |
| Ares Vox | soft and suspicious-sounding, middle-aged | |
| Justin Time - Warm eLearning Explainer | can voice the practice partner, Sam | `uFIXVu9mmnDZ7dTKCBTX` |
| John Doe - Gravelly, Deep and Engaging | middle-aged, slower and raspy, a little creepy | |
| Wyatt - Wise Rustic Cowboy | middle-aged | |
| Ranbir - intense and cinematic | middle-aged, sounds angry | |
| Father Christmas/Santa Claus Joe - magical Grandfather | Gus, but not too happy all the time | `1wg2wOjdEWKA7yQD8Kca` |

## Women

| Voice | The owner's note | Id |
|---|---|---|
| Grandma Rachel | Southern, slow | |
| Autumn Veil - Warm and reflective | middle-aged | |
| Juliet - modulated & expressive | middle-aged, kind | |
| Grace - articulate and natural | middle-aged | |
| Nella - Clear, Professional | middle-aged | |
| Moriana - dark, seductive, dangerous | middle-aged | |
| Apple - Quirky | middle-aged to teen, fun | |
| Grizzy - expressive dark fantasy | only a whisper, middle-aged | |
| Emma - Wry, Gritty Hero | a little annoyed, middle-aged | |
| Vivien - Mysterious Witch | middle-aged, slower | |
| Nanny | older woman, slightly British (the library lists it as Australian) | `VJdRlYTWPUiAoeXkTn7H` |

## Other

| Voice | The owner's note | Id |
|---|---|---|
| Smoke - the dragon | some otherworldly being, a deep male-sounding voice | |

## Who plays whom

The cast itself is `cast.json`, by story; this is why.

- **Gus** (Practice Night): Father Christmas Joe. The first casting sounded like a boy. His
  directions stay gruff, so he doesn't come out jolly.
- **Father Eskil** (The Numbers): Ralf Eisend. Grandpa Alder sounded like a boy.
- **Ansel** (Ambry): Grandfather Joe, a gentle English grandad. Spuds Oxley is lovely but American
  Southern, and Ambry's people are from these islands.
- **Silas** (Ambry): the Old Pirate Captain, for a man of the sea who keeps messages in bottles.
- **Beatrix** (Ambry): Nanny, for the town's older mayor.
- **Sam**, the practice partner, has no lines of their own yet. Justin Time is the voice for them
  when there are.
- Everyone else keeps the voice they were first recorded in.

## Recording

    node tools/keepers-vo/speak.js <story> <takes> --who gus --dry   # what it would cost
    node tools/keepers-vo/speak.js <story> <takes> --who gus         # record
    node tools/keepers-vo/build.js <story> <takes> --add             # into the game
    <python> tools/keepers-vo/hear.py <story> <takes>                # hear each take back against its line

`speak.js` calls the ElevenLabs API directly, one request a line, at the account's own limits
(a Creator account: credits, and five at once). The ElevenLabs connector's own generation
tool has a daily cap on top of that. It stopped a recording session once
(`daily_generation_limit_reached`) with most of the month's credits unspent. So long runs go
through the API.

The key must be the Creator account's: `ELEVENLABS_API_KEY`, or saved for
api.elevenlabs.io where a proxy adds it.
