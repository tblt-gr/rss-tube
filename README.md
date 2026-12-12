<p align="center"><img src="apps/web/public/icons/RssTube-logo.png" alt="RssTube" height="80"></p>
<h4 align="center">A self-hosted YouTube channel tracker powered by RSS feeds.</h4>

<p align="center">
<a href="https://github.com/tblt-gr/rss-tube/actions/workflows/ci.yml"><img src="https://github.com/tblt-gr/rss-tube/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
<a href="https://github.com/tblt-gr/rss-tube/releases/latest"><img src="https://img.shields.io/github/v/release/tblt-gr/rss-tube?sort=semver&amp;display_name=tag" alt="Latest release"></a>
<a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white" alt="TypeScript 6.0"></a>
<a href="https://nestjs.com/"><img src="https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs&logoColor=white" alt="NestJS 11"></a>
<a href="https://react.dev/"><img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" alt="React 19"></a>
<a href="https://www.prisma.io/"><img src="https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white" alt="Prisma 7"></a>
<a href="https://www.postgresql.org/"><img src="https://img.shields.io/badge/PostgreSQL-18-336791?logo=postgresql&logoColor=white" alt="PostgreSQL 18"></a>
<a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="MIT License"></a>
</p>

<hr>
<p align="center">
<a href="#screenshots">Screenshots</a> &bull;
<a href="#features">Features</a> &bull;
<a href="#stack">Stack</a> &bull;
<a href="#quick-start-with-docker">Quick Start</a> &bull;
<a href="#configuration">Configuration</a> &bull;
<a href="#backups">Backups</a> &bull;
<a href="#development">Development</a> &bull;
<a href="#troubleshooting">Troubleshooting</a> &bull;
<a href="#documentation">Documentation</a> &bull;
<a href="#contributing">Contributing</a>
</p>
<hr>

Subscribe to YouTube channels through their public RSS feeds — **no Google account, no API key
required**. Organize them into categories, filter out what you don't want to see, and watch
everything from one interface, on your own server. Self-hosted, single-user, one `docker compose`
away.

## Status

