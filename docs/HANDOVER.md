# Handover

Working state for Claude Code sessions, kept as [`HANDOVER-PROTOCOL.md`](HANDOVER-PROTOCOL.md) says. This
repository leads; the task also touched the profile repository, mselin/mselin.

## Task

Updated flow. Add those to mselin and mselin.github.io. Also the md files should be stored too. So that there
is easy way to get this package and apply it to other projects. Would like to download it, and have some sort
of Handover.md in there.

("Those" are the updated agentic coding bundle and its three notes: the kit, now with duplication, dead-code
and complexity gates.)

## Plan

1. The gates in this repository: `tools/gates/`, `.gates/`, `tools/hotspots`, wired into the `Makefile`, the
   hooks, the settings and CI. Check: `make check-full` passes with the analyzers installed. **Done.**
2. The package in `docs/agentic-coding/`: the new bundle's notes, kit and harness, the corrected files, an
   `apply` script, `README.md` and `HANDOVER.md`. Check: `tools/test-kit` tests `apply` and the fixes.
   **Done.**
3. The download, `docs/agentic-coding.zip`. Check: `kit_zip.py --check` in `make check-fast`. **Done.**
4. The same in mselin/mselin: checks and gates, no roles, the same package folder, no zip. **Done.**
5. A pull request in each repository. Both are blast radius `high`, so the owner merges them.

## Established

- The package folder is the same in both repositories and says nothing that is true of only one of them.
  What fitting took is in its `HANDOVER.md`. The zip is only here, because only this repository is a site.
- `tools/gates/*` is the kit's, unchanged. Everything fitted is in `.gates/gates.conf`.
- The gates read `.github/scripts` (Python). The pages' JavaScript and CSS are not gated.
- A session has no analyzers, so `gates.conf` puts a gate in the fast run only when its analyzer is
  installed. CI installs them (`make gates-tools`) and runs every gate against the pull request's base.
- The dead-code gate fails a new `unittest` class without `Test` in its name (`.claude/rules/tests.md`).
- The three notes the owner uploaded are `docs/agentic-coding/docs/02` to `04`. The video transcript and the
  slides of the bundle are someone else's work and are not stored.

## Changes

- mselin/mselin.github.io, branch `agentic-coding-gates`: the gates, the package, the zip and its script,
  the README, CI.
- mselin/mselin, branch `agentic-coding-gates`: the gates and the package.

## Verification

Run on the branch, with shellcheck, Codex CLI 0.180.0, jscpd 5.4.4, ruff 0.16.9 and vulture 2.16 installed:

- `tools/test-kit`: 288 checks pass; 237 without the optional tools.
- `make check-fast`, `make check-shell`, `make gates-all`, html-validate 11.21.1: pass.
- `check_repo.py` with the private terms set: passes, the zip's contents included.
- The kit's own harness, against the kit as it came and against a project made with `apply --fixes`: 196
  pass, 1 fails (`golangci-lint config verify` needs a host that was out of reach).

Not verified: a real Claude Code or Codex session with the hooks. The TypeScript, C# and Java gates.

## Dead ends

- `tools` in `GATE_SRC`: the duplication gate fails on the kit's own `tools/gates/run`.
- `GATE_SRC="."`: the report searches `.git`.

## Next

The owner has asked for a plan, once this is merged and deployed: rewrite the code in a literate programming
style, split the pages into modules, and put complexity, dead-code and duplication checks over them. The
pages' JavaScript is not gated yet; `GATE_STACKS` and `GATE_SRC` in `.gates/gates.conf` are where that starts.

## Subagent files

None.
