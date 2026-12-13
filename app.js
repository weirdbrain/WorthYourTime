const GENRE_WEIGHTS = {
  "Action": { intense: 1.2, spectacular: 0.8, suspenseful: 0.4, family: -0.3 },
  "Adventure": { uplifting: 0.4, spectacular: 1.2, family: 0.3 },
  "Animation": { uplifting: 0.6, funny: 0.4, spectacular: 0.5, family: 1.2 },
  "Comedy": { uplifting: 0.8, funny: 2.8, family: 0.3 },
  "Crime": { intense: 0.4, thoughtful: 0.2, suspenseful: 0.5, family: -0.4 },
  "Documentary": { thoughtful: 1.7, spectacular: 0.2 },
  "Drama": { thoughtful: 0.9, romantic: 0.3 },
  "Family": { uplifting: 0.8, family: 2.7 },
  "Fantasy": { spectacular: 0.8, family: 0.2 },
  "History": { thoughtful: 0.9, spectacular: 0.3 },
  "Horror": { intense: 1.5, suspenseful: 1.3, family: -1.7 },
  "Music": { uplifting: 0.3, spectacular: 0.5 },
  "Mystery": { thoughtful: 0.5, suspenseful: 0.8 },
  "Romance": { uplifting: 0.2, romantic: 2.7 },
  "Science Fiction": { thoughtful: 0.7, spectacular: 0.8 },
  "Thriller": { intense: 1.1, suspenseful: 1.8, family: -0.3 },
  "War": { intense: 1.1, thoughtful: 0.4, family: -0.7 },
  "Western": { intense: 0.4, spectacular: 0.3 },
  "TV Movie": {},
};

const MOOD_KEYS = [
  "uplifting",
  "intense",
  "thoughtful",
  "romantic",
  "funny",
  "spectacular",
  "suspenseful",
  "family",
];
const REGION_GROUPS = {
  EU: [
    "AD", "AL", "AT", "BA", "BE", "BG", "BY", "CH", "CY", "CZ", "DE", "DK",
    "EE", "ES", "FI", "FR", "GB", "GR", "HR", "HU", "IE", "IS", "IT", "LI",
    "LT", "LU", "LV", "MC", "MD", "ME", "MK", "MT", "NL", "NO", "PL", "PT",
    "RO", "RS", "SE", "SI", "SK", "SM", "UA", "VA",
  ],
};
const KNOWN_LANGUAGES = new Set([
  "te", "ta", "ml", "kn", "hi", "en", "ja", "zh", "ko", "fr", "de", "es", "ru",
]);
const LANGUAGE_NAMES = {
  te: "Telugu",
  ta: "Tamil",
  ml: "Malayalam",
  kn: "Kannada",
  hi: "Hindi",
  en: "English",
  ja: "Japanese",
  zh: "Chinese",
  ko: "Korean",
  fr: "French",
  de: "German",
  es: "Spanish",
  ru: "Russian",
};
const MAX_RESULTS = 20;
const ARCHIVE_CUTOFF = "2026-12-14";

const resultsGrid = document.querySelector("#results-grid");
const resultsCount = document.querySelector("#results-count");
const resultsHeading = document.querySelector("#results-heading");
const emptyState = document.querySelector("#empty-state");
const errorState = document.querySelector("#error-state");
const catalogStatus = document.querySelector("#catalog-status");
const catalogUpdated = document.querySelector("#catalog-updated");
const favoriteFilmSelect = document.querySelector("#favorite-film");
const favoriteList = document.querySelector("#favorite-list");
const addFavoriteButton = document.querySelector("#add-favorite");

let movies = [];
let favorites = [];
let discoveryMode = "release";
let catalogSource = "sample";

function clamp(value) {
  return Math.max(0, Math.min(5, value));
}

function moodProfile(movie) {
  const profile = {
    uplifting: 1.2,
    intense: 0.8,
    thoughtful: 1.1,
    romantic: 0.5,
    funny: 0.6,
    spectacular: 0.7,
    suspenseful: 0.4,
    family: 1.1,
  };

  (movie.genres || []).forEach((genre) => {
    Object.entries(GENRE_WEIGHTS[genre] || {}).forEach(([mood, weight]) => {
      profile[mood] += weight;
    });
  });

  if (movie.adult) {
    profile.family -= 2;
  }

  Object.keys(profile).forEach((mood) => {
    profile[mood] = clamp(profile[mood]);
  });
  return profile;
}

function certificationLabels(movie) {
  const certifications = movie.certifications || {};
  return Object.values(certifications).flat().map((value) => String(value).trim().toUpperCase());
}

