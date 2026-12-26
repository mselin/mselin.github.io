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
      Status: branch `page-modules`, in a pull request.
   b. The stylesheets: a page loads what its own parts need and no other page's; unused rules removed.
   c. The mod pages written in full by their generator, so that their shared head and footer have one
      source. The pages stay the same byte for byte.
   d. The duplication gate leaves out a page that a generator writes in full: `--check` already proves
      such a page holds nothing else. **Owner merges.**
   e. The icons that the product page and the demo both hold, in one file that both use.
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

- Measured on `main` before the rewrite: the pages' JavaScript was 947 lines in three files, with no
  function over complexity 9 and no clone; the HTML has four clones (41 lines), mostly between the mod pages.
- Fallow finds an unused file and an unused export from a page's `<script type="module">`, with no build,
  but not an unused local function; ESLint does. Releases 3.59.0 and 4.0.1 give the same results; the
  `Makefile` names 3.59.0, and 4.0.1 is seven days old on 2026-12-31.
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
- The portal's script is 18 modules in `umber-devslops/portal/`, the largest 262 lines (`boards.js`).
  `script.js` starts the services by calling them in the page's order. That order is part of what the page
  does: it decides the order of the random draws. Importing a service does nothing by itself, because
  modules run in the order of their dependencies, which is not the page's.
- A service gets what it needs from another through a named export (`boardItems()`, `fileNames()`,
  `isRunning()`), and the imports make no circle: search and Slopilot read the services, and
  boards → repos → pipelines.
- A module script does not load from `file://`. Opened from disk, the portal looks as it does without
  its script; the README says so.
- With names and literals taken out, jscpd reads any seven import statements as a copy of any other
  seven. `ignorePattern` in `.gates/jscpd.json` leaves import statements out (pull request 72). Five
  one-line calls of one shape in a row (`$('id').addEventListener('event', name);`) are a copy of
  themselves one line down as well: that is settled in the code, by keeping such runs to four.
- `css_used.py` reads every stylesheet in full on each run, and follows a script's imports. A class name
  that a script puts together while the page runs is not found.
- The four HTML clones are still there (the two mod pages' head and footer, the product page's and the
  portal's header). A change to one of them makes it a new clone, and the gate fails: step 4 removes them.
  The mod pages' shared parts will still be the same text in two generated files, so step 4 also has to
  say how the gate reads generated pages.
- The scan and the cool-down are described in the README ("Known vulnerabilities", "Upgrades"). Not there:
  a new version of Syft or Grype needs its new SHA-256 in the `Makefile`, and pip and pipx have no date
  limit, so the Python tools are exact versions, checked by hand.

## Changes

- Steps 1 to 2c, merged: pull requests 64, 65, 67, 68, 69 and 70 here, 24 and 25 in mselin/mselin. What
  each added is in the README and in its commit message.
- Step 3, merged: the modules in `umber-devslops/portal/`; `ignorePattern` in `.gates/jscpd.json`.
- Step 5, merged: the five generators with `main` first, `modpage.parts` and `modpage.for_game`;
  `check_repo.py` with `check_file`, and `test_check_repo.py`.
- Step 6, merged in mselin/mselin: its two generators the same way, with `play_snake` split into
  functions on one dict of the game's state; `check_repo.py` with tests; `tools/gates/run`,
  `tools/lint-file` and `tools/test-kit` copied from this repository.
- Step 4a, branch `page-modules`: `landing.js` is an entry module for `bill.js`, `questions.js` and
  `sales.js`; `dom.js` moved up to `umber-devslops/`, where both pages import it; the home page's
  `script.js` stays a plain script, so that the home page does the same from disk.

## Verification

Steps 1 to 2c, merged: the page tests caught 122 of 123 deliberate breaks of the site (the other is under
Established). In `tools/test-kit` a planted finding of each kind fails its gate, an old package or action
fails the scan, and a tool named at a release under seven days old fails to install.

Step 3, merged: the page tests pass unchanged. A walk of 141 actions through every service, with four
seeds for the random draws, shows the same page after every action as before the rewrite. The published
portal loads its 18 modules and works.

Steps 5 and 6, merged: old and new scripts write the same pages, and play the same 210 Snake games and
25 games of Life move for move. `check_repo.py` has nine tests in each repository; they pass on the old
script too, and each of fifteen deliberate breaks fails one. No test holds the Darktide page's "0 not
enabled".

Step 4a, on its branch: a recording of the product page (the sliders, the questions, the sales chat) and
of the home page (what it types, every tenth of a second for two minutes, with and without motion) is
the same as on `main`, and differs with one deliberate change. The portal's walk is still the same. The
page tests pass unchanged, 219 of 219. `make check-fast`, `make gates-all`, `make check-html` pass.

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

Step 4b, on a branch from `main` once 4a is merged: the stylesheets. Find, for each rule of `style.css`
and `umber-devslops/style.css`, which pages use it; move what only one page uses into a stylesheet that
only that page loads. Before the first edit, take full-page screenshots of every page at two widths, and
compare them afterwards: a recording of the document does not show a lost rule.

## Subagent files

None.
