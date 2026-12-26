#!/usr/bin/env python3
"""The games, from games.json, on the homepage and the profile page.

An entry needs a name, a summary, a source link, tags and a section. "play" is where it runs in a browser, and
"download" a page to download it from for a real machine or an emulator, when it has nothing to play in a
browser; an entry with neither (an app for a device, say) gets a Source link only. "section" is the part of
the homepage its card goes in: one of SECTIONS.

  games.py             write the homepage's game cards into index.html, between each section's markers
  games.py --check     fail if index.html does not match games.json (CI)
  games.py --markdown  print the rows for the games table on the profile page (github.com/mselin/mselin)

Standard library only.
"""

import html
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SECTIONS = ("music", "games", "utilities")  # the homepage sections that hold cards written from games.json


def main(argv):
    games = load()
    if "--markdown" in argv:
        print("\n".join(markdown_row(g) for g in games))
        return 0
    path = ROOT / "index.html"
    page = path.read_text(encoding="utf-8")
    want = homepage(page, games)
    if "--check" in argv:
        if page != want:
            print("index.html does not match games.json: run python3 .github/scripts/games.py", file=sys.stderr)
            return 1
        print(f"index.html matches games.json ({len(games)} games)")
        return 0
    path.write_text(want, encoding="utf-8")
    return 0


def load(path=ROOT / "games.json"):
    games = json.loads(path.read_text(encoding="utf-8"))["games"]
    for g in games:
        missing = {"name", "summary", "source", "tags", "section"} - g.keys()
        if missing:
            raise ValueError(f"{g.get('name', '?')}: missing {', '.join(sorted(missing))}")
        if g["section"] not in SECTIONS:
            raise ValueError(f"{g['name']}: section must be one of {', '.join(SECTIONS)}, not {g['section']}")
        for url in filter(None, (g.get("play"), g.get("download"), g["source"])):
            if not url.startswith("https://"):
                raise ValueError(f"{g['name']}: links must be https: {url}")
    return games


# The homepage: a card for each game, in the section the game names.

def homepage(page, games):
    """The page with each section's game cards replaced by ones written from `games`."""
    for section in SECTIONS:
        first, last = markers(section)
        before, start, rest = page.partition(first)
        block, end, after = rest.partition(last)
        if not start or not end:
            raise ValueError(f"index.html has no card markers for {section}")
        cards = "".join(card(g) + "\n" for g in games if g["section"] == section)
        page = f"{before}{first}\n{cards}    {last}{after}"
    return page


def card(g):
    e = lambda s: html.escape(s, quote=True)
    tags = f'<a href="{e(g["play"])}">Play</a>' if g.get("play") else ""
    tags += f'<a href="{e(g["download"])}">Download</a>' if g.get("download") else ""
    tags += f'<a href="{e(g["source"])}">Source</a>'
    tags += "".join(f"<span>{e(t)}</span>" for t in g["tags"])
    return f'    <div class="card"><h3>{e(g["name"])}</h3><p>{e(g["summary"])}</p><div class="tags">{tags}</div></div>'


def markers(section):
    """The two comments in index.html that a section's game cards are written between."""
    return (f"<!-- cards for {section}: written by .github/scripts/games.py from games.json -->",
            f"<!-- /cards for {section} -->")


# The profile page: a table row for each game. It is printed, and pasted into that page's README by hand.

def markdown_row(g):
    """One row of the profile page's table. Its first cell links to where the game is played, or else to
    where it is downloaded, or else to the source."""
    links = [f"[Play it]({g['play']})"] if g.get("play") else []
    links += [f"[Download it]({g['download']})"] if g.get("download") else []
    links += [f"[Source]({g['source']})"]
    first = g.get("play") or g.get("download") or g["source"]
    return f'| **[{g["name"]}]({first})** | {g["summary"]} {" · ".join(links)} |'


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
