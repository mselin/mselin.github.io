"""What the scripts of the mod pages, darktide.py and valheim.py, have in common.

A mod page is <game>/index.html. Its script writes the mod list into it in parts, each between two comments
that name the part: the status line, which says when the list was taken, the count of mods, and the table.

A script says how its list is read and what a row of its table holds. The rest is here: the command line, what
is written around the rows, and putting the parts into the page. Read `main` first, which is what a script runs.

Standard library only.
"""

import argparse
import re
import sys
from datetime import datetime
from email.utils import format_datetime, parsedate_to_datetime
from functools import partial
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def main(game, argv, rows_from, parts, source):
    """Write the mod list of <game>/index.html, or with --check fail if it is not what would be written.

    `rows_from()` gives the list's rows, the last item of a row being whether its mod is enabled.
    `parts(rows, when)` gives what to write. `source` is what the list is made from, in words."""
    parser = argparse.ArgumentParser(description=f"Write the mod list of {game}/index.html from {source}.")
    how = parser.add_mutually_exclusive_group(required=True)
    how.add_argument("--date", metavar="WHEN", help="when the list was taken, as `date -R` prints it")
    how.add_argument("--check", action="store_true", help=f"fail if the page does not match {source}")
    args = parser.parse_args(argv)
    path = ROOT / game / "index.html"
    page = path.read_text(encoding="utf-8")
    try:
        rows = rows_from()
        when = taken(page, game) if args.check else moment(args.date)
        want = write(page, game, parts(rows, when))
    except ValueError as error:
        print(error, file=sys.stderr)
        return 1
    counts = f"{len(rows)} mods, {sum(1 for r in rows if r[-1])} enabled"
    if args.check:
        if page != want:
            print(f"{game}/index.html does not match {source}: run python3 .github/scripts/{game}.py "
                  '--date "…" with the time the list was taken', file=sys.stderr)
            return 1
        print(f"{game}/index.html matches {source} ({counts})")
        return 0
    path.write_text(want, encoding="utf-8")
    print(f"{game}/index.html: {counts}, as of {format_datetime(when)}")
    return 0


def moment(text):
    """A date and time as `date -R` prints it, or as ISO 8601. It has to say its time zone."""
    try:
        when = parsedate_to_datetime(text)
    except (TypeError, ValueError):
        try:
            when = datetime.fromisoformat(text)
        except ValueError:
            raise ValueError(f'--date "{text}" is not a date and time such as "Tue, 08 Dec 2026 15:22:15 +0200"') from None
    if when.tzinfo is None:
        raise ValueError(f'--date "{text}" does not say its time zone, such as +0200')
    return when.replace(microsecond=0)


# What is written: the three parts, the same on every mod page but for the table's columns and rows.

def parts(rows, when, title, columns, row, say_zero_off=True):
    """What goes between each part's markers, for these rows and the time the list was taken.

    `title` is what the table's caption calls the list. `columns` are the table's headings, each with the class
    of its column or "". `row(*r)` writes the table row of one of `rows`, and the last item of a row is whether
    its mod is enabled. With `say_zero_off` False, a list with every mod enabled does not say "0 not enabled"."""
    on = sum(1 for r in rows if r[-1])
    off = len(rows) - on
    text = format_datetime(when)
    not_on = f'    <span><i class="dot wip" aria-hidden="true"></i>{off} not enabled</span>\n' if off or say_zero_off else ""
    return {
        "status": (
            f'    <span><i class="dot" aria-hidden="true"></i>{on} enabled</span>\n'
            + not_on +
            f'    <span>as of <time datetime="{when.isoformat()}">{text}</time></span>\n'
            "    "),
        "count": f'  <p class="sub">{len(rows)} mods, {on} enabled</p>\n  ',
        "table": (
            '  <table class="mods" role="table">\n'
            f'    <caption class="sr-only">{title} as of {text}</caption>\n'
            '    <thead role="rowgroup">\n'
            f'      <tr role="row">{"".join(heading(name, kind) for name, kind in columns.items())}</tr>\n'
            "    </thead>\n"
            '    <tbody role="rowgroup">\n'
            + "".join(row(*r) + "\n" for r in rows) +
            "    </tbody>\n"
            "  </table>\n"
            "  "),
    }


def heading(name, kind):
    css = f' class="{kind}"' if kind else ""
    return f'<th scope="col" role="columnheader"{css}>{name}</th>'


# The page: a part is whatever stands between its two comments, and writing a part replaces that.

def for_game(game, parts):
    """`markers(part)`, `taken(page)` and `write(page, rows, when)` for one game's page. A script has them under
    these names, so that whoever uses the script does not say the game again."""
    def write_rows(page, rows, when):
        return write(page, game, parts(rows, when))
    return partial(markers, game), partial(taken, game=game), write_rows


def write(page, game, parts):
    """The page with each part replaced. `parts` is what goes between each part's markers."""
    for part, text in parts.items():
        before, _, after = split(page, game, part)
        page = before + text + after
    return page


def taken(page, game):
    """When the page says its list was taken."""
    found = re.search(r'<time datetime="([^"]+)">', split(page, game, "status")[1])
    if not found:
        raise ValueError(f"{game}/index.html does not say when its list was taken")
    return datetime.fromisoformat(found.group(1))


def split(page, game, part):
    """The page around a part: what is before it, between its markers, and after it."""
    first, last = markers(game, part)
    before, start, rest = page.partition(first)
    inside, end, after = rest.partition(last)
    if not start or not end:
        raise ValueError(f"{game}/index.html has no markers for {part}")
    return before + first + "\n", inside, last + after


def markers(game, part):
    """The two comments in <game>/index.html that a part is written between."""
    return (f"<!-- {part}: written by .github/scripts/{game}.py -->", f"<!-- /{part} -->")
