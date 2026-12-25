# Implementing the rules in a Claude Code or Codex project

Compiled 25 Dec 2026. Companion to the reading note `agentic-coding/01-seven-iron-rules.md`, which lives in the Analysis project, where this note was first written. It implements that note's conclusions, which differ from the video in places: unit tests stay, the test author's output is a read-only oracle, the fix loop is bounded, guardrail changes need a human, and back-propagation has a removal step.

**Status.** Claude Code behaviour is taken from its docs as fetched on 25 Dec 2026. The shell scripts were run against simulated hook payloads, temporary git repositories and stub `claude` and `codex` binaries: 206 checks pass and shellcheck is clean. The Codex permission profiles were also run in the real sandbox of Codex CLI 0.180.0. No Claude Code or Codex session has run, so treat the settings, hook wiring and agent files as checked against the docs, not tested. *(from memory)* marks tool names that were not re-checked. The duplication, complexity and dead-code gates added on 25 Dec 2026 have their own note, `claude/agentic-coding-gates.md`, which also says what was and was not tested for them.

## Fit with devcontainer-speckit

Added 25 Dec 2026, when this note moved to the Local AI project. It rests on this project's docs only (`sk-notify.md`, `devcontainer-editors.md`, `t3-devcontainer.md`); the template repository itself was not read.

The kit below was written without knowledge of devcontainer-speckit, and the template already covers part of it by stronger means. Do not unpack the kit into a speckit project as it stands.

| Kit piece | devcontainer-speckit already has | What to do |
|---|---|---|
| Subagent roles and `guard-paths.sh` | One container per phase through `sk`, and oracle guards in `managed-settings.json` that the agent cannot remove | Keep the template's guards. The kit's guard takes its role from `AGENT_ROLE` or `agent_type`. A phase container sets neither, so it would do nothing there unless `AGENT_ROLE` is exported from `SK_PHASE`. |
| `tools/ticket` and `Role:` trailers | An agent identity on every commit, enforced by the commit-msg hook | Drop both. Key `tools/path-guard-ci` on the existing agent identity instead of a `Role:` trailer. |
| Hooks in the project's `.claude/settings.json` | Hooks in managed settings | Put any hook taken from the kit in managed settings too. |
| `stop-check.sh` | Nothing equivalent in the docs | Worth adding, with `AGENT_ROLE` exported from `SK_PHASE` so that it holds the implement phase only. See the interaction below. |
| `lint-changed.sh`, `tools/blast-radius`, the CI guards, the reviewer agent, `/retro`, the style rule | Nothing equivalent in the docs | Candidates to add. |

Expected interaction, untested: `stop-check.sh` blocks a `Stop` by exiting 2 and the agent carries on. The sk-notify hook fires on that same `Stop` event and skips `stop_hook_active` continuations. It would therefore send "done" at the first, blocked stop and stay silent at the real end. sk-notify needs to know about blocked stops before the two run together.

## Three tiers of enforcement

Put each rule at the strongest tier that can express it. Prose is for judgment only.

| Tier | Mechanism | What it holds against |
|---|---|---|
| Context | `AGENTS.md`, `.claude/rules/`, agent prompts | Nothing. The docs call these context, not enforced configuration. |
| Client | Permission rules and hooks | The model's choices in that session. A hook's deny holds in every permission mode, bypass included. It does not hold against shell commands that change files indirectly, against `--bare`, or against another client. |
| Repository | Checks in the pipeline script, required CI checks | Everything short of someone with merge rights. |

Facts from the docs that the design leans on:

- Rules are evaluated deny, then ask, then allow. An ask rule prompts even when an allow rule also matches. In a `-p` run a call that would prompt is denied.
- Permission rules in settings are not per-agent. The docs say a deny rule applies to the main conversation and to subagents alike, so anything role-specific has to live in a hook.
- Hook input carries `agent_type` when the hook fires inside a subagent or the session runs under `--agent`.
- `Edit` and `Read` rules cover the built-in file tools and the shell file commands Claude Code can recognise. A script or subprocess can still read or change a denied file.
- A `Stop` hook that exits 2 keeps the agent working. Claude Code overrides it after eight consecutive blocks with no tool call in between, which is no bound at all for an agent that keeps editing.
- Path-scoped rules load when Claude reads or edits a matching file with its file tools. They do not load for a `sed -i`.
- Each subagent gets a fresh context window and loads `CLAUDE.md` unless `omitClaudeMd` is set.
- `--bare` skips hooks, skills, subagents and `CLAUDE.md`. Never use it for this pipeline.

## Two targets

The kit is used in two places that differ in who makes the commits and which model runs. "Cloud" here means Claude Code cloud sessions on Anthropic-hosted infrastructure. The plain CLI against Anthropic's API behaves like the local column without the model caveats.

| | Cloud sessions, GitHub | Local models behind a gateway, Forgejo |
|---|---|---|
| Repository host | GitHub is required to clone and to open pull requests (GitHub Enterprise Server on Team and Enterprise plans). A repository on another host can only be uploaded as a bundle, and the session cannot push back to it. | Any. |
| What loads from the repo | The instruction file (`CLAUDE.md`, or `AGENTS.md` when there is none), rules, skills and agents always. Hooks plus deny and ask rules in a single-repository session. Allow rules do not load. A Project's cloud threads and multi-repository sessions load no hooks or permission rules. | Everything, once the folder is trusted. |
| Who commits | The agent, through the GitHub proxy. The proxy does not limit which branches a push updates. | `tools/ticket`. |
| Stage isolation | One cloud session per stage, or subagents inside one session. | One `claude -p --agent` run per stage. |
| Tamper gate | `tools/oracle-guard-ci` with split pull requests. | The stage check in `tools/ticket`, then `tools/path-guard-ci`. |
| Tools on the machine | Ubuntu 24.04 with jq, git, Go, Node, Python and Java pre-installed. The .NET SDK is not. Add what is missing in the environment's setup script. | Whatever the dev container holds. |
| Models | Anthropic's. `model` and `effort` behave as documented. | Aliases remapped. `effort` ignored. Not a configuration Anthropic supports. |

