#!/usr/bin/env bash
set -euo pipefail

script_dir=$(CDPATH= cd "$(dirname "$0")" && pwd)
project_dir=$(CDPATH= cd "$script_dir/.." && pwd)
package_files=(
  package.json
  apps/api/package.json
  apps/web/package.json
  packages/shared/package.json
)

fail() {
  printf '%s\n' "$1" >&2
  exit 1
}

usage() {
  printf '%s\n' \
    "Usage:" \
    "  $0 prepare <MAJOR.MINOR.PATCH>" \
    "  $0 tag [MAJOR.MINOR.PATCH]"
}

normalize_version() {
  printf '%s\n' "${1#v}"
}

validate_version() {
  [[ "$1" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || \
    fail "Version must use the MAJOR.MINOR.PATCH format."
}

ensure_clean_worktree() {
  [[ -z "$(git status --porcelain)" ]] || fail "Working tree must be clean."
}

read_package_version() {
  node - "${package_files[@]}" <<'NODE'
const fs = require('node:fs')

const files = process.argv.slice(2)
const packages = files.map((file) => JSON.parse(fs.readFileSync(file, 'utf8')))
const version = packages[0].version

if (packages.some((pkg) => pkg.version !== version)) {
  process.stderr.write('Package versions are not aligned.\n')
  process.exit(1)
}

process.stdout.write(version)
NODE
}

ensure_newer_version() {
  node - "$1" "$2" <<'NODE'
const [current, next] = process.argv.slice(2)
const currentParts = current.split('.').map(Number)
const nextParts = next.split('.').map(Number)

for (let index = 0; index < currentParts.length; index += 1) {
  if (nextParts[index] > currentParts[index]) process.exit(0)
  if (nextParts[index] < currentParts[index]) process.exit(1)
}

process.exit(1)
NODE
}

ensure_tag_available() {
  if git rev-parse --verify --quiet "refs/tags/v$1" >/dev/null; then
    fail "Tag v$1 already exists."
  fi
}

write_package_versions() {
  node - "$1" "${package_files[@]}" <<'NODE'
const fs = require('node:fs')

const [version, ...files] = process.argv.slice(2)

for (const file of files) {
  const pkg = JSON.parse(fs.readFileSync(file, 'utf8'))
  pkg.version = version
  fs.writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`)
}
NODE
}

prepare_release() {
  [[ $# -eq 1 ]] || {
    usage >&2
    exit 1
  }

  local version current_version
  version=$(normalize_version "$1")
  validate_version "$version"
  ensure_clean_worktree
  ensure_tag_available "$version"
  current_version=$(read_package_version)

  ensure_newer_version "$current_version" "$version" || \
    fail "Version $version must be newer than $current_version."

  write_package_versions "$version"
  git add -- "${package_files[@]}"
  git commit -m "chore: bump package version to v$version"

  printf '%s\n' \
    "Prepared v$version." \
    "Merge this commit into main and wait for the CI gate before creating the tag."
}

tag_release() {
  [[ $# -le 1 ]] || {
    usage >&2
    exit 1
  }

  local version branch
  ensure_clean_worktree
  version=$(read_package_version)

  if [[ $# -eq 1 ]]; then
    local requested_version
    requested_version=$(normalize_version "$1")
    validate_version "$requested_version"
    [[ "$requested_version" == "$version" ]] || \
      fail "Requested version $requested_version does not match package version $version."
  fi

  validate_version "$version"
  branch=$(git branch --show-current)
  [[ "$branch" == "main" ]] || fail "Release tags must be created from main."
  ensure_tag_available "$version"

  git tag -s "v$version" -m "rss-tube v$version"

  printf '%s\n' \
    "Created signed tag v$version." \
    "Push it with: git push origin v$version"
}

command -v git >/dev/null 2>&1 || fail "git is required."
command -v node >/dev/null 2>&1 || fail "Node.js is required."

cd "$project_dir"
git rev-parse --is-inside-work-tree >/dev/null 2>&1 || fail "Project is not a Git worktree."

case "${1:-}" in
  prepare)
    shift
    prepare_release "$@"
    ;;
  tag)
    shift
    tag_release "$@"
    ;;
  *)
    usage >&2
    exit 1
    ;;
esac
