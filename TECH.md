# TECH.md — Infrastructure, normes et bonnes pratiques

Ce fichier fait référence pour toute décision technique du projet. Il est à consulter avant d'écrire du code et à mettre à jour si une décision évolue.

---

## Stack technique

| Couche | Technologie | Version cible |
|--------|-------------|---------------|
| Runtime | Node.js | 22 LTS |
| Backend | NestJS | 10.x |
| Adaptateur HTTP | Fastify | via `@nestjs/platform-fastify` |
| Langage | TypeScript | 5.x strict |
| Base de données | PostgreSQL | 16 |
| ORM | Prisma | 5.x |
| Frontend | React | 19 |
| Build frontend | Vite | 5.x |
| État serveur | TanStack Query | 5.x |
| État client | Zustand | 4.x |
| Style | CSS Modules + variables CSS natives | — |
| WebSocket | Socket.io | 4.x |
| Validation (partagée) | Zod | 3.x |
| Tests | Vitest | 2.x |
| Conteneurisation | Docker + Docker Compose | — |
| Gestionnaire de paquets | pnpm | 9.x |
| Monorepo | pnpm workspaces | — |

---

## Architecture du projet (monorepo)

```
rss-tube/
├── apps/
│   ├── api/                    # Backend NestJS
│   │   ├── src/
│   │   │   ├── modules/        # Un dossier par domaine métier
│   │   │   │   ├── feed/
│   │   │   │   ├── subscriptions/
│   │   │   │   ├── categories/
│   │   │   │   ├── playlists/
│   │   │   │   ├── filters/
│   │   │   │   ├── timecodes/
│   │   │   │   └── settings/
│   │   │   ├── common/         # Guards, interceptors, pipes, decorators partagés
│   │   │   ├── config/         # Chargement et validation des variables d'env
│   │   │   ├── database/       # Module Prisma
│   │   │   ├── websocket/      # Gateway Socket.io
│   │   │   ├── scheduler/      # Jobs cron (refresh RSS, nettoyage)
│   │   │   └── main.ts
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   └── migrations/
│   │   ├── test/
│   │   ├── Dockerfile
│   │   └── package.json
│   │
│   └── web/                    # Frontend React + Vite
│       ├── src/
│       │   ├── components/     # Composants UI réutilisables
│       │   ├── features/       # Composants métier (Feed, Player, Playlist…)
│       │   ├── hooks/          # Hooks custom (usePlayer, useFeed…)
│       │   ├── stores/         # Stores Zustand
│       │   ├── api/            # Fonctions fetch + TanStack Query hooks
│       │   ├── socket/         # Client Socket.io
│       │   ├── styles/         # Variables CSS globales, reset, base
│       │   ├── types/          # Types locaux au frontend
│       │   └── main.tsx
│       ├── Dockerfile
│       └── package.json
│
├── packages/
│   └── shared/                 # Types et schémas Zod partagés front/back
│       ├── src/
│       │   ├── schemas/        # Schémas Zod (un fichier par domaine)
│       │   └── index.ts
│       └── package.json
│
├── docker-compose.yml          # Production
├── docker-compose.dev.yml      # Développement (hot reload)
├── .env.example                # Variables d'environnement documentées
├── .gitignore
├── pnpm-workspace.yaml
├── turbo.json                  # (optionnel) Turborepo pour orchestrer les builds
└── package.json                # Root (scripts globaux)
```

---

## Variables d'environnement

Toutes les variables sensibles sont dans `.env`, jamais dans le code. Le fichier `.env.example` est versionné avec toutes les clés **sans valeurs**.

### Backend (`apps/api/.env`)

```env
# Serveur
PORT=3000
NODE_ENV=development

# Base de données
DATABASE_URL=postgresql://user:password@localhost:5432/rsstube

# Sécurité
API_TOKEN=changeme_generate_a_random_secret_here

# YouTube API
GOOGLE_API_KEY=your_youtube_data_api_key

# Refresh RSS
REFRESH_INTERVAL_MINUTES=15
FEED_PERIOD_DAYS=7
```

### Règles

