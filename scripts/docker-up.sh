#!/bin/sh
set -eu

script_dir=$(dirname "$0")
project_dir="${RSSTUBE_PROJECT_DIR:-$(CDPATH= cd "$script_dir/.." && pwd)}"
env_file="$project_dir/.env.docker"
template_file="$project_dir/.env.docker.example"

generate_secret() {
  if command -v openssl >/dev/null 2>&1; then
    secret=$(openssl rand -hex 32 2>/dev/null || true)
    if [ -n "$secret" ]; then
      printf '%s\n' "$secret"
      return
    fi
  fi

  if [ ! -r /dev/urandom ]; then
    printf '%s\n' "Cannot generate a secret: openssl failed and /dev/urandom is unavailable." >&2
    exit 1
  fi

  od -An -N 32 -tx1 /dev/urandom | tr -d ' \n'
  printf '\n'
}

has_value() {
  key="$1"
  file="$2"
  grep -q "^$key=." "$file"
}

get_value() {
  key="$1"
  file="$2"
  sed -n "s/^$key=//p" "$file" | head -n1
}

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

set_env_value() {
  key="$1"
  value="$2"
  file="$3"
  tmp_file="$file.tmp.$$"

  awk -v key="$key" -v value="$value" '
    index($0, key "=") == 1 {
      print key "=" value
      found = 1
      next
    }
    { print }
    END {
      if (!found) print key "=" value
    }
  ' "$file" > "$tmp_file"
  mv "$tmp_file" "$file"
}

if [ ! -f "$env_file" ]; then
  cp "$template_file" "$env_file"
  set_env_value "API_TOKEN" "$(generate_secret)" "$env_file"
  set_env_value "POSTGRES_PASSWORD" "$(generate_secret)" "$env_file"
  set_env_value "JWT_SECRET" "$(generate_secret)" "$env_file"
  set_env_value "TOTP_ENCRYPTION_KEY" "$(generate_secret)" "$env_file"
  printf '%s\n' "Created .env.docker with generated API_TOKEN, POSTGRES_PASSWORD, JWT_SECRET and TOTP_ENCRYPTION_KEY."
else
  printf '%s\n' ".env.docker already exists; keeping existing values."
  ensure_secret "API_TOKEN" "$env_file"
  ensure_secret "POSTGRES_PASSWORD" "$env_file"
  ensure_strong_secret "JWT_SECRET" "$env_file"
  ensure_strong_secret "TOTP_ENCRYPTION_KEY" "$env_file"
fi

cd "$project_dir"
docker compose --env-file .env.docker up --build
