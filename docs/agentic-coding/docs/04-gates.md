# Duplication, complexity and dead-code gates in the kit

Compiled 25 Dec 2026. Fourth note in the agentic-coding series. It implements the decision in `claude/software-factory-note.md` ("duplication, dead-code and complexity gates are required") on top of the kit in `claude/agentic-coding-kit.md`. The files are in `agentic-coding-bundle.zip` under `kit/`.

**Status.** Built and run. The kit's harness now has 206 checks (102 before this change) and all pass; shellcheck is clean. The gates were run with the real analyzers for Python, Go and TypeScript, and inside the real Codex CLI 0.180.0 sandbox under the `implementer` profile. Not done:

- **C# and Java ran against stub `dotnet` and `pmd` binaries only.** The .NET SDK is not in the test environment and PMD could not be installed there. The stubs print output in the formats I remember, so those two presets prove the plumbing and nothing about the real tools.
- **No Claude Code or Codex session ran.** The Stop hook was fed a simulated payload, as in the kit note.
- **Not wired into devcontainer-speckit.** That needs the template's `Makefile` and `managed-settings.json`, which I have not seen.

Versions used: jscpd 5.4.4, Fallow 4.0.1, ruff 0.16.9, vulture 2.16, golangci-lint 2.14.0, Go 1.27.5.

## What a run looks like

An agent pasted one helper under a new name, copied another with every identifier changed, and rewrote a third from scratch. None of the three is called. `tools/gates/run all`:

```
gate dup: duplicated code introduced since 96eb07e. Call the existing code, or move it to a shared home.
Clone found (python, renamed) [NEW]
 - src/orders/amounts.py [1:1 - 9:39] (9 lines, 88 tokens)
   src/util/text.py [18:1 - 26:41]
Clone found (python, renamed) [NEW]
 - src/orders/labels.py [1:1 - 12:16] (12 lines, 111 tokens)
   src/util/text.py [4:1 - 15:16]
gate dead: 3 new finding(s) since 96eb07e
  src/orders/amounts.py:1: unused function 'to_cents' (60% confidence)
  src/orders/labels.py:1: unused function 'make_label_slug' (60% confidence)
  src/orders/names.py:4: unused function 'url_name' (60% confidence)
gates failed: dup dead
```

The duplication gate names both locations, so the fix is "call the one in `src/util/text.py`". The rewritten helper (`names.py`) passes the duplication gate, as the software-factory note predicted. Here the dead-code gate catches it only because nothing calls it yet.

## The gates

Every gate fails only on what the change introduces. "The change" is the working tree against `HEAD` in a session, and `GATE_BASE..HEAD` in CI.

| Gate | Fails when | Tool | How "new" is decided |
|---|---|---|---|
| `dup` | The change adds a clone, including a copy with identifiers or literals changed | jscpd, all stacks | Clone fingerprints of the base commit are the baseline; anything outside it is new |
| `complexity` | A function goes over the limit, or one already over it gets worse | ruff C901; golangci-lint `gocognit`, `cyclop`; Fallow `health`; CA1502; PMD | Finding sets at base and at the change are compared with line numbers removed |
| `dead` | The change adds unused code, or removes the last caller of something | vulture; golangci-lint `unused`; Fallow `dead-code`; IDE0051, IDE0052; PMD | Same comparison |
| `suppressions` | An added line carries a suppression comment (`# noqa`, `//nolint`, `jscpd:ignore-start`, `#pragma warning disable`, `@SuppressWarnings`, `NOPMD`, `fallow-ignore`) | none | Added lines of the diff; a human approves one by listing the exact line in `.gates/suppressions-approved` |
| `helpers` | A new file named `*util*` or `*helper*` appears outside the directories in `.gates/helper-dirs` | none | Added files of the diff |

`tools/gates/run report` is advisory and always exits 0. It lists the function names the change adds, with the location of any existing function of the same name, and the function pairs jscpd finds structurally similar below the clone threshold. It is meant for the pull request, in front of the reviewer.

## Where this departs from the software-factory note

That note was written from tool documentation. Running the tools changed six things.

