const LANGUAGE_NAMES = {
  te: "Telugu",
  hi: "Hindi",
  ta: "Tamil",
  ml: "Malayalam",
  kn: "Kannada",
  en: "English",
};
const LANGUAGE_ORDER = ["te", "hi", "ta", "ml", "kn"];

const catalogStatus = document.querySelector("#catalog-status");
const catalogUpdated = document.querySelector("#catalog-updated");
const tickerTrack = document.querySelector("#ticker-track");
const tickerToggle = document.querySelector("#ticker-toggle");
const searchInput = document.querySelector("#search-input");
const movieOptions = document.querySelector("#movie-options");
const languageFilter = document.querySelector("#language-filter");
const genreFilter = document.querySelector("#genre-filter");
const countryFilter = document.querySelector("#country-filter");
const searchButton = document.querySelector("#search-similar");
const searchStatus = document.querySelector("#search-status");
const selectedFilmContainer = document.querySelector("#selected-film");
const networkGroups = document.querySelector("#network-groups");
const networkShell = document.querySelector("#network-shell");
const networkLinks = document.querySelector("#network-links");

let movies = [];
let currentFilm = null;
let ratingsVerified = false;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function languageName(code) {
  return LANGUAGE_NAMES[code] || `${String(code || "Unknown").toUpperCase()} audio`;
}

function countryName(code) {
  return new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code;
}

function isIndianFilm(movie) {
  return (movie.production_countries || []).includes("IN");
}

function matchesFilters(movie) {
  const languageMatches = languageFilter.value === "all"
    || movie.original_language === languageFilter.value;
  const genreMatches = genreFilter.value === "all"
    || (movie.genres || []).some((genre) => genre.toLowerCase() === genreFilter.value);
  const countryMatches = countryFilter.value === "all"
    || (movie.production_countries || []).includes(countryFilter.value);
  return languageMatches && genreMatches && countryMatches;
}

function normalizedSet(values) {
  return new Set((values || []).map((value) => String(value).trim().toLowerCase()));
}

function overlap(left, right) {
  return [...left].filter((value) => right.has(value));
}

function jaccard(left, right) {
  if (!left.size || !right.size) {
    return 0;
  }
  const shared = overlap(left, right).length;
  return shared / (left.size + right.size - shared);
}

function ratingDistance(left, right) {
  if (!ratingsVerified) {
    return null;
  }
  const leftScore = left.peer_comparison?.balanced_percentile;
  const rightScore = right.peer_comparison?.balanced_percentile;
  if (!Number.isFinite(leftScore) || !Number.isFinite(rightScore)) {
    return null;
  }
  return Math.abs(leftScore - rightScore);
}

function connectionScore(selected, candidate) {
  const genreScore = jaccard(normalizedSet(selected.genres), normalizedSet(candidate.genres));
  const themeScore = jaccard(normalizedSet(selected.themes), normalizedSet(candidate.themes));
  const distance = ratingDistance(selected, candidate);
  if (distance === null) {
    return (genreScore + themeScore) / 2;
  }
  return (genreScore * 0.4) + (themeScore * 0.4) + ((1 - distance / 100) * 0.2);
}

function connectionReasons(selected, candidate) {
  const sharedGenres = overlap(
    normalizedSet(selected.genres),
    normalizedSet(candidate.genres),
  );
  const sharedThemes = overlap(
    normalizedSet(selected.themes),
    normalizedSet(candidate.themes),
  );
  return [
    ...sharedThemes.map((theme) => ({ label: theme, kind: "theme" })),
    ...sharedGenres.map((genre) => ({ label: genre, kind: "genre" })),
  ].slice(0, 4);
}

function verifiedSourceLink(movie) {
  try {
    const url = new URL(movie.source_url);
    if (url.protocol !== "https:" || url.hostname !== "en.wikipedia.org") {
      return "";
    }
    return `<a class="source-link" href="${escapeHtml(url.href)}" target="_blank" rel="noreferrer">Reference ↗</a>`;
  } catch {
    return "";
  }
}

function movieMeta(movie) {
  return `${movie.year} · ${languageName(movie.original_language)}`;
}

