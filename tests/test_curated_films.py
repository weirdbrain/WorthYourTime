import json
import unittest
from collections import Counter
from pathlib import Path


DATA_PATH = Path(__file__).resolve().parents[1] / "data" / "curated_films.json"
EXPECTED_LANGUAGES = {"te", "hi", "ta", "ml", "kn"}


class CuratedFilmsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.catalog = json.loads(DATA_PATH.read_text(encoding="utf-8"))
        cls.movies = {movie["id"]: movie for movie in cls.catalog["movies"]}
        cls.featured = [cls.movies[movie_id] for movie_id in cls.catalog["featured_ids"]]

    def test_featured_selection_has_four_indian_films_per_language(self):
        language_counts = Counter(movie["original_language"] for movie in self.featured)

        self.assertEqual(len(self.featured), 20)
        self.assertEqual(set(language_counts), EXPECTED_LANGUAGES)
        self.assertEqual(set(language_counts.values()), {4})
        self.assertTrue(all("IN" in movie["production_countries"] for movie in self.featured))

    def test_ee_nagaraniki_emaindi_has_same_director_works_and_requested_connections(self):
        film = self.movies["ee-nagaraniki-emaindi"]
        same_director = {
            movie["id"]
            for movie in self.catalog["movies"]
            if movie["id"] != film["id"] and movie["director"] == film["director"]
        }

        self.assertEqual(same_director, {"pelli-choopulu", "keedaa-cola"})
        self.assertIn("road trip", film["themes"])
        self.assertIn("friendship", film["themes"])
        self.assertIn("road trip", self.movies["zindagi-na-milegi-dobara"]["themes"])
        self.assertIn("friendship", self.movies["zindagi-na-milegi-dobara"]["themes"])
        self.assertIn("friendship", self.movies["the-hangover"]["themes"])
        self.assertIn("buddy comedy", self.movies["the-hangover"]["themes"])
        self.assertEqual(self.movies["the-hangover"]["original_language"], "en")

    def test_demo_catalog_does_not_claim_ratings(self):
        self.assertFalse(self.catalog["ratings_verified"])
        self.assertTrue(all("vote_average" not in movie for movie in self.catalog["movies"]))
        self.assertTrue(all("peer_comparison" not in movie for movie in self.catalog["movies"]))


if __name__ == "__main__":
    unittest.main()
