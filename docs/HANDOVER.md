# Handover

Working state for Claude Code sessions, kept as [`HANDOVER-PROTOCOL.md`](HANDOVER-PROTOCOL.md) says. This
repository leads; step 6 is in the profile repository, mselin/mselin.

## Task

After this kit is tested, merged and deployed, let's plan for code rewrite so that things are done in literary
programming conventions. And for the web pages in modular sense, so there are appropriate modules, code
complexity, dead code and duplicate checks in place.

The owner's choices: literate style in ordinary source files, not Markdown that is tangled into code; and
browser tests that pin what the pages do, merged before any page is rewritten. No build step: the pages load
ES modules as they are.

Added while step 2 was in review: "Lets also add grype, syft sbom to the procedure, so vulnerable packages
used are detected." And then: "For package upgrades recommend a cool down period, so the latest packages
aren't immediately taken into use unless it is for security reasons."

## Plan

One pull request per line. The owner merges the ones marked so: they change the oracle or a guardrail.

1. a. The runner for page tests (`make check-pages`, the CI job "Page tests") and the literate conventions
      in `.claude/rules/source-style.md`. Check: CI is green with no page tests yet. **Owner merges.**
      Status: merged, pull request 64.
   b. `specs/001-pages/spec.md` and the browser tests in `tests/acceptance/pages/`. Check: every test passes
      against the pages as they are, and fails when the behaviour it names is broken. **Owner merges.**
      Status: merged, pull request 65.
2. Gates for the pages: Fallow for unused files, unused exports, complexity and import cycles; ESLint for
   unused locals; jscpd over JavaScript, CSS and HTML; a limit on a module's size; a check that every CSS
   class and id is used. Check: `make gates-all` passes on `main` and fails on a planted finding of each
   kind. **Owner merges.**
   Status: merged, pull request 68.
   b. The scan for known vulnerabilities: Syft lists what the checks install and the actions the workflows
      use, Grype fails a high or critical one that has a fix. Check: `make check-deps` passes as things
      are and fails with an old package planted. **Owner merges.**
      Status: merged, pull request 69; in mselin/mselin, its pull request 24.
