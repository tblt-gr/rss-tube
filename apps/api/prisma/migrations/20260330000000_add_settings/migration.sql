-- CreateTable
CREATE TABLE "settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "refresh_interval_minutes" INTEGER NOT NULL DEFAULT 15,
    "feed_period_days" INTEGER NOT NULL DEFAULT 30,
    "hide_watched_global" BOOLEAN NOT NULL DEFAULT false,
    "hide_shorts_global" BOOLEAN NOT NULL DEFAULT false,
    "hide_live_global" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "settings_pkey" PRIMARY KEY ("id")
);
