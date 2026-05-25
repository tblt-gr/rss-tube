<p align="center"><img src="apps/web/public/icons/RssTube-logo.png" alt="RssTube" height="80"></p>
<h4 align="center">A self-hosted YouTube channel tracker powered by RSS feeds.</h4>

<p align="center">
<a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5.5-3178C6?logo=typescript&logoColor=white"></a>
<a href="https://nestjs.com/"><img src="https://img.shields.io/badge/NestJS-10-E0234E?logo=nestjs&logoColor=white"></a>
<a href="https://react.dev/"><img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black"></a>
<a href="https://www.prisma.io/"><img src="https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white"></a>
<a href="https://www.postgresql.org/"><img src="https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql&logoColor=white"></a>
<a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg"></a>
</p>

<hr>
<p align="center">
<a href="#screenshots">Screenshots</a> &bull;
<a href="#features">Features</a> &bull;
<a href="#stack">Stack</a> &bull;
<a href="#quick-start">Quick Start</a> &bull;
<a href="#configuration">Configuration</a> &bull;
<a href="#development">Development</a> &bull;
<a href="#troubleshooting">Troubleshooting</a>
</p>
<hr>

Subscribe to YouTube channels via RSS, no account required. Organize, filter, and watch from a unified interface. Optional YouTube Data API enrichment is used when manually adding external videos.

## Screenshots

| Feed | Player |
| ---- | ------ |
| <img src=".github/assets/screenshots/feed.png" alt="Feed view" width="100%"> | <img src=".github/assets/screenshots/player.png" alt="Player view" width="100%"> |
| Channels | Filters |
| <img src=".github/assets/screenshots/channel.png" alt="Channels view" width="100%"> | <img src=".github/assets/screenshots/filters.png" alt="Filters view" width="100%"> |
| Playlists | Playlist |
| <img src=".github/assets/screenshots/playlists.png" alt="Playlists view" width="100%"> | <img src=".github/assets/screenshots/playlist.png" alt="Playlist view" width="100%"> |
| Markers | Settings |
| <img src=".github/assets/screenshots/markers.png" alt="Markers view" width="100%"> | <img src=".github/assets/screenshots/settings.png" alt="Settings view" width="100%"> |
| Parameters |  |
| <img src=".github/assets/screenshots/parameters.png" alt="Parameters view" width="100%"> |  |

## Features

- **Channel subscriptions** via public RSS — no Google account
- **Categories** with reorder and mute
- **Filters**: whitelist/blacklist on title/description, per-channel and global
- **Playlists, Watch Later and Liked Videos** with thumbnails and ordering
- **Integrated player**: saved position, playback speed, markers
- **Real-time** WebSocket updates on refresh
- **Bearer-token** authentication on all API routes

## Stack

| Layer    | Technology                                                   |
| -------- | ------------------------------------------------------------ |
| API      | NestJS 10 · Fastify · Prisma 7 · PostgreSQL 16 · Socket.IO   |
| Frontend | React 19 · Vite 5 · TanStack Query · Zustand · React Router  |
| Shared   | Zod schemas (API ↔ web)                                      |
| Infra    | Docker Compose · Nginx · Node 22                             |

## Endpoints

| Service    | Dev                       | Prod                                |
| ---------- | ------------------------- | ----------------------------------- |
| Web        | `http://localhost:5173`   | `http://localhost:${WEB_PORT:-8080}`|
| API        | `http://localhost:3000`   | `http://localhost:3000`             |
| WebSocket  | `ws://localhost:3000`     | `ws://localhost:3000`               |
| PostgreSQL | `localhost:5432`          | internal only                       |

## Quick Start with Docker

