CREATE INDEX CONCURRENTLY IF NOT EXISTS videos_fts_idx
ON videos
USING gin(
  (
    setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(description, '')), 'B')
  )
);
