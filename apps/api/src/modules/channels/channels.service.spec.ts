import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common'
import { ChannelsService } from './channels.service.js'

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

function makeChannel(
  overrides: Partial<{
    id: number
    name: string
    youtubeId: string | null
    avatarUrl: string | null
    categoryId: number | null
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
    categoryId: null,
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
    createdAt: Date
    updatedAt: Date
  }> = {},
) {
  return {
    id: 1,
    channelId: 1,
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
    isShort: boolean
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
    isShort: false,
    ...overrides,
  }
}

describe('ChannelsService', () => {
  let service: ChannelsService
  let prisma: ReturnType<typeof createMockPrisma>
  let rss: ReturnType<typeof createMockRss>
  let settingsService: ReturnType<typeof createMockSettings>
  let youtubeMetadata: ReturnType<typeof createMockYoutubeMetadata>

  beforeEach(() => {
    prisma = createMockPrisma()
    rss = createMockRss()
    settingsService = createMockSettings()
    youtubeMetadata = createMockYoutubeMetadata()
    youtubeMetadata.resolveChannelMeta.mockResolvedValue({ channelId: 'UC123', avatarUrl: null })
    prisma.globalFilter.findMany.mockResolvedValue([])
    service = new ChannelsService(
      prisma as never,
      rss as never,
      settingsService as never,
      youtubeMetadata as never,
    )
  })

  describe('create', () => {
    it('should create a new channel subscription (happy path)', async () => {
      const dto = { input: 'UC123' }
      const entry = makeRssEntry()
      const channel = makeChannel()

      prisma.channel.findUnique.mockResolvedValue(null)
      rss.fetchChannelVideos.mockResolvedValue([entry])
      prisma.channel.create.mockResolvedValue(channel)
      settingsService.findOne.mockResolvedValue({ feedPeriodDays: 30 })
      prisma.video.findMany.mockResolvedValue([])
      prisma.video.createMany.mockResolvedValue({ count: 1 })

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
      })
      expect(prisma.video.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            youtubeId: entry.youtubeId,
            channelId: channel.id,
            channelYoutubeId: 'UC123',
            channelAvatarUrl: null,
            viewCount: 12345,
          }),
        ],
        skipDuplicates: true,
      })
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

      prisma.channel.findUnique.mockResolvedValue(null)
      rss.fetchChannelVideos.mockResolvedValue([sponsoredEntry, cleanEntry])
      prisma.channel.create.mockResolvedValue(channel)
      settingsService.findOne.mockResolvedValue({
        feedPeriodDays: 30,
        hideNoDescriptionGlobal: false,
      })
      prisma.globalFilter.findMany.mockResolvedValue([
        { field: 'TITLE', expressions: ['sponsored'] },
      ])
      prisma.video.findMany.mockResolvedValue([])
      prisma.video.createMany.mockResolvedValue({ count: 1 })

      await service.create(dto)

      expect(prisma.video.createMany).toHaveBeenCalledWith({
        data: [expect.objectContaining({ youtubeId: cleanEntry.youtubeId, channelId: channel.id })],
        skipDuplicates: true,
      })
    })

    it('should apply hideNoDescriptionGlobal when importing videos for a new subscription', async () => {
      const dto = { input: 'UC123' }
      const withoutDescription = makeRssEntry({ youtubeId: 'emptydesc01', description: '' })
      const withDescription = makeRssEntry({
        youtubeId: 'withdesc001',
        description: 'Useful details',
      })
      const channel = makeChannel()

      prisma.channel.findUnique.mockResolvedValue(null)
      rss.fetchChannelVideos.mockResolvedValue([withoutDescription, withDescription])
      prisma.channel.create.mockResolvedValue(channel)
      settingsService.findOne.mockResolvedValue({
        feedPeriodDays: 30,
        hideNoDescriptionGlobal: true,
      })
      prisma.video.findMany.mockResolvedValue([])
      prisma.video.createMany.mockResolvedValue({ count: 1 })

      await service.create(dto)

      expect(prisma.video.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({ youtubeId: withDescription.youtubeId, channelId: channel.id }),
        ],
        skipDuplicates: true,
      })
    })

    it('should skip importing shorts when creating a channel and skipShortsOnImport is enabled', async () => {
      youtubeMetadata.resolveChannelMeta.mockResolvedValue({
        channelId: 'UC_test',
        avatarUrl: 'https://yt3.ggpht.com/avatar.jpg',
      })
      rss.fetchChannelVideos.mockResolvedValue([
        makeRssEntry({ youtubeId: 'short123', isShort: true }),
        makeRssEntry({ youtubeId: 'long123', isShort: false }),
      ])
      settingsService.findOne.mockResolvedValue({
        refreshIntervalMinutes: 15,
        feedPeriodDays: 30,
        hideWatchedGlobal: false,
        feedColumns: 4,
        defaultPlaybackSpeed: 1,
        hideNoDescriptionGlobal: false,
        autoDeleteEnabled: false,
        skipShortsOnImport: true,
      })
      prisma.channel.findUnique.mockResolvedValue(null)
      prisma.channel.create.mockResolvedValue(makeChannel())
      prisma.globalFilter.findMany.mockResolvedValue([])
      prisma.video.findMany.mockResolvedValue([])

      await service.create({ input: 'UC_test' })

      const createManyCall = prisma.video.createMany.mock.calls[0][0]
      expect(createManyCall.data).toHaveLength(1)
      expect(createManyCall.data[0].youtubeId).toBe('long123')
    })

    it('should resolve a YouTube handle URL before creating the channel', async () => {
      const dto = { input: 'https://www.youtube.com/@RickAstleyYT' }
      const entry = makeRssEntry()
      const channel = makeChannel({ youtubeId: 'UCresolved123' })

      youtubeMetadata.resolveChannelMeta.mockResolvedValue({
        channelId: 'UCresolved123',
        avatarUrl: 'https://yt3.ggpht.com/avatar.jpg',
      })
      prisma.channel.findUnique.mockResolvedValue(null)
      rss.fetchChannelVideos.mockResolvedValue([entry])
      prisma.channel.create.mockResolvedValue(channel)
      settingsService.findOne.mockResolvedValue({ feedPeriodDays: 30 })
      prisma.video.findMany.mockResolvedValue([])
      prisma.video.createMany.mockResolvedValue({ count: 1 })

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
      prisma.channel.findUnique.mockResolvedValue(null)
      rss.fetchChannelVideos.mockResolvedValue([entry])
      prisma.channel.create.mockResolvedValue(channel)
      settingsService.findOne.mockResolvedValue({ feedPeriodDays: 30 })
      prisma.video.findMany.mockResolvedValue([])
      prisma.video.createMany.mockResolvedValue({ count: 1 })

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
      prisma.channel.findUnique.mockResolvedValue(null)
      rss.fetchChannelVideos.mockResolvedValue([entry])
      prisma.channel.create.mockResolvedValue(channel)
      settingsService.findOne.mockResolvedValue({ feedPeriodDays: 30 })
      prisma.video.findMany.mockResolvedValue([])
      prisma.video.createMany.mockResolvedValue({ count: 1 })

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

      prisma.channel.findUnique.mockResolvedValue(null)
      rss.fetchChannelVideos.mockResolvedValue([entry])
      youtubeMetadata.resolveChannelMeta.mockResolvedValue({ channelId: 'UC123', avatarUrl })
      prisma.channel.create.mockResolvedValue(channel)
      settingsService.findOne.mockResolvedValue({ feedPeriodDays: 30 })
      prisma.video.findMany.mockResolvedValue([])
      prisma.video.createMany.mockResolvedValue({ count: 1 })

      const result = await service.create(dto)

      expect(prisma.channel.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ avatarUrl }),
      })
      expect(result.avatarUrl).toBe(avatarUrl)
    })

    it('should call $transaction for entries that already exist as videos', async () => {
      const dto = { input: 'UC123' }
      const newEntry = makeRssEntry({ youtubeId: 'newvideo1234' })
      const existingEntry = makeRssEntry({ youtubeId: 'existingvid1' })
      const channel = makeChannel()

      prisma.channel.findUnique.mockResolvedValue(null)
      rss.fetchChannelVideos.mockResolvedValue([newEntry, existingEntry])
      prisma.channel.create.mockResolvedValue(channel)
      settingsService.findOne.mockResolvedValue({ feedPeriodDays: 30 })
      prisma.video.findMany.mockResolvedValue([{ youtubeId: 'existingvid1' }])
      prisma.video.createMany.mockResolvedValue({ count: 1 })
      prisma.video.update.mockReturnValue({})
      prisma.$transaction.mockResolvedValue([{}])

      await service.create(dto)

      expect(prisma.video.createMany).toHaveBeenCalledWith({
        data: [expect.objectContaining({ youtubeId: 'newvideo1234' })],
        skipDuplicates: true,
      })
      expect(prisma.video.update).toHaveBeenCalledWith({
        where: { youtubeId: 'existingvid1' },
        data: expect.objectContaining({
          channelId: channel.id,
          channelName: channel.name,
          channelYoutubeId: 'UC123',
          title: existingEntry.title,
          description: existingEntry.description,
          publishedAt: existingEntry.publishedAt,
          viewCount: existingEntry.viewCount,
        }),
      })
      expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    })

    it('should attach channel fields and view count to videos that already exist', async () => {
      const dto = { input: 'UC123' }
      const existingEntry = makeRssEntry({
        youtubeId: 'existingvid1',
        title: 'Updated title',
        description: 'Updated description',
        thumbnailUrl: 'https://i3.ytimg.com/vi/existingvid1/mqdefault.jpg',
        publishedAt: new Date(),
        viewCount: 67890,
      })
      const channel = makeChannel({
        id: 7,
        name: 'Resolved Channel',
        avatarUrl: 'https://yt3.ggpht.com/avatar.jpg',
      })

      youtubeMetadata.resolveChannelMeta.mockResolvedValue({
        channelId: 'UC123',
        avatarUrl: 'https://yt3.ggpht.com/avatar.jpg',
      })
      prisma.channel.findUnique.mockResolvedValue(null)
      rss.fetchChannelVideos.mockResolvedValue([existingEntry])
      prisma.channel.create.mockResolvedValue(channel)
      settingsService.findOne.mockResolvedValue({ feedPeriodDays: 30 })
      prisma.video.findMany.mockResolvedValue([{ youtubeId: 'existingvid1' }])
      prisma.video.createMany.mockResolvedValue({ count: 0 })
      prisma.video.update.mockReturnValue({})
      prisma.$transaction.mockResolvedValue([{}])

      await service.create(dto)

      expect(prisma.video.update).toHaveBeenCalledWith({
        where: { youtubeId: 'existingvid1' },
        data: {
          channelId: 7,
          channelName: 'Resolved Channel',
          channelYoutubeId: 'UC123',
          channelAvatarUrl: 'https://yt3.ggpht.com/avatar.jpg',
          title: 'Updated title',
          description: 'Updated description',
          publishedAt: existingEntry.publishedAt,
          viewCount: 67890,
          isShort: false,
        },
      })
    })

    it('should re-enable a previously muted channel', async () => {
      const dto = { input: 'UC123' }
      const entry = makeRssEntry()
      const mutedChannel = makeChannel({ muted: true })
      const reenabledChannel = makeChannel({ muted: false })

      prisma.channel.findUnique.mockResolvedValue(mutedChannel)
      rss.fetchChannelVideos.mockResolvedValue([entry])
      prisma.channel.update.mockResolvedValue(reenabledChannel)
      settingsService.findOne.mockResolvedValue({ feedPeriodDays: 30 })
      prisma.video.findMany.mockResolvedValue([])
      prisma.video.createMany.mockResolvedValue({ count: 1 })

      const result = await service.create(dto)

      expect(prisma.channel.create).not.toHaveBeenCalled()
      expect(prisma.channel.update).toHaveBeenCalledWith({
        where: { id: mutedChannel.id },
        data: expect.objectContaining({ avatarUrl: null, muted: false }),
      })
      expect(result.muted).toBe(false)
    })

    it('should preserve an existing avatar when re-enabling and metadata has none', async () => {
      const dto = { input: 'UC123' }
      const entry = makeRssEntry()
      const existingAvatarUrl = 'https://yt3.ggpht.com/existing.jpg'
      const mutedChannel = makeChannel({ muted: true, avatarUrl: existingAvatarUrl })
      const reenabledChannel = makeChannel({ muted: false, avatarUrl: existingAvatarUrl })

      prisma.channel.findUnique.mockResolvedValue(mutedChannel)
      rss.fetchChannelVideos.mockResolvedValue([entry])
      youtubeMetadata.resolveChannelMeta.mockResolvedValue({ channelId: 'UC123', avatarUrl: null })
      prisma.channel.update.mockResolvedValue(reenabledChannel)
      settingsService.findOne.mockResolvedValue({ feedPeriodDays: 30 })
      prisma.video.findMany.mockResolvedValue([])
      prisma.video.createMany.mockResolvedValue({ count: 1 })

      const result = await service.create(dto)

      expect(prisma.channel.update).toHaveBeenCalledWith({
        where: { id: mutedChannel.id },
        data: expect.objectContaining({ avatarUrl: existingAvatarUrl }),
      })
      expect(result.avatarUrl).toBe(existingAvatarUrl)
    })

    it('should skip video import when RSS feed returns no entries', async () => {
      const dto = { input: 'UC123' }
      const channel = makeChannel({ name: 'Unknown Channel' })

      prisma.channel.findUnique.mockResolvedValue(null)
      rss.fetchChannelVideos.mockResolvedValue([])
      prisma.channel.create.mockResolvedValue(channel)
      settingsService.findOne.mockResolvedValue({ feedPeriodDays: 30 })

      const result = await service.create(dto)

      expect(prisma.channel.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ name: 'Unknown Channel' }),
      })
      expect(prisma.video.findMany).not.toHaveBeenCalled()
      expect(prisma.video.createMany).not.toHaveBeenCalled()
      expect(result.name).toBe('Unknown Channel')
    })

    it('should skip video import when all entries are older than feedPeriodDays', async () => {
      const dto = { input: 'UC123' }
      const oldEntry = makeRssEntry({ publishedAt: new Date('2020-01-01') })
      const channel = makeChannel()

      prisma.channel.findUnique.mockResolvedValue(null)
      rss.fetchChannelVideos.mockResolvedValue([oldEntry])
      prisma.channel.create.mockResolvedValue(channel)
      settingsService.findOne.mockResolvedValue({ feedPeriodDays: 30 })

      await service.create(dto)

      expect(prisma.video.findMany).not.toHaveBeenCalled()
      expect(prisma.video.createMany).not.toHaveBeenCalled()
    })

    it('should forward categoryId when creating a new channel', async () => {
      const dto = {
        input: 'UC123',
        categoryId: 5,
      }
      const entry = makeRssEntry()
      const channel = makeChannel({ categoryId: 5 })

      prisma.channel.findUnique.mockResolvedValue(null)
      rss.fetchChannelVideos.mockResolvedValue([entry])
      prisma.channel.create.mockResolvedValue(channel)
      settingsService.findOne.mockResolvedValue({ feedPeriodDays: 30 })
      prisma.video.findMany.mockResolvedValue([])
      prisma.video.createMany.mockResolvedValue({ count: 1 })

      const result = await service.create(dto)

      expect(prisma.channel.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ categoryId: 5 }),
      })
      expect(result.categoryId).toBe(5)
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
        orderBy: { name: 'asc' },
        where: undefined,
        include: {
          filters: {
            orderBy: { createdAt: 'asc' },
            take: 3,
          },
        },
      })
      expect(result).toHaveLength(2)
      expect(result[0].name).toBe('Alpha')
      expect(result[1].name).toBe('Beta')
    })

    it('should filter channels by name when search is provided', async () => {
      const channels = [makeChannel({ id: 1, name: 'Alpha' })]
      prisma.channel.findMany.mockResolvedValue(channels)

      const result = await service.findAll({ limit: 15, search: 'alp' })

      expect(prisma.channel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { name: { contains: 'alp', mode: 'insensitive' } },
        }),
      )
      expect(result).toHaveLength(1)
    })

    it('should apply search filter to paginated count', async () => {
      prisma.channel.count.mockResolvedValue(1)
      prisma.channel.findMany.mockResolvedValue([makeChannel({ id: 1, name: 'Alpha' })])

      await service.findAll({ page: 1, limit: 15, search: 'alp' })

      expect(prisma.channel.count).toHaveBeenCalledWith({
        where: { name: { contains: 'alp', mode: 'insensitive' } },
      })
      expect(prisma.channel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { name: { contains: 'alp', mode: 'insensitive' } },
        }),
      )
    })

    it('should ignore whitespace-only search', async () => {
      const channels = [makeChannel({ id: 1, name: 'Alpha' })]
      prisma.channel.findMany.mockResolvedValue(channels)

      await service.findAll({ limit: 15, search: '' })

      expect(prisma.channel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: undefined }),
      )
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

    it('should return empty array when no channels exist', async () => {
      prisma.channel.findMany.mockResolvedValue([])

      const result = await service.findAll()

      expect(result).toEqual([])
    })

    it('should return a paginated response when page is provided', async () => {
      prisma.channel.count.mockResolvedValue(35)
      prisma.channel.findMany.mockResolvedValue([makeChannel({ id: 2, name: 'Beta' })])

      const result = await service.findAll({ page: 2, limit: 30 })

      expect(prisma.channel.count).toHaveBeenCalledOnce()
      expect(prisma.channel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 30, take: 30, where: undefined }),
      )
      expect(result).toMatchObject({
        page: 2,
        total: 35,
        totalPages: 2,
        channels: [{ id: 2, name: 'Beta' }],
      })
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
      prisma.channel.findUnique.mockResolvedValue(channel)
      prisma.channel.update.mockResolvedValue(updated)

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
      prisma.channel.findUnique.mockResolvedValue(channel)
      prisma.channel.update.mockResolvedValue(updated)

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
    it('should refresh channel name and avatar without importing videos', async () => {
      const existing = makeChannel({
        name: 'Old Name',
        avatarUrl: 'https://old.example/avatar.jpg',
      })
      const updated = makeChannel({
        name: 'Fresh Name',
        avatarUrl: 'https://yt3.ggpht.com/fresh.jpg',
      })

      prisma.channel.findUnique.mockResolvedValue(existing)
      rss.fetchChannelVideos.mockResolvedValue([makeRssEntry({ authorName: 'Fresh Name' })])
      youtubeMetadata.resolveChannelMeta.mockResolvedValue({
        channelId: 'UC123',
        avatarUrl: 'https://yt3.ggpht.com/fresh.jpg',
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
        },
      })
      expect(prisma.video.createMany).not.toHaveBeenCalled()
      expect(result.name).toBe('Fresh Name')
      expect(result.avatarUrl).toBe('https://yt3.ggpht.com/fresh.jpg')
    })

    it('should preserve existing metadata when the source does not return replacements', async () => {
      const existing = makeChannel({
        name: 'Existing Name',
        avatarUrl: 'https://old.example/avatar.jpg',
      })

      prisma.channel.findUnique.mockResolvedValue(existing)
      rss.fetchChannelVideos.mockResolvedValue([])
      youtubeMetadata.resolveChannelMeta.mockResolvedValue({ channelId: 'UC123', avatarUrl: null })
      prisma.channel.update.mockResolvedValue(existing)

      await service.refreshMetadata(1)

      expect(prisma.channel.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: {
          name: 'Existing Name',
          avatarUrl: 'https://old.example/avatar.jpg',
        },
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
      })
      expect(result.id).toBe(1)
      expect(result.youtubeChannelId).toBe('UC123')
    })

    it('should throw NotFoundException when no channel matches the YouTube ID', async () => {
      prisma.channel.findUnique.mockResolvedValue(null)

      await expect(service.findByYoutubeId('UCnotfound')).rejects.toThrow(NotFoundException)
    })
  })
})