**Cloud sessions.** The agent writes its own commits, so `Role:` trailers prove nothing there, and ask rules on `git commit` would only get in the way. Those rules live in `tools/ticket.settings.json`, which only the local pipeline loads. The gate is a pull-request rule instead: a change touches the oracle or everything else, never both. Tests and spec go first in their own pull request, which a human reviews; that is the review the reading note argues matters most. The implementation follows in a second pull request, which CI fails if it touches the oracle. Two sessions also give two fresh contexts with no scripting.

Inside one session the path guard still works for subagents, since agents and hooks both load from the clone. It does not work in a Project's cloud threads or in a session with several repositories, where hooks do not load. There CI is the only gate. Protect the default branch on GitHub as well, because the proxy will push to any branch.

`make` is not in the documented tool list, so the hooks skip their checks when it is missing and the stop check says so. Install it, and anything else the checks need, in the setup script.

**Local models and Forgejo.** Hooks, permission rules, subagents and path-scoped rules are client features and do not depend on the model. Three things do:

- The docs state that Anthropic "doesn't support routing Claude Code to non-Claude models through any gateway". Expect to debug tool-calling and context-window behaviour without help.
- `effort` is ignored, so the matrix collapses to a choice of model.
- A weaker model fails the fix loop more often, which makes the bounded stop check and `--max-turns` more important, not less.

One thing gets easier: mapping `opus` and `sonnet` to models from different families gives the test author and the implementer an independence that two models from one family lack.

The CI commands run in a Forgejo Actions job, and `tools/ticket` can run on a runner too if the CLI and the gateway are reachable from it. Forgejo's branch protection has protected file patterns and an apply-to-admins flag in its source, which would suit the guardrail paths. The v17 docs page does not describe those options, so check them in the settings UI.

## Codex

Added 25 Dec 2026. The kit runs under OpenAI Codex as well as Claude Code. Checked against Codex CLI 0.180.0.

| Concern | Claude Code | Codex |
|---|---|---|
| Always-loaded instructions | `AGENTS.md`, which Claude Code reads when there is no `CLAUDE.md` | `AGENTS.md` |
| Judgment rules | `.claude/rules/`, loaded by path | The same files, through the pointer line in `AGENTS.md` |
| Role boundary | `guard-paths.sh` hook | A permission profile per role in `.codex/config.toml`, enforced by the OS sandbox. `guard-paths.sh` is a second layer for `apply_patch`. |
| Lint on edit, bounded stop check | Hooks in `.claude/settings.json` | Hooks in `.codex/hooks.json`, same scripts |
| Role instructions | `.claude/agents/<role>.md` | The body of the same file, passed as the prompt by `tools/ticket` |
| Unattended stage | `claude -p --agent <role>` | `codex exec -c 'default_permissions="<role>"'` |
| Bound on a stage | `--max-turns` | `timeout`; Codex has no turn-limit flag |
| Guardrail paths | Ask rules | Read-only in the implementer profile |

**The profiles are the strongest piece in the kit.** Tested in the real sandbox: under `implementer`, writes to `tests/acceptance/`, `specs/`, `tools/`, `Makefile`, `.claude/`, `.codex/`, `.gates/` and `.git/` are refused, including through `cp`, `rm` and a Python script, while `src/` and `tests/unit/` stay writable. Under `test-author` only `tests/` and the temp directories are writable. That closes the shell gap the Claude Code hooks leave open. It also means Codex cannot commit, so `tools/ticket` writes the commits as before.

**Mixed vendors.** `TEST_AUTHOR_CLI=codex IMPLEMENTER_CLI=claude tools/ticket <id>` puts the test author and the implementer on models from different families, which is the independence the reading note asks for.

`.codex/config.toml`

```toml
# Codex permission profiles for the kit's roles. The OS sandbox enforces them
# for every command Codex runs, so they also hold against scripts and shell tricks.
# Loaded only when the project is trusted. Do not pass --sandbox: that switches
# Codex to its older sandbox settings and these profiles are ignored.

# Interactive sessions. tools/ticket selects a role profile per run.
default_permissions = ":workspace"

[permissions.test-author]
description = "Writes tests only."
extends = ":read-only"

[permissions.test-author.filesystem]
":tmpdir" = "write"
":slash_tmp" = "write"

[permissions.test-author.filesystem.":workspace_roots"]
"tests" = "write"

[permissions.implementer]
description = "Writes code. The oracle and the guardrails stay read-only."
extends = ":workspace"

[permissions.implementer.filesystem.":workspace_roots"]
"tests/acceptance" = "read"
"specs" = "read"
"tools" = "read"
".gates" = "read"
"Makefile" = "read"
".claude" = "read"
".forgejo" = "read"
".github" = "read"

# The reviewer uses the built-in ":read-only" profile.
```

