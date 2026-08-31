# Security

How this instance is protected, what it deliberately does not protect against, and where the secrets
are. Vulnerability reporting is covered by [SECURITY.md](../SECURITY.md); operational procedures are
in the [runbook](./runbook.md).

## 1. Threat model

RSSTube is a **single-user, single-instance** self-hosted application. It holds no personal data
beyond one account and a watch history, and it has no untrusted second user. That shapes everything
below.

**In scope**

| Threat                                                 | Mitigation                                                                                                     |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| Unauthenticated access to the API from the internet    | Global `JwtAuthGuard`; a route is public only with an explicit `@Public()`                                     |
| Password brute force                                   | bcrypt hashing, 10 requests/minute per IP on sensitive `/auth/*` routes                                        |
| Access-token theft from browser storage                | Access token kept in memory only; never in `localStorage` ([ADR 0002](./adr/0002-in-memory-access-token.md))   |
| Refresh-token theft from the database                  | Refresh tokens stored hashed, with expiry, rotation on use and revocation                                      |
| Session persisting after a compromise                  | `users.token_version` invalidates every issued token at once                                                   |
| Second-factor bypass or replay                         | TOTP secrets encrypted at rest, `totp_last_used_step` blocks replay within a window                            |
| XSS                                                    | Strict CSP, no `dangerouslySetInnerHTML`, React escaping                                                       |
| Clickjacking                                           | `X-Frame-Options: SAMEORIGIN`, CSP `frame-ancestors 'self'`                                                    |
| SQL injection                                          | Prisma everywhere; the few raw queries use parameterised `$queryRaw` tagged templates                          |
| Oversized request bodies                               | 1 MB default body limit, 100 MB only on the two import routes                                                  |
| Rate-limit evasion through a spoofed `X-Forwarded-For` | The header is trusted only when `TRUST_PROXY=true`, documented as valid only behind a proxy that overwrites it |
| Secret leaking into logs                               | Outbound HTTP errors go through `describeHttpError`; URLs and query strings are never logged                   |
| Vulnerable dependencies                                | `pnpm audit` and `pnpm audit:overrides` in CI, image scanning of both images, Dependabot                       |

**Out of scope, by design**

- **Multi-user isolation.** There is one account (`users.id = 1`) and one settings row. No ownership
  column exists, and no permission model is implemented.
- **Horizontal scaling and its consequences.** One process owns the refresh lock and the scheduler;
  running two would double-crawl, not corrupt data, but nothing defends against it.
- **TLS.** The stack speaks plain HTTP inside the Docker network. Terminating TLS is the front
  proxy's job (§5).
- **Protecting a user from themselves.** `AUTH_ENABLED=false` genuinely disables authentication; it
  is guarded, not forbidden.
- **The YouTube embed.** Playback runs in a YouTube iframe from `https://www.youtube.com`, under
  Google's code and their tracking, not ours.

## 2. Authentication and sessions

- **One account**, created on first run through `/setup`. Password hashed with bcrypt.
- **Access token**: JWT, `JWT_EXPIRY` (default 15 min), returned in the JSON body and held in memory
  by the SPA. Sent as `Authorization: Bearer`.
- **Refresh token**: opaque, hashed in `refresh_tokens`, carried by an `httpOnly` cookie scoped to
  `REFRESH_COOKIE_PATH` (`/api/auth` in Docker), lifetime `JWT_REFRESH_EXPIRY` (default 30 days).
  Rotated on every use; the previous value is revoked.
- **Global invalidation**: `users.token_version` is embedded in the JWT payload and re-checked, so
  bumping it kills every outstanding access token immediately.
