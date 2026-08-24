#!/bin/sh
set -eu

script_dir=$(CDPATH= cd "$(dirname "$0")" && pwd)
project_dir="${RSSTUBE_PROJECT_DIR:-$(CDPATH= cd "$script_dir/.." && pwd)}"

. "$script_dir/lib/env.sh"

cd "$project_dir"
resolve_mode "${1:-}"
shift

archive=""
assume_yes="no"

for argument in "$@"; do
  case "$argument" in
    --yes | -y) assume_yes="yes" ;;
    -*)
      printf '%s\n' "usage: $(basename "$0") <docker|dev> <backup> [--yes]" >&2
      exit 1
      ;;
    *)
      if [ -n "$archive" ]; then
        printf '%s\n' "usage: $(basename "$0") <docker|dev> <backup> [--yes]" >&2
        exit 1
      fi
      archive="$argument"
      ;;
  esac
done

if [ -z "$archive" ]; then
  printf '%s\n' "usage: $(basename "$0") <docker|dev> <backup> [--yes]" >&2
  exit 1
fi

if [ -d "$archive" ]; then
  archive="${archive%/}/database.sql"
fi

if [ ! -f "$archive" ]; then
  printf '%s\n' "No such backup: $archive" >&2
  exit 1
fi

compose="docker compose --env-file $used_env -f $compose_file"

if [ -z "$($compose ps --status running --quiet postgres 2>/dev/null)" ]; then
  printf '%s\n' "Postgres is not running: start the stack before restoring." >&2
  exit 1
fi

if [ "$assume_yes" != "yes" ]; then
  if [ ! -t 0 ]; then
    printf '%s\n' "Refusing to restore without a terminal: pass --yes to confirm." >&2
    exit 1
  fi

  printf '%s' "Replace the whole $mode database with $archive? [y/N] "
  read -r reply

  case "$reply" in
    y | Y | yes | YES) ;;
    *)
      printf '%s\n' "Aborted: the database was left untouched."
      exit 1
      ;;
  esac
fi

"$script_dir/backup.sh" "$mode"

paused=""

for service in api backup; do
  if [ -n "$($compose ps --status running --quiet "$service" 2>/dev/null)" ]; then
    paused="$paused $service"
  fi
done

if [ -n "$paused" ]; then
  # shellcheck disable=SC2086
  $compose stop $paused >/dev/null
  echo "Stopped$paused while the database is being replaced."
fi

if [ "$mode" = "docker" ] && [ -n "$($compose ps --status running --quiet migrate 2>/dev/null)" ]; then
  $compose stop migrate >/dev/null
  echo "Stopped migrate while the database is being replaced."
fi

stream_restore() {
  printf '%s\n' 'DROP SCHEMA IF EXISTS public CASCADE;' 'CREATE SCHEMA public;'

  case "$archive" in
    *.gz) gzip -dc "$archive" ;;
    *) cat "$archive" ;;
  esac
}

psql='psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1'
restored="yes"

if ! stream_restore | $compose exec -T postgres sh -c "$psql --single-transaction -q -o /dev/null"; then
  restored="no"
fi

if [ "$restored" = "yes" ]; then
  latest=$($compose exec -T postgres sh -c \
    "$psql -tAc 'SELECT migration_name FROM _prisma_migrations ORDER BY migration_name DESC LIMIT 1'" \
    2>/dev/null | tr -d '\r')

  if [ -n "$latest" ] && [ ! -d "apps/api/prisma/migrations/$latest" ]; then
    printf '%s\n' "Warning: the backup stops at migration $latest, which this checkout does not know." >&2
    printf '%s\n' "Warning: the schema is ahead of the code; update the checkout before using the API." >&2
  fi
fi

migrated="skipped"

if [ "$restored" = "yes" ] && [ "$mode" = "docker" ]; then
  migrated="yes"

  if ! $compose up --no-deps --force-recreate --abort-on-container-exit --exit-code-from migrate migrate; then
    migrated="no"
  fi
fi

resumed=""

for service in $paused; do
  if [ "$migrated" != "no" ] || [ "$service" != "api" ]; then
    resumed="$resumed $service"
  fi
done

if [ -n "$resumed" ]; then
  # shellcheck disable=SC2086
  $compose start $resumed >/dev/null
  echo "Started$resumed again."
fi

if [ "$restored" != "yes" ]; then
  printf '%s\n' "Restore failed and was rolled back: the database still holds what it held before." >&2
  exit 1
fi

if [ "$migrated" = "no" ]; then
  printf '%s\n' "Restore succeeded, but database migration failed: the API remains stopped." >&2
  exit 1
fi

echo "Restored the $mode database from $archive"