1. **jscpd does not need a wrapper, and CPD is not needed at all.** The note said jscpd reports on the whole tree and has the wrong shape for a per-change gate. Version 5.4.4 has `--baseline`, `--new-only` and `--fail-on-new-clones`, matches renamed copies with `--ignore-identifiers` and `--ignore-literals`, and covers C#, Java, Go, Python and TypeScript. So the kit uses one duplication engine for every stack. "Not in the base's baseline" is also a tighter rule than the note's "clone family touches a changed file": an old clone in a file you edit does not fail.
2. **Tools that check out the base themselves break in a sandbox.** jscpd's `--baseline-from-ref` and Fallow's `audit --base` both create a git worktree, which writes under `.git`. The Codex `implementer` profile makes `.git` read-only, and both failed there. The kit reads the base with `git archive` into a scratch directory instead. For Fallow I found no option that avoids the worktree, so the runner falls back to `--gate all` and says so: every finding in the changed files counts.
3. **Line-based "new issue" filters miss the two cases that matter.** golangci-lint's `--new-from-rev` keeps findings on changed lines. A complexity finding sits on the function's declaration line, which an agent adding a branch does not touch. A function made unused by deleting its last caller sits in a file the change never opened. `tools/gates/introduced` compares whole finding sets instead, and a test covers the second case.
4. **golangci-lint needs two settings to be comparable.** It prints paths relative to the config file's directory, and by default keeps one finding per line, which hid `cyclop` behind `gocognit`. The gate config sets `relative-path-mode: gomod` and `uniq-by-line: false`.
5. **Fallow 4 changed under the note.** The config key is `duplication` (`duplicates` is rejected). Complexity findings are warnings and exit 0 unless `--fail-on-findings` is passed. Without a coverage file its CRAP score is an estimate that fails most new untested functions, so the gate config sets `maxCrap` out of reach and leaves cyclomatic and cognitive limits to decide.
6. **For Python the dead-code gate is wider than the note asked.** The note said to gate on unused private and internal code only. vulture at 60% confidence reports any function nothing in `src` and `tests` refers to, public ones included. I kept that, because a public helper written and never called is the failure this gate exists for, and change scoping keeps old findings out. Functions that only a framework calls go in `ignore_names` or `ignore_decorators` in `.gates/vulture.toml`; raise `min_confidence` there to narrow the gate.

Ruff has no cognitive-complexity rule. C901 is McCabe; `PLR0912`, `PLR0915` and `PLR1702` can be added to `GATE_PY_COMPLEXITY_RULES`.

## Layout

```
.gates/                       gate settings; behind the same ask rule as the other guardrails
  gates.conf                  stacks, paths, limits, which gates the Stop hook runs
  jscpd.json                  token floor, renamed-copy matching, ignored paths
  helper-dirs                 where helper files may be created
  suppressions-approved       suppression comments a human has accepted
  golangci.yml                Go: gate linters and limits (not the project's lint config)
  vulture.toml                Python: confidence floor and ignored names
  fallow.json                 TypeScript: limits
  pmd-ruleset.xml             Java: rules and limits
tools/gates/
  run                         the runner: fast | all | report | one gate
  introduced                  base-versus-change comparison for any line-oriented analyzer
  lib.sh                      base commit, added files, added lines, base tree
  gates.mk                    make targets
tools/hotspots                files ranked by fix commits; input for /retro
```

Delete the stack files you do not use.

## Wiring

In the project `Makefile`:

```make
include tools/gates/gates.mk
check-fast: lint types unit gates
check-full: check-fast gates-all e2e
```

`gates` runs the list in `GATE_FAST`, `gates-all` runs everything. The Stop hook already runs `make check-fast` and hands the last 40 lines back to the agent, so keep `gates` last in `check-fast`. A test covers that path: the hook exits 2 and its message contains both clone locations.

In CI, on every pull request. The clone needs full history (`fetch-depth: 0`):

```bash
BASE=$(git merge-base "origin/$TARGET" HEAD)
GATE_BASE=$BASE tools/gates/run all
GATE_BASE=$BASE tools/gates/run report    # post the output on the pull request
```

Without `GATE_BASE` and with a clean tree, the runner compares `HEAD` with its parent only.

**Locking the verdict.** Limits and approvals live in `.gates/`, and four things guard it: the Claude Code ask rule `Edit(/.gates/**)`, the Codex `implementer` profile (read-only, tested in the sandbox), `guard-paths.sh` for the implementer role, and `tools/path-guard-ci`, which rejects an implementer commit that touches `.gates/`. The Python analyzers are run with `ruff --isolated` and `vulture --config .gates/vulture.toml`, so `pyproject.toml` cannot loosen them; a test covers both. For C#, `.editorconfig` and `Directory.Build.props` can switch a rule off and are not guarded by the kit: add them to the ask rules and the Codex profile.

**devcontainer-speckit.** The gates belong in the project's `Makefile`, the `.gates/**` guard in managed settings beside the oracle guards, and the analyzers in the image for the implement phase. None of them needs network access at run time.

## Per stack

| Stack | Complexity | Dead code | Tested with |
|---|---|---|---|
| `python` | `ruff check --isolated --select C901`, limit `GATE_PY_MAX_COMPLEXITY` (10) | `vulture src tests --config .gates/vulture.toml` (60% confidence) | Real tools |
| `go` | golangci-lint `gocognit` (15), `cyclop` (20) | golangci-lint `unused` | Real tools |
| `ts` | `fallow audit --only-analyses health`, cyclomatic 20, cognitive 15 | `fallow audit --only-analyses dead-code` | Real tool, without `node_modules` |
| `csharp` | `dotnet build` warnings matching `CA1502` | Warnings matching `IDE0051`, `IDE0052`, `CS0169`, `CS0414` | Stub only |
| `java` | `pmd check` with `CognitiveComplexity` (15), `CyclomaticComplexity` (20) | `UnusedPrivateMethod`, `UnusedPrivateField`, `UnusedLocalVariable` | Stub only |
| anything else | `GATE_COMPLEXITY_CMD` | `GATE_DEAD_CMD` | Fake analyzer |

