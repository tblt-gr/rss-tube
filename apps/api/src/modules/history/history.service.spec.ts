import { NotFoundException } from '@nestjs/common'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HistoryService } from '@modules/history/history.service'

function createMockPrisma() {
  return {
    watchSession: {
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      deleteMany: vi.fn(),
    },
    playlist: {
      findUnique: vi.fn().mockResolvedValue(null),
    },
    playlistItem: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    $queryRaw: vi.fn(),
  }
}

function createMockPlaylists(prisma: ReturnType<typeof createMockPrisma>) {
  return {
    resolveLikedVideoIds: vi.fn(async (videoIds: number[]) => {
      if (videoIds.length === 0) return new Set()
      const likesPlaylist = await prisma.playlist.findUnique({ where: { slug: 'likes' } })
      if (!likesPlaylist) return new Set()
      const items = await prisma.playlistItem.findMany({
        where: { playlistId: likesPlaylist.id, videoId: { in: videoIds } },
        select: { videoId: true },
      })
      return new Set(items.map((item: { videoId: number }) => item.videoId))
    }),
  }
}

describe('HistoryService', () => {
  let prisma: ReturnType<typeof createMockPrisma>
  let playlists: ReturnType<typeof createMockPlaylists>
  let service: HistoryService

  beforeEach(() => {
    prisma = createMockPrisma()
    playlists = createMockPlaylists(prisma)
    service = new HistoryService(prisma as never, playlists as never)
  })

  describe('openSession', () => {
    it('always creates a new session row', async () => {
      const now = new Date()
      prisma.watchSession.create
        .mockResolvedValueOnce({ id: 1, videoId: 5, startedAt: now })
        .mockResolvedValueOnce({ id: 2, videoId: 5, startedAt: now })

      await service.openSession({ videoId: 5 })
      await service.openSession({ videoId: 5 })

      expect(prisma.watchSession.create).toHaveBeenCalledTimes(2)
    })

    it('returns id, videoId and startedAt', async () => {
      const now = new Date('2024-01-01T12:00:00.000Z')
      prisma.watchSession.create.mockResolvedValue({ id: 42, videoId: 7, startedAt: now })

      const result = await service.openSession({ videoId: 7 })

      expect(result).toEqual({
        id: 42,
        videoId: 7,
        startedAt: now.toISOString(),
      })
    })
  })

  describe('heartbeat', () => {
    it('updates lastHeartbeatAt, maxPosition and watchedDuration', async () => {
      const session = { id: 1, videoId: 5, maxPosition: 10, watchedDuration: 0 }
      prisma.watchSession.findUnique.mockResolvedValue(session)
      prisma.watchSession.update.mockResolvedValue({ ...session })

      await service.heartbeat(1, { position: 20, watchedDuration: 15 })

      expect(prisma.watchSession.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: expect.objectContaining({
          maxPosition: 20,
          watchedDuration: 15,
          lastHeartbeatAt: expect.any(Date),
        }),
      })
    })

    it('uses existing maxPosition if current position is lower', async () => {
      const session = { id: 1, videoId: 5, maxPosition: 100, watchedDuration: 50 }
      prisma.watchSession.findUnique.mockResolvedValue(session)
      prisma.watchSession.update.mockResolvedValue({ ...session })

      await service.heartbeat(1, { position: 50, watchedDuration: 60 })

      const call = prisma.watchSession.update.mock.calls[0][0]
      expect(call.data.maxPosition).toBe(100)
    })

    it('throws NotFoundException for unknown session', async () => {
      prisma.watchSession.findUnique.mockResolvedValue(null)

      await expect(service.heartbeat(999, { position: 0, watchedDuration: 0 })).rejects.toThrow(
        NotFoundException,
      )
    })
  })

  describe('closeSession', () => {
    it('sets COMPLETED when watchedDuration >= 30', async () => {
      const session = { id: 1, videoId: 5, maxPosition: 0 }
      prisma.watchSession.findUnique.mockResolvedValue(session)
      prisma.watchSession.update.mockResolvedValue({})

      await service.closeSession(1, { position: 30, watchedDuration: 30 })

      expect(prisma.watchSession.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ completionState: 'COMPLETED' }),
        }),
      )
    })

    it('sets INTERRUPTED when watchedDuration < 30 and no videoDuration', async () => {
      const session = { id: 1, videoId: 5, maxPosition: 0 }
      prisma.watchSession.findUnique.mockResolvedValue(session)
      prisma.watchSession.update.mockResolvedValue({})

      await service.closeSession(1, { position: 10, watchedDuration: 10 })

      expect(prisma.watchSession.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ completionState: 'INTERRUPTED' }),
        }),
      )
    })

    it('sets COMPLETED when watchedDuration/videoDuration >= 0.8 (short video)', async () => {
      const session = { id: 1, videoId: 5, maxPosition: 0 }
      prisma.watchSession.findUnique.mockResolvedValue(session)
      prisma.watchSession.update.mockResolvedValue({})

      await service.closeSession(1, { position: 20, watchedDuration: 16, videoDuration: 20 })

      expect(prisma.watchSession.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ completionState: 'COMPLETED' }),
        }),
      )
    })

    it('sets INTERRUPTED when watchedDuration >= 30 but videoDuration is known and < 80%', async () => {
      const session = { id: 1, videoId: 5, maxPosition: 0 }
      prisma.watchSession.findUnique.mockResolvedValue(session)
      prisma.watchSession.update.mockResolvedValue({})

      await service.closeSession(1, { position: 30, watchedDuration: 30, videoDuration: 7200 })

      expect(prisma.watchSession.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ completionState: 'INTERRUPTED' }),
        }),
      )
    })

    it('sets endedAt on close', async () => {
      const session = { id: 1, videoId: 5, maxPosition: 0 }
      prisma.watchSession.findUnique.mockResolvedValue(session)
      prisma.watchSession.update.mockResolvedValue({})

      await service.closeSession(1, { position: 0, watchedDuration: 5 })

      const call = prisma.watchSession.update.mock.calls[0][0]
      expect(call.data.endedAt).toBeInstanceOf(Date)
    })
  })

  describe('findHistory', () => {
    const baseRow = {
      video_id: 1,
      youtube_id: 'abc123',
      channel_id: null,
      channel_name: 'Test Channel',
      channel_avatar_url: null,
      channel_youtube_id: null,
      title: 'Test Video',
      description: null,
      published_at: new Date('2024-01-01'),
      duration: 120,
      view_count: 1000,
      is_hidden: false,
      is_short: false,
      is_live: false,
      watched_at: null,
      saved_position: null,
      created_at: new Date('2024-01-01'),
      last_watched_at: new Date('2024-06-01'),
      watch_count: BigInt(3),
      last_session_id: 10,
    }

    it('returns items with watchCount and lastWatchedAt', async () => {
      prisma.$queryRaw
        .mockResolvedValueOnce([baseRow])
        .mockResolvedValueOnce([{ count: BigInt(1) }])

      const result = await service.findHistory({ page: 1, limit: 15 })

      expect(result.items).toHaveLength(1)
      expect(result.items[0].watchCount).toBe(3)
      expect(result.items[0].lastWatchedAt).toBe(new Date('2024-06-01').toISOString())
      expect(result.items[0].lastSessionId).toBe(10)
    })

    it('returns correct total and pagination', async () => {
      prisma.$queryRaw
        .mockResolvedValueOnce([baseRow])
        .mockResolvedValueOnce([{ count: BigInt(45) }])

      const result = await service.findHistory({ page: 2, limit: 15 })

      expect(result.total).toBe(45)
      expect(result.page).toBe(2)
      expect(result.totalPages).toBe(3)
    })
  })

  describe('removeSession', () => {
    it('deletes the session row', async () => {
      prisma.watchSession.findUnique.mockResolvedValue({ id: 5 })
      prisma.watchSession.delete.mockResolvedValue({})

      await service.removeSession(5)

      expect(prisma.watchSession.delete).toHaveBeenCalledWith({ where: { id: 5 } })
    })

    it('throws NotFoundException for unknown session', async () => {
      prisma.watchSession.findUnique.mockResolvedValue(null)

      await expect(service.removeSession(999)).rejects.toThrow(NotFoundException)
    })
  })

  describe('removeVideoHistory', () => {
    it('deletes every session for the video', async () => {
      prisma.watchSession.deleteMany.mockResolvedValue({ count: 3 })

      await service.removeVideoHistory(5)

      expect(prisma.watchSession.deleteMany).toHaveBeenCalledWith({ where: { videoId: 5 } })
    })
  })

  describe('clearHistory', () => {
    it('deletes all session rows', async () => {
      prisma.watchSession.deleteMany.mockResolvedValue({ count: 10 })

      await service.clearHistory()

      expect(prisma.watchSession.deleteMany).toHaveBeenCalledWith({})
    })
  })
})
