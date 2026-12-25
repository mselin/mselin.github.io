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