A custom command only has to print `path:line: finding` lines. For C#, CA1502 is off by default and IDE0051 needs `EnforceCodeStyleInBuild`; both have to be turned on as warnings in the project before the build prints anything for the gate to compare. The property names in `pmd-ruleset.xml` are from memory. The Fallow run had no `node_modules`, so framework plugins and package exports were not exercised.

The limits are the generous hard tier the note asked for. The kit's style rule (over the threshold: a header comment or a split) stays the soft tier.

## Files

`tools/gates/run`

```bash
#!/usr/bin/env bash
# Duplication, complexity and dead-code gates, the suppression lock and the
# helper-path rule. Each one fails only on what the change introduces.
#
# usage: tools/gates/run [fast|all|report|dup|complexity|dead|suppressions|helpers|symbols|similar]
#   fast    the gates named in GATE_FAST (the Stop hook, through make check-fast)
#   all     every gate (CI)
#   report  advisory: new symbols and structurally similar functions; always exits 0
# Settings: .gates/gates.conf. Base commit: GATE_BASE, see lib.sh.
set -u

here=$(cd "$(dirname "$0")" && pwd)
# shellcheck source=tools/gates/lib.sh
. "$here/lib.sh"
cd "$(git rev-parse --show-toplevel)" || exit 64

GATE_STACKS=""
GATE_SRC="src"
GATE_FAST="dup complexity dead suppressions helpers"
GATE_PY_COMPLEXITY_RULES="C901"
GATE_PY_MAX_COMPLEXITY=10
GATE_PY_DEAD_PATHS="src tests"
GATE_PY_DEAD_ARGS="--config .gates/vulture.toml"
GATE_GO_COMPLEXITY_LINTERS="gocognit,cyclop"
GATE_GO_DEAD_LINTERS="unused"
GATE_CS_BUILD="dotnet build --no-incremental -nologo -v:q -clp:NoSummary"
GATE_CS_COMPLEXITY_IDS="CA1502"
GATE_CS_DEAD_IDS="IDE0051|IDE0052|CS0169|CS0414"
GATE_JAVA_COMPLEXITY_RULES="CognitiveComplexity|CyclomaticComplexity"
GATE_JAVA_DEAD_RULES="UnusedPrivateMethod|UnusedPrivateField|UnusedLocalVariable"
GATE_COMPLEXITY_CMD=""
GATE_DEAD_CMD=""
GATE_HELPER_NAMES="util|helper"
GATE_SKIP_PATHS='^(\.gates/|tools/|docs/)|\.md$'
GATE_SIMILARITY=0.5
# shellcheck source=/dev/null
[ -f .gates/gates.conf ] && . .gates/gates.conf

has_stack() { case " $GATE_STACKS " in *" $1 "*) return 0 ;; *) return 1 ;; esac; }
cache=${GATE_CACHE:-${TMPDIR:-/tmp}/gates-cache}
# Go writes a build cache; inside a sandbox the default location is read-only.
if has_stack go && command -v go >/dev/null 2>&1 && [ ! -w "$(go env GOCACHE 2>/dev/null)" ]; then
  export GOCACHE=$cache/go-build GOLANGCI_LINT_CACHE=$cache/golangci-lint
  mkdir -p "$GOCACHE" "$GOLANGCI_LINT_CACHE"
fi

base=$(gate_base) || exit 64
short=$(git rev-parse --short "$base")
read -r -a src <<<"$GATE_SRC"
GATE_RUN_TMP=$(mktemp -d) || exit 64
export GATE_RUN_TMP
trap 'rm -rf "$GATE_RUN_TMP"' EXIT

split() { read -r -a words <<<"$1"; }

need() {
  command -v "$1" >/dev/null 2>&1 && return 0
  echo "gate $2: $1 not found. Install it, or the gate cannot judge this change." >&2
  return 3
}

# Added lines outside the paths the suppression and helper rules leave alone.
added_lines() {
  gate_added_lines "$base" | SKIP=$GATE_SKIP_PATHS awk -F'\t' '$1 !~ ENVIRON["SKIP"]'
}

# New clones only. The baseline is the clone list of the base commit, built once
# per commit from an extracted copy (jscpd's own --baseline-from-ref needs to
# write under .git, which a sandboxed agent cannot).
jscpd_new() {
  local baseline tree dir
  baseline=$cache/jscpd-$(gate_key "$base" "$GATE_SRC").json
  if [ ! -f "$baseline" ]; then
    tree=$GATE_RUN_TMP/base
    if ! mkdir -p "$cache" || ! gate_base_tree "$base" "$tree"; then echo "cannot read $base"; return 64; fi
    for dir in "${src[@]}"; do mkdir -p "$tree/$dir"; done
    (cd "$tree" && jscpd "${src[@]}" --config .gates/jscpd.json --baseline "$baseline.tmp" --update-baseline \
      --reporters silent --no-tips) >/dev/null 2>&1 || { echo "jscpd could not scan the base commit"; return 64; }
    mv "$baseline.tmp" "$baseline"
    rm -rf "$tree"
  fi
  jscpd "${src[@]}" --config .gates/jscpd.json --baseline "$baseline" --new-only --fail-on-new-clones \
    --absolute --reporters console --no-colors --no-tips "$@" 2>&1 | sed "s#$PWD/##g"
  return "${PIPESTATUS[0]}"
}

gate_dup() {
  local out
  need jscpd dup || return
  out=$(jscpd_new) && return 0
  if ! grep -q '^Clone found' <<<"$out"; then
    echo "gate dup: jscpd failed"
    tail -n 15 <<<"$out"
    return 1
  fi
  echo "gate dup: duplicated code introduced since $short. Call the existing code, or move it to a shared home."
  grep -E -A2 '^Clone found' <<<"$out" | grep -v '^--$'
  return 1
}

fallow_audit() {
  local label=$1 analysis=$2 out note=""
  need fallow "$label" || return
  out=$(fallow audit --base "$base" --only-analyses "$analysis" --fail-on-findings --config .gates/fallow.json --no-cache 2>&1) && return 0
  # Fallow compares with the base in a git worktree. Where .git is read-only
  # (a sandboxed agent) that fails, so judge every finding in the changed files instead.
  if grep -q 'could not create a temporary worktree' <<<"$out"; then
    out=$(fallow audit --base "$base" --gate all --only-analyses "$analysis" --fail-on-findings --config .gates/fallow.json --no-cache 2>&1) && return 0
    note=" (no base comparison here: every finding in the changed files counts)"
  fi
  echo "gate $label: fallow audit ($analysis) failed for the change since $short$note"
  grep -Ev '^[[:space:]]*$|WARN |https://|verify sentinel' <<<"$out" | tail -n 25
  return 1
}

gate_complexity() {
  local rc=0 words
  if has_stack python; then
    "$here/introduced" complexity -- ruff check --isolated --no-cache --output-format concise \
      --select "$GATE_PY_COMPLEXITY_RULES" --config "lint.mccabe.max-complexity = $GATE_PY_MAX_COMPLEXITY" "${src[@]}" || rc=1
  fi
  if has_stack go; then
    "$here/introduced" complexity -- golangci-lint run --config .gates/golangci.yml --enable-only "$GATE_GO_COMPLEXITY_LINTERS" \
      --output.text.print-issued-lines=false --output.text.colors=false ./... || rc=1
  fi
  if has_stack ts; then fallow_audit complexity health || rc=1; fi
  if has_stack csharp; then
    split "$GATE_CS_BUILD"
    "$here/introduced" complexity --match "warning ($GATE_CS_COMPLEXITY_IDS):" -- "${words[@]}" || rc=1
  fi
  if has_stack java; then
    "$here/introduced" complexity --match "($GATE_JAVA_COMPLEXITY_RULES):" -- pmd check --dir "${src[@]}" \
      --rulesets .gates/pmd-ruleset.xml --format text --no-cache --no-progress || rc=1
  fi
  if [ -n "$GATE_COMPLEXITY_CMD" ]; then
    split "$GATE_COMPLEXITY_CMD"
    "$here/introduced" complexity -- "${words[@]}" || rc=1
  fi
  return "$rc"
}

gate_dead() {
  local rc=0 words paths
  if has_stack python; then
    split "$GATE_PY_DEAD_PATHS"; paths=("${words[@]}")
    split "$GATE_PY_DEAD_ARGS"
    "$here/introduced" dead -- vulture "${paths[@]}" "${words[@]}" || rc=1
  fi
  if has_stack go; then
    "$here/introduced" dead -- golangci-lint run --config .gates/golangci.yml --enable-only "$GATE_GO_DEAD_LINTERS" \
      --output.text.print-issued-lines=false --output.text.colors=false ./... || rc=1
  fi
  if has_stack ts; then fallow_audit dead dead-code || rc=1; fi
  if has_stack csharp; then
    split "$GATE_CS_BUILD"
    "$here/introduced" dead --match "warning ($GATE_CS_DEAD_IDS):" -- "${words[@]}" || rc=1
  fi
  if has_stack java; then
    "$here/introduced" dead --match "($GATE_JAVA_DEAD_RULES):" -- pmd check --dir "${src[@]}" \
      --rulesets .gates/pmd-ruleset.xml --format text --no-cache --no-progress || rc=1
  fi
  if [ -n "$GATE_DEAD_CMD" ]; then
    split "$GATE_DEAD_CMD"
    "$here/introduced" dead -- "${words[@]}" || rc=1
  fi
  return "$rc"
}

# A suppression comment switches a gate off for one place, so a new one needs a
# human: its exact line has to be listed in .gates/suppressions-approved.
gate_suppressions() {
  local markers hits
  markers='jscpd:ignore-(start|end)|fallow-ignore|#[[:space:]]*noqa|//[[:space:]]*nolint|#pragma[[:space:]]+warning[[:space:]]+disable|SuppressMessage|@SuppressWarnings|NOPMD|CPD-OFF'
  if [ -f .gates/suppression-markers ]; then
    markers=$(grep -Ev '^[[:space:]]*(#|$)' .gates/suppression-markers | paste -sd'|' -)
  fi
  [ -n "$markers" ] || return 0
  hits=$(added_lines | grep -E -- "$markers" | awk -F'\t' -v approved=.gates/suppressions-approved '
      function trim(s) { gsub(/^[ \t]+|[ \t]+$/, "", s); return s }
      BEGIN { while ((getline line < approved) > 0) ok[trim(line)] = 1 }
      { text = $0; sub(/^[^\t]*\t[^\t]*\t/, "", text); text = trim(text)
        if (!(($1 ": " text) in ok)) print "  " $1 ":" $2 ": " text }')
  [ -z "$hits" ] && return 0
  echo "gate suppressions: new suppression comment(s) since $short. Fix the finding instead."
  echo "$hits"
  echo "  A human can approve one by adding '<path>: <the line>' to .gates/suppressions-approved."
  return 1
}

# One home per kind of helper: a new file whose name says "helper" has to live
# in a directory listed in .gates/helper-dirs, where the existing ones are found first.
gate_helpers() {
  local file dir bad="" dirs
  if [ ! -f .gates/helper-dirs ]; then
    echo "gate helpers: .gates/helper-dirs not found, skipped" >&2
    return 0
  fi
  dirs=$(grep -Ev '^[[:space:]]*(#|$)' .gates/helper-dirs)
  while IFS= read -r file; do
    [ -n "$file" ] || continue
    grep -Eiq -- "$GATE_HELPER_NAMES" <<<"${file##*/}" || continue
    while IFS= read -r dir; do
      [ -n "$dir" ] && [[ $file == "${dir%/}"/* ]] && continue 2
    done <<<"$dirs"
    bad+="  $file"$'\n'
  done < <(gate_added "$base" | grep -Ev -- "$GATE_SKIP_PATHS")
  [ -z "$bad" ] && return 0
  echo "gate helpers: new helper file(s) outside the agreed directories since $short."
  printf '%s' "$bad"
  echo "  Extend an existing helper, or put the file under one of: $(paste -sd' ' - <<<"$dirs")"
  return 1
}

# Advisory. Function names the change adds, and where the same name is already
# defined: the cheapest way for a reviewer to spot a second copy of a helper.
report_symbols() {
  local path line text name same
  echo "New function names since $short:"
  added_lines | while IFS=$'\t' read -r path line text; do
    case "$path" in
      *.py) name=$(sed -nE 's/^[[:space:]]*(async[[:space:]]+)?def[[:space:]]+([A-Za-z_][A-Za-z0-9_]*).*/\2/p' <<<"$text") ;;
      *.go) name=$(sed -nE 's/^func[[:space:]]+(\([^)]*\)[[:space:]]*)?([A-Za-z_][A-Za-z0-9_]*).*/\2/p' <<<"$text") ;;
      *.ts|*.tsx|*.js|*.jsx|*.mjs)
        name=$(sed -nE -e 's/^[[:space:]]*(export[[:space:]]+)?(default[[:space:]]+)?(async[[:space:]]+)?function\*?[[:space:]]+([A-Za-z_$][A-Za-z0-9_$]*).*/\4/p' \
          -e 's/^[[:space:]]*(export[[:space:]]+)?(const|let|var)[[:space:]]+([A-Za-z_$][A-Za-z0-9_$]*)[[:space:]]*=[[:space:]]*(async[[:space:]]*)?(\(|function).*/\3/p' <<<"$text" | head -n 1) ;;
      *.cs|*.java)
        name=$(sed -nE 's/^[[:space:]]*((public|private|protected|internal|static|final|abstract|virtual|override|async|sealed|synchronized)[[:space:]]+)+[A-Za-z_][A-Za-z0-9_<>,.?]*(\[\])?[[:space:]]+([A-Za-z_][A-Za-z0-9_]*)[[:space:]]*\(.*/\4/p' <<<"$text") ;;
      *) name="" ;;
    esac
    [ -n "$name" ] || continue
    same=$(grep -rnE -- "(^|[^A-Za-z0-9_])${name}[[:space:]]*(\(|=|<)" "${src[@]}" 2>/dev/null \
      | grep -E -- "(def|func|function|const|let|var|public|private|protected|internal|static)[[:space:]]" \
      | grep -v -- "^$path:$line:" | cut -d: -f1,2 | head -n 3 | paste -sd' ' -)
    printf '  %-28s %s:%s%s\n' "$name" "$path" "$line" "${same:+   same name at: $same}"
  done
}

report_similar() {
  local out
  command -v jscpd >/dev/null 2>&1 || return 0
  out=$(jscpd_new --similarity="$GATE_SIMILARITY" --kind ast)
  echo "Structurally similar functions introduced since $short (advisory):"
  grep -E -A2 '^Clone found' <<<"$out" | grep -v '^--$' || echo "  none"
}

run_gates() {
  local gate failed=""
  for gate in "$@"; do
    case "$gate" in
      dup|complexity|dead|suppressions|helpers) "gate_$gate" || failed+=" $gate" ;;
      *) echo "gates: unknown gate '$gate'" >&2; failed+=" $gate" ;;
    esac
  done
  [ -z "$failed" ] && return 0
  echo "gates failed:$failed"
  return 1
}

case "${1:-fast}" in
  fast)   split "$GATE_FAST"; run_gates "${words[@]}" ;;
  all)    run_gates dup complexity dead suppressions helpers ;;
  report) report_symbols; report_similar; exit 0 ;;
  symbols) report_symbols ;;
  similar) report_similar ;;
  dup|complexity|dead|suppressions|helpers) "gate_$1" ;;
  *) echo "usage: tools/gates/run [fast|all|report|dup|complexity|dead|suppressions|helpers|symbols|similar]" >&2; exit 64 ;;
esac
```