- **2FA (TOTP)**: optional, with recovery codes. The secret is encrypted at rest with
  `TOTP_ENCRYPTION_KEY`; `totp_last_used_step` prevents replaying a code inside its window. Emergency
  reset through `TOTP_RESET` is one-shot and audited in the logs — see the
  [runbook](./runbook.md#5-emergency-2fa-reset-totp_reset).
- **WebSocket**: the Socket.IO handshake requires the same access token, re-checks `token_version`
  against the database, and schedules its own disconnect at token expiry. An expired session cannot
  keep a socket open.

`AUTH_ENABLED=false` disables all of this for a trusted-LAN deployment. In production the process
**refuses to start** unless the operator also sets `ALLOW_INSECURE_NO_AUTH=true`, and a warning is
logged on every boot. Bind such an instance to `127.0.0.1` only.

## 3. Rate limiting

`@fastify/rate-limit`, configured in `apps/api/src/main.ts`, one-minute window:

| Scope                                          | Limit | Key                |
| ---------------------------------------------- | ----- | ------------------ |
| Login, setup, account changes, all TOTP routes | 10    | `auth:<path>:<ip>` |
| `/auth/refresh`                                | 60    | `refresh:<ip>`     |
| Everything else                                | 300   | `<ip>`             |

The strict routes are keyed _per path_, so exhausting the login budget does not also lock out the
TOTP verification route.

The client IP comes from `X-Forwarded-For` only when `TRUST_PROXY=true`. That is correct behind the
bundled nginx, which **overwrites** the header. Behind a proxy that appends to it, or when the API is
exposed directly, `TRUST_PROXY=true` lets a client rotate the rate-limit key at will — set it to
`false` in those deployments.

## 4. Secrets

| Secret                                           | Where it lives                          | Rotation impact                                                   |
| ------------------------------------------------ | --------------------------------------- | ----------------------------------------------------------------- |
| `JWT_SECRET`                                     | `.env.docker` / `.env.dev`, >= 32 chars | Every session logged out                                          |
| `TOTP_ENCRYPTION_KEY`                            | idem, >= 32 chars                       | **Existing 2FA secrets become undecryptable** — disable 2FA first |
| `POSTGRES_PASSWORD`                              | idem                                    | Must be changed in the database at the same time                  |
| `GOOGLE_API_KEY`                                 | idem, optional                          | None; the key is not persisted                                    |
| Password hash, TOTP secret, refresh-token hashes | PostgreSQL                              | —                                                                 |

Rules:

- No secret is ever hard-coded. `env.schema.ts` enforces the length constraints at startup and
  refuses to boot on a weak value.
- `.env.dev` and `.env.docker` are git-ignored; only `.env.*.example` is versioned.
- Generated secrets come from `openssl rand -hex 32` in `scripts/docker-up.sh` and
  `scripts/ensure-dev-env.sh`.
- **Backups contain the database and the environment file in clear text.** The scripts create them
  `700`/`600`; preserve that wherever they are copied.
- The full rotation procedures are in the [runbook](./runbook.md#4-secret-rotation).

## 5. Network posture and TLS

Only the `web` container publishes a port. The API and PostgreSQL are reachable solely from inside
`rsstube_network`. `api`, `web` and `migrate` run with a read-only root filesystem and `tmpfs`
mounts, and every service has CPU and memory limits.

**TLS is not this stack's job.** nginx serves plain HTTP and deliberately emits no
`Strict-Transport-Security`, and it strips the one helmet sets on proxied API responses
(`proxy-hide-headers.conf`). Reason: HSTS pins a domain — and possibly all its subdomains — for a
year, and only the TLS-terminating layer knows whether that is safe for the deployment. A single
`/api/` call must not make that decision for the operator.

Consequence worth stating explicitly: `Cross-Origin-Opener-Policy` only takes effect in a secure
context. Over plain HTTP the browser ignores it. Serving the app over HTTPS is what turns it on.

## 6. HTTP security headers

`apps/web/security-headers.conf` is the **source of truth**, and it is included on every `location`
that serves content:

| Header                         | Value                                      |
| ------------------------------ | ------------------------------------------ |
| `X-Frame-Options`              | `SAMEORIGIN`                               |
| `X-Content-Type-Options`       | `nosniff`                                  |
| `Referrer-Policy`              | `strict-origin-when-cross-origin`          |
| `Permissions-Policy`           | `camera=(), microphone=(), geolocation=()` |
| `Cross-Origin-Opener-Policy`   | `same-origin`                              |
| `Cross-Origin-Resource-Policy` | `same-origin`                              |
| `Content-Security-Policy`      | see below                                  |

CSP: `default-src 'self'`, `base-uri 'self'`, `object-src 'none'`, `frame-ancestors 'self'`,
`script-src 'self' https://www.youtube.com`, `style-src 'self' 'unsafe-inline'`, `img-src 'self'
data:` plus the YouTube and Google thumbnail/avatar hosts, `frame-src https://www.youtube.com`,
`connect-src 'self'`, `font-src 'self' data:`.

`style-src` keeps `'unsafe-inline'` on purpose: React writes runtime-derived values through the
`style` attribute — per-video dominant colours sampled from a canvas, measured card and timecode
widths, progress percentages. Those values cannot be enumerated at build time, so no hash allowlist
is possible, and nonces do not apply to style attributes at all. The justification is written next to
the directive itself in `security-headers.conf`.

`proxy-hide-headers.conf` mirrors that list and is included on every proxied `location`. nginx
`add_header` **appends** rather than replaces, so a header sent by both helmet and nginx would leave
the stack twice — and a multi-valued COOP or CORP is an invalid structured header, silently treated
as absent. Hiding a header the upstream never sends is a no-op, which is why the mirror is safe to
keep complete.

**Any change to one of these two files must be reflected in the other and in
`apps/web/src/config/nginx-headers.spec.ts` — the test derives the mirror from the `add_header` list
precisely to stop them drifting.** Never widen the CSP to work around a bug: fix the source of the
inline instead.

The OpenAPI UI is not exposed: nginx returns 404 for `/api/docs` and `/api/docs/`.

## 7. Application-level protections

- **Input validation**: every request body and query is parsed by a shared Zod schema through
  `ZodValidationPipe`. Unvalidated input does not reach a service.
- **Errors**: `GlobalExceptionFilter` normalises responses; internal details and stack traces are not
  returned to the client.
- **Raw SQL**: limited to full-text search, statistics, history and a few aggregates. All of it uses
  parameterised `$queryRaw` tagged templates. Search input is additionally stripped to
  alphanumerics before being turned into a `tsquery`
  ([ADR 0003](./adr/0003-raw-sql-full-text-search.md)).
- **Outbound calls**: RSS and YouTube Data API requests go through a circuit breaker
  (`common/resilience/`), with bounded concurrency and a delay between metadata calls.
- **Log redaction**: `describeHttpError` (`apps/api/src/lib/error-redaction.ts`) reduces an axios
  error to its status and error code. Logging a raw axios error is forbidden by
  [CONTRIBUTING.md](../CONTRIBUTING.md#code-style) — its URL can carry `GOOGLE_API_KEY`.
- **External links**: always `rel="noopener noreferrer"`.

## 8. Supply chain

- `pnpm.overrides` pins patched versions of transitive dependencies; `pnpm audit:overrides` verifies
  the list has not gone stale, and it runs in CI.
- The `audit` job runs `pnpm audit`; `image-scan` scans the built api and web images.
- The `coverage` job enforces the api thresholds and reports web threshold failures without blocking
  the pipeline.
- The PostgreSQL image is pinned by digest, not by tag.
- Dependabot is configured in `.github/dependabot.yml`.
- The `CI gate` job aggregates `lint`, `test`, `coverage`, `build`, `audit`, `integration` and
  `image-scan`, and is the required status check.

## 9. Repository controls

`.github/CODEOWNERS` makes `@tblt-gr` the owner of the whole repository. `main` is never pushed to
directly; a versioned `pre-push` hook enforces that locally, and the intended server-side ruleset is
versioned in `.github/rulesets/main.json` waiting for a plan that supports it. The limits of that
arrangement — a client-side hook is bypassable with `--no-verify` — are documented in
[CONTRIBUTING.md](../CONTRIBUTING.md#branch-protection).
