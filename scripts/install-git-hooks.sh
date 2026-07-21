#!/bin/sh
set -eu

script_dir=$(CDPATH= cd "$(dirname "$0")" && pwd)
project_dir="${RSSTUBE_PROJECT_DIR:-$(CDPATH= cd "$script_dir/.." && pwd)}"
hooks_dir="$project_dir/.githooks"

if [ -n "${CI:-}" ] || ! command -v git >/dev/null 2>&1 || [ ! -e "$project_dir/.git" ]; then
  exit 0
fi

current_path=$(git -C "$project_dir" config --get core.hooksPath || true)

case "$current_path" in
  '' | .githooks | */.githooks) ;;
  *)
    printf '%s\n' "core.hooksPath is set to '$current_path'; leaving it untouched." >&2
    printf '%s\n' "Run 'git config core.hooksPath $hooks_dir' to enable the repository hooks." >&2
    exit 0
    ;;
esac

git -C "$project_dir" config core.hooksPath "$hooks_dir"
printf '%s\n' "Git hooks enabled (core.hooksPath=$hooks_dir)."
