#!/usr/bin/env python3
"""Add language- and genre-peer rating comparisons to a verified static catalogue."""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

DATA_FILE = Path(__file__).resolve().parents[1] / "data" / "movies.json"
INDIAN_LANGUAGES = {"hi", "te", "ta", "ml", "kn"}
PRIOR_VOTES = 100
MIN_COHORT_FILMS = 20


def has_rating(movie: dict) -> bool:
    try:
        rating = float(movie.get("vote_average", 0))
        votes = int(movie.get("vote_count", 0))
    except (TypeError, ValueError):
        return False
    return 0 <= rating <= 10 and votes > 0


def is_indian_film(movie: dict) -> bool:
    return (
        movie.get("original_language") in INDIAN_LANGUAGES
        or "IN" in movie.get("production_countries", [])
    )


def adjusted_rating(movie: dict, cohort_mean: float, prior_votes: int) -> float:
    votes = int(movie["vote_count"])
    rating = float(movie["vote_average"])
    return (votes * rating + prior_votes * cohort_mean) / (votes + prior_votes)


def percentile_in_cohort(
    movie: dict,
    cohort: list[dict],
    minimum_size: int,
    prior_votes: int,
) -> dict | None:
    rated = [candidate for candidate in cohort if has_rating(candidate)]
    if len(rated) < minimum_size or not has_rating(movie):
        return None

    cohort_mean = sum(float(candidate["vote_average"]) for candidate in rated) / len(rated)
    target_rating = adjusted_rating(movie, cohort_mean, prior_votes)
    comparison_ratings = [
        adjusted_rating(candidate, cohort_mean, prior_votes)
        for candidate in rated
    ]
    lower = sum(rating < target_rating and not math.isclose(rating, target_rating) for rating in comparison_ratings)
    tied = sum(math.isclose(rating, target_rating) for rating in comparison_ratings)
    percentile = (lower + tied / 2) / len(rated) * 100
    return {
        "percentile": round(percentile, 1),
        "cohort_size": len(rated),
    }


def comparison_for(
    movie: dict,
    movies: list[dict],
    minimum_size: int = MIN_COHORT_FILMS,
    prior_votes: int = PRIOR_VOTES,
) -> dict | None:
    language = movie.get("original_language")
    genres = set(movie.get("genres", []))
    if not language or not genres or not has_rating(movie):
        return None

    indian_language = language in INDIAN_LANGUAGES
    language_cohort = [
        candidate
        for candidate in movies
        if candidate.get("original_language") == language
        and (not indian_language or is_indian_film(candidate))
    ]
    language_rank = percentile_in_cohort(
        movie, language_cohort, minimum_size, prior_votes,
    )
    if not language_rank:
        return None

    genre_ranks = []
    for genre in sorted(genres):
        genre_cohort = [
            candidate
            for candidate in movies
            if genre in candidate.get("genres", [])
            and (not indian_language or is_indian_film(candidate))
        ]
        rank = percentile_in_cohort(movie, genre_cohort, minimum_size, prior_votes)
        if rank:
            genre_ranks.append(rank)
    if not genre_ranks:
        return None

    genre_percentile = sum(rank["percentile"] for rank in genre_ranks) / len(genre_ranks)
    votes = int(movie["vote_count"])
    confidence = votes / (votes + prior_votes) * 100
    return {
        "language_percentile": language_rank["percentile"],
        "language_cohort_size": language_rank["cohort_size"],
        "genre_percentile": round(genre_percentile, 1),
        "genre_cohort_size": min(rank["cohort_size"] for rank in genre_ranks),
        "genre_count": len(genre_ranks),
        "balanced_percentile": round(
            (language_rank["percentile"] + genre_percentile) / 2,
            1,
        ),
        "rating_confidence": round(confidence, 1),
    }


def build_peer_comparisons(
    movies: list[dict],
    minimum_size: int = MIN_COHORT_FILMS,
    prior_votes: int = PRIOR_VOTES,
) -> list[dict]:
    result = []
    for movie in movies:
        updated = {key: value for key, value in movie.items() if key != "peer_comparison"}
        comparison = comparison_for(movie, movies, minimum_size, prior_votes)
        if comparison:
            updated["peer_comparison"] = comparison
        result.append(updated)
    return result


def main() -> None:
    catalog = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    if catalog.get("source") != "tmdb" or not catalog.get("snapshot_date"):
        raise RuntimeError(
            "Peer comparisons require a verified, dated catalogue. "
            "The illustrative sample data will not be scored."
        )

    catalog["movies"] = build_peer_comparisons(catalog["movies"])
    catalog["movie_count"] = len(catalog["movies"])
    DATA_FILE.write_text(
        json.dumps(catalog, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    comparable = sum("peer_comparison" in movie for movie in catalog["movies"])
    print(
        f"Added peer comparisons for {comparable} of "
        f"{catalog['movie_count']} films."
    )


if __name__ == "__main__":
    main()
