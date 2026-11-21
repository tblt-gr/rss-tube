# Runbook

Operational procedures for a running instance. Installation and day-to-day commands live in the
[README](../README.md); this file covers what to do when something has to change or has gone wrong.

Every command assumes the repository root and the Docker deployment
(`docker compose --env-file .env.docker …`). Development equivalents use `.env.dev` and
`docker-compose.dev.yml`.

## 1. Deploy

```bash
./scripts/docker-up.sh
```

On first run the script creates `.env.docker` from `.env.docker.example` and generates
`POSTGRES_PASSWORD`, `JWT_SECRET` and `TOTP_ENCRYPTION_KEY`. It then builds and starts the stack.

Startup order is enforced by Compose: `postgres` becomes healthy → `migrate` runs
`prisma migrate deploy` and exits 0 → `api` starts → `web` starts once the API is healthy. A failed
migration stops the sequence there; the API is never started against a schema that did not apply.

Check the stack:

```bash
docker compose --env-file .env.docker ps
docker compose --env-file .env.docker logs -f api
curl -fsS http://localhost:${WEB_PORT:-8080}/ >/dev/null && echo web ok
```

The API health endpoint is `GET /health` and is used by the container healthcheck. It is not
published on the host — reach it from inside the network:

```bash
docker compose --env-file .env.docker exec api \
  node -e "fetch('http://localhost:3000/health').then(r=>console.log(r.status))"
```

## 2. Upgrade

```bash
git pull --ff-only
docker compose --env-file .env.docker build
./scripts/docker-up.sh
```

`migrate` re-runs on every start and is a no-op when there is nothing new to apply. Take a backup
first when the release contains a migration:

```bash
./scripts/backup.sh docker
```

**Downgrades are not supported.** Prisma migrations only move forward; rolling back to an older image
against a newer schema requires restoring a backup taken before the migration.

## 3. Backup and restore

