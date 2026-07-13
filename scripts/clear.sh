#!/bin/sh
set -eu

mode="${1:-}"

script_dir=$(dirname "$0")
project_dir="${RSSTUBE_PROJECT_DIR:-$(CDPATH= cd "$script_dir/.." && pwd)}"

case "$mode" in
  docker)
    env_file=".env.docker"
    template_file=".env.docker.example"
    compose_file="docker-compose.yml"
    ;;
  dev)
    env_file=".env.dev"
    template_file=".env.dev.example"
    compose_file="docker-compose.dev.yml"
    ;;
  *)
    echo "usage: clear.sh <docker|dev>" >&2
    exit 1
    ;;
esac

"$script_dir/backup.sh" "$mode"

cd "$project_dir"

if [ -f "$env_file" ]; then
  used_env="$env_file"
else
  used_env="$template_file"
fi

docker compose --env-file "$used_env" -f "$compose_file" down --volumes --remove-orphans
rm -f "$env_file"

if [ "$mode" = "docker" ]; then
  docker system prune --force
fi
