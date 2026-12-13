# WorthYourTime

WorthYourTime is being reshaped into a **static, historical film archive** with a planned snapshot cutoff of **14 December 2026**. It focuses on Hindi, Telugu, Tamil, Malayalam and Kannada cinema, alongside English-language films worldwide.

The current 16-title catalogue is illustrative UI data only. Its ratings, certificates, summaries and popularity values are not verified and must not be used to judge or compare films. The site hides sample ratings and certifications. No film-data import or scheduled update is active while source terms are being checked.

## Data sources and reuse

- **IMDb datasets are not suitable for this public site.** IMDb's [official non-commercial dataset terms](https://help.imdb.com/article/imdb/general-information/can-i-use-imdb-data-in-my-software/G5JTRESSHJBBHTGX) restrict use to personal, non-commercial purposes and prohibit republishing or repurposing the data as an online/offline movie-information database.
- **Wikidata structured data is CC0.** It can supplement identifiers, original language, country, release year, genres and credited people, but coverage varies and it does not supply reliable audience ratings or full synopses. See [Wikidata licensing](https://www.wikidata.org/wiki/Wikidata:Licensing).
- **CBFC annual certification lists** can help verify Indian film certificates. They are published as year-specific documents on the [CBFC website](https://www.cbfcindia.gov.in/cbfcAdmin/), not as a complete audience-rating catalogue.
- **TMDB is on hold pending terms verification.** It may provide richer structured metadata, posters and global audience ratings, but its current rules for caching and bundling records into a public static site have not been verified. Do not add a TMDB token, run the old updater, or publish TMDB-sourced catalogue data until that review is complete.

## Comparison model

`scripts/build_peer_comparisons.py` implements the comparison calculation for a verified, dated catalogue. It refuses to score the illustrative sample. When a permitted catalogue is available, the site will show **global audience ratings as global**, not as a proxy for Indian audience opinion.

For each peer group, a movie's rating is shrunk toward that group's mean:

`adjusted = (votes × rating + 100 × peer_mean) / (votes + 100)`

The site then shows separate language-peer and genre-peer percentiles, with cohort sizes. Hindi, Telugu, Tamil, Malayalam and Kannada language groups use Indian-film peers; English-language groups are worldwide. Genre percentiles average the movie's qualifying genres (Indian peers for Indian-language films, worldwide peers for English). The balanced comparison is the mean of the language and genre percentiles. Cohorts with fewer than 20 rated films are omitted instead of presented as reliable. Mood matching remains a separate, explainable content-based feature.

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

Open `http://localhost:8000`. The page will clearly identify the current entries as illustrative.

## Project files

- `index.html`, `styles.css`, `app.js` — static discovery interface.
- `data/movies.json` — illustrative catalogue; replace only after a source and its reuse terms are verified.
- `scripts/update_catalog.py` — previous recent-release TMDB prototype; it is not connected to a workflow and should not be run for this historical archive.
