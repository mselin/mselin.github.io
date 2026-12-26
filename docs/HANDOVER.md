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

Every step is merged: the task is done.

1. The runner for page tests and the literate conventions (pull request 64); the spec and the browser
   tests in `tests/acceptance/pages/` (65).
2. Gates for the pages (68); the scan for known vulnerabilities (69; 24 in mselin/mselin); the cool-down
   for upgrades (70; 25 in mselin/mselin).
3. The portal's script as an entry module, a module per service and shared helpers (72, 73).
4. The rest of the pages.
   a. `umber-devslops/landing.js` as modules, the home page's `script.js` in the same style (76).
   b. The stylesheets: a page loads what its own parts need and no other page's (77, 79).
   c. The mod pages written in full by their scripts, from one frame (78).
   d. The gates' settings: the duplication gate leaves out the two pages that a script writes in full,
      and reads `home.css` (81).
   e. The icons of Umber DevSlops as files that both pages use (80).
5. The Python scripts in literate order (74, 75).
6. The same for the three scripts of mselin/mselin, with its gates' runner brought level (its pull
   requests 27, 28, 29).

## Established

- The conventions are in `.claude/rules/source-style.md`, the gates and checks in the README. What
  each step changed is in its commit messages.
- A page's script is an entry module that starts its parts in the page's order, and that order is part
  of what the portal does: it decides the order of the random draws.
- A module script does not load from `file://`: opened from disk, the two Umber DevSlops pages look as
  they do without script. The home page's script is a plain script for that reason.
- With names and literals taken out, jscpd reads any seven import statements as a copy of any other
  seven: `ignorePattern` in `.gates/jscpd.json` leaves them out. Five one-line calls of one shape in a
  row are a copy of themselves one line down: keep such runs to four.
- `css_used.py` looks at classes and ids, not at element names: `.card h3 em` matched nothing and
  passed. Which rule matches on which page takes a browser.
- Splitting a stylesheet changes which of two equally specific rules comes last. It did once, for the
  paragraphs of a panel inside a banner; only a comparison of computed styles shows it.
- `GATE_DUP_SRC` in `.gates/gates.conf` names the root's files one by one, and jscpd stops at a path
  that is not there: a file is added first and named after. `tools/test-kit` fails for a page,
  stylesheet or script at the root that is not named.
- A mod page is its script's output: `--check` fails for any other text in it. The list of pages the
  duplication gate leaves out is tied to that by a test in `test_modpage.py`.
- Fallow 3.59.0 is named in the `Makefile`; 4.0.1 gives the same results and is seven days old on
  2026-12-31. A new Syft or Grype needs its new SHA-256 there. pip and pipx have no date limit, so the
  Python tools are exact versions, checked by hand.

## Changes

Everything in the plan is merged. In `.gates/jscpd-pages.json`, `"ignore"` names the two mod pages, and
`GATE_DUP_SRC` names `home.css`.

## Verification

- The page tests (219) passed unchanged through every step. They caught 122 of 123 deliberate breaks of
  the site; the other has no effect a visitor could see.
- Each rewrite was compared with what it replaced by a recording made for it: the portal's walk of 141
  actions with four seeds; the product page and the home page action by action; old and new Python
  scripts on the same inputs; for the stylesheets, what the browser lays out (place and every computed
  property of each element, `::before`, `::after` and run of text) in 264 states over seven setups and
  464 more with pointer and keyboard; for the icons, sixteen full-page pictures pixel by pixel. Each
  recording was shown to notice a deliberate change. The recorders are not in the repository.
- The mod pages come out of their scripts the same byte for byte as they were written by hand.
- The pages' duplication report has no clone (it had four). `tools/test-kit` passes, 394 cases, and
  fails with `home.css` taken out of the settings.
- Reduced motion in the demo, fixed after the plan (branch `demo-reduced-motion`): the rule named `*`
  but not `*::before`, so the knob of a switch in Settings still slid. Measured in a browser before
  and after; with the fix nothing but the `transition` of `::before` and `::after` changes anywhere.
- After the last merge `main` is green and deployed, and the published pages load their own
  stylesheets, icons and scripts with no error.
- Not verified: any browser but Chromium. The weekly run, and who GitHub tells when it fails. That
  Dependabot keeps to the cool-down. The style recorder wobbles in about one run of eight, in one
  link or button of the demo: run it twice.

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

Nothing is left of this task. Candidates for a next one, none started:

- No unit test holds the Darktide page's "0 not enabled" line.
- `tools/test-kit` in mselin/mselin is this repository's without the cases added in step 4d. They
  would be skipped there: it has no pages.
- The kit package in `docs/agentic-coding.zip` is older than the scan, the cool-down and the settings
  for imports and generated pages.

## Subagent files

None.
