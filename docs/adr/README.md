# Architecture Decision Records

Short records of the structural decisions this codebase rests on: the context that forced a choice,
the choice, and what it costs.

An ADR is written when a decision is hard to reverse, or when a reader would otherwise be tempted to
"fix" something that is deliberate. It is not written for routine implementation choices.

Format: context / decision / consequences. Keep them short — a page at most. An ADR is never edited
to reflect a change of mind: it is superseded by a new one, and the old one is marked as such.

| ADR                                          | Title                                                       | Status   |
| -------------------------------------------- | ----------------------------------------------------------- | -------- |
| [0001](./0001-modular-monolith.md)           | Modular monolith over microservices                         | Accepted |
| [0002](./0002-in-memory-access-token.md)     | Access token in memory, refresh token in an httpOnly cookie | Accepted |
| [0003](./0003-raw-sql-full-text-search.md)   | Raw SQL for full-text search                                | Accepted |
| [0004](./0004-end-of-the-legacy-port.md)     | End of the legacy port — the code is the reference          | Accepted |
| [0005](./0005-playback-position-on-video.md) | Playback position lives on `Video`, not a separate table    | Accepted |
