# mselin.github.io

Source for my personal site at https://mselin.github.io, served by GitHub Pages straight from the `main`
branch. There is no build step: what is in the repository is what gets published.

## What is here

| Path | What it is | Published at |
|---|---|---|
| `index.html`, `style.css`, `home.css`, `script.js` | The homepage: how my homelab is built, what runs in it, music, games, utilities, parody and projects | [/](https://mselin.github.io/) |
| `favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `site.webmanifest` | The site icon: a terminal prompt. The `.ico` holds a hand-tuned 16 px version plus 32 and 48 px; the PNGs are for phone home screens. Pages without an icon of their own fall back to `/favicon.ico` | [/favicon.ico](https://mselin.github.io/favicon.ico) |
| [`games.json`](games.json) | The games and apps shown on the homepage and on the [profile page](https://github.com/mselin): name, a line about each, and where to play or download it and read the source. See [The games](#the-games) | [/games.json](https://mselin.github.io/games.json) |
| `darktide/` | A page of its own: the Warhammer 40,000: Darktide mods I use, each with its mod ID and a link to its page on Nexus Mods, and which of them are enabled. The list carries the date it was taken, and the two files it is made from can be downloaded from the page. See [The Darktide mods](#the-darktide-mods). The homepage does not link to this page | `/darktide/` |
| `valheim/` | A page of its own: the Valheim mods I use, each with its author, version and a link to its page on Thunderstore or Hexium, and which of them are enabled. The list carries the date it was taken, and the profile it is made from, exported from the mod manager [Gale](https://github.com/Kesomannen/gale), can be downloaded from the page. See [The Valheim mods](#the-valheim-mods). The homepage does not link to this page | `/valheim/` |
| `umber-devslops/` | A site of its own: Umber DevSlops, a parody of Azure DevOps for teams whose code is written by AI and read by no one, in Myrtle Green and Umber Brown. The first page sells it, and `portal/` is a demo where everything can be clicked and nothing works correctly, on purpose. It has its own style, scripts and icon. Their scripts are sets of modules: `landing.js` for the first page and `portal/script.js` for the demo say in which order to read them. `style.css` holds the look both pages share, and each has a stylesheet for its own parts: `landing.css` and `portal/portal.css`. Nothing is sent anywhere or stored: whatever is done in the demo is gone when the page is reloaded. The homepage links to it under Parody | `/umber-devslops/`, `/umber-devslops/portal/` |
| `devslops/` | A short address for that page: it only redirects there | `/devslops/` |
| `mods.css` | The look of the mod lists on those two pages, on top of `style.css`: that one holds what the homepage and the mod pages share, and `home.css` what only the homepage has | |
| `.github/` | CI, Dependabot settings, the repository check script and the scripts that write the game cards and the two mod pages | |
| [`AGENTS.md`](AGENTS.md), `CLAUDE.md` | The working agreements for coding agents. Codex reads the first; Claude Code reads it through the second | |
| `.claude/`, `.codex/` | Settings for Claude Code and Codex: permission rules, hooks, the roles `test-author`, `implementer` and `reviewer`, and Codex's sandbox profiles | |
| [`Makefile`](Makefile), [`tools/`](tools/) | The checks as `make` targets, the hooks that run them in an agent's session, the gates and the guards CI runs. See [Checks](#checks) | |
| `.gates/` | Settings of the gates: which code and pages they read, the limits, and the suppression comments the owner has approved. Also the settings of the scan for known vulnerabilities | |
| [`.blast-radius-critical`](.blast-radius-critical) | The paths whose changes the owner merges. See [Coding agents](#coding-agents) | |
| [`docs/`](docs/) | Working notes for Claude Code sessions: how a session hands its work over to the next, and where the latest task stands. [`agentic-coding/`](docs/agentic-coding/) is the package that the hooks, roles, gates and tools were made from: the notes, the kit, and a [`HANDOVER.md`](docs/agentic-coding/HANDOVER.md) on applying it to another project. `agentic-coding.zip` is the same folder as one download, written by [`kit_zip.py`](.github/scripts/kit_zip.py) | [/docs/agentic-coding.zip](https://mselin.github.io/docs/agentic-coding.zip) |
| `.nojekyll` | Tells GitHub Pages to publish the files as they are, without running Jekyll | |
| `.htmlvalidate.json` | Settings for the HTML validator | |

The games have repositories of their own, each with its own CI that publishes it with GitHub Pages as a
project site under this address:

| Game | Repository | Published at |
|---|---|---|
| Sleazeburg 64, a top-down crime satire for the browser in the style of a Commodore 64 game, with its Discord presence bridge and desktop app | [mselin/gta-c64](https://github.com/mselin/gta-c64) | [/gta-c64/](https://mselin.github.io/gta-c64/) |
| Sleazeburg 64 for a real Commodore 64, in 6502 assembly | [mselin/Sleazeburg64](https://github.com/mselin/Sleazeburg64) | [/Sleazeburg64/](https://mselin.github.io/Sleazeburg64/) |
| Sleazeburg128, its edition for the Commodore 128 in C128 mode, from the same source | [mselin/Sleazeburg64](https://github.com/mselin/Sleazeburg64) | [/Sleazeburg64/c128/](https://mselin.github.io/Sleazeburg64/c128/) |
| Horse, a Thoroughbred sculpted, rigged, groomed and animated entirely in code, in the browser with three.js | [mselin/horse](https://github.com/mselin/horse) | [/horse/](https://mselin.github.io/horse/) |
| Boomer: the Slop Ages, a small first-person shooter for the Amiga 500, in C and 68000 assembly, with the boot disk and an emulator to play it in on its page | [mselin/boomer-the-slop-ages](https://github.com/mselin/boomer-the-slop-ages) | [/boomer-the-slop-ages/](https://mselin.github.io/boomer-the-slop-ages/) |

SidPlayZero and Zero Battery Optimization are listed with the games, but they are apps for the M5Stack
CardputerZero and not web pages, so nothing of them is published here. Their repositories are
[mselin/sidplayzero](https://github.com/mselin/sidplayzero) and
[mselin/ZeroBatteryOptimization](https://github.com/mselin/ZeroBatteryOptimization).

The browser game lived in this repository's `gta-c64/` folder until 20 November 2026, and moved, with its
history, to its own repository at the same address. Version 0.1.0 of its presence bridge was released from
here, under the tag `gta-c64/tools/presence-bridge/v0.1.0`; later versions are released from the game's
repository.

Every file in the repository can be fetched from the site, including this README. Nothing private belongs
here.

## Running it locally

Serve the folder with any static web server, for example:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000/ . Opening `index.html` directly from disk works too, with one exception: the
two pages under `umber-devslops/`. Their scripts are made of modules, and a browser loads those only from a web
server, so from disk both look as they do without their scripts.

## Checks

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every pull request, on every push to
`main`, and once a week.

| Job | What it checks |
|---|---|
| Site checks | `make check-html`: every HTML page against the HTML standard, with [html-validate](https://html-validate.org/) |
| Repository checks | `make check-fast`. [`check_repo.py`](.github/scripts/check_repo.py): local links and `#anchors` point at something that exists, JSON and SVG files are well-formed, and no private network addresses or private terms are committed, a zip archive's contents included. Then the tests of the scripts, the homepage's game cards match [`games.json`](games.json), the Darktide mod list matches [its files](#the-darktide-mods), the Valheim mod list matches [its profile](#the-valheim-mods), and [`css_used.py`](.github/scripts/css_used.py): every class and id in a stylesheet is used by a page that loads it |
| Page tests | `make check-pages`: what the pages do in a browser, against the acceptance criteria in `specs/`. The tests in `tests/acceptance/pages/` run in [Playwright](https://playwright.dev/), serve the pages from the checkout and hold the clock |
| Guard checks | `make check-shell` and `make check-kit`: shellcheck on the hooks and tools in [`tools/`](tools/), and their tests. `make gates-all`: the change adds no duplicated code, unused code, over-complex function or script over 300 lines, to the scripts or to the pages, and no suppression comment the owner has not approved. See [Gates](#gates). On a pull request also: it changes `specs/` and `tests/acceptance/`, or other files, not both; and its blast radius goes into the run's summary |
| Dependency scan | `make check-deps`: no package that the jobs above install, and no action the workflows use, has a known vulnerability of high or critical severity that a newer release fixes. See [Known vulnerabilities](#known-vulnerabilities) |
| All checks passed | Succeeds only if every job above did. This is the one check that merging requires |

If CI fails only because GitHub cancelled a job that never got a machine ("not acquired by Runner", no steps run),
[`.github/workflows/ci-rerun.yml`](.github/workflows/ci-rerun.yml) re-runs its failed jobs, at most twice, while
that run is still the newest for its branch.

To run the checks yourself:

```bash
make check-fast
```

```bash
make check-full
```

`check-fast` takes about a second and needs no network. It ends with the gates whose analyzers are installed
(`make gates-tools` installs them). `check-full` adds the slower ones: the HTML validator, which `npx` fetches,
shellcheck, the tests of the hooks and tools, the pages in a browser (`make pages-tools` installs Playwright),
every gate, and the scan for known vulnerabilities (`make deps-tools` installs Syft and Grype).

`check_repo.py` also reads an optional `PRIVATE_TERMS` repository secret: host names, domains and similar, one per
line, that must never appear in the repository. A match fails the check and is reported by file and line only,
never by the term itself, because Actions logs on a public repository are public.

### Gates

A gate fails a change only for what the change adds: each analyzer also reads the commit the change started
from, and a finding that was already there does not count. The settings are in `.gates/`.

| Gate | Python scripts in `.github/scripts/` | The pages: their scripts, stylesheets and HTML |
|---|---|---|
| Duplicated code | [jscpd](https://github.com/kucherenko/jscpd), with names and literals taken out: a copy with every name changed is still a copy | The scripts the same way, with their `import` statements left out: one list of imports looks like any other. Stylesheets and HTML as they are written, so two cards of the same shape are not copies, and a pasted block is. The two mod pages are left out by name: their scripts write them in full, from one frame that is read as code |
| Unused code | [vulture](https://github.com/jendrikseipp/vulture) | [Fallow](https://github.com/fallow-rs/fallow): a script that no page loads, an export that nothing imports, scripts that import each other in a circle. [ESLint](https://eslint.org/): a name inside a script that nothing uses, code that can never run. The page tests are read too |
| Complexity and size | [ruff](https://github.com/astral-sh/ruff): a function's cyclomatic complexity is at most 10 | Fallow: cyclomatic complexity at most 10, cognitive complexity at most 15, and a script is at most 300 lines |
| Suppression comments | A new one fails unless the owner has listed it in `.gates/suppressions-approved` | The same |

A stylesheet has no analyzer among these, so `css_used.py` in `make check-fast` covers its unused code: a class
or id that no page uses, and a stylesheet that no page loads. It reads every stylesheet in full, not only
what a change adds.

### Known vulnerabilities

The pages and the scripts use no package: the pages are plain files, and the scripts need only Python. The
checks do. `make check-deps` unpacks every package that a check installs from npm or PyPI, at the version
the [`Makefile`](Makefile) names, into `.deps/`, where nothing runs them.
[`tools/deps-scan`](tools/deps-scan) then has [Syft](https://github.com/anchore/syft) list them, with the
packages they depend on and the actions the workflows use, as a software bill of materials in CycloneDX
JSON, and [Grype](https://github.com/anchore/grype) match that list against its database of advisories.
CI keeps the list with each run, as the artifact `sbom`.

The scan fails on a vulnerability of high or critical severity for which a fixed release exists. The fix
is to move to that release. An exception goes into [`.gates/grype.yaml`](.gates/grype.yaml), with its
reason, and is the owner's to make. A new advisory can fail a package that no change touched, which is
what the weekly run is for. If Grype cannot get its database, the scan fails as well: it cannot judge.

Not in the list: the browser that Playwright downloads, Node and Python themselves, and Syft and Grype,
which [`tools/fetch-release`](tools/fetch-release) installs only if the download has the SHA-256 written
in the `Makefile`.

### Upgrades

Nothing here is taken into use on the day it is released. A release has to be seven days old first:
`COOLDOWN_DAYS` in the [`Makefile`](Makefile). A bad release of a package is usually found and withdrawn
within days, and by then it has not been run here.

| What | How the seven days are kept |
|---|---|
| The npm tools, and every package they depend on | npm and `npx` resolve nothing released in the last seven days. A tool named in the `Makefile` at a newer release fails to install. `make cooldown-date` prints the day |
| The actions in the workflows | Dependabot proposes a release once it is seven days old: `cooldown` in [`.github/dependabot.yml`](.github/dependabot.yml) |
| The Python tools, Syft and Grype | Named by exact version, and Syft and Grype by hash as well, so nothing changes without a pull request. Whoever writes it checks the release date |

A release that fixes a vulnerability does not wait. Dependabot does not hold a security update back. For
an npm package, `COOLDOWN_FLOOR` in the `Makefile` takes the day after the fix was released: npm then takes
what was released before that day, and the seven days apply again by themselves once that day is seven days
old. The [scan](#known-vulnerabilities) says when a fix is there to take.

## Making changes

`main` is protected by a ruleset:

- Every change goes in through a pull request. Pushing straight to `main`, force pushing and deleting the
  branch are blocked.
- The pull request can only be merged once **All checks passed** is green and any review comments are
  resolved. No approvals are needed.
- Nobody can bypass these rules, the repository owner included.

Merging into `main` publishes the change; GitHub Pages usually has it live within a couple of minutes.

The actions in the workflows are pinned to exact commits. Dependabot opens a pull request once a month to
update them.

### Coding agents

[`AGENTS.md`](AGENTS.md) has the working agreements. A session merges its own pull request once the checks
pass, with one exception: the owner merges a change that `tools/blast-radius` calls `high`, which is one to a
guardrail or to the oracle, the paths in [`.blast-radius-critical`](.blast-radius-critical). GitHub cannot tell
a session from the owner, so this rests on the agreement. CI writes the blast radius into the run's summary.

Work that has a spec goes in as two pull requests: `specs/<id>/spec.md` and its tests in `tests/acceptance/`
first, then the implementation, which does not change them. CI refuses a pull request that mixes the two.

In a session the hooks in [`tools/hooks/`](tools/hooks/) lint each file as it is edited, hold the session until
`make check-fast` passes (three tries, then it stops and says so), and keep each role to its own files. Where
the hooks do not load, CI still holds. [`docs/agentic-coding/`](docs/agentic-coding/) has the reasoning, and
what this does not do.

To use the same in another project, download [the package](https://mselin.github.io/docs/agentic-coding.zip)
and follow its `HANDOVER.md`.

## The games

[`games.json`](games.json) lists the games, and both pages that show them follow it. An entry's `play` link
is optional: it is where the game runs in a browser. One with nothing to play in a browser can have a
`download` link instead, to a page to download it from (Sleazeburg128 has one); an entry with neither gets a
Source link only.

- **The homepage.** An entry's `section` says where its card goes: `music`, for the SID things, `games`, or
  `utilities`, for small tools. The cards, between each section's `cards for` markers in
  `index.html`, are written from the file by [`.github/scripts/games.py`](.github/scripts/games.py). After
  changing `games.json`, run it and commit both:

  ```bash
  python3 .github/scripts/games.py
  ```

  CI fails if the cards and the file differ.
- **The profile page,** [github.com/mselin](https://github.com/mselin). Its README has the same games as table
  rows, under Music, Games and Utilities as here; `python3 .github/scripts/games.py --markdown` prints them. The profile
  repository's CI checks its rows against the published [`games.json`](https://mselin.github.io/games.json).

## The Darktide mods

The Darktide page is written by [`.github/scripts/darktide.py`](.github/scripts/darktide.py), its mod list
from three files in `darktide/`:

| File | What it is |
|---|---|
| [`nexmod_list.txt`](darktide/nexmod_list.txt) | What `nexmod list darktide` printed, as it came: each mod's ID on Nexus Mods, its name, the version and the date it was last updated. [nexmod](https://pypi.org/project/nexmod/) is the mod manager |
| [`mod_load_order.txt`](darktide/mod_load_order.txt) | The game's mod load order, from its `mods` folder. A mod is enabled when its folder has a line there that is not commented out with `--` |
| [`mods.json`](darktide/mods.json) | What neither file says. `folders`: which mod a folder is, for a folder whose name is not the mod's name (`uptime` is Uptime 2). `untracked`: the name of a mod that is loaded but is not in nexmod's list. `always_enabled`: the mods that are enabled without a line in the load order |

The page offers the first two for download. To bring the list up to date, replace those two with new ones
and run the script with the time they were taken, in the format `date -R` prints:

```bash
python3 .github/scripts/darktide.py --date "Tue, 08 Dec 2026 15:22:15 +0200"
```

It writes all of `darktide/index.html`: the counts, the date and the table between the comments that name the
script, and the page around them, which is the same for both mod pages
([`modpage.py`](.github/scripts/modpage.py)) but for what the script says about its game. So the page is not
edited by hand: a change to it is made in the script. A folder is matched to a mod by name, so `true_level` is
True Level and `mod_shrine` is ModShrine - Settings Backup and Restore. When the load order loads a folder that
no mod's name matches, the script stops and names it, and the folder needs a line in `mods.json`. CI fails if
the page is not what the script writes from the files.

## The Valheim mods

The Valheim page is written by [`.github/scripts/valheim.py`](.github/scripts/valheim.py), its mod list
from [`valheim/Default.r2z`](valheim/Default.r2z), a profile exported from the mod manager
[Gale](https://github.com/Kesomannen/gale). The profile is a zip archive: its `export.r2x` lists the mods, each
with its version, where Gale got it from and whether it is enabled, and the rest of it is the mods' settings.
The page offers the profile for download, and everything in it is public with it.

To bring the list up to date, replace the profile with a new export and run the script with the time it was
exported, in the format `date -R` prints:

```bash
python3 .github/scripts/valheim.py --date "Tue, 08 Dec 2026 16:53:10 +0200"
```

It writes all of `valheim/index.html`, as the Darktide script does for its page. A mod's name links to its
page where Gale got the mod from, Thunderstore or Hexium; for a mod from anywhere else the script stops and
asks where the pages of that source are. CI fails if the page is not what the script writes from the profile.

An export can hold files named after the Valheim character that was played with the profile, such as
`QuickStackStore_player_<number>.dat`. The published profile has none; to take them out of a new export:

```bash
zip -d valheim/Default.r2z 'BepInEx/config/*_player_*.dat'
```

## Codeberg copy

The homepage is also published at https://bjaerni.codeberg.page, from the `pages` branch of
[codeberg.org/bjaerni/pages](https://codeberg.org/bjaerni/pages). That copy is updated by hand and does not
include the game.

## Licence

- **The homepage** (`index.html`, `style.css` and `script.js`) is © 2026 Mika Selin, licensed under
  [Creative Commons Attribution-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/)
  (CC BY-SA 4.0). You may copy, share and adapt it, commercially too, as long as you credit Mika Selin with
  a link to https://mselin.github.io, say if you changed it, and release your version under the same licence.
  The full text is in [`LICENSES/CC-BY-SA-4.0.txt`](LICENSES/CC-BY-SA-4.0.txt).
- **The games** are in their own repositories, under their own licences: see
  [mselin/gta-c64](https://github.com/mselin/gta-c64) and [mselin/Sleazeburg64](https://github.com/mselin/Sleazeburg64).
