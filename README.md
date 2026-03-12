# RSS Tube

Application de suivi de chaînes YouTube via RSS, sans dépendance à l'API YouTube (optionnelle).

## Stack

| Couche     | Technologie                              |
| ---------- | ---------------------------------------- |
| API        | NestJS + Fastify, Prisma, PostgreSQL 16  |
| Frontend   | React 19, Vite, TanStack Query, Zustand  |
| Partagé    | Zod (schémas de validation)             |
| Infra      | Docker Compose, Nginx                    |

---

## Prérequis

| Outil  | Version minimale |
| ------ | ---------------- |
| Node   | 22               |
| pnpm   | 9                |
| Docker | 24               |

---

## Démarrage rapide (développement)

```bash
bash scripts/dev-start.sh
```

Le script effectue automatiquement :

1. Vérifie les prérequis (node, pnpm, docker)
2. Copie `.env.example` → `.env` si absent et génère un `API_TOKEN`
3. `pnpm install` sur tout le monorepo
4. Démarre PostgreSQL via `docker-compose.dev.yml`
5. Applique les migrations Prisma
6. Lance l'API (`localhost:3000`) et le frontend (`localhost:5173`) en parallèle

> **Premier lancement** : éditez `.env` pour renseigner `GOOGLE_API_KEY` si vous souhaitez utiliser l'API YouTube Data v3.

---

## Variables d'environnement

Copiez `.env.example` en `.env` et ajustez les valeurs :

```bash
cp .env.example .env
```

| Variable                   | Description                                   | Défaut         |
| -------------------------- | --------------------------------------------- | -------------- |
| `POSTGRES_USER`            | Utilisateur PostgreSQL                        | `rsstube`      |
| `POSTGRES_PASSWORD`        | Mot de passe PostgreSQL                       | —              |
| `POSTGRES_DB`              | Nom de la base                                | `rsstube`      |
| `DATABASE_URL`             | URL de connexion Prisma                       | —              |
| `API_TOKEN`                | Token Bearer pour l'API (min. 32 chars)       | —              |
| `GOOGLE_API_KEY`           | Clé YouTube Data API v3 (optionnelle)         | —              |
| `REFRESH_INTERVAL_MINUTES` | Intervalle de rafraîchissement des flux RSS   | `15`           |
| `FEED_PERIOD_DAYS`         | Période d'affichage des vidéos dans le feed   | `7`            |
| `VITE_API_URL`             | URL de l'API côté frontend                    | `http://localhost:3000` |
| `VITE_API_TOKEN`           | Token Bearer utilisé par le frontend          | —              |

---

## Scripts disponibles

```bash
# Développement local
bash scripts/dev-start.sh       # Tout initialiser et lancer

# Depuis la racine (une fois les dépendances installées)
pnpm dev                        # PostgreSQL uniquement en Docker
pnpm dev:api                    # API seule
pnpm dev:web                    # Frontend seul

# Production (Docker)
pnpm docker:up                  # Build et démarre tous les services
pnpm docker:down                # Arrête et supprime les conteneurs
pnpm docker:logs                # Affiche les logs en temps réel

# Qualité
pnpm build                      # Build de tous les packages
pnpm lint                       # Lint de tous les packages
pnpm test                       # Tests de tous les packages
```

---

## Structure du projet

```
rss-tube/
├── apps/
│   ├── api/                    # NestJS + Fastify
│   │   ├── prisma/
│   │   │   └── schema.prisma   # Schéma de base de données
│   │   └── src/
│   │       ├── modules/        # Fonctionnalités (channels, videos, ...)
│   │       ├── config/         # Validation des variables d'environnement
│   │       ├── database/       # PrismaModule + PrismaService
│   │       └── common/         # Guards, filters, pipes
│   └── web/                    # React + Vite
│       └── src/
│           ├── components/     # Composants UI
│           ├── stores/         # État client (Zustand)
│           ├── lib/            # Client API, query keys
│           └── styles/         # Variables CSS, reset global
├── packages/
│   └── shared/                 # Schémas Zod partagés API ↔ Frontend
├── docker-compose.yml          # Production (tous les services)
├── docker-compose.dev.yml      # Dev (PostgreSQL uniquement)
└── .env.example                # Template des variables d'environnement
```

---

## Migrations de base de données

```bash
# Créer une nouvelle migration
pnpm --filter api exec prisma migrate dev --name <nom>

# Appliquer les migrations en production
pnpm --filter api exec prisma migrate deploy

# Ouvrir Prisma Studio (interface graphique)
pnpm --filter api exec prisma studio
```

---

## Production (Docker)

```bash
cp .env.example .env
# Éditez .env avec les valeurs de production

pnpm docker:up
# L'application est accessible sur http://localhost:8080
```

Les migrations sont appliquées automatiquement au démarrage du conteneur API.