- Les variables d'env sont **validées au démarrage** avec Zod dans `apps/api/src/config/env.schema.ts`
- Si une variable obligatoire est manquante ou invalide, le serveur refuse de démarrer avec un message d'erreur explicite
- Aucune valeur par défaut pour les secrets (API_TOKEN, GOOGLE_API_KEY, DATABASE_URL) — erreur explicite si absent

```ts
// apps/api/src/config/env.schema.ts
const envSchema = z.object({
  PORT: z.coerce.number().default(3000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_URL: z.string().url(),
  API_TOKEN: z.string().min(32),
  GOOGLE_API_KEY: z.string().min(1),
  REFRESH_INTERVAL_MINUTES: z.coerce.number().min(5).default(15),
  FEED_PERIOD_DAYS: z.coerce.number().min(1).max(30).default(7),
});
```

---

## Base de données — Prisma

### Règles générales

- Toutes les migrations sont versionnées dans `apps/api/prisma/migrations/`
- Ne jamais modifier une migration déjà appliquée en production — créer une nouvelle migration
- Utiliser `prisma migrate dev` en développement, `prisma migrate deploy` en CI/CD et au démarrage du conteneur
- `prisma db push` est interdit en production

### Conventions de nommage

- Tables : `snake_case` au pluriel (`streams`, `feed_entries`, `playlists`)
- Colonnes : `snake_case` (`channel_id`, `views_count`, `created_at`)
- Relations : nommées explicitement dans le schéma Prisma
- Toutes les tables ont : `id` (auto-increment Int ou cuid String), `created_at`, `updated_at`

### Contraintes obligatoires

- Clés étrangères avec `onDelete` explicite (jamais implicite)
- Index sur toutes les colonnes utilisées dans les `WHERE` fréquents
- Contrainte `@unique` sur `streams.video_id` et `subscriptions.channel_id`

```prisma
model Stream {
  id          Int       @id @default(autoincrement())
  videoId     String    @unique @map("video_id")
  title       String
  // ...
  createdAt   DateTime  @default(now()) @map("created_at")
  updatedAt   DateTime  @updatedAt @map("updated_at")

  @@index([videoId])
  @@map("streams")
}
```

### Service Prisma

Un seul `PrismaService` injectable dans toute l'application. Ne jamais instancier `PrismaClient` directement dans un module.

---

## Backend — NestJS

### Structure d'un module

Chaque domaine métier est un module NestJS autonome :

```
modules/subscriptions/
├── subscriptions.module.ts
├── subscriptions.controller.ts   # Routes HTTP uniquement, pas de logique métier
├── subscriptions.service.ts      # Logique métier
├── subscriptions.repository.ts   # Accès BDD (optionnel si simple)
└── dto/
    ├── create-subscription.dto.ts
    └── update-subscription.dto.ts
```

### Règles controller

- Le controller ne contient **aucune logique métier** — il délègue tout au service
- Il gère uniquement : parsing des params/body, appel du service, retour de la réponse
- Toujours typer le retour des handlers avec le DTO de réponse

```ts
@Get(':id')
async findOne(@Param('id', ParseIntPipe) id: number): Promise<SubscriptionDto> {
  return this.subscriptionsService.findOne(id);
}
```

### Règles service

- Contient toute la logique métier
- Lève des exceptions NestJS typées (`NotFoundException`, `ConflictException`, `BadRequestException`)
- Ne retourne jamais les entités Prisma brutes — toujours mapper vers un DTO de réponse

### Validation des entrées

Tous les body et params sont validés via `ZodValidationPipe` utilisant les schémas du package `shared` :

```ts
@Post()
async create(
  @Body(new ZodValidationPipe(CreateSubscriptionSchema)) dto: CreateSubscriptionDto
) { ... }
```

### Codes HTTP

| Situation | Code |
|-----------|------|
| Succès GET | 200 |
| Succès POST (création) | 201 |
| Ressource non trouvée | 404 |
| Données invalides | 400 |
| Conflit (doublon) | 409 |
| Erreur serveur | 500 |

### Gestion des erreurs

