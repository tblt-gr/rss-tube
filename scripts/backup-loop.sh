#!/bin/sh
set -eu
umask 077

backup_dir="${RSSTUBE_BACKUP_DIR:-/backups}"
interval="${BACKUP_INTERVAL_SECONDS:-86400}"
retention_days="${BACKUP_RETENTION_DAYS:-30}"

latest_backup_age() {
  latest=$(ls -t "$backup_dir"/database-*.sql.gz 2>/dev/null | head -n1)
  [ -n "$latest" ] || return 1
  echo "$(($(date +%s) - $(stat -c %Y "$latest")))"
}

run_backup() {
  timestamp=$(date +%Y%m%d-%H%M%S)
  target="$backup_dir/database-$timestamp.sql.gz"
  dump_file=$(mktemp)

  if pg_dump -h postgres -U "$POSTGRES_USER" "$POSTGRES_DB" >"$dump_file" &&
    gzip -c "$dump_file" >"$target"; then
    chown "$(stat -c '%u:%g' "$backup_dir")" "$target" 2>/dev/null || true
    echo "Backed up the database to $target"
  else
    rm -f "$target"
    echo "Backup failed; keeping the previous backups." >&2
  fi

  rm -f "$dump_file"
}

prune_backups() {
  removed=$(find "$backup_dir" -maxdepth 1 -name 'database-*.sql.gz' -type f \
    -mtime "+$retention_days" -print -delete | wc -l)

  if [ "$removed" -gt 0 ]; then
    echo "Removed $removed backup(s) older than $retention_days days."
  fi
}

check_health() {
  max_age=$((interval * 2))

  if ! age=$(latest_backup_age); then
    echo "No backup found in $backup_dir." >&2
    return 1
  fi

  if [ "$age" -ge "$max_age" ]; then
    echo "Newest backup is ${age}s old; the limit is ${max_age}s." >&2
    return 1
  fi
}

if [ "${1:-}" = "healthcheck" ]; then
  check_health || exit 1
  exit 0
fi

mkdir -p "$backup_dir"

while true; do
  age=$(latest_backup_age || echo "")

  if [ -n "$age" ] && [ "$age" -lt "$interval" ]; then
    wait_for=$((interval - age))
    echo "Last backup is ${age}s old. Next run in ${wait_for}s."
  else
    run_backup
    prune_backups
    wait_for="$interval"
    echo "Next run in ${wait_for}s."
  fi

  sleep "$wait_for"
done
