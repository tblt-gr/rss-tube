import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { VideoListQuery } from '@shared/schemas/video.schema'
import type { VideosService } from '@modules/videos/videos.service'
import { startTestDatabase, type TestDatabase } from './postgres-container'
import {
  buildVideosService,
  createChannel,
  createCategory,
  createVideo,
  linkChannelCategory,
  resetDatabase,
} from './videos-test-harness'

function query(overrides: Partial<VideoListQuery> = {}): VideoListQuery {
  return { page: 1, limit: 30, ...overrides }
}

describe('VideosService search (FTS integration)', () => {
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
  })

  it('matches the last word as a prefix', async () => {
    const channel = await createChannel(db.prisma, { name: 'Chan' })
    await createVideo(db.prisma, {
      youtubeId: 'aaaaaaaaaaa',
      title: 'Amazing gardening tutorial',
      channelId: channel.id,
    })
    await createVideo(db.prisma, {
      youtubeId: 'bbbbbbbbbbb',
      title: 'Cooking pasta',
      channelId: channel.id,
    })

    const res = await service.findAll(query({ q: 'garden' }))

    expect(res.total).toBe(1)
    expect(res.videos.map((v) => v.youtubeId)).toEqual(['aaaaaaaaaaa'])
  })

  it('matches on description as well as title', async () => {
    const channel = await createChannel(db.prisma, { name: 'Chan' })
    await createVideo(db.prisma, {
      youtubeId: 'aaaaaaaaaaa',
      title: 'Untitled',
      description: 'A deep dive into telescopes',
      channelId: channel.id,
    })
    await createVideo(db.prisma, {
      youtubeId: 'bbbbbbbbbbb',
      title: 'Cooking pasta',
      description: 'A recipe with tomatoes',
      channelId: channel.id,
    })

    const res = await service.findAll(query({ q: 'telescope' }))

    expect(res.total).toBe(1)
    expect(res.videos.map((v) => v.youtubeId)).toEqual(['aaaaaaaaaaa'])
  })

  it('returns an empty result for a query with no usable tokens', async () => {
    const channel = await createChannel(db.prisma, { name: 'Chan' })
    await createVideo(db.prisma, {
      youtubeId: 'aaaaaaaaaaa',
      title: 'Something',
      channelId: channel.id,
    })

    const res = await service.findAll(query({ q: '###' }))

    expect(res.total).toBe(0)
    expect(res.videos).toEqual([])
    expect(res.totalPages).toBe(0)
  })

  it('excludes videos without a channel', async () => {
    await createVideo(db.prisma, {
      youtubeId: 'aaaaaaaaaaa',
      title: 'Orphan rocket video',
      channelId: null,
    })

    const res = await service.findAll(query({ q: 'rocket' }))

    expect(res.total).toBe(0)
  })

  describe('filters', () => {
    it('hides hidden videos unless includeHidden', async () => {
      const channel = await createChannel(db.prisma, { name: 'Chan' })
      await createVideo(db.prisma, {
        youtubeId: 'aaaaaaaaaaa',
        title: 'Hidden rocket',
        channelId: channel.id,
        isHidden: true,
      })

      expect((await service.findAll(query({ q: 'rocket' }))).total).toBe(0)
      expect((await service.findAll(query({ q: 'rocket', includeHidden: true }))).total).toBe(1)
    })

    it('hides muted channels unless includeMuted', async () => {
      const channel = await createChannel(db.prisma, { name: 'Chan', muted: true })
      await createVideo(db.prisma, {
        youtubeId: 'aaaaaaaaaaa',
        title: 'Muted rocket',
        channelId: channel.id,
      })

      expect((await service.findAll(query({ q: 'rocket' }))).total).toBe(0)
      expect((await service.findAll(query({ q: 'rocket', includeMuted: true }))).total).toBe(1)
    })

    it('filters by channelId', async () => {
      const a = await createChannel(db.prisma, { name: 'A' })
      const b = await createChannel(db.prisma, { name: 'B' })
      await createVideo(db.prisma, { youtubeId: 'aaaaaaaaaaa', title: 'rocket a', channelId: a.id })
      await createVideo(db.prisma, { youtubeId: 'bbbbbbbbbbb', title: 'rocket b', channelId: b.id })

      const res = await service.findAll(query({ q: 'rocket', channelId: a.id }))

      expect(res.videos.map((v) => v.youtubeId)).toEqual(['aaaaaaaaaaa'])
    })

    it('filters by categoryId', async () => {
      const category = await createCategory(db.prisma, { name: 'Space' })
      const a = await createChannel(db.prisma, { name: 'A' })
      const b = await createChannel(db.prisma, { name: 'B' })
      await linkChannelCategory(db.prisma, a.id, category.id)
      await createVideo(db.prisma, { youtubeId: 'aaaaaaaaaaa', title: 'rocket a', channelId: a.id })
      await createVideo(db.prisma, { youtubeId: 'bbbbbbbbbbb', title: 'rocket b', channelId: b.id })

      const res = await service.findAll(query({ q: 'rocket', categoryId: category.id }))

      expect(res.videos.map((v) => v.youtubeId)).toEqual(['aaaaaaaaaaa'])
    })

    it('hides watched videos with hideWatched', async () => {
      const channel = await createChannel(db.prisma, { name: 'Chan' })
      await createVideo(db.prisma, {
        youtubeId: 'aaaaaaaaaaa',
        title: 'watched rocket',
        channelId: channel.id,
        watchedAt: new Date(),
      })
      await createVideo(db.prisma, {
        youtubeId: 'bbbbbbbbbbb',
        title: 'fresh rocket',
        channelId: channel.id,
      })

      const res = await service.findAll(query({ q: 'rocket', hideWatched: true }))

      expect(res.videos.map((v) => v.youtubeId)).toEqual(['bbbbbbbbbbb'])
    })

    it('hides shorts and lives with hideShorts / hideLive', async () => {
      const channel = await createChannel(db.prisma, { name: 'Chan' })
      await createVideo(db.prisma, {
        youtubeId: 'aaaaaaaaaaa',
        title: 'short rocket',
        channelId: channel.id,
        isShort: true,
      })
      await createVideo(db.prisma, {
        youtubeId: 'bbbbbbbbbbb',
        title: 'live rocket',
        channelId: channel.id,
        isLive: true,
      })
      await createVideo(db.prisma, {
        youtubeId: 'ccccccccccc',
        title: 'normal rocket',
        channelId: channel.id,
      })

      const shorts = await service.findAll(query({ q: 'rocket', hideShorts: true }))
      expect(shorts.videos.map((v) => v.youtubeId).sort()).toEqual(['bbbbbbbbbbb', 'ccccccccccc'])

      const lives = await service.findAll(query({ q: 'rocket', hideLive: true }))
      expect(lives.videos.map((v) => v.youtubeId).sort()).toEqual(['aaaaaaaaaaa', 'ccccccccccc'])
    })
  })

  describe('excludeWatched on a channel', () => {
    const variants: Partial<VideoListQuery>[] = [undefined, 'rocket'].flatMap((q) =>
      (['publishedAt', 'viewCount'] as const).flatMap((sort) =>
        (['asc', 'desc'] as const).map((order) => ({ q, sort, order })),
      ),
    )

    it.each(variants)('drops only watched videos with %o', async (variant) => {
      const channel = await createChannel(db.prisma, { name: 'Muted', muted: true })
      const other = await createChannel(db.prisma, { name: 'Other' })
      const watchedAt = new Date('2026-02-01T00:00:00Z')
      const videos = [
        { youtubeId: 'fresh000001', channelId: channel.id },
        { youtubeId: 'started0001', channelId: channel.id, savedPosition: 42 },
        { youtubeId: 'hidden00001', channelId: channel.id, isHidden: true },
        { youtubeId: 'watched0001', channelId: channel.id, watchedAt },
        { youtubeId: 'hidwatch001', channelId: channel.id, watchedAt, isHidden: true },
        { youtubeId: 'elsewhere01', channelId: other.id },
      ]
      for (const video of videos) {
        await createVideo(db.prisma, { ...video, title: 'rocket' })
      }

      const res = await service.findAll(
        query({
          ...variant,
          channelId: channel.id,
          includeHidden: true,
          includeMuted: true,
          hideWatched: true,
          excludeWatched: true,
          limit: 2,
        }),
      )
      const nextPage = await service.findAll(
        query({
          ...variant,
          channelId: channel.id,
          includeHidden: true,
          includeMuted: true,
          hideWatched: true,
          excludeWatched: true,
          limit: 2,
          page: 2,
        }),
      )

      expect(res.total).toBe(3)
      expect([...res.videos, ...nextPage.videos].map((v) => v.youtubeId).sort()).toEqual([
        'fresh000001',
        'hidden00001',
        'started0001',
      ])
    })
  })

  describe('sort', () => {
    it('ranks title matches above description matches by default', async () => {
      const channel = await createChannel(db.prisma, { name: 'Chan' })
      await createVideo(db.prisma, {
        youtubeId: 'descmatch01',
        title: 'Unrelated',
        description: 'mentions rocket once',
        channelId: channel.id,
      })
      await createVideo(db.prisma, {
        youtubeId: 'titlematch1',
        title: 'Rocket launch',
        channelId: channel.id,
      })

      const res = await service.findAll(query({ q: 'rocket' }))

      expect(res.videos[0].youtubeId).toBe('titlematch1')
    })

    it('sorts by viewCount with NULLS LAST', async () => {
      const channel = await createChannel(db.prisma, { name: 'Chan' })
      await createVideo(db.prisma, {
        youtubeId: 'lowview0001',
        title: 'rocket low',
        channelId: channel.id,
        viewCount: 10,
      })
      await createVideo(db.prisma, {
        youtubeId: 'highview001',
        title: 'rocket high',
        channelId: channel.id,
        viewCount: 1000,
      })
      await createVideo(db.prisma, {
        youtubeId: 'nullview001',
        title: 'rocket null',
        channelId: channel.id,
        viewCount: null,
      })

      const res = await service.findAll(query({ q: 'rocket', sort: 'viewCount', order: 'desc' }))

      expect(res.videos.map((v) => v.youtubeId)).toEqual([
        'highview001',
        'lowview0001',
        'nullview001',
      ])
    })

    it('sorts by publishedAt ascending', async () => {
      const channel = await createChannel(db.prisma, { name: 'Chan' })
      await createVideo(db.prisma, {
        youtubeId: 'newer000001',
        title: 'rocket newer',
        channelId: channel.id,
        publishedAt: new Date('2026-05-01T00:00:00Z'),
      })
      await createVideo(db.prisma, {
        youtubeId: 'older000001',
        title: 'rocket older',
        channelId: channel.id,
        publishedAt: new Date('2026-01-01T00:00:00Z'),
      })

      const res = await service.findAll(query({ q: 'rocket', sort: 'publishedAt', order: 'asc' }))

      expect(res.videos.map((v) => v.youtubeId)).toEqual(['older000001', 'newer000001'])
    })

    it('sorts by createdAt descending', async () => {
      const channel = await createChannel(db.prisma, { name: 'Chan' })
      await createVideo(db.prisma, {
        youtubeId: 'first000001',
        title: 'rocket first',
        channelId: channel.id,
        createdAt: new Date('2026-01-01T00:00:00Z'),
      })
      await createVideo(db.prisma, {
        youtubeId: 'second00001',
        title: 'rocket second',
        channelId: channel.id,
        createdAt: new Date('2026-02-01T00:00:00Z'),
      })

      const res = await service.findAll(query({ q: 'rocket', sort: 'createdAt', order: 'desc' }))

      expect(res.videos.map((v) => v.youtubeId)).toEqual(['second00001', 'first000001'])
    })
  })

  describe('pagination', () => {
    it('paginates and reports total / totalPages', async () => {
      const channel = await createChannel(db.prisma, { name: 'Chan' })
      for (let i = 0; i < 5; i++) {
        await createVideo(db.prisma, {
          youtubeId: `rocketvid${i}0`,
          title: `rocket ${i}`,
          channelId: channel.id,
          viewCount: i,
        })
      }

      const page1 = await service.findAll(
        query({ q: 'rocket', sort: 'viewCount', order: 'desc', page: 1, limit: 2 }),
      )
      const page2 = await service.findAll(
        query({ q: 'rocket', sort: 'viewCount', order: 'desc', page: 2, limit: 2 }),
      )
      const page3 = await service.findAll(
        query({ q: 'rocket', sort: 'viewCount', order: 'desc', page: 3, limit: 2 }),
      )

      expect(page1.total).toBe(5)
      expect(page1.totalPages).toBe(3)
      expect(page1.videos).toHaveLength(2)
      expect(page2.videos).toHaveLength(2)
      expect(page3.videos).toHaveLength(1)

      const ids = [...page1.videos, ...page2.videos, ...page3.videos].map((v) => v.youtubeId)
      expect(new Set(ids).size).toBe(5)
    })
  })
})