`tools/gates/introduced`

```bash
#!/usr/bin/env bash
# Fails when a line-oriented analyzer reports a finding at the working tree that
# it does not report at the base commit. Findings are compared without their line
# and column numbers, so code that only moved is not new, and a finding whose
# text changed (a function that grew more complex) is.
#
# usage: tools/gates/introduced <label> [--match ERE] -- <command> [args...]
#   --match  keep only findings that match this pattern (one build, several gates)
# env: GATE_BASE (see lib.sh), GATE_CACHE (base results, default $TMPDIR/gates-cache)
set -u

# shellcheck source=tools/gates/lib.sh
. "$(dirname "$0")/lib.sh"

label=${1:?usage: introduced <label> [--match ERE] -- <command...>}
shift
match='.'
if [ "${1:-}" = "--match" ]; then match=$2; shift 2; fi
[ "${1:-}" = "--" ] && shift
[ $# -gt 0 ] || { echo "introduced: no command" >&2; exit 64; }

cd "$(git rev-parse --show-toplevel)" || exit 64
base=$(gate_base) || exit 64

if ! command -v "$1" >/dev/null 2>&1; then
  echo "gate $label: $1 not found. Install it, or the gate cannot judge this change." >&2
  exit 3
fi

# Findings are the lines that start with "path:line" or "path(line" and match --match.
findings() {
  grep -E -- '^[^[:space:]:(]+[:(][0-9]+' "$1" | grep -E -- "$match"
}
# "path:12:5: text", "path:12: text" and "path(12,5): text" all become "path: text".
normalize() {
  sed -E 's/^([^[:space:]:(]+)[:(][0-9]+([:,][0-9]+)?\)?:?[[:space:]]*/\1: /'
}

cache=${GATE_CACHE:-${TMPDIR:-/tmp}/gates-cache}
mkdir -p "$cache" || exit 64
work=$(mktemp -d) || exit 64
trap 'rm -rf "$work"' EXIT

key=$(gate_key "$base" "$@")
base_raw=$cache/base-$key.out
if [ ! -f "$base_raw" ]; then
  if ! gate_base_tree "$base" "$work/base"; then
    echo "gate $label: cannot read $base" >&2
    exit 64
  fi
  (cd "$work/base" && "$@") >"$work/base.out" 2>&1
  # Absolute paths in the output would differ between the two trees.
  sed "s#$work/base/##g" "$work/base.out" >"$base_raw.tmp" && mv "$base_raw.tmp" "$base_raw"
fi

# One build can feed several gates within a run.
head_raw=${GATE_RUN_TMP:-$work}/head-$key.out
if [ ! -f "$head_raw" ]; then
  "$@" >"$work/head.out" 2>&1
  sed "s#$PWD/##g" "$work/head.out" >"$head_raw"
fi

findings "$head_raw" >"$work/head.orig"
normalize <"$work/head.orig" >"$work/head.norm"
findings "$base_raw" | normalize >"$work/base.norm"

new=$(awk -v basefile="$work/base.norm" -v normfile="$work/head.norm" '
  BEGIN { while ((getline line < basefile) > 0) seen[line]++ }
  { getline norm < normfile; if (seen[norm] > 0) seen[norm]--; else print "  " $0 }' "$work/head.orig")

[ -z "$new" ] && exit 0
count=$(wc -l <<<"$new" | tr -d ' ')
echo "gate $label: $count new finding(s) since $(git rev-parse --short "$base")"
echo "$new"
exit 1
```

