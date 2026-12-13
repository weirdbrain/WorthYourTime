import unittest

from scripts.update_catalog import extract_certifications, normalize_movie


class UpdateCatalogTests(unittest.TestCase):
    def test_extracts_unique_country_certifications(self):
        release_dates = {
            "results": [
                {
                    "iso_3166_1": "IN",
                    "release_dates": [
                        {"certification": "U/A"},
                        {"certification": "A"},
                        {"certification": "A"},
                    ],
                },
                {
                    "iso_3166_1": "GB",
                    "release_dates": [{"certification": "15"}],
                },
            ]
        }

        self.assertEqual(
            extract_certifications(release_dates),
            {"IN": ["U/A", "A"], "GB": ["15"]},
        )

    def test_normalizes_film_details_without_fabricating_ratings(self):
        details = {
            "id": 123,
            "title": "Sample Film",
            "original_title": "సినిమా",
            "release_date": "2026-01-02",
            "original_language": "te",
            "production_countries": [{"iso_3166_1": "IN"}],
            "genres": [{"name": "Drama"}],
            "overview": "An original short description.",
            "poster_path": "/poster.jpg",
            "vote_average": 7.5,
            "vote_count": 100,
            "popularity": 12.5,
            "runtime": 120,
            "adult": False,
            "release_dates": {
                "results": [
                    {
                        "iso_3166_1": "IN",
                        "release_dates": [{"certification": "A"}],
                    }
                ]
            },
        }

        normalized = normalize_movie(
            details,
            {"release_markets": ["IN"]},
        )

        self.assertEqual(normalized["id"], "123")
        self.assertEqual(normalized["production_countries"], ["IN"])
        self.assertEqual(normalized["certifications"], {"IN": ["A"]})
        self.assertEqual(normalized["vote_average"], 7.5)
        self.assertFalse(normalized["adult"])


if __name__ == "__main__":
    unittest.main()
