#!/bin/sh
set -eu
umask 077

script_dir=$(CDPATH= cd "$(dirname "$0")" && pwd)
project_dir="${RSSTUBE_PROJECT_DIR:-$(CDPATH= cd "$script_dir/.." && pwd)}"

. "$script_dir/lib/env.sh"

cd "$project_dir"
resolve_mode docker

compose="docker compose --env-file $used_env -f $compose_file"
configured_path=""

if [ -f "$env_file" ]; then
  configured_path=$(get_value "BACKUP_PATH" "$env_file")
fi

host_path="${BACKUP_PATH:-$configured_path}"

if [ -n "$host_path" ]; then
  echo "BACKUP_PATH is set: the dumps are already in $host_path."
  exit 0
fi

if [ -z "$($compose ps --all --quiet backup 2>/dev/null)" ]; then
  echo "The backup container does not exist: start the stack first." >&2
  exit 1
fi

mkdir -p backups
$compose cp backup:/backups/. backups
echo "Exported the automatic backups to backups/"
