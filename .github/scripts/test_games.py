"""Tests for games.py: python3 -m unittest discover -s .github/scripts"""

import json
import tempfile
import unittest
from pathlib import Path

import games

G = [
    {"name": "Tune", "summary": "S", "source": "https://s/", "tags": [], "section": "music"},
    {"name": "Game", "summary": "S", "play": "https://p/", "source": "https://t/", "tags": [], "section": "games"},
]
PAGE = "".join(
    f"<section>\n    {first}\n    old\n    {last}\n</section>" for first, last in map(games.markers, games.SECTIONS)
)


class Games(unittest.TestCase):
    def test_the_real_file_loads_and_the_homepage_matches_it(self):
        g = games.load()
        self.assertGreaterEqual(len(g), 2)
        page = (games.ROOT / "index.html").read_text(encoding="utf-8")
        self.assertEqual(page, games.homepage(page, g))

    def test_a_card_has_play_and_source_links_and_escapes_text(self):
        c = games.card({"name": "A & B", "summary": "<x>", "play": "https://p/", "source": "https://s/", "tags": ["t"]})
        self.assertIn("<h3>A &amp; B</h3><p>&lt;x&gt;</p>", c)
        self.assertIn('<a href="https://p/">Play</a><a href="https://s/">Source</a><span>t</span>', c)

    def test_a_card_without_play_has_a_source_link_only(self):
        c = games.card({"name": "N", "summary": "S", "source": "https://s/", "tags": ["t"]})
        self.assertIn('<div class="tags"><a href="https://s/">Source</a><span>t</span></div>', c)
        self.assertNotIn("Play", c)

    def test_a_card_with_download_links_to_it_before_the_source(self):
        c = games.card({"name": "N", "summary": "S", "download": "https://d/", "source": "https://s/", "tags": ["t"]})
        self.assertIn('<div class="tags"><a href="https://d/">Download</a><a href="https://s/">Source</a><span>t</span></div>', c)
        self.assertNotIn("Play", c)

    def test_writing_the_cards_twice_changes_nothing(self):
        once = games.homepage(PAGE, G)
        self.assertEqual(once, games.homepage(once, G))
        self.assertNotIn("old", once)

    def test_a_card_goes_in_its_own_section_and_no_other(self):
        music, rest = games.homepage(PAGE, G).split("</section>")[:2]
        self.assertIn("<h3>Tune</h3>", music)
        self.assertNotIn("<h3>Game</h3>", music)
        self.assertIn("<h3>Game</h3>", rest)
        self.assertNotIn("<h3>Tune</h3>", rest)

    def test_a_utility_goes_in_the_utilities_section(self):
        tool = {"name": "Tool", "summary": "S", "source": "https://u/", "tags": [], "section": "utilities"}
        first, last = games.markers("utilities")
        block = games.homepage(PAGE, G + [tool]).split(first)[1].split(last)[0]
        self.assertIn("<h3>Tool</h3>", block)
        self.assertNotIn("<h3>Game</h3>", block)

    def test_a_section_without_games_is_left_empty(self):
        page = games.homepage(PAGE, G[:1])
        first, last = games.markers("games")
        self.assertIn(f"{first}\n    {last}", page)

    def test_a_page_without_a_sections_markers_is_an_error(self):
        with self.assertRaises(ValueError):
            games.homepage("<div></div>", [])
        with self.assertRaises(ValueError):
            games.homepage(PAGE.split("</section>")[0], G)

    def test_links_must_be_https_and_fields_complete(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "games.json"
            ok = {"name": "N", "summary": "S", "play": "https://p/", "source": "https://s/", "tags": [], "section": "music"}
            path.write_text(json.dumps({"games": [ok]}))
            self.assertEqual(games.load(path), [ok])
            for wrong in ({"play": "http://p/"}, {"download": "http://d/"}, {"source": "http://s/"}, {"section": "elsewhere"}):
                path.write_text(json.dumps({"games": [ok | wrong]}))
                with self.assertRaises(ValueError, msg=wrong):
                    games.load(path)
            for field in ("name", "summary", "source", "tags", "section"):
                path.write_text(json.dumps({"games": [{k: v for k, v in ok.items() if k != field}]}))
                with self.assertRaises(ValueError, msg=f"without {field}"):
                    games.load(path)

    def test_play_is_optional(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "games.json"
            path.write_text(json.dumps({"games": [{"name": "N", "summary": "S", "source": "https://s/", "tags": [], "section": "games"}]}))
            self.assertEqual(games.load(path)[0]["name"], "N")

    def test_the_profile_row(self):
        row = games.markdown_row({"name": "N", "summary": "S.", "play": "https://p/", "source": "https://s/", "tags": []})
        self.assertEqual(row, "| **[N](https://p/)** | S. [Play it](https://p/) · [Source](https://s/) |")

    def test_the_profile_row_without_play_links_to_the_source(self):
        row = games.markdown_row({"name": "N", "summary": "S.", "source": "https://s/", "tags": []})
        self.assertEqual(row, "| **[N](https://s/)** | S. [Source](https://s/) |")

    def test_the_profile_row_with_download_links_to_it(self):
        row = games.markdown_row({"name": "N", "summary": "S.", "download": "https://d/", "source": "https://s/", "tags": []})
        self.assertEqual(row, "| **[N](https://d/)** | S. [Download it](https://d/) · [Source](https://s/) |")


if __name__ == "__main__":
    unittest.main()
