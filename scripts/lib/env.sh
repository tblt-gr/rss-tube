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
}
