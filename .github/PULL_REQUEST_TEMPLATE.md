## Summary

<!-- What does this PR change, and why. Link the related issue. -->

Closes #

## Type of change

- [ ] `feat` — new feature
- [ ] `fix` — bug fix
- [ ] `perf` — performance improvement
- [ ] `refactor` — no functional change
- [ ] `chore` / `ci` / `docs` / `test`

## Checklist

- [ ] Tests cover the failure/edge cases, not just the happy path
- [ ] Prisma migrations are included and were applied locally (`pnpm --filter api exec prisma migrate dev`) if the schema changed
- [ ] `apps/web/src/locales/fr.json` and `en.json` are both updated if user-facing strings changed
- [ ] Accessibility checked (semantic HTML, ARIA, keyboard nav, focus management) if `.tsx`/`.jsx`/`.css` files changed
- [ ] `pnpm lint`, `pnpm test` and `pnpm build` pass locally
- [ ] No unrelated issue mixed into this PR
- [ ] The next release milestone and the labels matching the change are set
- [ ] This PR targets `main`, and its branch was created from an up-to-date `main`

## How to test

<!-- Steps a reviewer can follow to verify the change manually. -->

## Risks and rollback

<!-- Security, data, compatibility, deployment risks, and how to recover if applicable. -->
