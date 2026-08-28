# ADR 0001 — Modular monolith over microservices

**Status**: Accepted

## Context

The application does four things at once: expose a REST API, poll RSS feeds on a schedule, enrich
metadata from an external API, and broadcast progress over WebSocket. Each of those is a plausible
candidate for its own service, and the scheduled crawler in particular is the classic argument for
splitting a worker out of the API.

But the deployment target is a self-hosted, single-user instance — typically one small VPS or a home
server, operated by one person who also wrote it. Under that constraint every service boundary is
paid for twice: once in infrastructure (a message broker, a second image, another healthcheck,
another failure mode) and once in operation (a second thing to update, back up and debug at 2am).

## Decision

One NestJS process, split into feature modules, backed by one PostgreSQL database.

- Modules under `apps/api/src/modules/` own their domain, communicate through injected services, and
  share nothing but Prisma and the shared Zod schemas.
- The RSS scheduler runs in-process through `@nestjs/schedule`, guarded by an in-process
  `refreshInProgress` flag.
- Realtime updates go out through a single Socket.IO gateway from the same process.
- The only extracted piece is `migrate`, a one-shot container running `prisma migrate deploy` — and
  it is extracted for correctness, not for scaling.

## Consequences

**We get** a single artefact to build, ship and roll back; no distributed transactions; no broker;
refactoring across a module boundary that is a normal code change instead of a protocol negotiation;
and a stack trace that spans the whole request.

**We accept** that the instance does not scale horizontally. The refresh lock, the scheduler and the
Socket.IO broadcast are all in-process: a second API replica would double-crawl every feed and split
progress events across two sockets. That is a real limit and it is deliberate — a single-user reader
has no reason to run two copies.

**We accept** that a crash in one module takes the whole process down. It is mitigated by bounded
concurrency, a circuit breaker on outbound calls, and a container healthcheck that restarts the
process.

**The exit is open.** Because modules already communicate through injected services rather than
direct database reads across domains, extracting the feed crawler into its own process later means
replacing an injected service with a client — not untangling the domain. The migration lock has
already been extracted for exactly this kind of reason.
