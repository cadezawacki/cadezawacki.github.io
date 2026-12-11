/* Media Diary — metadata sources, loaded on the first search.
 *
 * Only keyless, CORS-enabled public APIs; nothing is scraped:
 *   • TV:    TVmaze (api.tvmaze.com) — search, show + seasons, posters, IMDb ids.
 *            Data CC BY-SA (tvmaze.com/api).
 *   • Books: Open Library (openlibrary.org search.json, api/books by ISBN,
 *            covers.openlibrary.org). Data CC0 / public domain.
 *   • Films: Wikipedia (MediaWiki action API: search restricted to film
 *            articles, with poster thumbnails, short descriptions and the
 *            Wikidata id; the REST title search + page summary as a fallback),
 *            Wikidata (SPARQL: IMDb id P345, release date P577, runtime P2047,
 *            directors P57, genres P136; CC0), and the iTunes Search API as a
 *            last resort (artwork scaled from 100 px up to 600 px).
 * IMDb has no public API: titles link out to imdb.com by id (from Wikidata or
 * TVmaze) or to an IMDb search for the title.
 *
 * Every response goes through a pure parser (unit-tested against fixtures in
 * mediadiary.test.js) into one result shape:
 *   { id, k, n, y, by: [..], g: [..], img, im, rt, pg, isbn, eps, ov, src, url, wd }
 */