Automatic daily dumps are produced by the `backup` service into the `rsstube_backups` volume (or
into `BACKUP_PATH` when it is set), pruned after `BACKUP_RETENTION_DAYS`. The volume, the host-path
option, manual backups and restores are documented in full in the [README](../README.md#backups).
The essentials:

```bash
./scripts/backup.sh docker                                            # database + .env.docker
./scripts/export-backups.sh                                           # automatic dumps, out of the volume
./scripts/restore.sh docker backups/database-20260713-102530.sql.gz   # asks for confirmation
./scripts/restore.sh docker backups/docker-20260713-102530 --yes      # unattended
```

`restore.sh` takes its own backup first, stops `api` and `backup`, drops and recreates the `public`
schema and replays the dump in a single transaction, then restarts the stopped containers. A restore
that fails halfway is rolled back and leaves the database exactly as it was.

Backups contain the database **and** the generated secrets in clear text. The scripts write them
`700`/`600`; keep that property wherever the files are copied.

Restoring a dump taken on a _newer_ schema than the current checkout cannot work — the script warns
when `_prisma_migrations` in the dump mentions a migration the checkout does not have.

To move an install whose `.env.docker` still sets `BACKUP_PATH=./backups` (the old template default)
onto the volume, remove that line and recreate the service:

```bash
docker compose --env-file .env.docker up -d --build backup
```

The dumps already in `./backups` stay there; the service no longer prunes them.

## 4. Secret rotation

All secrets live in `.env.docker`. Generate replacements with:

```bash
openssl rand -hex 32
```

### `JWT_SECRET`

Rotating it invalidates every access token immediately and every refresh token on next use.

```bash
# edit JWT_SECRET in .env.docker, then
docker compose --env-file .env.docker up -d --force-recreate api
```

Expected impact: every open session is logged out and must sign in again. Nothing else is affected —
refresh tokens are stored hashed and independently of this key.

### `TOTP_ENCRYPTION_KEY`

**This key encrypts the TOTP secrets at rest. Changing it makes existing 2FA secrets
undecryptable — the account is locked out of two-factor login.** Rotating it is therefore a
two-step operation:

1. Disable 2FA from the UI (Settings → Account), or apply the emergency reset in §5.
2. Change `TOTP_ENCRYPTION_KEY`, recreate the API, then enrol 2FA again from the UI.

Never change this key while 2FA is enabled and you still have access — disable first.

### `POSTGRES_PASSWORD`

Change it in `.env.docker` **and** in the database itself, otherwise the API cannot connect:

```bash
docker compose --env-file .env.docker exec postgres \
  psql -U "$POSTGRES_USER" -c "ALTER USER \"$POSTGRES_USER\" WITH PASSWORD '<new>';"
# then edit .env.docker and
docker compose --env-file .env.docker up -d --force-recreate api migrate backup
```

`DATABASE_URL` is built by Compose from these variables, so nothing else needs editing.

### `GOOGLE_API_KEY`

Optional. Restrict it in the Google Cloud console before use: **YouTube Data API v3 only**, plus an
IP restriction on the server's outbound address. The API never logs a query string, but a key that
leaks elsewhere is only harmless if it is restricted. Replace the value in `.env.docker` and recreate
the API; nothing persists the key.

## 5. Emergency 2FA reset (`TOTP_RESET`)

Use when the TOTP device is lost and the recovery codes are gone.

```bash
# in .env.docker
TOTP_RESET=true
```

```bash
docker compose --env-file .env.docker up -d --force-recreate api
docker compose --env-file .env.docker logs api | grep TOTP_RESET
# → "TOTP_RESET triggered: two-factor authentication has been disabled and secrets cleared"
```

Then **remove `TOTP_RESET` from `.env.docker`** and recreate the API again. Log in with username and
password, and enrol a new TOTP device.

The reset is one-shot: it sets `users.totp_reset_applied` to `true`, and the code refuses to run
again while that flag is set, even if the variable is left in place. That is deliberate — a forgotten
`TOTP_RESET=true` cannot silently strip 2FA on every container restart. If a _second_ emergency reset
is ever needed, clear the flag first:

```bash
docker compose --env-file .env.docker exec postgres \
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  -c "UPDATE users SET totp_reset_applied = false WHERE id = 1;"
```

## 6. TLS termination and HSTS

The bundled `web` container serves **plain HTTP** on `WEB_PORT`. TLS is the responsibility of a front
reverse proxy (Caddy, Traefik, nginx, a cloud load balancer) placed in front of it.

That front proxy owns `Strict-Transport-Security`. This stack deliberately emits none and strips the
one helmet sets on proxied API responses (`proxy-hide-headers.conf`), so no response leaving the
stack can pin the domain — and its subdomains — for a year without the operator opting in. Only the
TLS-terminating layer knows whether `includeSubDomains` is safe for the deployment.

Two consequences to keep in mind:

- `Cross-Origin-Opener-Policy`, which the web container does send, **only takes effect in a secure
  context**. Over plain HTTP browsers ignore it. Serving the app over HTTPS is what activates it.
- `TRUST_PROXY` defaults to `true` in the Compose file because the bundled nginx **overwrites**
  `X-Forwarded-For`. If you place the API behind a proxy that _appends_ to that header instead, or
  expose the API directly, set `TRUST_PROXY=false` — otherwise a client can spoof the header, rotate
  the rate-limit key and brute-force the login.

A minimal front-proxy contract: terminate TLS, set `X-Forwarded-Proto`, overwrite
`X-Forwarded-For`, emit HSTS, forward everything to `http://<host>:${WEB_PORT}`.

## 7. Logs

Structured JSON through pino, with a request id on every HTTP log line
(`apps/api/src/config/logger.config.ts`). `LOG_LEVEL` overrides the level derived from `NODE_ENV`.

```bash
docker compose --env-file .env.docker logs -f api
docker compose --env-file .env.docker logs -f --since 15m api | grep '"level":50'   # errors
```

Outbound HTTP errors are redacted by `describeHttpError`: status and error code only, never the URL,
which can carry `GOOGLE_API_KEY`.

## 8. Common situations

**Feed is not refreshing.** Check the interval in Settings, not the environment — it lives in the
`settings` table. Then look for `Refresh already in progress` in the logs: a stuck refresh blocks the
next one until the process restarts. A per-channel 30-minute floor also applies regardless of the
interval.

**Everything logged out at once.** Expected after a `JWT_SECRET` rotation, a password change, or any
bump of `users.token_version`.

**`Refusing to start: AUTH_ENABLED=false in production`.** Intentional. Either restore
`AUTH_ENABLED=true`, or — only for an instance bound to a trusted network — acknowledge it with
`ALLOW_INSECURE_NO_AUTH=true`.

**API restarts in a loop right after `postgres`.** `PrismaService` retries the connection five times
with exponential backoff before failing. Check the `postgres` healthcheck and that
`POSTGRES_PASSWORD` matches the password actually set on the role (§4).

**`migrate` exits non-zero.** The API will not start. Read `docker compose logs migrate`, fix the
schema drift, and re-run `./scripts/docker-up.sh`. Do not work around it by starting the API alone.

**`rsstube_backup` is `unhealthy`.** No dump is newer than twice `BACKUP_INTERVAL_SECONDS`. Read the
reason of the last probes, then the loop's own messages:

```bash
docker inspect --format '{{json .State.Health}}' rsstube_backup
docker compose --env-file .env.docker logs backup
```

A failing `pg_dump` is logged as `Backup failed; keeping the previous backups.` and is retried only
after a full interval; fix the cause (for instance a `POSTGRES_PASSWORD` that no longer matches the
role, §4), then `docker compose --env-file .env.docker restart backup` to dump at once.

**`rsstube_backup` is `Exited (127)` with `not a directory` in the mount error.** Docker Desktop on
WSL2 restarted the container before it served a host bind mount. Remove `BACKUP_PATH` from
`.env.docker` and recreate the service as in §3.

**Container name conflict.** `docker compose --env-file .env.docker down`, then
`./scripts/docker-up.sh`.

**CORS errors in the browser.** Set `CORS_ORIGIN` to the origin the browser actually uses (the public
HTTPS origin when behind a front proxy, not `http://localhost:8080`), then recreate the API.

## 9. Destructive cleanup

```bash
./scripts/clear.sh docker
```

Takes a backup first, then removes containers, project volumes, `.env.docker` and unused Docker data.
It is the only supported way to wipe an instance; it works even when `.env.docker` is already gone by
falling back to `.env.docker.example`.

The automatic dumps live in the `rsstube_backups` volume, which goes with the other project volumes.
Run `./scripts/export-backups.sh` first to keep them.
