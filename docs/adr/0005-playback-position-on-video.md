# ADR 0005 — Playback position lives on `Video`, not in a separate table

**Status**: Accepted

## Context

Two things about a watched video have to be persisted, and they are not the same thing:

- **Where to resume.** One value per video, overwritten constantly, read on every feed render to
  draw the progress bar on a thumbnail and read once more when the player opens.
- **What actually happened.** An append-only record of viewing — when a session started, how long
  it really ran, whether it completed — which `/stats` and `/history` aggregate over.

The second belongs in its own table, and has one: `WatchSession`. The first was implemented twice.

`videos.saved_position` and `videos.watched_at` exist since the initial migration
(`20260301000000_init`). Two months later, `20260509000001_add_video_progress_table` introduced a
`VideoProgress` model — one row per video, holding `position`, `duration`, `watched_at`, plus
`created_at` and `updated_at` — intended as a richer canonical home for the resume point.

The readers were never moved. `VideoProgress` ended up with exactly one writer and no reader at all:
the feed, the mapper, suggestions, statistics, history and the player all kept reading
`Video.savedPosition`. Code review of the introducing PR spotted the divergence risk and wrapped both
writes in a `$transaction` sharing a single `watchedAt` value, which made the dual-write consistent
and made the dead table permanent.

The duplication was never load-bearing, and it was actively misleading:

- The export dump carries `Video.savedPosition` / `Video.watchedAt`; `video_progress` was never part
  of `AppDump`, so a backup-and-restore cycle produced a database where the "atomic" invariant was
  already broken.
- The import summary counter named `videoProgress.upserted` incremented on `video.update` calls and
  never touched the table.
- The import data type named `watchSessionsAndProgress` cleared `watch_sessions` only.

## Decision

The resume point lives on `Video`, denormalised alongside the row that every list query already
reads. `VideoProgress` is removed — model, table and dual-write.

- `Video.savedPosition` is the position to seek to, `Video.watchedAt` marks completion, and
  `Video.duration` holds the runtime (from YouTube metadata, refreshed by the player when it reports
  a better value).
- `PATCH /videos/:id/position` writes those three fields on `Video` and nothing else.
- `WatchSession` remains the history: one row per viewing, heartbeat-updated, never overwritten.
- The import counter is `videosUpdated`, which is what it has always measured.

Keeping the position on `Video` is a deliberate denormalisation. The feed reads it for every card in
a page; a separate table would mean a join on the hottest query in the application, to store one
integer that is already the same cardinality as the row it hangs off.

## Consequences

**We get** one place to write the resume point, one place to read it, and no invariant to maintain
between two tables. Deleting a video takes its position with it through the existing row.

**We lose** nothing that was read. `position`, `duration` and `watched_at` were written to both
tables in the same transaction; only `video_progress.created_at` / `updated_at` were unique to the
dropped table, and no query ever selected them.

**We accept** that "when did progress last change" is not recorded. If that is ever needed, it is a
column on `videos`, not a table — and `WatchSession.lastHeartbeatAt` already answers the version of
the question that `/history` cares about.

**Consequence for contributors**: do not reintroduce a per-video progress table. If the resume point
needs more fields, add them to `videos`. If the need is historical rather than current-state, it is a
`WatchSession` concern.
