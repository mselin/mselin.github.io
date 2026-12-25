# Gate tests, sourced by run.sh. Real analyzers where they are installed
# (jscpd, ruff, vulture, golangci-lint, fallow); stub binaries for dotnet and pmd.
# shellcheck shell=bash disable=SC2016,SC2154

GT=$(mktemp -d)
export GATE_CACHE=$GT/cache
have() { command -v "$1" >/dev/null 2>&1; }

# A repository with the kit's gates, a fixture for one stack, and a base commit.
mkrepo() { # name stack
  local dir=$GT/$1
  mkdir -p "$dir" && cd "$dir" || return 1
  git init -q && git config user.email t@t && git config user.name t
  cp -R "$KIT/.gates" . && mkdir -p tools && cp -R "$KIT/tools/gates" tools/
  sed -i "s/^GATE_STACKS=.*/GATE_STACKS=\"$2\"/" .gates/gates.conf
}
commit() { git add -A && git commit -qm "${1:-change}"; }
gate() { tools/gates/run "$@" >"$GT/out" 2>&1; echo $?; }
said() { grep -q -- "$1" "$GT/out" && echo yes || echo no; }

py_fixture() {
  mkdir -p src/util src/orders tests
  cat > src/util/text.py <<'EOF'
def slugify_title(title: str, max_length: int = 60) -> str:
    cleaned = []
    for ch in title.strip().lower():
        if ch.isalnum():
            cleaned.append(ch)
        elif ch in (" ", "-", "_"):
            if cleaned and cleaned[-1] != "-":
                cleaned.append("-")
    slug = "".join(cleaned).strip("-")
    if len(slug) > max_length:
        slug = slug[:max_length].rstrip("-")
    return slug


def parse_money(text: str) -> int:
    text = text.strip().replace(" ", "")
    negative = text.startswith("-")
    if negative:
        text = text[1:]
    whole, _, frac = text.partition(".")
    frac = (frac + "00")[:2]
    cents = int(whole or "0") * 100 + int(frac)
    return -cents if negative else cents
EOF
  cat > src/orders/service.py <<'EOF'
from src.util.text import parse_money, slugify_title


def order_slug(name: str) -> str:
    return slugify_title(name)


def order_total(lines: list[str]) -> int:
    return sum(parse_money(line) for line in lines)
EOF
  cat > tests/test_service.py <<'EOF'
from src.orders.service import order_slug, order_total


def test_order():
    assert order_slug("A b") == "a-b"
    assert order_total(["1.50"]) == 150
EOF
}
pasted_copy() { sed -n '1,12p' src/util/text.py | sed 's/slugify_title/make_label_slug/' > "$1"; }
renamed_copy() {
  cat > "$1" <<'EOF'
def to_cents(raw: str) -> int:
    raw = raw.strip().replace(" ", "")
    is_neg = raw.startswith("-")
    if is_neg:
        raw = raw[1:]
    units, _, decimals = raw.partition(".")
    decimals = (decimals + "00")[:2]
    total = int(units or "0") * 100 + int(decimals)
    return -total if is_neg else total
EOF
}

go_fixture() {
  mkdir -p internal/calc
  sed -i 's/^GATE_SRC=.*/GATE_SRC="internal"/' .gates/gates.conf
  sed -i -e 's/min-complexity: 15/min-complexity: 5/' -e 's/max-complexity: 20/max-complexity: 5/' .gates/golangci.yml
  printf 'module example.com/gates\n\ngo 1.24\n' > go.mod
  cat > internal/calc/calc.go <<'EOF'
package calc

// Total sums the positive values.
func Total(values []int) int {
	sum := 0
	for _, v := range values {
		if v > 0 {
			sum += v
		}
	}
	return sum
}

func oldUnused() int { return 1 }
EOF
}
ts_fixture() {
  mkdir -p src
  sed -i 's/"maxCyclomatic": 20, "maxCognitive": 15/"maxCyclomatic": 5, "maxCognitive": 5/' .gates/fallow.json
  printf '{ "name": "gates", "version": "1.0.0", "type": "module", "main": "src/index.ts" }\n' > package.json
  cat > src/text.ts <<'EOF'
export function slugifyTitle(title: string, maxLength = 60): string {
  const cleaned: string[] = [];
  for (const ch of title.trim().toLowerCase()) {
    if (/[a-z0-9]/.test(ch)) {
      cleaned.push(ch);
    } else if (ch === " " || ch === "-" || ch === "_") {
      if (cleaned.length > 0 && cleaned[cleaned.length - 1] !== "-") {
        cleaned.push("-");
      }
    }
  }
  return cleaned.join("").slice(0, maxLength);
}
EOF
  printf 'import { slugifyTitle } from "./text.js";\n\nconsole.log(slugifyTitle(process.argv[2] ?? ""));\n' > src/index.ts
}

