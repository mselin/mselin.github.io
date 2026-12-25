# Agentic coding bundle

The source that this repository's agent hooks, roles and tools were made from: two notes and the kit they
describe, assembled 25 Dec 2026 from one review thread. The copy that runs here is at the repository root and
differs from the kit: see [In this repository](#in-this-repository).

| Path | What it is |
|---|---|
| [`docs/01-seven-iron-rules.md`](docs/01-seven-iron-rules.md) | Reading note: critical review and fact check of the video. Rebuilt from the thread; the copy in the Analysis project is the original and may differ in small details. |
| [`docs/02-claude-code-implementation.md`](docs/02-claude-code-implementation.md) | Implementation note: how to carry the review's conclusions into a Claude Code or Codex project. Same text as `claude/agentic-coding-kit.md` in the Local AI project, including the "Fit with devcontainer-speckit" and "Codex" sections. |
| [`kit/`](kit/) | The files from the implementation note, ready to copy into a repository root. Works with Claude Code and OpenAI Codex. Read the fit section first: parts of the kit duplicate what devcontainer-speckit already does. |
| [`kit-test/run.sh`](kit-test/run.sh) | Test harness for the kit's scripts. Needs bash, git, jq, make and python3 with PyYAML. shellcheck and the Codex CLI are optional; with Codex installed it also tests the permission profiles in the real sandbox. Run `bash kit-test/run.sh` from this directory. |

The bundle also held the video's auto-caption transcript and seventeen slide screenshots. They are someone
else's work and are not copied here. The video: <https://www.youtube.com/watch?v=J9Mto-SW6VA>.

Status of the kit as it came: the scripts pass 102 checks against simulated hook payloads, temporary git
repositories and stub `claude` and `codex` binaries. The Codex permission profiles were run in the real sandbox
of Codex CLI 0.180.0. No Claude Code or Codex session has run. The settings, hook wiring and agent files were
checked against the Claude Code and Codex docs on 25 Dec 2026.

## In this repository

The kit is installed at the repository root: [`AGENTS.md`](../../AGENTS.md), `.claude/`, `.codex/`,
[`tools/`](../../tools/), the [`Makefile`](../../Makefile) and
[`.blast-radius-critical`](../../.blast-radius-critical). Where it differs from the kit, and why:

| The kit | Here | Why |
|---|---|---|
| `AGENTS.md`, beside whatever `CLAUDE.md` a project has | One `AGENTS.md`, and a `CLAUDE.md` that only imports it | Claude Code reads `AGENTS.md` by itself only where there is no `CLAUDE.md` |
| The path guard holds every agent but the main session to the project | Only `test-author`, `implementer` and `reviewer` have a lane | Other agent types write scratch files outside the project |
| Without `jq`, the path guard blocks with "unreadable hook input" | It blocks and says that `jq` is missing | |
| The stop check is skipped whenever the working tree is clean | Skipped only when the commits are merged or have passed already | A cloud session commits its own work, so its tree is clean when it stops |
| The stop check counts its tries in a file in `/tmp` | In `.git/agent-stop-check/`, and the count is read only if it is a number | A name in a shared directory can be guessed and written by someone else |
| The lint hook hands every changed path to `make` | Not a file outside the project, nor a name with `$` in it | `make` would expand the name |
| Ask rules on all of `.github/` and on `.forgejo/` | On the workflows, Dependabot's settings and `check_repo.py` | The other scripts there are ordinary code |
| `AGENTS.md`, `CLAUDE.md` and `.codex/` are not guarded | They are: ask rules, the Codex implementer profile, `.blast-radius-critical` | They are guardrails too |
| `.blast-radius-critical` is an example | The guardrails and the oracle. `high` means the owner merges | One command answers who merges |
| The `/retro` skill runs `git log` when it loads | The same, with `allowed-tools: Bash(git log *)` | Without it the command is refused outside auto mode |
| `make lint-file` is left to the stack | [`tools/lint-file`](../../tools/lint-file): Python, JSON, SVG, JavaScript, shell. Nothing is downloaded | A hook does not fetch code |
| `kit-test/run.sh` | [`tools/test-kit`](../../tools/test-kit), which `make check-kit` and CI run | It also tests the differences in this table |
| The agents and rules speak of `src/` | Reworded for a static site and its Python scripts | |

What it does not do:

- No Claude Code or Codex session has run with these hooks. They pass `make check-kit`, which with the Codex CLI
  installed also runs the profiles in its real sandbox.
- A Claude Code cloud session loads the hooks and the ask rules only when this is its one repository. It does
  not load the allow rules.
- GitHub sees a session's merge as the owner's. That the owner merges a `high` change is an agreement in
  `AGENTS.md`; CI writes the blast radius into the run's summary, and nothing on GitHub enforces it.
- `tools/ticket` and `tools/path-guard-ci` are for runs on one's own machine, where each stage's commit carries
  a `Role:` trailer. On GitHub the gate is `tools/oracle-guard-ci`: a pull request changes the oracle or the
  rest, not both.
