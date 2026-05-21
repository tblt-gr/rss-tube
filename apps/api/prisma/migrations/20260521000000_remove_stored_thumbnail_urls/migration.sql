ALTER TABLE "playlists" ADD COLUMN "thumbnail_video_id" INTEGER;

UPDATE "playlists" AS "p"
SET "thumbnail_video_id" = "matched"."video_id"
FROM (
  SELECT "p2"."id" AS "playlist_id", "pi"."video_id" AS "video_id"
  FROM "playlists" AS "p2"
  JOIN "playlist_items" AS "pi" ON "pi"."playlist_id" = "p2"."id"
  JOIN "videos" AS "v" ON "v"."id" = "pi"."video_id"
  WHERE "p2"."thumbnail_url" IS NOT NULL
    AND substring("p2"."thumbnail_url" from '^https://(?:i[0-9]?\.ytimg\.com|img\.youtube\.com)/(?:vi|vi_webp)/([^/]+)/') = "v"."youtube_id"
) AS "matched"
WHERE "p"."id" = "matched"."playlist_id";

ALTER TABLE "playlists" DROP COLUMN "thumbnail_url";
ALTER TABLE "videos" DROP COLUMN "thumbnail_url";

CREATE INDEX "playlists_thumbnail_video_id_idx" ON "playlists"("thumbnail_video_id");

ALTER TABLE "playlists"
ADD CONSTRAINT "playlists_thumbnail_video_id_fkey"
FOREIGN KEY ("thumbnail_video_id") REFERENCES "videos"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
