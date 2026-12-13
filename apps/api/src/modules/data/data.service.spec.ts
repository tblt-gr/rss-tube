import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppDump, ImportOptions } from '@shared/schemas/data.schema'
import { DataExportService } from '@modules/data/data-export.service'
import { DataImportService } from '@modules/data/data-import.service'
import { DataService } from '@modules/data/data.service'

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
    channelCategory: {
      create: vi.fn(),
    },
    channelFilter: {
      create: vi.fn(),
      createMany: mockCreateMany(),
      deleteMany: vi.fn(),
    },
    globalFilter: {
      findMany: vi.fn(),
      create: vi.fn(),
      deleteMany: vi.fn(),
    },
    playlist: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      deleteMany: vi.fn(),
    },
    video: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      createMany: mockCreateMany(),
      update: vi.fn(),
      deleteMany: vi.fn(),
    },
    marker: {
      findMany: vi.fn(),
      create: vi.fn(),
      createMany: mockCreateMany(),
      deleteMany: vi.fn(),
    },
    playlistItem: {
      findMany: vi.fn(),
      create: vi.fn(),
      createMany: mockCreateMany(),
      deleteMany: vi.fn(),
    },
    settings: {
      upsert: vi.fn(),
      deleteMany: vi.fn(),
    },
    watchSession: {
      findMany: vi.fn(),
      create: vi.fn(),
      createMany: mockCreateMany(),
      deleteMany: vi.fn(),
    },
    $transaction: vi.fn(),
  }
}

