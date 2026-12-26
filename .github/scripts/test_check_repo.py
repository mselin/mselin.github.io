"""Tests for check_repo.py: python3 -m unittest discover -s .github/scripts

The script checks the repository it is run in, so each test makes a small repository and runs it there.
"""

import io
import os
import subprocess
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

SCRIPT = Path(__file__).with_name("check_repo.py")
# In two halves, or the check would find a private address in this file.
ADDRESS = "192.168." + "1.20"
PAGE = '<!doctype html>\n<title>t</title>\n<h1 id="top">t</h1>\n{}\n'


def check(files, terms=""):
    """The exit code and the lines the script prints, in a new repository that tracks `files`."""
    with tempfile.TemporaryDirectory() as folder:
        for name, content in files.items():
            path = Path(folder) / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(content if isinstance(content, bytes) else content.encode("utf-8"))
        subprocess.run(["git", "init", "-q"], cwd=folder, check=True)
        subprocess.run(["git", "add", "-A"], cwd=folder, check=True)
        ran = subprocess.run([sys.executable, str(SCRIPT)], cwd=folder, env={**os.environ, "PRIVATE_TERMS": terms},
                             capture_output=True, text=True, check=False)
        return ran.returncode, ran.stdout.splitlines()


def archive(files):
    held = io.BytesIO()
    with zipfile.ZipFile(held, "w") as out:
        for name, text in files.items():
            out.writestr(name, text)
    return held.getvalue()


class CheckRepoTest(unittest.TestCase):
    def test_a_repository_with_nothing_wrong_passes(self):
        code, lines = check({"index.html": PAGE.format('<a href="#top">up</a> <a href="notes/">notes</a>'),
                             "notes/index.html": PAGE.format('<a href="../index.html#top">home</a>'),
                             "data.json": "{}", "icon.svg": "<svg xmlns='http://www.w3.org/2000/svg'/>"})
        self.assertEqual((code, lines), (0, ["OK: 4 tracked files checked, PRIVATE_TERMS not set."]))

    def test_a_file_that_does_not_parse_fails(self):
        code, lines = check({"data.json": "{", "icon.svg": "<svg>"})
        self.assertEqual(code, 1)
        self.assertEqual(lines[0], "2 problem(s) found:")
        self.assertTrue(lines[1].startswith("data.json: invalid JSON: "), lines)
        self.assertTrue(lines[2].startswith("icon.svg: SVG is not well-formed XML: "), lines)

    def test_a_page_s_links_point_at_what_is_there(self):
        links = ('<a href="gone.html">a</a>\n<a href="#nowhere">b</a>\n<a href="empty/">c</a>\n'
                 '<a href="../outside.html">d</a>\n<img srcset="small.png 1x, large.png 2x">\n'
                 '<a href="https://example.com/x">e</a> <a href="mailto:a@example.com">f</a>')
        code, lines = check({"index.html": PAGE.format(links), "empty/notes.txt": "x", "small.png": b"\x89PNG\0"})
        self.assertEqual(code, 1)
        self.assertEqual(lines[1:], [
            "index.html:4: reference to a file that is not in the repository: gone.html",
            "index.html:5: link to #nowhere, but no element on the page has that id",
            "index.html:6: link to a folder with no index.html: empty/",
            "index.html:7: reference outside the repository: ../outside.html",
            "index.html:8: reference to a file that is not in the repository: large.png",
        ])

    def test_a_markdown_file_s_links_point_at_what_is_there(self):
        text = '[there](docs/a.md) [folder](docs) [site](https://example.com)\n[gone](docs/b.md)\n<img src="gone.png">\n'
        code, lines = check({"README.md": text, "docs/a.md": "[up](../README.md#anything)\n"})
        self.assertEqual(code, 1)
        self.assertEqual(lines[1:], [
            "README.md:2: reference to a file that is not in the repository: docs/b.md",
            "README.md:3: reference to a file that is not in the repository: gone.png",
        ])

    def test_a_private_address_fails_and_a_public_one_does_not(self):
        code, lines = check({"notes.txt": f"8.8.8.8\nthe router is at {ADDRESS}\nversion 1.{ADDRESS}\n"})
        self.assertEqual((code, lines[1:]), (1, ["notes.txt:2: private network address"]))

    def test_a_private_term_is_reported_by_place_and_never_by_name(self):
        code, lines = check({"notes.txt": "nothing\nthe Examplehost is up\nexamplehosts and my-examplehost are not it\n"},
                            terms="examplehost\n\n  other term  \n")
        self.assertEqual((code, lines[1:]), (1, ["notes.txt:2: matches an entry in PRIVATE_TERMS"]))
        self.assertNotIn("examplehost", "\n".join(lines).lower())

    def test_the_count_of_terms_is_said_when_nothing_matches(self):
        code, lines = check({"notes.txt": "nothing\n"}, terms="examplehost\nother term\n")
        self.assertEqual((code, lines), (0, ["OK: 1 tracked files checked, 2 private term(s)."]))

    def test_an_archive_is_looked_into(self):
        pack = archive({"examplehost.cfg": "x", "inner/notes.txt": f"line\nat {ADDRESS}\n", "inner/data.bin": b"\0\1\2"})
        code, lines = check({"pack.zip": pack, "photo.bin": b"\0" + ADDRESS.encode()}, terms="examplehost")
        self.assertEqual((code, lines[1:]), (1, [
            "pack.zip, the names of its files:1: matches an entry in PRIVATE_TERMS",
            "pack.zip, inner/notes.txt:2: private network address",
        ]))

    def test_a_lock_file_is_not_read_for_addresses(self):
        code, _ = check({"package-lock.json": '{"version": "%s"}' % ADDRESS})
        self.assertEqual(code, 0)


if __name__ == "__main__":
    unittest.main()
