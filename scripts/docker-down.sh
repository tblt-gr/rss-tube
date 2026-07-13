#!/bin/sh
set -eu

script_dir=$(CDPATH= cd "$(dirname "$0")" && pwd)
project_dir="${RSSTUBE_PROJECT_DIR:-$(CDPATH= cd "$script_dir/.." && pwd)}"
env_file="$project_dir/.env.docker"
template_file="$project_dir/.env.docker.example"

if [ -f "$env_file" ]; then
  used_env="$env_file"
else
  used_env="$template_file"
fi

cd "$project_dir"
docker compose --env-file "$used_env" down
