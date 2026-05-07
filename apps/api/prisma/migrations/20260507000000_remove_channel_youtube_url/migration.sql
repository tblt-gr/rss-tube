-- AlterTable
ALTER TABLE "channels" ADD COLUMN "youtube_id" VARCHAR(50) NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "videos" ADD COLUMN "channel_youtube_id" VARCHAR(50);

-- Populate youtube_id from rss_url channel_id query param
UPDATE "channels"
SET "youtube_id" = SUBSTRING("rss_url" FROM 'channel_id=([^&]+)')
WHERE "rss_url" LIKE '%channel_id=%';

-- Backfill external video channel identity from channel_youtube_url
UPDATE "videos"
SET "channel_youtube_id" = SUBSTRING("channel_youtube_url" FROM 'channel/([^/?&]+)')
WHERE "channel_youtube_url" LIKE '%/channel/%';

-- AlterTable
ALTER TABLE "videos" DROP COLUMN "channel_youtube_url";

-- CreateIndex
CREATE INDEX "channels_youtube_id_idx" ON "channels"("youtube_id");