function renderTicker() {
  const featuredMovies = movies.filter((movie) => movie.featured);
  const cards = featuredMovies.map((movie) => `
    <button class="ticker-card" type="button" data-film-id="${escapeHtml(movie.id)}">
      <span class="ticker-card-language">${escapeHtml(languageName(movie.original_language))}</span>
      <span class="ticker-card-title">${escapeHtml(movie.title)}</span>
      <span class="ticker-card-year">${escapeHtml(movie.year)}</span>
    </button>
  `).join("");
  const repeatedTitles = featuredMovies.map((movie) => `
    <span class="ticker-card ticker-card-copy" aria-hidden="true">
      <span class="ticker-card-language">${escapeHtml(languageName(movie.original_language))}</span>
      <span class="ticker-card-title">${escapeHtml(movie.title)}</span>
      <span class="ticker-card-year">${escapeHtml(movie.year)}</span>
    </span>
  `).join("");
  tickerTrack.innerHTML = `${cards}${repeatedTitles}`;
}

function renderRoot(movie) {
  selectedFilmContainer.innerHTML = `
    <article class="selected-film-card">
      <p class="eyebrow">YOUR STARTING FILM</p>
      <h3>${escapeHtml(movie.title)}</h3>
      <p class="selected-film-meta">${escapeHtml(movieMeta(movie))}</p>
      <p class="selected-film-director">Directed by <strong>${escapeHtml(movie.director)}</strong></p>
      <div class="tag-list">
        ${(movie.genres || []).map((genre) => `<span class="movie-tag genre-tag">${escapeHtml(genre)}</span>`).join("")}
      </div>
      ${verifiedSourceLink(movie)}
    </article>
  `;
}

function renderFilmNode(movie, selected) {
  const reasons = connectionReasons(selected, movie);
  const reasonMarkup = reasons.length
    ? reasons.map(({ label, kind }) => `<span class="movie-tag ${kind}-tag">${escapeHtml(label)}</span>`).join("")
    : '<span class="connection-note">Same director</span>';
  const ratingGap = ratingDistance(selected, movie);
  const ratingMarkup = ratingGap === null
    ? ""
    : `<span class="rating-context">Peer comparison distance: ${Math.round(ratingGap)} percentile points</span>`;

  return `
    <article class="film-node">
      <button class="film-node-select" type="button" data-film-id="${escapeHtml(movie.id)}">
        <span class="film-node-title">${escapeHtml(movie.title)}</span>
        <span class="film-node-meta">${escapeHtml(movieMeta(movie))}</span>
        <span class="film-node-director">${escapeHtml(movie.director)}</span>
        <span class="tag-list">${reasonMarkup}</span>
        ${ratingMarkup}
      </button>
      ${verifiedSourceLink(movie)}
    </article>
  `;
}

function groupMarkup({ id, title, description, films, selected, emptyMessage }) {
  const nodes = films.length
    ? `<div class="network-nodes">${films.map((film) => renderFilmNode(film, selected)).join("")}</div>`
    : `<p class="network-empty">${escapeHtml(emptyMessage)}</p>`;

  return `
    <section class="network-group network-group-${escapeHtml(id)}" data-network-group>
      <div class="network-group-heading">
        <span class="group-index">${escapeHtml(id)}</span>
        <h3>${escapeHtml(title)}</h3>
        <p>${escapeHtml(description)}</p>
      </div>
      ${nodes}
    </section>
  `;
}

function orderedMatches(selected, predicate) {
  return movies
    .filter((movie) => movie.id !== selected.id && movie.director !== selected.director)
    .filter(predicate)
    .filter(matchesFilters)
    .map((movie) => ({
      movie,
      score: connectionScore(selected, movie),
      reasons: connectionReasons(selected, movie),
    }))
    .filter(({ score, reasons }) => score > 0 && reasons.length > 0)
    .sort((left, right) => right.score - left.score || left.movie.title.localeCompare(right.movie.title))
    .slice(0, 8)
    .map(({ movie }) => movie);
}

