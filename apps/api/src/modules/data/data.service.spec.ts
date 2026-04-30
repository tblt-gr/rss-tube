import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppDump } from '@shared/schemas/data.schema'
import { DataService } from './data.service.js'

const PlaylistType = {
  DEFAULT: 'DEFAULT',
  WATCH_LATER: 'WATCH_LATER',
  LIKES: 'LIKES',
} as const

function createMockPrisma() {
  return {
    category: {
      findMany: vi.fn(),
      create: vi.fn(),
      deleteMany: vi.fn(),
    },
    channel: {
      findMany: vi.fn(),
      create: vi.fn(),
      deleteMany: vi.fn(),
    },
    channelFilter: {
      create: vi.fn(),
      deleteMany: vi.fn(),
    },
    globalFilter: {
      findMany: vi.fn(),
      create: vi.fn(),
      deleteMany: vi.fn(),
    },
    playlist: {
      findMany: vi.fn(),
      create: vi.fn(),
      deleteMany: vi.fn(),
    },
    video: {
      deleteMany: vi.fn(),
    },
    marker: {
      deleteMany: vi.fn(),
    },
    playlistItem: {
      deleteMany: vi.fn(),
    },
    settings: {
      upsert: vi.fn(),
      deleteMany: vi.fn(),
    },
    $transaction: vi.fn(),
  }
}

function createMockSettingsService() {
  return {
    findOne: vi.fn(),
    update: vi.fn(),
  }
}

function makeSettings() {
  return {
    refreshIntervalMinutes: 15,
    feedPeriodDays: 30,
    hideWatchedGlobal: false,
    videosPerPage: 30,
    defaultPlaybackSpeed: 1.0,
    hideNoDescriptionGlobal: false,
    autoDeleteEnabled: false,
  }
}

function makeDump(overrides: Partial<AppDump> = {}): AppDump {
  return {
    version: '1',
    exportedAt: '2024-01-01T00:00:00.000Z',
    settings: makeSettings(),
    categories: [],
    channels: [],
    globalFilters: [],
    playlists: [],
    ...overrides,
  }
}

