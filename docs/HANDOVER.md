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
   Status: branch `portal-modules`, in a pull request on top of pull request 72 (`gate-dup-imports`),
   which leaves import statements out of the duplication gate and is the owner's to merge.
4. `umber-devslops/landing.js` and `script.js` in the same style; the stylesheets split by page part, unused
   selectors removed; the mod pages' shared head and footer written by their generator. Check: the page
   tests, html-validate, and the duplication report has no HTML clone left.
5. The Python scripts here: literate order and prose, `parts()` shared in `modpage.py`, `check_repo.py`'s
   `main` under the complexity limit. Check: the unit tests pass unchanged. `check_repo.py` is a guardrail:
   **owner merges** that part.
   Status: the two mod pages' scripts, `modpage.py`, `games.py` and `kit_zip.py` are merged, pull
   request 74. `check_repo.py` and `css_used.py` are left, for a pull request the owner merges.
   c. The cool-down: nothing is taken into use before it is seven days old, a security fix excepted.
      Check: a tool named at a newer release fails to install, and installs with the floor set.
      **Owner merges.** Status: merged, pull request 70; in mselin/mselin, its pull request 25.
6. The same for the three scripts of mselin/mselin, with its gates' runner brought level.

## Established

- Measured on `main` before the rewrite: the pages' JavaScript was 947 lines in three files, with no
  function over complexity 9 and no clone; the HTML has four clones (41 lines), mostly between the mod pages.
- Fallow finds an unused file and an unused export from a page's `<script type="module">`, with no build.
  It does not find an unused local function; ESLint does. Releases 3.59.0 and 4.0.1 give the same results
  on the gates' tests and the same limits. The `Makefile` names 3.59.0; 4.0.1 is seven days old on
  2026-12-31.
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
- `tools/lint-file` and `tools/test-kit` here are now ahead of the copies in mselin/mselin (the `.cjs` and
  `.mjs` kinds). Step 6 brings them level.
- The scan lists about a hundred packages and three actions. Grype's database is 4 GB unpacked, from
  `grype.anchore.io`. Syft reads an action's version from the comment after its pinned commit, and takes
  npm packages from a lock file only, so `.gates/syft.yaml` adds the cataloguer for installed packages.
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
- Step 2, merged: pull request 67 took a rule that no page uses out of `style.css`. Pull request 68: the
  settings in `.gates/`, `css_used.py` with its tests, `GATE_DUP_SRC` and `GATE_DUP_CONFIGS` in
  `tools/gates/run`, the analyzers in `make gates-tools`, the tests of the gates in `tools/test-kit`.
- Step 2b, merged, pull request 69: `tools/deps-scan`, `tools/fetch-release`, `.gates/syft.yaml`,
  `.gates/grype.yaml`, `make check-deps` and `make deps-tools`, the CI job "Dependency scan" with the list
  kept as the artifact `sbom`, a weekly run of CI.
- Step 2c, merged, pull request 70: `COOLDOWN_DAYS`, `COOLDOWN_FLOOR` and `make cooldown-date` in the
  `Makefile`, Fallow at 3.59.0, `cooldown` in `.github/dependabot.yml`, "Upgrades" in `AGENTS.md`.
- Step 3, branch `portal-modules`: the modules in `umber-devslops/portal/`, and `index.html` there loads
  `script.js` as a module. Branch `gate-dup-imports`, pull request 72: `ignorePattern` in
  `.gates/jscpd.json`, with its cases in `tools/test-kit`.
- Step 5, merged, pull request 74: the five scripts in the order that explains them, `main` first. What a
  mod page writes around its rows is `modpage.parts`, and `modpage.for_game` gives a script its
  `markers`, `taken` and `write`.

## Verification

Step 1, merged: `make check-pages` passes 219 of 219. Against 123 copies of the site with one deliberate
break each, the tests caught 122; the other is under Established.

Steps 2, 2b and 2c, merged: in `tools/test-kit` a planted finding of each kind fails its gate, an old
package or action fails the scan, and a tool named at a release under seven days old fails to install.

Step 3, on its branch: `make check-pages` passes 219 of 219, with the tests unchanged. A walk of 141
actions through every service was recorded on `main` and on the branch, with four seeds for the random
draws: the document, the focus, the scroll position and the form values are the same after every action.
With two services started in the other order, the walk differs. Every literal of the old script is in
the modules. `make check-fast`, `make check-html` and `make gates-all` pass, the last with the setting of
pull request 72; without it, it fails on four pairs of import lists and nothing else.

Step 5, merged: the unit tests pass unchanged, 61 of 61, and the four `--check` runs pass. Old and new
scripts were also run on made-up lists (no mods, all enabled, none enabled, names with `&`, `<` and
quotes): 64 outputs, all the same. With "0 not enabled" left out on the Darktide page as well, that
comparison differs and the unit tests do not: no test holds that line.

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

Two things wait for the owner: pull request 72, and the rest of step 5. When 72 is merged, GitHub moves
the pull request of `portal-modules` (73) to `main`: check that `tools/blast-radius origin/main...HEAD`
prints `low` and that its checks pass, and merge it. The rest of step 5 is `check_repo.py` and
`css_used.py` in the same order as the other scripts, with `check_repo.py`'s `main` under the complexity
limit, in a pull request of its own. Then step 4, on a branch from `main`, starting with a recording of
what each page shows, as in step 3.

## Subagent files

None.