function maturityLabel(movie) {
  if (catalogSource === "sample") {
    return "";
  }
  const certifications = movie.certifications || {};
  const indiaRatings = (certifications.IN || []).map((value) => String(value).trim().toUpperCase());
  if (indiaRatings.includes("A")) {
    return "18+ · India";
  }

  const allRatings = certificationLabels(movie);
  if (allRatings.some((rating) => ["18", "18+", "R18+", "R-18"].includes(rating))) {
    return "18+";
  }
  if (allRatings.includes("NC-17")) {
    return "NC-17";
  }
  if (allRatings.includes("R") || movie.adult) {
    return "Mature";
  }
  return "";
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function formatDate(value) {
  if (!value) {
    return "Release date not listed";
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return "Release date not listed";
  }
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function releaseLabel(movie) {
  if (!movie.release_date || movie.release_date > ARCHIVE_CUTOFF) {
    return "";
  }
  const releaseDate = new Date(`${movie.release_date}T00:00:00Z`);
  const cutoffDate = new Date(`${ARCHIVE_CUTOFF}T00:00:00Z`);
  const daysSinceRelease = Math.floor((cutoffDate - releaseDate) / 86_400_000);
  if (daysSinceRelease >= 0 && daysSinceRelease <= 14) {
    return "Just released";
  }
  return "";
}

function countryName(code) {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code;
  } catch {
    return code;
  }
}

function languageName(code) {
  return LANGUAGE_NAMES[code] || (code ? `${code.toUpperCase()} audio` : "Language not listed");
}

function ordinalPercentile(value) {
  const percentile = Math.round(value);
  const finalTwoDigits = percentile % 100;
  const suffix = finalTwoDigits >= 11 && finalTwoDigits <= 13
    ? "th"
    : ({ 1: "st", 2: "nd", 3: "rd" }[percentile % 10] || "th");
  return `${percentile}${suffix}`;
}

function posterMarkup(movie) {
  const path = movie.poster_path;
  if (typeof path === "string" && /^\/[a-zA-Z0-9._-]+$/.test(path)) {
    const url = `https://image.tmdb.org/t/p/w342${path}`;
    return `<img class="poster-image" src="${url}" alt="Poster for ${escapeHtml(movie.title)}" loading="lazy">`;
  }
  const initials = escapeHtml((movie.title || "?").slice(0, 1).toUpperCase());
  return `<span class="poster-placeholder" aria-hidden="true">${initials}</span>`;
}

function movieCard(movie, score) {
  const maturity = maturityLabel(movie);
  const release = releaseLabel(movie);
  const rating = Number(movie.vote_average);
  const peerComparison = movie.peer_comparison;
  const countries = (movie.production_countries || []).slice(0, 2).map(countryName).join(" · ");
  const genres = (movie.genres || []).slice(0, 3);
  const scoreMarkup = Number.isFinite(score)
    ? `<span class="match-score">${Math.round(score)}% match</span>`
    : "";
  const ratingMarkup = catalogSource === "sample"
    ? '<span class="rating-chip rating-unrated">Example data</span>'
    : rating > 0
      ? `<span class="rating-chip"><span aria-hidden="true">★</span> ${rating.toFixed(1)}</span>`
      : '<span class="rating-chip rating-unrated">Not rated</span>';
  const maturityMarkup = maturity
    ? `<span class="badge badge-mature">${escapeHtml(maturity)}</span>`
    : "";
  const releaseMarkup = release
    ? `<span class="badge badge-release">${release}</span>`
    : "";
  const comparisonMarkup = peerComparison
    ? `<div class="peer-comparison"><span>Language peers: <strong>${ordinalPercentile(peerComparison.language_percentile)} percentile</strong> <small>(n=${peerComparison.language_cohort_size})</small></span><span>Genre peers: <strong>${ordinalPercentile(peerComparison.genre_percentile)} percentile</strong> <small>(avg across ${peerComparison.genre_count} genres; min n=${peerComparison.genre_cohort_size})</small></span></div>`
    : "";

  return `
    <article class="movie-card">
      <div class="poster-frame">
        ${posterMarkup(movie)}
        <div class="poster-badges">${maturityMarkup}${releaseMarkup}</div>
      </div>
      <div class="movie-info">
        <div class="movie-title-row">
          <h4>${escapeHtml(movie.title)}</h4>
          ${ratingMarkup}
        </div>
        <p class="movie-subtitle">${escapeHtml(movie.release_date?.slice(0, 4) || "Year n/a")} · ${escapeHtml(languageName(movie.original_language))}</p>
        <p class="movie-country">${escapeHtml(countries || "Country not listed")}</p>
        <p class="movie-overview">${escapeHtml(movie.overview || "No synopsis is available for this film yet.")}</p>
        <div class="genre-tags">${genres.map((genre) => `<span>${escapeHtml(genre)}</span>`).join("")}</div>
        ${comparisonMarkup}
        <div class="movie-footer">
          ${scoreMarkup}
          <span>${escapeHtml(formatDate(movie.release_date))}</span>
        </div>
      </div>
    </article>`;
}

function activeMoodTargets() {
  const enabled = new Set(
    [...document.querySelectorAll(".mood-use:checked")].map((input) => input.value),
  );
  const targets = {};
  document.querySelectorAll(".mood-range").forEach((input) => {
    if (enabled.has(input.dataset.mood)) {
      targets[input.dataset.mood] = Number(input.value);
    }
  });
  return targets;
}

function qualityScore(movie) {
  if (catalogSource === "sample") {
    return { rating: 0, confidence: 0 };
  }
  const comparison = movie.peer_comparison;
  const rating = Number(comparison?.balanced_percentile) || 0;
  const confidence = Number(comparison?.rating_confidence) || 0;
  return { rating, confidence };
}

function moodMatchScore(movie, targets) {
  const profile = moodProfile(movie);
  const dimensions = Object.keys(targets);
  const distance = Math.sqrt(
    dimensions.reduce((total, mood) => total + (profile[mood] - targets[mood]) ** 2, 0)
      / dimensions.length,
  );
  const fit = Math.max(0, 100 - distance * 20);
  const quality = qualityScore(movie);
  return fit * 0.84 + quality.rating * 0.12 + quality.confidence * 0.04;
}

function pearsonCorrelation(left, right) {
  const leftValues = MOOD_KEYS.map((mood) => left[mood]);
  const rightValues = MOOD_KEYS.map((mood) => right[mood]);
  const leftMean = leftValues.reduce((sum, value) => sum + value, 0) / leftValues.length;
  const rightMean = rightValues.reduce((sum, value) => sum + value, 0) / rightValues.length;
  let numerator = 0;
  let leftVariance = 0;
  let rightVariance = 0;

  leftValues.forEach((value, index) => {
    const leftDelta = value - leftMean;
    const rightDelta = rightValues[index] - rightMean;
    numerator += leftDelta * rightDelta;
    leftVariance += leftDelta ** 2;
    rightVariance += rightDelta ** 2;
  });

  const denominator = Math.sqrt(leftVariance * rightVariance);
  if (denominator < 1e-9) {
    const rootMeanSquareDifference = Math.sqrt(
      leftValues.reduce((sum, value, index) => sum + (value - rightValues[index]) ** 2, 0)
        / leftValues.length,
    );
    return 1 - rootMeanSquareDifference / 5;
  }
  return Math.max(-1, Math.min(1, numerator / denominator));
}

function similarMatchScore(movie, referenceMovies) {
  const candidateProfile = moodProfile(movie);
  const averageCorrelation = referenceMovies.reduce(
    (sum, reference) => sum + pearsonCorrelation(candidateProfile, moodProfile(reference)),
    0,
  ) / referenceMovies.length;
  const fit = (averageCorrelation + 1) * 50;
  const quality = qualityScore(movie);
  return fit * 0.84 + quality.rating * 0.12 + quality.confidence * 0.04;
}

function selectedRegionMatches(movie, selection) {
  if (selection === "all") {
    return true;
  }
  const countries = movie.production_countries || [];
  if (selection === "other") {
    const known = new Set(["IN", "US", "GB", ...REGION_GROUPS.EU, "JP", "CN", "KR", "RU"]);
    return countries.length > 0 && countries.every((country) => !known.has(country));
  }
  if (selection === "EU") {
    return countries.some((country) => REGION_GROUPS.EU.includes(country));
  }
  return countries.includes(selection);
}

function selectedLanguageMatches(movie, selection) {
  if (selection === "all") {
    return true;
  }
  if (selection === "other") {
    return movie.original_language && !KNOWN_LANGUAGES.has(movie.original_language);
  }
  return movie.original_language === selection;
}

function getFilteredMovies() {
  const query = document.querySelector("#search-input").value.trim().toLocaleLowerCase();
  const language = document.querySelector("#language-filter").value;
  const region = document.querySelector("#region-filter").value;
  const genre = document.querySelector("#genre-filter").value;
  const includeMature = document.querySelector("#mature-toggle").checked;

  return movies.filter((movie) => {
    if (!includeMature && maturityLabel(movie)) {
      return false;
    }
    if (!selectedLanguageMatches(movie, language) || !selectedRegionMatches(movie, region)) {
      return false;
    }
    if (genre !== "all" && !(movie.genres || []).includes(genre)) {
      return false;
    }
    if (movie.release_date && movie.release_date > ARCHIVE_CUTOFF) {
      return false;
    }
    if (!query) {
      return true;
    }
    const searchable = [
      movie.title,
      movie.original_title,
      movie.overview,
      ...(movie.genres || []),
      ...(movie.production_countries || []).map(countryName),
    ].join(" ").toLocaleLowerCase();
    return searchable.includes(query);
  });
}

function releaseOrder(left, right) {
  const leftDate = left.release_date ? new Date(`${left.release_date}T00:00:00Z`) : new Date(0);
  const rightDate = right.release_date ? new Date(`${right.release_date}T00:00:00Z`) : new Date(0);
  return rightDate - leftDate;
}

function sortMovies(list) {
  const sortBy = document.querySelector("#sort-filter").value;
  return list.sort((left, right) => {
    if (sortBy === "peer") {
      return (Number(right.peer_comparison?.balanced_percentile) || -1)
        - (Number(left.peer_comparison?.balanced_percentile) || -1);
    }
    if (sortBy === "rating") {
      return (Number(right.vote_average) || 0) - (Number(left.vote_average) || 0);
    }
    if (sortBy === "popularity") {
      return (Number(right.popularity) || 0) - (Number(left.popularity) || 0);
    }
    if (sortBy === "title") {
      return left.title.localeCompare(right.title);
    }
    return releaseOrder(left, right);
  });
}

function renderResults() {
  let filtered = getFilteredMovies();
  let scored = null;
  let heading = "Films to explore";

  if (discoveryMode === "mood") {
    const targets = activeMoodTargets();
    if (Object.keys(targets).length === 0) {
      resultsHeading.textContent = "Choose a mood";
      resultsCount.textContent = "Turn on at least one mood to get a match.";
      emptyState.textContent = "Select one or more mood dimensions, then choose “Match my mood”.";
      emptyState.hidden = false;
      resultsGrid.replaceChildren();
      return;
    }
    heading = "Your mood matches";
    scored = filtered.map((movie) => ({ movie, score: moodMatchScore(movie, targets) }))
      .sort((left, right) => right.score - left.score);
  } else if (discoveryMode === "similar") {
    const referenceMovies = favorites
      .map((favoriteId) => movies.find((movie) => movie.id === favoriteId))
      .filter(Boolean);
    if (referenceMovies.length === 0) {
      resultsHeading.textContent = "Add a favourite film";
      resultsCount.textContent = "Choose at least one film you love.";
      emptyState.textContent = "Add a favourite in the panel to find films with a similar mood profile.";
      emptyState.hidden = false;
      resultsGrid.replaceChildren();
      return;
    }
    const referenceIds = new Set(referenceMovies.map((movie) => movie.id));
    filtered = filtered.filter((movie) => !referenceIds.has(movie.id));
    heading = "Films with a similar feel";
    scored = filtered.map((movie) => ({
      movie,
      score: similarMatchScore(movie, referenceMovies),
    })).sort((left, right) => right.score - left.score);
  }

  resultsHeading.textContent = heading;
  emptyState.hidden = filtered.length > 0;
  if (filtered.length === 0) {
    emptyState.textContent = "No films match those filters yet. Try another language, country, or mood.";
  }

  if (scored) {
    const visible = scored.slice(0, MAX_RESULTS);
    resultsCount.textContent = `${visible.length} matches from ${filtered.length} films`;
    resultsGrid.innerHTML = visible.map(({ movie, score }) => movieCard(movie, score)).join("");
  } else {
    const sorted = sortMovies(filtered);
    const visible = sorted.slice(0, MAX_RESULTS);
    resultsCount.textContent = `${visible.length} of ${filtered.length} films`;
    resultsGrid.innerHTML = visible.map((movie) => movieCard(movie)).join("");
  }

  resultsGrid.querySelectorAll(".poster-image").forEach((image) => {
    image.addEventListener("error", () => image.remove(), { once: true });
  });
}

function populateFilters() {
  const genres = [...new Set(movies.flatMap((movie) => movie.genres || []))]
    .sort((left, right) => left.localeCompare(right));
  const genreFilter = document.querySelector("#genre-filter");
  genreFilter.innerHTML = '<option value="all">All genres</option>'
    + genres.map((genre) => `<option value="${escapeHtml(genre)}">${escapeHtml(genre)}</option>`).join("");

  const byTitle = [...movies].sort((left, right) => left.title.localeCompare(right.title));
  favoriteFilmSelect.innerHTML = '<option value="">Choose a film…</option>'
    + byTitle.map((movie) => (
      `<option value="${escapeHtml(movie.id)}">${escapeHtml(movie.title)} (${escapeHtml(movie.release_date?.slice(0, 4) || "n/a")})</option>`
    )).join("");
}

function renderFavorites() {
  favoriteList.innerHTML = favorites.map((favoriteId) => {
    const movie = movies.find((candidate) => candidate.id === favoriteId);
    if (!movie) {
      return "";
    }
    return `<span class="favorite-chip">${escapeHtml(movie.title)}<button type="button" data-remove-favorite="${escapeHtml(favoriteId)}" aria-label="Remove ${escapeHtml(movie.title)}">×</button></span>`;
  }).join("");
  addFavoriteButton.disabled = !favoriteFilmSelect.value
    || favorites.includes(favoriteFilmSelect.value)
    || favorites.length >= 3;
}

function setCatalogStatus(catalog) {
  catalogSource = catalog.source || "unknown";
  const sortFilter = document.querySelector("#sort-filter");
  sortFilter.querySelector('[value="rating"]').disabled = catalogSource === "sample";
  sortFilter.querySelector('[value="popularity"]').disabled = catalogSource === "sample";
  sortFilter.querySelector('[value="peer"]').disabled = !movies.some((movie) => movie.peer_comparison);
  document.querySelector("#mature-toggle").disabled = catalogSource === "sample";

  catalogStatus.textContent = catalogSource === "sample"
    ? "Illustrative sample only · verified film data is not loaded"
    : `${catalog.movie_count || movies.length} films · static archive`;

  const snapshotDate = catalog.snapshot_date || ARCHIVE_CUTOFF;
  catalogUpdated.textContent = catalogSource === "sample"
    ? "Planned snapshot: 14 Dec 2026"
    : `Snapshot through ${formatDate(snapshotDate)}`;
}

async function loadCatalog() {
  try {
    const response = await fetch("./data/movies.json");
    if (!response.ok) {
      throw new Error(`Catalogue request failed (HTTP ${response.status}).`);
    }
    const catalog = await response.json();
    if (!Array.isArray(catalog.movies)) {
      throw new Error("Catalogue data is missing its movies list.");
    }
    movies = catalog.movies;
    setCatalogStatus(catalog);
    populateFilters();
    renderFavorites();
    renderResults();
  } catch (error) {
    catalogStatus.textContent = "The catalogue could not be loaded.";
    catalogUpdated.textContent = "";
    errorState.textContent = `${error.message} Run the local web server from the project folder and reload.`;
    errorState.hidden = false;
    resultsGrid.replaceChildren();
    resultsCount.textContent = "No catalogue available";
    console.error("Could not load the WorthYourTime catalogue:", error);
  }
}

document.querySelectorAll(".mood-range").forEach((input) => {
  input.addEventListener("input", () => {
    document.querySelector(`[data-value-for="${input.dataset.mood}"]`).textContent = input.value;
    if (discoveryMode === "mood") {
      renderResults();
    }
  });
});

document.querySelectorAll(".mood-use").forEach((input) => {
  input.addEventListener("change", () => {
    if (discoveryMode === "mood") {
      renderResults();
    }
  });
});

[
  "#search-input",
  "#language-filter",
  "#region-filter",
  "#genre-filter",
  "#mature-toggle",
  "#sort-filter",
].forEach((selector) => {
  document.querySelector(selector).addEventListener(
    selector === "#search-input" ? "input" : "change",
    renderResults,
  );
});

document.querySelector("#mood-search").addEventListener("click", () => {
  discoveryMode = "mood";
  renderResults();
});

document.querySelector("#similar-search").addEventListener("click", () => {
  discoveryMode = "similar";
  renderResults();
});

favoriteFilmSelect.addEventListener("change", renderFavorites);

addFavoriteButton.addEventListener("click", () => {
  const filmId = favoriteFilmSelect.value;
  if (!filmId || favorites.includes(filmId) || favorites.length >= 3) {
    return;
  }
  favorites.push(filmId);
  favoriteFilmSelect.value = "";
  renderFavorites();
});

favoriteList.addEventListener("click", (event) => {
  const removeButton = event.target.closest("[data-remove-favorite]");
  if (!removeButton) {
    return;
  }
  favorites = favorites.filter((favoriteId) => favoriteId !== removeButton.dataset.removeFavorite);
  renderFavorites();
  if (discoveryMode === "similar") {
    renderResults();
  }
});

loadCatalog();
