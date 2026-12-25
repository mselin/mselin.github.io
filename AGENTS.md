# Notes for coding agents

Working agreements from the owner, for every agent session in this repository. Claude Code reads this file
through `CLAUDE.md`, Codex reads it directly.

- **Always merge when green.** Make every change on a branch and open a pull request. As soon as all of its
  checks pass, merge it (a merge commit) without asking first. Never merge a pull request with a failing or
  unfinished check, never push to `main`, and never get round a required check: if something fails, fix it on
  the branch and wait again, or say what is wrong.
- **The owner merges high-risk changes.** This is the one exception to the rule above. Before merging, run
  `tools/blast-radius origin/main...HEAD` on the branch. If it prints `high`, the change touches a guardrail
  (these notes, the agents' settings and hooks, the gates' settings, CI, `tools/`, the `Makefile`) or the
  oracle (`specs/`, `tests/acceptance/`); the paths are in `.blast-radius-critical`. Wait for its checks, say that it is ready,
  and leave the merge to the owner. Keep such a change in a pull request of its own.
- **Checks.** `make check-fast` takes seconds and needs no network: the unit tests, the pages match their data,
  the repository checks. A hook runs it before a session stops. `make check-full` adds the HTML validator,
  shellcheck, the tests of the hooks and tools, the pages in a browser, and the scan of what the checks install
  for known vulnerabilities (`make check-deps`), as CI does. Run `make check-pages` before pushing a change to a
  page or its script: no hook runs it.
- **Gates.** A change to the scripts under `.github/scripts/`, or to a page's script, stylesheet or HTML, may
  not add duplicated code, unused code, a function over the complexity limit or a script over 300 lines. Search
  for an existing helper before writing one. `make check-fast` runs the gates whose analyzers are installed, and
  CI runs them all. A suppression comment, `# noqa` for one, needs the owner's approval in
  `.gates/suppressions-approved`.
- **Upgrades.** A tool, a package or an action moves to a release that is at least seven days old, not to the
  newest. `COOLDOWN_DAYS` in the `Makefile` is the number: npm obeys it by itself, Dependabot has the same
  number for the actions, and for the Python tools, Syft and Grype look at the release date first. The one
  exception is a release that fixes a vulnerability: take it at once, and name the advisory in the pull request.
- **Specs.** Work that needs one has `specs/<id>/spec.md` with numbered acceptance criteria. The tests in
  `tests/acceptance/` are the oracle for a spec: they merge first, in a pull request of their own, and the
  implementation does not change them. The three jobs have a role each: `test-author`, `implementer` and
  `reviewer`, in `.claude/agents/`.
- Before editing a script under `.github/scripts/` or `tools/`, or a `.js` file, read
  `.claude/rules/source-style.md`; before editing a test, read `.claude/rules/tests.md`. Claude Code loads
  these by itself; other agents follow this line.
