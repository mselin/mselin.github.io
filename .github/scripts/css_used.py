#!/usr/bin/env python3
"""Every class and id that a stylesheet names is used by a page that loads the stylesheet.

  css_used.py    list the names that nothing uses, and fail if there are any (make check-fast, CI)

A rule that nothing uses is dead code a visitor still downloads, and none of the gates reads a
stylesheet for it.

How it decides. A page can use the class and id values in its own HTML, and every word of the scripts
it loads and of the modules those import. A stylesheet names the classes and ids in its selectors. A
name that no page loading the stylesheet can use is reported with the line of its rule. So is a
stylesheet that no page loads.

Coarse on purpose:
  * A script is read as words, not parsed, so nothing a script does can hide a use. The price: a word
    anywhere in a script counts, in a comment too, and an unused class that shares its name with one
    gets through.
  * A name put together while the page runs ("lane-" + state) is not found. Write class names in full.
  * A class in a page that no stylesheet names is fine: scripts and tests find elements by them.

Standard library only.
"""

import posixpath
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

from kit_zip import tracked_files

ROOT = Path(__file__).resolve().parents[2]


def main():
    files = tracked_files(ROOT, ".")
    found = unused(ROOT, files)
    if found:
        sys.exit("\n".join(found) + "\nRemove the rule, or write the name in full where a script sets it.")
    print("every class and id in the stylesheets is used by a page")


def unused(root, files):
    """The findings as "path:line: text" lines. `files` are paths from `root`, as git lists them."""
    usable = names_by_stylesheet(root, files)
    found = []
    for sheet in sorted(name for name in files if name.endswith(".css")):
        if sheet not in usable:
            found.append(f"{sheet}:1: no page loads this stylesheet")
            continue
        for line, mark, name in selector_names(read(root, sheet)):
            if name not in usable[sheet]:
                found.append(f"{sheet}:{line}: {mark}{name} is used by no page that loads this stylesheet")
    return found


# What a page can use: the names in its HTML and the words of its scripts. A stylesheet gets the
# names of every page that loads it.

def names_by_stylesheet(root, files):
    """{stylesheet: the names that the pages loading it can use}."""
    usable = {}
    for page in (name for name in files if name.endswith(".html")):
        parsed = PageNames()
        parsed.feed(read(root, page))
        names = set(parsed.names)
        for text in script_texts(root, [local(page, ref) for ref in parsed.scripts]):
            names.update(re.findall(r"[\w-]+", text))
        for ref in parsed.sheets:
            usable.setdefault(local(page, ref), set()).update(names)
    return usable


class PageNames(HTMLParser):
    """The class and id values of a page, and the stylesheets and scripts it loads."""

    def __init__(self):
        super().__init__()
        self.names, self.sheets, self.scripts = set(), [], []

    def handle_starttag(self, tag, attrs):
        given = dict(attrs)
        self.names.update((given.get("class") or "").split())
        self.names.update(filter(None, [given.get("id")]))
        if tag == "link" and "stylesheet" in (given.get("rel") or "").lower().split():
            self.sheets.append(given.get("href") or "")
        if tag == "script" and given.get("src"):
            self.scripts.append(given["src"])


IMPORTED = re.compile(r"""\b(?:import|from)\s*\(?\s*["'](\.{0,2}/[^"']+)["']""")


def script_texts(root, scripts):
    """The text of each script, and of every module one of them imports, directly or not."""
    read_already, waiting = set(), list(scripts)
    while waiting:
        script = waiting.pop()
        if script is None or script in read_already or not (root / script).is_file():
            continue
        read_already.add(script)
        text = read(root, script)
        waiting += [local(script, ref) for ref in IMPORTED.findall(text)]
        yield text


def local(source, ref):
    """The path from the repository root that a reference in `source` points at; None for another site's file."""
    parts = urlsplit(ref)
    if parts.scheme or parts.netloc or not parts.path:
        return None
    path = unquote(parts.path)
    folder = "" if path.startswith("/") else posixpath.dirname(source)
    return posixpath.normpath(posixpath.join(folder, path.lstrip("/")))


# What a stylesheet names: the classes and ids in the selectors of its rules.

NAME = re.compile(r"([.#])(-?[A-Za-z_][\w-]*)")
QUOTED = re.compile(r"""/\*.*?\*/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'""", re.S)


def selector_names(css):
    """(line, "." or "#", name) for each class and id in a selector."""
    for line, selector in selectors(css):
        for mark, name in NAME.findall(selector):
            yield line, mark, name


def selectors(css):
    """(line, selector) for each rule, wherever it stands: at the top, in @media, inside another rule.

    A selector is the text in front of an opening brace, back to the brace or semicolon before it,
    unless that text opens an at-rule. Declarations are never in that place, so a colour like #fff is
    not taken for an id. Comments and strings are blanked first: a brace inside one opens nothing.
    """
    css = QUOTED.sub(lambda found: re.sub(r"[^\n]", " ", found.group()), css)
    start = 0
    for mark in re.finditer(r"[{};]", css):
        before, start = css[start:mark.start()].lstrip(), mark.end()
        if mark.group() == "{" and not before.startswith("@"):
            yield css.count("\n", 0, mark.start() - len(before)) + 1, before.strip()


def read(root, name):
    return (Path(root) / name).read_text(encoding="utf-8")


if __name__ == "__main__":
    main()