- Un `GlobalExceptionFilter` intercepte toutes les exceptions non gérées et retourne un format cohérent
- Format de réponse d'erreur uniforme :

```json
{
  "statusCode": 404,
  "error": "Not Found",
  "message": "Subscription with id 42 not found"
}
```

- Les erreurs Prisma (`P2002` doublon, `P2025` not found) sont interceptées et transformées en exceptions HTTP appropriées

---

## Package shared — Zod

Le package `packages/shared` est importé par le backend ET le frontend. Il contient uniquement des schémas Zod et les types inférés.

```ts
// packages/shared/src/schemas/subscription.schema.ts
import { z } from 'zod'

export const CreateSubscriptionSchema = z.object({
  name: z.string().min(1).max(100),
  channelId: z.string().min(1),
  avatarUrl: z.string().url().optional(),
  categoryId: z.number().int().positive(),
})

export const SubscriptionSchema = z.object({
  id: z.number(),
  name: z.string(),
  channelId: z.string(),
  avatarUrl: z.string().nullable(),
  enabled: z.boolean(),
  createdAt: z.string().datetime(),
})

export type CreateSubscriptionDto = z.infer<typeof CreateSubscriptionSchema>
export type SubscriptionDto = z.infer<typeof SubscriptionSchema>
```

### Règles

- Un fichier par domaine : `subscription.schema.ts`, `feed.schema.ts`, etc.
- Les schémas de création/update sont séparés des schémas de réponse
- Pas de logique, pas d'import de modules backend ou frontend dans `shared`

---

## Frontend — React

### Structure des composants

```
features/feed/
├── Feed.tsx              # Composant conteneur (orchestre)
├── FeedGrid.tsx          # Grille de vidéos
├── VideoCard.tsx         # Carte vidéo individuelle
├── VideoCard.module.css  # Styles scopés
└── useFeed.ts            # Hook TanStack Query pour les données
```

### Règles composants

- **Composants fonctionnels uniquement** — pas de class components
- Un composant = un fichier = un rôle clair
- Pas de logique métier dans les composants — la déléguer à des hooks custom
- Les composants reçoivent leurs données via props ou hooks — jamais d'appels fetch directement dans le JSX

### TanStack Query — conventions

```ts
// web/src/api/subscriptions.ts
export const subscriptionKeys = {
  all: ['subscriptions'] as const,
  byId: (id: number) => ['subscriptions', id] as const,
}

export function useSubscriptions() {
  return useQuery({
    queryKey: subscriptionKeys.all,
    queryFn: () => api.get<SubscriptionDto[]>('/subscriptions'),
  })
}

export function useCreateSubscription() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (dto: CreateSubscriptionDto) =>
      api.post<SubscriptionDto>('/subscriptions', dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: subscriptionKeys.all })
    },
  })
}
```

### Zustand — stores

Uniquement pour l'état **client pur** non lié au serveur : player vidéo, file d'attente, état UI.

```ts
// web/src/stores/player.store.ts
interface PlayerStore {
  isOpen: boolean
  currentVideo: VideoDto | null
  queue: VideoDto[]
  queueIndex: number
  displayState: 'minimized' | 'extended' | 'fullscreen'
  speed: number
  // actions
  openVideo: (video: VideoDto) => void
  addToQueue: (video: VideoDto) => void
  setDisplayState: (state: PlayerStore['displayState']) => void
}
```

### CSS Modules — conventions

- Un fichier `.module.css` par composant, dans le même dossier
- Les variables CSS globales (couleurs, dimensions) sont définies dans `styles/variables.css` et importées dans `main.tsx`
- Les noms de classes sont en `camelCase` dans les modules CSS
- Pas de styles inline dans le JSX sauf pour les valeurs dynamiques (ex : `width` calculée)

```css
/* VideoCard.module.css */
.container {
  position: relative;
  width: 100%;
}

.thumbnail {
  border-radius: 8px;
  background: var(--background-second-color);
  width: 100%;
  cursor: pointer;
}

.hideButton {
  position: absolute;
  top: 4px;
  left: 4px;
  opacity: 0;
  /* ... */
}

.container:hover .hideButton {
  opacity: 1;
}
```

