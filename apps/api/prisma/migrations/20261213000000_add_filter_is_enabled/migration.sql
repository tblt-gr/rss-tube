-- AlterTable
ALTER TABLE "channel_filters" ADD COLUMN "is_enabled" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "global_filters" ADD COLUMN "is_enabled" BOOLEAN NOT NULL DEFAULT true;
