#!/usr/bin/env python3
"""The Valheim mods page, valheim/index.html: all of it, with its mod list from the profile beside it.

  valheim/Default.r2z   a profile exported from Gale, the mod manager. It is a zip archive: its export.r2x
                        lists the profile's mods, each with its version, where Gale got it from and whether
                        it is enabled. The rest of the archive is the mods' settings

  valheim.py --date "Tue, 08 Dec 2026 16:53:10 +0200"   write the page, its list dated with when the profile
                                                        was exported (the format `date -R` prints)
  valheim.py --check                                    fail if the page is not what this writes (CI)

Standard library only, which has no YAML, so `profile` below reads export.r2x in the one shape Gale writes it.
What this script shares with the other mod page's script is in modpage.py: the page around the list is the
same for both games, but for what ABOUT says here.
"""

import html
import re
import sys
import zipfile

import modpage

GAME = "valheim"
DIR = modpage.ROOT / GAME
PROFILE = "Default.r2z"
PAGES = {  # a mod's page, by where Gale got the mod from: its author and its name go in
    "Thunderstore": "https://thunderstore.io/c/valheim/p/{}/{}/",
    "Hexium": "https://valheim.hexium.gg/mods/{}/{}",
}
GALE = "https://github.com/Kesomannen/gale"
ABOUT = {  # what the page says about this game, around the list: see modpage.frame
    "name": "Valheim",
    "full": "Valheim",
    "links": (
        ("thunderstore", "Valheim on Thunderstore", "https://thunderstore.io/c/valheim/"),
        ("hexium", "Valheim on Hexium", "https://valheim.hexium.gg/"),
        ("gale", "Gale on GitHub", GALE)),
    "note": (
        f'Gale profile export <a href="{PROFILE}" download>{PROFILE}</a>.',
        f'GitHub <a href="{GALE}">Gale</a>.'),
}
PARTS = modpage.PARTS  # the parts of the page that hold the list
COLUMNS = dict.fromkeys(("Mod", "Author", "Version", "Source", "State"), "")  # a heading, and its column's class


def main(argv):
    return modpage.main(GAME, argv, rows_from, whole, f"the profile beside it, {PROFILE}")


def rows_from(directory=DIR):
    return rows(export(directory / PROFILE))


# The list: the profile is a zip archive, and the mods are in one text file inside it.

def export(archive):
    """The text of export.r2x, the list of mods in a profile exported from Gale."""
    try:
        with zipfile.ZipFile(archive) as profile_zip:
            return profile_zip.read("export.r2x").decode("utf-8")
    except (OSError, KeyError, UnicodeDecodeError, zipfile.BadZipFile):
        raise ValueError(f"{PROFILE} is not a profile exported from Gale: a zip archive with an export.r2x in it") from None


def rows(text):
    """The rows of the table, by name: (author, name, version, source, enabled).

    A mod is "Author-Name" in the profile. The words of a name are joined by _ there."""
    about, mods = profile(text)
    if about.get("community") != GAME:
        raise ValueError(f'export.r2x is a profile for {about.get("community") or "no game"}, not for {GAME}')
    found = {}
    for mod in mods:
        package = mod["name"]
        if not re.fullmatch(r"[A-Za-z0-9_.]+-[A-Za-z0-9_.]+", package):
            raise ValueError(f'export.r2x: "{package}" is not a mod written as Author-Name')
        author, name = package.split("-")
        if package in found:
            raise ValueError(f"export.r2x: {package} is there twice")
        try:
            version = ".".join(str(int(mod[part])) for part in ("major", "minor", "patch"))
            enabled = {"true": True, "false": False}[mod["enabled"]]
            source = mod["source"]
        except (KeyError, ValueError):
            raise ValueError(f"export.r2x: {package} needs a version of three numbers, enabled: true or false, "
                             f"and a source") from None
        if source not in PAGES:
            raise ValueError(f'export.r2x: {package} is from "{source}": say where the pages of its mods are, '
                             f"in PAGES in valheim.py")
        found[package] = (author, name, version, source, enabled)
    if not found:
        raise ValueError("export.r2x: no mods in it")
    return sorted(found.values(), key=lambda r: (shown(r[1]).casefold(), r[0].casefold()))


def profile(text):
    """What export.r2x says: what the profile is (its name, its game), and its mods, each a dict of the mod's
    name, version (major, minor and patch), source and enabled, as they are written.

    A line that is not indented is about the profile. The mods are what is under "mods:": each starts at
    "- name:", and the lines after that are about that mod."""
    clean = lambda value: value.strip().strip("\"'")
    about, mods, mod, under = {}, [], None, None
    for n, line in enumerate(text.splitlines(), 1):
        entry = line.strip()
        if not entry or entry.startswith("#"):
            continue
        if not line.startswith((" ", "-")):
            under, colon, value = entry.partition(":")
            if not colon:
                raise ValueError(f"export.r2x, line {n}: expected a name and a colon: {entry}")
            about[under], mod = clean(value), None
            continue
        if under != "mods":
            continue  # a list of something else, such as the updates to leave alone
        new = entry.startswith("- ")
        key, colon, value = entry[2 * new:].partition(":")
        if not colon or (new and key != "name") or (mod is None and not new):
            raise ValueError(f'export.r2x, line {n}: expected a mod, which starts with "- name:", or a line about one: {entry}')
        if new:
            mod = {}
            mods.append(mod)
        mod[key.strip()] = clean(value)
    return about, mods


# The page: a table row for each mod. What stands around the rows is the same on every mod page.

def parts(rows, when):
    """What goes between each part's markers, for these rows and the time the profile was exported."""
    return modpage.parts(rows, when, f'{ABOUT["name"]} mods', COLUMNS, row, say_zero_off=False)


def row(author, name, version, source, enabled):
    e = lambda s: html.escape(s, quote=False)
    badge = '<span class="badge on">Enabled</span>' if enabled else '<span class="badge">Not enabled</span>'
    return (
        f'      <tr role="row"><th scope="row" role="rowheader">'
        f'<a href="{PAGES[source].format(author, name)}">{e(shown(name))}</a></th>'
        f'<td role="cell" class="by">{e(author)}</td>'
        f'<td role="cell" class="ver">{e(version)}</td>'
        f'<td role="cell" class="src">{e(source)}</td>'
        f'<td role="cell" class="state">{badge}</td></tr>')


def shown(name):
    """A mod's name as Gale shows it."""
    return name.replace("_", " ")


# For this game, as modpage.for_game says: markers(part), taken(page), write(page, rows, when), whole(rows, when).
markers, taken, write, whole = modpage.for_game(GAME, parts, ABOUT)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
