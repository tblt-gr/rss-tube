#!/bin/sh
set -eu

backup_dir="/backups"
interval="${BACKUP_INTERVAL_SECONDS:-86400}"
retention_days="${BACKUP_RETENTION_DAYS:-30}"

mkdir -p "$backup_dir"

while true; do
  timestamp=$(date +%Y%m%d-%H%M%S)
  target="$backup_dir/database-$timestamp.sql.gz"
  dump_file="$backup_dir/.database-$timestamp.sql"

  if pg_dump -h postgres -U "$POSTGRES_USER" "$POSTGRES_DB" >"$dump_file" && gzip -c "$dump_file" >"$target"; then
    printf '%s\n' "Backed up the database to $target"
  else
    rm -f "$target"
    printf '%s\n' "Backup failed; keeping the previous backups." >&2
  fi

  rm -f "$dump_file"

  find "$backup_dir" -maxdepth 1 -name 'database-*.sql.gz' -type f -mtime "+$retention_days" -delete
  printf '%s\n' "Removed backups older than $retention_days days. Next run in ${interval}s."

  sleep "$interval"
done
