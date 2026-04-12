-- CreateEnum
CREATE TYPE "PlaylistType" AS ENUM ('DEFAULT', 'WATCH_LATER');

-- AlterTable
ALTER TABLE "playlists" ADD COLUMN "type" "PlaylistType" NOT NULL DEFAULT 'DEFAULT';

-- MigrateData: mark the Watch Later playlist
UPDATE "playlists" SET "type" = 'WATCH_LATER' WHERE "name" = 'À regarder plus tard';