describe('DataService', () => {
  let service: DataService
  let prisma: ReturnType<typeof createMockPrisma>
  let settingsService: ReturnType<typeof createMockSettingsService>

  beforeEach(() => {
    prisma = createMockPrisma()
    settingsService = createMockSettingsService()
    service = new DataService(prisma as never, settingsService as never)
  })

  describe('resetAll', () => {
    it('should delete user data and preserve system playlists and settings', async () => {
      prisma.$transaction.mockImplementation(async (fn) => {
        await fn(prisma)
      })
      prisma.playlist.findMany
        .mockResolvedValueOnce([{ id: 10, type: PlaylistType.DEFAULT }])
        .mockResolvedValueOnce([
          { id: 20, type: PlaylistType.WATCH_LATER },
          { id: 21, type: PlaylistType.LIKES },
        ])
      prisma.playlistItem.deleteMany.mockResolvedValue({ count: 0 })
      prisma.playlist.deleteMany.mockResolvedValue({ count: 0 })
      prisma.marker.deleteMany.mockResolvedValue({ count: 0 })
      prisma.video.deleteMany.mockResolvedValue({ count: 0 })
      prisma.channelFilter.deleteMany.mockResolvedValue({ count: 0 })
      prisma.channel.deleteMany.mockResolvedValue({ count: 0 })
      prisma.category.deleteMany.mockResolvedValue({ count: 0 })
      prisma.globalFilter.deleteMany.mockResolvedValue({ count: 0 })

      await service.resetAll()

      expect(prisma.playlist.deleteMany).toHaveBeenCalledWith({ where: { type: 'DEFAULT' } })
      expect(prisma.playlist.deleteMany).toHaveBeenCalledOnce()
      expect(prisma.playlistItem.deleteMany).toHaveBeenCalledWith({
        where: { playlistId: { in: [10] } },
      })
      expect(prisma.playlistItem.deleteMany).toHaveBeenCalledWith({
        where: { playlistId: { in: [20, 21] } },
      })
      expect(prisma.marker.deleteMany).toHaveBeenCalledOnce()
      expect(prisma.video.deleteMany).toHaveBeenCalledOnce()
      expect(prisma.channelFilter.deleteMany).toHaveBeenCalledOnce()
      expect(prisma.channel.deleteMany).toHaveBeenCalledOnce()
      expect(prisma.category.deleteMany).toHaveBeenCalledOnce()
      expect(prisma.globalFilter.deleteMany).toHaveBeenCalledOnce()
      expect(prisma.settings.deleteMany).not.toHaveBeenCalled()
    })

    it('should not clear system playlist items when none exist', async () => {
      prisma.$transaction.mockImplementation(async (fn) => {
        await fn(prisma)
      })
      prisma.playlist.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
      prisma.playlist.deleteMany.mockResolvedValue({ count: 0 })
      prisma.marker.deleteMany.mockResolvedValue({ count: 0 })
      prisma.video.deleteMany.mockResolvedValue({ count: 0 })
      prisma.channelFilter.deleteMany.mockResolvedValue({ count: 0 })
      prisma.channel.deleteMany.mockResolvedValue({ count: 0 })
      prisma.category.deleteMany.mockResolvedValue({ count: 0 })
      prisma.globalFilter.deleteMany.mockResolvedValue({ count: 0 })

      await service.resetAll()

      expect(prisma.playlistItem.deleteMany).not.toHaveBeenCalled()
    })
  })

  describe('exportSettings', () => {
    it('should delegate to settingsService.findOne', async () => {
      const settings = makeSettings()
      settingsService.findOne.mockResolvedValue(settings)

      const result = await service.exportSettings()

      expect(settingsService.findOne).toHaveBeenCalledTimes(1)
      expect(result).toBe(settings)
    })
  })

  describe('importSettings', () => {
    it('should delegate to settingsService.update', async () => {
      const dto = { videosPerPage: 50 }
      const updated = { ...makeSettings(), videosPerPage: 50 }
      settingsService.update.mockResolvedValue(updated)

      const result = await service.importSettings(dto)

      expect(settingsService.update).toHaveBeenCalledWith(dto)
      expect(result).toBe(updated)
    })
  })

  describe('exportAll', () => {
    it('should return an AppDump with version 1 and exportedAt set', async () => {
      const settings = makeSettings()
      settingsService.findOne.mockResolvedValue(settings)
      prisma.category.findMany.mockResolvedValue([])
      prisma.channel.findMany.mockResolvedValue([])
      prisma.globalFilter.findMany.mockResolvedValue([])
      prisma.playlist.findMany.mockResolvedValue([])

      const result = await service.exportAll()

      expect(result.version).toBe('1')
      expect(typeof result.exportedAt).toBe('string')
      expect(result.settings).toBe(settings)
    })

    it('should map categoryId to categoryName on channels', async () => {
      settingsService.findOne.mockResolvedValue(makeSettings())
      prisma.category.findMany.mockResolvedValue([
        { id: 1, name: 'Tech', position: 0, muted: false, createdAt: new Date() },
        { id: 2, name: 'News', position: 1, muted: false, createdAt: new Date() },
      ])
      prisma.channel.findMany.mockResolvedValue([
        {
          id: 10,
          name: 'Channel A',
          rssUrl: 'https://youtube.com/feeds/a',
          avatarUrl: null,
          categoryId: 1,
          muted: false,
          filterShorts: false,
          filterLive: false,
          filters: [],
        },
        {
          id: 11,
          name: 'Channel B',
          rssUrl: 'https://youtube.com/feeds/b',
          avatarUrl: null,
          categoryId: null,
          muted: true,
          filterShorts: true,
          filterLive: false,
          filters: [{ field: 'TITLE', mode: 'BLACKLIST', expressions: ['spam'] }],
        },
      ])
      prisma.globalFilter.findMany.mockResolvedValue([])
      prisma.playlist.findMany.mockResolvedValue([])

      const result = await service.exportAll()

      expect(result.channels).toHaveLength(2)
      expect(result.channels[0].categoryName).toBe('Tech')
      expect(result.channels[1].categoryName).toBeNull()
      expect(result.channels[1].filters).toHaveLength(1)
      expect(result.channels[1].filters[0].expressions).toEqual(['spam'])
    })

    it('should query playlists with DEFAULT type only', async () => {
      settingsService.findOne.mockResolvedValue(makeSettings())
      prisma.category.findMany.mockResolvedValue([])
      prisma.channel.findMany.mockResolvedValue([])
      prisma.globalFilter.findMany.mockResolvedValue([])
      prisma.playlist.findMany.mockResolvedValue([
        { id: 5, name: 'My List', slug: 'my-list', type: PlaylistType.DEFAULT },
      ])

      const result = await service.exportAll()

      expect(prisma.playlist.findMany).toHaveBeenCalledWith({
        where: { type: PlaylistType.DEFAULT },
      })
      expect(result.playlists).toHaveLength(1)
      expect(result.playlists[0].name).toBe('My List')
    })
  })

  describe('importAll', () => {
    it('should run inside a transaction', async () => {
      const dump = makeDump()
      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])

      await service.importAll(dump)

      expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    })

    it('should delete existing data in correct order', async () => {
      const dump = makeDump()
      const calls: string[] = []

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([
        { id: 1, type: PlaylistType.DEFAULT },
        { id: 2, type: PlaylistType.DEFAULT },
      ])
      prisma.playlistItem.deleteMany.mockImplementation(() => {
        calls.push('playlistItem.deleteMany')
        return Promise.resolve({ count: 0 })
      })
      prisma.playlist.deleteMany.mockImplementation(() => {
        calls.push('playlist.deleteMany')
        return Promise.resolve({ count: 0 })
      })
      prisma.channelFilter.deleteMany.mockImplementation(() => {
        calls.push('channelFilter.deleteMany')
        return Promise.resolve({ count: 0 })
      })
      prisma.channel.deleteMany.mockImplementation(() => {
        calls.push('channel.deleteMany')
        return Promise.resolve({ count: 0 })
      })
      prisma.category.deleteMany.mockImplementation(() => {
        calls.push('category.deleteMany')
        return Promise.resolve({ count: 0 })
      })
      prisma.globalFilter.deleteMany.mockImplementation(() => {
        calls.push('globalFilter.deleteMany')
        return Promise.resolve({ count: 0 })
      })
      prisma.settings.upsert.mockResolvedValue({})

      await service.importAll(dump)

      expect(calls.indexOf('playlistItem.deleteMany')).toBeLessThan(
        calls.indexOf('playlist.deleteMany'),
      )
      expect(calls.indexOf('playlist.deleteMany')).toBeLessThan(
        calls.indexOf('channelFilter.deleteMany'),
      )
      expect(calls.indexOf('channelFilter.deleteMany')).toBeLessThan(
        calls.indexOf('channel.deleteMany'),
      )
      expect(calls.indexOf('channel.deleteMany')).toBeLessThan(calls.indexOf('category.deleteMany'))
      expect(calls.indexOf('category.deleteMany')).toBeLessThan(
        calls.indexOf('globalFilter.deleteMany'),
      )
    })

    it('should create categories and resolve categoryId for channels', async () => {
      const dump = makeDump({
        categories: [{ name: 'Tech', position: 0, muted: false }],
        channels: [
          {
            name: 'Channel A',
            rssUrl: 'https://youtube.com/feeds/a',
            avatarUrl: null,
            categoryName: 'Tech',
            muted: false,
            filterShorts: false,
            filterLive: false,
            filters: [],
          },
        ],
      })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.category.create.mockResolvedValue({ id: 42, name: 'Tech', position: 0, muted: false })
      prisma.channel.create.mockResolvedValue({ id: 10, name: 'Channel A' })
      prisma.settings.upsert.mockResolvedValue({})

      await service.importAll(dump)

      expect(prisma.category.create).toHaveBeenCalledWith({
        data: { name: 'Tech', position: 0, muted: false },
      })
      expect(prisma.channel.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ categoryId: 42, name: 'Channel A' }),
      })
    })

    it('should create filters linked to the right channel', async () => {
      const dump = makeDump({
        channels: [
          {
            name: 'Channel A',
            rssUrl: 'https://youtube.com/feeds/a',
            avatarUrl: null,
            categoryName: null,
            muted: false,
            filterShorts: false,
            filterLive: false,
            filters: [{ field: 'TITLE', mode: 'BLACKLIST', expressions: ['ads'] }],
          },
        ],
      })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.channel.create.mockResolvedValue({ id: 7, name: 'Channel A' })
      prisma.channelFilter.create.mockResolvedValue({})
      prisma.settings.upsert.mockResolvedValue({})

      await service.importAll(dump)

      expect(prisma.channelFilter.create).toHaveBeenCalledWith({
        data: {
          channelId: 7,
          field: 'TITLE',
          mode: 'BLACKLIST',
          expressions: ['ads'],
        },
      })
    })

    it('should upsert settings from dump', async () => {
      const settings = makeSettings()
      const dump = makeDump({ settings })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.settings.upsert.mockResolvedValue({})

      await service.importAll(dump)

      expect(prisma.settings.upsert).toHaveBeenCalledWith({
        where: { id: 1 },
        create: { id: 1, ...settings },
        update: settings,
      })
    })

    it('should not delete or recreate playlists when none exist', async () => {
      const dump = makeDump()

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.settings.upsert.mockResolvedValue({})

      await service.importAll(dump)

      expect(prisma.playlistItem.deleteMany).not.toHaveBeenCalled()
    })

    it('should call settingsService.update after the transaction when settings are present', async () => {
      const settings = makeSettings()
      const dump = makeDump({ settings })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.settings.upsert.mockResolvedValue({})
      settingsService.update.mockResolvedValue(settings)

      await service.importAll(dump)

      expect(settingsService.update).toHaveBeenCalledWith(settings)
    })

    it('should not call settingsService.update when settings is empty', async () => {
      const dump = makeDump({ settings: {} })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.settings.upsert.mockResolvedValue({})

      await service.importAll(dump)

      expect(settingsService.update).not.toHaveBeenCalled()
    })

    it('should throw BadRequestException when categoryName does not exist in dump', async () => {
      const dump = makeDump({
        categories: [],
        channels: [
          {
            name: 'Orphan Channel',
            rssUrl: 'https://youtube.com/feeds/orphan',
            avatarUrl: null,
            categoryName: 'NonExistent',
            muted: false,
            filterShorts: false,
            filterLive: false,
            filters: [],
          },
        ],
      })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])

      await expect(service.importAll(dump)).rejects.toThrow('Unknown category: NonExistent')
    })

    it('should set categoryId to null when categoryName is null', async () => {
      const dump = makeDump({
        channels: [
          {
            name: 'No Category',
            rssUrl: 'https://youtube.com/feeds/x',
            avatarUrl: null,
            categoryName: null,
            muted: false,
            filterShorts: false,
            filterLive: false,
            filters: [],
          },
        ],
      })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.channel.create.mockResolvedValue({ id: 1, name: 'No Category' })
      prisma.settings.upsert.mockResolvedValue({})

      await service.importAll(dump)

      expect(prisma.channel.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ categoryId: null }),
      })
    })
  })
})
