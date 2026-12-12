# Backups

## Automatic daily backups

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

## Manual backups

`./scripts/backup.sh <docker|dev>` writes a timestamped directory under `BACKUP_PATH` (`./backups`
by default), for example `backups/docker-20260713-102530/`, containing:

- `database.sql` — `pg_dump` of the running PostgreSQL container (skipped when it is not running)
- `.env.docker` or `.env.dev` — the environment file, with its generated secrets

`./scripts/clear.sh <docker|dev>` runs this backup before tearing the stack down, so a destructive
cleanup never loses the database or the generated secrets. `backups/` is git-ignored.

## Restoring a backup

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