`tools/gates/lib.sh`

```bash
#!/usr/bin/env bash
# Shared by the gate scripts. Every gate judges what a change introduces, so
# they all need the same answer to "changed since what?".

# The commit a change is measured against. CI sets GATE_BASE (the merge base
# with the target branch). In a session the working tree is measured against
# HEAD; with a clean tree the last commit is measured against its parent.
gate_base() {
  if [ -n "${GATE_BASE:-}" ]; then
    git rev-parse --verify --quiet "${GATE_BASE}^{commit}" && return 0
    echo "gates: GATE_BASE '$GATE_BASE' is not a commit" >&2
    return 1
  fi
  if [ -n "$(git status --porcelain)" ]; then
    git rev-parse HEAD
  else
    git rev-parse --verify --quiet 'HEAD~1^{commit}' || git rev-parse HEAD
  fi
}

# Files added since the base, untracked ones included. Run from the repository root.
gate_added() {
  { git diff --name-only --diff-filter=A "$1" --; git ls-files --others --exclude-standard; } | sort -u
}

# Lines added since the base as "path<TAB>line<TAB>text", untracked files included.
gate_added_lines() {
  git diff -U0 --no-color --no-ext-diff --diff-filter=ACMR "$1" -- | awk '
    /^diff --git /    { header = 1; path = ""; next }
    header && /^\+\+\+ b\// { path = substr($0, 7); next }
    /^@@ /            { header = 0; split($3, at, ","); line = substr(at[1], 2) + 0; next }
    !header && /^\+/  { if (path != "") { print path "\t" line "\t" substr($0, 2); line++ } }'
  git ls-files --others --exclude-standard | while IFS= read -r file; do
    grep -Iq . "$file" 2>/dev/null || continue
    awk -v path="$file" '{ print path "\t" FNR "\t" $0 }' "$file"
  done
}

# The base commit's files in a scratch directory, read with git archive so that
# nothing under .git is written (a sandboxed agent cannot write there). The gate
# configuration of the change is laid over it: the base is judged by today's
# rules, so tightening a limit does not fail old code.
gate_base_tree() { # base dir
  mkdir -p "$2" || return 1
  git archive "$1" | tar -x -C "$2" || return 1
  rm -rf "$2/.gates"
  if [ -d .gates ]; then cp -R .gates "$2/.gates"; fi
}

# Cache key for a result computed at the base: the commit, the gate configuration and the command.
gate_key() {
  local config
  config=$(find .gates -type f 2>/dev/null | LC_ALL=C sort | xargs cat 2>/dev/null | cksum | tr -d ' ')
  printf '%s\n' "$config" "$@" | cksum | tr -d ' '
}
```

