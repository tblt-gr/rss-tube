DROP INDEX IF EXISTS "videos_is_hidden_is_short_is_live_published_at_idx";

CREATE TYPE "CompletionState" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'INTERRUPTED');

CREATE TABLE "watch_sessions" (
    "id" SERIAL NOT NULL,
    "video_id" INTEGER NOT NULL,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMP(3),
    "last_heartbeat_at" TIMESTAMP(3),
    "watched_duration" INTEGER NOT NULL DEFAULT 0,
    "max_position" INTEGER NOT NULL DEFAULT 0,
    "completion_state" "CompletionState" NOT NULL DEFAULT 'IN_PROGRESS',

    CONSTRAINT "watch_sessions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "watch_sessions_video_id_started_at_idx" ON "watch_sessions"("video_id", "started_at");
CREATE INDEX "watch_sessions_started_at_idx" ON "watch_sessions"("started_at");

ALTER TABLE "watch_sessions" ADD CONSTRAINT "watch_sessions_video_id_fkey" FOREIGN KEY ("video_id") REFERENCES "videos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
