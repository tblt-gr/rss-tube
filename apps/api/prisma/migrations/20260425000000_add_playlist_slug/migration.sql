CREATE EXTENSION IF NOT EXISTS unaccent;

ALTER TYPE "PlaylistType" ADD VALUE 'LIKES';

ALTER TABLE "playlists" ADD COLUMN "slug" VARCHAR(255);

UPDATE "playlists" SET "slug" = 'wl' WHERE "type" = 'WATCH_LATER';

UPDATE "playlists"
SET "slug" = regexp_replace(
  regexp_replace(
    lower(unaccent(name)),
    '[^a-z0-9]+', '-', 'g'),
  '^-+|-+$', '', 'g')
WHERE "type" = 'DEFAULT';

ALTER TABLE "playlists" ALTER COLUMN "slug" SET NOT NULL;

CREATE UNIQUE INDEX "playlists_slug_key" ON "playlists"("slug");