`tools/gates/gates.mk`

```make
# include tools/gates/gates.mk
# Then add `gates` to check-fast and `gates-all` to check-full.
.PHONY: gates gates-all gates-report
gates:
	@tools/gates/run fast
gates-all:
	@tools/gates/run all
gates-report:
	@tools/gates/run report
```

`.gates/gates.conf`

```bash
# Settings for tools/gates/run. Sourced as shell. Changes here need a human:
# the file sits behind the same ask rule as the other guardrails.

# Which analyzers run for complexity and dead code: python go ts csharp java
GATE_STACKS="python"
# Directories the duplication gate and the analyzers read.
GATE_SRC="src"
# What the Stop hook runs through make check-fast. CI runs everything.
GATE_FAST="dup complexity dead suppressions helpers"

# Python: ruff rules and the McCabe limit; vulture paths (tests count as callers).
# Both ignore pyproject.toml, so the limits cannot be loosened from there.
#GATE_PY_COMPLEXITY_RULES="C901"
#GATE_PY_MAX_COMPLEXITY=10
#GATE_PY_DEAD_PATHS="src tests"
#GATE_PY_DEAD_ARGS="--config .gates/vulture.toml"

# Any other stack: a command that prints "path:line: finding" lines.
#GATE_COMPLEXITY_CMD=""
#GATE_DEAD_CMD=""

# Helper-path rule: a new file whose name matches this needs a listed directory.
#GATE_HELPER_NAMES="util|helper"
```

