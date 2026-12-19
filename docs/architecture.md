# Architecture

RssTube is a **single-user, single-instance** YouTube reader. It subscribes to public channel RSS
feeds, stores the resulting videos in PostgreSQL, and serves a React SPA that plays them through the
YouTube embed player. There is no Google account, no multi-tenancy and no horizontal scaling.

This document covers the shape of the system and why it has that shape. Dependency versions are read
from the `package.json` files, environment variables from
[`configuration.md`](configuration.md) and `apps/api/src/config/env.schema.ts`, repository layout
and conventions from [`CONTRIBUTING.md`](../CONTRIBUTING.md#repository-layout), and the design system
from [`design.md`](design.md).

## 1. Runtime topology

```mermaid
flowchart LR
    browser["Browser (SPA + PWA)"]
    subgraph docker["Docker network rsstube_network"]
        web["web — nginx :8080<br/>static build + reverse proxy"]
        api["api — NestJS / Fastify :3000<br/>not published"]
        migrate["migrate — prisma migrate deploy<br/>one-shot"]
        pg[("postgres :5432<br/>not published")]
        backup["backup — pg_dump loop"]
    end
    yt["YouTube<br/>RSS feeds · Data API v3 · embed player"]

    browser -->|"/ static"| web
    browser -->|"/api, /socket.io"| web
    web --> api
    migrate --> pg
    api --> pg
    backup --> pg
    api -->|"outbound only"| yt
    browser -->|"iframe"| yt
```

Only the `web` container publishes a port. The API and the database are reachable solely from inside
the Docker network, which is why the API can afford to speak plain HTTP and to trust
`X-Forwarded-For` from the bundled nginx.

`migrate` is a one-shot service: it applies `prisma migrate deploy` and exits, and `api` waits for it
to complete successfully. Schema changes are therefore never a side effect of an API start, and two
API replicas could never race on the same migration.

## 2. Backend shape

A **modular monolith**: one NestJS process, 15 feature modules, one database.
See [ADR 0001](./adr/0001-modular-monolith.md).

```
main.ts            bootstrap: helmet · rate limit · cookies · CORS · request id · OpenAPI
 └─ AppModule      config (Zod-validated) · pino logger · scheduler · Prisma
     ├─ JwtAuthGuard registered as APP_GUARD — every route is private unless @Public()
     ├─ 15 feature modules (below)
     └─ EventsGateway (Socket.IO) — progress events, JWT-authenticated
```

Each module follows `*.module.ts` + `*.controller.ts` + `*.service.ts`; `youtube` and `cleanup`
expose no controller.

| Module            | Route root                             | Responsibility                                                          |
| ----------------- | -------------------------------------- | ----------------------------------------------------------------------- |
| `auth`            | `/auth`                                | First-run setup, login, refresh, logout, account, TOTP + recovery codes |
| `categories`      | `/categories`                          | Category CRUD, ordering, mute, channel membership                       |
| `channels`        | `/channels`                            | Channel CRUD, subscription, URL resolution, metadata, pagination        |
| `channel-filters` | `/channels/:channelId/filters`         | Per-channel whitelist/blacklist filters                                 |
| `global-filters`  | `/global-filters`                      | Filters applied to every channel                                        |
| `feed`            | `/feed`                                | RSS refresh, scheduling, realtime progress                              |
| `videos`          | `/videos`                              | Read, count, hide, progress, suggestions, search                        |
| `markers`         | `/videos/:videoId/markers`, `/markers` | Per-video markers and global list                                       |
| `playlists`       | `/playlists`                           | Playlists, Watch Later, Likes, item ordering                            |
| `history`         | `/history`                             | Watch history, sessions, purge                                          |
| `stats`           | `/stats`                               | Watch statistics (aggregated SQL)                                       |
| `settings`        | `/settings`                            | Application settings (singleton row)                                    |
| `data`            | `/data`                                | Import/export, streamed import (100 MB body limit)                      |
| `cleanup`         | —                                      | Scheduled purge (`feedPeriodDays` retention, auto-delete)               |
| `youtube`         | —                                      | Metadata enrichment through YouTube Data API v3                         |

`/health` is served by `health.controller.ts`, outside the module tree. Cross-cutting pieces live in
`common/`: the validation pipe (Zod), the global exception filter, the bounded-batch helper, the
circuit breaker used for outbound calls, and the `tsquery` builder used by search.

## 3. Feed refresh flow

The refresh loop is the core of the application.

```mermaid
sequenceDiagram
    participant Sched as SchedulerRegistry
    participant Feed as FeedService
    participant Rss as RssService
    participant DB as PostgreSQL
    participant Ws as EventsGateway
    participant Web as Browser

    Sched->>Feed: every Settings.refreshIntervalMinutes
    Feed->>Feed: skip if a refresh is already running
    Feed->>DB: load unmuted channels + enabled channel and global filters
    loop per channel, p-limit(RSS_CONCURRENCY)
        Feed->>Feed: skip if fetched < 30 min ago (unless force)
        Feed->>Rss: GET the channel RSS feed
        Rss-->>Feed: parsed entries
        Feed->>Feed: apply enabled channel filters, then enabled global filters
        Feed->>DB: upsert new videos, update lastFetchedAt
        Feed->>Ws: refresh:progress { current, total }
        Ws-->>Web: socket event
    end
    Feed->>Ws: refresh:complete { newVideos }
    Ws-->>Web: socket event
```

Three properties matter here:

- **One refresh at a time.** `refreshInProgress` guards re-entry, so a manual refresh during a
  scheduled one is a no-op rather than a duplicate crawl.
- **Deliberately low concurrency.** `RSS_CONCURRENCY` defaults to `1`. YouTube throttles aggressive
  RSS polling, and a single-user instance has no reason to hurry. The same reasoning gives
  `CHANNEL_METADATA_CONCURRENCY=1` with a 1 s delay between metadata calls.
- **A 30-minute per-channel floor.** `lastFetchedAt` prevents re-fetching the same feed when the
  refresh interval is set lower, independently of the schedule.

Metadata that RSS does not carry — duration, view count, description — is filled in by the `youtube`
module through the YouTube Data API v3 when `GOOGLE_API_KEY` is set. It is optional: without a key
the app works, with less metadata.

### Realtime events

`EventsGateway` broadcasts to every connected client — there are no rooms, because there is one user.
The handshake carries the access token, `token_version` is re-checked against the database, and the
socket disconnects itself when the token expires.

| Event                        | Payload                          |
| ---------------------------- | -------------------------------- |
| `refresh:progress`           | `{ current, total }`             |
| `refresh:complete`           | `{ newVideos }`                  |
| `channels:metadata-progress` | `{ current, total, name }`       |
| `channels:metadata-complete` | `{ updated, failed, cancelled }` |
| `videos:metadata-progress`   | `{ current, total, title }`      |
| `videos:metadata-complete`   | `{ updated, failed, cancelled }` |

The client reacts by invalidating query keys; it never polls.

## 4. Authentication flow

Single account (`users.id = 1`), created on first run through `/setup`.

```mermaid
sequenceDiagram
    participant Web as Browser
    participant Api as API
    participant DB as PostgreSQL

    Web->>Api: POST /auth/login (username, password, TOTP if enabled)
    Api->>DB: verify bcrypt hash, TOTP step, recovery code
    Api-->>Web: access token (JSON body) + refresh token (httpOnly cookie)
    Note over Web: access token kept in memory only (Zustand)
    Web->>Api: requests with Authorization: Bearer
    Api-->>Web: 401 once the access token expires
    Web->>Api: POST /auth/refresh (cookie)
    Api->>DB: match token hash, check expiry/revocation, rotate
    Api-->>Web: new access token + rotated cookie
```

- The access token never touches `localStorage` — see
  [ADR 0002](./adr/0002-in-memory-access-token.md). A page reload silently re-obtains one from the
  refresh cookie.
- Refresh tokens are stored hashed, rotated on every use, and revocable individually.
- `users.tokenVersion` is embedded in the JWT payload; bumping it invalidates every outstanding
  access token at once (password change, global logout).
- The WebSocket handshake reuses the same access token and re-checks `tokenVersion` against the
  database, then schedules its own disconnect at token expiry.
- TOTP secrets are encrypted at rest with `TOTP_ENCRYPTION_KEY`; `totpLastUsedStep` blocks replay of
  a code within its window.

`AUTH_ENABLED=false` exists for a trusted LAN deployment. In production it is refused unless the
operator also sets `ALLOW_INSECURE_NO_AUTH=true`, so it can never be reached by accident.

## 5. Frontend shape

```
main.tsx → App.tsx
  AuthProvider          resolves auth status, owns the token provider given to lib/api.ts
  BrowserRouter
    /login /logout /setup        outside the app shell
    AppShell                     header · sidebar · mobile bottom nav · player · toasts
      / /watch /subscriptions /playlists /history /statistics /markers /channel/:id /settings
```

State is split along one rule: **TanStack Query owns everything the server knows, Zustand owns
everything only the browser knows.** Server data is never mirrored into a Zustand store; client
concerns — player queue, dark/light mode, toasts, refresh progress, the in-memory access token — never
live in the query cache.

One exception: the colour theme and custom accent (`Settings.themePalette`, `Settings.accentColor`)
are persisted server-side so they follow the user across devices, but `theme-store.ts` holds the
applied copy. It has to paint the page before React mounts and before any request returns, so it
restores the last applied appearance from `localStorage` (`rsstube_appearance`), then takes the
server value once per session from the first `/settings` response, and again after a settings
import or reset. Changes made in the settings page are applied to the store first, then saved.

The counts in the feed category bar are computed by the API: per category by `/categories`, and for
the _All_ chip by `/videos/count`, which counts each video once even when its channel sits in several
categories and leaves out videos that have no linked channel, even though the feed still lists them.
Both are cached under the same category query key, so one invalidation refreshes them
together.

Realtime updates arrive over Socket.IO and invalidate query keys. The app never polls.

The API client is a small `fetch` wrapper rather than a library: it needs exactly one non-trivial
behaviour, a single automatic retry after refreshing the access token on `401`, and that is easier to
own than to configure.

## 6. Data model

Thirteen models, defined in `apps/api/prisma/schema.prisma`. Code is `camelCase`, the database is
`snake_case` through `@map()`, tables through `@@map("plural")`.

| Model             | Table                | Holds                                                                                  |
| ----------------- | -------------------- | -------------------------------------------------------------------------------------- |
| `Category`        | `categories`         | Channel categories (`position`, `muted`)                                               |
| `Channel`         | `channels`           | Channels (generated `nameSort`, avatar/banner, shorts and live flags, `lastFetchedAt`) |
| `ChannelCategory` | `channel_categories` | Channel ↔ category join table                                                          |
| `ChannelFilter`   | `channel_filters`    | Per-channel filter (`field`, `mode`, `expressions[]`, `isEnabled`)                     |
| `GlobalFilter`    | `global_filters`     | Filter applied to every channel (`field`, `expressions[]`, `isEnabled`)                |
| `Video`           | `videos`             | Videos + generated `search_vector` (tsvector, GIN index)                               |
| `Marker`          | `markers`            | Timestamped markers on a video                                                         |
| `Playlist`        | `playlists`          | Playlists (unique `slug`, `type`, thumbnail)                                           |
| `PlaylistItem`    | `playlist_items`     | Playlist ↔ video association with `position`                                           |
| `Settings`        | `settings`           | Application settings, singleton row `id = 1`                                           |
| `WatchSession`    | `watch_sessions`     | Watch sessions (heartbeat, watched duration, completion state)                         |
| `User`            | `users`              | Single account `id = 1`, password, TOTP, `tokenVersion`                                |
| `RefreshToken`    | `refresh_tokens`     | Hashed refresh tokens, expiry and revocation                                           |

Enums: `FilterField` (`TITLE`, `DESCRIPTION`), `FilterMode` (`WHITELIST`, `BLACKLIST`),
`PlaylistType` (`DEFAULT`, `WATCH_LATER`, `LIKES`), `CompletionState` (`IN_PROGRESS`, `COMPLETED`,
`INTERRUPTED`).

Deletes cascade everywhere except two edges, both `SetNull`: `Video.channel` and
`Playlist.thumbnailVideo`.

### Why it is shaped this way

`Channel` and `Category` are many-to-many through `ChannelCategory`. A `Video` belongs to a channel
with `onDelete: SetNull` and carries denormalised channel name, YouTube id and avatar, so removing a
channel never destroys watch history. Playback state is split in two on purpose: `Video` carries the
current state (`savedPosition`, `watchedAt`, `duration`) denormalised onto the row every feed query
already reads, while `WatchSession` records what actually happened (start, heartbeat, watched
duration, completion state) and feeds `/stats` and `/history` — see
[ADR 0005](./adr/0005-playback-position-on-video.md).
Filters exist at two levels, `ChannelFilter` and `GlobalFilter`, both applied at insert time during
refresh. Both persist `isEnabled`: only enabled filters take part in ingestion (refreshes and the
initial import on subscription), and toggling one never changes videos already stored. `Settings` is a
singleton row, not an environment file, because these values are edited from the UI.

## 7. Search

Full-text search runs on a generated `tsvector` column with a GIN index, queried in raw SQL because
Prisma cannot express weighted `tsvector` or `ts_rank` — see
[ADR 0003](./adr/0003-raw-sql-full-text-search.md). Titles are weighted above descriptions, and the
last term of a query is turned into a prefix match so search feels live as the user types.

## 8. Constraints this architecture accepts

- **Single instance.** The RSS scheduler, the in-process refresh lock and the Socket.IO broadcast all
  assume one process. Running two API containers would double-crawl and desynchronise progress
  events.
- **Single user.** `users.id = 1`, a singleton `settings` row, no ownership column anywhere.
- **YouTube-dependent.** Playback is the YouTube iframe embed; metadata beyond RSS needs a Google API
  key. The app degrades but does not break without one.
- **Ported, not designed from scratch.** The UI reproduces a legacy application that no longer exists
  in this repository; the current code is now the reference — see
  [ADR 0004](./adr/0004-end-of-the-legacy-port.md).