function renderNetwork(movie) {
  currentFilm = movie;
  renderRoot(movie);

  const directorFilms = movies
    .filter((candidate) => candidate.id !== movie.id && candidate.director === movie.director)
    .filter(matchesFilters)
    .sort((left, right) => left.year - right.year || left.title.localeCompare(right.title));
  const indianMatches = orderedMatches(movie, (candidate) => isIndianFilm(candidate));
  const internationalMatches = orderedMatches(
    movie,
    (candidate) => candidate.original_language === "en" && !isIndianFilm(candidate),
  );

  networkGroups.innerHTML = [
    groupMarkup({
      id: "01",
      title: `Other works by ${movie.director}`,
      description: "Titles by the same director in this curated set.",
      films: directorFilms,
      selected: movie,
      emptyMessage: "No other film by this director matches the selected filters in this starter set.",
    }),
    groupMarkup({
      id: "02",
      title: "Indian film connections",
      description: "Shared genres and story themes, across Indian languages.",
      films: indianMatches,
      selected: movie,
      emptyMessage: "No Indian title with matching filters and shared themes is in this starter set.",
    }),
    groupMarkup({
      id: "03",
      title: "International English-language",
      description: "English-language connections appear after Indian films.",
      films: internationalMatches,
      selected: movie,
      emptyMessage: "No English-language title with matching filters and shared themes is in this starter set.",
    }),
  ].join("");

  searchInput.value = movie.title;
  searchStatus.textContent = "";
  requestAnimationFrame(drawNetworkLinks);
}

function drawNetworkLinks() {
  if (!currentFilm || !networkShell || !networkLinks) {
    return;
  }

  const shellRect = networkShell.getBoundingClientRect();
  const rootRect = selectedFilmContainer.getBoundingClientRect();
  const width = Math.max(1, networkShell.scrollWidth);
  const height = Math.max(1, networkShell.scrollHeight);
  const rootX = rootRect.left - shellRect.left + rootRect.width / 2;
  const rootY = rootRect.bottom - shellRect.top;
  networkLinks.setAttribute("viewBox", `0 0 ${width} ${height}`);
  networkLinks.setAttribute("width", String(width));
  networkLinks.setAttribute("height", String(height));

  const paths = [...networkGroups.querySelectorAll("[data-network-group]")].map((group) => {
    const heading = group.querySelector(".network-group-heading");
    const targetRect = heading.getBoundingClientRect();
    const targetX = targetRect.left - shellRect.left + targetRect.width / 2;
    const targetY = targetRect.top - shellRect.top;
    const curve = Math.max(36, (targetY - rootY) * 0.45);
    return `<path d="M ${rootX} ${rootY} C ${rootX} ${rootY + curve}, ${targetX} ${targetY - curve}, ${targetX} ${targetY}"></path>`;
  });
  networkLinks.innerHTML = paths.join("");
}

function selectFilm(movie) {
  renderNetwork(movie);
}

function findFilm(query) {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  return movies.find((movie) => movie.title.toLocaleLowerCase() === normalizedQuery)
    || movies.find((movie) => movie.id === normalizedQuery);
}

function exploreSearch() {
  const movie = findFilm(searchInput.value);
  if (!movie) {
    searchStatus.textContent = "Choose a title from the suggestions or featured film strip.";
    return;
  }
  selectFilm(movie);
}

function validateCatalog(catalog) {
  if (!Array.isArray(catalog.movies) || !Array.isArray(catalog.featured_ids)) {
    throw new Error("The curated film file is missing its movie list or featured title list.");
  }

  const ids = new Set(catalog.movies.map((movie) => movie.id));
  if (ids.size !== catalog.movies.length || catalog.featured_ids.some((id) => !ids.has(id))) {
    throw new Error("The curated film file contains duplicate or missing film IDs.");
  }

  if (catalog.featured_ids.length !== 20) {
    throw new Error("The featured film set must contain exactly 20 titles.");
  }

  const featured = catalog.featured_ids.map((id) => catalog.movies.find((movie) => movie.id === id));
  const languageCounts = new Map();
  featured.forEach((movie) => {
    if (!movie || !isIndianFilm(movie)) {
      throw new Error("Every featured title must be an Indian film.");
    }
    languageCounts.set(movie.original_language, (languageCounts.get(movie.original_language) || 0) + 1);
  });
  if (LANGUAGE_ORDER.some((language) => languageCounts.get(language) !== 4)) {
    throw new Error("The featured set must have four titles in each of the five selected languages.");
  }

  return catalog;
}

