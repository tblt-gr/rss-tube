-- AlterTable
ALTER TABLE "settings" ADD COLUMN "accent_color" TEXT,
ADD COLUMN "theme_palette" TEXT NOT NULL DEFAULT 'ember';
