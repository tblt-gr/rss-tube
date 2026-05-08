-- AlterTable
ALTER TABLE "channels" ADD COLUMN "youtube_id" VARCHAR(50);

-- Populate youtube_id from rss_url channel_id query param
UPDATE "channels"
SET "youtube_id" = SUBSTRING("rss_url" FROM '[?&]channel_id=([^&#]+)')
WHERE "rss_url" ~ '[?&]channel_id=([^&#]+)';

UPDATE "channels"
SET "youtube_id" = SUBSTRING("rss_url" FROM '/channel/([^/?&#]+)')
WHERE "youtube_id" IS NULL
  AND "rss_url" ~ '/channel/([^/?&#]+)';

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "channels"
    WHERE "youtube_id" IS NULL
  ) THEN
    RAISE EXCEPTION 'Cannot remove channels.rss_url while channels still have no YouTube channel ID';
  END IF;
END $$;

WITH duplicate_channels AS (
  SELECT
    "id",
    FIRST_VALUE("id") OVER (
      PARTITION BY "youtube_id"
      ORDER BY "muted" ASC, "id" ASC
    ) AS "canonical_id"
  FROM "channels"
  WHERE "youtube_id" IS NOT NULL
),
channels_to_merge AS (
  SELECT "id", "canonical_id"
  FROM duplicate_channels
  WHERE "id" <> "canonical_id"
)
UPDATE "videos"
SET "channel_id" = channels_to_merge."canonical_id"
FROM channels_to_merge
WHERE "videos"."channel_id" = channels_to_merge."id";

WITH duplicate_channels AS (
  SELECT
    "id",
    FIRST_VALUE("id") OVER (
      PARTITION BY "youtube_id"
      ORDER BY "muted" ASC, "id" ASC
    ) AS "canonical_id"
  FROM "channels"
  WHERE "youtube_id" IS NOT NULL
),
channels_to_merge AS (
  SELECT "id", "canonical_id"
  FROM duplicate_channels
  WHERE "id" <> "canonical_id"
)
UPDATE "channel_filters"
SET "channel_id" = channels_to_merge."canonical_id"
FROM channels_to_merge
WHERE "channel_filters"."channel_id" = channels_to_merge."id";

WITH duplicate_channels AS (
  SELECT
    "id",
    FIRST_VALUE("id") OVER (
      PARTITION BY "youtube_id"
      ORDER BY "muted" ASC, "id" ASC
    ) AS "canonical_id"
  FROM "channels"
  WHERE "youtube_id" IS NOT NULL
)
DELETE FROM "channels"
USING duplicate_channels
WHERE "channels"."id" = duplicate_channels."id"
  AND duplicate_channels."id" <> duplicate_channels."canonical_id";

WITH standalone_video_channels AS (
  SELECT DISTINCT ON (SUBSTRING("channel_youtube_url" FROM 'channel/([^/?&]+)'))
    SUBSTRING("channel_youtube_url" FROM 'channel/([^/?&]+)') AS "youtube_id",
    COALESCE(NULLIF("channel_name", ''), 'Unknown Channel') AS "name",
    "channel_avatar_url" AS "avatar_url"
  FROM "videos"
  WHERE "channel_id" IS NULL
    AND "channel_youtube_url" LIKE '%/channel/%'
  ORDER BY SUBSTRING("channel_youtube_url" FROM 'channel/([^/?&]+)'), "id"
)
INSERT INTO "channels" ("name", "rss_url", "youtube_id", "avatar_url", "muted", "created_at", "updated_at")
SELECT
  "name",
  'https://www.youtube.com/feeds/videos.xml?channel_id=' || "youtube_id",
  "youtube_id",
  "avatar_url",
  true,
  NOW(),
  NOW()
FROM standalone_video_channels
WHERE "youtube_id" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM "channels"
    WHERE "channels"."youtube_id" = standalone_video_channels."youtube_id"
      OR "channels"."rss_url" = 'https://www.youtube.com/feeds/videos.xml?channel_id=' || standalone_video_channels."youtube_id"
  );

UPDATE "videos"
SET "channel_id" = "channels"."id"
FROM "channels"
WHERE "videos"."channel_id" IS NULL
  AND "videos"."channel_youtube_url" LIKE '%/channel/%'
  AND "channels"."youtube_id" = SUBSTRING("videos"."channel_youtube_url" FROM 'channel/([^/?&]+)');

-- AlterTable
ALTER TABLE "videos" DROP COLUMN "channel_youtube_url";

-- DropIndex
DROP INDEX "channels_rss_url_key";

-- AlterTable
ALTER TABLE "channels" DROP COLUMN "rss_url";

-- CreateIndex
CREATE UNIQUE INDEX "channels_youtube_id_key" ON "channels"("youtube_id");
