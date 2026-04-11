-- AlterTable
ALTER TABLE "videos" ADD COLUMN "channel_name" VARCHAR(255) NOT NULL DEFAULT '';

-- Backfill channel_name from channel relation
UPDATE "videos" SET "channel_name" = COALESCE((SELECT "name" FROM "channels" WHERE "channels"."id" = "videos"."channel_id"), '') WHERE "channel_name" = '';
