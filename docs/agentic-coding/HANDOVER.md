# Handover

For whoever applies this package to a project next, a person or an agent session. The notes in
[`docs/`](docs/) give the reasoning. This file says what to do, what is known and what is not. Written
25 Dec 2026.

## What this is

Guardrails for Claude Code and Codex sessions in a repository:

- the project's checks as `make` targets, which hooks run in the session and CI runs again
- three roles (`test-author`, `implementer`, `reviewer`) and an oracle (`specs/`, `tests/acceptance/`) that the
  implementer cannot change
- gates: a change may not add duplicated code, unused code or an over-complex function
- CI guards, and a blast-radius label that says when a person has to merge

## Apply it

1. Get the package: download and unpack it, or clone `mselin/mselin.github.io` and use `docs/agentic-coding/`.

   ```bash
   curl -fsSLO https://mselin.github.io/docs/agentic-coding.zip
   ```

   ```bash
   unzip agentic-coding.zip
   ```

2. Copy the kit into the project, on a branch of its own.

   ```bash
   agentic-coding/apply --fixes /path/to/project
   ```

   It overwrites nothing. A file the project already has, and that differs, is listed for merging by hand.
   `--fixes` takes the corrected files in [`fixes/`](fixes/); without it the kit goes in exactly as it came.

3. Run the kit's tests against the project, before changing anything in it. They show what works on this
   machine and which optional tools are missing.

   ```bash
   KIT=/path/to/project bash agentic-coding/kit-test/run.sh
   ```

4. Fit it to the project: the next section.
5. Open a pull request with nothing else in it, and have a person merge it. It changes the guardrails.

## Fit it to the project

| What | Where |
|---|---|
| Say what the project is, in a few lines | `AGENTS.md`. A project with a `CLAUDE.md` of its own adds the line `@AGENTS.md` to it |
| `check-fast` (seconds, no network), `check-full`, `lint-file FILE=...`, `test` | A `Makefile`: the kit ships none. Add `include tools/gates/gates.mk`, and run the gates last in `check-fast` |
| Stacks, source directories, limits | `.gates/gates.conf`. Delete the stack files that are not used: `golangci.yml`, `fallow.json`, `pmd-ruleset.xml`, `vulture.toml` |
| Where helper files may be created | `.gates/helper-dirs` |
| The paths only a person may change | The ask rules in `.claude/settings.json`, the implementer profile in `.codex/config.toml`, and `.blast-radius-critical`, which the kit does not ship. Keep the three in step |
| Source and test paths | `paths:` in `.claude/rules/*.md`, and the last line of `AGENTS.md` |
| CI | The commands under "CI backstop" in [`docs/02`](docs/02-claude-code-implementation.md) and "Wiring" in [`docs/04`](docs/04-gates.md). The job needs full history and the analyzers, at pinned versions |
| Codex | Trust the project, and review the hooks once with `/hooks` |
| The forge | Require the CI check on the default branch. Nothing else holds against a session that can merge |

## The fixes

Found while fitting the kit to `mselin/mselin.github.io`. `apply --fixes` uses them.

| File | The kit | Corrected | Why |
|---|---|---|---|
| `tools/hooks/stop-check.sh` | Skipped whenever the working tree is clean | Skipped only when the last commit is on the default branch, or has passed already | A cloud session commits its own work. Its tree is clean when it stops, so the check never ran |
| | Counts its tries in a file in `/tmp`, and does arithmetic on whatever the file holds | Counts in `.git/agent-stop-check/`, and takes the count only if it is a number | Anyone on the machine can write the file. Text in it made the hook fail, and the session stopped unchecked. Bash before 5.2 can also run a command found in such text (not tested here) |
| | Always says "Do not edit tests/acceptance or specs" | Only where one of them exists | |
| `tools/hooks/guard-paths.sh` | Holds every agent but the main session to the project | Only the three roles have a lane | Built-in agent types write outside the project |
| | Without `jq`: "unreadable hook input" | Says that `jq` is missing | |
| `tools/hooks/lint-changed.sh` | Hands every changed path to `make` | Not a file outside the project, nor a name with `$` in it | `make` expands the name |
| `.claude/skills/retro/SKILL.md` | Runs `git log` and `tools/hotspots` when it loads | The same, with `allowed-tools` for the two | Without it the commands are refused outside auto mode |
| `CLAUDE.md` | None: Claude Code reads `AGENTS.md` where there is no `CLAUDE.md` | One line, `@AGENTS.md` | The import is the documented way to share the file, and keeps working once the project gets a `CLAUDE.md` |

