"""What the scripts of the mod pages, darktide.py and valheim.py, have in common.

A mod page is <game>/index.html, and its script writes all of it. The page is a frame, the same for every
game but for a few texts about the game, with the mod list in it in three parts, each between two comments
that name the part: the status line, which says when the list was taken, the count of mods, and the table.
Nobody edits a mod page by hand: `--check` fails for a page that is not what its script writes.

A script says how its list is read, what a row of its table holds and what the page says about its game. The
rest is here: the command line, the frame, what is written around the rows, and putting the parts into the
page. Read `main` first, which is what a script runs.

Standard library only.
"""

import argparse
import html
import re
import sys
from datetime import datetime
from email.utils import format_datetime, parsedate_to_datetime
from functools import partial
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def main(game, argv, rows_from, whole, source):
    """Write <game>/index.html, or with --check fail if it is not what would be written.

    `rows_from()` gives the list's rows, the last item of a row being whether its mod is enabled.
    `whole(rows, when)` gives the page, and comes from `for_game`. `source` is what the list is made from,
    in words."""
    parser = argparse.ArgumentParser(description=f"Write {game}/index.html, with its mod list from {source}.")
    how = parser.add_mutually_exclusive_group(required=True)
    how.add_argument("--date", metavar="WHEN", help="when the list was taken, as `date -R` prints it")
    how.add_argument("--check", action="store_true", help=f"fail if the page is not what this writes from {source}")
    args = parser.parse_args(argv)
    path = ROOT / game / "index.html"
    try:
        rows = rows_from()
        # The one thing the files beside the page do not say is when they were taken: the page keeps that.
        page = path.read_text(encoding="utf-8") if args.check else None
        when = taken(page, game) if args.check else moment(args.date)
        want = whole(rows, when)
    except ValueError as error:
        print(error, file=sys.stderr)
        return 1
    counts = f"{len(rows)} mods, {sum(1 for r in rows if r[-1])} enabled"
    if args.check:
        if page != want:
            print(f"{game}/index.html is not what .github/scripts/{game}.py writes from {source}. The script "
                  "writes the whole page: change the page there, and for a new list run it with "
                  '--date "…" and the time the list was taken', file=sys.stderr)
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


# The frame: everything on a mod page but its list. What a page says about its own game goes into the
# braces, and each part's place is held by its two comments.

FRAME = """\
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{name} mods · Mika Selin</title>
<meta name="description" content="The mods I play {full} with, and which of them are enabled.">
<meta name="robots" content="noindex">
<meta name="color-scheme" content="dark">
<link rel="icon" href="../favicon.ico" sizes="32x32">
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="../apple-touch-icon.png">
<meta name="theme-color" content="#080b10">
<link rel="stylesheet" href="../style.css">
<link rel="stylesheet" href="../mods.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>

<nav aria-label="Main"><div class="wrap">
  <a class="brand" href="../">~/mika</a>
  <a href="#mods">mods</a>
{menu}</div></nav>

<header id="top"><div class="wrap">
  <div class="prompt"><b aria-hidden="true">❯</b> ls {game}/mods</div>
  <h1>{name} mods</h1>
  <p class="lede">Mods make the game better.</p>
  <div class="status">
    {status}
  </div>
</div></header>

<main id="main" tabindex="-1">
<section id="mods" aria-labelledby="h-mods"><div class="wrap">
  <h2 id="h-mods">mods</h2>
  {count}
  <p class="note">{note}</p>
  {table}
</div></section>
</main>

<footer><div class="wrap">
  <span><a href="../">mselin.github.io</a></span>
{foot}</div></footer>
</body>
</html>
"""
PARTS = ("status", "count", "table")


def frame(game, name, full, links, note):
    """The page of a game without its list.

    `name` is the game's name in the title and the heading, and `full` its name in the description. `links`
    are where its mods come from: for each, its words in the menu, its words in the foot, and where it goes.
    `note` is the lines under the count, in HTML: where the list comes from."""
    link = '<a href="{}">{}</a>'.format
    return FRAME.format(
        game=game, name=html.escape(name), full=html.escape(full),
        menu="".join(f"  {link(to, short)}\n" for short, _, to in links),
        foot="".join(f"  <span>{link(to, long)}</span>\n" for _, long, to in links),
        note="<br>\n    ".join(note),
        **{part: "\n".join(markers(game, part)) for part in PARTS})


# What is written into the frame: the three parts, the same on every mod page but for the table's columns
# and rows.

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

def for_game(game, parts, about):
    """`markers(part)`, `taken(page)`, `write(page, rows, when)` and `whole(rows, when)` for one game's page. A
    script has them under these names, so that whoever uses the script does not say the game again.

    `whole` is the page in full: the game's frame, made of what the script says `about` the game (see `frame`),
    with the list written into it."""
    def write_rows(page, rows, when):
        return write(page, game, parts(rows, when))

    def whole(rows, when):
        return write_rows(frame(game, **about), rows, when)
    return partial(markers, game), partial(taken, game=game), write_rows, whole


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
