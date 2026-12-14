# WorthYourTime

WorthYourTime is a **static, curated film-discovery prototype** focused on Hindi, Telugu, Tamil, Malayalam and Kannada cinema, with a small set of international English-language matches.

The interface features a hand-picked set of 20 Indian films (four per language) and supporting titles for director and similarity connections. The ticker is editorial, not a ranking. Search results are shown as a connected graph: same-director works first, Indian genre/theme matches second, and international English-language matches third. Theme tags are editorial classifications.

The current catalogue does not contain audience ratings, certifications, popularity scores or generated synopses. Rating-based matching is intentionally unavailable while a permitted, verifiable ratings source is being confirmed. No film-data import or scheduled update is active.

## Data sources and reuse

- **IMDb datasets are not suitable for this public site.** IMDb's [official non-commercial dataset terms](https://help.imdb.com/article/imdb/general-information/can-i-use-imdb-data-in-my-software/G5JTRESSHJBBHTGX) restrict use to personal, non-commercial purposes and prohibit republishing or repurposing the data as an online/offline movie-information database.
- **Wikidata structured data is CC0.** It can supplement identifiers, original language, country, release year, genres and credited people, but coverage varies and it does not supply reliable audience ratings or full synopses. See [Wikidata licensing](https://www.wikidata.org/wiki/Wikidata:Licensing).
- **CBFC annual certification lists** can help verify Indian film certificates. They are published as year-specific documents on the [CBFC website](https://www.cbfcindia.gov.in/cbfcAdmin/), not as a complete audience-rating catalogue.
- **TMDB is on hold pending terms verification.** It may provide richer structured metadata, posters and global audience ratings, but its current rules for caching and bundling records into a public static site have not been verified. Do not add a TMDB token, run the old updater, or publish TMDB-sourced catalogue data until that review is complete.

### Additional candidate references

Additional regional publications suggested for future fact-checking include [Letterboxd](https://letterboxd.com/), [Bollywood Hungama](https://www.bollywoodhungama.com/), [Sacnilk](https://www.sacnilk.com/), [Filmibeat](https://www.filmibeat.com/), [123Telugu](https://www.123telugu.com/), [Idlebrain](https://www.idlebrain.com/), [Behindwoods](https://www.behindwoods.com/), [Vikatan](https://www.vikatan.com/), [Onmanorama](https://www.onmanorama.com/), [Mathrubhumi](https://www.mathrubhumi.com/), [Chitraloka](https://www.chitraloka.com/) and [Koimoi](https://www.koimoi.com/).

These are candidates for fact-checking and regional coverage, not blanket permission to copy or republish their data. Before importing from any provider, verify its specific terms, distinguish editorial reviews/box-office claims from structured film facts, and avoid copying reviews, plot summaries, images or audience ratings without permission. The current prototype uses linked reference pages for basic metadata and editorially assigned theme tags; it does not ingest material from these candidate sites.

## Comparison model

`scripts/build_peer_comparisons.py` implements the comparison calculation for a verified, dated catalogue. It refuses to score the illustrative sample. When a permitted catalogue is available, the site may show **global audience ratings as global**, not as a proxy for Indian audience opinion.

For each peer group, a movie's rating is shrunk toward that group's mean:

`adjusted = (votes × rating + 100 × peer_mean) / (votes + 100)`

The comparison prototype shows separate language-peer and genre-peer percentiles, with cohort sizes. Hindi, Telugu, Tamil, Malayalam and Kannada language groups use Indian-film peers; English-language groups are worldwide. Genre percentiles average the movie's qualifying genres (Indian peers for Indian-language films, worldwide peers for English). The balanced comparison is the mean of the language and genre percentiles. Cohorts with fewer than 20 rated films are omitted instead of presented as reliable.

Run the focused Python checks with:

```sh
python3 -m unittest discover -s tests -v
```

Language, production country, genre and CBFC certificate are independent metadata. The system will not infer a film's quality or emotional character from its language.

## Preview locally

From this folder, run:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000`. The page loads `data/curated_films.json`; it does not fetch live movie data.

## Project files

- `index.html`, `styles.css`, `app.js` — static ticker, search and film-connection graph.
- `data/curated_films.json` — editorial title, director, genre and theme metadata with reference links.
- `data/movies.json` — earlier illustrative catalogue, no longer loaded by the current interface.
- `scripts/update_catalog.py` — previous recent-release TMDB prototype; it is not connected to a workflow and should not be run for this historical archive.
