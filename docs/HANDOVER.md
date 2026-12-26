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
3. `umber-devslops/portal/script.js` (847 lines, nine services in one function) becomes an entry module, a
   module per service and shared helpers. Check: the page tests pass unchanged.
4. `umber-devslops/landing.js` and `script.js` in the same style; the stylesheets split by page part, unused
   selectors removed; the mod pages' shared head and footer written by their generator. Check: the page
   tests, html-validate, and the duplication report has no HTML clone left.
5. The Python scripts here: literate order and prose, `parts()` shared in `modpage.py`, `check_repo.py`'s
   `main` under the complexity limit. Check: the unit tests pass unchanged. `check_repo.py` is a guardrail:
   **owner merges** that part.
6. The same for the three scripts of mselin/mselin.

## Established

- Measured on `main` before the rewrite: the pages' JavaScript is 947 lines in three files; no function is
  over complexity 9; jscpd finds no clone in the JavaScript or the CSS, and four in the HTML (41 lines),
  mostly between `darktide/index.html` and `valheim/index.html`.
- Fallow 4.0.1, tried on a four-file page without a build: it finds the unused file and the unused export
  from the page's `<script type="module">`. It does not find an unused local function; ESLint does.
- A page test serves the pages from the checkout at `https://mselin.github.io` through Playwright's request
  routing, so there is no server and no port. It holds the clock and `Math.random`.
- The harness is `tests/acceptance/pages/site.cjs`. `SITE_ROOT=<directory>` runs the tests against another
  copy of the site: that is how they are tried against a script broken on purpose.
- The spec ends with "Known, and not tested": what the pages do today that no test checks. Step 3 keeps
  those too. A comparison of the portal before and after, kept out of the repository, is planned for it.
- One deliberate break has no effect a visitor could see, so no test can catch it: without the script's
  `$('item-heading').focus()` the browser's `showModal()` still puts the focus on that heading.
- The pages' content security policy is `script-src 'self'`, which lets same-origin modules load.
- The gates, as set in `.gates/`: Fallow reads from each `index.html` and each page test
  (`.gates/fallow.json`: cyclomatic 10, cognitive 15, 300 lines to a script; a value at the limit passes).
  ESLint runs through `GATE_DEAD_CMD`, with a comment that switches a rule off ignored. jscpd runs twice
  over `GATE_DUP_SRC`: code with names taken out, markup and stylesheets as written.
- Fallow passes no options from `fallow.json` at the root: the file has to be given with `--config`, which
  the gate runner does. It does not read `.gates/`, so the ESLint files there are not "unused files".
- A gate judges what a change adds, so `umber-devslops/portal/script.js` (847 lines) passes until it grows
  by five lines or more. Step 3 splits it.
- `css_used.py` reads every stylesheet in full on each run. A class name that a script puts together while
  the page runs is not found: step 3 writes class names in full.
- The four HTML clones are still there (the two mod pages' head and footer, the product page's and the
  portal's header). A change to one of them makes it a new clone, and the gate fails: step 4 removes them.
  The mod pages' shared parts will still be the same text in two generated files, so step 4 also has to
  say how the gate reads generated pages.
- `python3 -m unittest discover` exits 5 when it finds no test (Python 3.12 on), so `make test` looks for
  `tests/acceptance/test_*.py` before it runs there.
- `tools/lint-file` and `tools/test-kit` here are now ahead of the copies in mselin/mselin (the `.cjs` and
  `.mjs` kinds). Step 6 brings them level.

## Changes

- Step 1a: pull request 64, merged.
- Step 1b: pull request 65, merged. 71 criteria; 219 tests in 13 files. The test-author role wrote the files
  for criteria 8 to 71, one agent per group of services.
- Step 2: pull request 67, merged, took a rule that no page uses out of `style.css`: the new check found it.
  Branch `page-gates`: the settings in `.gates/`, `css_used.py` with its tests, `GATE_DUP_SRC` and
  `GATE_DUP_CONFIGS` in `tools/gates/run` (and in the package's `fixes/`, with the archive rebuilt), the
  analyzers in `make gates-tools`, the tests of the gates in `tools/test-kit`.

## Verification

Step 1a, on the branch: `make check-fast`, `make check-shell`, `tools/test-kit` (294 checks) and
`make check-pages` ("no page tests yet") pass. The planned test harness was tried against the portal page as
it is: two tests, about a second.

Step 1b, on its branch: `make check-pages` passes 219 of 219, in about 35 seconds here and in CI, where
the whole "Page tests" job takes 71 seconds. Three runs on a busy machine passed as well. Against 123
copies of the site with one deliberate break each, the tests caught 122; the other is the one under
Established. The harness fails a test whose page stores something, asks another site for a file, or
raises an error.

Step 2, on its branch: `make check-fast`, `make check-shell`, `make check-pages` and `make gates-all` pass.
`tools/test-kit` passes 358 checks: on a small site under this repository's settings, a planted finding of
each kind fails its gate (a script no page loads, an unused export, an unused function, an import circle, a
function over the limit, a script over 300 lines, a renamed copy of a script, pasted markup, pasted
stylesheet rules), and a new card of the usual shape passes. `css_used.py` has unit tests; 20 deliberate
breaks of it were each caught by them. The kit's own harness passes 207 checks with the changed runner, as
without it; its one failure is a host this machine cannot reach.

Not verified: any browser but Chromium. The gates in CI with the analyzers installed by `make gates-tools`
(first run is the pull request's).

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

When the owner has merged the pull request of `page-gates`: step 3, on a branch from `main`. Split
`umber-devslops/portal/script.js` into an entry module, a module per service and shared helpers, with the
page tests unchanged and passing, and the gates of step 2 passing. Before the first edit, save what the
portal shows after a fixed list of actions, to compare with afterwards; that comparison stays out of the
repository.

## Subagent files

None.
