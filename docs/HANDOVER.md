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
   b. `specs/001-pages/spec.md` and the browser tests in `tests/acceptance/pages/`. Check: every test passes
      against the pages as they are, and fails when the behaviour it names is broken. **Owner merges.**
2. Gates for the pages: Fallow for unused files, unused exports, complexity and import cycles; ESLint for
   unused locals; jscpd over JavaScript, CSS and HTML; a limit on a module's size; a check that every CSS
   class and id is used. Check: `make gates-all` passes on `main` and fails on a planted finding of each
   kind. **Owner merges.**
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
- The pages' content security policy is `script-src 'self'`, which lets same-origin modules load.
- `python3 -m unittest discover` exits 5 when it finds no test (Python 3.12 on), so `make test` looks for
  `tests/acceptance/test_*.py` before it runs there.
- `tools/lint-file` and `tools/test-kit` here are now ahead of the copies in mselin/mselin (the `.cjs` and
  `.mjs` kinds). Step 6 brings them level.

## Changes

- Step 1a: branch `page-tests-runner`.

## Verification

Step 1a, on the branch: `make check-fast`, `make check-shell`, `tools/test-kit` (294 checks) and
`make check-pages` ("no page tests yet") pass. The planned test harness was tried against the portal page as
it is: two tests, about a second.

Not verified yet: the CI job installing Playwright.

## Dead ends

None.

## Next

Step 1b: write `specs/001-pages/spec.md`, then the tests, on a branch from step 1a's.

## Subagent files

None.