`.gates/jscpd.json`

```json
{
  "minTokens": 50,
  "minLines": 5,
  "ignoreIdentifiers": true,
  "ignoreLiterals": true,
  "ignore": ["**/generated/**", "**/migrations/**", "**/*.min.*"]
}
```

`.gates/helper-dirs`

```
# Directories where helper and utility files may be created, one per line.
# A new file named *util* or *helper* anywhere else fails the helpers gate.
src/util/
tests/support/
```

`.gates/suppressions-approved`

```
# Suppression comments a human has approved, one per line:
# <path>: <the whole line, as written>
```

`.gates/vulture.toml`

```toml
# vulture settings for the dead-code gate. The gate passes this file with
# --config, so [tool.vulture] in pyproject.toml cannot hide findings from it.
# Entry points that only a framework calls go in ignore_names or ignore_decorators.
[tool.vulture]
min_confidence = 60
```

`.gates/golangci.yml`

```yaml
# golangci-lint settings for tools/gates/run only. The project's own lint
# configuration stays in .golangci.yml; the gates never read it.
version: "2"
run:
  # Paths relative to go.mod, so findings at the base commit and at the change line up.
  relative-path-mode: gomod
issues:
  # Report every finding: 0 lifts golangci-lint's default caps (50 per linter,
  # 3 with the same text), which would hide findings from the comparison.
  max-issues-per-linter: 0
  max-same-issues: 0
  # Keep two findings on one line (a function can be both unused and too complex).
  uniq-by-line: false
linters:
  default: none
  enable: [unused, gocognit, cyclop]
  settings:
    gocognit:
      min-complexity: 15
    cyclop:
      max-complexity: 20
```

`.gates/fallow.json`

```json
{
  "duplication": { "enabled": false },
  "health": { "maxCyclomatic": 20, "maxCognitive": 15, "maxCrap": 100000 }
}
```

`.gates/pmd-ruleset.xml`

