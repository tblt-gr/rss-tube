CREATE TABLE "video_progress" (
    "id" SERIAL NOT NULL,
    "video_id" INTEGER NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "duration" INTEGER,
    "watched_at" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "video_progress_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "video_progress_video_id_key" ON "video_progress"("video_id");

ALTER TABLE "video_progress" ADD CONSTRAINT "video_progress_video_id_fkey" FOREIGN KEY ("video_id") REFERENCES "videos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
