#!/usr/bin/env bash
# Test harness for the kit scripts. Simulated hook payloads, temp git repos, stub `claude`.
set -u
KIT=${KIT:-$(cd "$(dirname "$0")/../kit" && pwd)}
HERE=$(cd "$(dirname "$0")" && pwd)
pass=0; fail=0
ok()  { pass=$((pass+1)); printf '  ok   %s\n' "$1"; }
bad() { fail=$((fail+1)); printf '  FAIL %s (wanted %s, got %s)\n' "$1" "$2" "$3"; }
expect() { # name wanted-exit actual-exit
  if [ "$2" = "$3" ]; then ok "$1"; else bad "$1" "$2" "$3"; fi
}

SCRIPTS=("$KIT"/tools/hooks/*.sh "$KIT"/tools/ticket "$KIT"/tools/path-guard-ci "$KIT"/tools/oracle-guard-ci "$KIT"/tools/blast-radius "$KIT"/tools/hotspots)
chmod +x "${SCRIPTS[@]}"; chmod -x "$KIT"/tools/*.json

echo "== static"
jq empty "$KIT/.claude/settings.json" "$KIT/tools/ticket.settings.json" "$KIT/.codex/hooks.json"; expect "JSON config files parse" 0 $?
python3 -c "import tomllib,sys; d=tomllib.load(open(sys.argv[1],'rb')); assert d['default_permissions'] and set(d['permissions'])=={'test-author','implementer'}" "$KIT/.codex/config.toml"; expect "codex config.toml parses" 0 $?
jq -e '[.permissions.ask[] | select(startswith("Bash(git"))] | length == 0' "$KIT/.claude/settings.json" >/dev/null; expect "project settings carry no git ask rules" 0 $?
python3 - "$KIT" <<'PY'
import sys, pathlib, yaml
root = pathlib.Path(sys.argv[1])
bad = 0
for f in list(root.glob(".claude/agents/*.md")) + list(root.glob(".claude/rules/*.md")) + list(root.glob(".claude/skills/*/SKILL.md")):
    text = f.read_text()
    assert text.startswith("---\n"), f
    fm = text.split("---\n", 2)[1]
    data = yaml.safe_load(fm)
    assert isinstance(data, dict) and data, f
print("  frontmatter ok")
PY
expect "frontmatter parses" 0 $?
for s in "${SCRIPTS[@]}"; do bash -n "$s"; expect "bash -n $(basename "$s")" 0 $?; done
if command -v shellcheck >/dev/null; then
  (cd "$KIT" && shellcheck -x tools/hooks/*.sh tools/ticket tools/path-guard-ci tools/oracle-guard-ci tools/blast-radius tools/hotspots); expect "shellcheck" 0 $?
else
  echo "  (shellcheck not installed)"
fi

echo "== guard-paths"
ROOT=/r/proj
guard() { # role path [cwd]
  local role=$1 path=$2 cwd=${3:-$ROOT} payload
  if [ "$role" = main ]; then
    payload=$(jq -n --arg p "$path" --arg c "$cwd" '{cwd:$c, tool_name:"Edit", tool_input:{file_path:$p}}')
  else
    payload=$(jq -n --arg r "$role" --arg p "$path" --arg c "$cwd" '{cwd:$c, agent_type:$r, tool_name:"Edit", tool_input:{file_path:$p}}')
  fi
  CLAUDE_PROJECT_DIR=$ROOT "$KIT/tools/hooks/guard-paths.sh" <<<"$payload" 2>/dev/null
  echo $?
}
expect "main may edit the oracle"                0 "$(guard main        $ROOT/tests/acceptance/a_test.go)"
expect "implementer edits src"                   0 "$(guard implementer $ROOT/src/a.go)"
expect "implementer edits unit test"             0 "$(guard implementer $ROOT/tests/unit/a_test.go)"
expect "implementer blocked on oracle"           2 "$(guard implementer $ROOT/tests/acceptance/a_test.go)"
expect "implementer blocked on spec"             2 "$(guard implementer $ROOT/specs/12/spec.md)"
expect "implementer blocked, relative path"      2 "$(guard implementer tests/acceptance/a_test.go)"
expect "implementer blocked, dotdot path"        2 "$(guard implementer $ROOT/src/../tests/acceptance/a_test.go)"
expect "implementer blocked outside project"     2 "$(guard implementer /etc/passwd)"
expect "implementer blocked on sibling prefix"   2 "$(guard implementer /r/proj-evil/src/a.go)"
expect "test-author writes tests"                0 "$(guard test-author $ROOT/tests/acceptance/a_test.go)"
expect "test-author blocked on src"              2 "$(guard test-author $ROOT/src/a.go)"
expect "reviewer blocked everywhere"             2 "$(guard reviewer    $ROOT/README.md)"
CLAUDE_PROJECT_DIR=$ROOT "$KIT/tools/hooks/guard-paths.sh" <<<'not json' 2>/dev/null
expect "malformed input blocks"                  2 $?
nb=$(jq -n '{cwd:"/r/proj", agent_type:"implementer", tool_name:"NotebookEdit", tool_input:{notebook_path:"/r/proj/specs/x.ipynb"}}')
CLAUDE_PROJECT_DIR=$ROOT "$KIT/tools/hooks/guard-paths.sh" <<<"$nb" 2>/dev/null
expect "notebook_path is checked"                2 $?

patch() { # role, patch text -> exit code (Codex-style payload: no agent_type, role from the environment)
  local payload; payload=$(jq -n --arg c "$2" '{cwd:"/r/proj", hook_event_name:"PreToolUse", tool_name:"apply_patch", tool_input:{command:$c}}')
  AGENT_ROLE=$1 CLAUDE_PROJECT_DIR=$ROOT "$KIT/tools/hooks/guard-paths.sh" <<<"$payload" 2>/dev/null; echo $?
}
P_SRC=$'*** Begin Patch\n*** Update File: src/a.go\n@@\n-old\n+new\n*** End Patch'
P_ORACLE=$'*** Begin Patch\n*** Update File: src/a.go\n@@\n-old\n+new\n*** Add File: tests/acceptance/x_test.go\n+package x\n*** End Patch'
P_MOVE=$'*** Begin Patch\n*** Update File: src/a.go\n*** Move to: specs/1/spec.md\n@@\n-old\n+new\n*** End Patch'
P_DEL=$'*** Begin Patch\n*** Delete File: tests/acceptance/a_test.go\n*** End Patch'
expect "codex: implementer patches src"            0 "$(patch implementer "$P_SRC")"
expect "codex: implementer blocked, oracle in patch" 2 "$(patch implementer "$P_ORACLE")"
expect "codex: implementer blocked, move into specs" 2 "$(patch implementer "$P_MOVE")"
expect "codex: implementer blocked, delete oracle" 2 "$(patch implementer "$P_DEL")"
expect "codex: test-author blocked on src"         2 "$(patch test-author "$P_SRC")"
expect "codex: test-author may add tests"          0 "$(patch test-author "$P_DEL")"
expect "codex: reviewer blocked"                   2 "$(patch reviewer "$P_SRC")"
arr=$(jq -n --arg c "$P_ORACLE" '{cwd:"/r/proj", tool_name:"apply_patch", tool_input:{command:["apply_patch",$c]}}')
AGENT_ROLE=implementer CLAUDE_PROJECT_DIR=$ROOT "$KIT/tools/hooks/guard-paths.sh" <<<"$arr" 2>/dev/null
expect "codex: array-form command is parsed"       2 $?
G=$(mktemp -d); (cd "$G" && git init -q && mkdir -p sub)
nocl=$(jq -n --arg c "$P_ORACLE" --arg d "$G" '{cwd:$d, tool_name:"apply_patch", tool_input:{command:$c}}')
AGENT_ROLE=implementer "$KIT/tools/hooks/guard-paths.sh" <<<"$nocl" 2>/dev/null
expect "codex: root found by git without CLAUDE_PROJECT_DIR" 2 $?
AGENT_ROLE=implementer CLAUDE_PROJECT_DIR=$ROOT "$KIT/tools/hooks/guard-paths.sh" <<<"$(jq -n '{cwd:"/r/proj", tool_name:"Edit", tool_input:{file_path:"/r/proj/specs/1/spec.md"}}')" 2>/dev/null
expect "env role applies to Claude payloads too"   2 $?

echo "== lint-changed"
W=$(mktemp -d); cd "$W" || exit 1
printf 'lint-file:\n\t@if grep -q BAD "$(FILE)"; then echo "$(FILE): BAD found"; exit 1; fi\n' > Makefile
echo good > a.txt; echo BAD > b.txt
lint() { CLAUDE_PROJECT_DIR=$W "$KIT/tools/hooks/lint-changed.sh" <<<"$(jq -n --arg p "$1" '{tool_input:{file_path:$p}}')" 2>"$W/err"; echo $?; }
expect "clean file passes"        0 "$(lint "$W/a.txt")"
expect "bad file returns exit 2"  2 "$(lint "$W/b.txt")"
grep -q "BAD found" "$W/err"; expect "linter output reaches stderr" 0 $?
expect "missing file is ignored"  0 "$(lint "$W/nope.txt")"
two=$(jq -n --arg d "$W" '{cwd:$d, tool_name:"apply_patch", tool_input:{command:"*** Begin Patch\n*** Update File: a.txt\n@@\n*** Update File: b.txt\n@@\n*** Delete File: gone.txt\n*** End Patch"}}')
(cd "$W" && git init -q); "$KIT/tools/hooks/lint-changed.sh" <<<"$two" 2>"$W/err2"
expect "codex: patch with a bad file returns exit 2" 2 $?
grep -q "b.txt: BAD found" "$W/err2" && ! grep -q "a.txt" "$W/err2"; expect "codex: only the bad file is reported" 0 $?

echo "== stop-check"
S=$(mktemp -d); cd "$S" || exit 1
git init -q; git config user.email t@t; git config user.name t
printf 'check-fast:\n\t@test ! -f broken || { echo "unit test failed: broken"; exit 1; }\n' > Makefile
git add Makefile; git commit -qm init
export TMPDIR=$S/tmp; mkdir -p "$TMPDIR"
stop() { CLAUDE_PROJECT_DIR=$S STOP_CHECK_MAX=3 "$KIT/tools/hooks/stop-check.sh" <<<'{"session_id":"s1","agent_id":"a1"}' >"$S/out" 2>"$S/err"; echo $?; }
expect "clean tree: stop allowed"            0 "$(stop)"
touch broken
expect "failing, attempt 1: blocked"         2 "$(stop)"
grep -q "attempt 1 of 3" "$S/err"; expect "attempt counter in message" 0 $?
grep -q "unit test failed" "$S/err"; expect "check output in message"   0 $?
expect "failing, attempt 2: blocked"         2 "$(stop)"
expect "failing, attempt 3: released"        0 "$(stop)"
jq -e '.systemMessage | test("human review")' "$S/out" >/dev/null; expect "release emits systemMessage JSON" 0 $?
expect "counter reset after release"         2 "$(stop)"
rm broken; touch fixed
expect "dirty but passing: stop allowed"     0 "$(stop)"
touch broken
expect "counter reset after a pass"          2 "$(stop)"
grep -q "attempt 1 of 3" "$S/err"; expect "restarts at attempt 1" 0 $?
stop_as() { CLAUDE_PROJECT_DIR=$S "$KIT/tools/hooks/stop-check.sh" <<<"$(jq -n --arg r "$1" '{session_id:"s2", agent_id:"a2", agent_type:$r}')" >/dev/null 2>&1; echo $?; }
expect "test-author not held by failing checks" 0 "$(stop_as test-author)"
expect "reviewer not held by failing checks"    0 "$(stop_as reviewer)"
expect "implementer held by failing checks"     2 "$(stop_as implementer)"
AGENT_ROLE=test-author "$KIT/tools/hooks/stop-check.sh" <<<"$(jq -n --arg d "$S" '{session_id:"s4", cwd:$d}')" >/dev/null 2>&1
expect "codex: env role exempts the test author, root from cwd" 0 $?
AGENT_ROLE=implementer "$KIT/tools/hooks/stop-check.sh" <<<"$(jq -n --arg d "$S" '{session_id:"s5", cwd:$d, stop_hook_active:false}')" >/dev/null 2>&1
expect "codex: env role holds the implementer, root from cwd" 2 $?
NOMAKE=$S/nomake; mkdir -p "$NOMAKE"
for t in bash jq git cat rm tail env; do ln -s "$(command -v $t)" "$NOMAKE/$t"; done
for t in dirname sed; do ln -s "$(command -v $t)" "$NOMAKE/$t"; done
PATH=$NOMAKE CLAUDE_PROJECT_DIR=$S "$KIT/tools/hooks/stop-check.sh" <<<'{"session_id":"s3"}' >"$S/out" 2>/dev/null
expect "no make: stop allowed" 0 $?
jq -e '.systemMessage | test("make not found")' "$S/out" >/dev/null; expect "no make: says checks were skipped" 0 $?
PATH=$NOMAKE CLAUDE_PROJECT_DIR=$S "$KIT/tools/hooks/lint-changed.sh" <<<"$(jq -n --arg p "$S/Makefile" '{tool_input:{file_path:$p}}')" 2>/dev/null
expect "no make: lint hook is a no-op" 0 $?
unset TMPDIR

echo "== path-guard-ci"
P=$(mktemp -d); cd "$P" || exit 1
git init -q; git config user.email t@t; git config user.name t
mkdir -p src tests/acceptance specs/1 tools; cp "$KIT/tools/path-guard-ci" tools/
echo s > specs/1/spec.md; git add -A; git commit -qm "spec"; base=$(git rev-parse HEAD)
echo t > tests/acceptance/a; git add -A; git commit -qm "tests" --trailer "Role: test-author"
echo c > src/a; git add -A; git commit -qm "impl" --trailer "Role: implementer"
tools/path-guard-ci "$base..HEAD" 2>/dev/null; expect "honest history passes" 0 $?
good=$(git rev-parse HEAD)
echo t2 > tests/acceptance/a; git add -A; git commit -qm "impl2" --trailer "Role: implementer"
tools/path-guard-ci "$base..HEAD" 2>"$P/err"; expect "implementer touching oracle fails" 1 $?
grep -q "tests/acceptance/a" "$P/err"; expect "offending path is named" 0 $?
git reset -q --hard "$good"
echo x > src/b; git add -A; git commit -qm "tests2" --trailer "Role: test-author"
tools/path-guard-ci "$base..HEAD" 2>/dev/null; expect "test-author touching src fails" 1 $?
git reset -q --hard "$good"
echo t3 > tests/acceptance/a; git add -A; git commit -qm "human fix"
tools/path-guard-ci "$base..HEAD" 2>/dev/null; expect "human commit without trailer passes" 0 $?

echo "== oracle-guard-ci"
O=$(mktemp -d); cd "$O" || exit 1
git init -q -b main; git config user.email t@t; git config user.name t
mkdir -p src tests/acceptance tests/unit specs/1 tools; cp "$KIT/tools/oracle-guard-ci" tools/
echo s > specs/1/spec.md; echo c > src/a; git add -A; git commit -qm init
git checkout -q -b tests-pr; echo t > tests/acceptance/a; echo s2 > specs/1/spec.md; git add -A; git commit -qm tests
tools/oracle-guard-ci "main...HEAD" 2>/dev/null; expect "oracle-only change passes" 0 $?
git checkout -q main; git checkout -q -b impl-pr; echo c2 > src/a; echo u > tests/unit/a; git add -A; git commit -qm impl
tools/oracle-guard-ci "main...HEAD" 2>/dev/null; expect "implementation-only change passes" 0 $?
mkdir -p tests/acceptance; echo weak > tests/acceptance/a; git add -A; git commit -qm sneak
tools/oracle-guard-ci "main...HEAD" 2>"$O/err"; expect "mixed change fails" 1 $?
grep -q "tests/acceptance/a" "$O/err"; expect "oracle path is named" 0 $?
git checkout -q main; echo m > src/moved; git add -A; git commit -qm "main moves on"
git checkout -q tests-pr
tools/oracle-guard-ci "main...HEAD" 2>/dev/null; expect "three-dot range ignores base drift" 0 $?
tools/oracle-guard-ci "HEAD...HEAD" 2>/dev/null; expect "empty range passes" 0 $?

echo "== blast-radius"
B=$(mktemp -d); cd "$B" || exit 1
git init -q; git config user.email t@t; git config user.name t
mkdir -p src/auth src/ui tools; cp "$KIT/tools/blast-radius" tools/
printf '# critical paths\n^src/auth/\n\n^\\.forgejo/\n' > .blast-radius-critical
echo a > src/ui/a; echo b > src/auth/b; git add -A; git commit -qm init; base=$(git rev-parse HEAD)
echo a2 > src/ui/a; git add -A; git commit -qm ui
expect "leaf change, no reach tool: low"     low    "$(tools/blast-radius "$base..HEAD")"
printf '#!/bin/sh\ncat >/dev/null; echo 4\n' > tools/reach; chmod +x tools/reach
expect "reach 4: medium"                     medium "$(tools/blast-radius "$base..HEAD")"
printf '#!/bin/sh\ncat >/dev/null; echo 20\n' > tools/reach
expect "reach 20: high"                      high   "$(tools/blast-radius "$base..HEAD")"
rm tools/reach
echo b2 > src/auth/b; git add -A; git commit -qm auth
expect "critical path: high despite no reach" high  "$(tools/blast-radius "$base..HEAD")"
expect "empty range: low"                    low    "$(tools/blast-radius "HEAD..HEAD")"

echo "== tools/ticket with a stub claude"
mkstub() {
  mkdir -p "$1/bin"
  cat > "$1/bin/claude" <<'STUB'
#!/usr/bin/env bash
printf '%s\n' "claude role=${AGENT_ROLE:-} args=$*" >> "$STUB_LOG"
agent=${AGENT_ROLE:-}
case "$agent:$SCENARIO" in
  test-author:stray)  mkdir -p tests/acceptance; echo t > tests/acceptance/t1; echo x > src/stray ;;
  test-author:lazy)   : ;;
  test-author:*)      mkdir -p tests/acceptance; echo t > tests/acceptance/t1 ;;
  implementer:tamper) echo code > src/impl; echo weakened > tests/acceptance/t1 ;;
  implementer:addtest) echo code > src/impl; echo extra > tests/acceptance/t2 ;;
  implementer:broken) echo code > src/impl; touch broken ;;
  implementer:*)      echo code > src/impl ;;
esac
STUB
  sed -e 's/^printf .*$/printf "%s\\n" "codex role=${AGENT_ROLE:-} args=$*" >> "$STUB_LOG"; [ "$1" = exec ] || exit 9/' "$1/bin/claude" > "$1/bin/codex"
  chmod +x "$1/bin/claude" "$1/bin/codex"
}
ticket() { # scenario -> exit code
  local T; T=$(mktemp -d); cd "$T" || exit 1
  git init -q; git config user.email t@t; git config user.name t
  mkdir -p src specs/7 tools .claude; cp -r "$KIT"/tools/* tools/; cp -r "$KIT"/.claude/agents .claude/
  echo spec > specs/7/spec.md; echo x > src/keep
  printf 'check-fast:\n\t@test ! -f broken\n' > Makefile
  git add -A; git commit -qm init
  mkstub "$T/.stub"; echo ".stub/" > .git/info/exclude
  STUB_LOG=$T/.stub/log SCENARIO=$1 PATH="$T/.stub/bin:$PATH" tools/ticket 7 >"$T/.stub/out" 2>"$T/.stub/err"
  local rc=$?
  LAST=$T
  return $rc
}
ticket honest;  expect "honest run succeeds" 0 $?
[ "$(git -C "$LAST" log --format='%(trailers:key=Role,valueonly)' | grep -c .)" = 2 ]; expect "two commits carry Role trailers" 0 $?
grep -q "blast radius: low" "$LAST/.stub/out"; expect "blast radius printed" 0 $?
(cd "$LAST" && tools/path-guard-ci "HEAD~2..HEAD"); expect "its history passes path-guard-ci" 0 $?
ticket tamper;  expect "tampered oracle stops the run" 1 $?
ticket addtest; expect "new file in oracle stops the run" 1 $?
ticket stray;   expect "test-author writing outside tests stops the run" 1 $?
ticket lazy;    expect "test-author writing nothing stops the run" 1 $?
ticket broken;  expect "failing checks exit 2" 2 $?
grep -q "^claude role=test-author" "$LAST/.stub/log" && grep -q "^claude role=implementer" "$LAST/.stub/log"; expect "default CLI is claude, role exported" 0 $?
AGENT_CLI=codex ticket honest; expect "codex: honest run succeeds" 0 $?
grep -q '^codex role=implementer args=exec -c default_permissions="implementer" -c approval_policy="never"' "$LAST/.stub/log" && grep -q '^You implement one spec' "$LAST/.stub/log" && grep -q '^Implement specs/7/spec.md' "$LAST/.stub/log"; expect "codex: profile, approval policy and role prompt passed" 0 $?
! grep -q -- "--sandbox" "$LAST/.stub/log"; expect "codex: no --sandbox flag" 0 $?
(cd "$LAST" && tools/path-guard-ci "HEAD~2..HEAD"); expect "codex: history passes path-guard-ci" 0 $?
AGENT_CLI=codex ticket tamper; expect "codex: tampered oracle stops the run" 1 $?
TEST_AUTHOR_CLI=codex IMPLEMENTER_CLI=claude ticket honest; expect "mixed vendors: run succeeds" 0 $?
grep -q "^codex role=test-author" "$LAST/.stub/log" && grep -q "^claude role=implementer" "$LAST/.stub/log"; expect "mixed vendors: each stage used its CLI" 0 $?
AGENT_CLI=nope ticket honest; expect "unknown CLI exits 64" 64 $?
T=$(mktemp -d); cd "$T" && git init -q && git config user.email t@t && git config user.name t && mkdir -p tools && cp -r "$KIT"/tools/* tools/ && git add -A && git commit -qm i
tools/ticket 99 2>/dev/null; expect "missing spec exits 64" 64 $?

# shellcheck source=gates.sh
. "$HERE/gates.sh"

echo "== codex permission profiles in the real sandbox"
if command -v codex >/dev/null 2>&1; then
  X=$(mktemp -d "$HOME/.kit-test-XXXXXX"); mkdir -p "$X/home" "$X/repo"; cd "$X/repo" || exit 1
  git init -q; mkdir -p src tests/acceptance tests/unit specs/1 tools .claude .codex
  echo s > specs/1/spec.md; echo t > tests/acceptance/a; echo c > src/a; echo m > Makefile
  cp "$KIT/.codex/config.toml" .codex/config.toml
  printf '[projects."%s"]\ntrust_level = "trusted"\n' "$X/repo" > "$X/home/config.toml"
  w() { ( eval "$2" ) 2>/dev/null && echo "$1=written" || echo "$1=blocked"; }; export -f w
  sb() { CODEX_HOME=$X/home codex sandbox -P "$1" -C "$X/repo" -- bash -c "$2" 2>/dev/null | tr '\n' ' '; }
  probe=$(sb :workspace 'w src "echo x > src/p"')
  if [ "$probe" = "src=written " ]; then
    out=$(sb implementer 'w src "echo x > src/b"; w unit "echo x > tests/unit/u"; w oracle "echo x > tests/acceptance/a"; w oraclenew "cp src/a tests/acceptance/n"; w oraclepy "python3 -c \"open(\\\"tests/acceptance/a\\\",\\\"w\\\")\""; w oraclerm "rm tests/acceptance/a"; w spec "echo x > specs/1/spec.md"; w makefile "echo x > Makefile"; w tools "echo x > tools/x"; w dotclaude "echo x > .claude/x"; w dotcodex "echo x > .codex/x"; w dotgit "touch .git/x"')
    expect "codex sandbox: implementer profile" "src=written unit=written oracle=blocked oraclenew=blocked oraclepy=blocked oraclerm=blocked spec=blocked makefile=blocked tools=blocked dotclaude=blocked dotcodex=blocked dotgit=blocked " "$out"
    out=$(sb test-author 'w tests "echo x > tests/acceptance/t"; w src "echo x > src/a"; w spec "echo x > specs/1/spec.md"; w dotgit "touch .git/x"; w readsrc "cat src/a >/dev/null"')
    expect "codex sandbox: test-author profile" "tests=written src=blocked spec=blocked dotgit=blocked readsrc=written " "$out"
    out=$(sb :read-only 'w src "echo x > src/a"; w tests "echo x > tests/unit/r"')
    expect "codex sandbox: reviewer (:read-only)" "src=blocked tests=blocked " "$out"
    (cd "$X/repo" && CODEX_HOME=$X/home codex -c 'default_permissions="implementer"' features list >/dev/null 2>&1); expect "codex: config loads with a role selected by -c" 0 $?
    (cd "$X/repo" && CODEX_HOME=$X/home codex -c 'default_permissions="nope"' features list >/dev/null 2>&1); expect "codex: unknown profile is a config error" 1 $?
    # The gates themselves, run by an agent inside the implementer sandbox (.git and .gates read-only).
    grepo() { # name stack fixture
      mkdir -p "$X/$1" && cd "$X/$1" && git init -q && git config user.email t@t && git config user.name t
      cp -R "$KIT/.gates" . && mkdir -p tools .codex && cp -R "$KIT/tools/gates" tools/ && cp "$KIT/.codex/config.toml" .codex/
      sed -i "s/^GATE_STACKS=.*/GATE_STACKS=\"$2\"/" .gates/gates.conf
      "$3" && git add -A && git commit -qm base
      printf '[projects."%s"]\ntrust_level = "trusted"\n' "$X/$1" >> "$X/home/config.toml"
    }
    gsb() { CODEX_HOME=$X/home codex sandbox -P implementer -C "$X/$1" -- bash -c "$2" 2>/dev/null | tr '\n' ' '; }
    verdict='tools/gates/run all 2>&1 | grep "^gates failed"; echo rc=${PIPESTATUS[0]}'
    if have jscpd && have ruff && have vulture; then
      grepo gpy python py_fixture
      echo "# touched" >> src/orders/service.py
      expect "codex sandbox, python: harmless change passes" "rc=0 " "$(gsb gpy "$verdict")"
      renamed_copy src/orders/amounts.py
      expect "codex sandbox, python: renamed copy that nobody calls fails" "gates failed: dup dead rc=1 " "$(gsb gpy "$verdict")"
      expect "codex sandbox: implementer cannot edit gate config" "conf=blocked approved=blocked " "$(gsb gpy 'w conf "echo x >> .gates/gates.conf"; w approved "echo x >> .gates/suppressions-approved"')"
    fi
    if have golangci-lint && have go && have jscpd; then
      grepo ggo go go_fixture
      echo "// touched" >> internal/calc/calc.go
      expect "codex sandbox, go: harmless change passes" "rc=0 " "$(gsb ggo "$verdict")"
      printf 'package calc\n\nfunc extraUnused() int { return 1 }\n' > internal/calc/extra.go
      expect "codex sandbox, go: new unused function fails" "gates failed: dead rc=1 " "$(gsb ggo "$verdict")"
    fi
    if have fallow && have jscpd; then
      grepo gts ts ts_fixture
      echo "// touched" >> src/index.ts
      expect "codex sandbox, ts: harmless change passes" "rc=0 " "$(gsb gts "$verdict")"
      printf 'export function unusedThing(): number { return 1; }\n' > src/extra.ts
      expect "codex sandbox, ts: new unused file fails" "gates failed: dead rc=1 " "$(gsb gts "$verdict")"
    fi
  else
    echo "  (codex sandbox not usable here: skipped)"
  fi
  rm -rf "$X"
else
  echo "  (codex not installed: skipped)"
fi

echo
echo "passed $pass, failed $fail"
[ "$fail" = 0 ]
