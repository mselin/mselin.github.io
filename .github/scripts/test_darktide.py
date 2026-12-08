"""Tests for darktide.py: python3 -m unittest discover -s .github/scripts"""

import unittest
from datetime import datetime, timedelta, timezone

import darktide

LISTING = """\
          Tracked mods — darktide
┏━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━┳━━━━━━━━━━━━━━┓
┃ Mod ID ┃ Name                  ┃ Version ┃ Last updated ┃
┡━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━╇━━━━━━━━━━━━━━┩
│     22 │ Scoreboard            │ 2.5     │ 2026-11-13   │
│   1213 │ ModShrine - Settings  │ 0.5.6   │ 2026-11-01   │
│        │ Backup and Restore    │         │              │
│    734 │ Player Outlines (Fix) │ 0.0.3   │ 2026-11-13   │
│     19 │ Darktide Mod Loader   │ 26.06   │ 2026-11-01   │
└────────┴───────────────────────┴─────────┴──────────────┘
"""
ORDER = """\
-- File managed by nexmod
-- nexmod:freeze

mod_shrine
--scoreboard
  PlayerOutlines
"""
WHEN = datetime(2026, 12, 8, 15, 22, 15, tzinfo=timezone(timedelta(hours=2)))
PAGE = "".join(f"<div>\n  {first}\n  old\n  {last}\n</div>\n" for first, last in map(darktide.markers, darktide.PARTS))


class Darktide(unittest.TestCase):
    def test_the_real_page_matches_the_real_files(self):
        page = (darktide.DIR / "index.html").read_text(encoding="utf-8")
        rows = darktide.rows_from()
        self.assertGreaterEqual(len(rows), 2)
        self.assertEqual(page, darktide.write(page, rows, darktide.taken(page)))

    def test_the_listing_gives_each_mod_its_id_name_version_and_date(self):
        mods = darktide.tracked(LISTING)
        self.assertEqual(mods[22], ["Scoreboard", "2.5", "2026-11-13"])
        self.assertEqual(sorted(mods), [19, 22, 734, 1213])

    def test_a_name_that_goes_on_over_a_second_line_is_one_name(self):
        self.assertEqual(darktide.tracked(LISTING)[1213], ["ModShrine - Settings Backup and Restore", "0.5.6", "2026-11-01"])

    def test_a_listing_without_mods_or_with_a_mod_twice_is_an_error(self):
        with self.assertRaises(ValueError):
            darktide.tracked("nexmod: command not found\n")
        with self.assertRaises(ValueError):
            darktide.tracked("│ 22 │ A │ 1 │ 2026-11-13 │\n│ 22 │ B │ 1 │ 2026-11-13 │\n")

    def test_the_load_order_loads_the_lines_that_are_not_comments(self):
        self.assertEqual(darktide.loaded(ORDER), ["mod_shrine", "PlayerOutlines"])

    def test_a_mod_is_enabled_when_its_folder_is_loaded(self):
        rows = {r[0]: r for r in darktide.mods(LISTING, ORDER, {})}
        self.assertTrue(rows[1213][4])   # mod_shrine: the name up to its dash
        self.assertTrue(rows[734][4])    # PlayerOutlines: the name without its brackets
        self.assertFalse(rows[22][4])    # commented out
        self.assertFalse(rows[19][4])    # no line at all

    def test_the_rows_are_in_order_of_name(self):
        names = [r[1] for r in darktide.mods(LISTING, ORDER, {})]
        self.assertEqual(names, sorted(names, key=str.casefold))

    def test_a_folder_named_unlike_its_mod_needs_saying_which_mod_it_is(self):
        with self.assertRaisesRegex(ValueError, '"sb"'):
            darktide.mods(LISTING, ORDER + "sb\n", {})
        rows = {r[0]: r for r in darktide.mods(LISTING, ORDER + "sb\n", {"folders": {"sb": 22}})}
        self.assertTrue(rows[22][4])

    def test_a_loaded_mod_that_is_not_in_the_listing_needs_a_name_and_has_no_version(self):
        extra = {"folders": {"pointer": 767}}
        with self.assertRaisesRegex(ValueError, "767"):
            darktide.mods(LISTING, ORDER + "pointer\n", extra)
        extra["untracked"] = {"767": "Immersive Tagging"}
        rows = darktide.mods(LISTING, ORDER + "pointer\n", extra)
        self.assertIn((767, "Immersive Tagging", "", "", True), rows)
        self.assertNotIn(767, [r[0] for r in darktide.mods(LISTING, ORDER, extra)])   # not loaded: no row

    def test_a_mod_can_be_enabled_without_a_line_in_the_load_order(self):
        rows = {r[0]: r for r in darktide.mods(LISTING, ORDER, {"always_enabled": [19, 709]})}
        self.assertTrue(rows[19][4])
        self.assertNotIn(709, rows)   # not in the listing: no row

    def test_a_row_has_the_mod_id_a_link_to_its_nexus_page_and_its_state(self):
        r = darktide.row(864, "Alf's <DMF> & more", "3.0.3", "2026-12-07", True)
        self.assertIn('<td role="cell" class="id">864</td>', r)
        self.assertIn('<a href="https://www.nexusmods.com/warhammer40kdarktide/mods/864">Alf\'s &lt;DMF&gt; &amp; more</a>', r)
        self.assertIn('<time datetime="2026-12-07">2026-12-07</time>', r)
        self.assertIn('<span class="badge on">Enabled</span>', r)
        self.assertIn('<span class="badge">Not enabled</span>', darktide.row(1, "N", "1", "2026-12-07", False))

    def test_a_row_without_a_version_or_date_says_so(self):
        r = darktide.row(767, "Immersive Tagging", "", "", True)
        self.assertEqual(r.count(darktide.NONE), 2)
        self.assertNotIn("<time", r)

    def test_the_page_gets_the_counts_the_time_and_a_row_per_mod(self):
        page = darktide.write(PAGE, darktide.mods(LISTING, ORDER, {}), WHEN)
        self.assertNotIn("old", page)
        self.assertIn("2 enabled", page)
        self.assertIn("2 not enabled", page)
        self.assertIn("4 mods, 2 enabled", page)
        self.assertIn('<time datetime="2026-12-08T15:22:15+02:00">Tue, 08 Dec 2026 15:22:15 +0200</time>', page)
        self.assertEqual(page.count('<tr role="row"><td role="cell" class="id">'), 4)
        self.assertIn('<th scope="col" role="columnheader" class="id">Mod ID</th>', page)

    def test_writing_the_page_twice_changes_nothing_and_it_keeps_its_time(self):
        rows = darktide.mods(LISTING, ORDER, {})
        once = darktide.write(PAGE, rows, WHEN)
        self.assertEqual(darktide.taken(once), WHEN)
        self.assertEqual(once, darktide.write(once, rows, darktide.taken(once)))

    def test_a_page_without_a_parts_markers_is_an_error(self):
        with self.assertRaises(ValueError):
            darktide.write("<div></div>", [], WHEN)

    def test_the_time_is_read_as_date_prints_it_and_has_to_say_its_zone(self):
        self.assertEqual(darktide.moment("Tue, 08 Dec 2026 15:22:15 +0200"), WHEN)
        self.assertEqual(darktide.moment("2026-12-08T15:22:15+02:00"), WHEN)
        for bad in ("Tue, 08 Dec 2026 15:22:15", "2026-12-08T15:22:15", "yesterday"):
            with self.assertRaises(ValueError):
                darktide.moment(bad)


if __name__ == "__main__":
    unittest.main()