3. `umber-devslops/portal/script.js` (847 lines, nine services in one function) becomes an entry module, a
   module per service and shared helpers. Check: the page tests pass unchanged.
   Status: merged, pull requests 72 (the gate's setting for imports) and 73.
4. The rest of the pages. Check for all of it: the page tests pass unchanged, html-validate passes, and the
   duplication report has no HTML clone left.
   a. `umber-devslops/landing.js` and the home page's `script.js` in the same style as the portal's.
      Status: merged, pull request 76.
   b. The stylesheets: a page loads what its own parts need and no other page's; unused rules removed.
      Status: merged, pull requests 77 (Umber DevSlops) and 79 (the home page and the mod pages).
   c. The mod pages written in full by their generator, so that their shared head and footer have one
      source. The pages stay the same byte for byte.
      Status: merged, pull request 78.
   d. The gates' settings: the duplication gate leaves out a page that a generator writes in full
      (`--check` already proves such a page holds nothing else), and reads `home.css`. **Owner merges.**
   e. The icons that the product page and the demo both hold, in one file that both use.
      Status: branch `umber-icons`, in a pull request.
5. The Python scripts here: literate order and prose, `parts()` shared in `modpage.py`, `check_repo.py`'s
   `main` under the complexity limit. Check: the unit tests pass unchanged. `check_repo.py` is a guardrail:
   **owner merges** that part.
   Status: merged, pull requests 74 (the generators) and 75 (`check_repo.py`, with tests it did not have).
   c. The cool-down: nothing is taken into use before it is seven days old, a security fix excepted.
      Check: a tool named at a newer release fails to install, and installs with the floor set.
      **Owner merges.** Status: merged, pull request 70; in mselin/mselin, its pull request 25.
6. The same for the three scripts of mselin/mselin, with its gates' runner brought level.
   Status: merged in mselin/mselin, its pull requests 27 (the generators), 28 (`check_repo.py`) and 29
   (the runner).

## Established

- Fallow finds an unused file and an unused export from a page's `<script type="module">`, with no build,
  but not an unused local function; ESLint does. The `Makefile` names Fallow 3.59.0; 4.0.1 gives the same
  results and is seven days old on 2026-12-31.
- A page test serves the pages from the checkout through Playwright's request routing: no server, no
  port. `SITE_ROOT=<directory>` runs the tests against another copy of the site, which is how they are
  tried against a script broken on purpose. The spec ends with "Known, and not tested".
- The gates are described in the README. Fallow takes its options with `--config`, which the runner
  gives. A value at a limit passes.
- A page's script is an entry module that starts its parts in the page's order, and that order is part
  of what the portal does: it decides the order of the random draws. A service gets what it needs from
  another through a named export, and the imports make no circle.
- A module script does not load from `file://`: opened from disk, the two Umber DevSlops pages look as
  they do without script. The home page's script is a plain script for that reason.
- With names and literals taken out, jscpd reads any seven import statements as a copy of any other
  seven: `ignorePattern` in `.gates/jscpd.json` leaves them out. Five one-line calls of one shape in a
  row are a copy of themselves one line down: keep such runs to four.
- `css_used.py` reads every stylesheet in full on each run, and follows a script's imports. A class name
  that a script puts together while the page runs is not found.
- Three HTML clones are left, all between the two mod pages, which are generated files with one source
  (4d). A change to one of them makes it a new clone, and the gate fails.
- `GATE_DUP_SRC` in `.gates/gates.conf` names the root's files one by one: a new file beside
  `style.css` is not read by the duplication gate until it is named there.
- Splitting a stylesheet changes which of two equally specific rules comes last. It did once, for the
  paragraphs of a panel inside a banner; only a comparison of computed styles shows it.
- The scan and the cool-down are described in the README. Not there: a new version of Syft or Grype
  needs its new SHA-256 in the `Makefile`, and pip and pipx have no date limit, so the Python tools are
  exact versions, checked by hand.

## Changes

- Steps 1 to 3, 4a, 5 and 6 are merged: what each changed is in the README and in its commit messages.
- Step 4b, Umber DevSlops, merged: `style.css` keeps what both pages use, the rest is in `landing.css`
  and `portal/portal.css`, each loaded after it.
- Step 4c, merged: `modpage.FRAME` is the page around the list, `frame()` puts a game's texts into it
  (`ABOUT` in each script), and `whole(rows, when)` from `for_game` is the page in full. `main` writes
  and checks that, and reads the page only for the time its list was taken.
- Step 4b, the rest, merged: `style.css` keeps what the home page and the mod pages share; `home.css`
  is the home page's own, loaded after it; `.dot.wip` moved to `mods.css`; `.card h3 em` is gone.
- Step 4e, branch `umber-icons`: each icon is a file in `umber-devslops/icons/`, white as drawn, and
  both pages show it with `<img>`, as they already did the logo. The `<symbol>` blocks are gone.

## Verification

Merged steps. The page tests caught 122 of 123 deliberate breaks of the site; the other has no effect a
visitor could see. In `tools/test-kit` a planted finding of each kind fails its gate, an old package
fails the scan, and a tool under seven days old fails to install. The portal (a walk of 141 actions,
four seeds), the product page and the home page show the same after every action as before their
rewrites. Old and new Python scripts write the same pages and play the same games move for move;
`check_repo.py` has nine tests in each repository. No test holds the Darktide page's "0 not enabled".

Step 4b, Umber DevSlops, merged. What the browser lays out on every page (each element, its `::before`
and `::after`, each run of text: where it is and all 480 computed properties) was the same as before in
264 states over seven setups, and in 464 more with the pointer on things and the focus moving. The
recorders are not in the repository; the next stylesheet change needs them written again.

Step 4c, merged: both pages come out the same byte for byte; a hand edit outside the list fails
`--check`; ten new tests, and fourteen deliberate breaks of the new code each fail one.

Step 4b, the rest, merged: drawn the same as before in the 264 and the 464 states. The recorder
wobbles rarely: one run of four differed in one link of the demo at 500 pixels.

Step 4e, on its branch. Sixteen full-page pictures of the two pages (1280 and 500 pixels, light and
dark, with and without script): the demo's eight are the same pixel for pixel; the product page's
eight differ in 4 to 12 rows of pixels, by 1 of 255 in a colour, at the edges of its icons. Everything
but the icons themselves is laid out and styled the same in the 264 states. The page tests pass
unchanged; `make check-fast`, `make gates-all`, `make check-html` pass. The pages' duplication report
has three clones left, all between the two mod pages.

Not verified: any browser but Chromium. The weekly run, and who GitHub tells when it fails. That
Dependabot keeps to the cool-down.

## Dead ends

- `page.clock.install()` alone does not hold the page's clock: it runs on in real time. The harness calls
  `page.clock.pauseAt()` before the page loads, which holds it from the first timer on and through a reload.
- Agents that share one scratch directory overwrote each other's files. Give each a directory of its own.
- jscpd with names and literals taken out is no use on markup: every card of the home page is a copy of
  the next. Hence the second settings file.
- A file in `GATE_SRC` that is not Python: ruff takes a file named to it for Python and reports thousands
  of syntax errors. Hence `GATE_DUP_SRC`.
- Fallow's own `health --css` lists unused classes as candidates only, and named one that a script uses.

## Next

Step 4d, a pull request of its own for the owner, on a branch from `main` once `home-styles` is
merged (jscpd stops at a path that is not there): in `.gates/jscpd-pages.json`, leave
`darktide/index.html` and `valheim/index.html` out (their one source is `modpage.FRAME`, which the gate
reads as Python, and `--check` proves they hold nothing else); in `.gates/gates.conf`, name `home.css`
in `GATE_DUP_SRC`; a case for each in `tools/test-kit`; a sentence in the README. Then 4e.

Found on the way, not fixed: in the demo, the reduced-motion rule names `*` but not `*::before`, so
the knob of a switch in Settings still slides for a visitor who asked for less motion.

## Subagent files

None.