(function () {
  'use strict';

  var Net = (function () {
    var TIMEOUT = 9000;
    var hasOwn = Object.prototype.hasOwnProperty;

    function str(v) { return v == null ? '' : String(v).replace(/\s+/g, ' ').trim(); }
    function yearOf(v) { var m = /(1[89]\d\d|20\d\d|21\d\d)/.exec(str(v)); return m ? +m[1] : 0; }
    function stripHtml(s) {
      return str(String(s || '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, '’')
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' '));
    }
    function uniq(arr, max) {
      var out = [], seen = {};
      for (var i = 0; i < arr.length && out.length < (max || 99); i++) {
        var s = str(arr[i]), k = s.toLowerCase();
        if (s && !seen[k]) { seen[k] = 1; out.push(s); }
      }
      return out;
    }
    function clip(s, n) { s = str(s); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; }

    // One vocabulary of genres across sources, so genre stats add up.
    var GENRE_MAP = [
      [/science.?fiction|sci.?fi|\bsf\b/, 'Science fiction'], [/fantasy/, 'Fantasy'], [/horror/, 'Horror'],
      [/myster|detective|whodunit/, 'Mystery'], [/thriller|suspense/, 'Thriller'], [/romance|romantic|love stor/, 'Romance'],
      [/historical fiction/, 'Historical fiction'], [/biograph|memoir|autobiograph/, 'Biography'], [/documentar/, 'Documentary'],
      [/animat|anime/, 'Animation'], [/comedy|comic novel|humou?r|satir/, 'Comedy'], [/crime|gangster|heist|noir/, 'Crime'],
      [/adventure/, 'Adventure'], [/action/, 'Action'], [/war\b|war film|military/, 'War'], [/western/, 'Western'],
      [/musical|music\b/, 'Music'], [/famil|children|juvenile/, 'Family'], [/young adult/, 'Young adult'],
      [/graphic novel|comics|manga/, 'Comics'], [/poetry/, 'Poetry'], [/philosoph/, 'Philosophy'], [/psycholog/, 'Psychology'],
      [/self.?help|personal development/, 'Self-help'], [/business|econom|management/, 'Business'], [/history|historical/, 'History'],
      [/politic/, 'Politics'], [/relig|spiritual|christian|theolog/, 'Religion'], [/travel/, 'Travel'], [/cook|food/, 'Food'],
      [/essay/, 'Essays'], [/short stor/, 'Short stories'], [/dystop/, 'Dystopian'], [/classic/, 'Classics'],
      [/sport/, 'Sport'], [/reality/, 'Reality'], [/legal|courtroom/, 'Legal'], [/medical/, 'Medical'], [/supernatural/, 'Supernatural'],
      [/drama|plays\b/, 'Drama'], [/science|physics|biology|astronom|mathemat/, 'Science'], [/nonfiction|non-fiction/, 'Nonfiction'],
    ];
    function normGenre(g) {
      var s = str(g).toLowerCase();
      if (!s || /based on|adaptation|^film$|^fiction$|accessible book|protected daisy|in library|nyt:|bestseller|reviewed|award/.test(s)) return '';
      for (var i = 0; i < GENRE_MAP.length; i++) if (GENRE_MAP[i][0].test(s)) return GENRE_MAP[i][1];
      return '';
    }
    function genres(list, max) {
      var out = list.map(normGenre).filter(Boolean);
      if (!out.length && list.some(function (x) { return /\bfiction\b/i.test(str(x)); })) out = ['Fiction'];
      return uniq(out, max || 4);
    }

    // ---- ISBN ---------------------------------------------------------------------------
    function cleanIsbn(q) {
      var s = str(q).replace(/^isbn(?:-1[03])?:?\s*/i, '').replace(/[\s-]/g, '').toUpperCase();
      return /^(\d{9}[\dX]|97[89]\d{10})$/.test(s) && isbnOk(s) ? s : '';
    }
    function isbnOk(s) {
      var i, sum = 0;
      if (s.length === 10) {
        for (i = 0; i < 10; i++) sum += (s[i] === 'X' ? 10 : +s[i]) * (10 - i);
        return sum % 11 === 0;
      }
      for (i = 0; i < 13; i++) sum += +s[i] * (i % 2 ? 3 : 1);
      return sum % 10 === 0;
    }

    // ---- link-outs -------------------------------------------------------------------------
    function imdbUrl(im) { return /^tt\d{5,10}$/.test(im || '') ? 'https://www.imdb.com/title/' + im + '/' : ''; }
    function imdbSearchUrl(name, year, kind) {
      return 'https://www.imdb.com/find/?q=' + encodeURIComponent(str(name) + (year ? ' ' + year : '')) + '&s=tt' + (kind === 't' ? '&ttype=tv' : kind === 'm' ? '&ttype=ft' : '');
    }
    // A title id → its page at the source.
    function sourceUrl(id, n) {
      var m = /^([a-z]+):(.+)$/.exec(id || '');
      if (!m) return '';
      if (m[1] === 'tv') return 'https://www.tvmaze.com/shows/' + m[2];
      if (m[1] === 'ol') return 'https://openlibrary.org/' + (/W$/.test(m[2]) ? 'works/' : 'books/') + m[2];
      if (m[1] === 'ib') return 'https://openlibrary.org/isbn/' + m[2];
      if (m[1] === 'wd') return 'https://www.wikidata.org/wiki/' + m[2];
      if (m[1] === 'wp') return 'https://en.wikipedia.org/?curid=' + m[2];
      if (m[1] === 'it') return 'https://itunes.apple.com/us/movie/id' + m[2];
      return '';
    }
    function sourceName(id) {
      var p = (/^([a-z]+):/.exec(id || '') || [])[1];
      return { tv: 'TVmaze', ol: 'Open Library', ib: 'Open Library', wd: 'Wikidata', wp: 'Wikipedia', it: 'iTunes' }[p] || '';
    }

    // ---- URL builders --------------------------------------------------------------------------
    var OL_FIELDS = 'key,title,author_name,first_publish_year,cover_i,isbn,number_of_pages_median,subject';
    var url = {
      tvSearch: function (q) { return 'https://api.tvmaze.com/search/shows?q=' + encodeURIComponent(q); },
      tvShow: function (id) { return 'https://api.tvmaze.com/shows/' + encodeURIComponent(id) + '?embed=seasons'; },
      tvLookupImdb: function (im) { return 'https://api.tvmaze.com/lookup/shows?imdb=' + encodeURIComponent(im); },
      olSearch: function (q) { return 'https://openlibrary.org/search.json?q=' + encodeURIComponent(q) + '&limit=12&fields=' + OL_FIELDS; },
      olIsbn: function (isbn) { return 'https://openlibrary.org/api/books?bibkeys=ISBN:' + isbn + '&format=json&jscmd=data'; },
      wpSearch: function (q) {
        return 'https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&generator=search&gsrnamespace=0&gsrlimit=12' +
          '&gsrsearch=' + encodeURIComponent(q + ' hastemplate:"Infobox film"') +
          '&prop=pageimages%7Cdescription%7Cpageprops&piprop=thumbnail&pithumbsize=342&pilicense=any&ppprop=wikibase_item';
      },
      wpTitleSearch: function (q) { return 'https://en.wikipedia.org/w/rest.php/v1/search/title?limit=12&q=' + encodeURIComponent(q); },
      wpSummary: function (key) { return 'https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(String(key).replace(/ /g, '_')); },
      wdSparql: function (qid) {
        if (!/^Q\d{1,12}$/.test(qid)) return '';
        var f = 'wd:' + qid;
        var q = 'SELECT (SAMPLE(?imdb) AS ?im) (MIN(?date) AS ?d) (MAX(?dur) AS ?rt) ' +
          '(GROUP_CONCAT(DISTINCT ?dirL; separator="|") AS ?dirs) (GROUP_CONCAT(DISTINCT ?genL; separator="|") AS ?gens) WHERE { ' +
          'OPTIONAL { ' + f + ' wdt:P345 ?imdb } OPTIONAL { ' + f + ' wdt:P577 ?date } OPTIONAL { ' + f + ' wdt:P2047 ?dur } ' +
          'OPTIONAL { ' + f + ' wdt:P57 ?dir . ?dir rdfs:label ?dirL FILTER(LANG(?dirL) = "en") } ' +
          'OPTIONAL { ' + f + ' wdt:P136 ?gen . ?gen rdfs:label ?genL FILTER(LANG(?genL) = "en") } }';
        return 'https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q);
      },
      itSearch: function (q) { return 'https://itunes.apple.com/search?media=movie&entity=movie&limit=12&term=' + encodeURIComponent(q); },
    };

    // ---- parsers ---------------------------------------------------------------------------------
    function tvResult(show) {
      if (!show || show.id == null || !show.name) return null;
      var img = show.image ? show.image.medium || show.image.original || '' : '';
      var net = show.network ? show.network.name : show.webChannel ? show.webChannel.name : '';
      var y = yearOf(show.premiered), y2 = yearOf(show.ended);
      return {
        id: 'tv:' + show.id, k: 't', n: str(show.name), y: y, by: net ? [str(net)] : [], g: genres(show.genres || []),
        img: img, im: show.externals && /^tt\d+$/.test(show.externals.imdb || '') ? show.externals.imdb : '',
        rt: +(show.averageRuntime || show.runtime) || 0, ov: clip(stripHtml(show.summary), 600), src: 'TVmaze', url: str(show.url),
        span: y ? y + (show.status === 'Ended' ? (y2 && y2 !== y ? '–' + y2 : '') : '–') : '', status: str(show.status),
      };
    }
    function tvSearch(json) {
      if (!Array.isArray(json)) return [];
      return json.map(function (x) { return tvResult(x && x.show); }).filter(Boolean);
    }
    function tvShow(json) {
      var r = tvResult(json);
      if (!r) return null;
      var seasons = json._embedded && Array.isArray(json._embedded.seasons) ? json._embedded.seasons : [];
      var eps = [];
      seasons.forEach(function (s) {
        var n = +s.number;
        if (n >= 1 && n <= 80) eps[n - 1] = +s.episodeOrder || 0;
      });
      for (var i = 0; i < eps.length; i++) if (eps[i] == null) eps[i] = 0;
      while (eps.length && !eps[eps.length - 1]) eps.pop();
      r.eps = eps;
      return r;
    }
    function olCover(id, size) { return id ? 'https://covers.openlibrary.org/b/id/' + id + '-' + (size || 'M') + '.jpg' : ''; }
    function pickIsbn(list) {
      if (!Array.isArray(list)) return '';
      for (var i = 0; i < list.length; i++) if (/^97[89]\d{10}$/.test(list[i])) return list[i];
      for (i = 0; i < list.length; i++) if (/^\d{9}[\dX]$/.test(list[i])) return list[i];
      return '';
    }
    function olSearch(json) {
      var docs = json && Array.isArray(json.docs) ? json.docs : [];
      var out = docs.map(function (d) {
        if (!d || !d.key || !d.title) return null;
        if (/^summary (of|and)\b|^(study guide|summary)\b/i.test(d.title)) return null;
        return {
          id: 'ol:' + String(d.key).replace(/^\/works\//, ''), k: 'b', n: str(d.title), y: +d.first_publish_year || 0,
          by: uniq(d.author_name || [], 3), g: genres(d.subject || [], 3), img: olCover(d.cover_i), pg: +d.number_of_pages_median || 0,
          isbn: pickIsbn(d.isbn), src: 'Open Library', url: 'https://openlibrary.org' + d.key,
        };
      }).filter(Boolean);
      // With a cover first (keeps the source's order otherwise).
      return out.filter(function (r) { return r.img; }).concat(out.filter(function (r) { return !r.img; }));
    }
    function olIsbn(json, isbn) {
      var d = json && json['ISBN:' + isbn];
      if (!d || !d.title) return [];
      return [{
        id: 'ol:' + String(d.key || '').split('/').pop(), k: 'b', n: str(d.title), y: yearOf(d.publish_date),
        by: uniq((d.authors || []).map(function (a) { return a && a.name; }), 3), g: genres((d.subjects || []).map(function (s) { return s && s.name; }), 3),
        img: d.cover ? d.cover.medium || d.cover.large || d.cover.small || '' : '', pg: +d.number_of_pages || 0, isbn: isbn,
        src: 'Open Library', url: str(d.url).replace(/^http:/, 'https:'),
      }];
    }
    // "Arrival (film)" → "Arrival"; "The Arrival (1996 film)" → "The Arrival", 1996.
    function filmTitle(t) {
      var m = /^(.*?)\s*\(([^()]*?)\b(?:film|movie)\)\s*$/i.exec(str(t));
      return m ? { n: m[1], y: yearOf(m[2]) } : { n: str(t), y: 0 };
    }
    function directorFrom(desc) {
      var m = /\b(?:film|movie|documentary)\s+(?:directed\s+|written and directed\s+)?by\s+(.+)$/i.exec(str(desc));
      return m ? uniq(m[1].split(/\s*(?:,|\band\b|&)\s*/), 3) : [];
    }
    var NOT_FILM = /\b(film series|soundtrack|album|song|single|franchise|character|festival|studio|company|awards?|actor|actress|filmmaker|director|producer|critic|disambiguation|topics referred|novel|video game|television series|tv series)\b/i;
    function wpPage(p, i) {
      if (!p || !p.title || /^list of /i.test(p.title)) return null;
      var desc = str(p.description);
      if (desc && NOT_FILM.test(desc) && !/\bfilm\b/i.test(desc.replace(NOT_FILM, ''))) return null;
      var ft = filmTitle(p.title), qid = p.pageprops && p.pageprops.wikibase_item || p.wikibase_item || '';
      var th = p.thumbnail ? p.thumbnail.source || p.thumbnail.url || '' : '';
      if (th && /^\/\//.test(th)) th = 'https:' + th;
      if (/\.svg(\.png)?(\?|$)/i.test(th) || /\/(\d{1,2})px-/.test(th)) th = '';     // logos and tiny icons aren't posters
      return {
        id: /^Q\d+$/.test(qid) ? 'wd:' + qid : 'wp:' + (p.pageid || p.id || p.title), k: 'm', n: ft.n, y: ft.y || yearOf(desc),
        by: directorFrom(desc), g: [], img: th, ds: desc, src: 'Wikipedia', wd: /^Q\d+$/.test(qid) ? qid : '', wp: str(p.key || p.title).replace(/ /g, '_'),
        url: 'https://en.wikipedia.org/wiki/' + encodeURIComponent(str(p.key || p.title).replace(/ /g, '_')), _i: p.index != null ? p.index : i,
      };
    }
    function wpSearch(json) {
      var pages = json && json.query && Array.isArray(json.query.pages) ? json.query.pages : [];
      return pages.map(wpPage).filter(Boolean).sort(function (a, b) { return a._i - b._i; }).map(function (r) { delete r._i; return r; });
    }
    // REST title search (fallback): descriptions but no posters for non-free images; keep film pages only.
    function wpTitleSearch(json) {
      var pages = json && Array.isArray(json.pages) ? json.pages : [];
      return pages.filter(function (p) { return p && (/\bfilm\b|\bmovie\b/i.test(p.description || '') || /\((?:[^()]*\s)?film\)$/i.test(p.title || '')); })
        .map(wpPage).filter(Boolean).map(function (r) { delete r._i; return r; });
    }
    function wpSummary(json) {
      if (!json || !json.title || json.type === 'disambiguation') return null;
      var r = wpPage({ title: json.title, description: json.description, wikibase_item: json.wikibase_item, pageid: json.pageid, key: json.titles && json.titles.canonical,
        thumbnail: json.thumbnail || json.originalimage }, 0);
      if (r) delete r._i;
      return r;
    }
    function cleanFilmGenre(g) { return str(g).replace(/\s+(film|movie)s?$/i, '').replace(/^film$/i, ''); }
    function wdSparql(json) {
      var b = json && json.results && Array.isArray(json.results.bindings) ? json.results.bindings[0] : null;
      if (!b) return null;
      var v = function (k) { return b[k] && b[k].value ? String(b[k].value) : ''; };
      var im = v('im');
      var gens = v('gens').split('|').map(cleanFilmGenre).filter(Boolean);
      return {
        im: /^tt\d{5,10}$/.test(im) ? im : '', y: yearOf(v('d')), rt: Math.round(+v('rt')) || 0,
        by: uniq(v('dirs').split('|'), 3), g: genres(gens, 4),
      };
    }
    function itSearch(json) {
      var res = json && Array.isArray(json.results) ? json.results : [];
      return res.filter(function (x) { return x && x.kind === 'feature-movie' && x.trackName && x.trackId; }).map(function (x) {
        return {
          id: 'it:' + x.trackId, k: 'm', n: str(x.trackName), y: yearOf(x.releaseDate), by: x.artistName && x.artistName !== 'Unknown' ? [str(x.artistName)] : [],
          g: genres([x.primaryGenreName || '']), img: str(x.artworkUrl100).replace(/\/\d+x\d+bb\.(jpg|png)$/, '/600x600bb.$1'),
          rt: x.trackTimeMillis ? Math.round(x.trackTimeMillis / 60000) : 0, ov: clip(x.longDescription || x.shortDescription, 600), src: 'iTunes', url: str(x.trackViewUrl),
        };
      });
    }
    // Several sources' films into one list: same name + year → one row (the first wins, gaps filled).
    function mergeResults(lists) {
      var out = [], at = {};
      lists.forEach(function (list) {
        (list || []).forEach(function (r) {
          var key = r.k + '|' + str(r.n).toLowerCase().replace(/[^a-z0-9]+/g, '') + '|' + (r.y || '');
          if (hasOwn.call(at, key)) {
            var o = out[at[key]];
            ['img', 'im', 'rt', 'pg'].forEach(function (f) { if (!o[f] && r[f]) o[f] = r[f]; });
            if ((!o.by || !o.by.length) && r.by && r.by.length) o.by = r.by;
            return;
          }
          at[key] = out.length;
          out.push(r);
        });
      });
      return out;
    }

    // ---- network (browser only) ------------------------------------------------------------------
    function getJSON(u, signal, ms) {
      if (typeof fetch !== 'function') return Promise.reject(new Error('offline'));
      var ctl = typeof AbortController === 'function' ? new AbortController() : null, timer = 0, onAbort = null;
      if (ctl) {
        timer = setTimeout(function () { ctl.abort(); }, ms || TIMEOUT);
        if (signal) {
          if (signal.aborted) ctl.abort();
          onAbort = function () { ctl.abort(); };
          signal.addEventListener('abort', onAbort);
        }
      }
      var done = function () { clearTimeout(timer); if (signal && onAbort) signal.removeEventListener('abort', onAbort); };
      return fetch(u, { signal: ctl ? ctl.signal : undefined, credentials: 'omit', cache: 'default', referrerPolicy: 'no-referrer' }).then(function (res) {
        if (!res.ok) { var e = new Error('HTTP ' + res.status); e.status = res.status; throw e; }
        return res.json();
      }).then(function (j) { done(); return j; }, function (e) { done(); throw e; });
    }
    function aborted(signal) { return !!(signal && signal.aborted); }

    // → Promise<{ results, ok: [source names], failed: [source names] }>
    function search(kind, q, signal) {
      q = str(q);
      var rep = { results: [], ok: [], failed: [] };
      if (!q) return Promise.resolve(rep);
      var run = function (name, u, parse) {
        return getJSON(u, signal).then(function (j) { rep.ok.push(name); return parse(j); }, function (e) {
          if (aborted(signal)) throw e;
          rep.failed.push(name); return null;
        });
      };
      if (kind === 't') {
        return run('TVmaze', url.tvSearch(q), tvSearch).then(function (r) { rep.results = r || []; return rep; });
      }
      if (kind === 'b') {
        var isbn = cleanIsbn(q);
        if (!isbn) return run('Open Library', url.olSearch(q), olSearch).then(function (r) { rep.results = r || []; return rep; });
        // An ISBN names one edition (its pages, cover); the work search adds the first-published year and subjects.
        return Promise.all([run('Open Library', url.olIsbn(isbn), function (j) { return olIsbn(j, isbn); }), run('Open Library', url.olSearch(isbn), olSearch)]).then(function (two) {
          var ed = two[0] || [], wk = two[1] || [];
          if (ed.length && wk.length) {
            var e = ed[0], w = wk[0];
            if (w.y && (!e.y || w.y < e.y)) e.y = w.y;
            if ((!e.g || !e.g.length) && w.g && w.g.length) e.g = w.g;
            if ((!e.by || !e.by.length) && w.by && w.by.length) e.by = w.by;
            if (!e.img && w.img) e.img = w.img;
            if (!e.pg && w.pg) e.pg = w.pg;
          }
          rep.ok = rep.ok.filter(function (x, i, a) { return a.indexOf(x) === i; });
          rep.failed = ed.length || wk.length ? [] : rep.failed.filter(function (x, i, a) { return a.indexOf(x) === i; });
          rep.results = ed.length ? ed : wk;
          return rep;
        });
      }
      // Films: Wikipedia (posters + descriptions + Wikidata ids); its REST title search if the action API is busy; iTunes to fill in.
      return run('Wikipedia', url.wpSearch(q), wpSearch).then(function (wp) {
        if (wp) return wp;
        return run('Wikipedia', url.wpTitleSearch(q), wpTitleSearch).then(function (hits) {
          if (!hits || !hits.length) return hits;
          return Promise.all(hits.slice(0, 6).map(function (h) {
            return getJSON(url.wpSummary(h.wp), signal).then(wpSummary, function () { return h; }).then(function (r) { return r || h; });
          }));
        });
      }).then(function (wp) {
        if (wp && wp.length >= 4) return [wp];
        return run('iTunes', url.itSearch(q), itSearch).then(function (it) { return [wp, it]; });
      }).then(function (lists) { rep.results = mergeResults(lists); return rep; });
    }
    // More detail for a picked result → Promise<fields to merge into the title> (never rejects on a source error).
    function details(r, signal) {
      if (!r) return Promise.resolve({});
      if (r.k === 't' && /^tv:\d+$/.test(r.id)) {
        return getJSON(url.tvShow(r.id.slice(3)), signal).then(function (j) {
          var d = tvShow(j);
          return d ? { eps: d.eps, img: d.img || r.img, im: d.im || r.im, rt: d.rt || r.rt, g: d.g.length ? d.g : r.g, by: d.by.length ? d.by : r.by } : {};
        }, function () { return {}; });
      }
      if (r.k === 'm' && (r.wd || /^wd:Q\d+$/.test(r.id))) {
        var qid = r.wd || r.id.slice(3);
        return getJSON(url.wdSparql(qid), signal, 12000).then(function (j) {
          var d = wdSparql(j);
          if (!d) return {};
          var out = {};
          if (d.im) out.im = d.im;
          if (d.rt) out.rt = d.rt;
          if (d.by.length) out.by = d.by;
          if (d.g.length) out.g = d.g;
          if (d.y && !r.y) out.y = d.y;
          return out;
        }, function () { return {}; });
      }
      return Promise.resolve({});
    }

    return {
      url: url, TIMEOUT: TIMEOUT,
      tvSearch: tvSearch, tvShow: tvShow, olSearch: olSearch, olIsbn: olIsbn, wpSearch: wpSearch, wpTitleSearch: wpTitleSearch, wpSummary: wpSummary,
      wdSparql: wdSparql, itSearch: itSearch, mergeResults: mergeResults,
      filmTitle: filmTitle, directorFrom: directorFrom, normGenre: normGenre, genres: genres, stripHtml: stripHtml,
      cleanIsbn: cleanIsbn, isbnOk: isbnOk, imdbUrl: imdbUrl, imdbSearchUrl: imdbSearchUrl, sourceUrl: sourceUrl, sourceName: sourceName,
      getJSON: getJSON, search: search, details: details,
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Net;
  if (typeof window !== 'undefined') window.__mediaDiaryNet = Net;
})();
