# ADR 0003 — Raw SQL for full-text search

**Status**: Accepted

## Context

Video search has to match on title and description, rank titles above descriptions, stay responsive
as the corpus grows, and behave like live search — the term being typed should match as a prefix.

Prisma offers none of that. Its `contains` filter compiles to `ILIKE '%term%'`, which cannot use an
index and degrades linearly with the number of rows. Its `search` mode wraps
`to_tsquery` but exposes no control over weighting, no `ts_rank`, and cannot address a generated
`tsvector` column at all — Prisma has no `tsvector` type and represents the column as
`Unsupported("tsvector")`.

## Decision

Do full-text search in PostgreSQL directly, through parameterised `$queryRaw` tagged templates.

- `videos.search_vector` is a **generated column** (migration `20260503000001`):
  `setweight(to_tsvector('simple', title), 'A') || setweight(to_tsvector('simple', description), 'B')`,
  backed by a GIN index (`videos_search_vector_gin`). PostgreSQL maintains it on write; no
  application code populates it.
- Queries match with `search_vector @@ to_tsquery('simple', $1)` and order by
  `ts_rank(search_vector, to_tsquery('simple', $1))`, so title hits outrank description hits.
- `common/search/ts-query.ts` builds the `tsquery`: input is split on whitespace, each term is
  stripped to alphanumerics (Latin-1 supplement and Latin Extended-A included, so accented queries
  work), terms are joined with `&`, and the **last** term gets a `:*` prefix marker.
- The `simple` dictionary is used rather than a language-specific one: content is multilingual and
  stemming in the wrong language is worse than no stemming.

## Consequences

**We get** index-backed search that stays fast as the corpus grows, meaningful ranking, and
prefix matching that makes search feel live.

**We accept** raw SQL in `videos.service.ts` and `suggestions.service.ts`, outside Prisma's type
safety. A schema change to `videos` can break these queries without a compile error — integration
tests against a real PostgreSQL (Testcontainers) are what catches that.

**We accept** that `search_vector` is invisible to Prisma. It cannot be selected through the client,
and any migration touching it must be written by hand.

**Injection is handled, not hoped for.** Two independent layers: `$queryRaw` tagged templates
parameterise every interpolation, and `buildPrefixTsQuery` strips every character that is not
alphanumeric before the string ever reaches `to_tsquery` — so a malformed query cannot even raise a
`tsquery` syntax error, let alone inject.

**Consequence for contributors**: raw SQL is confined to search, statistics, history and a few
aggregates. Anywhere else, use Prisma — the exception exists because Prisma genuinely cannot express
this, not because SQL is faster to write.
