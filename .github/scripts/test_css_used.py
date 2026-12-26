#!/usr/bin/env python3
"""Tests for css_used.py: python3 -m unittest discover -s .github/scripts"""

import tempfile
import unittest
from pathlib import Path

import css_used

PAGE = '<link rel="stylesheet" href="style.css"><p class="note warm" id="top">x</p>'


class CssUsedTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def unused(self, site):
        """The findings for a site given as {path: text}."""
        for name, text in site.items():
            (self.root / name).parent.mkdir(parents=True, exist_ok=True)
            (self.root / name).write_text(text, encoding="utf-8")
        return css_used.unused(self.root, sorted(site))

    def test_names_the_page_has_are_used(self):
        css = ".note { color: red }\n.note.warm, #top { color: blue }\n"
        self.assertEqual(self.unused({"index.html": PAGE, "style.css": css}), [])

    def test_a_name_no_page_has_is_reported_with_the_line_of_its_rule(self):
        css = "\n".join([
            "/* A note",
            "   on two lines. */",
            ".note { color: red }",
            "",
            ".gone,",
            ".note { color: blue }",
            "p#nowhere, .note.cold > a { top: 0 }",
        ])
        self.assertEqual(self.unused({"index.html": PAGE, "style.css": css}), [
            "style.css:5: .gone is used by no page that loads this stylesheet",
            "style.css:7: #nowhere is used by no page that loads this stylesheet",
            "style.css:7: .cold is used by no page that loads this stylesheet",
        ])

    def test_a_name_that_only_a_script_of_the_page_writes_is_used(self):
        page = PAGE + '<script src="app.js" defer></script>'
        script = "document.body.classList.add('is-open');\n"
        self.assertEqual(self.unused({"index.html": page, "app.js": script, "style.css": ".is-open { top: 0 }"}), [])

    def test_a_module_the_script_imports_counts_and_one_that_nothing_imports_does_not(self):
        site = {
            "index.html": PAGE + '<script type="module" src="js/app.js"></script>',
            "js/app.js": "import { show } from './parts/show.js';\nshow();\n",
            "js/parts/show.js": "import '../shared.js';\nexport const show = () => 'shown';\n",
            "js/shared.js": "import './app.js';\nexport const state = 'lane-done';\n",
            "js/loose.js": "export const never = 'orphaned';\n",
            "style.css": ".shown, .lane-done { top: 0 }\n.orphaned { top: 0 }\n",
        }
        self.assertEqual(self.unused(site), ["style.css:2: .orphaned is used by no page that loads this stylesheet"])

    def test_a_page_that_does_not_load_the_stylesheet_does_not_count(self):
        site = {
            "index.html": PAGE,
            "other/index.html": '<link rel="stylesheet" href="other.css"><p class="elsewhere">x</p>',
            "other/other.css": ".elsewhere { top: 0 }",
            "style.css": ".elsewhere { top: 0 }",
        }
        self.assertEqual(self.unused(site), ["style.css:1: .elsewhere is used by no page that loads this stylesheet"])

    def test_a_stylesheet_is_found_from_a_folder_below_and_from_the_top_of_the_site(self):
        site = {
            "a/index.html": '<link rel="stylesheet" href="../style.css"><p class="from-below">x</p>',
            "b/index.html": '<link rel="stylesheet" href="/style.css?v=2"><p class="from-the-top">x</p>',
            "style.css": ".from-below, .from-the-top { top: 0 }",
        }
        self.assertEqual(self.unused(site), [])

    def test_a_stylesheet_no_page_loads_is_reported(self):
        # The page loads another site's far.css, and links to the one here as something else.
        links = '<link rel="stylesheet" href="https://example.org/far.css"><link rel="alternate" href="far.css">'
        site = {"index.html": PAGE + links, "style.css": "", "far.css": ".note { top: 0 }"}
        self.assertEqual(self.unused(site), ["far.css:1: no page loads this stylesheet"])

    def test_rules_inside_media_are_read(self):
        css = "@media (min-width: 37.5em) {\n  .note { top: 0 }\n  .wide-only { top: 0 }\n}\n"
        self.assertEqual(self.unused({"index.html": PAGE, "style.css": css}),
                         ["style.css:3: .wide-only is used by no page that loads this stylesheet"])

    def test_a_rule_inside_another_rule_is_read(self):
        css = ".note {\n  color: #fff;\n  &.warm { top: 0 }\n  .inner { top: 0 }\n}\n"
        self.assertEqual(self.unused({"index.html": PAGE, "style.css": css}),
                         ["style.css:4: .inner is used by no page that loads this stylesheet"])

    def test_only_selectors_name_anything(self):
        css = "\n".join([
            "/* .old { color: red } */",
            ".note { color: #fff; background: url(img/dot.svg); content: '.quoted {' }",
            'a[href$=".pdf"], .note::after { margin: .5em }',
            "@keyframes blink { 50.5% { opacity: .5 } }",
            "@font-face { font-family: x; src: url(x.woff2) }",
            "@import url(more.css);",
            "@layer theme.dark { .note { top: 0 } }",
        ])
        self.assertEqual(self.unused({"index.html": PAGE, "style.css": css}), [])


if __name__ == "__main__":
    unittest.main()