```xml
<?xml version="1.0" encoding="UTF-8"?>
<ruleset name="gates" xmlns="http://pmd.sourceforge.net/ruleset/2.0.0">
  <description>Complexity and dead-code rules for tools/gates/run.</description>
  <rule ref="category/java/design.xml/CognitiveComplexity">
    <properties><property name="reportLevel" value="15"/></properties>
  </rule>
  <rule ref="category/java/design.xml/CyclomaticComplexity">
    <properties><property name="methodReportLevel" value="20"/></properties>
  </rule>
  <rule ref="category/java/bestpractices.xml/UnusedPrivateMethod"/>
  <rule ref="category/java/bestpractices.xml/UnusedPrivateField"/>
  <rule ref="category/java/bestpractices.xml/UnusedLocalVariable"/>
</ruleset>
```

`tools/hotspots`

```bash
#!/usr/bin/env bash
# Where fixes and changes cluster: files ranked by the number of fix commits
# that touched them, then by all commits. Input for the retro, not a gate.
# usage: tools/hotspots [since] [top]      e.g. tools/hotspots "3 months ago" 15
# env: HOTSPOT_FIX, a case-insensitive pattern for the subject of a fix commit
set -euo pipefail

since=${1:-6 months ago}
top=${2:-20}
fix=${HOTSPOT_FIX:-^(fix|bug|hotfix|revert)}

cd "$(git rev-parse --show-toplevel)"
tab=$(printf '\t')
rows=$(git log --since="$since" --no-merges --name-only --format='@%s' \
  | FIX=$fix awk '
      /^@/ { is_fix = (tolower(substr($0, 2)) ~ tolower(ENVIRON["FIX"])); next }
      NF   { changes[$0]++; if (is_fix) fixes[$0]++ }
      END  { for (file in changes) printf "%d\t%d\t%s\n", fixes[file] + 0, changes[file], file }' \
  | sort -t "$tab" -k1,1nr -k2,2nr -k3,3)

printf 'fixes\tchanges\tfile (since %s)\n' "$since"
shown=0
while IFS=$tab read -r fixes changes file; do
  [ -n "$file" ] && [ -e "$file" ] || continue
  printf '%s\t%s\t%s\n' "$fixes" "$changes" "$file"
  shown=$((shown + 1))
  [ "$shown" -ge "$top" ] && break
done <<<"$rows"
exit 0
```

## Limits

- **A helper rewritten from scratch still passes the duplication gate.** A test asserts it, so the limit is on record. What the kit offers against it is the helper-path rule, the instruction to search before writing, and the report. jscpd also has a `--semantic` mode that compares embeddings from a local model; I did not try it.
- **The comparison keys on path and message.** Renaming or moving a file makes its old findings count as new. When an analyzer cannot run at the base, for example because a scanned directory did not exist yet, every finding counts as new.
- **A missing analyzer fails the gate.** That is deliberate: a gate that passes when its tool is absent is not a gate. It also means the tools have to be installed wherever `check-fast` runs.
- **The base is judged by the change's `.gates/` settings,** so tightening a limit does not fail old code, and results are cached per commit, settings and command under `$TMPDIR/gates-cache`.
- **The helper rule matches substrings.** `util|helper` also matches `futility.py`. Set `GATE_HELPER_NAMES` if that bites.
- **The suppression lock reads added lines only.** An approved line stays approved when it moves within its file, and needs a new approval in another file. Markdown, `docs/`, `tools/` and `.gates/` are skipped.
- **The new-symbol report is regular expressions.** It worked on the Python, Go and TypeScript fixtures. The C# and Java pattern has not been run on real code.
- **Speed is measured on fixtures only:** well under a second for Python, Go and TypeScript with warm caches. `dotnet build` will not fit in `check-fast`; take `complexity` and `dead` out of `GATE_FAST` for C# and leave them to CI.
- **DRY is about knowledge, not text.** The gate cannot tell two blocks that must change together from two that only look alike. The human-approved suppression is the way out. The guards on `.gates/` are what keep an agent from granting it to itself, within the limit in the next point.
- **Claude Code's ask rules do not cover Bash.** An agent can still write to `.gates/` with a shell command in Claude Code, as the kit note says of every guarded path. The Codex profile and the CI check do hold.

## Also added

`tools/hotspots` ranks files by the number of fix commits that touched them. It is the hotspot report from the first note's five gates and the software-factory note's take list, and `/retro` now prints it. The triage-and-repro stage and the QA agent from that list are not built: both need a reproducible running build of a real project.

## Sources

- jscpd: <https://www.npmjs.com/package/jscpd>
- Fallow: <https://github.com/fallow-rs/fallow>
- vulture: <https://github.com/jendrikseipp/vulture>
- Ruff C901: <https://docs.astral.sh/ruff/rules/complex-structure/>
- golangci-lint configuration: <https://golangci-lint.run/docs/configuration/file/>
- .NET CA1502: <https://learn.microsoft.com/en-us/dotnet/fundamentals/code-analysis/quality-rules/ca1502>
- PMD: <https://docs.pmd-code.org/latest/>

Tool behaviour stated here comes from running the versions listed under Status and from their `--help` output, not from these pages.
