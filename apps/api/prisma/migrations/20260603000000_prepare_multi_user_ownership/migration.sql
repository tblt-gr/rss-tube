CREATE TABLE "users" (
  "id" SERIAL PRIMARY KEY,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO "users" ("id")
VALUES (1)
ON CONFLICT ("id") DO NOTHING;

SELECT setval(pg_get_serial_sequence('"users"', 'id'), GREATEST((SELECT MAX("id") FROM "users"), 1), true);

ALTER TABLE "categories" ADD COLUMN "user_id" INTEGER;
ALTER TABLE "channels" ADD COLUMN "user_id" INTEGER;
ALTER TABLE "global_filters" ADD COLUMN "user_id" INTEGER;
ALTER TABLE "markers" ADD COLUMN "user_id" INTEGER;
ALTER TABLE "playlists" ADD COLUMN "user_id" INTEGER;
ALTER TABLE "settings" ADD COLUMN "user_id" INTEGER;
ALTER TABLE "video_progress" ADD COLUMN "user_id" INTEGER;
ALTER TABLE "video_progress" ADD COLUMN "is_hidden" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "video_progress" ALTER COLUMN "position" DROP NOT NULL;

UPDATE "categories" SET "user_id" = 1 WHERE "user_id" IS NULL;
UPDATE "channels" SET "user_id" = 1 WHERE "user_id" IS NULL;
UPDATE "global_filters" SET "user_id" = 1 WHERE "user_id" IS NULL;
UPDATE "markers" SET "user_id" = 1 WHERE "user_id" IS NULL;
UPDATE "playlists" SET "user_id" = 1 WHERE "user_id" IS NULL;
UPDATE "settings" SET "user_id" = 1 WHERE "user_id" IS NULL;
UPDATE "video_progress" SET "user_id" = 1 WHERE "user_id" IS NULL;

INSERT INTO "video_progress" ("user_id", "video_id", "position", "duration", "is_hidden", "watched_at", "created_at", "updated_at")
SELECT
  1,
  "id",
  "saved_position",
  "duration",
  "is_hidden",
  "watched_at",
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "videos"
WHERE "saved_position" IS NOT NULL
  OR "watched_at" IS NOT NULL
  OR "is_hidden" = true
ON CONFLICT ("video_id") DO UPDATE SET
  "user_id" = 1,
  "position" = COALESCE(EXCLUDED."position", "video_progress"."position"),
  "duration" = COALESCE("video_progress"."duration", EXCLUDED."duration"),
  "is_hidden" = "video_progress"."is_hidden" OR EXCLUDED."is_hidden",
  "watched_at" = COALESCE("video_progress"."watched_at", EXCLUDED."watched_at"),
  "updated_at" = CURRENT_TIMESTAMP;

ALTER TABLE "categories" ALTER COLUMN "user_id" SET NOT NULL;
ALTER TABLE "categories" ALTER COLUMN "user_id" SET DEFAULT 1;
ALTER TABLE "channels" ALTER COLUMN "user_id" SET NOT NULL;
ALTER TABLE "channels" ALTER COLUMN "user_id" SET DEFAULT 1;
ALTER TABLE "global_filters" ALTER COLUMN "user_id" SET NOT NULL;
ALTER TABLE "global_filters" ALTER COLUMN "user_id" SET DEFAULT 1;
ALTER TABLE "markers" ALTER COLUMN "user_id" SET NOT NULL;
ALTER TABLE "markers" ALTER COLUMN "user_id" SET DEFAULT 1;
ALTER TABLE "playlists" ALTER COLUMN "user_id" SET NOT NULL;
ALTER TABLE "playlists" ALTER COLUMN "user_id" SET DEFAULT 1;
ALTER TABLE "settings" ALTER COLUMN "user_id" SET NOT NULL;
ALTER TABLE "settings" ALTER COLUMN "user_id" SET DEFAULT 1;
CREATE SEQUENCE IF NOT EXISTS "settings_id_seq";
SELECT setval('"settings_id_seq"', GREATEST((SELECT COALESCE(MAX("id"), 1) FROM "settings"), 1), true);
ALTER TABLE "settings" ALTER COLUMN "id" SET DEFAULT nextval('"settings_id_seq"');
ALTER SEQUENCE "settings_id_seq" OWNED BY "settings"."id";
ALTER TABLE "video_progress" ALTER COLUMN "user_id" SET NOT NULL;
ALTER TABLE "video_progress" ALTER COLUMN "user_id" SET DEFAULT 1;

ALTER TABLE "categories" DROP CONSTRAINT IF EXISTS "categories_name_key";
ALTER TABLE "channels" DROP CONSTRAINT IF EXISTS "channels_youtube_id_key";
ALTER TABLE "playlists" DROP CONSTRAINT IF EXISTS "playlists_name_key";
ALTER TABLE "playlists" DROP CONSTRAINT IF EXISTS "playlists_slug_key";
ALTER TABLE "video_progress" DROP CONSTRAINT IF EXISTS "video_progress_video_id_key";

DROP INDEX IF EXISTS "videos_is_hidden_idx";
DROP INDEX IF EXISTS "videos_watched_at_idx";
DROP INDEX IF EXISTS "videos_is_hidden_is_short_is_live_published_at_idx";
DROP INDEX IF EXISTS "markers_video_id_position_idx";

ALTER TABLE "videos" DROP COLUMN "is_hidden";
ALTER TABLE "videos" DROP COLUMN "watched_at";
ALTER TABLE "videos" DROP COLUMN "saved_position";

CREATE UNIQUE INDEX "categories_user_id_name_key" ON "categories"("user_id", "name");
CREATE INDEX "categories_user_id_idx" ON "categories"("user_id");
CREATE UNIQUE INDEX "channels_user_id_youtube_id_key" ON "channels"("user_id", "youtube_id");
CREATE INDEX "channels_user_id_idx" ON "channels"("user_id");
CREATE INDEX "global_filters_user_id_idx" ON "global_filters"("user_id");
CREATE INDEX "markers_user_id_video_id_position_idx" ON "markers"("user_id", "video_id", "position");
CREATE INDEX "markers_video_id_idx" ON "markers"("video_id");
CREATE UNIQUE INDEX "playlists_user_id_name_key" ON "playlists"("user_id", "name");
CREATE UNIQUE INDEX "playlists_user_id_slug_key" ON "playlists"("user_id", "slug");
CREATE INDEX "playlists_user_id_idx" ON "playlists"("user_id");
CREATE UNIQUE INDEX "settings_user_id_key" ON "settings"("user_id");
CREATE UNIQUE INDEX "video_progress_user_id_video_id_key" ON "video_progress"("user_id", "video_id");
CREATE INDEX "video_progress_user_id_idx" ON "video_progress"("user_id");
CREATE INDEX "video_progress_video_id_idx" ON "video_progress"("video_id");
CREATE INDEX "videos_is_short_is_live_published_at_idx" ON "videos"("is_short", "is_live", "published_at");

ALTER TABLE "categories" ADD CONSTRAINT "categories_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "channels" ADD CONSTRAINT "channels_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "global_filters" ADD CONSTRAINT "global_filters_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "markers" ADD CONSTRAINT "markers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "playlists" ADD CONSTRAINT "playlists_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "settings" ADD CONSTRAINT "settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "video_progress" ADD CONSTRAINT "video_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