function renderSearchOptions() {
  movieOptions.innerHTML = movies
    .map((movie) => `<option value="${escapeHtml(movie.title)}">${escapeHtml(movieMeta(movie))}</option>`)
    .join("");

  const languages = [...new Set(movies.map((movie) => movie.original_language))]
    .sort((left, right) => {
      const leftOrder = LANGUAGE_ORDER.includes(left) ? LANGUAGE_ORDER.indexOf(left) : LANGUAGE_ORDER.length;
      const rightOrder = LANGUAGE_ORDER.includes(right) ? LANGUAGE_ORDER.indexOf(right) : LANGUAGE_ORDER.length;
      return leftOrder - rightOrder || languageName(left).localeCompare(languageName(right));
    });
  languageFilter.innerHTML = `<option value="all">All languages</option>${languages
    .map((language) => `<option value="${escapeHtml(language)}">${escapeHtml(languageName(language))}</option>`)
    .join("")}`;

  const genres = [...new Set(movies.flatMap((movie) => movie.genres || []))]
    .sort((left, right) => left.localeCompare(right));
  genreFilter.innerHTML = `<option value="all">All genres</option>${genres
    .map((genre) => `<option value="${escapeHtml(genre.toLowerCase())}">${escapeHtml(genre)}</option>`)
    .join("")}`;

  const countries = [...new Set(movies.flatMap((movie) => movie.production_countries || []))]
    .sort((left, right) => countryName(left).localeCompare(countryName(right)));
  countryFilter.innerHTML = `<option value="all">All countries</option>${countries
    .map((country) => `<option value="${escapeHtml(country)}">${escapeHtml(countryName(country))}</option>`)
    .join("")}`;
}

async function loadCatalog() {
  try {
    const response = await fetch("./data/curated_films.json");
    if (!response.ok) {
      throw new Error(`Could not load curated film data (${response.status}).`);
    }
    const catalog = validateCatalog(await response.json());
    movies = catalog.movies;
    ratingsVerified = catalog.ratings_verified === true;

    const featuredCount = catalog.featured_ids.length;
    catalogStatus.textContent = `${featuredCount} curated Indian films · ${movies.length - featuredCount} supporting titles · not a ranking`;
    catalogUpdated.textContent = `Curated ${catalog.snapshot_date}`;
    renderTicker();
    renderSearchOptions();

    const initialFilm = movies.find((movie) => movie.id === "ee-nagaraniki-emaindi") || movies[0];
    if (!initialFilm) {
      throw new Error("The curated film file does not contain any titles to explore.");
    }
    selectFilm(initialFilm);
  } catch (error) {
    catalogStatus.textContent = "The curated film set could not be loaded.";
    searchStatus.textContent = error instanceof Error ? error.message : "An unexpected error occurred while loading films.";
    console.error("Could not load the curated film set.", error);
  }
}

searchButton.addEventListener("click", exploreSearch);
searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    exploreSearch();
  }
});
searchInput.addEventListener("input", () => {
  searchStatus.textContent = "";
});
for (const filter of [languageFilter, genreFilter, countryFilter]) {
  filter.addEventListener("change", () => {
    if (currentFilm) {
      renderNetwork(currentFilm);
    }
  });
}

document.addEventListener("click", (event) => {
  const filmButton = event.target.closest("[data-film-id]");
  if (!filmButton || !movies.length) {
    return;
  }
  const movie = movies.find((entry) => entry.id === filmButton.dataset.filmId);
  if (movie) {
    selectFilm(movie);
  }
});

tickerToggle.addEventListener("click", () => {
  const paused = tickerTrack.classList.toggle("is-paused");
  tickerToggle.setAttribute("aria-pressed", String(paused));
  tickerToggle.textContent = paused ? "Resume titles" : "Pause titles";
});

if ("ResizeObserver" in window) {
  new ResizeObserver(drawNetworkLinks).observe(networkShell);
} else {
  window.addEventListener("resize", drawNetworkLinks);
}
window.addEventListener("load", drawNetworkLinks);

loadCatalog();
