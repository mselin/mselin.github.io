#!/usr/bin/env python3
"""The Darktide mods page, darktide/index.html, from the files beside it.

  darktide/nexmod_list.txt     what `nexmod list darktide` printed: each mod's ID on Nexus Mods, its name, the
                               version and the date it was last updated
  darktide/mod_load_order.txt  the game's mod load order: a mod is enabled when its folder has a line there
                               that is not commented out with --
  darktide/mods.json           what neither file says. "folders": which mod a folder is, for a folder whose
                               name is not the mod's name. "untracked": the name of a mod that is loaded but is
                               not in nexmod's list. "always_enabled": mods that are enabled without a line in
                               the load order

  darktide.py --date "Tue, 08 Dec 2026 15:22:15 +0200"   write the page's mod list, dated with when the two
                                                         files were taken (the format `date -R` prints)
  darktide.py --check                                    fail if the page does not match the files (CI)

Standard library only. What it shares with the other mod page's script is in modpage.py.
"""

import html
import json
import re
import sys
from email.utils import format_datetime

import modpage
from modpage import moment

GAME = "darktide"
DIR = modpage.ROOT / GAME
NEXUS = "https://www.nexusmods.com/warhammer40kdarktide/mods/{}"
PARTS = ("status", "count", "table")  # the parts of the page that are written here
NONE = '<span aria-hidden="true">–</span><span class="sr-only">not recorded</span>'


def markers(part):
    """The two comments in darktide/index.html that a part is written between."""
    return modpage.markers(GAME, part)


def tracked(listing):
    """The mods in what `nexmod list darktide` printed: {id: [name, version, updated]}.

    A row of the table is a line of four cells, the first of them the mod's ID. A cell too long for its column
    goes on over the next line, which has no ID."""
    mods, last = {}, None
    for line in listing.splitlines():
        cells = [c.strip() for c in re.split("[│┃|]", line)[1:-1]]
        if len(cells) != 4:
            continue
        if cells[0].isdigit():
            last = int(cells[0])
            if last in mods:
                raise ValueError(f"nexmod_list.txt: mod {last} is there twice")
            mods[last] = cells[1:]
        elif not cells[0] and last is not None:
            name, version, updated = cells[1:]
            mods[last][0] = " ".join(filter(None, (mods[last][0], name)))
            mods[last][1] += version
            mods[last][2] += updated
    if not mods:
        raise ValueError("nexmod_list.txt: no mods in it. It should hold what `nexmod list darktide` prints")
    return mods


def loaded(order):
    """The folders the load order loads: every line that is not blank and not commented out with --."""
    lines = (line.strip() for line in order.splitlines())
    return [line for line in lines if line and not line.startswith("--")]


def key(name):
    return re.sub(r"[^a-z0-9]", "", name.casefold())


def spellings(name):
    """The ways a mod's name is written as a folder name: in full, without what it has in brackets, and up to
    its first dash. "ModShrine - Settings Backup and Restore" is the folder mod_shrine."""
    short = re.sub(r"\([^)]*\)", "", name)
    return {key(name), key(short), key(short.split(" - ")[0])} - {""}


def mods(listing, order, extra):
    """The rows of the table, by name: (id, name, version, updated, enabled).

    Every mod nexmod tracks has a row. So has a mod that the load order loads and nexmod does not track, with no
    version or date."""
    known = tracked(listing)
    folders = extra.get("folders", {})
    untracked = {int(i): name for i, name in extra.get("untracked", {}).items()}
    by_name = {}
    for i, (name, _, _) in known.items():
        for k in spellings(name):
            by_name.setdefault(k, set()).add(i)
    on = set(extra.get("always_enabled", [])) & known.keys()
    for folder in loaded(order):
        found = {folders[folder]} if folder in folders else by_name.get(key(folder), set())
        if len(found) != 1:
            raise ValueError(
                f'mod_load_order.txt loads "{folder}", and {"no mod" if not found else "more than one mod"} in '
                f'nexmod_list.txt has that name: say which mod it is under "folders" in darktide/mods.json')
        (i,) = found
        if i not in known and i not in untracked:
            raise ValueError(
                f'"{folder}" is mod {i}, which is not in nexmod_list.txt: give its name under "untracked" in '
                f"darktide/mods.json")
        on.add(i)
    rows = [(i, *known[i], i in on) for i in known]
    rows += [(i, untracked[i], "", "", True) for i in on - known.keys()]
    return sorted(rows, key=lambda r: (r[1].casefold(), r[0]))


def row(i, name, version, updated, enabled):
    e = lambda s: html.escape(s, quote=False)
    when = f'<time datetime="{updated}">{updated}</time>' if re.fullmatch(r"\d{4}-\d\d-\d\d", updated) else e(updated)
    badge = '<span class="badge on">Enabled</span>' if enabled else '<span class="badge">Not enabled</span>'
    return (
        f'      <tr role="row"><td role="cell" class="id">{i}</td>'
        f'<th scope="row" role="rowheader"><a href="{NEXUS.format(i)}">{e(name)}</a></th>'
        f'<td role="cell" class="ver">{e(version) or NONE}</td>'
        f'<td role="cell" class="upd">{when or NONE}</td>'
        f'<td role="cell" class="state">{badge}</td></tr>')


def parts(rows, when):
    """What goes between each part's markers, for these rows and the time the list was taken."""
    on = sum(1 for r in rows if r[4])
    text = format_datetime(when)
    head = '<th scope="col" role="columnheader" class="id">Mod ID</th>' + "".join(
        f'<th scope="col" role="columnheader">{h}</th>' for h in ("Mod", "Version", "Updated", "State"))
    return {
        "status": (
            f'    <span><i class="dot" aria-hidden="true"></i>{on} enabled</span>\n'
            f'    <span><i class="dot wip" aria-hidden="true"></i>{len(rows) - on} not enabled</span>\n'
            f'    <span>as of <time datetime="{when.isoformat()}">{text}</time></span>\n'
            "    "),
        "count": f'  <p class="sub">{len(rows)} mods, {on} enabled</p>\n  ',
        "table": (
            '  <table class="mods" role="table">\n'
            f'    <caption class="sr-only">Darktide mods as of {text}</caption>\n'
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
    """When the page says its list was taken."""
    return modpage.taken(page, GAME)


def rows_from(directory=DIR):
    read = lambda name: (directory / name).read_text(encoding="utf-8")
    return mods(read("nexmod_list.txt"), read("mod_load_order.txt"), json.loads(read("mods.json")))


def main(argv):
    return modpage.main(GAME, argv, rows_from, parts, "the files beside it")


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
