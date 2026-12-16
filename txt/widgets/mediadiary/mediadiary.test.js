/* Media Diary — node unit tests for the DOM-free Model (mediadiary.js) and the
 * metadata parsers (mediadiary-net.js). Run: node txt/widgets/mediadiary/mediadiary.test.js
 * The fixtures are trimmed real responses from TVmaze, Open Library, Wikipedia,
 * Wikidata and iTunes (December 2026). */
'use strict';
var M = require('./mediadiary.js');
var Net = require('./mediadiary-net.js');

var checks = 0, fails = 0;
function ok(c, msg) { checks++; if (!c) { fails++; console.error('FAIL: ' + msg); } }
function eq(a, b, msg) {
  checks++;
  var A = JSON.stringify(a), B = JSON.stringify(b);
  if (A !== B) { fails++; console.error('FAIL: ' + msg + '\n  got:  ' + A + '\n  want: ' + B); }
}
function section(name, fn) { try { fn(); } catch (e) { fails++; console.error('FAIL (threw) in ' + name + ': ' + (e && e.stack || e)); } }

var FX = {"tvSearch": [{"score": 0.8829498, "show": {"id": 44933, "url": "https://www.tvmaze.com/shows/44933/severance", "name": "Severance", "type": "Scripted", "genres": ["Drama", "Science-Fiction", "Mystery"], "status": "Running", "runtime": null, "averageRuntime": 49, "premiered": "2022-02-18", "ended": null, "network": null, "webChannel": {"name": "Apple TV"}, "externals": {"tvrage": null, "thetvdb": 371980, "imdb": "tt11280740"}, "image": {"medium": "https://static.tvmaze.com/uploads/images/medium_portrait/548/1371406.jpg", "original": "https://static.tvmaze.com/uploads/images/original_untouched/548/1371406.jpg"}, "summary": "<p>Mark Scout leads a team at Lumon Industries, whose employees have undergone a severance procedure, which surgically d</p>"}}, {"score": 0.23693271, "show": {"id": 85532, "url": "https://www.tvmaze.com/shows/85532/aligned-reverence", "name": "Aligned Reverence", "type": "Scripted", "genres": ["Drama", "Romance"], "status": "Ended", "runtime": null, "averageRuntime": 17, "premiered": "2025-12-05", "ended": "2025-12-12", "network": null, "webChannel": {"name": "Tencent QQ"}, "externals": {"tvrage": null, "thetvdb": 467232, "imdb": null}, "image": {"medium": "https://static.tvmaze.com/uploads/images/medium_portrait/603/1509559.jpg", "original": "https://static.tvmaze.com/uploads/images/original_untouched/603/1509559.jpg"}, "summary": "<p>Orphaned girl Su Jinyuan trusted the wrong person and fled her marriage, only to bring disaster upon herself. When sh</p>"}}], "tvShow": {"id": 44933, "url": "https://www.tvmaze.com/shows/44933/severance", "name": "Severance", "type": "Scripted", "genres": ["Drama", "Science-Fiction", "Mystery"], "status": "Running", "runtime": null, "averageRuntime": 49, "premiered": "2022-02-18", "ended": null, "network": null, "webChannel": {"name": "Apple TV"}, "externals": {"tvrage": null, "thetvdb": 371980, "imdb": "tt11280740"}, "image": {"medium": "https://static.tvmaze.com/uploads/images/medium_portrait/548/1371406.jpg", "original": "https://static.tvmaze.com/uploads/images/original_untouched/548/1371406.jpg"}, "summary": "<p>Mark Scout leads a team at Lumon Industries, whose employees have undergone a severance procedure, which surgically d</p>", "_embedded": {"seasons": [{"id": 102615, "number": 1, "episodeOrder": 9}, {"id": 137329, "number": 2, "episodeOrder": 10}, {"id": 183341, "number": 3, "episodeOrder": null}]}}, "olSearch": {"numFound": 32, "docs": [{"author_name": ["Andy Weir"], "cover_i": 11200092, "first_publish_year": 2021, "isbn": ["9781473582583", "9788556511218", "0593135229", "9780593135211"], "key": "/works/OL21745884W", "number_of_pages_median": 496, "title": "Project Hail Mary", "subject": ["hard science-fiction", "science-fiction", "hard sci-fi", "nyt:hardcover-fiction=2021-05-23", "New York Times bestseller", "New York Times reviewed", "Fiction, science fiction, action & adventure", "Fiction, science fiction, hard science fiction", "End of the world", "Fiction", "Astronauts", "Space flight"]}, {"author_name": ["Andy Weir"], "first_publish_year": 2022, "isbn": ["9781637990520", "1637990529"], "key": "/works/OL36735881W", "number_of_pages_median": 1344, "title": "The Martian / Artemis / Project Hail Mary", "subject": ["Fiction, science fiction, general", "Anthology"]}, {"author_name": ["Unique Summary"], "first_publish_year": 2021, "isbn": ["9798538766871"], "key": "/works/OL25960717W", "title": "SUMMARY and REVIEW : PROJECT HAIL MARY"}]}, "olIsbn": {"ISBN:9780593135204": {"url": "http://openlibrary.org/books/OL30036715M/Project_Hail_Mary", "key": "/books/OL30036715M", "title": "Project Hail Mary", "authors": [{"name": "Andy Weir"}], "number_of_pages": 496, "publish_date": "May 04, 2021", "subjects": [{"name": "hard science-fiction"}, {"name": "science-fiction"}, {"name": "hard sci-fi"}, {"name": "nyt:hardcover-fiction=2021-05-23"}, {"name": "New York Times bestseller"}, {"name": "New York Times reviewed"}], "cover": {"small": "https://covers.openlibrary.org/b/id/12455001-S.jpg", "medium": "https://covers.openlibrary.org/b/id/12455001-M.jpg", "large": "https://covers.openlibrary.org/b/id/12455001-L.jpg"}}}, "wpSearch": {"batchcomplete": true, "query": {"pages": [{"pageid": 238846, "title": "D.O.A. (1949 film)", "index": 3, "description": "1949 film by Rudolph Maté", "thumbnail": {"source": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9e/D.O.A._%281950_poster%29.jpg/500px-D.O.A._%281950_poster%29.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail"}, "pageprops": {"wikibase_item": "Q585983"}}, {"pageid": 1558839, "title": "Arrival", "index": 6, "description": "Topics referred to by the same term", "pageprops": {"wikibase_item": "Q417213"}}, {"pageid": 4260551, "title": "The Arrival (1996 film)", "index": 2, "description": "1996 film by David Twohy", "thumbnail": {"source": "https://upload.wikimedia.org/wikipedia/en/3/33/The_Arrival%2C_Movie_Poster.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"}, "pageprops": {"wikibase_item": "Q540318"}}, {"pageid": 4260564, "title": "Arrival II", "index": 7, "description": "1998 American science fiction film", "thumbnail": {"source": "https://upload.wikimedia.org/wikipedia/en/1/1b/The_Second_Arrival_FilmPoster.jpeg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"}, "pageprops": {"wikibase_item": "Q2414128"}}, {"pageid": 43991244, "title": "Arrival (film)", "index": 1, "description": "2016 American science fiction drama film", "thumbnail": {"source": "https://upload.wikimedia.org/wikipedia/en/d/df/Arrival%2C_Movie_Poster.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"}, "pageprops": {"wikibase_item": "Q20382729"}}, {"pageid": 50785949, "title": "The Arrival (1991 film)", "index": 4, "description": "1991 American science fiction horror film", "thumbnail": {"source": "https://upload.wikimedia.org/wikipedia/en/1/16/The_Arrival_%281991_film%29.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"}, "pageprops": {"wikibase_item": "Q3985689"}}, {"pageid": 63587170, "title": "The Enigma of Arrival (film)", "index": 8, "description": "2020 Chinese film", "thumbnail": {"source": "https://upload.wikimedia.org/wikipedia/en/1/15/The_Enigma_of_Arrival_film.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"}, "pageprops": {"wikibase_item": "Q89897000"}}, {"pageid": 71193982, "title": "Arrival (soundtrack)", "index": 5, "description": "2016 soundtrack album by Jóhann Jóhannsson", "thumbnail": {"source": "https://upload.wikimedia.org/wikipedia/en/a/a2/J%C3%B3hann_J%C3%B3hannsson_-_Arrival_%28Original_Motion_Picture_Soundtrack%29_-_cover_art.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"}, "pageprops": {"wikibase_item": "Q113101941"}}]}}, "itSearch": {"resultCount": 3, "results": [{"kind": "feature-movie", "trackId": 442828540, "artistName": "George Casey", "trackName": "Ring of Fire (IMAX)", "releaseDate": "2000-08-08T07:00:00Z", "artworkUrl100": "https://is1-ssl.mzstatic.com/image/thumb/Video/72/77/d7/dj.zkdzpzcb.jpg/100x100bb.jpg", "trackTimeMillis": 2280447, "primaryGenreName": "Documentary"}, {"kind": "tv-episode", "trackId": 1896631662, "artistName": "Deception: World War II", "trackName": "The Inception of Deception", "releaseDate": "2023-02-20T08:00:00Z", "artworkUrl100": "https://is1-ssl.mzstatic.com/image/thumb/Video211/v4/43/51/e4/4351e435-93d5-3689-1ef1-c6472cc9b64f/PBS_IT_DWW100V_3000x3000.png/100x100bb.jpg", "trackTimeMillis": 2881025, "primaryGenreName": "Nonfiction"}, {"kind": null, "trackId": null, "artistName": "Bianca Scardoni", "trackName": null, "releaseDate": "2025-09-05T07:00:00Z", "artworkUrl100": "https://is1-ssl.mzstatic.com/image/thumb/Music113/v4/b3/56/a6/b356a61e-377a-7bfe-ebee-fa7bd70f6a20/rm_image.jpg/100x100bb.jpg", "trackTimeMillis": null, "primaryGenreName": "Kids & Young Adults"}]}, "wdSparql": {"head": {"vars": ["im", "d", "rt", "dirs", "gens"]}, "results": {"bindings": [{"im": {"type": "literal", "value": "tt2543164"}, "d": {"datatype": "http://www.w3.org/2001/XMLSchema#dateTime", "type": "literal", "value": "2016-11-10T00:00:00Z"}, "rt": {"datatype": "http://www.w3.org/2001/XMLSchema#decimal", "type": "literal", "value": "116"}, "dirs": {"type": "literal", "value": "Denis Villeneuve"}, "gens": {"type": "literal", "value": "drama film|science fiction film|mystery film|thriller film"}}]}}};

// ---------------------------------------------------------------------------
section('ratings', function () {
  eq(M.starText(9), '★★★★½', 'starText 4.5');
  eq(M.starText(10), '★★★★★', 'starText 5');
  eq(M.starText(1), '½', 'starText 0.5');
  eq(M.starText(0), '', 'starText none');
  eq(M.stars(7), 3.5, 'stars 7 → 3.5');
  eq(M.fromStars(3.5), 7, 'fromStars 3.5');
  eq(M.fromStars(0.25), 1, 'fromStars rounds up tiny to half star');
  eq(M.fromStars(0), 0, 'fromStars 0 = no rating');
  eq(M.fromStars(4.74), 9, 'fromStars rounds to nearest half (4.74 → 4.5)');
  eq(M.fromStars(4.76), 10, 'fromStars 4.76 → 5');
  eq(M.fromStars(9), 10, 'fromStars clamps at 5');
  eq(M.clampRating(11), 10, 'clamp high');
  eq(M.clampRating(-3), 0, 'clamp negative');
  eq(M.clampRating('6'), 6, 'clamp string');
  eq(M.clampRating(NaN), 0, 'clamp NaN');
  eq(M.ratingAt(0, 0.2), 1, 'tap left half of first star = ½');
  eq(M.ratingAt(0, 0.7), 2, 'tap right half of first star = 1');
  eq(M.ratingAt(3, 0.49), 7, 'left half of 4th star = 3½');
  eq(M.ratingAt(4, 0.99), 10, 'right half of 5th star = 5');
  eq(M.starLabel(9), '4.5 stars', 'label 4.5');
  eq(M.starLabel(2), '1 star', 'label 1 star');
  eq(M.starLabel(0), 'No rating', 'label none');
  eq(M.parseRating('4.5'), 9, 'parse 4.5');
  eq(M.parseRating('4,5'), 9, 'parse decimal comma');
  eq(M.parseRating('★★★½'), 7, 'parse star glyphs');
  eq(M.parseRating('½'), 1, 'parse half glyph');
  eq(M.parseRating('9/10'), 9, 'parse 9/10');
  eq(M.parseRating('4/5'), 8, 'parse 4/5');
  eq(M.parseRating('90%'), 9, 'parse percent');
  eq(M.parseRating('8', 10), 8, 'parse 10-point scale');
  eq(M.parseRating('7', 10), 7, '10-point 7 → 3.5 stars');
  eq(M.parseRating('85', 100), 9, '100 scale 85 → 4.5');
  eq(M.parseRating(''), 0, 'parse empty');
  eq(M.parseRating('n/a'), 0, 'parse junk');
  eq(M.parseRating('0'), 0, 'parse zero = no rating');
  eq(M.detectScale(['4', '3.5', '', '5']), 5, 'scale 5');
  eq(M.detectScale(['8', '6', '10']), 10, 'scale 10');
  eq(M.detectScale(['85', '40']), 100, 'scale 100');
  eq(M.detectScale(['★★', 'x']), 5, 'scale default');
  eq(M.avgStars([10, 8, 0, 7]), 4.17, 'average ignores unrated');
  eq(M.avgStars([]), 0, 'average of nothing');
});

// ---------------------------------------------------------------------------
section('dates', function () {
  eq(M.parseDate('2026-12-08'), '2026-12-08', 'iso');
  eq(M.parseDate('2026-12-08T21:30:00Z'), '2026-12-08', 'iso with time');
  eq(M.parseDate('2026/1/5'), '2026-01-05', 'y/m/d');
  eq(M.parseDate('12/08/2026'), '2026-12-08', 'us m/d/y');
  eq(M.parseDate('25/12/2026'), '2026-12-25', 'd/m/y when first > 12');
  eq(M.parseDate('08.12.2026'), '2026-12-08', 'd.m.y');
  eq(M.parseDate('Dec 8, 2026'), '2026-12-08', 'Mon d, y');
  eq(M.parseDate('8 December 2026'), '2026-12-08', 'd Month y');
  eq(M.parseDate('2026-02-30'), '', 'invalid day');
  eq(M.parseDate('soon'), '', 'junk');
  eq(M.parseDate('1/2/26'), '2026-01-02', 'two-digit year');
  eq(M.parseYear('(1999)'), 1999, 'year in parens');
  eq(M.parseYear('n/a'), 0, 'no year');
  eq(M.addDays('2026-02-28', 1), '2026-03-01', 'addDays month end');
  eq(M.diffDays('2026-03-01', '2026-02-28'), 1, 'diffDays');
  eq(M.fmtDate('2026-12-08'), 'Dec 8, 2026', 'fmtDate American');
  eq(M.fmtDate('2026-12-08', { dow: true, year: false }), 'Tue, Dec 8', 'fmtDate with weekday');
  eq(M.monthLabel('2026-12'), 'December 2026', 'month label');
  eq(M.weekStart('2026-12-08', 1), '2026-12-07', 'week start Monday');
});

// ---------------------------------------------------------------------------
section('text + ids + poster urls', function () {
  eq(M.fold('The Matrix'), 'matrix', 'fold drops leading article');
  eq(M.fold('Matrix, The'), 'matrix', 'fold handles trailing article');
  eq(M.fold('Amélie'), 'amelie', 'fold strips accents');
  eq(M.fold('Fast & Furious'), 'fast and furious', 'fold ampersand');
  eq(M.cleanTag('#Date Night'), 'date night', 'tag cleanup');
  eq(M.normTags(['a', 'A', '#b', '', 'c,d']), ['a', 'b', 'c d'], 'tags dedupe/clean');
  eq(M.cleanIsbn('978-0-593-13520-4'), '9780593135204', 'isbn clean');
  eq(M.cleanIsbn('123'), '', 'isbn invalid');
  eq(M.manualId('m', 'Arrival', 2016), M.manualId('m', 'arrival', 2016), 'manual id hashes folded name');
  ok(M.manualId('m', 'Arrival', 2016) !== M.manualId('b', 'Arrival', 2016), 'manual id depends on kind');
  ok(/^x:[a-z0-9]+$/.test(M.manualId('m', 'X', 0)), 'manual id shape');
  eq(M.packImg('https://static.tvmaze.com/uploads/images/medium_portrait/548/1371406.jpg'), 'tm:medium_portrait/548/1371406.jpg', 'pack tvmaze');
  eq(M.packImg('https://covers.openlibrary.org/b/id/11200092-M.jpg'), 'ol:11200092-M.jpg', 'pack open library');
  eq(M.packImg('https://upload.wikimedia.org/wikipedia/en/d/df/Arrival%2C_Movie_Poster.jpg?utm_source=en.wikipedia.org&utm_campaign=api'), 'wm:en/d/df/Arrival%2C_Movie_Poster.jpg', 'pack wikimedia strips utm');
  eq(M.packImg('//upload.wikimedia.org/wikipedia/en/x.jpg'), 'wm:en/x.jpg', 'pack protocol-relative');
  eq(M.packImg('http://insecure.example/x.jpg'), '', 'pack refuses http');
  eq(M.packImg('javascript:alert(1)'), '', 'pack refuses script url');
  eq(M.unpackImg('tm:medium_portrait/548/1371406.jpg'), 'https://static.tvmaze.com/uploads/images/medium_portrait/548/1371406.jpg', 'unpack');
  eq(M.unpackImg(M.packImg('https://example.org/p.jpg')), 'https://example.org/p.jpg', 'other https round trip');
  eq(M.unpackImg('bogus'), '', 'unpack junk');
});

// ---------------------------------------------------------------------------
// A small library used by several sections.
function lib() {
  var s = M.emptyState(), now = 1000;
  M.upsertTitle(s, { id: 'wd:Q1', k: 'm', n: 'Arrival', y: 2016, by: ['Denis Villeneuve'], g: ['Science fiction', 'Drama'], rt: 116, im: 'tt2543164' }, now);
  M.upsertTitle(s, { id: 'wd:Q2', k: 'm', n: 'Heat', y: 1995, by: ['Michael Mann'], g: ['Crime'], rt: 170 }, now);
  M.upsertTitle(s, { id: 'wd:Q3', k: 'm', n: 'Cats', y: 2019, by: ['Tom Hooper'], g: ['Music'], rt: 110 }, now);
  M.upsertTitle(s, { id: 'wd:Q4', k: 'm', n: 'Alien', y: 1979, by: ['Ridley Scott'], g: ['Science fiction', 'Horror'], rt: 117 }, now);
  M.upsertTitle(s, { id: 'wd:Q5', k: 'm', n: 'Blade Runner', y: 1982, by: ['Ridley Scott'], g: ['Science fiction'], rt: 117 }, now);
  M.upsertTitle(s, { id: 'tv:44933', k: 't', n: 'Severance', y: 2022, by: ['Apple TV'], g: ['Drama'], rt: 49, eps: [9, 10] }, now);
  M.upsertTitle(s, { id: 'ol:OL1W', k: 'b', n: 'Project Hail Mary', y: 2021, by: ['Andy Weir'], g: ['Science fiction'], pg: 496 }, now);
  M.upsertTitle(s, { id: 'ol:OL2W', k: 'b', n: 'Dune', y: 1965, by: ['Frank Herbert'], pg: 412 }, now);
  M.addEntry(s, { id: 'e1', t: 'wd:Q1', d: '2026-01-10', r: 9, lk: 1, rv: 'Loved it', tg: ['sci-fi'] }, now + 1);
  M.addEntry(s, { id: 'e2', t: 'wd:Q2', d: '2026-01-11', r: 9 }, now + 2);
  M.addEntry(s, { id: 'e3', t: 'wd:Q3', d: '2026-01-12', r: 1 }, now + 3);
  M.addEntry(s, { id: 'e4', t: 'wd:Q4', d: '2025-12-30', r: 10, lk: 1 }, now + 4);
  M.addEntry(s, { id: 'e5', t: 'wd:Q5', d: '2026-03-02', r: 9, lk: 1 }, now + 5);
  M.addEntry(s, { id: 'e6', t: 'wd:Q5', d: '2026-03-05', r: 9, rw: 1 }, now + 6);
  M.addEntry(s, { id: 'e7', t: 'tv:44933', d: '2026-01-12', r: 8, n: 3, ep: 'S1E1' }, now + 7);
  M.addEntry(s, { id: 'e8', t: 'ol:OL1W', d: '2026-02-01', r: 10 }, now + 8);
  M.addEntry(s, { id: 'e9', t: 'ol:OL2W', d: '2026-02-20', r: 6 }, now + 9);
  return s;
}

section('records + entries', function () {
  var s = lib();
  eq(Object.keys(s.t).length, 8, 'eight titles');
  eq(Object.keys(s.e).length, 9, 'nine entries');
  eq(s.t['wd:Q1'].r, 9, 'title rating follows the latest rated entry');
  eq(s.t['wd:Q1'].lk, 1, 'liked entry likes the title');
  eq(s.t['wd:Q2'].lk, undefined, 'unliked title stays unliked');
  var es = M.entriesOf(s, 'wd:Q5');
  eq(es.map(function (e) { return e.id; }), ['e6', 'e5'], 'multiple entries per title, newest first');
  // A later entry changes the title rating; an older one doesn't.
  M.addEntry(s, { id: 'e10', t: 'wd:Q5', d: '2026-04-01', r: 7 }, 2000);
  eq(s.t['wd:Q5'].r, 7, 'newer entry sets rating');
  M.addEntry(s, { id: 'e11', t: 'wd:Q5', d: '2020-01-01', r: 2 }, 2001);
  eq(s.t['wd:Q5'].r, 7, 'older entry does not');
  M.editEntry(s, 'e10', { r: 0 }, 2002);
  eq(s.e.e10.r, undefined, 'clearing an entry rating');
  eq(s.t['wd:Q5'].r, 9, 'title rating falls back to the latest rated entry');
  ok(M.removeEntry(s, 'e11', 2003), 'remove entry');
  ok(!s.e.e11 && s.gone.e11 === 2003, 'entry tombstone');
  // Watchlist then log: logging takes it off the watchlist.
  M.upsertTitle(s, { id: 'wd:Q9', k: 'm', n: 'Past Lives', y: 2023 }, 3000);
  M.setWatch(s, 'wd:Q9', true, 1, '2026-12-01', 3001);
  eq([s.t['wd:Q9'].wa, s.t['wd:Q9'].wp], ['2026-12-01', 1], 'on the watchlist with priority');
  M.addEntry(s, { t: 'wd:Q9', d: '2026-12-08', r: 8 }, 3002);
  eq(s.t['wd:Q9'].wa, undefined, 'logged → off the watchlist');
  eq(M.addEntry(s, { t: 'nope:1', d: '2026-01-01' }, 1), null, 'entry for unknown title refused');
  eq(M.addEntry(s, { t: 'wd:Q1', d: 'yesterday' }, 1), null, 'entry with bad date refused');
  // Upsert keeps user fields and fills metadata.
  M.setRating(s, 'wd:Q9', 3, 3003);
  M.upsertTitle(s, { id: 'wd:Q9', k: 'm', n: 'Past Lives', rt: 106, im: 'tt13238346' }, 3004);
  eq([s.t['wd:Q9'].r, s.t['wd:Q9'].rt, s.t['wd:Q9'].y], [3, 106, 2023], 'upsert merges metadata, keeps rating');
  // findTitle
  eq(M.findTitle(s, 'm', 'arrival', 2016).id, 'wd:Q1', 'find by folded name + year');
  eq(M.findTitle(s, 'm', 'Arrival', 0).id, 'wd:Q1', 'find by name when unique');
  eq(M.findTitle(s, 'm', 'Arrival', 1999), null, 'year mismatch');
  eq(M.findTitle(s, 'b', 'Arrival', 2016), null, 'kind mismatch');
  eq(M.findTitle(s, 'm', 'Whatever', 0, 'tt2543164').id, 'wd:Q1', 'find by IMDb id');
  // Remove title: entries, list items and pins go too.
  var L = M.makeList(s, { nm: 'Sci-fi', it: ['wd:Q1', 'wd:Q4'] }, 4000);
  M.setPins(s, 'top-m', ['wd:Q4', 'wd:Q1'], 4001);
  ok(M.removeTitle(s, 'wd:Q1', 4002), 'remove title');
  ok(!s.e.e1 && s.gone.e1 === 4002 && s.gone['wd:Q1'] === 4002, 'title + its entries tombstoned');
  eq(s.l[L.id].it, ['wd:Q4'], 'removed from lists');
  eq(s.pins['top-m'].ids, ['wd:Q4'], 'removed from pins');
});

// ---------------------------------------------------------------------------
section('top / worst N with tie-breaks', function () {
  var s = lib(), ix = M.index(s);
  // Films: Alien 10♥ (1 entry), Blade Runner 9♥ (2 entries), Arrival 9♥ (1), Heat 9 (1), Cats 1.
  var top = M.ranked(s, ix, 'm', 'top', 10).map(function (x) { return x.t.n; });
  eq(top, ['Alien', 'Blade Runner', 'Arrival', 'Heat', 'Cats'], 'top: rating, then liked, then more entries');
  var worst = M.ranked(s, ix, 'm', 'worst', 3).map(function (x) { return x.t.n; });
  eq(worst, ['Cats'], 'worst: four stars and up stay off it');
  // Worst tie-breaks: same rating → unliked first, then fewer entries, then most recent.
  var w = M.emptyState();
  [['P', 0, 1, '2026-02-01'], ['Q', 1, 1, '2026-03-01'], ['R', 0, 2, '2026-01-01'], ['S', 0, 1, '2026-04-01']].forEach(function (x) {
    M.upsertTitle(w, { id: 'x:' + x[0], k: 'm', n: x[0] }, 1);
    for (var i = 0; i < x[2]; i++) M.addEntry(w, { id: 'w' + x[0] + i, t: 'x:' + x[0], d: x[3], r: 4, lk: x[1] }, 2);
  });
  M.upsertTitle(w, { id: 'x:T', k: 'm', n: 'T' }, 1); M.addEntry(w, { id: 'wT', t: 'x:T', d: '2026-01-01', r: 7 }, 2);
  eq(M.ranked(w, M.index(w), 'm', 'worst', 10).map(function (x) { return x.t.n; }), ['S', 'P', 'R', 'Q', 'T'], 'worst: unliked, fewer entries, recent; 3.5★ still counts');
  eq(M.ranked(s, ix, 'm', 'top', 2).length, 2, 'N caps the list');
  // Same rating, same like, same count → most recently logged first, then title.
  var s2 = M.emptyState();
  ['B', 'A', 'C'].forEach(function (n, i) { M.upsertTitle(s2, { id: 'x:' + n, k: 'b', n: n }, 1); M.addEntry(s2, { id: 'q' + n, t: 'x:' + n, d: i === 2 ? '2026-05-01' : '2026-01-01', r: 8 }, 2); });
  eq(M.ranked(s2, M.index(s2), 'b', 'top', 5).map(function (x) { return x.t.n; }), ['C', 'A', 'B'], 'recent first, then A→Z');
  // Unrated titles never appear.
  M.upsertTitle(s2, { id: 'x:U', k: 'b', n: 'Unrated' }, 3);
  eq(M.ranked(s2, M.index(s2), 'b', 'top', 5).length, 3, 'unrated excluded');
  // A rating given without a log counts.
  M.setRating(s2, 'x:U', 1, 4);
  eq(M.ranked(s2, M.index(s2), 'b', 'worst', 1)[0].t.n, 'Unrated', 'rating without a log ranks');
  // Pins: pinned order first, auto fills the rest.
  M.setPins(s, 'top-m', ['wd:Q3', 'wd:Q2'], 10);
  var p = M.ranked(s, ix, 'm', 'top', 4);
  eq(p.map(function (x) { return x.t.n + (x.pinned ? '*' : ''); }), ['Cats*', 'Heat*', 'Alien', 'Blade Runner'], 'pins first');
  // togglePin on an unpinned item pins everything above it in place.
  M.setPins(s, 'top-m', [], 11);
  M.togglePin(s, ix, 'top-m', 'wd:Q1', 10, 12);
  eq(s.pins['top-m'].ids, ['wd:Q4', 'wd:Q5', 'wd:Q1'], 'pin in place');
  M.togglePin(s, ix, 'top-m', 'wd:Q5', 10, 13);
  eq(s.pins['top-m'].ids, ['wd:Q4', 'wd:Q1'], 'unpin');
  // Reorder via moveItem → setPins.
  var ids = M.ranked(s, ix, 'm', 'top', 5).map(function (x) { return x.t.id; });
  M.setPins(s, 'top-m', M.moveItem(ids, 4, 0), 14);
  eq(M.ranked(s, ix, 'm', 'top', 5)[0].t.n, 'Cats', 'manual reorder');
  eq(M.moveItem(['a', 'b', 'c'], 0, 9), ['b', 'c', 'a'], 'moveItem clamps');
  // Pins of another kind are ignored.
  M.setPins(s, 'top-b', ['wd:Q1'], 15);
  eq(M.ranked(s, ix, 'b', 'top', 5).map(function (x) { return x.t.k; }), ['b', 'b'], 'wrong-kind pin ignored');
});

// ---------------------------------------------------------------------------
section('custom lists + watchlist + pick', function () {
  var s = lib();
  var L = M.makeList(s, { nm: 'Comfort rewatches', rk: 1 }, 10);
  ok(L && L.rk === 1, 'make ranked list');
  eq(M.listToggle(s, L.id, 'wd:Q4', 11), true, 'add to list');
  eq(M.listToggle(s, L.id, 'wd:Q5', 12), true, 'add second');
  eq(M.listToggle(s, L.id, 'wd:Q4', 13), false, 'toggle removes');
  eq(s.l[L.id].it, ['wd:Q5'], 'list items');
  eq(M.makeList(s, { nm: '  ' }, 1), null, 'list needs a name');
  ['wd:Q2', 'wd:Q3', 'ol:OL2W'].forEach(function (id, i) { M.setWatch(s, id, true, [1, 3, 2][i], '2026-0' + (i + 1) + '-01', 20 + i); });
  M.upsertTitle(s, { id: 'wd:Q7', k: 'm', n: 'Short One', rt: 85, g: ['Comedy'] }, 30);
  M.setWatch(s, 'wd:Q7', true, 2, '2026-06-01', 31);
  eq(M.watchlist(s, 'm', 'priority').map(function (t) { return t.n; }), ['Heat', 'Short One', 'Cats'], 'priority sort');
  eq(M.watchlist(s, 'm', 'added').map(function (t) { return t.n; }), ['Short One', 'Cats', 'Heat'], 'added sort');
  eq(M.watchlist(s, '', 'title').length, 4, 'all kinds');
  eq(M.pickFilter(s, { kind: 'm', maxMin: 120 }).map(function (t) { return t.n; }), ['Short One', 'Cats'], 'runtime filter');
  eq(M.pickFilter(s, { high: true }).map(function (t) { return t.n; }), ['Heat'], 'high priority filter');
  eq(M.pickFilter(s, { genre: 'comedy' }).map(function (t) { return t.n; }), ['Short One'], 'genre filter');
  // Weighted: weights Heat 3, Short One 2, Cats 1 (total 6).
  eq(M.pick(s, { kind: 'm' }, function () { return 0; }).n, 'Heat', 'pick low end');
  eq(M.pick(s, { kind: 'm' }, function () { return 0.6; }).n, 'Short One', 'pick middle (3.6 of 6)');
  eq(M.pick(s, { kind: 'm' }, function () { return 0.99; }).n, 'Cats', 'pick top end');
  eq(M.pick(s, { kind: 'm', not: ['wd:Q2', 'wd:Q7'] }, function () { return 0; }).n, 'Cats', 'pick skips recent picks');
  eq(M.pick(s, { kind: 'm', not: ['wd:Q2', 'wd:Q7', 'wd:Q3'] }, function () { return 0; }).n, 'Heat', 'all excluded → start over');
  eq(M.pick(s, { kind: 'g' }, Math.random), null, 'nothing to pick');
});

// ---------------------------------------------------------------------------
section('tv progress', function () {
  var s = lib(), id = 'tv:44933', t = s.t[id];
  eq(M.tvTotal(t), 19, 'total episodes');
  eq(M.tvNext(t), { s: 1, e: 1 }, 'next from scratch');
  M.setTv(s, id, 1, 9, 10);
  t = s.t[id];
  eq([M.tvWatched(t), t.st], [9, 'p'], 'watched through S1E9, in progress');
  eq(M.tvNext(t), { s: 2, e: 1 }, 'season rolls over');
  M.setTv(s, id, 2, 50, 11);
  t = s.t[id];
  eq([t.pe, M.tvWatched(t), t.st, M.tvNext(t)], [10, 19, 'd', null], 'clamped to season length, done');
  M.setTv(s, id, 0, 0, 12);
  eq([s.t[id].ps, s.t[id].pe], [undefined, undefined], 'reset');
  M.upsertTitle(s, { id: 'tv:1', k: 't', n: 'Unknown Seasons' }, 13);
  M.setTv(s, 'tv:1', 3, 4, 14);
  eq(M.tvNext(s.t['tv:1']), { s: 3, e: 5 }, 'next without episode counts');
  eq(M.epLabel(2, 3), 'S2 E3', 'ep label');
});

// ---------------------------------------------------------------------------
section('stats aggregation', function () {
  var s = lib(), ix = M.index(s);
  var st = M.stats(s, ix, '2026', '');
  eq(st.count, 8, '2026 entries (all kinds)');
  eq(st.titles, 7, 'unique titles');
  eq(st.byKind, { m: 5, t: 1, b: 2, g: 0 }, 'by kind');
  eq(st.minutes, 116 + 170 + 110 + 117 * 2 + 49 * 3, 'minutes: films + TV episodes × runtime');
  eq(st.hours, Math.round((116 + 170 + 110 + 234 + 147) / 6) / 10, 'hours');
  eq(st.pages, 496 + 412, 'pages read');
  eq(st.hist, [1, 0, 0, 0, 0, 1, 0, 1, 4, 1], 'rating histogram (½ … 5)');
  eq(st.avg, Math.round((9 + 9 + 1 + 9 + 9 + 8 + 10 + 6) / 8 / 2 * 100) / 100, 'average stars');
  eq(st.months.slice(0, 4), [4, 2, 2, 0], 'by month');
  eq(st.bestMonth, 0, 'busiest month');
  eq(st.decades, { 1960: 1, 1980: 2, 1990: 1, 2010: 2, 2020: 2 }, 'by release decade');
  eq(st.genres[0], ['Science fiction', 4], 'top genre (counted per entry)');
  eq(st.people[0], ['Ridley Scott', 2], 'top director/author (TV networks excluded)');
  ok(!st.people.some(function (p) { return p[0] === 'Apple TV'; }), 'no networks in people');
  eq([st.liked, st.rewatch, st.reviews], [2, 1, 1], 'liked / rewatch / reviews');
  eq(st.first.id, 'e1', 'first entry of the year');
  eq(st.last.id, 'e6', 'last entry');
  var fm = M.stats(s, ix, '', 'm');
  eq([fm.count, fm.years['2025'], fm.years['2026']], [6, 1, 5], 'all-time films by year');
  var none = M.stats(s, ix, '1990', '');
  eq([none.count, none.avg, none.first, none.bestMonth], [0, 0, null, -1], 'empty year');
});

section('streaks', function () {
  var r = M.streaks(['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-05', '2026-01-06'], '2026-01-07', 1);
  eq([r.cur, r.best, r.bestFrom, r.bestTo], [2, 3, '2026-01-01', '2026-01-03'], 'alive through yesterday');
  r = M.streaks(['2026-01-01', '2026-01-02'], '2026-01-05', 1);
  eq(r.cur, 0, 'broken streak');
  r = M.streaks(['2026-01-04', '2026-01-04', '2026-01-05'], '2026-01-05', 1);
  eq([r.cur, r.best, r.days], [2, 2, 2], 'duplicate days count once; today counts');
  r = M.streaks(['2025-12-31', '2026-01-01'], '2026-01-02', 1);
  eq(r.cur, 2, 'streak across new year');
  r = M.streaks(['2026-02-28', '2026-03-01'], null, 1);
  eq(r.best, 2, 'streak across month end');
  // Weeks (Monday starts): Dec 1, Dec 8, Dec 15 2025 weeks, then a gap.
  r = M.streaks(['2025-12-02', '2025-12-10', '2025-12-21', '2026-01-08'], '2026-01-09', 1);
  eq([r.wBest, r.wCur], [3, 1], 'weekly streaks');
  eq(M.streaks([], '2026-01-01').best, 0, 'no entries');
});

section('goal + year review', function () {
  var s = lib(), ix = M.index(s);
  M.setGoal(s, 2026, 'm', 50, 100);
  M.setGoal(s, 2026, '', 100, 101);
  var g = M.goal(s, ix, '2026', 'm', '2026-07-02');
  eq([g.target, g.done, g.left], [50, 5, 45], 'film goal');
  eq(g.expected, Math.round(50 * 183 / 365 * 10) / 10, 'expected by day 183');
  ok(g.ahead < 0, 'behind pace');
  eq(M.goal(s, ix, '2026', '', null).target, 100, 'all-kinds goal');
  M.setGoal(s, 2026, 'm', 0, 102);
  eq(M.goal(s, ix, '2026', 'm', null).target, 0, 'goal cleared');
  var rv = M.yearReview(s, ix, '2026', 'm', '2026-12-08');
  eq(rv.best.map(function (t) { return t.n; }).slice(0, 3), ['Blade Runner', 'Arrival', 'Heat'], 'year favorites (Alien logged in 2025)');
  eq(rv.fresh, 4, 'first-time watches this year');
  eq(rv.stats.count, 5, 'year count');
});

// ---------------------------------------------------------------------------
section('merge', function () {
  var base = lib();
  var a = M.normalize(M.serialize(base), 5000), b = M.normalize(M.serialize(base), 5000);
  // Device A rates Heat + adds a title; device B deletes Cats and logs Dune again.
  M.setRating(a, 'wd:Q2', 6, 6000);
  M.upsertTitle(a, { id: 'wd:Q8', k: 'm', n: 'Paris, Texas', y: 1984 }, 6001);
  M.removeTitle(b, 'wd:Q3', 6002);
  M.addEntry(b, { id: 'eB', t: 'ol:OL2W', d: '2026-03-01', r: 8 }, 6003);
  var m1 = M.merge(a, b), m2 = M.merge(b, a);
  ok(M.same(m1, m2), 'merge is symmetric when stamps differ');
  eq(m1.t['wd:Q2'].r, 6, 'A’s rating kept');
  ok(!!m1.t['wd:Q8'], 'A’s new title kept');
  ok(!m1.t['wd:Q3'] && !m1.e.e3, 'B’s delete wins (title + entries)');
  ok(!!m1.e.eB, 'B’s new entry kept');
  eq(m1.t['ol:OL2W'].r, 8, 'title rating from B’s newer log');
  // A stale copy that still has the deleted title doesn't resurrect it.
  var stale = M.normalize(M.serialize(base), 5000);
  ok(!M.merge(m1, stale).t['wd:Q3'], 'tombstone beats older copy');
  // An edit newer than the delete wins over the tombstone.
  var c = M.normalize(M.serialize(base), 5000);
  M.setRating(c, 'wd:Q3', 2, 7000);
  ok(!!M.merge(m1, c).t['wd:Q3'], 'edit after delete resurrects');
  // Equal stamps: remote wins.
  var x = M.normalize(M.serialize(base), 5000), y = M.normalize(M.serialize(base), 5000);
  x.t['wd:Q1'].n = 'Local'; y.t['wd:Q1'].n = 'Remote';
  eq(M.merge(x, y).t['wd:Q1'].n, 'Remote', 'tie → remote');
  // Pins + cfg: newest wins.
  M.setPins(a, 'top-m', ['wd:Q2'], 8000);
  M.setGoal(b, 2026, 'b', 30, 8001);
  var m3 = M.merge(a, b);
  eq([m3.pins['top-m'].ids, m3.cfg.goal['2026'].b], [['wd:Q2'], 30], 'pins + goals merged');
  // Merging an idempotent copy changes nothing.
  ok(M.same(M.merge(m3, m3), m3), 'merge with itself');
});

section('normalize + serialize', function () {
  var s = lib();
  var ser = M.serialize(s);
  ok(Array.isArray(ser.t) && Array.isArray(ser.e), 'arrays in the blob');
  ok(M.same(M.normalize(JSON.parse(JSON.stringify(ser)), 2000), s), 'round trip');
  var junk = M.normalize({ t: [{ id: 'bad id', n: 'x' }, { id: 'x:1', n: '' }, { id: 'x:2', k: 'zz', n: ' A  b ', r: 99, wa: 'no', eps: 'x', qt: [['q', 12], 'two', {}] }, 5],
    e: [{ id: 'e1', t: 'x:missing', d: '2026-01-01' }, { id: 'e2', t: 'x:2', d: '2026-13-01' }, { id: 'e3', t: 'x:2', d: '2026-01-01', r: -1, n: 1, tg: 'a, b' }],
    gone: { 'x:old': 1, 'x:new': 99999999 } }, 100000000);
  eq(Object.keys(junk.t), ['x:2'], 'bad titles dropped');
  eq(junk.t['x:2'], { id: 'x:2', k: 'm', n: 'A b', c: 0, u: 0, r: 10, qt: [['q', '12'], ['two']] }, 'title fields cleaned');
  eq(Object.keys(junk.e), ['e3'], 'orphan / bad-date entries dropped');
  eq(junk.e.e3.tg, ['a', 'b'], 'tags from a string');
  eq(Object.keys(junk.gone), ['x:new'], 'old tombstones pruned');
  eq(M.normalize(null, 1).v, 1, 'null → empty state');
  eq(M.normalize('nope', 1).t, {}, 'string → empty state');
  var gone = M.normalize({ t: [{ id: 'x:a', n: 'A', u: 5 }], gone: { 'x:a': 6 } }, 0);
  ok(!gone.t['x:a'], 'tombstoned title dropped on load');
  ok(M.syncBytes(s) > 500 && M.syncBytes(s) < 6000, 'sync size measured');
  var j = M.toJSON(s, '2026-12-08');
  ok(M.same(M.fromJSON(JSON.parse(JSON.stringify(j)), 1), s), 'JSON backup round trip');
  eq(M.fromJSON({ hello: 1 }, 1), null, 'foreign JSON refused');
});

// ---------------------------------------------------------------------------
section('csv parse + mapping', function () {
  var rows = M.parseCSV('﻿Name,Year,Rating,WatchedDate,Review\r\n"Heat",1995,4.5,2026-01-11,"Great ""shootout"", long"\n' +
    'Arrival,2016,5,2026-01-10,"Line one\nline two"\rCats,2019,0.5,,\n\n');
  eq(rows.length, 4, 'rows (blank lines skipped)');
  eq(rows[1], ['Heat', '1995', '4.5', '2026-01-11', 'Great "shootout", long'], 'quotes + escaped quotes');
  eq(rows[2][4], 'Line one\nline two', 'newline inside quotes');
  eq(rows[3], ['Cats', '2019', '0.5', '', ''], 'empty trailing fields');
  eq(M.parseCSV('a;b\n1;"x;y"'), [['a', 'b'], ['1', 'x;y']], 'semicolon delimiter');
  eq(M.parseCSV('a\tb\n1\t2'), [['a', 'b'], ['1', '2']], 'tab delimiter');
  var map = M.guessMapping(rows[0]);
  eq([map.name, map.year, map.rating, map.date, map.review, map.tags], [0, 1, 2, 3, 4, -1], 'generic columns mapped');
  var m2 = M.guessMapping(['Date', 'Title', 'Watched Date', 'Your Rating', 'Director', 'Const', 'Liked', 'Rewatch']);
  eq([m2.date, m2.name, m2.rating, m2.creator, m2.imdb, m2.liked, m2.rewatch], [2, 1, 3, 4, 5, 6, 7], 'watched date beats plain date; synonyms');
  eq(M.guessMapping(['Book Title', 'Author', 'My Rating', 'Date Read', 'Exclusive Shelf', 'ISBN13']).status, 4, 'shelf column');
  eq(M.kindFrom('TV Series'), 't', 'kind tv');
  eq(M.kindFrom('movie'), 'm', 'kind movie');
  eq(M.kindFrom('Book'), 'b', 'kind book');
  eq(M.kindFrom(''), '', 'kind blank');
  eq(M.toCSV([['a', 'b,c', 'say "hi"', '=SUM(A1)', '-x', '-3']]), 'a,"b,c","say ""hi""",\'=SUM(A1),\'-x,-3\r\n', 'csv quoting + formula guard');
});

section('csv import', function () {
  var s = M.emptyState();
  var rows = M.parseCSV('Name,Year,Rating,WatchedDate,Review,Liked\nHeat,1995,4.5,2026-01-11,Tense,Yes\nArrival,2016,5,2026-01-10,,\n' +
    'Arrival,2016,4,2026-06-01,Again,\nCats,2019,,,\nAlien,1979,4,,,\n,2000,3,2026-01-01,,');
  var map = M.guessMapping(rows[0]);
  var r = M.importRows(s, rows.slice(1), map, { kind: 'm', nowS: 50, today: '2026-12-08' });
  eq([r.titles, r.entries, r.watch, r.rated, r.skipped, r.dupes, r.scale], [4, 3, 1, 1, 1, 0, 5], 'import summary');
  var heat = M.findTitle(s, 'm', 'Heat', 1995);
  eq([heat.r, heat.lk], [9, 1], 'rating + like imported');
  eq(M.findTitle(s, 'm', 'Arrival', 2016).r, 8, 'title rating = latest entry');
  ok(!!M.findTitle(s, 'm', 'Cats', 2019).wa, 'undated unrated → watchlist');
  eq(M.findTitle(s, 'm', 'Alien', 1979).r, 8, 'undated rated → rated');
  // Re-import: nothing new.
  var again = M.importRows(s, rows.slice(1), map, { kind: 'm', nowS: 60, today: '2026-12-08' });
  eq([again.titles, again.entries, again.dupes], [0, 0, 4], 'idempotent re-import');
  // Same file on another device → same ids → merge has no duplicates.
  var s2 = M.emptyState();
  M.importRows(s2, rows.slice(1), map, { kind: 'm', nowS: 70, today: '2026-12-08' });
  var mg = M.merge(s, s2);
  eq([Object.keys(mg.t).length, Object.keys(mg.e).length], [4, 3], 'no duplicates across devices');
  // A 10-point scale and an IMDb column.
  var s3 = M.emptyState();
  var r3 = M.importRows(s3, [['Heat', '8', '2026-01-01', 'tt0113277'], ['Up', '10', '2026-01-02', '']], { name: 0, rating: 1, date: 2, imdb: 3 }, { kind: 'm', nowS: 1 });
  eq(r3.scale, 10, '10-point scale detected');
  eq(s3.t['im:tt0113277'].r, 8, 'id from IMDb, 8/10 → 4 stars');
  // Kind column + skip mode.
  var s4 = M.emptyState();
  var r4 = M.importRows(s4, [['Dune', 'Book', '4', ''], ['Severance', 'TV', '5', '2026-02-02']], { name: 0, kind: 1, rating: 2, date: 3 }, { noDate: 'skip', nowS: 1 });
  eq([r4.entries, r4.skipped, Object.keys(s4.t).map(function (k) { return s4.t[k].k; })], [1, 1, ['t']], 'kind column, skip undated');
});

section('csv round trip', function () {
  var s = lib(), ix = M.index(s);
  M.editEntry(s, 'e1', { sp: 'The ending', wh: 'Rialto', wi: 'Sam, Alex' }, 3000);
  ix = M.index(s);
  var csv = M.toCSV(M.diaryRows(s, ix, '', ''));
  var rows = M.parseCSV(csv);
  eq(rows[0], M.DIARY_COLS, 'header');
  eq(rows.length, 10, 'all entries exported');
  var map = M.guessMapping(rows[0]);
  var t = M.emptyState();
  var r = M.importRows(t, rows.slice(1), map, { nowS: 1 });
  eq([r.entries, r.titles], [9, 8], 'everything imported back');
  var tix = M.index(t);
  var sig = function (st, x) {
    return x.diary.map(function (e) { var ti = st.t[e.t]; return [e.d, ti.n, ti.y, ti.k, e.r || 0, e.lk || 0, e.rw || 0, e.rv || '', e.sp || '', (e.tg || []).join(','), e.wh || '', e.wi || '', e.ep || ''].join('|'); }).sort();
  };
  eq(sig(t, tix), sig(s, M.index(s)), 'entries survive the round trip');
  eq(t.t['im:tt2543164'] && t.t['im:tt2543164'].rt, 116, 'runtime + IMDb id kept');
  var wl = M.parseCSV(M.toCSV(M.watchRows(s, '')));
  eq(wl.length, 1, 'empty watchlist → header only');
  M.setWatch(s, 'wd:Q2', true, 1, '2026-01-01', 1);
  var w2 = M.parseCSV(M.toCSV(M.watchRows(s, '')));
  var t2 = M.emptyState();
  M.importRows(t2, w2.slice(1), M.guessMapping(w2[0]), { nowS: 1 });
  ok(!!M.findTitle(t2, 'm', 'Heat', 1995).wa, 'watchlist CSV re-imports to the watchlist');
});

// ---------------------------------------------------------------------------
section('markdown + insert plan + local search', function () {
  var s = lib(), ix = M.index(s);
  M.editEntry(s, 'e1', { sp: 'It is | nonlinear', wi: 'Sam', wh: 'home', rw: 1 }, 2000);
  var md = M.mdReview(s, s.e.e1);
  ok(md.indexOf('### Arrival (2016) ★★★★½ ♥') === 0, 'review heading');
  ok(md.indexOf('*Watched Jan 10, 2026 · rewatch · with Sam · at home*') > 0, 'review meta line');
  ok(md.indexOf('||It is | nonlinear||') > 0, 'spoiler wrapped');
  ok(/#sci-fi/.test(md), 'tags');
  var top = M.ranked(s, ix, 'm', 'top', 3).map(function (x) { return x.t; });
  var ml = M.mdList(s, ix, 'My Top 3 Films', top, true);
  eq(ml.split('\n').slice(0, 3), ['### My Top 3 Films', '', '1. **Alien (1979)** — Ridley Scott ★★★★★ ♥'], 'top list markdown');
  ok(M.mdList(s, ix, 'Empty', [], false).indexOf('*(empty)*') > 0, 'empty list');
  var yr = M.mdYear(s, ix, M.yearReview(s, ix, '2026', '', '2026-12-08'));
  ok(yr.indexOf('## 2026 in review') === 0 && yr.indexOf('8 entries') > 0 && /pages read/.test(yr), 'year in review markdown');
  ok(M.mdWatchlist(s, ix, 'b').indexOf('### Want to read') === 0, 'watchlist heading per kind');
  eq(M.insertPlan('', 10, 10, 'text above', null, 'B'), { from: 10, to: 10, insert: '\nB', cursor: 2 }, 'blank line plan');
  eq(M.insertPlan('hello', 0, 5, null, 'next', 'B'), { from: 5, to: 5, insert: '\n\nB\n', cursor: 3 }, 'after-line plan');
  eq(M.searchLocal(s, 'blade', '').map(function (t) { return t.n; }), ['Blade Runner'], 'local search prefix');
  eq(M.searchLocal(s, 'ridley', 'm').map(function (t) { return t.n; }), ['Alien', 'Blade Runner'], 'search by creator');
  eq(M.searchLocal(s, 'dune', 'm'), [], 'kind filter');
});

// ---------------------------------------------------------------------------
section('net: TVmaze', function () {
  var r = Net.tvSearch(FX.tvSearch);
  eq(r.length, 2, 'two shows');
  eq([r[0].id, r[0].n, r[0].y, r[0].im, r[0].rt, r[0].by, r[0].g], ['tv:44933', 'Severance', 2022, 'tt11280740', 49, ['Apple TV'], ['Drama', 'Science fiction', 'Mystery']], 'show fields');
  ok(/medium_portrait/.test(r[0].img), 'poster url');
  ok(r[0].ov.indexOf('<') < 0 && r[0].ov.indexOf('Mark Scout') === 0, 'summary stripped of html');
  eq(r[0].span, '2022–', 'running show span');
  eq(r[1].span, '2025', 'ended same-year span');
  eq(r[1].im, '', 'missing IMDb id');
  var d = Net.tvShow(FX.tvShow);
  eq(d.eps, [9, 10], 'episodes per season (unknown trailing season dropped)');
  eq(Net.tvSearch({}), [], 'bad shape → empty');
  eq(Net.tvShow(null), null, 'null show');
  ok(/^https:\/\/api\.tvmaze\.com\/search\/shows\?q=the%20bear$/.test(Net.url.tvSearch('the bear')), 'search url');
});

section('net: Open Library', function () {
  var r = Net.olSearch(FX.olSearch);
  eq(r.map(function (x) { return x.n; }), ['Project Hail Mary', 'The Martian / Artemis / Project Hail Mary'], 'summaries dropped, cover first');
  eq([r[0].id, r[0].y, r[0].by, r[0].pg, r[0].isbn], ['ol:OL21745884W', 2021, ['Andy Weir'], 496, '9781473582583'], 'book fields');
  eq(r[0].img, 'https://covers.openlibrary.org/b/id/11200092-M.jpg', 'cover url');
  eq(r[0].g, ['Science fiction'], 'subjects → clean genres');
  var b = Net.olIsbn(FX.olIsbn, '9780593135204');
  eq([b[0].id, b[0].n, b[0].y, b[0].pg, b[0].by, b[0].isbn], ['ol:OL30036715M', 'Project Hail Mary', 2021, 496, ['Andy Weir'], '9780593135204'], 'isbn lookup');
  ok(/12455001-M\.jpg$/.test(b[0].img), 'isbn cover');
  ok(/^https:/.test(b[0].url), 'https link');
  eq(Net.olIsbn({}, '9780593135204'), [], 'isbn miss');
  eq(Net.cleanIsbn('ISBN 978-0-593-13520-4'), '9780593135204', 'isbn-13 with prefix');
  eq(Net.cleanIsbn('0-441-17271-7'), '0441172717', 'isbn-10');
  eq(Net.cleanIsbn('9780593135205'), '', 'bad check digit');
  eq(Net.cleanIsbn('dune'), '', 'not an isbn');
});

section('net: Wikipedia + Wikidata + iTunes', function () {
  var r = Net.wpSearch(FX.wpSearch);
  eq(r.map(function (x) { return x.n + ' ' + x.y; }).slice(0, 5), ['Arrival 2016', 'The Arrival 1996', 'D.O.A. 1949', 'The Arrival 1991', 'Arrival II 1998'], 'ordered by search index; soundtrack + disambiguation dropped');
  ok(!r.some(function (x) { return /soundtrack/.test(x.ds); }), 'soundtrack dropped');
  eq([r[0].id, r[0].wd, r[0].by], ['wd:Q20382729', 'Q20382729', []], 'wikidata id');
  eq(r[1].by, ['David Twohy'], 'director from description');
  ok(/^https:\/\/upload\.wikimedia\.org\/.+Arrival%2C_Movie_Poster\.jpg/.test(r[0].img), 'poster thumbnail');
  eq(Net.filmTitle('Dune (2021 film)'), { n: 'Dune', y: 2021 }, 'film title with year');
  eq(Net.filmTitle('Heat (American film)'), { n: 'Heat', y: 0 }, 'film title qualifier');
  eq(Net.filmTitle('Heat'), { n: 'Heat', y: 0 }, 'plain title');
  eq(Net.directorFrom('2019 film directed by Bong Joon-ho'), ['Bong Joon-ho'], 'directed by');
  eq(Net.directorFrom('1999 film by Lana and Lilly Wachowski'), ['Lana', 'Lilly Wachowski'], 'and splits');
  var sum = Net.wpSummary({ type: 'standard', title: 'Arrival (film)', description: '2016 film by Denis Villeneuve', wikibase_item: 'Q20382729', pageid: 43991244,
    titles: { canonical: 'Arrival_(film)' }, thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/en/d/df/Arrival%2C_Movie_Poster.jpg' } });
  eq([sum.id, sum.n, sum.y, sum.by], ['wd:Q20382729', 'Arrival', 2016, ['Denis Villeneuve']], 'page summary');
  eq(Net.wpSummary({ type: 'disambiguation', title: 'Arrival' }), null, 'disambiguation summary');
  var ts = Net.wpTitleSearch({ pages: [{ id: 1, key: 'Arrival', title: 'Arrival', description: 'Topics referred to by the same term' },
    { id: 2, key: 'Arrival_(film)', title: 'Arrival (film)', description: '2016 American science fiction drama film', thumbnail: null }] });
  eq(ts.map(function (x) { return x.id; }), ['wp:2'], 'REST title search keeps film pages');
  var wd = Net.wdSparql(FX.wdSparql);
  eq(wd, { im: 'tt2543164', y: 2016, rt: 116, by: ['Denis Villeneuve'], g: ['Drama', 'Science fiction', 'Mystery', 'Thriller'] }, 'sparql details');
  eq(Net.wdSparql({ results: { bindings: [] } }), null, 'no bindings');
  eq(Net.url.wdSparql('Q1; DROP'), '', 'qid validated before building a query');
  var it = Net.itSearch(FX.itSearch);
  eq(it.length, 1, 'only feature films');
  eq([it[0].id, it[0].n, it[0].y, it[0].rt, it[0].by, it[0].g], ['it:442828540', 'Ring of Fire (IMAX)', 2000, 38, ['George Casey'], ['Documentary']], 'itunes fields');
  ok(/\/600x600bb\.jpg$/.test(it[0].img), 'artwork scaled up');
  var mg = Net.mergeResults([[{ k: 'm', n: 'Heat', y: 1995, img: '', by: [] }], [{ k: 'm', n: 'HEAT', y: 1995, img: 'x', rt: 170, by: ['Michael Mann'] }, { k: 'm', n: 'Up', y: 2009 }]]);
  eq([mg.length, mg[0].img, mg[0].rt, mg[0].by], [2, 'x', 170, ['Michael Mann']], 'merge fills gaps');
  eq(Net.normGenre('Science-Fiction'), 'Science fiction', 'genre vocabulary');
  eq(Net.normGenre('nyt:hardcover-fiction=2021'), '', 'junk subject');
  eq(Net.imdbUrl('tt2543164'), 'https://www.imdb.com/title/tt2543164/', 'imdb link');
  eq(Net.imdbUrl('2543164'), '', 'bad imdb id');
  eq(Net.imdbSearchUrl('Past Lives', 2023, 'm'), 'https://www.imdb.com/find/?q=Past%20Lives%202023&s=tt&ttype=ft', 'imdb search');
  eq(Net.sourceUrl('tv:44933'), 'https://www.tvmaze.com/shows/44933', 'source link tv');
  eq(Net.sourceUrl('ol:OL21745884W'), 'https://openlibrary.org/works/OL21745884W', 'source link work');
  eq(Net.sourceName('wd:Q1'), 'Wikidata', 'source name');
  ok(/hastemplate%3A%22Infobox%20film%22/.test(Net.url.wpSearch('heat')), 'film-only search');
});

section('paste a list', function () {
  var L = M.parseList('- House of Dynamite\n* [ ] Knives out 3\n1. Secret Mall Apartment (2024)\n2) The Bear [TV]\n\n- 12 12 12\n' +
    'Blade Runner 2049\nSeverance S2\nThe Office (US)\nTV: Slow Horses\nThe King - 2019\nArrival (2016 film) ★★★★\n- house of dynamite\n- [Dune](https://x.y)\n---\n' +
    'Books:\nDune\n## Movies\n1917\nBorat (Cultural Learnings)\n');
  eq(L.map(function (x) { return [x.q, x.y, x.k]; }), [
    ['House of Dynamite', 0, ''], ['Knives out 3', 0, ''], ['Secret Mall Apartment', 2024, ''], ['The Bear', 0, 't'], ['12 12 12', 0, ''],
    ['Blade Runner 2049', 0, ''], ['Severance', 0, 't'], ['The Office', 0, ''], ['Slow Horses', 0, 't'], ['The King', 2019, ''], ['Arrival', 2016, 'm'],
    ['Dune', 0, ''], ['Dune', 0, 'b'], ['1917', 0, 'm'], ['Borat (Cultural Learnings)', 0, 'm'],
  ], 'list lines: bullets, numbering, checkboxes, years, kind tags, headings, duplicates');
  eq(M.parseList('').length, 0, 'empty paste');
  eq(M.parseList('Title\tNotes\tmore').map(function (x) { return x.q; }), ['Title'], 'spreadsheet rows: first cell');
  eq(M.parseList(new Array(400).join('x\n').split('\n').map(function (x, i) { return 'Film ' + i; }).join('\n')).length, M.BULK_MAX, 'capped');
});

section('bulk lookup: kind and match', function () {
  var film = function (n, y) { return { k: 'm', n: n, y: y }; };
  var show = function (n, y, w, ty) { return { k: 't', n: n, y: y, w: w, ty: ty || 'Scripted' }; };
  eq(Net.matchScore('House of Dynamite', 0, film('A House of Dynamite', 2025)), 3, 'leading article ignored');
  eq(Net.matchScore('cliff booth', 0, film('The Further Mis-Adventures of Cliff Booth', 2026)), 2, 'every word in the title');
  eq(Net.matchScore('Knives out 3', 0, film('Wake Up Dead Man', 2025)), 1, 'a source hit');
  eq(Net.matchScore('The King', 2019, film('The King', 2019)), 5, 'year match');
  eq(Net.matchScore('Shogun', 0, show('Shōgun', 2024, 100)), 3, 'accents folded');
  var rm = Net.rankCands('Running man', 0, [film('Dead Man Running', 2009), film('The Running Man', 1987), film('Running Man', 2013), film('The Running Man', 2025)], 'm');
  eq([rm[0].n, rm[0].y], ['The Running Man', 2025], 'same-title films: the most recent');
  eq(Net.rankCands('The Running Man', 1987, [film('The Running Man', 2025), film('The Running Man', 1987)], 'm')[0].y, 1987, 'a given year wins');
  var to = Net.rankCands('The Office', 0, [show('The Office', 2024, 87), show('The Office', 2005, 100), show('The Office', 2001, 95)], 't');
  eq(to[0].y, 2005, 'same-name shows: the most followed');
  var rk = function (q, m, t) { return { m: Net.rankCands(q, 0, m, 'm'), t: Net.rankCands(q, 0, t, 't'), fail: [] }; };
  var MT = ['m', 't'];
  eq(Net.decideKind(rk('Zootopia 2', [film('Zootopia 2', 2025)], []), MT, '', 'm'), { k: 'm', sure: true }, 'film only');
  eq(Net.decideKind(rk('Outlaw King', [film('Outlaw King', 2018)], [show('Street Outlaws: No Prep Kings', 2018, 70)]), MT, '', 'm'), { k: 'm', sure: true }, 'exact film over a loose show');
  eq(Net.decideKind(rk('Pluribus', [film('Plurality', 2000)], [show('Pluribus', 2025, 98)]), MT, '', 'm'), { k: 't', sure: true }, 'exact show over a loose film');
  eq(Net.decideKind(rk('Severance', [film('Severance', 2006)], [show('Severance', 2022, 100)]), MT, '', 'm').k, 't', 'a well-followed show beats a same-name film');
  eq(Net.decideKind(rk('Running man', [film('The Running Man', 2025)], [show('Running Man', 2010, 96, 'Variety')]), MT, '', 'm').k, 'm', 'a variety show does not');
  eq(Net.decideKind(rk('The Last Duel', [film('The Last Duel', 2021)], [show('The Last Duel', 2026, 36)]), MT, '', 't').k, 't', 'close call: the list’s usual kind');
  eq(Net.decideKind(rk('Severance', [film('Severance', 2006)], [show('Severance', 2022, 100)]), MT, 'm', 't').k, 'm', 'a hint on the line wins');
  eq(Net.decideKind({ m: [], t: [], fail: [] }, MT, '', 't'), { k: 't', sure: false }, 'nothing found: the usual kind');
  var f = rk('Zootopia 2', [], [show('Zootopia+', 2022, 80)]); f.fail = ['m'];
  eq(Net.decideKind(f, MT, '', 'm'), { k: 'm', sure: false }, 'film source down: not settled by the shows');
  f = rk('Running man', [], [show('Running Man', 2010, 96, 'Variety')]); f.fail = ['m'];
  eq(Net.decideKind(f, MT, '', 'm'), { k: 't', sure: false }, 'film source down, exact show: the show, unsettled');
  f = rk('Zootopia 2', [], []); f.fail = ['m'];
  eq(Net.decideKind(f, MT, '', 't'), { k: 'm', sure: false }, 'film source down, nothing else: film');
  eq(Net.decideKind(rk('x', [], []), ['b'], '', ''), { k: 'b', sure: true }, 'one kind asked for');
  eq(Net.tvSearch(FX.tvSearch)[0].w, 0, 'show weight read (absent in fixture)');
});

section('genres', function () {
  var ts = [{ g: ['Drama', 'Thriller'] }, { g: ['drama'] }, { g: ['Comedy', 'Drama', 'DRAMA'] }, {}, null];
  eq(M.genreCounts(ts), [['Drama', 3], ['Comedy', 1], ['Thriller', 1]], 'counted once per title, case folded, ties by name');
  ok(M.hasGenre({ g: ['Science fiction'] }, 'science-fiction'), 'genre match folds punctuation');
  ok(!M.hasGenre({ g: ['Drama'] }, 'Comedy'), 'other genre');
  ok(M.hasGenre({}, ''), 'no filter keeps everything');
});

if (fails) { console.error('mediadiary: ' + fails + ' of ' + checks + ' checks FAILED'); process.exit(1); }
console.log('mediadiary: ok — ' + checks + ' checks');
