#!/usr/bin/env python3
"""The Valheim mods page, valheim/index.html, from the profile beside it.

  valheim/Default.r2z   a profile exported from Gale, the mod manager. It is a zip archive: its export.r2x
                        lists the profile's mods, each with its version, where Gale got it from and whether
                        it is enabled. The rest of the archive is the mods' settings

  valheim.py --date "Tue, 08 Dec 2026 16:53:10 +0200"   write the page's mod list, dated with when the profile
                                                        was exported (the format `date -R` prints)
  valheim.py --check                                    fail if the page does not match the profile (CI)

Standard library only, which has no YAML, so `profile` below reads export.r2x in the one shape Gale writes it.
What this script shares with the other mod page's script is in modpage.py.
"""

import html
import re
import sys
import zipfile
from email.utils import format_datetime

import modpage

GAME = "valheim"
DIR = modpage.ROOT / GAME
PROFILE = "Default.r2z"
PAGES = {  # a mod's page, by where Gale got the mod from: its author and its name go in
    "Thunderstore": "https://thunderstore.io/c/valheim/p/{}/{}/",
    "Hexium": "https://valheim.hexium.gg/mods/{}/{}",
}
PARTS = ("status", "count", "table")  # the parts of the page that are written here


def markers(part):
    """The two comments in valheim/index.html that a part is written between."""
    return modpage.markers(GAME, part)


def export(archive):
    """The text of export.r2x, the list of mods in a profile exported from Gale."""
    try:
        with zipfile.ZipFile(archive) as profile_zip:
            return profile_zip.read("export.r2x").decode("utf-8")
    except (OSError, KeyError, UnicodeDecodeError, zipfile.BadZipFile):
        raise ValueError(f"{PROFILE} is not a profile exported from Gale: a zip archive with an export.r2x in it") from None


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


def shown(name):
    """A mod's name as Gale shows it."""
    return name.replace("_", " ")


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


def parts(rows, when):
    """What goes between each part's markers, for these rows and the time the profile was exported."""
    on = sum(1 for r in rows if r[4])
    off = len(rows) - on
    text = format_datetime(when)
    head = "".join(f'<th scope="col" role="columnheader">{h}</th>' for h in ("Mod", "Author", "Version", "Source", "State"))
    return {
        "status": (
            f'    <span><i class="dot" aria-hidden="true"></i>{on} enabled</span>\n'
            + (f'    <span><i class="dot wip" aria-hidden="true"></i>{off} not enabled</span>\n' if off else "") +
            f'    <span>as of <time datetime="{when.isoformat()}">{text}</time></span>\n'
            "    "),
        "count": f'  <p class="sub">{len(rows)} mods, {on} enabled</p>\n  ',
        "table": (
            '  <table class="mods" role="table">\n'
            f'    <caption class="sr-only">Valheim mods as of {text}</caption>\n'
            '    <thead role="rowgroup">\n'
            f'      <tr role="row">{head}</tr>\n'
            "    </thead>\n"
            '    <tbody role="rowgroup">\n'
            + "".join(row(*r) + "\n" for r in rows) +
            "    </tbody>\n"
            "  </table>\n"
            "  "),
    }


def write(page, rows, when):
    """The page with each part replaced by one written from `rows`."""
    return modpage.write(page, GAME, parts(rows, when))


def taken(page):
    """When the page says its profile was exported."""
    return modpage.taken(page, GAME)


def rows_from(directory=DIR):
    return rows(export(directory / PROFILE))


def main(argv):
    return modpage.main(GAME, argv, rows_from, parts, f"the profile beside it, {PROFILE}")


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
