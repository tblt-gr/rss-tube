#!/bin/sh
set -eu
umask 077

script_dir=$(CDPATH= cd "$(dirname "$0")" && pwd)
project_dir="${RSSTUBE_PROJECT_DIR:-$(CDPATH= cd "$script_dir/.." && pwd)}"

. "$script_dir/lib/env.sh"

cd "$project_dir"
resolve_mode "${1:-}"

compose="docker compose --env-file $used_env -f $compose_file"

if [ -f "$env_file" ]; then
  configured_path=$(get_value "BACKUP_PATH" "$env_file")
fi

backup_root="${BACKUP_PATH:-${configured_path:-./backups}}"
backup_dir="$backup_root/$mode-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$backup_dir"

if [ -n "$($compose ps --status running --quiet postgres 2>/dev/null)" ]; then
  if $compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' \
    >"$backup_dir/database.sql"; then
    echo "Dumped the database to $backup_dir/database.sql"
  else
    rm -f "$backup_dir/database.sql"
    rmdir "$backup_dir" 2>/dev/null || true
    echo "Database dump failed; see the error above. Nothing was backed up." >&2
    exit 1
  fi
else
  echo "Postgres is not running: skipping the database dump."
fi

if [ -f "$env_file" ]; then
  cp "$env_file" "$backup_dir/$env_file"
  echo "Copied $env_file to $backup_dir/$env_file"
fi

if rmdir "$backup_dir" 2>/dev/null; then
  echo "Nothing to back up."
else
  echo "Backup saved in $backup_dir"
fi
