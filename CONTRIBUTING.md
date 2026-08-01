# Contributing

## Branches

- Always branch from `dev`, never from `main`
- Naming: `feat/short-description` or `fix/short-description`
- One branch per issue — never mix multiple issues

## Branch protection

`dev` and `main` are never pushed to directly — everything goes through a pull request.

A versioned `pre-push` hook enforces this locally. `pnpm install` at the repository root points
`core.hooksPath` at `.githooks` — a relative path, so every worktree runs its own checked-out copy
of the hook. Run `./scripts/install-git-hooks.sh` to enable it manually. The hook only guards this
repository: pushing `main` to a fork or to a backup remote is left alone. It is a client-side net
only: `git push --no-verify` and any clone where the hook was never installed go straight through.

The release from `dev` to `main` is the one legitimate direct push:

```bash
RSSTUBE_ALLOW_DIRECT_PUSH=1 git push origin origin/dev:refs/heads/main --force
```

The bypass only unlocks `main`; `dev` stays blocked whatever the environment says.

Server-side protection is not available while the repository is private on a Free plan (the branch
protection and ruleset APIs both answer `403 Upgrade to GitHub Pro`). `CODEOWNERS` is inert on that
plan too — no review is requested automatically. Once the plan allows it, apply in
Settings → Branches:

- `dev`: require a pull request, 1 approval, review from Code Owners, and the `lint`, `test`,
  `build` and `audit` status checks; require branches to be up to date; keep the administrator
  bypass enabled so the sole maintainer can merge their own PRs while third-party PRs still need a
  code owner approval; forbid force pushes and deletions.
- `main`: require the same status checks and forbid deletions, but do not require a pull request and
  keep force pushes allowed for administrators, so the release above keeps working.

`.github/CODEOWNERS` declares `@tblt-gr` as the owner of the whole repository.

## Local hooks

[Lefthook](https://lefthook.dev) runs two additional hooks, declared in `lefthook.yml` and enabled
by the same `core.hooksPath=.githooks` setup as `pre-push`:

- `pre-commit`: runs Prettier and ESLint with `--fix` on staged files only, in parallel
- `commit-msg`: runs `commitlint` against the message, rejecting anything that isn't a valid
  Conventional Commit

Like `pre-push`, both are a client-side net only — `git commit --no-verify` skips them.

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

- Target branch: `dev` (never `main`)
- One PR per issue
- Title follows conventional commit format
- Link the related issue in the PR description
- Fill in `.github/PULL_REQUEST_TEMPLATE.md` — it is pre-filled when opening a PR

### Merging

PRs are merged with **squash merge** only:

```bash
gh pr merge <number> --squash --delete-branch
```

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
