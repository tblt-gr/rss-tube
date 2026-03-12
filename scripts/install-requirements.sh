#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# install-requirements.sh
# Installe Node.js 22 (via nvm), pnpm 9 et Docker Engine sur Ubuntu/Debian
# Compatible WSL2
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

# ── Colors ────────────────────────────────────────────────────────────────────
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

info()    { echo -e "${CYAN}[install]${NC} $1"; }
success() { echo -e "${GREEN}[install]${NC} $1"; }
warn()    { echo -e "${YELLOW}[install]${NC} $1"; }
error()   { echo -e "${RED}[install]${NC} $1"; exit 1; }
step()    { echo -e "\n${BOLD}── $1 ──────────────────────────────────────────${NC}"; }

# ── OS check ──────────────────────────────────────────────────────────────────
if [ ! -f /etc/os-release ]; then
  error "Impossible de détecter l'OS. Ce script cible Ubuntu/Debian."
fi
# shellcheck source=/dev/null
source /etc/os-release
if [[ "$ID" != "ubuntu" && "$ID_LIKE" != *"debian"* && "$ID" != "debian" ]]; then
  error "OS non supporté : $PRETTY_NAME. Ce script cible Ubuntu/Debian."
fi
info "OS détecté : $PRETTY_NAME"

# ── WSL detection ─────────────────────────────────────────────────────────────
IS_WSL=false
if grep -qi microsoft /proc/version 2>/dev/null; then
  IS_WSL=true
  warn "Environnement WSL2 détecté"
fi

# ── Helpers ───────────────────────────────────────────────────────────────────
is_installed() { command -v "$1" >/dev/null 2>&1; }

require_sudo() {
  if [ "$EUID" -ne 0 ]; then
    if ! is_installed sudo; then
      error "sudo n'est pas disponible. Relancez en root ou installez sudo."
    fi
    SUDO="sudo"
  else
    SUDO=""
  fi
}

# ═════════════════════════════════════════════════════════════════════════════
# 1. Node.js via nvm
# ═════════════════════════════════════════════════════════════════════════════
step "Node.js 22 (via nvm)"

NODE_TARGET="22"
NVM_DIR="${NVM_DIR:-$HOME/.nvm}"

install_nvm() {
  info "Installation de nvm..."
  curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash

  # Charge nvm dans le shell courant
  export NVM_DIR="$HOME/.nvm"
  # shellcheck source=/dev/null
  [ -s "$NVM_DIR/nvm.sh" ] && source "$NVM_DIR/nvm.sh"
}

load_nvm() {
  export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
  # shellcheck source=/dev/null
  [ -s "$NVM_DIR/nvm.sh" ] && source "$NVM_DIR/nvm.sh"
}

if [ ! -f "$NVM_DIR/nvm.sh" ]; then
  install_nvm
else
  info "nvm déjà présent"
  load_nvm
fi

# Installe et active Node 22
if ! nvm ls "$NODE_TARGET" 2>/dev/null | grep -q "v$NODE_TARGET"; then
  info "Installation de Node.js $NODE_TARGET..."
  nvm install "$NODE_TARGET"
fi

nvm use "$NODE_TARGET"
nvm alias default "$NODE_TARGET"

NODE_VERSION=$(node --version)
success "Node.js installé : $NODE_VERSION"

# ═════════════════════════════════════════════════════════════════════════════
# 2. pnpm
# ═════════════════════════════════════════════════════════════════════════════
step "pnpm 9"

PNPM_TARGET="9"

if is_installed pnpm; then
  CURRENT_PNPM=$(pnpm --version | cut -d. -f1)
  if [ "$CURRENT_PNPM" -ge "$PNPM_TARGET" ]; then
    success "pnpm déjà installé : $(pnpm --version)"
  else
    info "Mise à jour de pnpm vers v$PNPM_TARGET..."
    npm install -g "pnpm@$PNPM_TARGET"
    success "pnpm mis à jour : $(pnpm --version)"
  fi
else
  info "Installation de pnpm..."
  npm install -g "pnpm@$PNPM_TARGET"
  success "pnpm installé : $(pnpm --version)"
fi

# ═════════════════════════════════════════════════════════════════════════════
# 3. Docker Engine
# ═════════════════════════════════════════════════════════════════════════════
step "Docker Engine"

require_sudo

if is_installed docker; then
  success "Docker déjà installé : $(docker --version)"
else
  info "Installation de Docker Engine via le dépôt officiel..."

  $SUDO apt-get update -qq
  $SUDO apt-get install -y -qq ca-certificates curl gnupg lsb-release

  # Clé GPG officielle Docker
  $SUDO install -m 0755 -d /etc/apt/keyrings
  curl -fsSL "https://download.docker.com/linux/${ID}/gpg" \
    | $SUDO gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  $SUDO chmod a+r /etc/apt/keyrings/docker.gpg

  # Dépôt Docker
  echo \
    "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
https://download.docker.com/linux/${ID} \
$(lsb_release -cs) stable" \
    | $SUDO tee /etc/apt/sources.list.d/docker.list > /dev/null

  $SUDO apt-get update -qq
  $SUDO apt-get install -y -qq \
    docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

  success "Docker installé : $(docker --version)"
fi

# Ajoute l'utilisateur courant au groupe docker (évite sudo à chaque commande)
if ! groups "$USER" | grep -q docker; then
  info "Ajout de $USER au groupe docker..."
  $SUDO usermod -aG docker "$USER"
  warn "Groupe docker appliqué — rechargez votre session (newgrp docker ou re-login)"
else
  info "$USER est déjà dans le groupe docker"
fi

# Démarre le service Docker (ignoré sous WSL2 — Docker Desktop gère le daemon)
if [ "$IS_WSL" = false ]; then
  if ! $SUDO systemctl is-active --quiet docker 2>/dev/null; then
    info "Démarrage du service Docker..."
    $SUDO systemctl enable --now docker
  fi
  success "Service Docker actif"
else
  warn "WSL2 : assurez-vous que Docker Desktop est lancé sur Windows"
fi

# ═════════════════════════════════════════════════════════════════════════════
# Résumé
# ═════════════════════════════════════════════════════════════════════════════
echo ""
echo -e "${BOLD}════════════════════════════════════════${NC}"
echo -e "${GREEN}  Tout est installé !${NC}"
echo -e "${BOLD}════════════════════════════════════════${NC}"
echo ""
echo -e "  Node.js  $(node --version)"
echo -e "  pnpm     $(pnpm --version)"
echo -e "  Docker   $(docker --version | awk '{print $3}' | tr -d ',')"
echo ""
echo -e "  Pour lancer le projet :"
echo -e "  ${CYAN}bash scripts/dev-start.sh${NC}"
echo ""

# Rappel nvm dans le shell courant
if [[ "$SHELL" == *"zsh"* ]]; then
  warn "Ajoutez ceci à votre ~/.zshrc si nvm n'est pas chargé automatiquement :"
else
  warn "Ajoutez ceci à votre ~/.bashrc si nvm n'est pas chargé automatiquement :"
fi
echo '  export NVM_DIR="$HOME/.nvm"'
echo '  [ -s "$NVM_DIR/nvm.sh" ] && source "$NVM_DIR/nvm.sh"'
echo ""
