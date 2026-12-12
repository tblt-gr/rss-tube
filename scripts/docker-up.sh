#!/bin/sh
set -eu

script_dir=$(CDPATH= cd "$(dirname "$0")" && pwd)
project_dir="${RSSTUBE_PROJECT_DIR:-$(CDPATH= cd "$script_dir/.." && pwd)}"
env_file="$project_dir/.env.docker"
template_file="$project_dir/.env.docker.example"

. "$script_dir/lib/env.sh"

ensure_secret() {
  key="$1"
  file="$2"
  if ! has_value "$key" "$file"; then
    set_env_value "$key" "$(generate_secret)" "$file"
    printf '%s\n' "Generated missing $key in .env.docker."
  fi
}

ensure_strong_secret() {
  key="$1"
  file="$2"
  current=$(get_value "$key" "$file")
  placeholder=$(get_value "$key" "$template_file")
  if [ -z "$current" ] || { [ -n "$placeholder" ] && [ "$current" = "$placeholder" ]; }; then
    set_env_value "$key" "$(generate_secret)" "$file"
    printf '%s\n' "Generated $key in .env.docker (was missing or placeholder)."
  fi
}

if [ ! -f "$env_file" ]; then
  cp "$template_file" "$env_file"
  restrict_env_file "$env_file"
  set_env_value "POSTGRES_PASSWORD" "$(generate_secret)" "$env_file"
  set_env_value "JWT_SECRET" "$(generate_secret)" "$env_file"
  set_env_value "TOTP_ENCRYPTION_KEY" "$(generate_secret)" "$env_file"
  printf '%s\n' "Created .env.docker with generated POSTGRES_PASSWORD, JWT_SECRET and TOTP_ENCRYPTION_KEY."
else
  printf '%s\n' ".env.docker already exists; keeping existing values."
  ensure_secret "POSTGRES_PASSWORD" "$env_file"
  ensure_strong_secret "JWT_SECRET" "$env_file"
  ensure_strong_secret "TOTP_ENCRYPTION_KEY" "$env_file"
fi

restrict_env_file "$env_file"

refuse_unmigrated_volume rsstube_postgres_data rsstube_postgres18_data

cd "$project_dir"
docker compose --env-file .env.docker up --build