RssTube is stable and actively maintained. The latest supported release is available from
[GitHub Releases](https://github.com/tblt-gr/rss-tube/releases/latest); unreleased commits on `main`
are not supported for production deployments.

## Screenshots

| Feed                                                                                   | Player                                                                                   |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| <img src=".github/assets/screenshots/feed.png" alt="Feed view" width="100%">           | <img src=".github/assets/screenshots/player.png" alt="Player view" width="100%">         |
| Channels                                                                               | Filters                                                                                  |
| <img src=".github/assets/screenshots/channel.png" alt="Channels view" width="100%">    | <img src=".github/assets/screenshots/filters.png" alt="Filters view" width="100%">       |
| Playlists                                                                              | Playlist                                                                                 |
| <img src=".github/assets/screenshots/playlists.png" alt="Playlists view" width="100%"> | <img src=".github/assets/screenshots/playlist.png" alt="Playlist view" width="100%">     |
| Markers                                                                                | Categories                                                                               |
| <img src=".github/assets/screenshots/markers.png" alt="Markers view" width="100%">     | <img src=".github/assets/screenshots/categories.png" alt="Categories view" width="100%"> |
| History                                                                                | Statistics                                                                               |
| <img src=".github/assets/screenshots/history.png" alt="History view" width="100%">     | <img src=".github/assets/screenshots/statistics.png" alt="Statistics view" width="100%"> |
| Account                                                                                | Login                                                                                    |
| <img src=".github/assets/screenshots/account.png" alt="Account view" width="100%">     | <img src=".github/assets/screenshots/login.png" alt="Login view" width="100%">           |
| Settings                                                                               | Mobile                                                                                   |
| <img src=".github/assets/screenshots/settings.png" alt="Settings view" width="100%">   | <img src=".github/assets/screenshots/mobile_mode.png" alt="Mobile mode" width="100%">    |

## Features

- **Channel subscriptions** via public RSS — no Google account
- **Categories** with reorder, mute and multi-category membership per channel
- **Filters**: whitelist/blacklist on title/description, per-channel and global
- **Playlists, Watch Later and Liked Videos** with thumbnails and ordering
- **Integrated player**: saved position, playback speed, editable markers
- **Import/export** with selective import, merge mode and per-step progress
- **Settings**: auto-save on change and channel search
- **Real-time** WebSocket updates on refresh
- **JWT authentication** with first-run setup, session management and refresh token rotation
- **Two-factor authentication (2FA)** via TOTP with recovery codes
- **Account settings**: change username and password

## Stack

| Layer    | Technology                                                  |
| -------- | ----------------------------------------------------------- |
| API      | NestJS 11 · Fastify · Prisma 7 · PostgreSQL 18 · Socket.IO  |
| Frontend | React 19 · Vite 6 · TanStack Query · Zustand · React Router |
| Shared   | Zod schemas (API ↔ web)                                     |
| Infra    | Docker Compose · Nginx · Node 22                            |

## Quick Start with Docker

**Requirements:** Docker Engine with the Compose v2 plugin (`docker compose version`) and a POSIX
shell. Node and pnpm are **not** needed — they are only used by the development commands further
down.

```bash
git clone https://github.com/tblt-gr/rss-tube.git
cd rss-tube
./scripts/docker-up.sh
```

That's the whole install. The script needs no arguments and no prior configuration:

1. It creates `.env.docker` from `.env.docker.example` and **generates `POSTGRES_PASSWORD`,
   `JWT_SECRET` and `TOTP_ENCRYPTION_KEY` for you** — there is nothing to fill in by hand.
2. It runs `docker compose --env-file .env.docker up --build`. The first build pulls and compiles
   both images, so expect a few minutes. **It stays in the foreground and streams the logs** —
   that is normal, not a hang. `Ctrl+C` stops the stack; `pnpm docker:up` behaves the same way.
3. Containers start in order: PostgreSQL becomes healthy, the one-shot `migrate` service applies
   `prisma migrate deploy` and exits, then the API, then the web server.

Then open **`http://localhost:8080`**. On the very first visit the app takes you to a **setup page**
to create your account — pick a username and password, and you land on an empty feed, ready to
subscribe to your first channel. Two-factor authentication is optional and can be enabled later from
Settings → Account.

Nothing else is published on the host: the API and the database are reachable only from inside the
Docker network, and nginx proxies `/api` and `/socket.io` to the API container.
`http://localhost:3000` is deliberately not exposed.

### Managing the stack

```bash
./scripts/docker-up.sh                                                # start, and upgrade after a git pull
./scripts/docker-down.sh                                              # stop and remove containers, keep the data
./scripts/backup.sh docker                                            # dump the database and copy .env.docker into backups/
./scripts/export-backups.sh                                           # copy the automatic dumps out of their volume into backups/
./scripts/restore.sh docker backups/database-20260713-102530.sql.gz   # replace the database with a backup
./scripts/clear.sh docker                                             # backup, then wipe containers, volumes and .env.docker
```

Developer wrapper, if you have Node and pnpm:

```bash
pnpm docker:up     # same script, requires Node and pnpm
pnpm docker:down   # stop and remove containers
pnpm docker:build  # rebuild images without restarting
pnpm docker:logs   # follow container logs
pnpm docker:backup # dump the database and copy .env.docker into backups/
pnpm docker:backups:export # copy the automatic dumps out of their volume into backups/
pnpm docker:restore backups/database-20260713-102530.sql.gz # replace the database with a backup
pnpm docker:clear  # backup, then destructive cleanup: containers, project volumes, .env.docker and unused Docker data
```

`pnpm docker:clear` also works when `.env.docker` has already been removed by falling back to
`.env.docker.example`. It removes the `rsstube_backups` volume with the other project volumes, so
run `pnpm docker:backups:export` first to keep the automatic dumps.

## Quick Start for Development

```bash
pnpm install    # Install dependencies
pnpm dev:db     # Creates .env.dev if missing, then starts PostgreSQL
pnpm dev:api    # Applies migrations, then starts API watch mode
pnpm dev:web    # Vite dev server with --mode dev
pnpm dev:down   # stop dev containers, keep volumes
pnpm dev:backup # dump the database and copy .env.dev into backups/
pnpm dev:clear  # backup, then destructive cleanup: containers, project volumes and .env.dev

pnpm build      # Build all packages
pnpm lint       # Lint all packages
pnpm test       # Test all packages

pnpm --filter api test:int  # API integration tests, on a throwaway PostgreSQL container
pnpm --filter web test:e2e  # Playwright setup/login/2FA journey, on a throwaway stack
```

`test:int` and `test:e2e` both need a running Docker daemon and a generated Prisma client
(`pnpm --filter api exec prisma generate`, once per clone). `test:e2e` also needs the Playwright
browser once: `pnpm --filter web exec playwright install chromium`.

The first dev script you run creates `.env.dev` from `.env.dev.example`, generates `JWT_SECRET`,
`POSTGRES_PASSWORD`, `TOTP_ENCRYPTION_KEY`, and updates `DATABASE_URL` to use that password through the host port:

```bash
DATABASE_URL=postgresql://rsstube:<POSTGRES_PASSWORD>@localhost:5432/rsstube
```

## Configuration

Real environment files are ignored by Git:

- `.env.dev` for local API, Vite and Prisma development
- `.env.docker` for full Docker deployment

`./scripts/docker-up.sh` creates `.env.docker` automatically if it is missing. The dev scripts
create `.env.dev` automatically if it is missing. Adjust the generated files as needed.

| Scope       | Variable                       | Description                                                                                                         | Default                                                           |
| ----------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Docker only | `POSTGRES_USER`                | PostgreSQL user inside Docker                                                                                       | `rsstube`                                                         |
| Docker only | `POSTGRES_PASSWORD`            | PostgreSQL password inside Docker                                                                                   | generated by `./scripts/docker-up.sh`                             |
| Docker only | `POSTGRES_DB`                  | PostgreSQL database inside Docker                                                                                   | `rsstube`                                                         |
| Docker only | `WEB_PORT`                     | Host port for the web container                                                                                     | `8080`                                                            |
| Local dev   | `DATABASE_URL`                 | Prisma connection string through the host port                                                                      | —                                                                 |
| Local dev   | `VITE_API_URL`                 | API URL used by Vite                                                                                                | `http://localhost:3000`                                           |
| Local dev   | `API_PROXY_TARGET`             | Target the Vite dev and preview servers proxy `/api` and `/socket.io` to                                            | `http://localhost:3000`                                           |
| Shared      | `AUTH_ENABLED`                 | Enable JWT authentication. Set to `false` to disable (single-user, trusted network only)                            | `true`                                                            |
| Shared      | `JWT_SECRET`                   | Secret key for signing access tokens (32+ chars, required when `AUTH_ENABLED=true`)                                 | generated by dev scripts                                          |
| Shared      | `JWT_EXPIRY`                   | Access token lifetime                                                                                               | `15m`                                                             |
| Shared      | `JWT_REFRESH_EXPIRY`           | Refresh token lifetime (cookie TTL)                                                                                 | `30d`                                                             |
| Shared      | `TOTP_ENCRYPTION_KEY`          | Secret key for encrypting TOTP secrets at rest (32+ chars, required when `AUTH_ENABLED=true`)                       | —                                                                 |
| Shared      | `TOTP_RESET`                   | One-shot emergency 2FA reset on startup. Remove after use                                                           | `false`                                                           |
| Shared      | `TRUST_PROXY`                  | Derive the client IP from `X-Forwarded-For`. Enable only behind a trusted reverse proxy that overwrites that header | `true`                                                            |
| Shared      | `GOOGLE_API_KEY`               | Optional YouTube Data API v3 key for richer external video metadata, including descriptions                         | —                                                                 |
| Shared      | `CORS_ORIGIN`                  | Allowed origin for CORS                                                                                             | `http://localhost:5173` in dev, `http://localhost:8080` in Docker |
| Shared      | `NODE_ENV`                     | `development`, `production` or `test`                                                                               | `development`                                                     |
| Shared      | `PORT`                         | API listening port                                                                                                  | `3000`                                                            |
| Shared      | `LOG_LEVEL`                    | pino level (`fatal` … `trace`, `silent`). Overrides the level derived from `NODE_ENV`                               | derived from `NODE_ENV`                                           |
| Shared      | `ALLOW_INSECURE_NO_AUTH`       | Required acknowledgement to start with `AUTH_ENABLED=false` in production. The API refuses to boot otherwise        | `false`                                                           |
| Shared      | `REFRESH_COOKIE_PATH`          | Path the refresh-token cookie is scoped to                                                                          | `/` in dev, `/api/auth` in Docker                                 |
| Shared      | `RSS_CONCURRENCY`              | Channels refreshed in parallel (1–10). Kept low on purpose: YouTube throttles aggressive RSS polling                | `1`                                                               |
| Shared      | `CHANNEL_METADATA_CONCURRENCY` | Channel metadata lookups in parallel (1–10)                                                                         | `1`                                                               |
| Shared      | `CHANNEL_METADATA_DELAY_MS`    | Delay between two metadata lookups                                                                                  | `1000`                                                            |

The RSS refresh interval and the feed retention period are **not** environment variables: they are
`refreshIntervalMinutes` and `feedPeriodDays` in the `settings` table, edited from the Settings page.
`apps/api/src/config/env.schema.ts` validates every variable above at startup and refuses to boot on
an invalid or too-weak value.

> **Security — `TRUST_PROXY`:** the login rate limiter keys on the client IP. With `TRUST_PROXY=true` that IP comes from the `X-Forwarded-For` header, which is safe only behind a reverse proxy that **overwrites** it (the bundled nginx does, and the API exposes no port outside the Docker network). Never expose the API directly with `TRUST_PROXY=true`, and never place it behind a proxy that **appends** to `X-Forwarded-For` instead of replacing it — a client could otherwise spoof the header, rotate the rate-limit key indefinitely, and brute-force the login. Set `TRUST_PROXY=false` when the API is reachable directly.

> **Security — `GOOGLE_API_KEY`:** the YouTube Data API v3 expects the key in the query string, so it can surface in any upstream proxy or CDN log. Restrict it in the Google Cloud console before use: limit it to the **YouTube Data API v3** only, and add an **IP restriction** on the server outbound address. The API never logs a query string — outbound URLs are logged as origin and path only, and the API warns at startup when a key is configured — but a key that leaks elsewhere stays harmless only if it is restricted.

> **Security — TLS and `Strict-Transport-Security`:** the bundled nginx serves plain HTTP inside the
> Docker network and deliberately sends no HSTS header — it also strips the one helmet sets on
> proxied API responses, so no response leaving the stack pins the domain. Terminating TLS and
> emitting `Strict-Transport-Security` are the responsibility of the front reverse proxy, which is
> the only layer that knows whether `includeSubDomains` is safe for the deployment. Note that
> `Cross-Origin-Opener-Policy`, which the web container does send, only takes effect in a secure
> context: over plain HTTP browsers ignore it.

```bash
openssl rand -hex 32   # generate a token manually
```

## Endpoints

| Service    | Dev                     | Docker                               |
| ---------- | ----------------------- | ------------------------------------ |
| Web        | `http://localhost:5173` | `http://localhost:${WEB_PORT:-8080}` |
| API        | `http://localhost:3000` | proxied through `/api`               |
| WebSocket  | `ws://localhost:3000`   | proxied through `/socket.io`         |
| PostgreSQL | `localhost:5432`        | internal only                        |

## Backups

### Automatic daily backups

The Docker stack ships a `backup` service that dumps the database once a day and deletes the dumps
that exceed the retention window. It starts with `pnpm docker:up` and needs no host cron, so it
follows the stack to any VPS. The dumps live in the `rsstube_backups` Docker volume, so the service
has no bind mount to wait for when Docker restarts its containers.

Configure it in `.env.docker`:

| Variable                  | Default                          | Description                                                                                         |
| ------------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------- |
| `BACKUP_PATH`             | unset (`rsstube_backups` volume) | Host directory to write the dumps to instead. Also where manual backups go (`./backups` when unset) |
| `BACKUP_INTERVAL_SECONDS` | `86400`                          | Delay between two backups (86400 = daily)                                                           |
| `BACKUP_RETENTION_DAYS`   | `30`                             | Automatic backups older than this are deleted                                                       |

Each run writes `database-<timestamp>.sql.gz`. A failed dump is logged and leaves the previous
backups untouched.

`pnpm docker:backups:export` copies the dumps out of the volume into `./backups`, readable by your
account only, which is where the restore commands below expect them. With `BACKUP_PATH` set the
dumps are already on the host and the command says so.

**Host directory.** Set `BACKUP_PATH` to an absolute path (or one starting with `./`) to keep the
dumps on the host, for example on a VPS. A host path is a bind mount: on Docker Desktop with WSL2,
Docker restarts its containers before it serves bind mounts from the Linux distribution, so
`rsstube_backup` stays `Exited (127)` and no dump is written. Keep the volume there.

**Stalled loop.** The service reports `unhealthy` in `docker ps` once no dump is newer than twice
`BACKUP_INTERVAL_SECONDS`. `docker inspect --format '{{json .State.Health}}' rsstube_backup` shows
why.

### Manual backups

`./scripts/backup.sh <docker|dev>` writes a timestamped directory under `BACKUP_PATH` (`./backups`
by default), for example `backups/docker-20260713-102530/`, containing:

- `database.sql` — `pg_dump` of the running PostgreSQL container (skipped when it is not running)
- `.env.docker` or `.env.dev` — the environment file, with its generated secrets

`./scripts/clear.sh <docker|dev>` runs this backup before tearing the stack down, so a destructive
cleanup never loses the database or the generated secrets. `backups/` is git-ignored.

### Restoring a backup

`./scripts/restore.sh <docker|dev> <backup> [--yes]` replaces the whole database with a backup. The
backup can be any of the three shapes the project produces:

```bash
./scripts/restore.sh docker backups/database-20260713-102530.sql.gz  # automatic daily dump
./scripts/restore.sh docker backups/docker-20260713-102530           # manual backup directory
./scripts/restore.sh docker backups/docker-20260713-102530/database.sql
```

The automatic dumps are in the `rsstube_backups` volume, not on the host: run
`pnpm docker:backups:export` first to get the `backups/database-<timestamp>.sql.gz` file.

Postgres must be running. The script asks for confirmation before touching anything — pass `--yes`
to skip the prompt, which is required when running unattended. It then:

1. runs `backup.sh` first, so the state being replaced is always recoverable
2. stops the `api` and `backup` containers, so nothing writes during the restore
3. drops and recreates the `public` schema and replays the backup, all in a single transaction
4. starts the stopped containers again

Step 3 is atomic: a backup that fails halfway through is rolled back, and the database keeps exactly
what it held before. A failed restore exits 1 and the containers are started again either way.

The `migrate` service applies `prisma migrate deploy` before the API starts, so a backup taken on an
older schema is migrated forward automatically. A backup taken on a _newer_ schema than the checkout
cannot be migrated
backwards, so the script warns when the restored `_prisma_migrations` mentions a migration the
checkout does not have.

Backups carry the database and the generated secrets in clear text, so every directory and file
written by the backup scripts is restricted to its owner (`700` and `600`). Automatic dumps are
produced by a container running as root. In a host directory they are handed back to the owner of
that directory; in the volume they stay root-owned until `pnpm docker:backups:export` copies them
to the account that runs the restore below. Backups created before this applies keep their original
permissions.

Restore a dump into a running stack:

```bash
# manual backup
docker compose --env-file .env.docker exec -T postgres \
  psql -U rsstube rsstube < backups/<directory>/database.sql

# automatic backup
gunzip -c backups/database-<timestamp>.sql.gz | \
  docker compose --env-file .env.docker exec -T postgres psql -U rsstube rsstube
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

### Creating a release

The repository owner can run the complete release workflow with one command from an up-to-date,
clean `main`:

```bash
git switch main
git pull --ff-only
pnpm release 2.5.0
```

After confirmation, the script creates the release branch, updates every workspace package version,
commits and pushes the bump, opens and reviews the pull request, waits for its checks, squash merges
it, waits for the merged `main` commit's `CI gate`, then creates and pushes the signed tag. Pushing
the tag triggers the GitHub Release workflow.

The script stops if the worktree is dirty, `main` differs from `origin/main`, the authenticated
GitHub account is not the repository owner, or a validation or CI check fails. It can resume the tag
step when the requested package version is already merged. See the
[release contribution guide](./CONTRIBUTING.md#releases) for the complete sequence.

## Troubleshooting

**Container name conflict:**

```bash
docker compose --env-file .env.docker down
./scripts/docker-up.sh
```

**CORS error (web on `:8080` blocked by API):** Set `CORS_ORIGIN=http://localhost:8080` in `.env.docker`, then restart containers.

## Documentation

| Document                                         | Content                                                                                              |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| [`docs/architecture.md`](./docs/architecture.md) | Runtime topology, modules, refresh and auth flows, realtime events, data model, accepted constraints |
| [`docs/design.md`](docs/design.md)               | Design system: themes, tokens, breakpoints, layout, shared components                                |
| [`docs/runbook.md`](./docs/runbook.md)           | Deploy, upgrade, backup/restore, secret rotation, 2FA reset, TLS, troubleshooting                    |
| [`docs/security.md`](./docs/security.md)         | Threat model, sessions, rate limits, secrets, HTTP headers, supply chain                             |
| [`docs/adr/`](./docs/adr/)                       | Architecture Decision Records                                                                        |
| [`CONTRIBUTING.md`](./CONTRIBUTING.md)           | Repository layout, path aliases, SPA routes, code and git conventions                                |

## Contributing

Contributions are welcome. Read the [contributing guidelines](./CONTRIBUTING.md) and the
[Code of Conduct](./CODE_OF_CONDUCT.md) before participating. Report suspected vulnerabilities
privately by following the [Security Policy](./SECURITY.md).

## Improve experience

You can install [uBlock Origin](https://github.com/gorhill/uBlock) to block ads and trackers and [SponsorBlock](https://github.com/ajayyy/SponsorBlock) to block ads on YouTube.

You can add the following line in uBlock Origin's "My filters" tab to adjust player disposition:

```
www.youtube.com##.ytmVideoInfoHost
www.youtube.com##.fullscreen-action-menu
www.youtube.com##.ytPlayerProgressBarHostLowerPlayer:style(bottom: 0 !important;left:0 !important; right: 0 !important; height: 18px !important)
www.youtube.com##.player-controls-bottom-left:style(left:-10px !important; bottom: 12px !important)
www.youtube.com##.player-controls-bottom-right:style(right:0 !important; bottom: 12px !important)
www.youtube.com##.ytwPlayerTopControlsContainerWithLeftContent:style(position: unset !important; justify-content: end !important; margin-right: 35px;)
www.youtube.com##.ytmEmbedsInfoPanelRendererHost
```

## License

[MIT](./LICENSE) © 2026 tblt-gr.
