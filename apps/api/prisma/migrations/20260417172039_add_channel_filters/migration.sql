-- CreateEnum
CREATE TYPE "FilterField" AS ENUM ('TITLE', 'DESCRIPTION');

-- CreateEnum
CREATE TYPE "FilterMode" AS ENUM ('WHITELIST', 'BLACKLIST');

-- AlterTable
ALTER TABLE "videos" ADD COLUMN     "duration" INTEGER;

-- CreateTable
CREATE TABLE "channel_filters" (
    "id" SERIAL NOT NULL,
    "channel_id" INTEGER NOT NULL,
    "field" "FilterField" NOT NULL,
    "mode" "FilterMode" NOT NULL,
    "expressions" TEXT[] NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "channel_filters_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "channel_filters_channel_id_idx" ON "channel_filters"("channel_id");

-- AddForeignKey
ALTER TABLE "channel_filters" ADD CONSTRAINT "channel_filters_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "channels"("id") ON DELETE CASCADE ON UPDATE CASCADE;
