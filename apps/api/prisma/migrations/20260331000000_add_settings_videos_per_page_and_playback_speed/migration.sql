-- AlterTable
ALTER TABLE "settings" ADD COLUMN "videos_per_page" INTEGER NOT NULL DEFAULT 30;
ALTER TABLE "settings" ADD COLUMN "default_playback_speed" DOUBLE PRECISION NOT NULL DEFAULT 1.0;