echo "== gates: static"
GATE_SCRIPTS=("$KIT"/tools/gates/run "$KIT"/tools/gates/introduced)
chmod +x "${GATE_SCRIPTS[@]}"
for s in "${GATE_SCRIPTS[@]}" "$KIT/tools/gates/lib.sh"; do bash -n "$s"; expect "bash -n gates/$(basename "$s")" 0 $?; done
if have shellcheck; then (cd "$KIT" && shellcheck -x tools/gates/run tools/gates/introduced tools/gates/lib.sh); expect "shellcheck gates" 0 $?; fi
jq empty "$KIT/.gates/jscpd.json" "$KIT/.gates/fallow.json"; expect "gate JSON configs parse" 0 $?
python3 -c "import tomllib,sys; assert tomllib.load(open(sys.argv[1],'rb'))['tool']['vulture']" "$KIT/.gates/vulture.toml"; expect "vulture gate config parses" 0 $?
python3 -c "import sys,xml.dom.minidom as m; m.parse(sys.argv[1])" "$KIT/.gates/pmd-ruleset.xml"; expect "pmd ruleset is well-formed XML" 0 $?
bash -n "$KIT/.gates/gates.conf"; expect "gates.conf is valid shell" 0 $?
if have golangci-lint; then golangci-lint config verify --config "$KIT/.gates/golangci.yml" >/dev/null 2>&1; expect "golangci-lint accepts the gate config" 0 $?; fi
jq -e '.permissions.ask | index("Edit(/.gates/**)")' "$KIT/.claude/settings.json" >/dev/null; expect "gate config is behind an ask rule" 0 $?
python3 -c "import tomllib,sys; d=tomllib.load(open(sys.argv[1],'rb')); assert d['permissions']['implementer']['filesystem'][':workspace_roots']['.gates']=='read'" "$KIT/.codex/config.toml"; expect "gate config is read-only in the codex implementer profile" 0 $?
expect "implementer blocked on gate config (hook)" 2 "$(guard implementer $ROOT/.gates/gates.conf)"

echo "== gates: duplication (jscpd)"
if have jscpd; then
  mkrepo dup python && py_fixture && pasted_copy src/orders/old_copy.py && commit base
  expect "nothing changed: passes"                     0 "$(gate dup)"
  echo "# note" >> src/orders/service.py
  expect "clone that was already there: passes"        0 "$(gate dup)"
  pasted_copy src/orders/labels.py
  expect "pasted copy: fails"                          1 "$(gate dup)"
  expect "  names the new location"                    yes "$(said 'src/orders/labels.py')"
  expect "  names the existing location"               yes "$(said 'src/util/text.py\|src/orders/old_copy.py')"
  rm src/orders/labels.py; renamed_copy src/orders/amounts.py
  expect "copy with every name changed: fails"         1 "$(gate dup)"
  expect "  reported as renamed"                       yes "$(said 'renamed')"
  rm src/orders/amounts.py; renamed_copy tests/test_amounts.py
  expect "copy under tests/ (outside GATE_SRC): passes" 0 "$(gate dup)"
  rm tests/test_amounts.py; renamed_copy src/orders/amounts.py; commit "agent change"
  expect "committed change, clean tree: fails against the parent" 1 "$(gate dup)"
  expect "GATE_BASE at the change itself: passes"      0 "$(GATE_BASE=HEAD gate dup)"
  expect "GATE_BASE two commits back: fails"           1 "$(GATE_BASE=HEAD~1 gate dup)"
  expect "GATE_BASE that is not a commit: error"       64 "$(GATE_BASE=nope gate dup)"
  cat > src/orders/names.py <<'EOF'