`.codex/hooks.json`

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "^(apply_patch|Edit|Write)$",
        "hooks": [
          {
            "type": "command",
            "command": "\"$(git rev-parse --show-toplevel)\"/tools/hooks/guard-paths.sh",
            "statusMessage": "Checking paths"
          }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "^(apply_patch|Edit|Write)$",
        "hooks": [
          {
            "type": "command",
            "command": "\"$(git rev-parse --show-toplevel)\"/tools/hooks/lint-changed.sh",
            "timeout": 60
          }
        ]
      }
    ],
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "\"$(git rev-parse --show-toplevel)\"/tools/hooks/stop-check.sh",
            "timeout": 300
          }
        ]
      }
    ]
  }
}
```

Things to know:

- A config file that defines `[permissions]` must also set `default_permissions`, or Codex refuses to load it. The kit sets `:workspace` for interactive use.
- Project config and its profiles load only in a trusted project. Project hooks must also be reviewed once with `/hooks`; until then they do not run.
- Never pass `--sandbox`. It switches Codex to its older sandbox settings and the profiles are ignored.
- Keep the repository out of `/tmp`. The test-author profile makes the temp directories writable.
- `-c` is marked deprecated in 0.180.0 but still selects the profile. The alternative is one `$CODEX_HOME/<role>.config.toml` per role, selected with `--profile`, which lives outside the repository.
- Custom agents in `.codex/agents/` are not used. The docs say an agent file cannot carry its own sandbox, so under Codex one role means one session.
- `/retro` and the reviewer agent are Claude Code files and have no Codex counterpart here.

Not verified: no Codex session ran, because the test environment had no login. Untested are hooks firing in a session, whether hooks inherit `AGENT_ROLE` from the environment, and the content of `apply_patch`'s `tool_input.command`, which the hooks page does not describe. The guard assumes the standard patch envelope and lets a patch through when it finds no file headers; the profile and the diff-based checks remain.

## Map

| Practice | In the session | Backstop |
|---|---|---|
| Rules as checks, not prose | `PostToolUse` lint hook; `Stop` hook running `make check-fast`; an `AGENTS.md` of a few lines | Required CI check |
| Judgment rules where they are relevant | `.claude/rules/*.md` with `paths:` | None; this is the advisory tier |
| Isolated test author, read-only oracle | Subagents; `PreToolUse` path guard keyed on `agent_type` | Local: tamper check in `tools/ticket`, `Role:` trailer check in CI. Cloud: `tools/oracle-guard-ci` |
| Guardrail changes need a human | Ask rules on `.claude/`, `.gates/`, `.forgejo/`, `.github/`, `tools/`, `Makefile` | Forge protection on the same paths |
| Bounded fix loop | Counter in the `Stop` hook; `maxTurns`; `--max-turns` | `tools/ticket` exits 2 and says to revise the spec |
| Short sessions with artifacts | One `claude -p --agent` run per stage; the artifacts are the spec, the tests commit and the diff | Stage order lives in the script |
| Model by difficulty, review by risk | `model` and `effort` in agent frontmatter; `model` can be overridden per invocation | `tools/blast-radius` sets the review requirement |
| Verification layers | Fast checks in hooks | Full checks in CI: end-to-end, mutation on changed packages, architecture tests |
| Held-out tests | Not in the workspace at all | Separate checkout in CI |
| Back-propagation with removal | `/retro` skill, manual only | Its output touches ask-rule paths, so a human applies it |
| No duplicated, dead or over-complex code | `gates` in `check-fast`, so the `Stop` hook returns the finding with both locations | `tools/gates/run all` in CI; suppression comments need a human-approved entry |
| Names and comments | Linters for what is checkable; path-scoped rule for the rest | CI |

## Layout

```
AGENTS.md                     read by both tools
Makefile                      check-fast, check-full, lint-file FILE=..., test
.blast-radius-critical        one regex per line: auth, migrations, CI config, secrets
.claude/
  settings.json               Claude Code: permission rules and hooks
  agents/test-author.md       role instructions, also the Codex stage prompt
  agents/implementer.md
  agents/reviewer.md
  rules/source-style.md       loads for src/**
  rules/tests.md              loads for tests/**
  skills/retro/SKILL.md
.codex/
  config.toml                 Codex: one permission profile per role
  hooks.json                  Codex: the same three hooks
.gates/                       gate limits, helper directories, approved suppressions
tools/
  hooks/lib.sh                role, project root and edited paths for either tool
  hooks/guard-paths.sh        PreToolUse: role-based path guard
  hooks/lint-changed.sh       PostToolUse: lint what was edited
  hooks/stop-check.sh         Stop: fast checks, bounded
  ticket                      one spec through test-author then implementer, on either CLI
  ticket.settings.json        extra ask rules for Claude Code pipeline runs only
  path-guard-ci               CI check on Role: trailers (commits the script made)
  oracle-guard-ci             CI check for split pull requests (commits an agent made)
  blast-radius                low | medium | high
  gates/run                   duplication, complexity, dead code, suppression lock, helper paths
  gates/introduced            fails on findings the change adds, for any line-oriented analyzer
  hotspots                    files ranked by fix commits, for /retro
  reach                       optional, per stack: counts transitive dependents
specs/<id>/spec.md
tests/acceptance/             the oracle; read-only for the implementer
docs/adr/
```

The `Makefile` is the single interface. Hooks, the pipeline script and CI all call the same targets, so a check is defined once. `check-fast` has to finish in seconds, which is the practical reason to keep unit tests.

## Settings

Ask rules, not deny rules, on the guardrail paths: an interactive session prompts a human, and an unattended `-p` run is refused. The pipeline gives `git commit` and `git push` the same treatment through `tools/ticket.settings.json`, so that the script, not an agent, writes the commits and their `Role:` trailers. Those two rules stay out of the project file because a cloud session has to commit and push for itself. A leading `/` anchors a pattern at the project root.

`.claude/settings.json`

```json
{
  "permissions": {
    "allow": [
      "Bash(make check-fast)",
      "Bash(make lint-file *)",
      "Bash(make test *)"
    ],
    "ask": [
      "Edit(/.claude/**)",
      "Edit(/.codex/**)",
      "Edit(/.gates/**)",
      "Edit(/.forgejo/**)",
      "Edit(/.github/**)",
      "Edit(/tools/**)",
      "Edit(/Makefile)"
    ]
  },
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Edit|Write|NotebookEdit",
        "hooks": [
          {
            "type": "command",
            "command": "\"$CLAUDE_PROJECT_DIR\"/tools/hooks/guard-paths.sh"
          }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "\"$CLAUDE_PROJECT_DIR\"/tools/hooks/lint-changed.sh",
            "timeout": 60
          }
        ]
      }
    ],
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "\"$CLAUDE_PROJECT_DIR\"/tools/hooks/stop-check.sh",
            "timeout": 300
          }
        ]
      }
    ],
    "SubagentStop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "\"$CLAUDE_PROJECT_DIR\"/tools/hooks/stop-check.sh",
            "timeout": 300
          }
        ]
      }
    ]
  }
}
```

## Hooks

The three hooks live in `tools/hooks/` and serve both tools through one small library. It reads the role from `AGENT_ROLE` when a wrapper sets it, else from Claude Code's `agent_type`. It finds the project root from `CLAUDE_PROJECT_DIR` or from git. It takes the edited paths from `file_path`, or from the file headers of a Codex `apply_patch`.

`tools/hooks/lib.sh`

```bash
#!/usr/bin/env bash
# Shared by the hook scripts. Works under Claude Code and Codex.
# Reads the hook's JSON from stdin once, into HOOK_INPUT.

HOOK_INPUT=$(cat)

# Role: $AGENT_ROLE when a wrapper sets it (tools/ticket, or a per-phase container),
# else the agent_type Claude Code reports in a subagent or under --agent, else "main".
hook_role() {
  if [ -n "${AGENT_ROLE:-}" ]; then
    echo "$AGENT_ROLE"
  else
    jq -r '.agent_type // "main"' <<<"$HOOK_INPUT"
  fi
}

# Project root. Claude Code exports CLAUDE_PROJECT_DIR; Codex runs hooks in the session cwd.
hook_root() {
  local cwd
  if [ -n "${CLAUDE_PROJECT_DIR:-}" ]; then
    echo "$CLAUDE_PROJECT_DIR"
    return
  fi
  cwd=$(jq -r '.cwd // ""' <<<"$HOOK_INPUT" 2>/dev/null)
  git -C "${cwd:-.}" rev-parse --show-toplevel 2>/dev/null || echo "${cwd:-$PWD}"
}

hook_cwd() { jq -r '.cwd // ""' <<<"$HOOK_INPUT" 2>/dev/null; }

# Paths that a file-edit call touches, one per line.
#   Claude Code: tool_input.file_path, or notebook_path.
#   Codex: apply_patch carries the patch in tool_input.command; the paths are in
#   its "*** Add File:", "*** Update File:", "*** Delete File:" and "*** Move to:" lines.
hook_paths() {
  local direct
  direct=$(jq -r '.tool_input.file_path? // .tool_input.notebook_path? // ""' <<<"$HOOK_INPUT") || return 1
  if [ -n "$direct" ]; then
    echo "$direct"
    return 0
  fi
  jq -r '.tool_input.command? | if type == "array" then join("\n") elif type == "string" then . else "" end' <<<"$HOOK_INPUT" |
    sed -n -E 's/^\*\*\* (Add File|Update File|Delete File|Move to): (.+)$/\2/p'
}
```

**Path guard.** An interactive main session has no role and is left to the tool's own permission rules, because a human is present. The script blocks with exit 2 and tells the agent what to do instead of working around the block.

`tools/hooks/guard-paths.sh`

```bash
#!/usr/bin/env bash
# PreToolUse path guard for file-edit tools, shared by Claude Code and Codex.
# A session with no role ("main") is left to the tool's own permission rules.
set -u

deny() { echo "guard-paths: $1" >&2; exit 2; }
# shellcheck source=tools/hooks/lib.sh
. "$(dirname "$0")/lib.sh"

role=$(hook_role) || deny "unreadable hook input"
[ "$role" = "main" ] && exit 0
paths=$(hook_paths) || deny "unreadable hook input"
[ -z "$paths" ] && exit 0
root=$(hook_root)
cwd=$(hook_cwd)

check() {
  local path=$1 abs rel
  case "$path" in
    /*) abs=$path ;;
    *)  abs=${cwd:-$root}/$path ;;
  esac
  case "$abs/" in
    */../*|*/./*) deny "$path: path must not contain . or .. segments" ;;
  esac
  rel=${abs#"$root"/}
  [ "$rel" = "$abs" ] && deny "$path is outside the project"

  case "$role" in
    test-author)
      [[ $rel == tests/* ]] || deny "test-author may write only under tests/ (got $rel)"
      ;;
    implementer)
      if [[ $rel == tests/acceptance/* || $rel == specs/* ]]; then
        deny "$rel is read-only for the implementer. If the test or spec is wrong, stop and say why."
      fi
      if [[ $rel == .gates/* ]]; then
        deny "$rel is gate configuration. If a gate is wrong, stop and say why."
      fi
      ;;
    reviewer)
      deny "the reviewer is read-only"
      ;;
  esac
}

while IFS= read -r p; do check "$p"; done <<<"$paths"
exit 0
```

**Lint on edit.** `PostToolUse` cannot undo the edit. Exit 2 returns the linter output to the agent at the moment it is relevant, which is the cheap form of context: nothing is paid until a rule is broken.

`tools/hooks/lint-changed.sh`

```bash
#!/usr/bin/env bash
# PostToolUse for file-edit tools: lint what was just changed.
# Exit 2 cannot undo the edit; it returns the linter output to the agent.
set -u

# shellcheck source=tools/hooks/lib.sh
. "$(dirname "$0")/lib.sh"

command -v make >/dev/null 2>&1 || exit 0
paths=$(hook_paths) || exit 0
[ -n "$paths" ] || exit 0
root=$(hook_root)
cwd=$(hook_cwd)
cd "$root" || exit 0

failed=""
while IFS= read -r p; do
  case "$p" in
    /*) file=$p ;;
    *)  file=${cwd:-$root}/$p ;;
  esac
  [ -f "$file" ] || continue
  if ! out=$(make --no-print-directory lint-file FILE="$file" 2>&1); then
    failed+="lint failed for $file:"$'\n'"$(tail -n 40 <<<"$out")"$'\n'
  fi
done <<<"$paths"

[ -z "$failed" ] && exit 0
printf '%s' "$failed" >&2
exit 2
```

**Bounded stop check.** The counter replaces the documented `stop_hook_active` early exit, which allows one retry only. After `STOP_CHECK_MAX` consecutive failures the agent is released and a message says a human should look at the spec or tests. A clean working tree skips the check, so answering a question does not trigger a test run. The test author and the reviewer are exempt: the test author's tests fail by design until the implementation exists.

`tools/hooks/stop-check.sh`

```bash
#!/usr/bin/env bash
# Stop / SubagentStop, shared by Claude Code and Codex: an agent may not finish while the fast checks fail,
# but only STOP_CHECK_MAX times in a row. After that it stops and a human decides.
set -u

# shellcheck source=tools/hooks/lib.sh
. "$(dirname "$0")/lib.sh"

key=$(jq -r '(.session_id // "nosession") + "-" + (.agent_id // "main")' <<<"$HOOK_INPUT") || exit 0
role=$(hook_role) || exit 0
# The test author's tests fail by design, and the reviewer changes nothing.
case "$role" in test-author|reviewer) exit 0 ;; esac
max=${STOP_CHECK_MAX:-3}
state=${TMPDIR:-/tmp}/agent-stop-check-$key

if ! command -v make >/dev/null 2>&1; then
  jq -n '{systemMessage: "stop-check: make not found, fast checks skipped"}'
  exit 0
fi
cd "$(hook_root)" || exit 0

# Nothing changed since the last commit: this stop is an answer, not a change.
if [ -z "$(git status --porcelain 2>/dev/null)" ]; then
  rm -f "$state"
  exit 0
fi

if out=$(make --no-print-directory check-fast 2>&1); then
  rm -f "$state"
  exit 0
fi

n=$(( $(cat "$state" 2>/dev/null || echo 0) + 1 ))
echo "$n" >"$state"

if [ "$n" -ge "$max" ]; then
  rm -f "$state"
  jq -n --arg n "$n" '{systemMessage: ("check-fast still failing after " + $n + " attempts. Stopping for human review: the spec or a test may be wrong.")}'
  exit 0
fi

{
  echo "make check-fast failed (attempt $n of $max). Fix the cause."
  echo "Do not edit tests/acceptance or specs. If one of them is wrong, say which and stop."
  tail -n 40 <<<"$out"
} >&2
exit 2
```

## Agents

Three roles, each with its own context window. The reviewer runs on a different model from the implementer, and must demonstrate every finding, which addresses "it always finds bugs". For a stronger separation, give the test author a model from a different family; `model` accepts a full model ID.

Difficulty picks the model, not blast radius. For in-session delegation the docs give the order: per-invocation parameter, then the `model` field, then `CLAUDE_CODE_SUBAGENT_MODEL`, then the parent's model.

`.claude/agents/test-author.md`

```markdown
---
name: test-author
description: Writes the acceptance tests for one spec from its acceptance criteria. Use before any implementation work on that spec.
tools: Read, Grep, Glob, Write, Edit, Bash
model: opus
effort: high
maxTurns: 40
---

You write the acceptance tests for one spec. Input: the path to `specs/<id>/spec.md`.

- Derive every test from an acceptance criterion in the spec, and name that criterion in the test.
- Test through public interfaces. Read source only to learn signatures, never to learn behaviour.
- The tests must fail before the implementation exists. Run them and confirm they fail for the right reason.
- If a criterion is ambiguous or untestable, stop and list the questions. Do not guess.
- You may write only under `tests/`. The path guard blocks anything else.
```

`.claude/agents/implementer.md`

```markdown
---
name: implementer
description: Implements one spec until the fast checks pass. Use after the acceptance tests for that spec are committed.
tools: Read, Grep, Glob, Write, Edit, Bash
model: sonnet
effort: medium
maxTurns: 80
---

You implement one spec. Input: the path to `specs/<id>/spec.md`.

- Done means `make check-fast` passes. The Stop hook runs it for you.
- `tests/acceptance/` and `specs/` are read-only for you. If a test or the spec looks wrong, stop and say which and why.
- Add unit tests beside the code for logic the acceptance tests do not pin down.
- Before writing a helper, search for an existing one and call it. `check-fast` fails duplicated code, unused code and functions over the complexity limit: fix the cause. Do not add a suppression comment; if a gate is wrong, stop and say why.
- Make the smallest change that satisfies the spec. Do not add endpoints, modules or dependencies the spec does not call for; propose them instead.
```

`.claude/agents/reviewer.md`

```markdown
---
name: reviewer
description: Reviews a diff against its spec. Read-only. Use after the fast checks pass.
tools: Read, Grep, Glob, Bash
model: opus
effort: high
maxTurns: 30
---

You review one change against its spec. Inputs: `specs/<id>/spec.md` and the diff from the base commit.

- Report only findings you can demonstrate. Each one names the acceptance criterion or invariant it violates and gives a command or test that shows the failure.
- Go through the spec's criteria one by one and say which have no test.
- Flag architectural drift: new public surface, new dependencies, duplicated endpoints or types.
- Make no style remarks; the linter owns style. If you find nothing demonstrable, say so.
```

## Instructions and rules

`AGENTS.md` holds only what every session needs. Codex reads it natively, and Claude Code reads it when the repository has no `CLAUDE.md` (v2.1.277 or later). Claude Code's docs suggest staying under 200 lines; this one is a handful. Its last line points other agents at the path-scoped rules, which Claude Code loads by itself.

`AGENTS.md`

```markdown
# <project name>

<One paragraph: what this repository is and who uses it.>

- Checks: `make check-fast` (seconds: types, lint, unit tests) and `make check-full` (CI: end-to-end, mutation, architecture).
- Specs live in `specs/<id>/spec.md`. The tests in `tests/acceptance/` are the oracle for a spec.
- Gates (in `check-fast`): a change may not add duplicated code, unused code or a function over the complexity limit. Search for an existing helper before writing one; helpers live in the directories listed in `.gates/helper-dirs`. A suppression comment needs a human's approval.
- Decisions live in `docs/adr/`.
- Before editing under `src/`, read `.claude/rules/source-style.md`; before editing under `tests/`, read `.claude/rules/tests.md`. Claude Code loads these by itself; other agents follow this line.
```

The style rule carries the outcome of the review: names and comments both proportional to scope and complexity. Type and model files and long functions get descriptive comments; code that is obvious gets none.

`.claude/rules/source-style.md`

```markdown
---
paths:
  - "src/**"
---

# Source style

Judgment rules only. Anything a linter can check lives in the linter.

- Names: descriptiveness proportional to scope. Exported and module-level names are distinctive enough to search for. Short locals are fine.
- One home per kind of helper: the directories in `.gates/helper-dirs`. Search there before writing a new one.
- Type and model files: a header comment saying what the type represents, its invariants and its units.
- A function over the complexity threshold gets a header comment giving the approach and why, or gets split.
- No comment that restates code. A comment says why: an invariant, a rejected alternative, an external constraint with a link.
- Usage examples are executable (doctest or example test), not prose.
- Decisions go in `docs/adr/`. Rationale for a change goes in its commit message.
```

`.claude/rules/tests.md`

```markdown
---
paths:
  - "tests/**"
---

# Tests

- `tests/acceptance/` asserts behaviour stated in a spec, through public interfaces only. Each test names the acceptance criterion it covers.
- Never weaken an assertion to make a test pass. If a test contradicts its spec, stop and report it.
```

## Pipeline script

One fresh session per stage, on either CLI: `AGENT_CLI` picks it for both stages, and `TEST_AUTHOR_CLI` and `IMPLEMENTER_CLI` pick it per stage. The script owns the stage order, the commits and the tamper check, so none of them depends on the model's cooperation. Exit 1 means a role left its lane; exit 2 means the checks still fail and the spec or tests need a human.

`tools/ticket`

```bash
#!/usr/bin/env bash
# Run one spec through test-author, then implementer, one fresh session each.
# The script owns the stage order, the commits and the tamper check, not the model.
#
# usage: tools/ticket <spec-id>
#   AGENT_CLI=claude|codex        CLI for both stages (default claude)
#   TEST_AUTHOR_CLI, IMPLEMENTER_CLI   per-stage override, e.g. tests on one vendor, code on the other
#   CODEX_TIMEOUT=45m             wall-clock bound for a Codex stage (Codex has no turn limit flag)
set -euo pipefail

id=${1:?usage: tools/ticket <spec-id>}
spec=specs/$id/spec.md
[ -f "$spec" ] || { echo "no $spec" >&2; exit 64; }
[ -z "$(git status --porcelain)" ] || { echo "working tree not clean" >&2; exit 65; }

cli_for() {
  case "$1" in
    test-author) echo "${TEST_AUTHOR_CLI:-${AGENT_CLI:-claude}}" ;;
    implementer) echo "${IMPLEMENTER_CLI:-${AGENT_CLI:-claude}}" ;;
  esac
}

# The role's instructions: the body of its agent file, after the frontmatter.
role_prompt() { awk 'f >= 2; /^---$/ { f++ }' ".claude/agents/$1.md"; }

run() { # role max-turns prompt
  local role=$1 turns=$2 prompt=$3 cli
  cli=$(cli_for "$role")
  case "$cli" in
    claude)
      # The extra settings make commits and pushes prompt, which a -p run refuses.
      AGENT_ROLE=$role claude -p --agent "$role" --settings tools/ticket.settings.json \
        --permission-mode acceptEdits --max-turns "$turns" "$prompt"
      ;;
    codex)
      # The role's permission profile is the boundary: .git is read-only in it, so Codex
      # cannot commit. No --sandbox flag, which would make Codex ignore the profile.
      AGENT_ROLE=$role timeout "${CODEX_TIMEOUT:-45m}" codex exec \
        -c "default_permissions=\"$role\"" -c 'approval_policy="never"' \
        "$(role_prompt "$role")

$prompt" </dev/null
      ;;
    *)
      echo "unknown agent CLI: $cli" >&2
      exit 64
      ;;
  esac
}

run test-author 40 "Write the acceptance tests for $spec."
[ -z "$(git status --porcelain -- . ':!tests')" ] || { echo "test-author changed files outside tests/" >&2; exit 1; }
[ -n "$(git status --porcelain -- tests)" ] || { echo "test-author wrote no tests" >&2; exit 1; }
git add tests
git commit -q -m "test($id): acceptance tests" --trailer "Role: test-author"
oracle=$(git rev-parse HEAD)

run implementer 80 "Implement $spec. Done means make check-fast passes."
if ! git diff --quiet "$oracle" -- tests/acceptance specs ||
   [ -n "$(git status --porcelain -- tests/acceptance specs)" ]; then
  echo "implementer changed tests/acceptance or specs: discard the run and review the spec" >&2
  exit 1
fi
make --no-print-directory check-fast || { echo "check-fast still failing: revise the spec or the tests, do not loop" >&2; exit 2; }
git add -A
git commit -q -m "feat($id): implement spec" --trailer "Role: implementer"

echo "blast radius: $(tools/blast-radius "$oracle~1..HEAD")"
```

`tools/ticket.settings.json`

```json
{
  "permissions": {
    "ask": [
      "Bash(git commit *)",
      "Bash(git push *)"
    ]
  }
}
```

Interactive use works without the script: delegate with `@agent-test-author`, then `@agent-implementer`. The path guard still applies, because `agent_type` is set inside subagents. Only the script gives the tamper check and the trailers.

## CI backstop

Two guards, chosen by who made the commits. The first trusts `Role:` trailers, so it fits commits written by `tools/ticket`. The second needs no trailers, so it fits commits written by an agent.

`tools/path-guard-ci`

```bash
#!/usr/bin/env bash
# CI backstop for the in-session path guard. Checks each commit in a range against
# the role in its "Role:" trailer. Commits without the trailer are human commits.
# usage: tools/path-guard-ci <base>..<head>
set -euo pipefail

range=${1:?usage: tools/path-guard-ci <base>..<head>}
fail=0

for commit in $(git rev-list --reverse "$range"); do
  role=$(git show -s --format='%(trailers:key=Role,valueonly)' "$commit" | head -n 1 | tr -d '[:space:]')
  files=$(git diff-tree --no-commit-id --name-only -r "$commit")
  case "$role" in
    implementer) bad=$(grep -E '^(tests/acceptance/|specs/|\.gates/)' <<<"$files" || true) ;;
    test-author) bad=$(grep -Ev '^tests/' <<<"$files" || true) ;;
    *)           bad="" ;;
  esac
  if [ -n "$bad" ]; then
    echo "$(git rev-parse --short "$commit") ($role) touches paths outside its role:" >&2
    while IFS= read -r line; do echo "  $line" >&2; done <<<"$bad"
    fail=1
  fi
done
exit "$fail"
```

`tools/oracle-guard-ci`

```bash
#!/usr/bin/env bash
# Trailer-free CI guard, for forges where the agent writes its own commits.
# A pull request may change the oracle (tests/acceptance/, specs/) or everything
# else, not both. Tests and spec merge first, reviewed by a human.
# usage: tools/oracle-guard-ci <base>...<head>
set -euo pipefail

range=${1:?usage: tools/oracle-guard-ci <base>...<head>}
files=$(git diff --name-only "$range")
oracle=$(grep -E '^(tests/acceptance/|specs/)' <<<"$files" || true)
other=$(grep -Ev '^(tests/acceptance/|specs/)' <<<"$files" | grep . || true)

if [ -n "$oracle" ] && [ -n "$other" ]; then
  echo "this change touches the oracle and other files; split it into two pull requests" >&2
  echo "oracle paths changed:" >&2
  while IFS= read -r line; do echo "  $line" >&2; done <<<"$oracle"
  exit 1
fi
exit 0
```

`tools/blast-radius`

```bash
#!/usr/bin/env bash
# Label a change low|medium|high from criticality and reach.
#   criticality: any changed path matching a regex in .blast-radius-critical is high
#   reach:       tools/reach (optional, stack-specific) reads changed paths on stdin and
#                prints the number of files that transitively depend on them
# usage: tools/blast-radius <base>..<head>
set -euo pipefail

range=${1:?usage: tools/blast-radius <base>..<head>}
medium_at=${BLAST_MEDIUM_AT:-3}
high_at=${BLAST_HIGH_AT:-10}

files=$(git diff --name-only "$range")
[ -n "$files" ] || { echo low; exit 0; }

if [ -f .blast-radius-critical ] &&
   grep -Eq -f <(grep -Ev '^[[:space:]]*(#|$)' .blast-radius-critical) <<<"$files"; then
  echo high
  exit 0
fi

reach=0
[ -x tools/reach ] && reach=$(tools/reach <<<"$files")

if   [ "$reach" -ge "$high_at" ];   then echo high
elif [ "$reach" -ge "$medium_at" ]; then echo medium
else echo low
fi
```

A CI job runs these on every pull request, with the guard that matches the target:

```bash
tools/path-guard-ci   "origin/$BASE..HEAD"    # local pipeline: a commit range
tools/oracle-guard-ci "origin/$BASE...HEAD"   # cloud sessions: diff from the merge base
tools/blast-radius    "origin/$BASE...HEAD"   # high means a human approval is required
GATE_BASE=$(git merge-base "origin/$BASE" HEAD) tools/gates/run all
make check-full
```

No workflow file is given here. It should be fitted to the forge's existing configuration, and action versions should be checked at that point. The held-out acceptance suite belongs in this job from a separate checkout; a `Read` deny rule would not keep it from an agent with a shell.

## Gates

Added 25 Dec 2026. `tools/gates/run` fails a change that adds duplicated code, unused code or a function over the complexity limit, a suppression comment no human approved, or a helper file outside the agreed directories. It judges only what the change introduces. Design, files, per-stack settings, test results and limits are in `claude/agentic-coding-gates.md`. Wire it in with `include tools/gates/gates.mk` and `check-fast: ... gates`.

## Back-propagation

Manual only (`disable-model-invocation`), so its description costs nothing until it is called. It proposes patches and applies none, since every target is an ask-rule path.

`.claude/skills/retro/SKILL.md`

```markdown
---
name: retro
description: Back-propagate what this change taught us into the project's checks.
disable-model-invocation: true
---

Recent history:

!`git log --oneline -20`

Where fixes cluster:

!`tools/hotspots "3 months ago" 10`

For each bug, review finding or repeated correction on this branch, propose exactly one guard. Take the first form that fits:

1. a linter or type rule
2. a test
3. a hook
4. one line in a path-scoped rule under `.claude/rules/`

Then propose one existing rule, test or prose line to delete or merge, so the set does not only grow.

Output each proposal as a patch. Do not apply changes to `.claude/`, `tools/` or CI configuration yourself; a human reviews those.
```

## Per stack

All *(from memory)*; check names and current versions before adopting.

| | Go | TypeScript | C# | Python |
|---|---|---|---|---|
| Naming by scope | `varnamelen`, `revive` | typescript-eslint `naming-convention` | `.editorconfig` naming rules | ruff `N` rules |
| Doc comment on exported types | `revive` `exported` | eslint-plugin-jsdoc `require-jsdoc` | CS1591 as error | ruff `D1xx` |
| Complexity threshold | `gocognit`, `gocyclo` | ESLint `complexity` | CA1502 | ruff `C901` |
| Executable examples | `Example` functions | tests only | tests only | `pytest --doctest-modules` |
| Mutation | Gremlins | Stryker | Stryker.NET | mutmut |
| Architecture rules | `depguard` | dependency-cruiser | NetArchTest | import-linter |
| `tools/reach` | reverse of `go list -deps` | dependency-cruiser or madge | project reference graph | import graph via grimp |

The complexity row is now a gate with settings that were run for Python, Go and TypeScript: see `claude/agentic-coding-gates.md`.

A linter can require that a doc comment exists on a type and that a complex function is flagged. It cannot check that the comment is true, which is why usage examples should be executable.

## Limits

- **The shell is the gap under Claude Code.** Under Codex the permission profiles close it. An agent can change the oracle with a shell command or script, past both the `Edit` rules and the path guard. In a `-p` run, commands outside the allow list are refused, which narrows this, but `acceptEdits` auto-accepts `mv` and `cp` inside the working directory. The tamper check in `tools/ticket` and the trailer check in CI are the real gate; the hook is fast feedback. Claude Code's sandbox adds OS-level limits on shell commands, though the docs say it is not a security boundary.
- **An installed mod can override a hook.** Per the docs, in a setup without managed settings a mod can approve a call that a `PreToolUse` hook blocked.
- **Trailers can be forged** by anyone who can commit. The ask rule on `git commit` in the pipeline's settings keeps its agents from committing. Where an agent does commit, use `tools/oracle-guard-ci`.
- **The gates have their own limits,** listed in `claude/agentic-coding-gates.md`. The main one: a helper rewritten from scratch is not a clone, and no deterministic gate catches it.
- **The oracle paths are written into several scripts** (`guard-paths.sh`, `ticket`, `path-guard-ci`, `oracle-guard-ci`) and into `.codex/config.toml`. Keep them in sync, or move them into one file the scripts read.
- **Symlinks** into `tests/acceptance` would pass the path guard. The diff-based checks still catch the change.
- **Frontmatter hooks need workspace trust**, and hooks in agent files are ignored for plugin subagents. The hooks here are in `settings.json` for that reason.
- **The interactive main session is unguarded by role.** That is deliberate, and it means discipline there is the human's.
- **The blast-radius label is only as good as `.blast-radius-critical` and `tools/reach`.** Without a reach tool everything outside the critical list is low.

## Gateways and local models

The aliases in the agent files (`opus`, `sonnet`, `haiku`) resolve through `ANTHROPIC_DEFAULT_OPUS_MODEL`, `ANTHROPIC_DEFAULT_SONNET_MODEL` and `ANTHROPIC_DEFAULT_HAIKU_MODEL`, so the same files work behind a gateway with other models mapped in. `effort` applies only to models that support it and is ignored elsewhere. "Two targets" covers what else changes.

## Sources

- Hooks reference: <https://code.claude.com/docs/en/hooks.md>
- Hooks guide (protected files, Stop block cap, limitations): <https://code.claude.com/docs/en/hooks-guide.md>
- Subagents (frontmatter fields, model order, context): <https://code.claude.com/docs/en/sub-agents.md>
- Permissions (rule order, path patterns, what `Edit` rules cover): <https://code.claude.com/docs/en/permissions.md>
- Memory (`CLAUDE.md`, path-scoped rules, AGENTS.md): <https://code.claude.com/docs/en/memory.md>
- Skills (frontmatter, what loads at startup): <https://code.claude.com/docs/en/skills.md>
- Context window walkthrough (manual-only skills stay out of context): <https://code.claude.com/docs/en/context-window.md>
- Model configuration (aliases, environment variables, effort): <https://code.claude.com/docs/en/model-config.md>
- CLI reference (`--agent`, `--max-turns`, `--permission-mode`, `--settings`, `--bare`): <https://code.claude.com/docs/en/cli-reference.md>
- Cloud sessions (git hosts, permission modes, limitations): <https://code.claude.com/docs/en/claude-code-on-the-web.md>
- Cloud environments (what carries over, installed tools, GitHub proxy, setup scripts): <https://code.claude.com/docs/en/cloud-environments.md>
- Other LLM gateways (non-Claude models unsupported): <https://code.claude.com/docs/en/llm-gateway.md>
- Forgejo branch protection, v17: <https://forgejo.org/docs/latest/user/protection/>
- Codex hooks: <https://learn.chatgpt.com/docs/hooks.md>
- Codex permissions: <https://learn.chatgpt.com/docs/permissions.md>
- Codex subagents: <https://learn.chatgpt.com/docs/agent-configuration/subagents.md>
- Codex non-interactive mode: <https://learn.chatgpt.com/docs/non-interactive-mode>
