# AGENTS.md

Instructions for coding agents. `CLAUDE.md` is a symlink to this file — edit this one.

**Answer the maintainer in French.** Everything written into the repository — code, comments,
documentation, commits, PRs, issues, review comments — is in **English**.

## Commands

```bash
pnpm install                                # also installs the git hooks
pnpm dev:db                                 # PostgreSQL in Docker, creates .env.dev if missing
pnpm dev:api                                # applies migrations, then API in watch mode
pnpm dev:web                                # Vite dev server
pnpm lint                                   # ESLint (api, web) + tsc --noEmit (shared)
pnpm test                                   # script tests + every package
pnpm build                                  # API then web
pnpm --filter api exec prisma migrate dev   # create and apply a migration
```

There is no `pnpm dev`. Docker: `pnpm docker:up` / `docker:down` / `docker:logs`.

## Where the knowledge lives

**One fact lives in exactly one document.** Never copy a value between files — link to it. If a
change alters behaviour, update the owning document in the same pull request.

| Owner                                              | Owns                                                                                      |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| [`docs/architecture.md`](./docs/architecture.md)   | Modules, request flows, realtime events, Prisma models, why the system is single-instance |
| [`docs/design.md`](docs/design.md)                 | Design system — **read before any frontend work**                                         |
| [`docs/security.md`](./docs/security.md)           | Threat model, sessions, rate limits, HTTP headers                                         |
| [`docs/runbook.md`](./docs/runbook.md)             | Deploy, backup, secret rotation, 2FA reset, TLS                                           |
| [`docs/adr/`](./docs/adr/)                         | Structural decisions                                                                      |
| [`CONTRIBUTING.md`](./CONTRIBUTING.md)             | Development setup, repo layout, aliases, routes, code style, git workflow, a11y, i18n     |
| [`README.md`](./README.md)                         | Features, stack, quick start, version badges (bump them with any major upgrade)           |
| [`docs/installation.md`](./docs/installation.md)   | Docker install, stack commands, endpoints, troubleshooting                                |
| [`docs/configuration.md`](./docs/configuration.md) | Environment variables                                                                     |
| [`docs/backups.md`](./docs/backups.md)             | Automatic and manual backups, restore                                                     |
| `apps/web/src/styles/variables.css`                | Every design token value                                                                  |
| `apps/api/src/config/env.schema.ts`                | Every environment variable and its default                                                |

## Never violate

The rules most often broken here. Everything else is in `CONTRIBUTING.md`.

- **No comments in code**, unless the reason cannot be read off the code itself.
- **No hard-coded user-facing string.** `t('namespace.key')`, and add the key to **both**
  `locales/fr.json` and `en.json`.
- **No hard-coded design value.** Use `variables.css` tokens and `components/ui/` primitives. There
  is no legacy app to reproduce — the code is the reference.
- **`JwtAuthGuard` is global.** A new route is private by default; `@Public()` must be explicit.
- **Never log a raw axios error** — use `describeHttpError` (`apps/api/src/lib/error-redaction.ts`).
  Outbound URLs carry `GOOGLE_API_KEY`.
- **Never push directly to `main`.** Branch from `main`, PR with `--base main`.
- **No AI attribution** in commits, PRs, issues or comments.

## Agent workflow

- Do exactly what the ticket asks — no extra feature, no opportunistic refactor. One ticket covers
  backend **and** frontend; never ship half.
- One branch and one PR per issue. Give every PR the next release milestone and the labels that
  match its type ([CONTRIBUTING](./CONTRIBUTING.md#pull-requests)). After opening a PR, post a
  structured review comment on it (Critical / Warnings / Suggestions / Pre-existing issues). Resolve
  a thread once its fix is pushed.
- On merge: close the issue and move the ticket to Done.
- Do not open a GitHub issue unless explicitly asked.
- Do not commit agent-generated scratch `.md` files. Delete a worktree once its work is pushed.

## Traps

Deliberate choices that look like bugs — read the linked section before changing them:
`RSS_CONCURRENCY` defaulting to 1 and the single-instance constraint
([architecture](./docs/architecture.md#3-feed-refresh-flow)), the refresh interval living in the
`settings` table rather than the environment ([configuration](./docs/configuration.md)), the
`security-headers.conf` / `proxy-hide-headers.conf` mirror
([security](./docs/security.md#6-http-security-headers)), and `TOTP_ENCRYPTION_KEY` rotation
([runbook](./docs/runbook.md#4-secret-rotation)).