import re


def url_name(value: str, limit: int = 60) -> str:
    lowered = value.strip().lower()
    dashed = re.sub(r"[\s_-]+", "-", re.sub(r"[^a-z0-9\s_-]", "", lowered))
    return dashed.strip("-")[:limit].rstrip("-")
EOF
  expect "helper rewritten from scratch: NOT caught (known limit)" 0 "$(gate dup)"
else
  echo "  (jscpd not installed: skipped)"
fi

echo "== gates: complexity and dead code, Python (ruff, vulture)"
if have ruff && have vulture; then
  mkrepo py python && py_fixture
  sed -i 's/^#GATE_PY_MAX_COMPLEXITY=10/GATE_PY_MAX_COMPLEXITY=5/' .gates/gates.conf
  printf '\n\ndef old_unused():\n    return 1\n' >> src/orders/service.py
  commit base
  expect "nothing changed: passes"                     0 "$(gate complexity)"
  sed -i '1i # moved down by one line' src/util/text.py
  expect "function over the limit that only moved: passes" 0 "$(gate complexity)"
  expect "unused function that was already there: passes" 0 "$(gate dead)"
  sed -i 's/    slug = "".join(cleaned).strip("-")/    if not cleaned:\n        return "untitled"\n    slug = "".join(cleaned).strip("-")/' src/util/text.py
  expect "function over the limit that grew: fails"    1 "$(gate complexity)"
  expect "  names the function"                        yes "$(said 'slugify_title')"
  git checkout -q src
  cat > src/orders/rules.py <<'EOF'
def classify(v, mode):
    if v < 0:
        if mode == "strict":
            return "error"
        elif mode == "lenient":
            return "warn"
        return "neg"
    for i in range(v):
        if i % 2 == 0 and mode:
            return "even"
    return "other"
EOF
  expect "new function over the limit: fails"          1 "$(gate complexity)"
  expect "new function nobody calls: fails"            1 "$(gate dead)"
  expect "  names it"                                  yes "$(said "classify")"
  expect "  does not name the old one"                 no "$(said "old_unused")"
  printf '[tool.vulture]\nignore_names = ["classify"]\n\n[tool.ruff.lint]\nignore = ["C901"]\n' > pyproject.toml
  expect "pyproject.toml that ignores the rule: complexity still fails" 1 "$(gate complexity)"
  expect "pyproject.toml that ignores the name: dead still fails" 1 "$(gate dead)"
  rm pyproject.toml src/orders/rules.py
  sed -i 's/    return sum(parse_money(line) for line in lines)/    return len(lines)/' src/orders/service.py
  expect "removed call leaves a function unused in an untouched file: fails" 1 "$(gate dead)"
  expect "  names the untouched file"                  yes "$(said "src/util/text.py.*parse_money")"
  git checkout -q src
  sed -i 's/^GATE_PY_MAX_COMPLEXITY=5/GATE_PY_MAX_COMPLEXITY=3/' .gates/gates.conf
  expect "tightened limit, old code over it: passes (same rules on both sides)" 0 "$(gate complexity)"
  git checkout -q .gates
  printf 'GATE_STACKS=""\nGATE_DEAD_CMD="no-such-analyzer src"\n' >> .gates/gates.conf
  expect "analyzer not installed: fails closed"        1 "$(gate dead)"
  expect "  says which one"                            yes "$(said "no-such-analyzer not found")"
else
  echo "  (ruff or vulture not installed: skipped)"
fi

