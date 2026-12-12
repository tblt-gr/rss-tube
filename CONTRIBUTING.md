# Contributing

By participating in this project, you agree to follow the [Code of Conduct](./CODE_OF_CONDUCT.md).
Do not report security vulnerabilities through public issues or pull requests; follow the
[Security Policy](./SECURITY.md) instead.

Before writing code, read the reference documentation under [`docs/`](./docs/) — the
[documentation index](./README.md#documentation) says which file owns what. Frontend work starts with
[`docs/design.md`](docs/design.md).

## Development setup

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

Use `.env.dev` for local development. `pnpm dev:db`, `pnpm dev:api`, and `pnpm dev:web` create it if
missing. `pnpm dev:api` applies existing Prisma migrations before starting the API watcher. The API
and Prisma config load `.env.dev` before `.env`, and Vite loads it through `pnpm dev:web` with
`--mode dev`.

### Endpoints

| Service    | Dev                     |
| ---------- | ----------------------- |
| Web        | `http://localhost:5173` |
| API        | `http://localhost:3000` |
| WebSocket  | `ws://localhost:3000`   |
| PostgreSQL | `localhost:5432`        |

### Migrations

```bash
pnpm --filter api exec prisma migrate deploy               # apply existing migrations
pnpm --filter api exec prisma generate                     # generate Prisma Client
pnpm --filter api exec prisma migrate dev --name <name>    # create a new migration
pnpm --filter api exec prisma studio                       # GUI
```

## Repository layout

pnpm monorepo. Node >= 26, pnpm >= 9.

```
rss-tube/
├── apps/
│   ├── api/                        # NestJS · Fastify · Prisma
│   │   ├── prisma/                 # schema.prisma + migrations
│   │   └── src/
│   │       ├── main.ts             # Fastify bootstrap: helmet, rate limit, CORS, OpenAPI
│   │       ├── app.module.ts       # root module, JwtAuthGuard as APP_GUARD
│   │       ├── common/             # decorators · filters · guards · pipes · resilience · search
│   │       ├── config/             # env.schema · logger.config · openapi · defaults
│   │       ├── database/           # PrismaModule / PrismaService
│   │       ├── lib/                # error-redaction · http-constants · text-sort · youtube-utils
│   │       ├── modules/            # 15 feature modules
│   │       └── websocket/          # EventsGateway (Socket.IO)
│   └── web/                        # React 19 · Vite · TanStack Query · Zustand
│       ├── nginx.conf              # production server + reverse proxy
│       ├── security-headers.conf   # security headers (source of truth)
│       ├── proxy-hide-headers.conf # mirror of the above, for proxied responses
│       └── src/
│           ├── api/                # TanStack Query hooks, one file per domain
│           ├── components/         # layout/ · ui/ · skeleton/
│           ├── features/           # one folder per feature area
│           ├── hooks/ lib/ stores/ styles/ locales/
├── packages/shared/                # Zod schemas + constants shared by api and web
├── docker/backup/                  # image of the backup service: postgres + backup-loop.sh
├── docs/                           # architecture · runbook · security · adr/
├── scripts/                        # docker-up · backup · restore · clear · release · hooks
├── docker-compose.yml              # postgres · backup · migrate · api · web
└── docker-compose.dev.yml          # PostgreSQL only, for local development
```

### Path aliases

| Alias                                                                      | Resolves to                   |
| -------------------------------------------------------------------------- | ----------------------------- |
| `@/*`                                                                      | `apps/web/src/*`              |
| `@shared/*`                                                                | `packages/shared/src/*`       |
| `@common/*` `@config/*` `@database/*` `@lib/*` `@modules/*` `@websocket/*` | subfolders of `apps/api/src/` |

On the API side, imports need the `.js` extension (compiled ESM), and `@shared/*` resolves with
commonjs module resolution — never import directly `from 'shared'`.

### SPA routes

`/` `/watch` `/subscriptions` `/subscriptions/:categorySlug` `/playlists` `/playlists/:slug`
`/history` `/statistics` `/markers` `/channel/:id` `/settings` (tabs `channels`, `categories`,
`configurations`, `filters`, `account`), `*` → NotFound. `/login`, `/logout` and `/setup` live
outside the app shell.

## Branches

- Always branch from an up-to-date `main`
- Naming: `feat/short-description`, `fix/short-description`, `docs/short-description` or
  `chore/short-description`
- One branch per issue — never mix multiple issues

## Branch protection

`main` is never pushed to directly — everything goes through a pull request.

A versioned `pre-push` hook enforces this locally. `pnpm install` at the repository root points
`core.hooksPath` at `.githooks` — a relative path, so every worktree runs its own checked-out copy
of the hook. Run `./scripts/install-git-hooks.sh` to enable it manually. The hook only guards this
repository: pushing `main` to a fork or to a backup remote is left alone. It is a client-side net
only: `git push --no-verify` and any clone where the hook was never installed go straight through.

Server-side protection is not available while the repository is private on a Free plan (the branch
protection and ruleset APIs both answer `403 Upgrade to GitHub Pro`). The intended protection is
versioned in `.github/rulesets/main.json` so it can be applied as soon as the repository plan allows
it. It requires pull requests, a green `CI gate`, up-to-date branches, resolved conversations,
squash merges and linear history, with no permanent bypass. Until then, the hook remains only a
client-side safety net.

`.github/CODEOWNERS` declares `@tblt-gr` as the owner of the whole repository.

## Local hooks

[Lefthook](https://lefthook.dev) runs two additional hooks, declared in `lefthook.yml`:

- `pre-commit`: runs ESLint with `--fix` then Prettier on staged files only, sequentially — both
  rewrite the same `.ts`/`.tsx` files and stage their fixes, so running them in parallel would race
  on the file contents and on `.git/index.lock`
- `commit-msg`: runs `commitlint` against the message, rejecting anything that isn't a valid
  Conventional Commit

Unlike the hand-written `pre-push`, these two are generated by lefthook itself, which is why they
aren't committed. Lefthook refuses to install into a custom `core.hooksPath` on its own, so
`scripts/install-git-hooks.sh` points `core.hooksPath` at `.githooks` first, then calls
`lefthook install --force` to generate them there. Both steps run from the root `prepare` script on
every `pnpm install`. `pre-push` stays a plain POSIX script committed as-is: it has no npm
dependency to run, so there's nothing for lefthook to generate.

If `core.hooksPath` ever ends up pointing at `<git-dir>/hooks` — lefthook resets it that way when
run with `--reset-hooks-path` — the install script reclaims it on the next `pnpm install`. Any other
value is left untouched and reported, since it likely belongs to you.

Like `pre-push`, both are a client-side net only — `git commit --no-verify` skips them. CI validates
the pull request title because it becomes the final commit message after the required squash merge.

## Commits

Follow [Conventional Commits](https://www.conventionalcommits.org/), enforced locally by the
`commit-msg` hook and by `commitlint.config.js`:

```
feat: add subscription filter
fix: handle empty feed response
perf: cache channel thumbnails
ci: add lint step
chore: update dependencies
test: add feed service specs
docs: update README
```

All commit messages in English.

## Pull Requests

- Target branch: `main`
- One PR per issue
- Title follows conventional commit format
- Link the related issue in the PR description
- Fill in `.github/PULL_REQUEST_TEMPLATE.md` — it is pre-filled when opening a PR
- Set the milestone of the next release, the open `vX.Y.0` milestone. If none is open, ask the
  maintainer before opening the PR
- Add the labels that describe the change, so the release notes and the milestone stay readable

| The PR…                                             | Labels                                                                                                |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| adds or improves a feature (`feat`)                 | `enhancement`                                                                                         |
| fixes a bug (`fix`)                                 | `bug`                                                                                                 |
| improves performance (`perf`)                       | `perf`                                                                                                |
| restructures code without changing behaviour        | `refactor`                                                                                            |
| changes documentation only (`docs`)                 | `documentation`                                                                                       |
| updates or patches a dependency                     | `dependencies`, plus `javascript`, `docker`, `docker_compose` or `github_actions` for what it touches |
| fixes a vulnerability or hardens a security control | `security`, in addition to the labels above                                                           |

### Merging

PRs are merged with **squash merge** only:

```bash
gh pr merge <number> --squash --delete-branch
```

## Releases

Releases are started manually by the repository owner from a clean, up-to-date `main`:

```bash
git switch main
git pull --ff-only
pnpm release 2.5.0
```

Both `2.5.0` and `v2.5.0` are accepted. Before making any remote change, the command verifies that:

- the argument uses the `MAJOR.MINOR.PATCH` format;
- the Git worktree is clean;
- the current branch is `main` and exactly matches `origin/main`;
- GitHub CLI is authenticated as the repository owner;
- all workspace packages currently have the same version;
- the requested version is not older than the current version;
- the release branch and local or remote tag do not already exist.

After explicit confirmation, the script performs the complete release workflow:

1. Create and push `chore/release-v2.5.0`.
2. Update the root, API, web and shared package versions.
3. Commit the changes as `chore: bump package version to v2.5.0`.
4. Open the pull request and post the required structured review comment.
5. Wait for the pull request checks, then request an automatic squash merge and delete the release
   branch once every base branch requirement is met.
6. Return to `main`, pull the merged commit and wait for its own `CI gate` to succeed.
7. Create the annotated, signed `v2.5.0` tag and push it to trigger the GitHub Release workflow.

If the version commit is already merged but the tag has not been created, running the same command
again resumes at the CI and tag step. A failure stops the script without bypassing branch protection
or CI. Never move a published tag.

## Code style

- Prettier: no semicolons, single quotes, trailing commas, print width 100
- Backend files: kebab-case (`feed.service.ts`, `auth.guard.ts`)
- Frontend React components (`.tsx`): PascalCase (`VideoCard.tsx`, `Player.tsx`)
- Frontend non-component files (`.ts`, hooks, stores, utils): kebab-case (`use-focus-trap.ts`, `player-store.ts`)
- CSS Modules: same casing as their associated file
- Classes: PascalCase — functions/variables: camelCase
- Unused vars prefixed with `_`
- No inline comments unless the reason is non-obvious
- Never log a raw axios error (`${err}`) — outbound URLs may carry credentials in their query
  string. Use `describeHttpError` from `apps/api/src/lib/error-redaction.ts`

## Documentation

**If a change alters behaviour, the documentation changes in the same pull request.** A doc update
is never a follow-up ticket.

What to update, depending on what moved:

| Change                                                                          | Update                                       |
| ------------------------------------------------------------------------------- | -------------------------------------------- |
| Prisma model, module, request flow, realtime event, state ownership             | `docs/architecture.md`                       |
| Design token, breakpoint, shared UI primitive, layout rule                      | `docs/design.md`                             |
| Deployment, secret, TLS or recovery procedure                                   | `docs/runbook.md`                            |
| Backup or restore behaviour                                                     | `docs/backups.md`                            |
| Auth, rate limit, HTTP header, secret handling                                  | `docs/security.md`                           |
| A structural decision that is hard to reverse                                   | a new ADR in `docs/adr/`                     |
| Environment variable                                                            | `docs/configuration.md`                      |
| Install step, stack command, endpoint                                           | `docs/installation.md`                       |
| User-facing feature                                                             | `README.md`                                  |
| Major version of TypeScript, NestJS, React, Prisma, PostgreSQL, Vite or Node.js | the version badges at the top of `README.md` |
| Development command                                                             | this file                                    |
| Directory layout, path alias, SPA route, code convention                        | this file                                    |

Three rules keep these documents honest:

- **The code is the source of truth.** These files describe what the application _is_ — never a
  planned state, never an external model. A divergence is a bug in the document.
- **Never restate a value the code owns.** `docs/design.md` references design tokens by name;
  `apps/web/src/styles/variables.css` is their only definition. The same goes for environment
  defaults, which live in `apps/api/src/config/env.schema.ts`.
- **One fact, one document.** Each row above names the single place a fact belongs. Repeating it
  elsewhere guarantees the two copies will disagree; link instead.

An ADR is not edited when the decision changes: write a new one and mark the old one superseded.

## Accessibility

All frontend components must:

- Use semantic HTML (`<button>`, `<dialog>`, `<nav>`, etc.) — no clickable `<div>`
- Include ARIA attributes (`aria-label`, `aria-modal`, `aria-labelledby`) on interactive elements and modals
- Support keyboard navigation (Escape closes modals, Tab moves focus)
- Trap focus inside open modals and restore it on close
- Maintain a minimum contrast ratio of 4.5:1 for text

## Internationalisation

All user-facing strings go through `i18next`:

```tsx
const { t } = useTranslation()
// ...
<span>{t('feed.noResults')}</span>
```

- Add keys to `apps/web/src/locales/fr.json` and `apps/web/src/locales/en.json`
- Non-hook utilities: accept `t: TFunction` as a parameter
- Backend messages stay in English — no i18n on the API side

## Issues

When writing GitHub issues:

- Use the `bug` or `feature` issue form under `.github/ISSUE_TEMPLATE/`
- Describe the expected behavior and acceptance criteria
- Do not list specific files — the codebase evolves and file lists go stale fast
- Write in English
