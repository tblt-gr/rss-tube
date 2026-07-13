#!/bin/sh
set -eu

script_dir=$(CDPATH= cd "$(dirname "$0")" && pwd)
project_dir="${RSSTUBE_PROJECT_DIR:-$(CDPATH= cd "$script_dir/.." && pwd)}"

. "$script_dir/lib/env.sh"

cd "$project_dir"
resolve_mode "${1:-}"

"$script_dir/backup.sh" "$mode"

docker compose --env-file "$used_env" -f "$compose_file" down --volumes --remove-orphans
rm -f "$env_file"

if [ "$mode" = "docker" ]; then
  docker system prune --force
fi
