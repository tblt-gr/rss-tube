#!/bin/sh
set -eu

mode="${1:-}"

script_dir=$(dirname "$0")
project_dir="${RSSTUBE_PROJECT_DIR:-$(CDPATH= cd "$script_dir/.." && pwd)}"

case "$mode" in
  docker)
    env_file=".env.docker"
    template_file=".env.docker.example"
    compose_file="docker-compose.yml"
    ;;
  dev)
    env_file=".env.dev"
    template_file=".env.dev.example"
    compose_file="docker-compose.dev.yml"
    ;;
  *)
    echo "usage: backup.sh <docker|dev>" >&2
    exit 1
    ;;
esac

cd "$project_dir"

if [ -f "$env_file" ]; then
  used_env="$env_file"
else
  used_env="$template_file"
fi

if [ -f "$env_file" ]; then
  configured_path=$(sed -n 's/^BACKUP_PATH=//p' "$env_file" | head -n1)
fi

backup_root="${BACKUP_PATH:-${configured_path:-./backups}}"
backup_dir="$backup_root/$mode-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$backup_dir"

if docker compose --env-file "$used_env" -f "$compose_file" exec -T postgres \
  sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' >"$backup_dir/database.sql" 2>/dev/null; then
  echo "Dumped the database to $backup_dir/database.sql"
else
  rm -f "$backup_dir/database.sql"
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
