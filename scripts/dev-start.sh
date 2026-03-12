#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

# ── Colors ────────────────────────────────────────────────────────────────────
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

info()    { echo -e "${CYAN}[rss-tube]${NC} $1"; }
success() { echo -e "${GREEN}[rss-tube]${NC} $1"; }
warn()    { echo -e "${YELLOW}[rss-tube]${NC} $1"; }
error()   { echo -e "${RED}[rss-tube]${NC} $1"; exit 1; }

# ── Prerequisites ─────────────────────────────────────────────────────────────
info "Vérification des prérequis..."
command -v node  >/dev/null 2>&1 || error "node n'est pas installé (requis : >=22)"
command -v pnpm  >/dev/null 2>&1 || error "pnpm n'est pas installé (npm install -g pnpm)"
command -v docker >/dev/null 2>&1 || error "docker n'est pas installé"

NODE_VERSION=$(node -e "process.exit(parseInt(process.versions.node) < 22 ? 1 : 0)" 2>/dev/null) \
  || error "Node.js >= 22 requis (actuel : $(node --version))"

success "Prérequis OK"

# ── .env ──────────────────────────────────────────────────────────────────────
if [ ! -f .env ]; then
  warn ".env introuvable — copie depuis .env.example"
  cp .env.example .env

  # Génère API_TOKEN aléatoire si openssl disponible
  if command -v openssl >/dev/null 2>&1; then
    TOKEN=$(openssl rand -hex 32)
    # python3 évite les problèmes de sed -i sur filesystem Windows (WSL2 /mnt/*)
    python3 - "$TOKEN" <<'PYEOF'
import sys, re
token = sys.argv[1]
with open('.env', 'r') as f:
    content = f.read()
content = re.sub(r'(?m)^API_TOKEN=.*$',      f'API_TOKEN={token}',      content)
content = re.sub(r'(?m)^VITE_API_TOKEN=.*$', f'VITE_API_TOKEN={token}', content)
with open('.env', 'w') as f:
    f.write(content)
PYEOF
    success "API_TOKEN généré automatiquement"
  else
    warn "openssl absent — pensez à remplacer API_TOKEN dans .env"
  fi

  warn "Éditez .env pour renseigner GOOGLE_API_KEY si nécessaire"
else
  info ".env existant conservé"
fi

# Source .env pour récupérer les variables
set -o allexport
# shellcheck source=/dev/null
source .env
set +o allexport

# ── DATABASE_URL pour le dev local (host = localhost, pas postgres) ────────────
export DATABASE_URL="postgresql://${POSTGRES_USER:-rsstube}:${POSTGRES_PASSWORD:-devpassword}@localhost:5432/${POSTGRES_DB:-rsstube}"

# ── pnpm store : doit être sur le même filesystem que le projet ──────────────
if grep -qi microsoft /proc/version 2>/dev/null; then
  if [[ "$ROOT_DIR" == /mnt/* ]]; then
    # Projet sur filesystem Windows : store aussi sur Windows
    export npm_config_store_dir="$ROOT_DIR/.pnpm-store"
    info "WSL2 + Windows FS : pnpm store → $ROOT_DIR/.pnpm-store"
  else
    # Projet sur filesystem Linux : store sur Linux
    export npm_config_store_dir="$HOME/.pnpm-store"
    info "WSL2 + Linux FS : pnpm store → $HOME/.pnpm-store"
  fi
fi

# ── Install dependencies ──────────────────────────────────────────────────────
info "Installation des dépendances (pnpm install)..."
pnpm install
success "Dépendances installées"

# ── PostgreSQL via Docker ─────────────────────────────────────────────────────
info "Démarrage de PostgreSQL (Docker)..."
docker compose -f docker-compose.dev.yml up -d

info "Attente que PostgreSQL soit prêt..."
RETRIES=20
until docker exec rsstube_postgres_dev pg_isready -U "${POSTGRES_USER:-rsstube}" >/dev/null 2>&1; do
  RETRIES=$((RETRIES - 1))
  if [ "$RETRIES" -le 0 ]; then
    error "PostgreSQL n'a pas démarré à temps. Vérifiez : docker compose -f docker-compose.dev.yml logs"
  fi
  sleep 1
done
success "PostgreSQL prêt"

# ── Prisma migrate ────────────────────────────────────────────────────────────
info "Application des migrations Prisma..."
pnpm --filter api exec prisma migrate dev --name init 2>/dev/null \
  || pnpm --filter api exec prisma migrate deploy
success "Migrations appliquées"

# ── Launch dev servers ────────────────────────────────────────────────────────
success "Lancement des serveurs de développement..."
echo ""
echo -e "  ${GREEN}API${NC}  → http://localhost:3000"
echo -e "  ${GREEN}Web${NC}  → http://localhost:5173"
echo ""
echo "  Ctrl+C pour tout arrêter"
echo ""

# Lance API et Web en parallèle, les deux s'arrêtent si l'un des deux plante
trap 'kill 0' INT TERM

pnpm --filter api dev &
API_PID=$!

pnpm --filter web dev &
WEB_PID=$!

wait $API_PID $WEB_PID