The kit's harness gives the same result with the corrected files in place as without them.

Found in a review of the package on 25 Dec 2026, each by getting past the guard in a throwaway repository:

| File | The kit | Corrected | Why |
|---|---|---|---|
| `tools/oracle-guard-ci`, `tools/blast-radius` | See a renamed file by its new name only | Count both names | Moving a test out of `tests/acceptance/` passed the oracle guard, and moving a workflow out of `.github/` was `low` |
| `tools/gates/introduced`, `tools/gates/run` | Do not look at the analyzer's exit code | An exit code that is not one of a run that worked fails the gate | An analyzer that stopped with an error reported nothing, and the gate passed |
| `tools/path-guard-ci` | Sees no files in a merge commit | Checks what the merge itself changed | A merge commit could change the oracle |
| `tools/hooks/guard-paths.sh` | Goes by the path as written | Goes by where the file really is | A link under `tests/` let the test author write to `src/` |

In the kit's harness, the C# and Java checks no longer need jscpd.

Added when the gates were set on that repository's web pages:

| File | The kit | Now | Why |
|---|---|---|---|
| `tools/gates/run` | The duplication gate reads `GATE_SRC` with one settings file | `GATE_DUP_SRC` gives it paths of its own, and it runs once for each file in `GATE_DUP_CONFIGS` | ruff takes a file that is named to it for Python, so a page cannot be in `GATE_SRC`. Markup and stylesheets have to be compared as written: with the names taken out, any two cards of a page are copies |

## What fitting it took in mselin.github.io

The fitted files are at the root of [that repository](https://github.com/mselin/mselin.github.io).

- **The gates in a session.** A cloud session has none of the analyzers, and a hook should not download them.
  `.gates/gates.conf` there puts a gate in the fast run only when its analyzer is installed. CI installs all
  three at pinned versions and runs `tools/gates/run all`, which fails a gate whose analyzer is missing.
- **The gates' scope.** `GATE_SRC` is the directory of the project's own scripts. With `tools/` in it, the
  duplication gate fails on the kit's own `tools/gates/run`.
- **The gates on web pages.** The pages there have no build and no `package.json`. Fallow takes each
  `index.html` for an entry, once `.gates/fallow.json` names them, and follows the scripts it loads. ESLint
  runs through `GATE_DEAD_CMD` for what Fallow leaves: a name that nothing uses inside a module. ESLint 9 has
  no output of one finding to a line, so `.gates/` holds a small formatter for it.
- **Ask rules.** All of `.github/` was too wide, because ordinary scripts live there. The rules name the
  workflows, Dependabot's settings and the one script that is a check. `AGENTS.md`, `CLAUDE.md` and
  `.blast-radius-critical` are guarded too.
- **`lint-file`.** `tools/lint-file` checks one file by its kind, with nothing downloaded.
- **Tests.** `tools/test-kit` is the kit's harness adapted to the fitted repository, and it also tests the
  fixes and `apply`. `make check-kit` and CI run it. The kit's own harness is for the kit as it came: against
  the fitted repository its gate tests fail, because they expect the kit's settings.
- **Test classes.** vulture takes a class in a test file for a test only when its name has `Test` in it. Any
  other new `unittest` class fails the dead-code gate, so `.claude/rules/tests.md` there says how to name one.
- **Who merges.** `tools/blast-radius` prints `high` for the guardrails and the oracle, and `AGENTS.md` says
  that a person merges a `high` change.

## Known and not known

As of 25 Dec 2026.

- The kit's harness was run here with shellcheck, Codex CLI 0.180.0, jscpd 5.4.4, ruff 0.16.9, vulture 2.16,
  golangci-lint 2.5.0 and Fallow 4.0.1: 207 checks pass, with the corrected files in place and without. One
  fails for a reason outside the kit: `golangci-lint config verify` fetches its schema from a host this machine
  could not reach.
- No Claude Code or Codex session has run with the hooks. Everything was tested with made-up hook input.
- A Claude Code cloud session loads hooks and ask rules only when it has one repository. It does not load allow
  rules. `make`, shellcheck and the analyzers are not in its documented tool list.
- GitHub sees a session's merge as its owner's. "A person merges" is an agreement, not something the forge
  enforces for a single owner.
- Claude Code's ask rules do not cover the shell. Under Codex the permission profiles do.

## Next

- Fold the fixes into the kit, then drop `fixes/` and `--fixes`.
- Run one real Claude Code session and one Codex session with the hooks, and record what the stop check and the
  lint hook print.
