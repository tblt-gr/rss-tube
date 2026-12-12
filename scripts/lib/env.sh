#!/bin/sh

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

restrict_env_file() {
  chmod 600 "$1"
}

has_value() {
  key="$1"
  file="$2"
  grep -q "^$key=." "$file"
}

get_value() {
  key="$1"
  file="$2"
  value=$(sed -n "s/^$key=//p" "$file" | head -n1)

  case "$value" in
    \"*\") value=${value#\"} && value=${value%\"} ;;
    \'*\') value=${value#\'} && value=${value%\'} ;;
  esac

  printf '%s\n' "$value"
}

resolve_mode() {
  case "${1:-}" in
    docker)
      mode="docker"
      env_file=".env.docker"
      template_file=".env.docker.example"
      compose_file="docker-compose.yml"
      ;;
    dev)
      mode="dev"
      env_file=".env.dev"
      template_file=".env.dev.example"
      compose_file="docker-compose.dev.yml"
      ;;
    *)
      printf '%s\n' "usage: $(basename "$0") <docker|dev>" >&2
      exit 1
      ;;
  esac

  if [ -f "$env_file" ]; then
    used_env="$env_file"
  else
    used_env="$template_file"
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
  ' "$file" >"$tmp_file"
  mv "$tmp_file" "$file"
  restrict_env_file "$file"
}

refuse_unmigrated_volume() {
  legacy="$1"
  current="$2"

  command -v docker >/dev/null 2>&1 || return 0
  docker volume inspect "$legacy" >/dev/null 2>&1 || return 0

  if docker volume inspect "$current" >/dev/null 2>&1; then
    return 0
  fi

  printf '%s\n' "Refusing to start: the volume $legacy holds a PostgreSQL 16 database, but" >&2
  printf '%s\n' "$current does not exist yet. PostgreSQL 18 cannot read the old volume, so" >&2
  printf '%s\n' "starting now would give you an empty database." >&2
  printf '%s\n' "Follow \"Upgrading PostgreSQL 16 to 18\" in docs/runbook.md to carry your data over," >&2
  printf '%s\n' "or run 'docker volume create $current' to start from scratch on purpose." >&2
  exit 1
}