---

## Sécurité

### Authentification

Toutes les routes API sont protégées par un `AuthGuard` global qui vérifie le header `Authorization: Bearer <API_TOKEN>`.

```ts
// Appliqué globalement dans AppModule
providers: [
  { provide: APP_GUARD, useClass: AuthGuard }
]
```

Les assets statiques servis par Nginx ne passent pas par NestJS.

### Règles générales

- **Jamais de secret dans le code source** — toujours dans les variables d'environnement
- **Jamais de `.env` versionné** — uniquement `.env.example` avec les clés sans valeurs
- **Toutes les entrées utilisateur sont validées** avec Zod avant tout traitement
- **Toutes les requêtes Prisma utilisent des paramètres typés** — pas de concaténation SQL
- Les `req.params` et `req.body` sont typés et validés avant usage — pas de `any`

### Headers de sécurité

NestJS avec Fastify expose les headers de sécurité via `@fastify/helmet` :

```ts
await app.register(helmet)
```

Headers appliqués : `X-Content-Type-Options`, `X-Frame-Options`, `X-XSS-Protection`, `Content-Security-Policy`.

### CORS

Configuré explicitement — pas de `origin: '*'` en production :

```ts
app.enableCors({
  origin: process.env.NODE_ENV === 'production'
    ? 'https://ton-domaine.com'
    : 'http://localhost:5173',
  credentials: true,
})
```

### Exposition des données

- La route de configuration ne retourne jamais `DATABASE_URL`, `API_TOKEN`, `GOOGLE_API_KEY`
- Les erreurs Prisma détaillées ne sont jamais exposées au client en production (le `GlobalExceptionFilter` les masque)
- Les logs ne contiennent pas de secrets

---

## Docker

### Structure

```yaml
# docker-compose.yml
services:

  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER}"]
      interval: 5s
      timeout: 5s
      retries: 5

  api:
    build:
      context: ./apps/api
      dockerfile: Dockerfile
    environment:
      DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB}
      API_TOKEN: ${API_TOKEN}
      GOOGLE_API_KEY: ${GOOGLE_API_KEY}
    depends_on:
      postgres:
        condition: service_healthy
    command: sh -c "npx prisma migrate deploy && node dist/main"

  web:
    build:
      context: ./apps/web
      dockerfile: Dockerfile
    depends_on:
      - api

volumes:
  postgres_data:
```

### Dockerfiles — multi-stage

```dockerfile
# apps/api/Dockerfile
FROM node:22-alpine AS base
RUN corepack enable pnpm

FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/prisma ./prisma
USER node
EXPOSE 3000
CMD ["node", "dist/main"]
```

```dockerfile
# apps/web/Dockerfile
FROM node:22-alpine AS base
RUN corepack enable pnpm

FROM base AS builder
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM nginx:alpine AS runner
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
```

```nginx
# apps/web/nginx.conf
server {
  listen 80;
  root /usr/share/nginx/html;
  index index.html;

  # SPA routing — renvoie index.html pour toutes les routes
  location / {
    try_files $uri $uri/ /index.html;
  }

  # Proxy vers l'API
  location /api/ {
    proxy_pass http://api:3000/;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
  }

  # WebSocket
  location /socket.io/ {
    proxy_pass http://api:3000/socket.io/;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
  }
}
```

### Règles Docker

- L'utilisateur dans le conteneur `api` est `node` (non-root)
- Les données PostgreSQL sont persistées dans un volume nommé (jamais de bind mount pour la BDD en prod)
- Le `depends_on` avec `condition: service_healthy` garantit que l'API ne démarre pas avant que la BDD soit prête
- `prisma migrate deploy` est exécuté automatiquement au démarrage du conteneur `api`

---

## Tests

### Stratégie

| Type | Outil | Cible |
|------|-------|-------|
| Tests unitaires | Vitest | Services NestJS, utilitaires, schémas Zod |
| Tests d'intégration | Vitest + Prisma test DB | Repositories, flows complets |
| Tests composants | Vitest + React Testing Library | Composants React |
| Tests E2E | (hors scope initial) | — |

