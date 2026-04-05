-- CreateTable
CREATE TABLE "markers" (
    "id" SERIAL NOT NULL,
    "video_id" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "note" VARCHAR(500),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "markers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "markers_video_id_position_idx" ON "markers"("video_id", "position");

-- AddForeignKey
ALTER TABLE "markers" ADD CONSTRAINT "markers_video_id_fkey" FOREIGN KEY ("video_id") REFERENCES "videos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
