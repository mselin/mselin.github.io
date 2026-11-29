# Handover

Working state for Claude Code sessions, kept as [`HANDOVER-PROTOCOL.md`](HANDOVER-PROTOCOL.md) says. This
repository leads; the task also touches the profile repository, mselin/mselin.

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
   homepage shows Horse under games. **In progress:** the profile one is open, this repository's is next.

## Established

- The four game cards sit in the `music` section of `index.html`, between one pair of markers, written from
  `games.json` by `.github/scripts/games.py` (`homepage()`); CI runs `games.py --check`.
- The profile README has the same four games as rows of its Music table. Its CI (`games_table.py --check`)
  compares each row with the published https://mselin.github.io/games.json and finds a row by its link, in
  any table, so moving a row between tables does not depend on this repository being merged first.
- The top menu scrolls sideways on a narrow screen (`style.css`, `nav .wrap { overflow-x: auto }`), so one
  more link cannot break it.
- Decision: only the Horse card moves, as asked. Sleazeburg 64, its C64 version and SidPlayZero stay under
  music, where the SID and C64 things are. Moving one later is a one-word change to its `section`.
- Decision: `section` is required for every entry, so nothing lands in a section by default.

## Changes

- mselin/mselin.github.io, branch `games-section`:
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

Not verified yet: CI on the pull requests, and the live pages after merging.

## Dead ends

None.

## Next

Open the pull request for branch `games-section` here, put its number under Changes, wait for
"All checks passed" on both pull requests and merge each with a merge commit at the tested commit. Then load
https://mselin.github.io/ and check Horse is under games.

## Subagent files

None.
