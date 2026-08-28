# ADR 0004 — End of the legacy port: the code is the reference

**Status**: Accepted

## Context

This application began as a rewrite of an older, self-contained RSS reader. During that phase the
legacy application was the specification: `design.md` documented _its_ colours, dimensions and
component behaviour so they could be reproduced faithfully, `TECH.md` described the target stack, and
the project instructions told contributors to "respect the legacy style" and to consult `design.md`
before any frontend work.

That phase is over. The port is complete, the `legacy/` directory is gone from the repository, and
the application has since moved well past its model: JWT authentication with TOTP, a light theme, a
PWA with a forced mobile presentation, unified breakpoints, watch statistics, a drag-and-drop mini
player. None of that exists in the legacy app, so none of it can be specified by it.

Meanwhile the two reference documents had drifted into fiction. `TECH.md` still listed NestJS 10, six
Prisma models out of fourteen, an `API_TOKEN` guard that no longer exists, `axios` on a frontend that
uses `fetch`, and `REFRESH_INTERVAL_MINUTES` as an environment variable years after it became a
database column. `design.md` restated token values that had since changed in `variables.css`.
Documentation that describes a superseded model, and restates values it does not own, is worse than
no documentation: it is confidently wrong.

## Decision

The **current code is the only reference**. Documentation describes what is, never what an external
model did or what is planned.

1. **`TECH.md` is deleted rather than rewritten.** Regenerating it produced a document that was two
   thirds a copy of others: the auth and refresh flows were `docs/architecture.md`, the rate limits
   and headers were `docs/security.md`, the code conventions were `CONTRIBUTING.md`. Only its
   inventory tables were unique, so those move to the versioned document that already owns their
   subject — Prisma models, modules and realtime events to `docs/architecture.md`, environment
   variables to `README.md`, repository layout, path aliases and SPA routes to `CONTRIBUTING.md`.
2. `design.md` is regenerated from the implemented stylesheets, moved to `docs/` and versioned. It
   **references** design tokens and does not restate their values:
   `apps/web/src/styles/variables.css` is their single definition, and a document that copies a value
   is a document that will contradict the code.
3. The instruction "reproduce the legacy" is removed from the contributor guidance and replaced by
   "respect the design system documented in `design.md`".
4. The operational knowledge that lived only in the maintainer's head is written down and versioned:
   `docs/architecture.md`, `docs/runbook.md`, `docs/security.md` and these ADRs.
5. Documentation is updated in the same pull request as the behaviour it describes, and **one fact
   lives in exactly one document** — both now rules in `CONTRIBUTING.md`.

## Consequences

**We get** documentation that can be trusted and verified: every claim maps to a file that can be
opened, and no claim is made twice. A divergence is a bug in the document, and it is fixable by
rereading the code.

**We accept** an ongoing maintenance cost. A document derived from the code goes stale the moment the
code moves, which is exactly why rule 5 exists — the update is part of the change, not a follow-up
ticket.

**We accept** that visual decisions no longer have an external arbiter. "The legacy did it this way"
was a cheap answer to design questions; from now on the answer is the design system itself, anchored
by the screenshots in `.github/assets/screenshots/`.

**Reversal is not expected.** The legacy application is not in this repository, and reintroducing it
as a normative reference would mean reverting features it never had.
