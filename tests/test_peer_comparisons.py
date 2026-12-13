import unittest

from scripts.build_peer_comparisons import build_peer_comparisons


def film(movie_id, language, rating, votes, genre="Drama", country="IN"):
    return {
        "id": movie_id,
        "original_language": language,
        "production_countries": [country] if country else [],
        "genres": [genre],
        "vote_average": rating,
        "vote_count": votes,
    }


class PeerComparisonTests(unittest.TestCase):
    def test_indian_language_and_genre_cohorts_are_separate_from_world_english(self):
        movies = [
            film("hi-1", "hi", 8.0, 1000),
            film("hi-2", "hi", 6.0, 1000),
            film("te-1", "te", 9.0, 1000),
            film("en-1", "en", 7.0, 1000, country="US"),
        ]

        compared = build_peer_comparisons(movies, minimum_size=2)
        hindi = compared[0]["peer_comparison"]

        self.assertEqual(hindi["language_cohort_size"], 2)
        self.assertEqual(hindi["genre_cohort_size"], 3)
        self.assertEqual(hindi["genre_count"], 1)
        self.assertNotIn("peer_comparison", compared[3])

    def test_low_vote_rating_is_shrunk_toward_peer_mean(self):
        movies = [
            film("few-votes", "hi", 10.0, 1, genre="Thriller"),
            film("many-votes-a", "hi", 6.0, 1000, genre="Thriller"),
            film("many-votes-b", "hi", 6.0, 1000, genre="Thriller"),
        ]

        compared = build_peer_comparisons(movies, minimum_size=3)
        few_votes = compared[0]["peer_comparison"]

        self.assertAlmostEqual(few_votes["language_percentile"], 83.3, places=1)
        self.assertAlmostEqual(few_votes["rating_confidence"], 1.0, places=1)

    def test_small_cohorts_do_not_receive_peer_percentiles(self):
        movies = [
            film("hi-1", "hi", 8.0, 100),
            film("hi-2", "hi", 6.0, 100),
        ]

        compared = build_peer_comparisons(movies, minimum_size=3)

        self.assertTrue(all("peer_comparison" not in movie for movie in compared))


if __name__ == "__main__":
    unittest.main()