```bash
cp .env.example .env

# Generate tokens
TOKEN=$(openssl rand -hex 32)
sed -i "s/^API_TOKEN=.*/API_TOKEN=$TOKEN/" .env
sed -i "s/^VITE_API_TOKEN=.*/VITE_API_TOKEN=$TOKEN/" .env

# Set a strong DB password
sed -i "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$(openssl rand -hex 16)/" .env

# Set CORS origin to match WEB_PORT (default: 8080)
sed -i "s/^CORS_ORIGIN=.*/CORS_ORIGIN=http:\/\/localhost:8080/" .env

docker compose up -d --build
# Web → :8080  |  API → :3000
```

Migrations run automatically on API startup.

Docker Compose builds the API `DATABASE_URL` internally with the `postgres` service hostname. The
`DATABASE_URL` value in `.env` is only used by local commands such as `pnpm dev:api` or Prisma CLI.

## Configuration

| Variable                   | Description                            | Default                 |
| -------------------------- | -------------------------------------- | ----------------------- |
| `POSTGRES_USER`            | PostgreSQL user                        | `rsstube`               |
| `POSTGRES_PASSWORD`        | PostgreSQL password                    | —                       |
| `POSTGRES_DB`              | Database name                          | `rsstube`               |
| `DATABASE_URL`             | Prisma connection string               | —                       |
| `API_TOKEN`                | Bearer token for the API (32+ chars)   | —                       |
| `GOOGLE_API_KEY`           | Optional YouTube Data API v3 key for richer external video metadata, including descriptions | — |
| `REFRESH_INTERVAL_MINUTES` | Feed poll interval                     | `15`                    |
| `FEED_PERIOD_DAYS`         | Video retention window                 | `7`                     |
| `CORS_ORIGIN`              | Allowed origin for CORS                | `http://localhost:5173` |
| `VITE_API_URL`             | API URL for the web app                | `http://localhost:3000` |
| `VITE_API_TOKEN`           | Bearer token for the web app           | —                       |
| `WEB_PORT`                 | Host port for the web container        | `8080`                  |

```bash
openssl rand -hex 32   # generate a token
```

## Development

```bash
pnpm dev         # PostgreSQL only (docker-compose.dev.yml)
pnpm dev:api     # API watch mode
pnpm dev:web     # Vite dev server

pnpm build       # Build all packages
pnpm lint        # Lint all packages
pnpm test        # Test all packages
```

For local API/Prisma commands, make sure `DATABASE_URL` points to PostgreSQL through the host port:

```bash
DATABASE_URL=postgresql://rsstube:<POSTGRES_PASSWORD>@localhost:5432/rsstube
```

**Migrations:**

```bash
pnpm --filter api exec prisma migrate deploy               # apply existing migrations
pnpm --filter api exec prisma generate                     # generate Prisma Client
pnpm --filter api exec prisma migrate dev --name <name>    # create a new migration
pnpm --filter api exec prisma studio                       # GUI
```

## Troubleshooting

**Container name conflict:**
```bash
docker compose down && docker compose up -d --build
```

**CORS error (web on `:8080` blocked by API):** Set `CORS_ORIGIN=http://localhost:8080` in `.env`, then restart containers.

**`VITE_API_TOKEN` mismatch (401):** Must equal `API_TOKEN`. Rebuild web after changing:
```bash
docker compose build web && docker compose up -d web
```

## Improve experience

You can install Ublock Origin to block ads and trackers and SponsorBlock to block ads on YouTube.

You can add the following line in Ublock Origin's "My filters" tab to adjust player disposition:

```
www.youtube.com##.ytmVideoInfoHost
www.youtube.com##.fullscreen-action-menu
www.youtube.com##.ytPlayerProgressBarHostLowerPlayer:style(bottom: 0 !important;left:0 !important; right: 0 !important; height: 18px !important)
www.youtube.com##.player-controls-bottom-left:style(left:-10px !important; bottom: 12px !important)
www.youtube.com##.player-controls-bottom-right:style(right:0 !important; bottom: 12px !important)
www.youtube.com##.ytwPlayerTopControlsContainerWithEmbeddedVideoDetails:style(right: 38px !important;)
www.youtube.com##.ytmEmbedsInfoPanelRendererHost
```

## License

[MIT](./LICENSE)
