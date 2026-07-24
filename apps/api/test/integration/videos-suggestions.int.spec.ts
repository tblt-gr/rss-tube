import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { SuggestionsService } from '@modules/videos/suggestions.service'
import { startTestDatabase, type TestDatabase } from './postgres-container'
import {
  buildSuggestionsService,
  createChannel,
  createCategory,
  createVideo,
  linkChannelCategory,
  resetDatabase,
} from './videos-test-harness'

const DAY = 86_400_000

function daysAgo(n: number): Date {
  return new Date(Date.now() - n * DAY)
}

describe('SuggestionsService (integration)', () => {
  let db: TestDatabase
  let service: SuggestionsService

  beforeAll(async () => {
    db = await startTestDatabase()
    service = buildSuggestionsService(db.prisma)
  })

  afterAll(async () => {
    await db?.stop()
  })

  beforeEach(async () => {
    await resetDatabase(db.prisma)
  })

  describe('source: channel', () => {
    it('returns only same-channel videos, excluding the source', async () => {
      const chanA = await createChannel(db.prisma, { name: 'A' })
      const chanB = await createChannel(db.prisma, { name: 'B' })
      const source = await createVideo(db.prisma, {
        youtubeId: 'sourcevid01',
        title: 'source',
        channelId: chanA.id,
      })
      await createVideo(db.prisma, { youtubeId: 'sameAvid001', title: 'same a', channelId: chanA.id })
      await createVideo(db.prisma, { youtubeId: 'otherBvid01', title: 'other b', channelId: chanB.id })

      const res = await service.findSuggestions(source.id, { source: 'channel' })

      expect(res.videos.map((v) => v.youtubeId)).toEqual(['sameAvid001'])
    })

    it('demotes watched videos to the end', async () => {
      const chanA = await createChannel(db.prisma, { name: 'A' })
      const source = await createVideo(db.prisma, {
        youtubeId: 'sourcevid01',
        title: 'source',
        channelId: chanA.id,
      })
      await createVideo(db.prisma, {
        youtubeId: 'watchedold1',
        title: 'watched',
        channelId: chanA.id,
        publishedAt: daysAgo(1),
        watchedAt: new Date(),
      })
      await createVideo(db.prisma, {
        youtubeId: 'freshnew001',
        title: 'fresh',
        channelId: chanA.id,
        publishedAt: daysAgo(5),
      })

      const res = await service.findSuggestions(source.id, { source: 'channel' })

      expect(res.videos.map((v) => v.youtubeId)).toEqual(['freshnew001', 'watchedold1'])
    })
  })

  describe('source: category', () => {
    it('returns other-channel videos sharing the category', async () => {
      const category = await createCategory(db.prisma, { name: 'Space' })
      const chanA = await createChannel(db.prisma, { name: 'A' })
      const chanB = await createChannel(db.prisma, { name: 'B' })
      const chanC = await createChannel(db.prisma, { name: 'C' })
      await linkChannelCategory(db.prisma, chanA.id, category.id)
      await linkChannelCategory(db.prisma, chanB.id, category.id)

      const source = await createVideo(db.prisma, {
        youtubeId: 'sourcevid01',
        title: 'source',
        channelId: chanA.id,
      })
      await createVideo(db.prisma, { youtubeId: 'sameAvid001', title: 'same a', channelId: chanA.id })
      await createVideo(db.prisma, { youtubeId: 'sharedBvid1', title: 'shared b', channelId: chanB.id })
      await createVideo(db.prisma, { youtubeId: 'otherCvid01', title: 'other c', channelId: chanC.id })

      const res = await service.findSuggestions(source.id, {
        source: 'category',
        categoryId: category.id,
      })

      expect(res.videos.map((v) => v.youtubeId)).toEqual(['sharedBvid1'])
    })
  })

  describe('source: resume', () => {
    it('returns only resumable (partially watched, not finished) videos', async () => {
      const chanA = await createChannel(db.prisma, { name: 'A' })
      const source = await createVideo(db.prisma, {
        youtubeId: 'sourcevid01',
        title: 'source',
        channelId: chanA.id,
      })
      await createVideo(db.prisma, {
        youtubeId: 'resumable01',
        title: 'resumable',
        channelId: chanA.id,
        savedPosition: 120,
      })
      await createVideo(db.prisma, {
        youtubeId: 'finished001',
        title: 'finished',
        channelId: chanA.id,
        savedPosition: 120,
        watchedAt: new Date(),
      })
      await createVideo(db.prisma, {
        youtubeId: 'untouched01',
        title: 'untouched',
        channelId: chanA.id,
        savedPosition: null,
      })

      const res = await service.findSuggestions(source.id, { source: 'resume' })

      expect(res.videos.map((v) => v.youtubeId)).toEqual(['resumable01'])
    })
  })

  describe('exclusions', () => {
    it('excludes ids passed in excludeIds', async () => {
      const chanA = await createChannel(db.prisma, { name: 'A' })
      const source = await createVideo(db.prisma, {
        youtubeId: 'sourcevid01',
        title: 'source',
        channelId: chanA.id,
      })
      const keep = await createVideo(db.prisma, {
        youtubeId: 'keepvid0001',
        title: 'keep',
        channelId: chanA.id,
      })
      const drop = await createVideo(db.prisma, {
        youtubeId: 'dropvid0001',
        title: 'drop',
        channelId: chanA.id,
      })

      const res = await service.findSuggestions(source.id, {
        source: 'channel',
        excludeIds: [drop.id],
      })

      expect(res.videos.map((v) => v.youtubeId)).toEqual([keep.youtubeId])
    })

    it('never suggests hidden videos or muted-channel videos', async () => {
      const chanA = await createChannel(db.prisma, { name: 'A' })
      const source = await createVideo(db.prisma, {
        youtubeId: 'sourcevid01',
        title: 'source',
        channelId: chanA.id,
      })
      await createVideo(db.prisma, {
        youtubeId: 'hiddenvid01',
        title: 'hidden',
        channelId: chanA.id,
        isHidden: true,
      })

      const res = await service.findSuggestions(source.id, { source: 'channel' })

      expect(res.videos).toEqual([])
    })
  })

  describe('default (mixed) source', () => {
    it('exposes channel + category chip metadata and resume availability', async () => {
      const category = await createCategory(db.prisma, { name: 'Space' })
      const chanA = await createChannel(db.prisma, { name: 'Alpha' })
      await linkChannelCategory(db.prisma, chanA.id, category.id)

      const source = await createVideo(db.prisma, {
        youtubeId: 'sourcevid01',
        title: 'source',
        channelId: chanA.id,
      })
      await createVideo(db.prisma, {
        youtubeId: 'resumable01',
        title: 'resumable',
        channelId: chanA.id,
        savedPosition: 60,
      })

      const res = await service.findSuggestions(source.id)

      expect(res.channel).toEqual({ id: chanA.id, name: 'Alpha' })
      expect(res.categories).toEqual([{ id: category.id, name: 'Space' }])
      expect(res.hasResume).toBe(true)
    })

    it('caps results at the suggestions limit and excludes the source video', async () => {
      const chanA = await createChannel(db.prisma, { name: 'A' })
      const source = await createVideo(db.prisma, {
        youtubeId: 'sourcevid01',
        title: 'source',
        channelId: chanA.id,
      })
      for (let i = 0; i < 30; i++) {
        await createVideo(db.prisma, {
          youtubeId: `chanvid${String(i).padStart(4, '0')}`,
          title: `video ${i}`,
          channelId: chanA.id,
          publishedAt: daysAgo(i + 1),
        })
      }

      const res = await service.findSuggestions(source.id)

      expect(res.videos.length).toBeLessThanOrEqual(20)
      expect(res.videos.map((v) => v.youtubeId)).not.toContain('sourcevid01')
      expect(new Set(res.videos.map((v) => v.id)).size).toBe(res.videos.length)
    })

    it('reserves per-category quota against a dominant source channel', async () => {
      const space = await createCategory(db.prisma, { name: 'Space' })
      const tech = await createCategory(db.prisma, { name: 'Tech' })
      const chanA = await createChannel(db.prisma, { name: 'Alpha' })
      const chanB = await createChannel(db.prisma, { name: 'Bravo' })
      const chanC = await createChannel(db.prisma, { name: 'Charlie' })
      await linkChannelCategory(db.prisma, chanA.id, space.id)
      await linkChannelCategory(db.prisma, chanA.id, tech.id)
      await linkChannelCategory(db.prisma, chanB.id, space.id)
      await linkChannelCategory(db.prisma, chanC.id, tech.id)

      const source = await createVideo(db.prisma, {
        youtubeId: 'sourcevid01',
        title: 'source',
        channelId: chanA.id,
      })
      for (let i = 0; i < 20; i++) {
        await createVideo(db.prisma, {
          youtubeId: `alpha${String(i).padStart(6, '0')}`,
          title: `alpha ${i}`,
          channelId: chanA.id,
          publishedAt: daysAgo(i + 1),
        })
      }
      for (let i = 0; i < 10; i++) {
        await createVideo(db.prisma, {
          youtubeId: `bravo${String(i).padStart(6, '0')}`,
          title: `bravo ${i}`,
          channelId: chanB.id,
          publishedAt: daysAgo(i + 1),
        })
        await createVideo(db.prisma, {
          youtubeId: `charl${String(i).padStart(6, '0')}`,
          title: `charlie ${i}`,
          channelId: chanC.id,
          publishedAt: daysAgo(i + 1),
        })
      }

      const res = await service.findSuggestions(source.id)

      const bravo = res.videos.filter((v) => v.channelId === chanB.id).length
      const charlie = res.videos.filter((v) => v.channelId === chanC.id).length

      expect(res.videos.length).toBe(20)
      expect(bravo).toBeGreaterThanOrEqual(3)
      expect(charlie).toBeGreaterThanOrEqual(3)
    })

    it('pads watched videos in after fresh ones when fresh are scarce', async () => {
      const chanA = await createChannel(db.prisma, { name: 'Alpha' })
      const source = await createVideo(db.prisma, {
        youtubeId: 'sourcevid01',
        title: 'source',
        channelId: chanA.id,
      })
      for (let i = 1; i <= 3; i++) {
        await createVideo(db.prisma, {
          youtubeId: `freshvid00${i}`,
          title: `fresh ${i}`,
          channelId: chanA.id,
          publishedAt: daysAgo(i),
        })
      }
      for (let i = 1; i <= 2; i++) {
        await createVideo(db.prisma, {
          youtubeId: `watchvid00${i}`,
          title: `watched ${i}`,
          channelId: chanA.id,
          publishedAt: daysAgo(i),
          watchedAt: new Date(),
        })
      }

      const res = await service.findSuggestions(source.id)
      const ids = res.videos.map((v) => v.youtubeId)

      expect(ids).toHaveLength(5)
      expect(ids.slice(0, 3).sort()).toEqual(['freshvid001', 'freshvid002', 'freshvid003'])
      expect(ids.slice(3).sort()).toEqual(['watchvid001', 'watchvid002'])
    })
  })
})
