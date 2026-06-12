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

set_env_value() {
  key="$1"
  value="$2"
  file="$3"
  tmp_file="$file.tmp.$$"

  awk -v key="$key" -v value="$value" '
    index($0, key "=") == 1 {
      print key "=" value
      next
    }
    { print }
  ' "$file" > "$tmp_file"
  mv "$tmp_file" "$file"
}

if [ ! -f "$env_file" ]; then
  cp "$template_file" "$env_file"
  set_env_value "API_TOKEN" "$(generate_secret)" "$env_file"
  set_env_value "POSTGRES_PASSWORD" "$(generate_secret)" "$env_file"
  set_env_value "JWT_SECRET" "$(generate_secret)" "$env_file"
  printf '%s\n' "Created .env.docker with generated API_TOKEN, POSTGRES_PASSWORD and JWT_SECRET."
else
  printf '%s\n' ".env.docker already exists; keeping existing values."
fi

cd "$project_dir"
docker compose --env-file .env.docker up --build
