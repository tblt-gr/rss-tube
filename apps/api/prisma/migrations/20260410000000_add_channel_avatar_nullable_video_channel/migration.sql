-- AlterTable: add avatarUrl to Channel
ALTER TABLE "channels" ADD COLUMN "avatar_url" VARCHAR(500);

-- AlterTable: make Video.channelId nullable and change onDelete to SetNull
ALTER TABLE "videos" ALTER COLUMN "channel_id" DROP NOT NULL;

-- DropForeignKey
ALTER TABLE "videos" DROP CONSTRAINT "videos_channel_id_fkey";

-- AddForeignKey with SetNull
ALTER TABLE "videos" ADD CONSTRAINT "videos_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "channels"("id") ON DELETE SET NULL ON UPDATE CASCADE;
