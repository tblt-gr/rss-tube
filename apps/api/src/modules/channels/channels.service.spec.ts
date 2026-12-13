import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common'
import { ChannelsService } from '@modules/channels/channels.service'

function createMockPrisma() {
  return {
    channel: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    channelCategory: {
      createMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    category: {
      findMany: vi.fn(),
    },
    video: {
      findMany: vi.fn(),
      createMany: vi.fn(),
      deleteMany: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    globalFilter: {
      findMany: vi.fn(),
    },
    $transaction: vi.fn(),
  }
}

function createMockRss() {
  return {
    fetchChannelVideos: vi.fn(),
  }
}

function createMockFeedService() {
  return {
    upsertChannelVideos: vi.fn(),
  }
}

function createMockSettings() {
  return {
    findOne: vi.fn(),
  }
}

function createMockYoutubeMetadata() {
  return {
    resolveChannelMeta: vi.fn(),
  }
}

function createMockEvents() {
  return {
    emitChannelsMetadataProgress: vi.fn(),
    emitChannelsMetadataComplete: vi.fn(),
  }
}

function createMockConfig() {
  return {
    get: vi.fn().mockReturnValue(undefined),
  }
}

function makeChannel(
  overrides: Partial<{
    id: number
    name: string
    youtubeId: string | null
    avatarUrl: string | null
    bannerUrl: string | null
    categories: { categoryId: number }[]
    muted: boolean
    filterShorts: boolean
    filterLive: boolean
    createdAt: Date
    updatedAt: Date
  }> = {},
) {
  return {
    id: 1,
    name: 'Test Channel',
    youtubeId: 'UC123',
    avatarUrl: null,
    bannerUrl: null,
    categories: [] as { categoryId: number }[],
    muted: false,
    filterShorts: false,
    filterLive: false,
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    ...overrides,
  }
}

function makeChannelFilter(
  overrides: Partial<{
    id: number
    channelId: number
    field: 'TITLE' | 'DESCRIPTION'
    mode: 'WHITELIST' | 'BLACKLIST'
    expressions: string[]
    isEnabled: boolean
    createdAt: Date
    updatedAt: Date
  }> = {},
) {
  return {
    id: 1,
    channelId: 1,
    isEnabled: true,
    field: 'TITLE' as const,
    mode: 'BLACKLIST' as const,
    expressions: ['ads'],
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    ...overrides,
  }
}

function makeRssEntry(
  overrides: Partial<{
    youtubeId: string
    title: string
    description: string
    thumbnailUrl: string
    publishedAt: Date
    authorName: string
    channelYoutubeId: string
    viewCount: number | null
  }> = {},
) {
  return {
    youtubeId: 'abc12345678',
    title: 'Test Video',
    description: 'A test video',
    thumbnailUrl: 'https://i3.ytimg.com/vi/abc12345678/mqdefault.jpg',
    publishedAt: new Date(),
    authorName: 'Test Channel',
    channelYoutubeId: 'UC123',
    viewCount: 12345,
    ...overrides,
  }
}

describe('ChannelsService', () => {
  let service: ChannelsService
  let prisma: ReturnType<typeof createMockPrisma>
  let rss: ReturnType<typeof createMockRss>
  let feedService: ReturnType<typeof createMockFeedService>
  let settingsService: ReturnType<typeof createMockSettings>
  let youtubeMetadata: ReturnType<typeof createMockYoutubeMetadata>
  let events: ReturnType<typeof createMockEvents>
  let config: ReturnType<typeof createMockConfig>

  beforeEach(() => {
    prisma = createMockPrisma()
    rss = createMockRss()
    feedService = createMockFeedService()
    settingsService = createMockSettings()
    youtubeMetadata = createMockYoutubeMetadata()
    events = createMockEvents()
    config = createMockConfig()
    youtubeMetadata.resolveChannelMeta.mockResolvedValue({ channelId: 'UC123', avatarUrl: null })
    prisma.globalFilter.findMany.mockResolvedValue([])
    feedService.upsertChannelVideos.mockResolvedValue(0)
    service = new ChannelsService(
      prisma as never,
      rss as never,
      feedService as never,
      settingsService as never,
      youtubeMetadata as never,
      events as never,
      config as never,
    )
  })

  describe('create', () => {
    it('should create a new channel subscription (happy path)', async () => {
      const dto = { input: 'UC123' }
      const entry = makeRssEntry()
      const channel = makeChannel()

      prisma.channel.findUnique.mockResolvedValueOnce(null)
      prisma.channel.findUnique.mockResolvedValue(channel)
      rss.fetchChannelVideos.mockResolvedValue([entry])
      prisma.channel.create.mockResolvedValue(channel)
      settingsService.findOne.mockResolvedValue({ feedPeriodDays: 30 })

      const result = await service.create(dto)

      expect(rss.fetchChannelVideos).toHaveBeenCalledWith(
        'https://www.youtube.com/feeds/videos.xml?channel_id=UC123',
      )
      expect(youtubeMetadata.resolveChannelMeta).toHaveBeenCalledWith(
        'https://www.youtube.com/channel/UC123',
      )
      expect(prisma.channel.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          name: 'Test Channel',
          youtubeId: 'UC123',
          avatarUrl: null,
        }),
        include: expect.anything(),
      })
      expect(feedService.upsertChannelVideos).toHaveBeenCalledWith(
        expect.objectContaining({ id: channel.id, youtubeId: 'UC123', avatarUrl: null }),
        [expect.objectContaining({ youtubeId: entry.youtubeId })],
        { skipShortsOnImport: true },
      )
      expect(result.id).toBe(1)
      expect(result.name).toBe('Test Channel')
      expect(result.createdAt).toBe('2024-01-01T00:00:00.000Z')
    })

    it('should apply global filters when importing videos for a new subscription', async () => {
      const dto = { input: 'UC123' }
      const sponsoredEntry = makeRssEntry({
        youtubeId: 'sponsored1',
        title: 'Sponsored video',
      })
      const cleanEntry = makeRssEntry({ youtubeId: 'cleanvideo1', title: 'Clean video' })
      const channel = makeChannel()

      prisma.channel.findUnique.mockResolvedValueOnce(null)
      prisma.channel.findUnique.mockResolvedValue(channel)
      rss.fetchChannelVideos.mockResolvedValue([sponsoredEntry, cleanEntry])
      prisma.channel.create.mockResolvedValue(channel)
      settingsService.findOne.mockResolvedValue({
        feedPeriodDays: 30,
        hideNoDescriptionGlobal: false,
      })
      prisma.globalFilter.findMany.mockResolvedValue([
        { field: 'TITLE', expressions: ['sponsored'] },
      ])

      await service.create(dto)

      expect(prisma.globalFilter.findMany).toHaveBeenCalledWith({ where: { isEnabled: true } })
      expect(feedService.upsertChannelVideos).toHaveBeenCalledWith(
        expect.anything(),
        [expect.objectContaining({ youtubeId: cleanEntry.youtubeId })],
        expect.anything(),
      )
    })

    it('should apply hideNoDescriptionGlobal when importing videos for a new subscription', async () => {
      const dto = { input: 'UC123' }
      const withoutDescription = makeRssEntry({ youtubeId: 'emptydesc01', description: '' })
      const withDescription = makeRssEntry({
        youtubeId: 'withdesc001',
        description: 'Useful details',
      })
      const channel = makeChannel()

      prisma.channel.findUnique.mockResolvedValueOnce(null)
      prisma.channel.findUnique.mockResolvedValue(channel)
      rss.fetchChannelVideos.mockResolvedValue([withoutDescription, withDescription])
      prisma.channel.create.mockResolvedValue(channel)
      settingsService.findOne.mockResolvedValue({
        feedPeriodDays: 30,
        hideNoDescriptionGlobal: true,
      })

      await service.create(dto)

      expect(feedService.upsertChannelVideos).toHaveBeenCalledWith(
        expect.anything(),
        [expect.objectContaining({ youtubeId: withDescription.youtubeId })],
        expect.anything(),
      )
    })

    it('should resolve a YouTube handle URL before creating the channel', async () => {
      const dto = { input: 'https://www.youtube.com/@RickAstleyYT' }
      const entry = makeRssEntry()
      const channel = makeChannel({ youtubeId: 'UCresolved123' })

      youtubeMetadata.resolveChannelMeta.mockResolvedValue({
        channelId: 'UCresolved123',
        avatarUrl: 'https://yt3.ggpht.com/avatar.jpg',
      })
      prisma.channel.findUnique.mockResolvedValueOnce(null)
      prisma.channel.findUnique.mockResolvedValue(channel)
      rss.fetchChannelVideos.mockResolvedValue([entry])
      prisma.channel.create.mockResolvedValue(channel)
      settingsService.findOne.mockResolvedValue({ feedPeriodDays: 30 })

      await service.create(dto)

      expect(youtubeMetadata.resolveChannelMeta).toHaveBeenNthCalledWith(
        1,
        'https://www.youtube.com/@RickAstleyYT',
      )
      expect(prisma.channel.findUnique).toHaveBeenCalledWith({
        where: { youtubeId: 'UCresolved123' },
      })
      expect(rss.fetchChannelVideos).toHaveBeenCalledWith(
        'https://www.youtube.com/feeds/videos.xml?channel_id=UCresolved123',
      )
      expect(prisma.channel.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          youtubeId: 'UCresolved123',
          avatarUrl: 'https://yt3.ggpht.com/avatar.jpg',
        }),
        include: expect.anything(),
      })
    })

    it('should normalize a non-www YouTube handle URL before resolving metadata', async () => {
      const dto = { input: 'https://youtube.com/@RickAstleyYT' }
      const entry = makeRssEntry()
      const channel = makeChannel({ youtubeId: 'UCresolved123' })

      youtubeMetadata.resolveChannelMeta.mockResolvedValue({
        channelId: 'UCresolved123',
        avatarUrl: null,
      })
      prisma.channel.findUnique.mockResolvedValueOnce(null)
      prisma.channel.findUnique.mockResolvedValue(channel)
      rss.fetchChannelVideos.mockResolvedValue([entry])
      prisma.channel.create.mockResolvedValue(channel)
      settingsService.findOne.mockResolvedValue({ feedPeriodDays: 30 })

      await service.create(dto)

      expect(youtubeMetadata.resolveChannelMeta).toHaveBeenNthCalledWith(
        1,
        'https://www.youtube.com/@RickAstleyYT',
      )
      expect(rss.fetchChannelVideos).toHaveBeenCalledWith(
        'https://www.youtube.com/feeds/videos.xml?channel_id=UCresolved123',
      )
    })

    it('should resolve a raw YouTube handle before creating the channel', async () => {
      const dto = { input: '@RickAstleyYT' }
      const entry = makeRssEntry()
      const channel = makeChannel({ youtubeId: 'UCresolved123' })

      youtubeMetadata.resolveChannelMeta.mockResolvedValue({
        channelId: 'UCresolved123',
        avatarUrl: null,
      })
      prisma.channel.findUnique.mockResolvedValueOnce(null)
      prisma.channel.findUnique.mockResolvedValue(channel)
      rss.fetchChannelVideos.mockResolvedValue([entry])
      prisma.channel.create.mockResolvedValue(channel)
      settingsService.findOne.mockResolvedValue({ feedPeriodDays: 30 })

      await service.create(dto)

      expect(youtubeMetadata.resolveChannelMeta).toHaveBeenNthCalledWith(
        1,
        'https://www.youtube.com/@RickAstleyYT',
      )
      expect(rss.fetchChannelVideos).toHaveBeenCalledWith(
        'https://www.youtube.com/feeds/videos.xml?channel_id=UCresolved123',
      )
    })

    it('should throw BadRequestException when a YouTube handle URL cannot be resolved', async () => {
      const dto = { input: 'https://www.youtube.com/@missing-channel' }

      youtubeMetadata.resolveChannelMeta.mockResolvedValue({ channelId: null, avatarUrl: null })

      await expect(service.create(dto)).rejects.toThrow(BadRequestException)
      expect(rss.fetchChannelVideos).not.toHaveBeenCalled()
      expect(prisma.channel.findUnique).not.toHaveBeenCalled()
    })

    it('should store the resolved channel avatar when creating a channel', async () => {
      const dto = { input: 'UC123' }
      const entry = makeRssEntry()
      const avatarUrl = 'https://yt3.ggpht.com/avatar.jpg'
      const channel = makeChannel({ avatarUrl })

      prisma.channel.findUnique.mockResolvedValueOnce(null)
      prisma.channel.findUnique.mockResolvedValue(channel)
      rss.fetchChannelVideos.mockResolvedValue([entry])
      youtubeMetadata.resolveChannelMeta.mockResolvedValue({ channelId: 'UC123', avatarUrl })
      prisma.channel.create.mockResolvedValue(channel)
      settingsService.findOne.mockResolvedValue({ feedPeriodDays: 30 })

      const result = await service.create(dto)

      expect(prisma.channel.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ avatarUrl }),
        include: expect.anything(),
      })
      expect(result.avatarUrl).toBe(avatarUrl)
    })

    it('should delegate video upsert for entries in the import window', async () => {
      const dto = { input: 'UC123' }
      const newEntry = makeRssEntry({ youtubeId: 'newvideo1234' })
      const existingEntry = makeRssEntry({ youtubeId: 'existingvid1' })
      const channel = makeChannel()

      prisma.channel.findUnique.mockResolvedValueOnce(null)
      prisma.channel.findUnique.mockResolvedValue(channel)
      rss.fetchChannelVideos.mockResolvedValue([newEntry, existingEntry])
      prisma.channel.create.mockResolvedValue(channel)
      settingsService.findOne.mockResolvedValue({ feedPeriodDays: 30 })

      await service.create(dto)

      expect(feedService.upsertChannelVideos).toHaveBeenCalledWith(
        expect.objectContaining({ id: channel.id }),
        expect.arrayContaining([
          expect.objectContaining({ youtubeId: 'newvideo1234' }),
          expect.objectContaining({ youtubeId: 'existingvid1' }),
        ]),
        expect.anything(),
      )
    })

    it('should pass channel metadata and entries to upsertChannelVideos', async () => {
      const dto = { input: 'UC123' }
      const existingEntry = makeRssEntry({
        youtubeId: 'existingvid1',
        title: 'Updated title',
        description: 'Updated description',
        thumbnailUrl: 'https://i3.ytimg.com/vi/existingvid1/mqdefault.jpg',
        publishedAt: new Date(),
        viewCount: 67890,
      })
      const avatarUrl = 'https://yt3.ggpht.com/avatar.jpg'
      const channel = makeChannel({
        id: 7,
        name: 'Resolved Channel',
        avatarUrl,
      })

      youtubeMetadata.resolveChannelMeta.mockResolvedValue({
        channelId: 'UC123',
        avatarUrl,
      })
      prisma.channel.findUnique.mockResolvedValueOnce(null)
      prisma.channel.findUnique.mockResolvedValue(channel)
      rss.fetchChannelVideos.mockResolvedValue([existingEntry])
      prisma.channel.create.mockResolvedValue(channel)
      settingsService.findOne.mockResolvedValue({ feedPeriodDays: 30 })

      await service.create(dto)

      expect(feedService.upsertChannelVideos).toHaveBeenCalledWith(
        { id: 7, name: 'Resolved Channel', youtubeId: 'UC123', avatarUrl },
        [expect.objectContaining({ youtubeId: 'existingvid1', title: 'Updated title' })],
        { skipShortsOnImport: true },
      )
    })

    it('should re-enable a previously muted channel', async () => {
      const dto = { input: 'UC123' }
      const entry = makeRssEntry()
      const mutedChannel = makeChannel({ muted: true })
      const reenabledChannel = makeChannel({ muted: false })

      prisma.channel.findUnique.mockResolvedValueOnce(mutedChannel)
      prisma.channel.findUnique.mockResolvedValue(reenabledChannel)
      rss.fetchChannelVideos.mockResolvedValue([entry])
      prisma.channel.update.mockResolvedValue(reenabledChannel)
      settingsService.findOne.mockResolvedValue({ feedPeriodDays: 30 })

      const result = await service.create(dto)

      expect(prisma.channel.create).not.toHaveBeenCalled()
      expect(prisma.channel.update).toHaveBeenCalledWith({
        where: { id: mutedChannel.id },
        data: expect.objectContaining({ avatarUrl: null, muted: false }),
        include: expect.anything(),
      })
      expect(result.muted).toBe(false)
    })

    it('should preserve an existing avatar when re-enabling and metadata has none', async () => {
      const dto = { input: 'UC123' }
      const entry = makeRssEntry()
      const existingAvatarUrl = 'https://yt3.ggpht.com/existing.jpg'
      const mutedChannel = makeChannel({ muted: true, avatarUrl: existingAvatarUrl })
      const reenabledChannel = makeChannel({ muted: false, avatarUrl: existingAvatarUrl })

      prisma.channel.findUnique.mockResolvedValueOnce(mutedChannel)
      prisma.channel.findUnique.mockResolvedValue(reenabledChannel)
      rss.fetchChannelVideos.mockResolvedValue([entry])
      youtubeMetadata.resolveChannelMeta.mockResolvedValue({ channelId: 'UC123', avatarUrl: null })
      prisma.channel.update.mockResolvedValue(reenabledChannel)
      settingsService.findOne.mockResolvedValue({ feedPeriodDays: 30 })

      const result = await service.create(dto)

      expect(prisma.channel.update).toHaveBeenCalledWith({
        where: { id: mutedChannel.id },
        data: expect.objectContaining({ avatarUrl: existingAvatarUrl }),
        include: expect.anything(),
      })
      expect(result.avatarUrl).toBe(existingAvatarUrl)
    })

    it('should skip video import when RSS feed returns no entries', async () => {
      const dto = { input: 'UC123' }
      const channel = makeChannel({ name: 'Unknown Channel' })

      prisma.channel.findUnique.mockResolvedValueOnce(null)
      prisma.channel.findUnique.mockResolvedValue(channel)
      rss.fetchChannelVideos.mockResolvedValue([])
      prisma.channel.create.mockResolvedValue(channel)
      settingsService.findOne.mockResolvedValue({ feedPeriodDays: 30 })

      const result = await service.create(dto)

      expect(prisma.channel.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ name: 'Unknown Channel' }),
        include: expect.anything(),
      })
      expect(feedService.upsertChannelVideos).not.toHaveBeenCalled()
      expect(result.name).toBe('Unknown Channel')
    })

    it('should skip video import when all entries are older than feedPeriodDays', async () => {
      const dto = { input: 'UC123' }
      const oldEntry = makeRssEntry({ publishedAt: new Date('2020-01-01') })
      const channel = makeChannel()

      prisma.channel.findUnique.mockResolvedValueOnce(null)
      prisma.channel.findUnique.mockResolvedValue(channel)
      rss.fetchChannelVideos.mockResolvedValue([oldEntry])
      prisma.channel.create.mockResolvedValue(channel)
      settingsService.findOne.mockResolvedValue({ feedPeriodDays: 30 })

      await service.create(dto)

      expect(feedService.upsertChannelVideos).not.toHaveBeenCalled()
    })

    it('should assign categoryIds when creating a new channel', async () => {
      const dto = {
        input: 'UC123',
        categoryIds: [5],
      }
      const entry = makeRssEntry()
      const channel = makeChannel({ categories: [{ categoryId: 5 }] })

      prisma.channel.findUnique.mockResolvedValueOnce(null)
      prisma.channel.findUnique.mockResolvedValue(channel)
      rss.fetchChannelVideos.mockResolvedValue([entry])
      prisma.channel.create.mockResolvedValue(channel)
      prisma.category.findMany.mockResolvedValue([{ id: 5 }])
      prisma.channelCategory.createMany.mockResolvedValue({ count: 1 })
      settingsService.findOne.mockResolvedValue({ feedPeriodDays: 30 })

      const result = await service.create(dto)

      expect(prisma.channelCategory.createMany).toHaveBeenCalledWith({
        data: [{ channelId: channel.id, categoryId: 5 }],
        skipDuplicates: true,
      })
      expect(result.categoryIds).toEqual([5])
    })

    it('should throw BadRequestException when the input does not contain a resolvable channel id', async () => {
      const dto = { input: 'https://www.youtube.com/feeds/videos.xml' }

      await expect(service.create(dto)).rejects.toThrow(BadRequestException)
      expect(rss.fetchChannelVideos).not.toHaveBeenCalled()
      expect(youtubeMetadata.resolveChannelMeta).not.toHaveBeenCalled()
    })

    it('should throw ConflictException on an already-active channel', async () => {
      const dto = { input: 'UC123' }
      const activeChannel = makeChannel({ muted: false })

      prisma.channel.findUnique.mockResolvedValue(activeChannel)

      await expect(service.create(dto)).rejects.toThrow(ConflictException)
      expect(rss.fetchChannelVideos).not.toHaveBeenCalled()
      expect(youtubeMetadata.resolveChannelMeta).not.toHaveBeenCalled()
    })
  })

  describe('findAll', () => {
    it('should return all channels ordered by name', async () => {
      const channels = [makeChannel({ id: 1, name: 'Alpha' }), makeChannel({ id: 2, name: 'Beta' })]
      prisma.channel.findMany.mockResolvedValue(channels)

      const result = await service.findAll()

      expect(prisma.channel.findMany).toHaveBeenCalledWith({
        where: undefined,
        orderBy: [{ nameSort: 'asc' }, { id: 'asc' }],
        include: expect.objectContaining({
          categories: true,
          filters: expect.objectContaining({
            orderBy: { createdAt: 'asc' },
            take: 3,
          }),
        }),
      })
      expect(result).toHaveLength(2)
      expect(result[0].name).toBe('Alpha')
      expect(result[1].name).toBe('Beta')
    })

    it('should delegate case-insensitive and accent-insensitive ordering to the database', async () => {
      const channels = [
        makeChannel({ id: 3, name: 'eclair' }),
        makeChannel({ id: 2, name: 'Élucide' }),
        makeChannel({ id: 1, name: 'zebra' }),
      ]
      prisma.channel.findMany.mockResolvedValue(channels)

      const result = await service.findAll()

      expect(prisma.channel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: [{ nameSort: 'asc' }, { id: 'asc' }] }),
      )
      expect(result.map((c) => c.name)).toEqual(['eclair', 'Élucide', 'zebra'])
    })

    it('should embed up to three filters for channel row previews', async () => {
      const channel = {
        ...makeChannel({ id: 1, name: 'Alpha' }),
        filters: [
          makeChannelFilter({ id: 1, expressions: ['ads'] }),
          makeChannelFilter({
            id: 2,
            field: 'DESCRIPTION',
            mode: 'WHITELIST',
            expressions: ['tutorial'],
          }),
          makeChannelFilter({ id: 3, expressions: ['sponsor'] }),
        ],
      }
      prisma.channel.findMany.mockResolvedValue([channel])

      const result = await service.findAll()

      expect(result[0].filterPreviews).toEqual([
        expect.objectContaining({
          id: 1,
          expressions: ['ads'],
          createdAt: '2024-01-01T00:00:00.000Z',
        }),
        expect.objectContaining({
          id: 2,
          field: 'DESCRIPTION',
          mode: 'WHITELIST',
          expressions: ['tutorial'],
        }),
        expect.objectContaining({ id: 3, expressions: ['sponsor'] }),
      ])
    })

    it.each([
      ['unpaginated', undefined],
      ['paginated', 1],
    ])('should preview enabled filters only (%s)', async (_label, page) => {
      prisma.channel.findMany.mockResolvedValue([])
      prisma.$transaction.mockResolvedValue([0, []])

      await service.findAll(page ? { page, limit: 30 } : undefined)

      expect(prisma.channel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          include: {
            categories: true,
            filters: { where: { isEnabled: true }, orderBy: { createdAt: 'asc' }, take: 3 },
          },
        }),
      )
    })

    it('should expose the enabled state in filter previews', async () => {
      prisma.channel.findMany.mockResolvedValue([
        { ...makeChannel(), filters: [makeChannelFilter()] },
      ])

      const result = (await service.findAll()) as { filterPreviews?: unknown[] }[]

      expect(result[0].filterPreviews).toEqual([expect.objectContaining({ isEnabled: true })])
    })

    it('should return empty array when no channels exist', async () => {
      prisma.channel.findMany.mockResolvedValue([])

      const result = await service.findAll()

      expect(result).toEqual([])
    })

    it('should return a paginated response when page is provided', async () => {
      const allChannels = Array.from({ length: 35 }, (_, i) =>
        makeChannel({ id: i + 1, name: `Channel ${String(i + 1).padStart(2, '0')}` }),
      )
      prisma.$transaction.mockResolvedValue([35, allChannels.slice(30, 35)])

      const result = await service.findAll({ page: 2, limit: 30 })

      expect(prisma.channel.count).toHaveBeenCalledWith({ where: undefined })
      expect(prisma.channel.findMany).toHaveBeenCalledWith({
        where: undefined,
        orderBy: [{ nameSort: 'asc' }, { id: 'asc' }],
        skip: 30,
        take: 30,
        include: expect.objectContaining({
          categories: true,
          filters: expect.objectContaining({
            orderBy: { createdAt: 'asc' },
            take: 3,
          }),
        }),
      })
      expect(prisma.$transaction).toHaveBeenCalledTimes(1)
      expect(result).toMatchObject({
        page: 2,
        total: 35,
        totalPages: 2,
      })
      expect(result.channels).toHaveLength(5)
      expect(result.channels[0]).toMatchObject({ id: 31, name: 'Channel 31' })
    })
  })

  describe('findOne', () => {
    it('should return the channel when it exists', async () => {
      const channel = makeChannel()
      prisma.channel.findUnique.mockResolvedValue(channel)

      const result = await service.findOne(1)

      expect(result.id).toBe(1)
      expect(result.name).toBe('Test Channel')
    })

    it('should throw NotFoundException when channel does not exist', async () => {
      prisma.channel.findUnique.mockResolvedValue(null)

      await expect(service.findOne(999)).rejects.toThrow(NotFoundException)
    })
  })

  describe('update', () => {
    it('should update channel fields (happy path)', async () => {
      const channel = makeChannel()
      const updated = makeChannel({ name: 'Renamed Channel', filterShorts: true })
      prisma.channel.findUnique.mockResolvedValueOnce(channel)
      prisma.channel.findUnique.mockResolvedValue(updated)
      prisma.channel.update.mockResolvedValue(updated)
      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<unknown>) =>
        fn(prisma),
      )

      const result = await service.update(1, { name: 'Renamed Channel', filterShorts: true })

      expect(prisma.channel.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { name: 'Renamed Channel', filterShorts: true },
      })
      expect(result.name).toBe('Renamed Channel')
      expect(result.filterShorts).toBe(true)
    })

    it('should pass single-field DTO through without mutation', async () => {
      const channel = makeChannel()
      const updated = makeChannel({ filterLive: true })
      prisma.channel.findUnique.mockResolvedValueOnce(channel)
      prisma.channel.findUnique.mockResolvedValue(updated)
      prisma.channel.update.mockResolvedValue(updated)
      prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<unknown>) =>
        fn(prisma),
      )

      const result = await service.update(1, { filterLive: true })

      expect(prisma.channel.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { filterLive: true },
      })
      expect(result.filterLive).toBe(true)
    })

    it('should throw NotFoundException when channel does not exist', async () => {
      prisma.channel.findUnique.mockResolvedValue(null)

      await expect(service.update(999, { name: 'New Name' })).rejects.toThrow(NotFoundException)
      expect(prisma.channel.update).not.toHaveBeenCalled()
    })
  })

  describe('refreshMetadata', () => {
    it('should refresh channel name, avatar and banner without importing videos', async () => {
      const existing = makeChannel({
        name: 'Old Name',
        avatarUrl: 'https://old.example/avatar.jpg',
        bannerUrl: 'https://old.example/banner.jpg',
      })
      const updated = makeChannel({
        name: 'Fresh Name',
        avatarUrl: 'https://yt3.ggpht.com/fresh.jpg',
        bannerUrl: 'https://yt3.ggpht.com/fresh-banner.jpg',
      })

      prisma.channel.findUnique.mockResolvedValue(existing)
      rss.fetchChannelVideos.mockResolvedValue([makeRssEntry({ authorName: 'Fresh Name' })])
      youtubeMetadata.resolveChannelMeta.mockResolvedValue({
        channelId: 'UC123',
        avatarUrl: 'https://yt3.ggpht.com/fresh.jpg',
        bannerUrl: 'https://yt3.ggpht.com/fresh-banner.jpg',
      })
      prisma.channel.update.mockResolvedValue(updated)

      const result = await service.refreshMetadata(1)

      expect(rss.fetchChannelVideos).toHaveBeenCalledWith(
        'https://www.youtube.com/feeds/videos.xml?channel_id=UC123',
      )
      expect(youtubeMetadata.resolveChannelMeta).toHaveBeenCalledWith(
        'https://www.youtube.com/channel/UC123',
      )
      expect(prisma.channel.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: {
          name: 'Fresh Name',
          avatarUrl: 'https://yt3.ggpht.com/fresh.jpg',
          bannerUrl: 'https://yt3.ggpht.com/fresh-banner.jpg',
        },
        include: expect.anything(),
      })
      expect(prisma.video.createMany).not.toHaveBeenCalled()
      expect(prisma.video.updateMany).toHaveBeenCalledWith({
        where: {
          OR: [{ channelId: 1 }, { channelId: null, channelYoutubeId: 'UC123' }],
        },
        data: { channelName: 'Fresh Name', channelAvatarUrl: 'https://yt3.ggpht.com/fresh.jpg' },
      })
      expect(result.name).toBe('Fresh Name')
      expect(result.avatarUrl).toBe('https://yt3.ggpht.com/fresh.jpg')
      expect(result.bannerUrl).toBe('https://yt3.ggpht.com/fresh-banner.jpg')
    })

    it('should preserve existing metadata when the source does not return replacements', async () => {
      const existing = makeChannel({
        name: 'Existing Name',
        avatarUrl: 'https://old.example/avatar.jpg',
        bannerUrl: 'https://old.example/banner.jpg',
      })

      prisma.channel.findUnique.mockResolvedValue(existing)
      rss.fetchChannelVideos.mockResolvedValue([])
      youtubeMetadata.resolveChannelMeta.mockResolvedValue({
        channelId: 'UC123',
        avatarUrl: null,
        bannerUrl: null,
      })
      prisma.channel.update.mockResolvedValue(existing)

      await service.refreshMetadata(1)

      expect(prisma.channel.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: {
          name: 'Existing Name',
          avatarUrl: 'https://old.example/avatar.jpg',
          bannerUrl: 'https://old.example/banner.jpg',
        },
        include: expect.anything(),
      })
    })

    it('should throw BadRequestException when the channel has no YouTube id', async () => {
      prisma.channel.findUnique.mockResolvedValue(makeChannel({ youtubeId: null }))

      await expect(service.refreshMetadata(1)).rejects.toThrow(BadRequestException)
      expect(rss.fetchChannelVideos).not.toHaveBeenCalled()
      expect(youtubeMetadata.resolveChannelMeta).not.toHaveBeenCalled()
      expect(prisma.channel.update).not.toHaveBeenCalled()
    })

    it('should throw NotFoundException when refreshing an unknown channel', async () => {
      prisma.channel.findUnique.mockResolvedValue(null)

      await expect(service.refreshMetadata(999)).rejects.toThrow(NotFoundException)
      expect(rss.fetchChannelVideos).not.toHaveBeenCalled()
      expect(prisma.channel.update).not.toHaveBeenCalled()
    })
  })

  describe('refreshAllMetadata', () => {
    beforeEach(() => {
      config.get.mockImplementation((key: string) => (key === 'CHANNEL_METADATA_DELAY_MS' ? 0 : 1))
    })

    it('should refresh every non-muted channel and emit a completion summary', async () => {
      const channels = [
        makeChannel({ id: 1, name: 'A', youtubeId: 'UC1' }),
        makeChannel({ id: 2, name: 'B', youtubeId: 'UC2' }),
      ]
      prisma.channel.findMany.mockResolvedValue(channels)
      rss.fetchChannelVideos.mockResolvedValue([makeRssEntry({ authorName: 'Fresh' })])
      youtubeMetadata.resolveChannelMeta.mockResolvedValue({
        channelId: 'UC1',
        avatarUrl: 'https://yt3.ggpht.com/a.jpg',
        bannerUrl: null,
      })
      prisma.channel.update.mockResolvedValue(makeChannel())

      await service.refreshAllMetadata()

      expect(prisma.channel.findMany).toHaveBeenCalledWith({
        where: { muted: false, youtubeId: { not: null } },
      })
      expect(prisma.channel.update).toHaveBeenCalledTimes(2)
      expect(events.emitChannelsMetadataProgress).toHaveBeenCalledTimes(2)
      expect(events.emitChannelsMetadataProgress).toHaveBeenLastCalledWith(2, 2, expect.any(String))
      expect(events.emitChannelsMetadataComplete).toHaveBeenCalledWith(2, 0, false)
    })

    it('should count a failing channel and keep processing the others', async () => {
      const channels = [
        makeChannel({ id: 1, name: 'A', youtubeId: 'UC1' }),
        makeChannel({ id: 2, name: 'B', youtubeId: 'UC2' }),
      ]
      prisma.channel.findMany.mockResolvedValue(channels)
      rss.fetchChannelVideos
        .mockRejectedValueOnce(new Error('rss down'))
        .mockResolvedValue([makeRssEntry({ authorName: 'Fresh' })])
      prisma.channel.update.mockResolvedValue(makeChannel())

      await service.refreshAllMetadata()

      expect(prisma.channel.update).toHaveBeenCalledTimes(1)
      expect(events.emitChannelsMetadataComplete).toHaveBeenCalledWith(1, 1, false)
    })

    it('should finish the in-flight channel and skip the rest when cancelled', async () => {
      const channels = [
        makeChannel({ id: 1, name: 'A', youtubeId: 'UC1' }),
        makeChannel({ id: 2, name: 'B', youtubeId: 'UC2' }),
      ]
      prisma.channel.findMany.mockResolvedValue(channels)
      rss.fetchChannelVideos.mockResolvedValue([makeRssEntry({ authorName: 'Fresh' })])
      youtubeMetadata.resolveChannelMeta.mockResolvedValue({
        channelId: 'UC1',
        avatarUrl: 'https://yt3.ggpht.com/a.jpg',
        bannerUrl: null,
      })
      prisma.channel.update.mockImplementationOnce(() => {
        service.cancelRefreshAllMetadata()
        return Promise.resolve(makeChannel())
      })

      await service.refreshAllMetadata()

      expect(prisma.channel.update).toHaveBeenCalledTimes(1)
      expect(events.emitChannelsMetadataComplete).toHaveBeenCalledWith(1, 0, true)
    })

    it('should ignore a cancel request when no refresh is running', () => {
      expect(() => service.cancelRefreshAllMetadata()).not.toThrow()
      expect(events.emitChannelsMetadataComplete).not.toHaveBeenCalled()
    })

    it('should swallow a load failure, still emit completion and release the guard', async () => {
      prisma.channel.findMany.mockRejectedValueOnce(new Error('db down'))

      await expect(service.refreshAllMetadata()).resolves.toBeUndefined()
      expect(events.emitChannelsMetadataComplete).toHaveBeenCalledWith(0, 0, false)

      prisma.channel.findMany.mockResolvedValue([])
      await service.refreshAllMetadata()
      expect(prisma.channel.findMany).toHaveBeenCalledTimes(2)
    })

    it('should ignore a second trigger while a refresh is already running', async () => {
      prisma.channel.findMany.mockResolvedValue([makeChannel({ id: 1, youtubeId: 'UC1' })])
      rss.fetchChannelVideos.mockResolvedValue([])
      prisma.channel.update.mockResolvedValue(makeChannel())

      const first = service.refreshAllMetadata()
      const second = service.refreshAllMetadata()
      await Promise.all([first, second])

      expect(prisma.channel.findMany).toHaveBeenCalledTimes(1)
      expect(events.emitChannelsMetadataComplete).toHaveBeenCalledTimes(1)
    })
  })

  describe('remove', () => {
    it('should keep videos visible in the feed when requested during unsubscribe', async () => {
      const channel = makeChannel()
      prisma.channel.findUnique.mockResolvedValue(channel)
      prisma.video.findMany.mockResolvedValue([
        { id: 10, playlistItems: [], markers: [] },
        { id: 11, playlistItems: [{ id: 1 }], markers: [] },
      ])
      prisma.video.updateMany.mockReturnValue({ count: 2 })
      prisma.channel.delete.mockReturnValue(channel)
      prisma.$transaction.mockResolvedValue([{ count: 2 }, channel])

      await expect(service.remove(1, { keepVideosInFeed: true })).resolves.toBeUndefined()

      expect(prisma.video.updateMany).toHaveBeenCalledWith({
        where: { id: { in: [10, 11] } },
        data: { isHidden: false, channelId: null },
      })
      expect(prisma.video.deleteMany).not.toHaveBeenCalled()
      expect(prisma.channel.delete).toHaveBeenCalledWith({ where: { id: 1 } })
      expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    })

    it('should delete only unsubscribed feed videos without playlists or markers', async () => {
      const channel = makeChannel()
      prisma.channel.findUnique.mockResolvedValue(channel)
      prisma.video.findMany.mockResolvedValue([
        { id: 10, playlistItems: [], markers: [] },
        { id: 11, playlistItems: [{ id: 1 }], markers: [] },
        { id: 12, playlistItems: [], markers: [{ id: 2 }] },
      ])
      prisma.video.deleteMany.mockReturnValue({ count: 1 })
      prisma.video.updateMany.mockReturnValue({ count: 2 })
      prisma.channel.delete.mockReturnValue(channel)
      prisma.$transaction.mockResolvedValue([{ count: 1 }, { count: 2 }, channel])

      await expect(service.remove(1, { keepVideosInFeed: false })).resolves.toBeUndefined()

      expect(prisma.video.deleteMany).toHaveBeenCalledWith({
        where: { id: { in: [10] } },
      })
      expect(prisma.video.updateMany).toHaveBeenCalledWith({
        where: { id: { in: [11, 12] } },
        data: { isHidden: true, channelId: null },
      })
      expect(prisma.channel.delete).toHaveBeenCalledWith({ where: { id: 1 } })
      expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    })

    it('should delete matching detached feed videos when removing a resubscribed channel', async () => {
      const channel = makeChannel({ youtubeId: 'UColdChannel' })
      prisma.channel.findUnique.mockResolvedValue(channel)
      prisma.video.findMany.mockResolvedValue([{ id: 20, playlistItems: [], markers: [] }])
      prisma.video.deleteMany.mockReturnValue({ count: 1 })
      prisma.channel.delete.mockReturnValue(channel)
      prisma.$transaction.mockResolvedValue([{ count: 1 }, channel])

      await expect(service.remove(1, { keepVideosInFeed: false })).resolves.toBeUndefined()

      expect(prisma.video.findMany).toHaveBeenCalledWith({
        where: {
          OR: [{ channelId: 1 }, { channelId: null, channelYoutubeId: 'UColdChannel' }],
        },
        select: {
          id: true,
          playlistItems: { select: { id: true }, take: 1 },
          markers: { select: { id: true }, take: 1 },
        },
      })
      expect(prisma.video.deleteMany).toHaveBeenCalledWith({
        where: { id: { in: [20] } },
      })
    })

    it('should throw NotFoundException when channel does not exist', async () => {
      prisma.channel.findUnique.mockResolvedValue(null)

      await expect(service.remove(999)).rejects.toThrow(NotFoundException)
      expect(prisma.$transaction).not.toHaveBeenCalled()
    })
  })

  describe('findByYoutubeId', () => {
    it('should return the channel when found by YouTube channel ID', async () => {
      const channel = makeChannel()
      prisma.channel.findUnique.mockResolvedValue(channel)

      const result = await service.findByYoutubeId('UC123')

      expect(prisma.channel.findUnique).toHaveBeenCalledWith({
        where: { youtubeId: 'UC123' },
        include: { categories: true, filters: { where: { isEnabled: true } } },
      })
      expect(result.id).toBe(1)
      expect(result.youtubeChannelId).toBe('UC123')
    })

    it('should throw NotFoundException when no channel matches the YouTube ID', async () => {
      prisma.channel.findUnique.mockResolvedValue(null)

      await expect(service.findByYoutubeId('UCnotfound')).rejects.toThrow(NotFoundException)
    })
  })

  describe('resolve', () => {
    const meta = { channelId: 'UCabc', avatarUrl: null, bannerUrl: null, name: 'Page Name' }

    beforeEach(() => {
      youtubeMetadata.resolveChannelMeta.mockResolvedValue(meta)
      prisma.channel.findUnique.mockResolvedValue(null)
    })

    it.each([
      ['@handle', 'https://www.youtube.com/@handle'],
      ['https://youtube.com/@handle', 'https://www.youtube.com/@handle'],
      ['https://www.youtube.com/@Jos%C3%A9', 'https://www.youtube.com/@Jos%C3%A9'],
      ['@José', 'https://www.youtube.com/@José'],
      ['https://www.youtube.com/c/SomeName', 'https://www.youtube.com/c/SomeName'],
      ['https://youtube.com/user/SomeName/', 'https://www.youtube.com/user/SomeName/'],
    ])('resolves %s from a single channel page request', async (input, pageUrl) => {
      await expect(service.resolve(input)).resolves.toEqual({
        youtubeChannelId: 'UCabc',
        name: 'Page Name',
      })

      expect(youtubeMetadata.resolveChannelMeta).toHaveBeenCalledTimes(1)
      expect(youtubeMetadata.resolveChannelMeta).toHaveBeenCalledWith(pageUrl)
    })

    it('reads the name of an unsubscribed channel id from its page', async () => {
      await expect(service.resolve('UCabc')).resolves.toEqual({
        youtubeChannelId: 'UCabc',
        name: 'Page Name',
      })

      expect(youtubeMetadata.resolveChannelMeta).toHaveBeenCalledWith(
        'https://www.youtube.com/channel/UCabc',
      )
    })

    it('prefers the stored channel name and skips the request for a channel id', async () => {
      prisma.channel.findUnique.mockResolvedValue({ name: 'Stored Name' })

      await expect(service.resolve('UCabc')).resolves.toEqual({
        youtubeChannelId: 'UCabc',
        name: 'Stored Name',
      })

      expect(prisma.channel.findUnique).toHaveBeenCalledWith({
        where: { youtubeId: 'UCabc' },
        select: { name: true },
      })
      expect(youtubeMetadata.resolveChannelMeta).not.toHaveBeenCalled()
    })

    it('returns a null name when the page has none', async () => {
      youtubeMetadata.resolveChannelMeta.mockResolvedValue({ ...meta, name: null })

      await expect(service.resolve('UCabc')).resolves.toEqual({
        youtubeChannelId: 'UCabc',
        name: null,
      })
    })

    it.each([
      'not a channel',
      'https://example.com/c/SomeName',
      'https://example.com/user/SomeName',
      'https://www.youtube.com/c/',
      'https://www.youtube.com/c/SomeName/videos',
      'https://www.youtube.com/watch?v=abc',
    ])('rejects %s as unresolvable without any request', async (input) => {
      await expect(service.resolve(input)).rejects.toThrow(NotFoundException)
      expect(youtubeMetadata.resolveChannelMeta).not.toHaveBeenCalled()
    })

    it('throws a dedicated not-found error when the page yields no channel id', async () => {
      youtubeMetadata.resolveChannelMeta.mockResolvedValue({ ...meta, channelId: null })

      await expect(service.resolve('@unknown')).rejects.toMatchObject({
        status: 404,
        response: { code: 'CHANNEL_UNRESOLVABLE' },
      })
    })

    it('creates nothing', async () => {
      await service.resolve('@handle')

      expect(prisma.channel.create).not.toHaveBeenCalled()
      expect(prisma.channel.update).not.toHaveBeenCalled()
      expect(rss.fetchChannelVideos).not.toHaveBeenCalled()
      expect(feedService.upsertChannelVideos).not.toHaveBeenCalled()
    })
  })
})
