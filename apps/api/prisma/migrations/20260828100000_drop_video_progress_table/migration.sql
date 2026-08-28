-- The resume point lives on "videos" (saved_position, watched_at, duration).
-- "video_progress" had one writer and no reader; see docs/adr/0005-playback-position-on-video.md.
DROP TABLE IF EXISTS "video_progress";