echo "== gates: suppression lock"
mkrepo sup "" && py_fixture && commit base
expect "no new suppression: passes"                    0 "$(gate suppressions)"
sed -i 's/^def order_total(lines: list\[str\]) -> int:/def order_total(lines: list[str]) -> int:  # noqa: C901/' src/orders/service.py
expect "new # noqa: fails"                             1 "$(gate suppressions)"
expect "  shows path and line"                         yes "$(said 'src/orders/service.py:8: def order_total')"
echo 'src/orders/service.py: def order_total(lines: list[str]) -> int:  # noqa: C901' >> .gates/suppressions-approved
expect "the same line approved by a human: passes"     0 "$(gate suppressions)"
git checkout -q . && printf '    # jscpd:ignore-start\n' >> src/util/text.py
expect "jscpd:ignore-start: fails"                     1 "$(gate suppressions)"
git checkout -q . && printf '//nolint:gocognit\nfunc f() {}\n' > src/f.go
expect "//nolint in a new file: fails"                 1 "$(gate suppressions)"
rm src/f.go && printf '#pragma warning disable CA1502\n' > src/A.cs
expect "#pragma warning disable: fails"                1 "$(gate suppressions)"
rm src/A.cs && printf 'Use `# noqa` sparingly.\n' > NOTES.md
expect "marker in a Markdown file: passes"             0 "$(gate suppressions)"
rm NOTES.md && printf 'x = 1  # gate-off\n' > src/x.py && printf '# project markers\ngate-off\n' > .gates/suppression-markers
expect "project marker list: fails on its marker"      1 "$(gate suppressions)"

echo "== gates: helper paths"
mkrepo help "" && py_fixture && commit base
printf 'def a():\n    return 1\n' > src/orders/string_utils.py
expect "new *utils* file outside the helper directories: fails" 1 "$(gate helpers)"
expect "  lists the allowed directories"               yes "$(said 'src/util/ tests/support/')"
git mv -k src/orders/string_utils.py src/util/ 2>/dev/null; mv src/orders/string_utils.py src/util/more_helpers.py
expect "new helper file inside src/util/: passes"      0 "$(gate helpers)"
rm src/util/more_helpers.py; mkdir -p src/Orders && printf 'class OrderHelper {}\n' > src/Orders/OrderHelper.cs
expect "CamelCase OrderHelper.cs elsewhere: fails"     1 "$(gate helpers)"
rm -r src/Orders; printf 'def b():\n    return 2\n' > src/orders/pricing.py
expect "ordinary new file: passes"                     0 "$(gate helpers)"
rm .gates/helper-dirs
expect "no helper-dirs file: skipped, passes"          0 "$(gate helpers)"
expect "  and says so"                                 yes "$(said 'helper-dirs not found')"

