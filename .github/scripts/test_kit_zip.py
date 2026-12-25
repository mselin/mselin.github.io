#!/usr/bin/env python3
"""Tests for kit_zip.py: python3 -m unittest discover -s .github/scripts"""

import os
import subprocess
import tempfile
import unittest
import zipfile
from pathlib import Path

import kit_zip


class KitZipTest(unittest.TestCase):
    def setUp(self):
        # A repository of its own: one tracked script, one tracked note, one file that git does not track.
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        folder = self.root / "pkg"
        (folder / "sub").mkdir(parents=True)
        (folder / "run").write_text("#!/bin/sh\necho ok\n")
        os.chmod(folder / "run", 0o755)
        (folder / "sub" / "note.md").write_text("A note.\n")
        os.chmod(folder / "sub" / "note.md", 0o644)
        git = ["git", "-c", "user.name=t", "-c", "user.email=t@t"]
        subprocess.run([*git, "init", "-q"], cwd=self.root, check=True)
        subprocess.run([*git, "add", "-A"], cwd=self.root, check=True)
        (folder / "scratch.txt").write_text("not tracked\n")
        self.want = kit_zip.entries(self.root, "pkg")
        self.archive = self.root / "pkg.zip"

    def tearDown(self):
        self.tmp.cleanup()

    def test_holds_the_tracked_files_under_one_directory(self):
        self.assertEqual(set(self.want), {"agentic-coding/run", "agentic-coding/sub/note.md"})

    def test_an_archive_it_wrote_matches(self):
        kit_zip.write_archive(self.archive, self.want)
        self.assertEqual(kit_zip.differences(self.want, kit_zip.read_archive(self.archive)), [])

    def test_a_script_keeps_its_mode(self):
        kit_zip.write_archive(self.archive, self.want)
        held = kit_zip.read_archive(self.archive)
        self.assertEqual(held["agentic-coding/run"][0], 0o755)
        self.assertEqual(held["agentic-coding/sub/note.md"][0], 0o644)

    def test_rebuilding_gives_the_same_archive(self):
        kit_zip.write_archive(self.archive, self.want)
        first = self.archive.read_bytes()
        kit_zip.write_archive(self.archive, self.want)
        self.assertEqual(self.archive.read_bytes(), first)

    def test_a_changed_file_is_named(self):
        kit_zip.write_archive(self.archive, self.want)
        (self.root / "pkg" / "sub" / "note.md").write_text("Another note.\n")
        found = kit_zip.differences(kit_zip.entries(self.root, "pkg"), kit_zip.read_archive(self.archive))
        self.assertEqual(found, ["agentic-coding/sub/note.md: differs"])

    def test_a_missing_and_an_extra_file_are_named(self):
        with zipfile.ZipFile(self.archive, "w") as out:
            out.writestr("agentic-coding/run", self.want["agentic-coding/run"][1])
            out.writestr("agentic-coding/old.md", "gone from the folder\n")
        found = kit_zip.differences(self.want, kit_zip.read_archive(self.archive))
        self.assertIn("agentic-coding/sub/note.md: not in the archive", found)
        self.assertIn("agentic-coding/old.md: in the archive, not in the folder", found)

    def test_a_lost_mode_is_named(self):
        plain = {name: (0o644, data) for name, (_, data) in self.want.items()}
        kit_zip.write_archive(self.archive, plain)
        found = kit_zip.differences(self.want, kit_zip.read_archive(self.archive))
        self.assertEqual(found, ["agentic-coding/run: mode 644 in the archive, 755 in the folder"])


if __name__ == "__main__":
    unittest.main()
