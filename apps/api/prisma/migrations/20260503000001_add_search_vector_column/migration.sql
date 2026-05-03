ALTER TABLE videos
  ADD COLUMN search_vector tsvector
  GENERATED ALWAYS AS (
    setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(description, '')), 'B')
  ) STORED;

CREATE INDEX videos_search_vector_gin ON videos USING gin(search_vector);

DROP INDEX IF EXISTS videos_fts_idx;
