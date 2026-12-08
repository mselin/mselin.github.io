"""Tests for valheim.py: python3 -m unittest discover -s .github/scripts"""

import tempfile
import unittest
import zipfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

import valheim

EXPORT = """\
profileName: Default
mods:
- name: denikson-BepInExPack_Valheim
  version:
    major: 5
    minor: 4
    patch: 2360
  enabled: true
  source: Thunderstore
- name: Azumatt-Recycle_N_Reclaim
  version:
    major: 1
    minor: 4
    patch: 5
  enabled: false
  source: Hexium
- name: Advize-PlantEverything
  version:
    major: 1
    minor: 21
    patch: 4
  enabled: true
  source: Thunderstore
community: valheim
ignoredUpdates:
- 5f0c7b0e-1111-2222-3333-444444444444
excludedFiles: []
"""
WHEN = datetime(2026, 12, 8, 16, 53, 10, tzinfo=timezone(timedelta(hours=2)))
PAGE = "".join(f"<div>\n  {first}\n  old\n  {last}\n</div>\n" for first, last in map(valheim.markers, valheim.PARTS))


def archive(folder, files):
    path = Path(folder) / "profile.r2z"
    with zipfile.ZipFile(path, "w") as z:
        for name, text in files.items():
            z.writestr(name, text)
    return path