echo "== gates: runner"
if have jscpd && have ruff && have vulture; then
  mkrepo runner python && py_fixture && commit base
  expect "fast on a clean change: passes"              0 "$(gate fast)"
  renamed_copy src/orders/amounts.py
  expect "all: fails"                                  1 "$(gate all)"
  expect "  summary names the failed gates"            yes "$(said '^gates failed: dup dead$')"
  sed -i 's/^GATE_FAST=.*/GATE_FAST="suppressions helpers"/' .gates/gates.conf
  expect "fast runs only the gates in GATE_FAST"       0 "$(gate fast)"
  sed -i 's/^GATE_FAST=.*/GATE_FAST="dup nope"/' .gates/gates.conf
  expect "unknown gate name in GATE_FAST: fails"       1 "$(gate fast)"
  expect "unknown subcommand: usage error"             64 "$(gate frobnicate)"
  git checkout -q .gates
  printf '\n\ndef parse_money(text):\n    return 0\n' >> src/orders/amounts.py
  expect "report: always exits 0"                      0 "$(gate report)"
  expect "  lists a new function"                      yes "$(said 'to_cents  *src/orders/amounts.py:1')"
  expect "  points at an existing function of the same name" yes "$(said 'parse_money .*same name at: src/util/text.py:15')"
  # through the Makefile and the Stop hook, as an agent meets it
  printf 'include tools/gates/gates.mk\ncheck-fast: gates\n' > Makefile
  mkdir -p tools/hooks && cp "$KIT"/tools/hooks/*.sh tools/hooks/
  payload=$(jq -n --arg c "$PWD" '{cwd:$c, session_id:"gates-test", hook_event_name:"Stop"}')
  CLAUDE_PROJECT_DIR=$PWD TMPDIR=$GT tools/hooks/stop-check.sh <<<"$payload" >"$GT/out" 2>&1
  expect "Stop hook blocks on a gate failure"          2 $?
  expect "  and hands the agent both clone locations"  yes "$( (grep -q 'src/orders/amounts.py \[' "$GT/out" && grep -q 'src/util/text.py \[' "$GT/out") && echo yes || echo no)"
else
  echo "  (jscpd, ruff or vulture not installed: skipped)"
fi

echo "== gates: Go (golangci-lint)"
if have golangci-lint && have go && have jscpd; then
  mkrepo go go && go_fixture
  commit base
  expect "nothing changed: passes"                     0 "$(gate all)"
  cat > internal/calc/more.go <<'EOF'
package calc

func bucket(v int, mode string) string {
	if v < 0 {
		if mode == "strict" {
			return "error"
		} else if mode == "lenient" {
			return "warn"
		}
		return "neg"
	}
	for i := 0; i < v; i++ {
		if i%2 == 0 && mode != "" {
			return "even"
		}
	}
	return "other"
}
EOF
  expect "new function over the limits: fails"         1 "$(gate complexity)"
  expect "  cognitive complexity reported"             yes "$(said 'gocognit')"
  expect "  cyclomatic complexity reported"            yes "$(said 'cyclop')"
  expect "new unexported function nobody calls: fails" 1 "$(gate dead)"
  expect "  names it"                                  yes "$(said 'func bucket is unused')"
  expect "  does not name the old one"                 no "$(said 'oldUnused')"
else
  echo "  (golangci-lint, go or jscpd not installed: skipped)"
fi

echo "== gates: TypeScript (fallow, jscpd)"
if have fallow && have jscpd; then
  mkrepo ts ts && ts_fixture
  commit base
  expect "nothing changed: passes"                     0 "$(gate all)"
  sed -e 's/slugifyTitle/makeLabelSlug/' -e 's/cleaned/parts/g' -e 's/\bch\b/c/g' -e 's/title/name/g' -e 's/maxLength/limit/g' src/text.ts > src/labels.ts
  expect "copy with every name changed: fails"         1 "$(gate dup)"
  expect "file nothing imports: fails"                 1 "$(gate dead)"
  expect "  names it"                                  yes "$(said 'src/labels.ts')"
  printf 'import { makeLabelSlug } from "./labels.js";\nconsole.log(makeLabelSlug("x"));\n' >> src/index.ts
  expect "once it is imported: dead-code gate passes"  0 "$(gate dead)"
  expect "new function over the limits: fails"         1 "$(gate complexity)"
  expect "  names it"                                  yes "$(said 'makeLabelSlug')"
else
  echo "  (fallow or jscpd not installed: skipped)"
fi

echo "== gates: C# and Java presets (plumbing only: stub dotnet and pmd)"
mkdir -p "$GT/bin"
# Prints one MSBuild-style warning per marker comment, with absolute paths as MSBuild does.
cat > "$GT/bin/dotnet" <<'EOF'
#!/usr/bin/env bash
grep -rn --include='*.cs' -E '// (COMPLEX|UNUSED)' . | while IFS=: read -r file line text; do
  case "$text" in
    *COMPLEX*) echo "$PWD/${file#./}($line,17): warning CA1502: 'M' has a cyclomatic complexity of '31'. [$PWD/App.csproj]" ;;
    *UNUSED*)  echo "$PWD/${file#./}($line,22): warning IDE0051: Private member 'M' is unused [$PWD/App.csproj]" ;;
  esac
done
echo "    2 Warning(s)"
EOF
cat > "$GT/bin/pmd" <<'EOF'
#!/usr/bin/env bash
grep -rn --include='*.java' -E '// (COMPLEX|UNUSED)' src | while IFS=: read -r file line text; do
  case "$text" in
    *COMPLEX*) printf '%s:%s:\tCognitiveComplexity:\tThe method m() has a cognitive complexity of 20\n' "$file" "$line" ;;
    *UNUSED*)  printf '%s:%s:\tUnusedPrivateMethod:\tAvoid unused private methods such as m()\n' "$file" "$line" ;;
  esac
done
EOF
chmod +x "$GT/bin/dotnet" "$GT/bin/pmd"
mkrepo cs csharp && mkdir -p src && printf 'class A {\n  // COMPLEX old\n  // UNUSED old\n}\n' > src/A.cs && commit base
expect "csharp: old warnings only: complexity passes"  0 "$(PATH=$GT/bin:$PATH gate complexity)"
expect "csharp: old warnings only: dead passes"        0 "$(PATH=$GT/bin:$PATH gate dead)"
printf 'class B {\n  // COMPLEX new\n}\n' > src/B.cs
expect "csharp: new CA1502: complexity fails"          1 "$(PATH=$GT/bin:$PATH gate complexity)"
expect "csharp:   path is repository-relative"         yes "$(said '^  src/B.cs(2,17): warning CA1502')"
expect "csharp: new CA1502 is not a dead-code finding" 0 "$(PATH=$GT/bin:$PATH gate dead)"
printf 'class C {\n  // UNUSED new\n}\n' > src/C.cs
expect "csharp: new IDE0051: dead fails"               1 "$(PATH=$GT/bin:$PATH gate dead)"
mkrepo java java && mkdir -p src && printf 'class A {\n  // COMPLEX old\n}\n' > src/A.java && commit base
expect "java: old finding only: complexity passes"     0 "$(PATH=$GT/bin:$PATH gate complexity)"
expect "java: old finding only: dead passes"           0 "$(PATH=$GT/bin:$PATH gate dead)"
printf 'class B {\n  // UNUSED new\n  // COMPLEX new\n}\n' > src/B.java
expect "java: new CognitiveComplexity: complexity fails" 1 "$(PATH=$GT/bin:$PATH gate complexity)"
expect "java: new UnusedPrivateMethod: dead fails"     1 "$(PATH=$GT/bin:$PATH gate dead)"

echo "== gates: CI role check"
mkrepo ci "" && py_fixture && commit base
echo '# looser' >> .gates/gates.conf && git add -A && git commit -qm "loosen" --trailer "Role: implementer"
"$KIT/tools/path-guard-ci" HEAD~1..HEAD >/dev/null 2>&1; expect "implementer commit that edits .gates/: rejected" 1 $?
echo '# human' >> .gates/gates.conf && commit "human edit"
"$KIT/tools/path-guard-ci" HEAD~1..HEAD >/dev/null 2>&1; expect "human commit that edits .gates/: accepted" 0 $?

cd "$KIT" || exit 1

echo "== hotspots"
mkrepo hot "" && mkdir -p src && echo 1 > src/a && echo 1 > src/b && echo 1 > src/gone && commit "feat: start"
echo 2 > src/a && commit "fix: a breaks on empty input"
echo 3 > src/a && echo 2 > src/b && commit "Fix a again"
echo 3 > src/b && commit "feat: b grows"
git rm -q src/gone && commit "fix: drop gone"
"$KIT/tools/hotspots" "1 year ago" 5 > "$GT/out" 2>&1; expect "hotspots runs" 0 $?
expect "file with the most fix commits is first"   "2 3 src/a" "$(sed -n '2p' "$GT/out" | tr '\t' ' ')"
expect "then by fix commits, then by changes"      "1 3 src/b" "$(sed -n '3p' "$GT/out" | tr '\t' ' ')"
expect "deleted files are left out"                no "$(said 'src/gone')"
cd "$KIT" || exit 1
