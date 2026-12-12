#!/bin/sh
set -eu

script_dir=$(CDPATH= cd "$(dirname "$0")" && pwd)
project_dir="${RSSTUBE_PROJECT_DIR:-$(CDPATH= cd "$script_dir/.." && pwd)}"
env_file="$project_dir/.env.dev"
template_file="$project_dir/.env.dev.example"

. "$script_dir/lib/env.sh"

refuse_unmigrated_volume rsstube_postgres_dev_data rsstube_postgres18_dev_data

if [ -f "$env_file" ]; then
  restrict_env_file "$env_file"
  printf '%s\n' ".env.dev already exists; keeping existing values."
  exit 0
fi

postgres_password=$(generate_secret)

cp "$template_file" "$env_file"
restrict_env_file "$env_file"
set_env_value "POSTGRES_PASSWORD" "$postgres_password" "$env_file"
set_env_value "JWT_SECRET" "$(generate_secret)" "$env_file"
set_env_value "TOTP_ENCRYPTION_KEY" "$(generate_secret)" "$env_file"
set_env_value "DATABASE_URL" \
  "postgresql://rsstube:$postgres_password@localhost:5432/rsstube" "$env_file"

printf '%s\n' "Created .env.dev with generated POSTGRES_PASSWORD, JWT_SECRET and TOTP_ENCRYPTION_KEY."