class Valheim(unittest.TestCase):
    def test_the_real_page_matches_the_real_profile(self):
        page = (valheim.DIR / "index.html").read_text(encoding="utf-8")
        rows = valheim.rows_from()
        self.assertGreaterEqual(len(rows), 2)
        self.assertEqual(page, valheim.write(page, rows, valheim.taken(page)))

    def test_the_list_of_mods_is_read_from_inside_the_profile(self):
        with tempfile.TemporaryDirectory() as folder:
            self.assertEqual(valheim.export(archive(folder, {"export.r2x": EXPORT, "BepInEx/config/a.cfg": "x"})), EXPORT)

    def test_a_file_that_is_not_a_profile_is_an_error(self):
        with tempfile.TemporaryDirectory() as folder:
            with self.assertRaises(ValueError):
                valheim.export(archive(folder, {"BepInEx/config/a.cfg": "x"}))   # no export.r2x in it
            text = Path(folder) / "text.r2z"
            text.write_text(EXPORT, encoding="utf-8")
            for not_one in (text, Path(folder) / "missing.r2z"):
                with self.assertRaises(ValueError):
                    valheim.export(not_one)

    def test_the_export_says_what_the_profile_is_and_what_each_mod_is(self):
        about, mods = valheim.profile(EXPORT)
        self.assertEqual((about["profileName"], about["community"]), ("Default", "valheim"))
        self.assertEqual(mods[1], {"name": "Azumatt-Recycle_N_Reclaim", "version": "", "major": "1", "minor": "4",
                                   "patch": "5", "enabled": "false", "source": "Hexium"})
        self.assertEqual(len(mods), 3)   # the update to leave alone is not a mod

    def test_an_export_with_its_mods_indented_or_quoted_reads_the_same(self):
        indented = "\n".join(("  " + line if line.startswith(("-", " ")) else line) for line in EXPORT.splitlines())
        quoted = EXPORT.replace("name: Advize-PlantEverything", 'name: "Advize-PlantEverything"')
        self.assertEqual(valheim.rows(indented), valheim.rows(EXPORT))
        self.assertEqual(valheim.rows(quoted), valheim.rows(EXPORT))

    def test_a_line_among_the_mods_that_is_not_about_a_mod_is_an_error(self):
        for bad in ("mods:\n  enabled: true\n", "mods:\n- version: 1\n", "mods:\n- name: A-B\n  what\n", "what\n"):
            with self.assertRaisesRegex(ValueError, "line"):
                valheim.profile(bad)

    def test_a_row_is_the_author_name_version_source_and_state_and_the_rows_are_in_order_of_name(self):
        self.assertEqual(valheim.rows(EXPORT), [
            ("denikson", "BepInExPack_Valheim", "5.4.2360", "Thunderstore", True),
            ("Advize", "PlantEverything", "1.21.4", "Thunderstore", True),
            ("Azumatt", "Recycle_N_Reclaim", "1.4.5", "Hexium", False),
        ])

    def test_a_profile_for_another_game_or_without_mods_is_an_error(self):
        with self.assertRaisesRegex(ValueError, "lethal-company"):
            valheim.rows(EXPORT.replace("community: valheim", "community: lethal-company"))
        with self.assertRaisesRegex(ValueError, "no mods"):
            valheim.rows("profileName: Default\nmods: []\ncommunity: valheim\n")

    def test_a_mod_that_is_not_all_there_is_an_error(self):
        for old, new in (
            ("name: Advize-PlantEverything", "name: PlantEverything"),               # no author
            ("name: Advize-PlantEverything", "name: Advize-Plant<b>-Everything"),    # not a mod's name
            ("name: Advize-PlantEverything", "name: denikson-BepInExPack_Valheim"),  # twice
            ("    patch: 4\n", ""),
            ("    minor: 21\n", "    minor: many\n"),
            ("  enabled: false\n", "  enabled: maybe\n"),
            ("  source: Hexium\n", ""),
            ("  source: Hexium\n", "  source: Somewhere\n"),                         # no pages known for it
        ):
            self.assertIn(old, EXPORT)
            with self.assertRaises(ValueError, msg=new):
                valheim.rows(EXPORT.replace(old, new))

    def test_a_row_has_the_name_as_gale_shows_it_a_link_to_the_mods_page_and_its_state(self):
        r = valheim.row("Azumatt", "Recycle_N_Reclaim", "1.4.5", "Hexium", False)
        self.assertIn('<a href="https://valheim.hexium.gg/mods/Azumatt/Recycle_N_Reclaim">Recycle N Reclaim</a>', r)
        self.assertIn('<td role="cell" class="by">Azumatt</td>', r)
        self.assertIn('<td role="cell" class="ver">1.4.5</td>', r)
        self.assertIn('<td role="cell" class="src">Hexium</td>', r)
        self.assertIn('<span class="badge">Not enabled</span>', r)
        r = valheim.row("denikson", "BepInExPack_Valheim", "5.4.2360", "Thunderstore", True)
        self.assertIn('<a href="https://thunderstore.io/c/valheim/p/denikson/BepInExPack_Valheim/">BepInExPack Valheim</a>', r)
        self.assertIn('<span class="badge on">Enabled</span>', r)

    def test_the_page_gets_the_counts_the_time_and_a_row_per_mod(self):
        page = valheim.write(PAGE, valheim.rows(EXPORT), WHEN)
        self.assertNotIn("old", page)
        self.assertIn("2 enabled", page)
        self.assertIn("1 not enabled", page)
        self.assertIn("3 mods, 2 enabled", page)
        self.assertIn('<time datetime="2026-12-08T16:53:10+02:00">Tue, 08 Dec 2026 16:53:10 +0200</time>', page)
        self.assertEqual(page.count('<tr role="row"><th scope="row" role="rowheader">'), 3)
        self.assertIn('<th scope="col" role="columnheader">Source</th>', page)

    def test_a_page_with_every_mod_enabled_does_not_count_the_ones_that_are_not(self):
        page = valheim.write(PAGE, valheim.rows(EXPORT.replace("enabled: false", "enabled: true")), WHEN)
        self.assertIn("3 enabled", page)
        self.assertIn("3 mods, 3 enabled", page)
        self.assertNotIn("not enabled", page.casefold())

    def test_writing_the_page_twice_changes_nothing_and_it_keeps_its_time(self):
        rows = valheim.rows(EXPORT)
        once = valheim.write(PAGE, rows, WHEN)
        self.assertEqual(valheim.taken(once), WHEN)
        self.assertEqual(once, valheim.write(once, rows, valheim.taken(once)))

    def test_a_page_without_a_parts_markers_is_an_error(self):
        with self.assertRaises(ValueError):
            valheim.write("<div></div>", valheim.rows(EXPORT), WHEN)


if __name__ == "__main__":
    unittest.main()
