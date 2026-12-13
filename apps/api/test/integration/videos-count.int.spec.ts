import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { VideosService } from '@modules/videos/videos.service'
import { startTestDatabase, type TestDatabase } from './postgres-container'
import {
  buildVideosService,
  createCategory,
  createChannel,
  createVideo,
  linkChannelCategory,
  resetDatabase,
} from './videos-test-harness'

describe('VideosService count (integration)', () => {
  let db: TestDatabase
  let service: VideosService

  beforeAll(async () => {
    db = await startTestDatabase()
    service = buildVideosService(db.prisma)
  })

  afterAll(async () => {
    await db?.stop()
  })

  beforeEach(async () => {
    await resetDatabase(db.prisma)
    const channel = await createChannel(db.prisma, { name: 'Shared' })
    const muted = await createChannel(db.prisma, { name: 'Muted', muted: true })
    for (const name of ['First', 'Second']) {
      const category = await createCategory(db.prisma, { name })
      await linkChannelCategory(db.prisma, channel.id, category.id)
    }
    await createVideo(db.prisma, {
      youtubeId: 'aaaaaaaaaaa',
      title: 'Gardening basics',
      channelId: channel.id,
    })
    await createVideo(db.prisma, {
      youtubeId: 'bbbbbbbbbbb',
      title: 'Gardening watched',
      channelId: channel.id,
      watchedAt: new Date('2026-01-02T00:00:00Z'),
    })
    await createVideo(db.prisma, {
      youtubeId: 'ccccccccccc',
      title: 'Gardening hidden',
      channelId: channel.id,
      isHidden: true,
    })
    await createVideo(db.prisma, {
      youtubeId: 'ddddddddddd',
      title: 'Gardening muted',
      channelId: muted.id,
    })
  })

  it('counts a video once when its channel belongs to several categories', async () => {
    await expect(service.count({})).resolves.toEqual({ total: 2 })
    await expect(service.count({ q: 'garden' })).resolves.toEqual({ total: 2 })
  })

  it('leaves out visible videos that have no linked channel', async () => {
    await createVideo(db.prisma, {
      youtubeId: 'eeeeeeeeeee',
      title: 'Gardening detached',
      channelId: null,
    })

    await expect(service.count({})).resolves.toEqual({ total: 2 })
    await expect(service.count({ q: 'garden' })).resolves.toEqual({ total: 2 })
  })

  it('respects hideWatched with and without a search query', async () => {
    await expect(service.count({ hideWatched: true })).resolves.toEqual({ total: 1 })
    await expect(service.count({ q: 'garden', hideWatched: true })).resolves.toEqual({ total: 1 })
  })
})
