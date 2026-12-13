# worthyourtime

An original, static movie-discovery site for Indian cinema and films from Asia, Europe and the Americas. It offers two recommendation paths: match selected moods or find films whose mood profiles correlate with films you already like.

The site takes inspiration from the broad discovery flow described publicly by MovieDive. It does not copy MovieDive's code, wording, visual design, rating dataset or exact dimensions. WorthYourTime derives its own transparent mood estimates from TMDB genre metadata; these estimates are starting points, not human or AI assessments of a film.

## Run locally

From this folder, run:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000`. The included catalogue is labelled as sample data so the interface works before a live data token is configured.

## Live catalogue and sources

The included sample catalogue is illustrative: its ratings, certifications, summaries and popularity values are examples, not current TMDB data. The scheduled GitHub Actions workflow uses the official [TMDB API](https://developer.themoviedb.org/docs/getting-started) to refresh upcoming/recent releases and trending films. It checks Indian release markets and Telugu, Tamil, Malayalam, Kannada and Hindi original-language releases, plus selected markets in North America, Europe, Japan, China, Korea and Russia. TMDB supplies titles, summaries, genres, release dates, country certifications, ratings and poster paths.

This project does not scrape IMDb or Wikipedia. IMDb's publicly browsable site is not treated as an open movie-metadata API here. The workflow never embeds an API credential in browser JavaScript or the generated catalogue.

### Configure automatic updates

1. Create a TMDB account and request an API **Read Access Token** from its developer settings.
2. On GitHub, create an empty repository named `worthyourtime` under `weirdbrain`. Do not initialize it with a README, license or `.gitignore`; that avoids the unrelated-history push rejection you encountered earlier.
3. From this project folder, connect and push the local project:

   ```sh
   git init -b main
   git add .
   git commit -m "Initial WorthYourTime site"
   git remote add origin https://github.com/weirdbrain/worthyourtime.git
   git push -u origin main
   ```

4. In the repository, open **Settings → Secrets and variables → Actions → New repository secret**. Name it `TMDB_ACCESS_TOKEN` and paste the Read Access Token as its value. Do not commit the token to a file.
5. In **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/(root)`, and save. For free GitHub Pages, make the repository public. After deployment, the site URL will be `https://weirdbrain.github.io/worthyourtime/`.
6. Open **Actions → Refresh film catalogue** and run the workflow once with **Run workflow**. After that, it refreshes daily and commits updated `data/movies.json`; GitHub Pages republishes the site.

The update script uses only Python's standard library. If the API token is missing or TMDB rejects the request, the workflow reports an error instead of replacing the catalogue with a success-shaped empty file.

## Age labels and mood scores

The catalogue displays country-specific certifications when TMDB provides them. An Indian `A` certificate or equivalent strict 18+ certification is marked in red; other mature flags are labelled separately. Certification can vary by country, so check the local rating before watching. Explicit adult titles are not requested from TMDB.

Mood estimates are derived consistently from genre metadata. Matching ranks films by distance from selected mood targets; favourite-film matching uses Pearson correlation over those same profiles, with TMDB rating and vote count as light quality/confidence tie-breakers. This is a simple, explainable recommendation model, not a claim about a film's objective emotional effect.

## Attribution

Movie metadata and images are provided by TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB. Review TMDB's current [API documentation](https://developer.themoviedb.org/docs/getting-started) and [attribution requirements](https://developer.themoviedb.org/docs/attribution-requirements) before publishing.