### Conventions

- Fichiers de test colocalisés avec le fichier testé : `subscriptions.service.spec.ts` à côté de `subscriptions.service.ts`
- Nommage : `describe('[NomDuModule]', () => { it('should [comportement attendu]') })`
- Chaque service NestJS a un fichier de test
- Les schémas Zod du package `shared` sont testés (cas valides + cas invalides)

### Coverage minimum

- Services : 80%
- Schémas Zod partagés : 100%
- Utilitaires : 100%

---

## Conventions de code

### TypeScript

- `strict: true` dans tous les `tsconfig.json` — pas d'exception
- Interdiction de `any` — utiliser `unknown` si le type est réellement inconnu
- Pas d'assertions `as Type` sauf cas justifiés avec un commentaire
- Les `interface` pour les formes d'objets purs, les `type` pour les unions/intersections

### Nommage

| Élément | Convention | Exemple |
|---------|------------|---------|
| Fichiers | `kebab-case` | `video-card.tsx`, `feed.service.ts` |
| Composants React | `PascalCase` | `VideoCard`, `FeedGrid` |
| Classes NestJS | `PascalCase` | `SubscriptionsService` |
| Variables / fonctions | `camelCase` | `currentVideo`, `fetchFeed()` |
| Constantes globales | `SCREAMING_SNAKE_CASE` | `MAX_RETRY_COUNT` |
| Types / interfaces | `PascalCase` | `VideoDto`, `PlayerState` |
| CSS Modules classes | `camelCase` | `.videoCard`, `.hideButton` |
| Tables BDD (Prisma) | `snake_case` pluriel | `streams`, `feed_entries` |
| Colonnes BDD | `snake_case` | `channel_id`, `created_at` |

### Formatage

- **Prettier** pour le formatage automatique (configuration identique dans tous les packages)
- **ESLint** avec les règles `@typescript-eslint/recommended`
- Quotes simples `'`, pas de point-virgule (ou l'inverse — choisir une convention et s'y tenir)
- Indentation : 2 espaces
- Longueur de ligne max : 100 caractères

### Git

- Commits en **Conventional Commits** : `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`
- Branches : `feat/nom-de-la-feature`, `fix/description-du-bug`
- **Husky** + **lint-staged** : ESLint + Prettier exécutés automatiquement sur les fichiers staged avant chaque commit
- Pas de `--no-verify`

---

## Logging

- Logger structuré avec le logger natif NestJS (ou `pino` via `nestjs-pino`)
- Niveaux : `error`, `warn`, `log` (info), `debug`, `verbose`
- En production : niveau `log` minimum, format JSON
- En développement : format lisible avec couleurs
- Ce qui est toujours loggé :
  - Démarrage du serveur (port, environnement)
  - Connexion BDD réussie / échouée
  - Début et fin de chaque cycle de refresh RSS (durée, nb nouvelles vidéos)
  - Erreurs de récupération RSS par chaîne (niveau `warn`, pas `error` — n'interrompt pas)
  - Erreurs HTTP 5xx (niveau `error`)
- Ce qui n'est **jamais** loggé : mots de passe, tokens API, `DATABASE_URL`

---

## Endpoint de santé

```
GET /health
```

Réponse :
```json
{
  "status": "ok",
  "database": "connected",
  "uptime": 3600,
  "environment": "production"
}
```

Utilisé par Docker pour le healthcheck du conteneur `api` et pour monitorer le service en production.

---

## Checklist avant de merger

- [ ] Aucun `any` TypeScript non justifié
- [ ] Aucun `console.log` laissé dans le code (utiliser le logger)
- [ ] Aucun secret hardcodé
- [ ] Toutes les entrées utilisateur validées par un schéma Zod
- [ ] Toutes les requêtes Prisma utilisent des paramètres typés (pas de `$queryRawUnsafe`)
- [ ] Les nouvelles routes sont couvertes par des tests unitaires
- [ ] Les variables d'environnement ajoutées sont documentées dans `.env.example`
- [ ] Prettier et ESLint passent sans erreur
