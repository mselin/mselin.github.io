# Agentic coding package

Guardrails for Claude Code and Codex sessions in a repository, and the notes they come from. Assembled
25 Dec 2026 from one review thread.

Download: <https://mselin.github.io/docs/agentic-coding.zip>. To apply it to a project, read
[`HANDOVER.md`](HANDOVER.md).

| Path | What it is |
|---|---|
| [`HANDOVER.md`](HANDOVER.md) | How to apply the package to a project, what is known about it and what is not. Start here. |
| [`apply`](apply) | Copies the kit into a project without overwriting anything. `--fixes` takes the corrected files. |
| [`docs/01-seven-iron-rules.md`](docs/01-seven-iron-rules.md) | Reading note: critical review and fact check of the video. Rebuilt from the thread; the copy in the Analysis project is the original and may differ in small details. |
| [`docs/02-claude-code-implementation.md`](docs/02-claude-code-implementation.md) | Implementation note: how to carry the review's conclusions into a Claude Code or Codex project. Same text as `claude/agentic-coding-kit.md` in the Local AI project, including the "Fit with devcontainer-speckit" and "Codex" sections. |
| [`docs/03-software-factory-note.md`](docs/03-software-factory-note.md) | Reading note on the software-factory video, with research and the decision that duplication, dead-code and complexity gates are required. Same text as `claude/software-factory-note.md`. |
| [`docs/04-gates.md`](docs/04-gates.md) | How those gates are built into the kit, what was tested and what was not. Same text as `claude/agentic-coding-gates.md`. |
| [`kit/`](kit/) | The files from the implementation note, as they came, ready to copy into a repository root. Works with Claude Code and OpenAI Codex. Read the fit section first: parts of the kit duplicate what devcontainer-speckit already does. |
| [`fixes/`](fixes/) | Corrected versions of four of the kit's files, found while fitting the kit to a repository. `HANDOVER.md` lists what each corrects. |
| [`kit-test/run.sh`](kit-test/run.sh), [`kit-test/gates.sh`](kit-test/gates.sh) | Test harness for the kit's scripts. Needs bash, git, jq, make and python3 with PyYAML. Optional, and skipped when absent: shellcheck, the Codex CLI (permission profiles and gates in the real sandbox), and the gate analyzers jscpd, ruff, vulture, golangci-lint with Go, and Fallow. Run `bash kit-test/run.sh` from this directory. |

The bundle also held the first video's auto-caption transcript and seventeen slide screenshots. They are
someone else's work and are not kept here. The videos: <https://www.youtube.com/watch?v=J9Mto-SW6VA> and
<https://youtu.be/WOhJflEz3mY>.

Status of the kit as it came: with every optional tool installed the scripts pass 206 checks against simulated
hook payloads, temporary git repositories and stub `claude` and `codex` binaries. The Codex permission profiles
were run in the real sandbox of Codex CLI 0.180.0. The gates ran with the real analyzers for Python, Go and
TypeScript; the C# and Java presets ran against stub binaries only. No Claude Code or Codex session has run. The
settings, hook wiring and agent files were checked against the Claude Code and Codex docs on 25 Dec 2026.

Where it runs: [mselin/mselin.github.io](https://github.com/mselin/mselin.github.io) has all of it, fitted to
a static site with Python scripts. [mselin/mselin](https://github.com/mselin/mselin) has the checks and the
gates, without the roles.
