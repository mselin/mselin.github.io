# Handover

Working state for Claude Code sessions, kept as [`HANDOVER-PROTOCOL.md`](HANDOVER-PROTOCOL.md) says. This
repository leads; the task also touched the profile repository, mselin/mselin.

## Task

move horse card to new section games, just after sid section.

## Plan

1. Protocol and handover files in `docs/`. Check: both files exist on the branch. **Done.**
2. Homepage: each `games.json` entry says which section its card goes in; `games.py` writes the cards of each
   section between that section's markers; `index.html` gets a `games` section straight after `music`, with a
   link in the top menu. Check: the Horse card is inside `<section id="games">` and nowhere else, the other
   three cards are still under `music`, `games.py --check` and the unit tests pass. **Done.**
3. README of this repository describes `section`. Check: "The games" names both sections. **Done.**
4. Checks and a look at the page: html-validate, `check_repo.py`, axe, screenshots at 320 and 1280 px wide.
   Check: no errors, the menu still fits a phone. **Done.**
5. Profile page (mselin/mselin): a `🎮 Games` section straight after `🎵 Music` with the Horse row in it;
   `games_table.py` adds a new game's row to the table of its own section. Check: its unit tests and
   `games_table.py --check` pass. **Done.**
6. Pull requests in both repositories, merged when green (`.claude/CLAUDE.md`). Check: both merged, the live
   homepage shows Horse under games. **Done once this file is on `main`:** a pull request is merged only
   with "All checks passed" green.

## Established

- `games.json` is the list of games for both pages. Each entry's `section` is `music`, `games` or, since a
  later task, `utilities`
  (`.github/scripts/games.py`, `SECTIONS`); `load()` refuses an entry without one.
- `index.html` has one pair of markers per section, `cards for music`, `cards for games` and
  `cards for utilities`
  (`games.py`, `markers()`); `homepage()` writes each section's cards between its pair. CI runs
  `games.py --check`, so the page and the file cannot drift apart.
- The profile README has the games as table rows: Sleazeburg 64, its C64 version and SidPlayZero under Music,
  Horse under Games. Its CI (`games_table.py --check`) compares each row with the published
  https://mselin.github.io/games.json and finds a row by its link, in either table, so the two repositories
  can be merged in any order.
- The top menu scrolls sideways on a narrow screen (`style.css`, `nav .wrap { overflow-x: auto }`), so one
  more link does not break it.
- Decision: only the Horse card moved, as asked. Sleazeburg 64, its C64 version and SidPlayZero stay under
  music, where the SID and C64 things are. Moving one is a one-word change to its `section`, then
  `python3 .github/scripts/games.py`, and moving its row in the profile README.
- Decision: `section` is required for every entry, so nothing lands in a section by default.

## Changes

- mselin/mselin.github.io, branch `games-section`, pull request 38
  (https://github.com/mselin/mselin.github.io/pull/38):
  - `games.json`: `section` on every entry (`music` three times, `games` for Horse), and a line about it.
  - `.github/scripts/games.py`: `SECTIONS`, `markers(section)`; `load()` requires a known `section`;
    `homepage()` writes each section's cards between its own markers. Tests in `test_games.py`.
  - `index.html`: markers renamed to `cards for music`; new `<section id="games">` after music with the
    `cards for games` markers; `games` link in the top menu after `music`.
  - `README.md`: "The games" explains `section`; a row for `docs/` in "What is here".
  - `docs/`: this file and the protocol.
- mselin/mselin, branch `games-section`, pull request 13 (https://github.com/mselin/mselin/pull/13):
  - `README.md`: `## 🎮 Games` after the Music table, with the Horse row moved into it, text unchanged.
  - `.github/scripts/games_table.py`: `rewrite()` adds a missing game after the last row of its own
    `section`, falling back to the last game row. Two new tests in `test_games_table.py`.

## Verification

Run on the branches, all passing:

- This repository: `python3 -m unittest discover -s .github/scripts` (11 tests), `games.py --check`,
  `check_repo.py`, html-validate 11.21.1 on `index.html`, axe (WCAG 2.2 AA and best practice: no violations).
- In Chromium at 1280 and 320 px: sections in the order music, games, projects; the page is not wider than
  the screen; the menu link lands the `games` heading below the sticky bar. Cards per section: music has
  Sleazeburg 64, Sleazeburg 64 for the C64 and SidPlayZero after the three SID cards; games has Horse only.
- Profile repository: 14 unit tests, `games_table.py --check` against the published `games.json` and against
  this branch's, `check_repo.py`.

Not recorded here: the look at the live pages after merging. That happens after this file is merged, and is
reported in the session.

## Dead ends

None.

## Next

Nothing is owed for this task. Candidates for a next one:

- The Codeberg copy of the homepage (see the README) is updated by hand and has neither the games section
  nor the game cards.
- `games.py --markdown` prints every game's row in one list; it could print them per section, as the profile
  README now has them.

## Subagent files

None.
