import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const migrationPath = join(dirname(fileURLToPath(import.meta.url)), 'migration.sql')

describe('prepare multi-user ownership migration', () => {
  const sql = readFileSync(migrationPath, 'utf8')

  it('creates the default user and backfills personal rows to it', () => {
    expect(sql).toContain('CREATE TABLE "users"')
    expect(sql).toContain('VALUES (1)')
    expect(sql).toContain('UPDATE "settings" SET "user_id" = 1')
    expect(sql).toContain('UPDATE "playlists" SET "user_id" = 1')
    expect(sql).toContain('UPDATE "channels" SET "user_id" = 1')
    expect(sql).toContain('UPDATE "categories" SET "user_id" = 1')
    expect(sql).toContain('UPDATE "markers" SET "user_id" = 1')
    expect(sql).toContain('UPDATE "global_filters" SET "user_id" = 1')
  })

  it('moves legacy video state into user progress without inventing a saved position', () => {
    expect(sql).toContain('"saved_position",')
    expect(sql).not.toContain('COALESCE("saved_position", 0)')
    expect(sql).toContain('"is_hidden"')
    expect(sql).toContain('"watched_at"')
    expect(sql).toContain('ALTER TABLE "videos" DROP COLUMN "saved_position"')
    expect(sql).toContain('ALTER TABLE "videos" DROP COLUMN "is_hidden"')
    expect(sql).toContain('ALTER TABLE "videos" DROP COLUMN "watched_at"')
  })

  it('replaces global uniqueness with per-user uniqueness', () => {
    expect(sql).toContain('DROP CONSTRAINT IF EXISTS "playlists_slug_key"')
    expect(sql).toContain('CREATE UNIQUE INDEX "playlists_user_id_slug_key"')
    expect(sql).toContain('DROP CONSTRAINT IF EXISTS "channels_youtube_id_key"')
    expect(sql).toContain('CREATE UNIQUE INDEX "channels_user_id_youtube_id_key"')
    expect(sql).toContain('DROP CONSTRAINT IF EXISTS "categories_name_key"')
    expect(sql).toContain('CREATE UNIQUE INDEX "categories_user_id_name_key"')
  })
})
