# Installation

Run RssTube with Docker Compose on any machine or VPS. For local development, see
[`CONTRIBUTING.md`](../CONTRIBUTING.md#development-setup).

## Docker

**Requirements:** Docker Engine with the Compose v2 plugin (`docker compose version`) and a POSIX
shell. Node and pnpm are **not** needed — they are only used by the
[development commands](../CONTRIBUTING.md#development-setup).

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

## Managing the stack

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

## Endpoints

| Service    | Docker                               |
| ---------- | ------------------------------------ |
| Web        | `http://localhost:${WEB_PORT:-8080}` |
| API        | proxied through `/api`               |
| WebSocket  | proxied through `/socket.io`         |
| PostgreSQL | internal only                        |

## Troubleshooting

Common problems and their fixes, from a container name conflict or a CORS error on first start to a
failing `migrate` service or an unhealthy backup service, are listed in the
[runbook](runbook.md#8-common-situations).
