# Contributing

## Branches

- Always branch from `dev`, never from `main`
- Naming: `feat/short-description` or `fix/short-description`
- One branch per issue — never mix multiple issues

## Commits

Follow [Conventional Commits](https://www.conventionalcommits.org/):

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

- Describe the expected behavior and acceptance criteria
- Do not list specific files — the codebase evolves and file lists go stale fast
- Write in English
