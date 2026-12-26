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
   Status: branch `page-gates`, in a pull request for the owner.
   b. The scan for known vulnerabilities: Syft lists what the checks install and the actions the workflows
      use, Grype fails a high or critical one that has a fix. Check: `make check-deps` passes as things
      are and fails with an old package planted. **Owner merges.**
      Status: branch `deps-scan`, on top of `page-gates`, in pull request 69 for the owner. The same in
      mselin/mselin: its pull request 24, from its `main`, for the owner.
3. `umber-devslops/portal/script.js` (847 lines, nine services in one function) becomes an entry module, a
   module per service and shared helpers. Check: the page tests pass unchanged.
4. `umber-devslops/landing.js` and `script.js` in the same style; the stylesheets split by page part, unused
   selectors removed; the mod pages' shared head and footer written by their generator. Check: the page
   tests, html-validate, and the duplication report has no HTML clone left.
5. The Python scripts here: literate order and prose, `parts()` shared in `modpage.py`, `check_repo.py`'s
   `main` under the complexity limit. Check: the unit tests pass unchanged. `check_repo.py` is a guardrail:
   **owner merges** that part.
   Status: the two mod pages' scripts, `modpage.py`, `games.py` and `kit_zip.py` are done, on branch
   `python-literate`. `check_repo.py` and `css_used.py` are left, for a pull request the owner merges.
   c. The cool-down: nothing is taken into use before it is seven days old, a security fix excepted.
      Check: a tool named at a newer release fails to install, and installs with the floor set.
      **Owner merges.** Status: branch `upgrade-cooldown`, on top of `deps-scan`, in a pull request for
      the owner; the same in mselin/mselin, on top of its `deps-scan`.
6. The same for the three scripts of mselin/mselin, with its gates' runner brought level.

## Established

- Measured on `main` before the rewrite: the pages' JavaScript is 947 lines in three files; no function is
  over complexity 9; jscpd finds no clone in the JavaScript or the CSS, and four in the HTML (41 lines),
  mostly between `darktide/index.html` and `valheim/index.html`.
- Fallow finds an unused file and an unused export from a page's `<script type="module">`, with no build.
  It does not find an unused local function; ESLint does. Releases 3.59.0 and 4.0.1 give the same results
  on the gates' tests and the same limits. `page-gates` names 4.0.1, which was a day old; `upgrade-cooldown`
  names 3.59.0. 4.0.1 is seven days old on 2026-12-31.
- A page test serves the pages from the checkout through Playwright's request routing: no server, no
  port. The harness is `tests/acceptance/pages/site.cjs`; `SITE_ROOT=<directory>` runs the tests against
  another copy of the site, which is how they are tried against a script broken on purpose.
- The spec ends with "Known, and not tested": what the pages do today that no test checks. Step 3 keeps
  those too.
- One deliberate break has no effect a visitor could see, so no test can catch it: without the script's
  `$('item-heading').focus()` the browser's `showModal()` still puts the focus on that heading.
- The pages' content security policy is `script-src 'self'`, which lets same-origin modules load.
- The gates are described in the README. Fallow takes no options from a `fallow.json` at the root: the
  file is given with `--config`, which the gate runner does. It does not read `.gates/`, so the ESLint
  files there are not "unused files". A value at a limit passes.
- A gate judges what a change adds, so `umber-devslops/portal/script.js` (847 lines) passes until it grows
  by five lines or more. Step 3 splits it.
- `css_used.py` reads every stylesheet in full on each run. A class name that a script puts together while
  the page runs is not found: step 3 writes class names in full.
