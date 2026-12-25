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
