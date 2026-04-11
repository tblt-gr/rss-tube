-- Backfill channel_youtube_url for existing videos linked to channels with a valid YouTube RSS URL
UPDATE "videos" v
SET "channel_youtube_url" = REGEXP_REPLACE(c."rss_url", '.*channel_id=([^&]+).*', 'https://www.youtube.com/channel/\1')
FROM "channels" c
WHERE v."channel_id" = c."id"
  AND v."channel_youtube_url" IS NULL
  AND c."rss_url" LIKE '%channel_id=%';
