"""What the scripts of the mod pages, darktide.py and valheim.py, have in common.

A mod page is <game>/index.html. Its script writes the mod list into it in parts, each between two comments
that name the part. The status part says when the list was taken.

Standard library only.
"""

import argparse
import re
import sys
from datetime import datetime
from email.utils import format_datetime, parsedate_to_datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def markers(game, part):
    """The two comments in <game>/index.html that a part is written between."""
    return (f"<!-- {part}: written by .github/scripts/{game}.py -->", f"<!-- /{part} -->")


def split(page, game, part):
    """The page around a part: what is before it, between its markers, and after it."""
    first, last = markers(game, part)
    before, start, rest = page.partition(first)
    inside, end, after = rest.partition(last)
    if not start or not end:
        raise ValueError(f"{game}/index.html has no markers for {part}")
    return before + first + "\n", inside, last + after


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