- The four HTML clones are still there (the two mod pages' head and footer, the product page's and the
  portal's header). A change to one of them makes it a new clone, and the gate fails: step 4 removes them.
  The mod pages' shared parts will still be the same text in two generated files, so step 4 also has to
  say how the gate reads generated pages.
- `tools/lint-file` and `tools/test-kit` here are now ahead of the copies in mselin/mselin (the `.cjs` and
  `.mjs` kinds). Step 6 brings them level.
- The scan lists about a hundred packages and three actions, in about ten seconds once Grype has its
  database (4 GB unpacked, from `grype.anchore.io`). Syft reads an action's version from the comment after
  its pinned commit. Reading a directory, it takes npm packages from a lock file only, so
  `.gates/syft.yaml` adds the cataloguer for installed packages.
- `tools/deps-scan` exits 3, not 0, when it cannot judge: Syft or Grype missing, no package found, no
  database. Grype refuses a database more than five days old.
- A new version of Syft or Grype needs its new SHA-256 in the `Makefile`, from the release's checksums.
- The cool-down, in the `Makefile`: `npm_config_before` is exported as the day `COOLDOWN_DAYS` ago, and
  npm and npx then resolve nothing released on that day or later (`ETARGET` for a tool named at a newer
  release). When this was written, CI was taking 11 of the tools' dependencies at releases under a week
  old. `COOLDOWN_FLOOR` is the exception: a later day that wins until the cool-down passes it.
- npm has no way to let one package through, so the floor lets in everything released before it. pip 24
  and pipx have no date limit: the Python tools, Syft and Grype are exact versions, checked by hand.
- Dependabot's `cooldown` holds version updates only, and is three days when it is not set.

## Changes

- Step 1: pull requests 64 and 65, merged. 71 criteria; 219 tests in 13 files.
- Step 2: pull request 67, merged, took a rule that no page uses out of `style.css`: the new check found it.
  Branch `page-gates`: the settings in `.gates/`, `css_used.py` with its tests, `GATE_DUP_SRC` and
  `GATE_DUP_CONFIGS` in `tools/gates/run` (and in the package's `fixes/`, with the archive rebuilt), the
  analyzers in `make gates-tools`, the tests of the gates in `tools/test-kit`.
- Step 2b, branch `deps-scan`: `tools/deps-scan`, `tools/fetch-release`, `.gates/syft.yaml`,
  `.gates/grype.yaml`, `make check-deps` and `make deps-tools`, the CI job "Dependency scan" with the list
  kept as the artifact `sbom`, a weekly run of CI, and their tests in `tools/test-kit`.
- Step 2c, branch `upgrade-cooldown`: `COOLDOWN_DAYS`, `COOLDOWN_FLOOR` and `make cooldown-date` in the
  `Makefile`, Fallow at 3.59.0, `cooldown` in `.github/dependabot.yml`, "Upgrades" in `AGENTS.md` and the
  README, tests in `tools/test-kit`.
- Step 5, branch `python-literate`: the five scripts in the order that explains them, `main` first. What a
  mod page writes around its rows is `modpage.parts`, and `modpage.for_game` gives a script its
  `markers`, `taken` and `write`.

## Verification

Step 1, merged: `make check-pages` passes 219 of 219, in about 35 seconds here and in CI. Against 123
copies of the site with one deliberate break each, the tests caught 122; the other is under Established.

Step 2, on its branch: `make check-fast`, `make check-shell`, `make check-pages` and `make gates-all` pass.
In `tools/test-kit`, on a small site under this repository's settings, a planted finding of each kind
fails its gate, and a new card of the usual shape passes. `css_used.py` has unit tests; 20 deliberate
breaks of it were each caught by them. The kit's own harness passes 207 checks with the changed runner.

Step 2b, on its branch: `make check-deps` passes. With lodash 4.17.20 added to the npm tools it fails and
names the release with the fix; the same with urllib3 1.24.1 added to the Python tools. With those lodash
advisories listed in `.gates/grype.yaml`, in a copy, it passes. In `tools/test-kit`: a wrong hash installs
nothing; an old package and an old action each fail the scan; a directory with no package fails it too.
In CI, both repositories: "Dependency scan" passes in about 70 seconds and keeps the list; the tests of
the scan run in "Guard checks", none skipped.

Step 2c, on its branch, with the npm tools installed under the cool-down: `make check-fast`,
`make check-shell`, `make gates-all`, `make check-html` and `make check-deps` pass, and `tools/test-kit`
passes 388 checks. `make check-deps` with Fallow named at 4.0.1 fails in npm; with
`COOLDOWN_FLOOR=2026-12-25` as well, it passes.

Step 5, on its branch: the unit tests pass unchanged, 61 of 61, and the four `--check` runs pass, so the
pages written are the same byte for byte. Old and new scripts were also run on made-up lists (no mods, all
enabled, none enabled, names with `&`, `<` and quotes): 64 outputs, all the same. With "0 not enabled" left
out on the Darktide page as well, that comparison differs and the unit tests do not: no test holds that
line. `make check-fast` and `make gates-all` pass.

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

When the owner has merged pull request 68 (`page-gates`), then 69 (`deps-scan`), then the one of
`upgrade-cooldown` (each is based on the one before, and GitHub moves it to `main` when that merges):
step 3, on a branch from `main`. Split
`umber-devslops/portal/script.js` into an entry module, a module per service and shared helpers, with the
page tests unchanged and passing, and the gates of step 2 passing. Before the first edit, save what the
portal shows after a fixed list of actions, to compare with afterwards; that comparison stays out of the
repository.

## Subagent files

None.
