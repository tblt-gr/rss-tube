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

| Feed                                                                                   | Player                                                                                   |
|----------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------|
| <img src=".github/assets/screenshots/feed.png" alt="Feed view" width="100%">           | <img src=".github/assets/screenshots/player.png" alt="Player view" width="100%">         |
| Channels                                                                               | Filters                                                                                  |
| <img src=".github/assets/screenshots/channel.png" alt="Channels view" width="100%">    | <img src=".github/assets/screenshots/filters.png" alt="Filters view" width="100%">       |
| Playlists                                                                              | Playlist                                                                                 |
| <img src=".github/assets/screenshots/playlists.png" alt="Playlists view" width="100%"> | <img src=".github/assets/screenshots/playlist.png" alt="Playlist view" width="100%">     |
| Markers                                                                                | Settings                                                                                 |
| <img src=".github/assets/screenshots/markers.png" alt="Markers view" width="100%">     | <img src=".github/assets/screenshots/settings.png" alt="Settings view" width="100%">     |
| History                                                                                | Statistics                                                                               |
| <img src=".github/assets/screenshots/history.png" alt="History view" width="100%">     | <img src=".github/assets/screenshots/statistics.png" alt="Statistics view" width="100%"> |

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

| Service    | Dev                       | Docker                              |
| ---------- | ------------------------- | ----------------------------------- |
| Web        | `http://localhost:5173`   | `http://localhost:${WEB_PORT:-8080}`|
| API        | `http://localhost:3000`   | proxied through `/api`              |
| WebSocket  | `ws://localhost:3000`     | proxied through `/socket.io`        |
| PostgreSQL | `localhost:5432`          | internal only                       |

## Quick Start with Docker

```bash
./scripts/docker-up.sh
```

The first run creates `.env.docker` from `.env.docker.example`, generates `API_TOKEN` and
`POSTGRES_PASSWORD`, then starts Docker Compose with `--env-file .env.docker`.

Open `http://localhost:8080`. Migrations run automatically on API startup.

In Docker, the API is only reachable on the internal Docker network. The web container exposes the
app on `WEB_PORT` and Nginx proxies browser requests from `/api` and `/socket.io` to the API
container. `http://localhost:3000` is not published by Docker Compose.

Docker Compose builds the API `DATABASE_URL` internally with the `postgres` service hostname.
The web container receives the same `API_TOKEN` at build time, so API and web authentication stay
aligned by default.

This Docker quickstart requires Docker Compose and a POSIX shell only. Node and pnpm are not
required unless you use the development commands below.

Developer wrapper:

```bash
pnpm docker:up   # same script, requires Node and pnpm
pnpm docker:clear # destructive cleanup: containers, project volumes, .env.docker and unused Docker data
```

`pnpm docker:clear` also works when `.env.docker` has already been removed by falling back to
`.env.docker.example`.

## Quick Start for Development

```bash
pnpm install     # Install dependencies
pnpm dev:db      # Creates .env.dev if missing, then starts PostgreSQL
pnpm dev:api     # Applies migrations, then starts API watch mode
pnpm dev:web     # Vite dev server with --mode dev
pnpm dev:clear   # Destructive cleanup: containers, project volumes and .env.dev

pnpm build       # Build all packages
pnpm lint        # Lint all packages
pnpm test        # Test all packages
```

The first dev script you run creates `.env.dev` from `.env.dev.example`, generates matching
`API_TOKEN` and `VITE_API_TOKEN`, generates `POSTGRES_PASSWORD`, and updates `DATABASE_URL` to use
that password through the host port:

```bash
DATABASE_URL=postgresql://rsstube:<POSTGRES_PASSWORD>@localhost:5432/rsstube
```

## Configuration

Real environment files are ignored by Git:

- `.env.dev` for local API, Vite and Prisma development
- `.env.docker` for full Docker deployment

`./scripts/docker-up.sh` creates `.env.docker` automatically if it is missing. The dev scripts
create `.env.dev` automatically if it is missing. Adjust the generated files as needed.

| Scope | Variable | Description | Default |
| ----- | -------- | ----------- | ------- |
| Docker only | `POSTGRES_USER` | PostgreSQL user inside Docker | `rsstube` |
| Docker only | `POSTGRES_PASSWORD` | PostgreSQL password inside Docker | generated by `./scripts/docker-up.sh` |
| Docker only | `POSTGRES_DB` | PostgreSQL database inside Docker | `rsstube` |
| Docker only | `WEB_PORT` | Host port for the web container | `8080` |
| Local dev | `DATABASE_URL` | Prisma connection string through the host port | — |
| Local dev | `VITE_API_URL` | API URL used by Vite | `http://localhost:3000` |
| Local dev | `VITE_API_TOKEN` | Bearer token used by the web app in Vite | — |
| Shared | `API_TOKEN` | Bearer token for the API (32+ chars) | generated by `./scripts/docker-up.sh` |
| Shared | `GOOGLE_API_KEY` | Optional YouTube Data API v3 key for richer external video metadata, including descriptions | — |
| Shared | `CORS_ORIGIN` | Allowed origin for CORS | `http://localhost:5173` in dev, `http://localhost:8080` in Docker |

```bash
openssl rand -hex 32   # generate a token manually
```

## Development

Use `.env.dev` for local development. `pnpm dev:db`, `pnpm dev:api`, and `pnpm dev:web` create it if
missing. `pnpm dev:api` applies existing Prisma migrations before starting the API watcher. The API
and Prisma config load `.env.dev` before `.env`, and Vite loads it through `pnpm dev:web` with
`--mode dev`.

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
docker compose --env-file .env.docker down
./scripts/docker-up.sh
```

**CORS error (web on `:8080` blocked by API):** Set `CORS_ORIGIN=http://localhost:8080` in `.env.docker`, then restart containers.

**Docker token mismatch (401):** This should be rare because `API_TOKEN` feeds both the API and web
build. If you change `API_TOKEN` in `.env.docker`, rebuild the web container:
```bash
docker compose --env-file .env.docker build web
docker compose --env-file .env.docker up web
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