function mockCreateMany() {
  return vi.fn((args: { data: unknown[] }) =>
    Promise.resolve({ count: Array.isArray(args?.data) ? args.data.length : 0 }),
  )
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
    feedColumns: 4,
    defaultPlaybackSpeed: 1.0,
    hideNoDescriptionGlobal: false,
    autoDeleteEnabled: false,
    googleApiKeyConfigured: false,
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

function makeVideo(
  overrides: Partial<{
    id: number
    youtubeId: string
    channelId: number | null
    channelYoutubeId: string | null
    channel: { youtubeId: string } | null
    channelName: string
    channelAvatarUrl: string | null
    title: string
    description: string | null
    thumbnailUrl: string | null
    publishedAt: Date
    duration: number | null
    viewCount: number | null
    isHidden: boolean
    isShort: boolean
    isLive: boolean
    watchedAt: Date | null
    savedPosition: number | null
    markers: { id: number; videoId: number; position: number; note: string | null }[]
  }> = {},
) {
  return {
    id: 1,
    youtubeId: 'abc123',
    channelId: null,
    channelYoutubeId: null,
    channel: null,
    channelName: 'Test Channel',
    channelAvatarUrl: null,
    title: 'Test Video',
    description: null,
    thumbnailUrl: null,
    publishedAt: new Date('2024-01-01T00:00:00.000Z'),
    duration: null,
    viewCount: null,
    isHidden: false,
    isShort: false,
    isLive: false,
    watchedAt: null,
    savedPosition: null,
    markers: [],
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
    const importService = new DataImportService(prisma as never, settingsService as never)
    const exportService = new DataExportService(prisma as never, settingsService as never)
    service = new DataService(prisma as never, importService, exportService)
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
      prisma.playlist.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([])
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

      const { googleApiKeyConfigured: _flag, ...expected } = settings
      expect(settingsService.findOne).toHaveBeenCalledTimes(1)
      expect(result).toEqual(expected)
      expect(result).not.toHaveProperty('googleApiKeyConfigured')
    })
  })

  describe('importSettings', () => {
    it('should delegate to settingsService.update', async () => {
      const dto = { feedColumns: 5 }
      const updated = { ...makeSettings(), feedColumns: 5 }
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
      prisma.video.findMany.mockResolvedValue([])
      prisma.watchSession.findMany.mockResolvedValue([])
      const result = await service.exportAll()

      const { googleApiKeyConfigured: _flag, ...expectedSettings } = settings
      expect(result.version).toBe('1')
      expect(typeof result.exportedAt).toBe('string')
      expect(result.settings).toEqual(expectedSettings)
      expect(result.settings).not.toHaveProperty('googleApiKeyConfigured')
    })

    it('should map categoryNames on channels from junction table', async () => {
      settingsService.findOne.mockResolvedValue(makeSettings())
      prisma.category.findMany.mockResolvedValue([])
      prisma.channel.findMany.mockResolvedValue([
        {
          id: 10,
          name: 'Channel A',
          youtubeId: 'UCchannelA',
          avatarUrl: null,
          categories: [{ category: { name: 'Tech' } }],
          muted: false,
          filterShorts: false,
          filterLive: false,
          lastFetchedAt: null,
          filters: [],
        },
        {
          id: 11,
          name: 'Channel B',
          youtubeId: 'UCchannelB',
          avatarUrl: null,
          categories: [],
          muted: true,
          filterShorts: true,
          filterLive: false,
          lastFetchedAt: null,
          filters: [{ field: 'TITLE', mode: 'BLACKLIST', expressions: ['spam'] }],
        },
      ])
      prisma.globalFilter.findMany.mockResolvedValue([])
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.video.findMany.mockResolvedValue([])
      prisma.watchSession.findMany.mockResolvedValue([])
      const result = await service.exportAll()

      expect(result.channels).toHaveLength(2)
      expect(result.channels[0].categoryNames).toEqual(['Tech'])
      expect(result.channels[1].categoryNames).toEqual([])
      expect(result.channels[0].filterShorts).toBe(false)
      expect(result.channels[0].filterLive).toBe(false)
      expect(result.channels[1].filterShorts).toBe(true)
      expect(result.channels[1].filterLive).toBe(false)
      expect(result.channels[0].lastFetchedAt).toBeNull()
      expect(result.channels[1].filters).toHaveLength(1)
      expect(result.channels[1].filters[0].expressions).toEqual(['spam'])
    })

    it('should export all playlists with type and items', async () => {
      settingsService.findOne.mockResolvedValue(makeSettings())
      prisma.category.findMany.mockResolvedValue([])
      prisma.channel.findMany.mockResolvedValue([])
      prisma.globalFilter.findMany.mockResolvedValue([])
      prisma.playlist.findMany.mockResolvedValue([
        {
          id: 5,
          name: 'My List',
          slug: 'my-list',
          type: PlaylistType.DEFAULT,
          thumbnailVideo: { youtubeId: 'abc123' },
          items: [{ video: { youtubeId: 'abc123' }, position: 0 }],
        },
        {
          id: 6,
          name: 'Watch Later',
          slug: 'watch-later',
          type: PlaylistType.WATCH_LATER,
          thumbnailVideo: null,
          items: [],
        },
        {
          id: 7,
          name: 'Likes',
          slug: 'likes',
          type: PlaylistType.LIKES,
          thumbnailVideo: { youtubeId: 'def456' },
          items: [{ video: { youtubeId: 'def456' }, position: 0 }],
        },
      ])
      prisma.video.findMany.mockResolvedValue([])
      prisma.watchSession.findMany.mockResolvedValue([])
      const result = await service.exportAll()

      expect(prisma.playlist.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { createdAt: 'asc' },
          include: expect.objectContaining({ items: expect.anything() }),
        }),
      )
      expect(result.playlists).toHaveLength(3)
      expect(result.playlists[0].type).toBe(PlaylistType.DEFAULT)
      expect(result.playlists[0].thumbnailVideoYoutubeId).toBe('abc123')
      expect(result.playlists[0]).not.toHaveProperty('thumbnailUrl')
      expect(result.playlists[0].items).toHaveLength(1)
      expect(result.playlists[0].items![0].videoYoutubeId).toBe('abc123')
      expect(result.playlists[2].type).toBe(PlaylistType.LIKES)
      expect(result.playlists[2].thumbnailVideoYoutubeId).toBe('def456')
      expect(result.playlists[2].items![0].videoYoutubeId).toBe('def456')
    })

    it('should export videos and markers', async () => {
      settingsService.findOne.mockResolvedValue(makeSettings())
      prisma.category.findMany.mockResolvedValue([])
      prisma.channel.findMany.mockResolvedValue([])
      prisma.globalFilter.findMany.mockResolvedValue([])
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.video.findMany.mockResolvedValue([
        makeVideo({
          youtubeId: 'vid1',
          publishedAt: new Date('2024-01-01T00:00:00.000Z'),
          markers: [{ id: 1, videoId: 1, position: 30, note: 'test note' }],
        }),
      ])
      prisma.watchSession.findMany.mockResolvedValue([])
      const result = await service.exportAll()

      expect(result.videos).toHaveLength(1)
      expect(result.videos![0].youtubeId).toBe('vid1')
      expect(result.videos![0]).not.toHaveProperty('thumbnailUrl')
      expect(result.videos![0].publishedAt).toBe('2024-01-01T00:00:00.000Z')
      expect(result.markers).toHaveLength(1)
      expect(result.markers![0].videoYoutubeId).toBe('vid1')
      expect(result.markers![0].position).toBe(30)
      expect(result.markers![0].note).toBe('test note')
    })

    it('should fall back to the related channel YouTube id when exporting legacy videos', async () => {
      settingsService.findOne.mockResolvedValue(makeSettings())
      prisma.category.findMany.mockResolvedValue([])
      prisma.channel.findMany.mockResolvedValue([])
      prisma.globalFilter.findMany.mockResolvedValue([])
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.video.findMany.mockResolvedValue([
        makeVideo({
          channelId: 12,
          channelYoutubeId: null,
          channel: { youtubeId: 'UClegacyChannel' },
        }),
      ])
      prisma.watchSession.findMany.mockResolvedValue([])

      const result = await service.exportAll()

      expect(result.videos![0].channelYoutubeId).toBe('UClegacyChannel')
    })

    it('should export markers from multiple videos', async () => {
      settingsService.findOne.mockResolvedValue(makeSettings())
      prisma.category.findMany.mockResolvedValue([])
      prisma.channel.findMany.mockResolvedValue([])
      prisma.globalFilter.findMany.mockResolvedValue([])
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.video.findMany.mockResolvedValue([
        makeVideo({
          id: 1,
          youtubeId: 'vid1',
          publishedAt: new Date('2024-01-01T00:00:00.000Z'),
          markers: [{ id: 1, videoId: 1, position: 10, note: null }],
        }),
        makeVideo({
          id: 2,
          youtubeId: 'vid2',
          publishedAt: new Date('2024-01-02T00:00:00.000Z'),
          markers: [{ id: 2, videoId: 2, position: 20, note: 'chapter' }],
        }),
      ])
      prisma.watchSession.findMany.mockResolvedValue([])
      const result = await service.exportAll()

      expect(result.markers).toHaveLength(2)
      expect(result.markers![0].videoYoutubeId).toBe('vid1')
      expect(result.markers![1].videoYoutubeId).toBe('vid2')
    })
  })

  describe('filter enabled state', () => {
    const importedChannel = (youtubeId: string, isEnabled: boolean) => ({
      name: 'Channel A',
      youtubeId,
      avatarUrl: null,
      categoryNames: [],
      muted: false,
      filterShorts: false,
      filterLive: false,
      lastFetchedAt: null,
      filters: [
        { field: 'TITLE' as const, mode: 'BLACKLIST' as const, expressions: ['ads'], isEnabled },
      ],
    })

    beforeEach(() => {
      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.playlist.findFirst.mockResolvedValue(null)
      prisma.category.findMany.mockResolvedValue([])
      prisma.channel.findMany.mockResolvedValue([])
      prisma.video.findMany.mockResolvedValue([])
      prisma.globalFilter.findMany.mockResolvedValue([])
      prisma.channel.create.mockResolvedValue({ id: 7 })
      prisma.settings.upsert.mockResolvedValue({})
    })

    it('exports the enabled state of channel and global filters', async () => {
      settingsService.findOne.mockResolvedValue(makeSettings())
      prisma.category.findMany.mockResolvedValue([])
      prisma.channel.findMany.mockResolvedValue([
        {
          ...importedChannel('UCchannelA', false),
          id: 10,
          bannerUrl: null,
          categories: [],
        },
      ])
      prisma.globalFilter.findMany.mockResolvedValue([
        { field: 'TITLE', expressions: ['spam'], isEnabled: false },
      ])
      prisma.watchSession.findMany.mockResolvedValue([])

      const result = await service.exportAll()

      expect(result.channels[0].filters[0].isEnabled).toBe(false)
      expect(result.globalFilters[0].isEnabled).toBe(false)
    })

    it.each<ImportOptions['mode']>(['replace', 'merge'])(
      'restores the enabled state on %s imports',
      async (mode) => {
        const dump = makeDump({
          channels: [importedChannel('UCchannelA', false)],
          globalFilters: [{ field: 'TITLE', expressions: ['spam'], isEnabled: false }],
        })

        await service.importAll(dump, {
          mode,
          types: ['categoriesAndChannels', 'globalFilters'],
        })

        expect(prisma.channelFilter.createMany).toHaveBeenCalledWith({
          data: [expect.objectContaining({ channelId: 7, isEnabled: false })],
        })
        expect(prisma.globalFilter.create).toHaveBeenCalledWith({
          data: { field: 'TITLE', expressions: ['spam'], isEnabled: false },
        })
      },
    )

    it('keeps the existing row untouched when a merged global filter already exists', async () => {
      prisma.globalFilter.findMany.mockResolvedValue([{ field: 'TITLE', expressions: ['spam'] }])
      const dump = makeDump({
        globalFilters: [{ field: 'TITLE', expressions: ['spam'], isEnabled: false }],
      })

      const result = await service.importAll(dump, { mode: 'merge', types: ['globalFilters'] })

      expect(prisma.globalFilter.create).not.toHaveBeenCalled()
      expect(result.globalFilters.skipped).toBe(1)
    })
  })

  describe('importAll', () => {
    it('should run inside a transaction', async () => {
      const dump = makeDump()
      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.playlist.findFirst.mockResolvedValue(null)

      await service.importAll(dump)

      expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    })

    it('should delete existing data in correct order', async () => {
      const dump = makeDump()
      const calls: string[] = []

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany
        .mockResolvedValueOnce([{ id: 1, type: PlaylistType.DEFAULT }])
        .mockResolvedValueOnce([])
      prisma.playlist.findFirst.mockResolvedValue(null)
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
      prisma.marker.deleteMany.mockImplementation(() => {
        calls.push('marker.deleteMany')
        return Promise.resolve({ count: 0 })
      })
      prisma.video.deleteMany.mockImplementation(() => {
        calls.push('video.deleteMany')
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
      expect(calls.indexOf('globalFilter.deleteMany')).toBeLessThan(
        calls.indexOf('marker.deleteMany'),
      )
      expect(calls.indexOf('marker.deleteMany')).toBeLessThan(calls.indexOf('video.deleteMany'))
    })

    it('should create categories and assign channelCategory for channels', async () => {
      const dump = makeDump({
        categories: [{ name: 'Tech', position: 0, muted: false }],
        channels: [
          {
            name: 'Channel A',
            youtubeId: 'UCchannelA',
            avatarUrl: null,
            categoryNames: ['Tech'],
            muted: false,
            filterShorts: false,
            filterLive: false,
            lastFetchedAt: null,
            filters: [],
          },
        ],
      })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.playlist.findFirst.mockResolvedValue(null)
      prisma.category.create.mockResolvedValue({ id: 42, name: 'Tech', position: 0, muted: false })
      prisma.channel.create.mockResolvedValue({ id: 10, name: 'Channel A' })
      prisma.channelCategory.create.mockResolvedValue({})
      prisma.settings.upsert.mockResolvedValue({})

      await service.importAll(dump)

      expect(prisma.category.create).toHaveBeenCalledWith({
        data: { name: 'Tech', position: 0, muted: false },
      })
      expect(prisma.channel.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ name: 'Channel A' }),
      })
      expect(prisma.channelCategory.create).toHaveBeenCalledWith({
        data: { channelId: 10, categoryId: 42 },
      })
    })

    it('should create filters linked to the right channel', async () => {
      const dump = makeDump({
        channels: [
          {
            name: 'Channel A',
            youtubeId: 'UCchannelA',
            avatarUrl: null,
            categoryName: null,
            muted: false,
            filterShorts: false,
            filterLive: false,
            lastFetchedAt: null,
            filters: [{ field: 'TITLE', mode: 'BLACKLIST', expressions: ['ads'] }],
          },
        ],
      })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.playlist.findFirst.mockResolvedValue(null)
      prisma.channel.create.mockResolvedValue({ id: 7, name: 'Channel A' })
      prisma.settings.upsert.mockResolvedValue({})

      await service.importAll(dump)

      expect(prisma.channelFilter.createMany).toHaveBeenCalledWith({
        data: [
          {
            channelId: 7,
            field: 'TITLE',
            mode: 'BLACKLIST',
            expressions: ['ads'],
          },
        ],
      })
    })

    it('should upsert settings from dump', async () => {
      const settings = makeSettings()
      const dump = makeDump({ settings })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.playlist.findFirst.mockResolvedValue(null)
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
      prisma.playlist.findFirst.mockResolvedValue(null)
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
      prisma.playlist.findFirst.mockResolvedValue(null)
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
      prisma.playlist.findFirst.mockResolvedValue(null)
      prisma.settings.upsert.mockResolvedValue({})

      await service.importAll(dump)

      expect(settingsService.update).not.toHaveBeenCalled()
    })

    it('should not call settingsService.update when settings type is not selected', async () => {
      const options: ImportOptions = { mode: 'replace', types: ['categoriesAndChannels'] }
      const dump = makeDump({ settings: makeSettings() })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.playlist.findFirst.mockResolvedValue(null)
      prisma.settings.upsert.mockResolvedValue({})

      await service.importAll(dump, options)

      expect(settingsService.update).not.toHaveBeenCalled()
    })

    it('should throw BadRequestException when categoryName does not exist in dump', async () => {
      const dump = makeDump({
        categories: [],
        channels: [
          {
            name: 'Orphan Channel',
            youtubeId: 'UCorphan',
            avatarUrl: null,
            categoryName: 'NonExistent',
            muted: false,
            filterShorts: false,
            filterLive: false,
            lastFetchedAt: null,
            filters: [],
          },
        ],
      })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.playlist.findFirst.mockResolvedValue(null)

      await expect(service.importAll(dump)).rejects.toThrow('Unknown category: NonExistent')
    })

    it('should throw BadRequestException when categoryName does not exist in merge mode', async () => {
      const mergeOptions: ImportOptions = { mode: 'merge', types: ['categoriesAndChannels'] }
      const dump = makeDump({
        categories: [],
        channels: [
          {
            name: 'Orphan Channel',
            youtubeId: 'UCorphan',
            avatarUrl: null,
            categoryNames: ['NonExistent'],
            muted: false,
            filterShorts: false,
            filterLive: false,
            lastFetchedAt: null,
            filters: [],
          },
        ],
      })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.playlist.findFirst.mockResolvedValue(null)
      prisma.category.findMany.mockResolvedValue([])
      prisma.channel.findMany.mockResolvedValue([])
      prisma.channel.create.mockResolvedValue({ id: 1, name: 'Orphan Channel' })

      await expect(service.importAll(dump, mergeOptions)).rejects.toThrow(
        'Unknown category: NonExistent',
      )
    })

    it('should skip channelCategory when no categories assigned', async () => {
      const dump = makeDump({
        channels: [
          {
            name: 'No Category',
            youtubeId: 'UCnoCategory',
            avatarUrl: null,
            categoryNames: [],
            muted: false,
            filterShorts: false,
            filterLive: false,
            lastFetchedAt: null,
            filters: [],
          },
        ],
      })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.playlist.findFirst.mockResolvedValue(null)
      prisma.channel.create.mockResolvedValue({ id: 1, name: 'No Category' })
      prisma.settings.upsert.mockResolvedValue({})

      await service.importAll(dump)

      expect(prisma.channelCategory.create).not.toHaveBeenCalled()
    })

    it('should reject imported channels without a YouTube id', async () => {
      const dump = makeDump({
        channels: [
          {
            name: 'Invalid Channel',
            youtubeId: '   ',
            avatarUrl: null,
            categoryName: null,
            muted: false,
            filterShorts: false,
            filterLive: false,
            lastFetchedAt: null,
            filters: [],
          },
        ],
      })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.playlist.findFirst.mockResolvedValue(null)

      await expect(service.importAll(dump)).rejects.toThrow('Invalid YouTube channel id')
      expect(prisma.channel.create).not.toHaveBeenCalled()
    })

    it('should create videos with channelId null and build youtubeId map', async () => {
      const dump = makeDump({
        videos: [
          {
            youtubeId: 'vid1',
            channelYoutubeId: null,
            channelName: 'Test Channel',
            channelAvatarUrl: null,
            channelYoutubeUrl: null,
            title: 'Test Video',
            description: null,
            thumbnailUrl: null,
            publishedAt: '2024-01-01T00:00:00.000Z',
            duration: null,
            viewCount: null,
            isHidden: false,
            isShort: false,
            isLive: false,
            watchedAt: null,
            savedPosition: null,
          },
        ],
      })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.playlist.findFirst.mockResolvedValue(null)
      prisma.video.findMany.mockResolvedValue([{ id: 10, youtubeId: 'vid1' }])
      prisma.settings.upsert.mockResolvedValue({})

      await service.importAll(dump)

      expect(prisma.video.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            youtubeId: 'vid1',
            channelId: null,
            channelName: 'Test Channel',
            publishedAt: new Date('2024-01-01T00:00:00.000Z'),
          }),
        ],
        skipDuplicates: true,
      })
      expect(prisma.video.createMany.mock.calls[0][0].data[0]).not.toHaveProperty('thumbnailUrl')
    })

    it('batches video createMany and the id reload in chunks of 1000', async () => {
      const videos = Array.from({ length: 2500 }, (_, i) => ({
        youtubeId: `vid${i}`,
        channelYoutubeId: null,
        channelName: 'Test',
        channelAvatarUrl: null,
        channelYoutubeUrl: null,
        title: `Video ${i}`,
        description: null,
        thumbnailUrl: null,
        publishedAt: '2024-01-01T00:00:00.000Z',
        duration: null,
        viewCount: null,
        isHidden: false,
        isShort: false,
        isLive: false,
        watchedAt: null,
        savedPosition: null,
      }))
      const dump = makeDump({ videos })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.playlist.findFirst.mockResolvedValue(null)
      prisma.video.findMany.mockResolvedValue([])
      prisma.settings.upsert.mockResolvedValue({})

      const result = await service.importAll(dump)

      expect(prisma.video.createMany).toHaveBeenCalledTimes(3)
      expect(prisma.video.createMany.mock.calls.map((c) => c[0].data.length)).toEqual([
        1000, 1000, 500,
      ])
      expect(prisma.video.findMany).toHaveBeenCalledTimes(3)
      for (const call of prisma.video.findMany.mock.calls) {
        expect(call[0].where.youtubeId.in.length).toBeLessThanOrEqual(1000)
      }
      expect(result.videos.created).toBe(2500)
    })

    it('imports legacy playlist thumbnailUrl as a custom thumbnail video id', async () => {
      const dump = makeDump({
        videos: [
          {
            youtubeId: 'abc12345678',
            channelYoutubeId: null,
            channelName: 'Test',
            channelAvatarUrl: null,
            channelYoutubeUrl: null,
            title: 'Video',
            description: null,
            thumbnailUrl: null,
            publishedAt: '2024-01-01T00:00:00.000Z',
            duration: null,
            viewCount: null,
            isHidden: false,
            isShort: false,
            isLive: false,
            watchedAt: null,
            savedPosition: null,
          },
        ],
        playlists: [
          {
            name: 'My List',
            slug: 'my-list',
            type: 'DEFAULT',
            thumbnailUrl: 'https://i3.ytimg.com/vi/abc12345678/mqdefault.jpg',
            items: [{ videoYoutubeId: 'abc12345678', position: 0 }],
          },
        ],
      })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.playlist.findFirst.mockResolvedValue(null)
      prisma.playlist.create.mockResolvedValue({ id: 40, slug: 'my-list' })
      prisma.video.findMany.mockResolvedValue([{ id: 10, youtubeId: 'abc12345678' }])
      prisma.settings.upsert.mockResolvedValue({})

      await service.importAll(dump)

      expect(prisma.playlist.update).toHaveBeenCalledWith({
        where: { id: 40 },
        data: { thumbnailVideoId: 10 },
      })
    })

    it('does not set thumbnailVideoId when playlist has no items', async () => {
      const dump = makeDump({
        playlists: [
          {
            name: 'My List',
            slug: 'my-list',
            type: 'DEFAULT',
            thumbnailVideoYoutubeId: 'abc12345678',
          },
        ],
      })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.playlist.findFirst.mockResolvedValue(null)
      prisma.playlist.create.mockResolvedValue({ id: 40, slug: 'my-list' })
      prisma.settings.upsert.mockResolvedValue({})

      await service.importAll(dump)

      expect(prisma.playlist.update).not.toHaveBeenCalled()
    })

    it('should create markers linked to video by youtubeId', async () => {
      const dump = makeDump({
        videos: [
          {
            youtubeId: 'vid1',
            channelYoutubeId: null,
            channelName: 'Test Channel',
            channelAvatarUrl: null,
            channelYoutubeUrl: null,
            title: 'Test Video',
            description: null,
            thumbnailUrl: null,
            publishedAt: '2024-01-01T00:00:00.000Z',
            duration: null,
            viewCount: null,
            isHidden: false,
            isShort: false,
            isLive: false,
            watchedAt: null,
            savedPosition: null,
          },
        ],
        markers: [{ videoYoutubeId: 'vid1', position: 42, note: 'my note' }],
      })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.playlist.findFirst.mockResolvedValue(null)
      prisma.video.findMany.mockResolvedValue([{ id: 99, youtubeId: 'vid1' }])
      prisma.settings.upsert.mockResolvedValue({})

      await service.importAll(dump)

      expect(prisma.marker.createMany).toHaveBeenCalledWith({
        data: [{ videoId: 99, position: 42, note: 'my note' }],
      })
    })

    it('should skip markers for videos not in the dump', async () => {
      const dump = makeDump({
        videos: [],
        markers: [{ videoYoutubeId: 'missing-vid', position: 10, note: null }],
      })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.playlist.findFirst.mockResolvedValue(null)
      prisma.settings.upsert.mockResolvedValue({})

      await service.importAll(dump)

      expect(prisma.marker.createMany).not.toHaveBeenCalled()
    })

    it('should add items to WATCH_LATER playlist from dump', async () => {
      const dump = makeDump({
        videos: [
          {
            youtubeId: 'vid1',
            channelYoutubeId: null,
            channelName: 'Test',
            channelAvatarUrl: null,
            channelYoutubeUrl: null,
            title: 'Video',
            description: null,
            thumbnailUrl: null,
            publishedAt: '2024-01-01T00:00:00.000Z',
            duration: null,
            viewCount: null,
            isHidden: false,
            isShort: false,
            isLive: false,
            watchedAt: null,
            savedPosition: null,
          },
        ],
        playlists: [
          {
            name: 'Watch Later',
            slug: 'watch-later',
            type: 'WATCH_LATER',
            items: [{ videoYoutubeId: 'vid1', position: 0 }],
          },
        ],
      })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.playlist.findFirst
        .mockResolvedValueOnce({ id: 20, type: PlaylistType.WATCH_LATER })
        .mockResolvedValueOnce(null)
      prisma.video.findMany.mockResolvedValue([{ id: 5, youtubeId: 'vid1' }])
      prisma.settings.upsert.mockResolvedValue({})

      await service.importAll(dump)

      expect(prisma.playlistItem.createMany).toHaveBeenCalledWith({
        data: [{ playlistId: 20, videoId: 5, position: 0, addedAt: expect.any(Date) }],
      })
    })

    it('should add items to LIKES playlist from dump', async () => {
      const dump = makeDump({
        videos: [
          {
            youtubeId: 'liked1',
            channelYoutubeId: null,
            channelName: 'Test',
            channelAvatarUrl: null,
            channelYoutubeUrl: null,
            title: 'Liked Video',
            description: null,
            thumbnailUrl: null,
            publishedAt: '2024-01-01T00:00:00.000Z',
            duration: null,
            viewCount: null,
            isHidden: false,
            isShort: false,
            isLive: false,
            watchedAt: null,
            savedPosition: null,
          },
        ],
        playlists: [
          {
            name: 'Likes',
            slug: 'likes',
            type: 'LIKES',
            items: [{ videoYoutubeId: 'liked1', position: 0 }],
          },
        ],
      })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.playlist.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 30, type: PlaylistType.LIKES })
      prisma.video.findMany.mockResolvedValue([{ id: 7, youtubeId: 'liked1' }])
      prisma.settings.upsert.mockResolvedValue({})

      await service.importAll(dump)

      expect(prisma.playlistItem.createMany).toHaveBeenCalledWith({
        data: [{ playlistId: 30, videoId: 7, position: 0, addedAt: expect.any(Date) }],
      })
    })

    it('assigns increasing addedAt to preserve playlist item order under date-added sort', async () => {
      const dump = makeDump({
        videos: ['a', 'b', 'c'].map((id) => ({
          youtubeId: id,
          channelYoutubeId: null,
          channelName: 'Test',
          channelAvatarUrl: null,
          channelYoutubeUrl: null,
          title: id,
          description: null,
          thumbnailUrl: null,
          publishedAt: '2024-01-01T00:00:00.000Z',
          duration: null,
          viewCount: null,
          isHidden: false,
          isShort: false,
          isLive: false,
          watchedAt: null,
          savedPosition: null,
        })),
        playlists: [
          {
            name: 'My List',
            slug: 'my-list',
            type: 'DEFAULT',
            items: [
              { videoYoutubeId: 'a', position: 0 },
              { videoYoutubeId: 'b', position: 1 },
              { videoYoutubeId: 'c', position: 2 },
            ],
          },
        ],
      })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.playlist.findFirst.mockResolvedValue(null)
      prisma.playlist.create.mockResolvedValue({ id: 40, slug: 'my-list' })
      prisma.video.findMany.mockResolvedValue([
        { id: 1, youtubeId: 'a' },
        { id: 2, youtubeId: 'b' },
        { id: 3, youtubeId: 'c' },
      ])
      prisma.settings.upsert.mockResolvedValue({})

      await service.importAll(dump)

      const { data } = prisma.playlistItem.createMany.mock.calls[0][0]
      expect(data.map((d: { videoId: number }) => d.videoId)).toEqual([1, 2, 3])
      expect(data[0].addedAt.getTime()).toBeLessThan(data[1].addedAt.getTime())
      expect(data[1].addedAt.getTime()).toBeLessThan(data[2].addedAt.getTime())
    })

    it('should skip playlist items for videos not in dump', async () => {
      const dump = makeDump({
        videos: [],
        playlists: [
          {
            name: 'My List',
            slug: 'my-list',
            type: 'DEFAULT',
            items: [{ videoYoutubeId: 'missing', position: 0 }],
          },
        ],
      })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.playlist.findFirst.mockResolvedValue(null)
      prisma.playlist.create.mockResolvedValue({ id: 50, name: 'My List', slug: 'my-list' })
      prisma.settings.upsert.mockResolvedValue({})

      await service.importAll(dump)

      expect(prisma.playlistItem.createMany).not.toHaveBeenCalled()
    })

    it('should clear WATCH_LATER and LIKES items before importing', async () => {
      const dump = makeDump()

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([
        { id: 20, type: PlaylistType.WATCH_LATER },
        { id: 21, type: PlaylistType.LIKES },
      ])
      prisma.playlist.findFirst.mockResolvedValue(null)
      prisma.playlistItem.deleteMany.mockResolvedValue({ count: 0 })
      prisma.settings.upsert.mockResolvedValue({})

      await service.importAll(dump)

      expect(prisma.playlistItem.deleteMany).toHaveBeenCalledWith({
        where: { playlistId: { in: [20, 21] } },
      })
    })

    it('should return an ImportSummary with counts', async () => {
      const dump = makeDump({
        categories: [{ name: 'Tech', position: 0, muted: false }],
        channels: [
          {
            name: 'Channel A',
            youtubeId: 'UCchannelA',
            avatarUrl: null,
            categoryName: null,
            muted: false,
            filterShorts: false,
            filterLive: false,
            lastFetchedAt: null,
            filters: [],
          },
        ],
      })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.playlist.findMany.mockResolvedValue([])
      prisma.playlist.findFirst.mockResolvedValue(null)
      prisma.category.create.mockResolvedValue({ id: 1, name: 'Tech', position: 0, muted: false })
      prisma.channel.create.mockResolvedValue({ id: 10, name: 'Channel A' })
      prisma.settings.upsert.mockResolvedValue({})
      settingsService.update.mockResolvedValue(makeSettings())

      const result = await service.importAll(dump)

      expect(result).toMatchObject({
        categories: { created: 1, skipped: 0 },
        channels: { created: 1, skipped: 0 },
      })
    })

    it('should skip existing categories and channels in merge mode', async () => {
      const mergeOptions: ImportOptions = {
        mode: 'merge',
        types: ['categoriesAndChannels'],
      }
      const dump = makeDump({
        categories: [{ name: 'Tech', position: 0, muted: false }],
        channels: [
          {
            name: 'Existing Channel',
            youtubeId: 'UCexisting',
            avatarUrl: null,
            categoryName: null,
            muted: false,
            filterShorts: false,
            filterLive: false,
            lastFetchedAt: null,
            filters: [],
          },
          {
            name: 'New Channel',
            youtubeId: 'UCnew',
            avatarUrl: null,
            categoryName: null,
            muted: false,
            filterShorts: false,
            filterLive: false,
            lastFetchedAt: null,
            filters: [],
          },
        ],
      })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.category.findMany.mockResolvedValue([{ id: 1, name: 'Tech' }])
      prisma.channel.findMany.mockResolvedValue([{ id: 10, youtubeId: 'UCexisting' }])
      prisma.channel.create.mockResolvedValue({ id: 20, name: 'New Channel' })

      const result = await service.importAll(dump, mergeOptions)

      expect(prisma.category.create).not.toHaveBeenCalled()
      expect(result.categories.skipped).toBe(1)
      expect(result.channels.skipped).toBe(1)
      expect(result.channels.created).toBe(1)
    })

    it('should skip duplicate global filters in merge mode', async () => {
      const mergeOptions: ImportOptions = {
        mode: 'merge',
        types: ['globalFilters'],
      }
      const dump = makeDump({
        globalFilters: [
          { field: 'TITLE', expressions: ['spam'] },
          { field: 'TITLE', expressions: ['new'] },
        ],
      })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.channel.findMany.mockResolvedValue([])
      prisma.video.findMany.mockResolvedValue([])
      prisma.globalFilter.findMany.mockResolvedValue([{ field: 'TITLE', expressions: ['spam'] }])
      prisma.globalFilter.create.mockResolvedValue({ id: 5 })

      const result = await service.importAll(dump, mergeOptions)

      expect(prisma.globalFilter.create).toHaveBeenCalledTimes(1)
      expect(result.globalFilters.skipped).toBe(1)
      expect(result.globalFilters.created).toBe(1)
    })

    it('should rename conflicting playlists in merge mode', async () => {
      const mergeOptions: ImportOptions = {
        mode: 'merge',
        types: ['playlists'],
      }
      const dump = makeDump({
        playlists: [{ name: 'My List', slug: 'my-list', type: 'DEFAULT', items: [] }],
      })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.channel.findMany.mockResolvedValue([])
      prisma.video.findMany.mockResolvedValue([])
      prisma.playlist.findMany.mockResolvedValue([
        { id: 1, name: 'My List', slug: 'my-list', type: 'DEFAULT' },
      ])
      prisma.playlist.findFirst.mockResolvedValue(null)
      prisma.playlist.create.mockResolvedValue({ id: 2, name: 'My List (2)', slug: 'my-list-2' })

      const result = await service.importAll(dump, mergeOptions)

      expect(prisma.playlist.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ name: 'My List (2)', slug: 'my-list-2' }),
        }),
      )
      expect(result.playlists.renamed).toBe(1)
    })

    it('should skip duplicate markers in merge mode', async () => {
      const mergeOptions: ImportOptions = {
        mode: 'merge',
        types: ['markers'],
      }
      const dump = makeDump({
        markers: [
          { videoYoutubeId: 'vid1', position: 30, note: null },
          { videoYoutubeId: 'vid1', position: 60, note: 'new' },
        ],
      })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.channel.findMany.mockResolvedValue([])
      prisma.video.findMany.mockResolvedValue([{ id: 10, youtubeId: 'vid1' }])
      prisma.marker.findMany.mockResolvedValue([{ videoId: 10, position: 30 }])

      const result = await service.importAll(dump, mergeOptions)

      expect(prisma.marker.createMany).toHaveBeenCalledTimes(1)
      expect(prisma.marker.createMany).toHaveBeenCalledWith({
        data: [{ videoId: 10, position: 60, note: 'new' }],
      })
      expect(result.markers.skipped).toBe(1)
      expect(result.markers.created).toBe(1)
    })

    it('should only process selected types', async () => {
      const options: ImportOptions = {
        mode: 'replace',
        types: ['settings'],
      }
      const dump = makeDump({
        categories: [{ name: 'Tech', position: 0, muted: false }],
        channels: [],
      })

      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
        await fn(prisma)
      })
      prisma.channel.findMany.mockResolvedValue([])
      prisma.video.findMany.mockResolvedValue([])
      prisma.settings.upsert.mockResolvedValue({})
      settingsService.update.mockResolvedValue(makeSettings())

      await service.importAll(dump, options)

      expect(prisma.category.create).not.toHaveBeenCalled()
      expect(prisma.category.deleteMany).not.toHaveBeenCalled()
      expect(prisma.settings.upsert).toHaveBeenCalledTimes(1)
    })
  })
})
