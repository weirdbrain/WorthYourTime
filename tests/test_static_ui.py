import unittest
from html.parser import HTMLParser
from pathlib import Path


INDEX_PATH = Path(__file__).resolve().parents[1] / "index.html"


class SearchUiParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.search_inputs = 0
        self.filter_ids = set()
        self.text = []

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag == "input" and attributes.get("type") == "search":
            self.search_inputs += 1
        if tag == "select" and attributes.get("id") in {
            "language-filter",
            "genre-filter",
            "country-filter",
        }:
            self.filter_ids.add(attributes["id"])

    def handle_data(self, data):
        self.text.append(data)


class StaticUiTests(unittest.TestCase):
    def test_discovery_has_one_search_field_three_filters_and_no_mood_match(self):
        parser = SearchUiParser()
        parser.feed(INDEX_PATH.read_text(encoding="utf-8"))

        self.assertEqual(parser.search_inputs, 1)
        self.assertEqual(
            parser.filter_ids,
            {"language-filter", "genre-filter", "country-filter"},
        )
        self.assertNotIn("Match my mood", "".join(parser.text))


if __name__ == "__main__":
    unittest.main()
