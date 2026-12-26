"""Tests for modpage.py: python3 -m unittest discover -s .github/scripts

The two games' own tests are in test_darktide.py and test_valheim.py. Here: the frame of a mod page, and
that a script writes and checks the whole page."""

import contextlib
import io
import json
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest import mock

import darktide
import modpage
import valheim

WHEN = datetime(2026, 12, 8, 15, 22, 15, tzinfo=timezone(timedelta(hours=2)))
ABOUT = {
    "name": "Chess & Draughts",
    "full": 'Chess, "the" game',
    "links": (("shop", "Mods in the shop", "https://example.org/shop"), ("tool", "The tool", "https://example.org/tool")),
    "note": ('From <a href="list.txt" download>list.txt</a>.', "By hand."),
}
ROWS = [(22, "Scoreboard", "2.5", "2026-11-13", True), (19, "Loader", "", "", False)]


def run(argv, rows=ROWS):
    """What `darktide.py <argv>` returns and prints, with these rows in place of the files beside the page."""
    said = io.StringIO()
    with contextlib.redirect_stdout(said), contextlib.redirect_stderr(said):
        code = modpage.main("darktide", argv, lambda: rows, darktide.whole, "made-up rows")
    return code, said.getvalue()


class ModpageTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.page = Path(folder.name) / "darktide" / "index.html"
        self.page.parent.mkdir()
        root = mock.patch.object(modpage, "ROOT", Path(folder.name))
        root.start()
        self.addCleanup(root.stop)

    def test_the_real_pages_are_all_of_them_what_their_scripts_write(self):
        for script in (darktide, valheim):
            page = (script.DIR / "index.html").read_text(encoding="utf-8")
            self.assertEqual(page, script.whole(script.rows_from(), script.taken(page)), script.GAME)

    def test_the_pages_the_duplication_gate_leaves_out_are_the_ones_a_script_writes_in_full(self):
        # The gate does not read these as markup because the test above holds for them, and for no other page.
        settings = json.loads((darktide.DIR.parent / ".gates" / "jscpd-pages.json").read_text(encoding="utf-8"))
        self.assertEqual(sorted(settings["ignore"]), [f"**/{script.GAME}/index.html" for script in (darktide, valheim)])

    def test_the_frame_holds_a_place_for_each_part_and_nothing_in_it(self):
        frame = modpage.frame("chess", **ABOUT)
        for part in modpage.PARTS:
            first, last = modpage.markers("chess", part)
            self.assertEqual(frame.count(f"{first}\n{last}"), 1, part)

    def test_the_frame_says_the_games_name_with_its_marks_escaped(self):
        frame = modpage.frame("chess", **ABOUT)
        self.assertIn("<title>Chess &amp; Draughts mods · Mika Selin</title>", frame)
        self.assertIn("<h1>Chess &amp; Draughts mods</h1>", frame)
        self.assertIn('content="The mods I play Chess, &quot;the&quot; game with, and which of them are enabled."', frame)
        self.assertIn("ls chess/mods", frame)

    def test_each_link_is_in_the_menu_and_in_the_foot_in_the_order_given(self):
        frame = modpage.frame("chess", **ABOUT)
        menu, foot = frame[:frame.index("</nav>")], frame[frame.index("<footer>"):]
        self.assertIn('  <a href="https://example.org/shop">shop</a>\n  <a href="https://example.org/tool">tool</a>\n', menu)
        self.assertIn('  <span><a href="https://example.org/shop">Mods in the shop</a></span>\n'
                      '  <span><a href="https://example.org/tool">The tool</a></span>\n', foot)

    def test_the_lines_of_the_note_are_one_paragraph(self):
        frame = modpage.frame("chess", **ABOUT)
        self.assertIn('<p class="note">From <a href="list.txt" download>list.txt</a>.<br>\n    By hand.</p>', frame)

    def test_the_whole_page_is_the_frame_with_the_list_in_it(self):
        page = darktide.whole(ROWS, WHEN)
        self.assertEqual(page, darktide.write(modpage.frame("darktide", **darktide.ABOUT), ROWS, WHEN))
        self.assertIn("<h1>Darktide mods</h1>", page)
        self.assertIn("2 mods, 1 enabled", page)
        self.assertEqual(darktide.taken(page), WHEN)

    def test_writing_makes_the_page_and_the_check_passes_on_it(self):
        code, said = run(["--date", "Tue, 08 Dec 2026 15:22:15 +0200"])
        self.assertEqual((code, self.page.read_text(encoding="utf-8")), (0, darktide.whole(ROWS, WHEN)), said)
        self.assertEqual(run(["--check"])[0], 0)

    def test_the_check_fails_on_a_page_changed_by_hand_anywhere(self):
        whole = darktide.whole(ROWS, WHEN)
        for old, new in (("Mods make the game better.", "Mods make the game worse."),   # outside the parts
                         ("<title>Darktide", "<title>Darktidy"),
                         ("2 mods, 1 enabled", "2 mods, 2 enabled"),                    # inside one
                         ("</html>\n", "</html>\n<!-- more -->\n")):
            self.assertEqual(whole.count(old), 1, old)
            self.page.write_text(whole.replace(old, new), encoding="utf-8")
            code, said = run(["--check"])
            self.assertEqual(code, 1, old)
            self.assertIn("writes the whole page", said)

    def test_the_check_fails_when_the_list_is_no_longer_the_pages(self):
        self.page.write_text(darktide.whole(ROWS, WHEN), encoding="utf-8")
        self.assertEqual(run(["--check"], ROWS[:1])[0], 1)

    def test_a_page_that_does_not_say_when_its_list_was_taken_is_an_error(self):
        self.page.write_text(modpage.frame("darktide", **darktide.ABOUT), encoding="utf-8")
        code, said = run(["--check"])
        self.assertEqual(code, 1)
        self.assertIn("does not say when its list was taken", said)


if __name__ == "__main__":
    unittest.main()
