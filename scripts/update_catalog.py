#!/usr/bin/env python3
"""Refresh the static film catalogue from TMDB's official API."""

from __future__ import annotations

import json
import os
import sys
import time
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

API_BASE = "https://api.themoviedb.org/3"
DATA_FILE = Path(__file__).resolve().parents[1] / "data" / "movies.json"
MARKETS = (
    "IN", "US", "CA", "GB", "FR", "DE", "IT", "ES", "NL", "SE", "PL",
    "CH", "DK", "NO", "JP", "CN", "KR", "RU",
)
INDIAN_LANGUAGES = ("te", "ta", "ml", "kn", "hi")
MAX_DETAILS = 260


def tmdb_get(path: str, params: dict[str, str], token: str) -> dict:
    query = urlencode(params)
    request = Request(
        f"{API_BASE}{path}?{query}",
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/json",
        },
    )

    for attempt in range(4):
        try:
            with urlopen(request, timeout=30) as response:
                payload = response.read()
            return json.loads(payload)
        except HTTPError as error:
            if error.code == 429 and attempt < 3:
                time.sleep(2**attempt)
                continue
            message = error.read().decode("utf-8", errors="replace")
            raise RuntimeError(
                f"TMDB returned HTTP {error.code} for {path}: {message}"
            ) from error
        except URLError as error:
            if attempt < 3:
                time.sleep(2**attempt)
                continue
            raise RuntimeError(f"Could not reach TMDB for {path}: {error}") from error
        except json.JSONDecodeError as error:
            raise RuntimeError(f"TMDB returned invalid JSON for {path}") from error

    raise RuntimeError(f"TMDB request failed after retries: {path}")


def add_results(candidates: dict[int, dict], results: list[dict], market: str) -> None:
    for movie in results:
        movie_id = movie.get("id")
        if not isinstance(movie_id, int):
            continue
        candidate = candidates.setdefault(movie_id, {**movie, "release_markets": []})
        if market not in candidate["release_markets"]:
            candidate["release_markets"].append(market)


def fetch_candidates(token: str, today: date) -> dict[int, dict]:
    candidates: dict[int, dict] = {}
    date_from = (today - timedelta(days=120)).isoformat()
    date_to = (today + timedelta(days=180)).isoformat()

    for market in MARKETS:
        params = {
            "include_adult": "false",
            "include_video": "false",
            "language": "en-US",
            "page": "1",
            "primary_release_date.gte": date_from,
            "primary_release_date.lte": date_to,
            "region": market,
            "sort_by": "primary_release_date.desc",
        }
        response = tmdb_get("/discover/movie", params, token)
        add_results(candidates, response.get("results", []), market)

    for language in INDIAN_LANGUAGES:
        params = {
            "include_adult": "false",
            "include_video": "false",
            "language": "en-US",
            "page": "1",
            "primary_release_date.gte": date_from,
            "primary_release_date.lte": date_to,
            "region": "IN",
            "sort_by": "primary_release_date.desc",
            "with_original_language": language,
        }
        response = tmdb_get("/discover/movie", params, token)
        add_results(candidates, response.get("results", []), "IN")

    trending = tmdb_get(
        "/trending/movie/week",
        {"language": "en-US", "page": "1"},
        token,
    )
    add_results(candidates, trending.get("results", []), "Trending")
    return candidates


def extract_certifications(release_dates: dict) -> dict[str, list[str]]:
    certifications: dict[str, list[str]] = {}
    for country in release_dates.get("results", []):
        country_code = country.get("iso_3166_1")
        if not country_code:
            continue
        values = certifications.setdefault(country_code, [])
        for release in country.get("release_dates", []):
            certificate = release.get("certification", "").strip()
            if certificate and certificate not in values:
                values.append(certificate)
    return certifications


def normalize_movie(details: dict, candidate: dict) -> dict:
    production_countries = [
        country["iso_3166_1"]
        for country in details.get("production_countries", [])
        if country.get("iso_3166_1")
    ]
    return {
        "id": str(details["id"]),
        "title": details.get("title") or candidate.get("title") or "Untitled",
        "original_title": details.get("original_title") or "",
        "release_date": details.get("release_date") or "",
        "original_language": details.get("original_language") or "",
        "production_countries": production_countries,
        "release_markets": candidate.get("release_markets", []),
        "genres": [
            genre["name"]
            for genre in details.get("genres", [])
            if genre.get("name")
        ],
        "overview": details.get("overview") or candidate.get("overview") or "",
        "poster_path": details.get("poster_path"),
        "vote_average": details.get("vote_average") or 0,
        "vote_count": details.get("vote_count") or 0,
        "popularity": details.get("popularity") or 0,
        "runtime": details.get("runtime"),
        "adult": bool(details.get("adult") or candidate.get("adult")),
        "certifications": extract_certifications(
            details.get("release_dates") or {}
        ),
    }


def candidate_priority(item: tuple[int, dict]) -> tuple[float, float, str]:
    _, movie = item
    popularity = float(movie.get("popularity") or 0)
    vote_count = float(movie.get("vote_count") or 0)
    release_date = movie.get("release_date") or ""
    return (popularity, vote_count, release_date)


def build_catalog(token: str, today: date | None = None) -> dict:
    today = today or datetime.now(timezone.utc).date()
    candidates = fetch_candidates(token, today)
    selected = sorted(
        candidates.items(),
        key=candidate_priority,
        reverse=True,
    )[:MAX_DETAILS]

    movies = []
    for index, (movie_id, candidate) in enumerate(selected, start=1):
        params = {"append_to_response": "release_dates", "language": "en-US"}
        try:
            details = tmdb_get(f"/movie/{movie_id}", params, token)
        except RuntimeError as error:
            if "HTTP 404" in str(error):
                print(f"Skipping removed TMDB entry {movie_id}.", file=sys.stderr)
                continue
            raise
        movies.append(normalize_movie(details, candidate))
        if index % 50 == 0:
            print(f"Fetched details for {index}/{len(selected)} films.")
        time.sleep(0.05)

    if not movies:
        raise RuntimeError("TMDB returned no usable films; catalogue was not updated.")

    return {
        "source": "tmdb",
        "updated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "movie_count": len(movies),
        "markets": list(MARKETS),
        "movies": movies,
    }


def main() -> None:
    token = os.environ.get("TMDB_ACCESS_TOKEN", "").strip()
    if not token:
        raise RuntimeError(
            "TMDB_ACCESS_TOKEN is missing. Add it as a GitHub Actions secret "
            "or set it in your local environment before running this script."
        )

    catalog = build_catalog(token)
    DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
    DATA_FILE.write_text(
        json.dumps(catalog, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"Saved {catalog['movie_count']} films to {DATA_FILE}.")


if __name__ == "__main__":
    main()
