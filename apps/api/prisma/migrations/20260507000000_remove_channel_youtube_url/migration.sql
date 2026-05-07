-- AlterTable
ALTER TABLE "channels" ADD COLUMN "youtube_id" VARCHAR(50) NOT NULL DEFAULT '';

-- Populate youtube_id from rss_url channel_id query param
UPDATE "channels"
SET "youtube_id" = SUBSTRING("rss_url" FROM 'channel_id=([^&]+)')
WHERE "rss_url" LIKE '%channel_id=%';

-- Fallback: populate youtube_id from channel_youtube_url for rows where rss_url had no channel_id
UPDATE "channels"
SET "youtube_id" = SUBSTRING("channel_youtube_url" FROM '/channel/(UC[^/?]+)')
WHERE "youtube_id" = '' AND "channel_youtube_url" IS NOT NULL AND "channel_youtube_url" LIKE '%/channel/UC%';

-- AlterTable
ALTER TABLE "videos" DROP COLUMN "channel_youtube_url";

-- CreateIndex
CREATE INDEX "channels_youtube_id_idx" ON "channels"("youtube_id");
