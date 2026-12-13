import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FeedService } from '@modules/feed/feed.service'
import { RssService, RssVideoEntry } from '@modules/feed/rss.service'
import { EventsGateway } from '@websocket/events.gateway'

function createMockPrisma() {
  return {
    channel: {
      findMany: vi.fn(),
      update: vi.fn(),
    },
    video: {
      findMany: vi.fn(),
      createMany: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    settings: {
      findUnique: vi.fn().mockResolvedValue({ feedPeriodDays: 30, hideNoDescriptionGlobal: false }),
    },
    globalFilter: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    $transaction: vi.fn(),
  }
}

function createMockScheduler() {
  return {
    addInterval: vi.fn(),
  }
}

function createMockEvents() {
  return {
    emitRefreshProgress: vi.fn(),
    emitRefreshComplete: vi.fn(),
  }
}

function createMockConfig() {
  return {
    get: vi.fn().mockReturnValue(1),
  }
}

function createMockRss() {
  return {
    fetchChannelVideos: vi.fn(),
  }
}

function makeEntry(overrides: Partial<RssVideoEntry> = {}): RssVideoEntry {
  return {
    youtubeId: 'vid123',
    title: 'Test Video',
    description: 'A test video',
    thumbnailUrl: 'https://i3.ytimg.com/vi/vid123/mqdefault.jpg',
    publishedAt: new Date(),
    authorName: 'Test Channel',
    channelYoutubeId: 'UC_test',
    viewCount: null,
    isShort: false,
    ...overrides,
  }
}

function makeChannel(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 1,
    name: 'Channel A',
    youtubeId: 'UC_test',
    avatarUrl: 'https://yt3.ggpht.com/channel-a.jpg',
    muted: false,
    lastFetchedAt: null,
    filters: [],
    ...overrides,
  }
}

describe('FeedService', () => {
  let service: FeedService
  let prisma: ReturnType<typeof createMockPrisma>
  let rss: ReturnType<typeof createMockRss>
  let events: ReturnType<typeof createMockEvents>
  let config: ReturnType<typeof createMockConfig>

  beforeEach(() => {
    prisma = createMockPrisma()
    rss = createMockRss()
    events = createMockEvents()
    config = createMockConfig()
    prisma.channel.update.mockResolvedValue({})
    prisma.video.findMany.mockResolvedValue([])
    prisma.video.createMany.mockResolvedValue({ count: 0 })
    prisma.video.updateMany.mockResolvedValue({ count: 0 })
    prisma.$transaction.mockResolvedValue([])

    service = new FeedService(
      prisma as never,
      rss as unknown as RssService,
      createMockScheduler() as never,
      events as unknown as EventsGateway,
      config as never,
    )
  })

  it('should fetch RSS for all non-muted channels and insert new videos', async () => {
    const channels = [makeChannel()]
    prisma.channel.findMany.mockResolvedValue(channels)
    rss.fetchChannelVideos.mockResolvedValue([makeEntry()])
    prisma.video.findMany.mockResolvedValue([])
    prisma.video.createMany.mockResolvedValue({ count: 1 })

    const result = await service.refreshAll()

    expect(result.newVideos).toBe(1)
    expect(prisma.video.createMany).toHaveBeenCalledOnce()
    expect(prisma.video.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          channelId: 1,
          channelName: 'Channel A',
          channelYoutubeId: 'UC_test',
          channelAvatarUrl: 'https://yt3.ggpht.com/channel-a.jpg',
        }),
      ],
      skipDuplicates: true,
    })
    expect(events.emitRefreshProgress).toHaveBeenCalledWith(1, 1)
    expect(events.emitRefreshComplete).toHaveBeenCalledWith(1)
  })

  it('should persist the RSS short flag for new videos', async () => {
    prisma.settings.findUnique.mockResolvedValue({
      feedPeriodDays: 30,
      hideNoDescriptionGlobal: false,
      skipShortsOnImport: false,
    })
    const channels = [makeChannel()]
    prisma.channel.findMany.mockResolvedValue(channels)
    rss.fetchChannelVideos.mockResolvedValue([makeEntry({ isShort: true })])
    prisma.video.findMany.mockResolvedValue([])
    prisma.video.createMany.mockResolvedValue({ count: 1 })

    await service.refreshAll()

    expect(prisma.video.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          youtubeId: 'vid123',
          isShort: true,
        }),
      ],
      skipDuplicates: true,
    })
  })

  it('should not count existing videos as new', async () => {
    const channels = [makeChannel()]
    prisma.channel.findMany.mockResolvedValue(channels)
    rss.fetchChannelVideos.mockResolvedValue([makeEntry()])
    prisma.video.findMany.mockResolvedValue([{ youtubeId: 'vid123' }])
    prisma.video.createMany.mockResolvedValue({ count: 0 })

    const result = await service.refreshAll()

    expect(result.newVideos).toBe(0)
    expect(prisma.$transaction).toHaveBeenCalled()
  })

  it('should not update existing videos when nothing changed', async () => {
    const channels = [makeChannel()]
    const publishedAt = new Date()
    prisma.channel.findMany.mockResolvedValue(channels)
    rss.fetchChannelVideos.mockResolvedValue([makeEntry({ publishedAt })])
    prisma.video.findMany.mockResolvedValue([
      {
        youtubeId: 'vid123',
        channelId: 1,
        channelName: 'Channel A',
        channelYoutubeId: 'UC_test',
        channelAvatarUrl: 'https://yt3.ggpht.com/channel-a.jpg',
        title: 'Test Video',
        description: 'A test video',
        publishedAt,
        viewCount: null,
        isShort: false,
      },
    ])

    await service.refreshAll()

    expect(prisma.video.createMany).not.toHaveBeenCalled()
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it('should update existing videos when a field changed', async () => {
    const channels = [makeChannel()]
    const publishedAt = new Date()
    prisma.channel.findMany.mockResolvedValue(channels)
    rss.fetchChannelVideos.mockResolvedValue([makeEntry({ publishedAt, title: 'New title' })])
    prisma.video.findMany.mockResolvedValue([
      {
        youtubeId: 'vid123',
        channelId: 1,
        channelName: 'Channel A',
        channelYoutubeId: 'UC_test',
        channelAvatarUrl: 'https://yt3.ggpht.com/channel-a.jpg',
        title: 'Old title',
        description: 'A test video',
        publishedAt,
        viewCount: null,
        isShort: false,
      },
    ])

    await service.refreshAll()

    expect(prisma.$transaction).toHaveBeenCalled()
  })

  it('should skip new shorts when skipShortsOnImport is enabled', async () => {
    prisma.settings.findUnique.mockResolvedValue({
      feedPeriodDays: 30,
      hideNoDescriptionGlobal: false,
      skipShortsOnImport: true,
    })
    const channels = [makeChannel()]
    prisma.channel.findMany.mockResolvedValue(channels)
    rss.fetchChannelVideos.mockResolvedValue([
      makeEntry({ youtubeId: 'short123', isShort: true }),
      makeEntry({ youtubeId: 'long123', isShort: false }),
    ])
    prisma.video.findMany.mockResolvedValue([])
    prisma.video.createMany.mockResolvedValue({ count: 1 })

    const result = await service.refreshAll()

    expect(result.newVideos).toBe(1)
    const createManyCall = prisma.video.createMany.mock.calls[0][0]
    expect(createManyCall.data).toHaveLength(1)
    expect(createManyCall.data[0].youtubeId).toBe('long123')
  })

  it('should skip new shorts by default when settings are absent', async () => {
    prisma.settings.findUnique.mockResolvedValue(null)
    const channels = [makeChannel()]
    prisma.channel.findMany.mockResolvedValue(channels)
    rss.fetchChannelVideos.mockResolvedValue([
      makeEntry({ youtubeId: 'short123', isShort: true }),
      makeEntry({ youtubeId: 'long123', isShort: false }),
    ])
    prisma.video.findMany.mockResolvedValue([])
    prisma.video.createMany.mockResolvedValue({ count: 1 })

    const result = await service.refreshAll()

    expect(result.newVideos).toBe(1)
    const createManyCall = prisma.video.createMany.mock.calls[0][0]
    expect(createManyCall.data).toHaveLength(1)
    expect(createManyCall.data[0].youtubeId).toBe('long123')
  })

  it('should still update existing shorts when skipShortsOnImport is enabled', async () => {
    prisma.settings.findUnique.mockResolvedValue({
      feedPeriodDays: 30,
      hideNoDescriptionGlobal: false,
      skipShortsOnImport: true,
    })
    const channels = [makeChannel()]
    prisma.channel.findMany.mockResolvedValue(channels)
    rss.fetchChannelVideos.mockResolvedValue([makeEntry({ youtubeId: 'short123', isShort: true })])
    prisma.video.findMany.mockResolvedValue([{ youtubeId: 'short123' }])

    const result = await service.refreshAll()

    expect(result.newVideos).toBe(0)
    expect(prisma.video.createMany).not.toHaveBeenCalled()
    expect(prisma.$transaction).toHaveBeenCalled()
  })

  it('should skip videos older than the configured period', async () => {
    const channels = [makeChannel()]
    prisma.channel.findMany.mockResolvedValue(channels)

    const oldDate = new Date()
    oldDate.setDate(oldDate.getDate() - 60)
    rss.fetchChannelVideos.mockResolvedValue([makeEntry({ publishedAt: oldDate })])

    const result = await service.refreshAll()

    expect(result.newVideos).toBe(0)
    expect(prisma.video.findMany).not.toHaveBeenCalled()
  })

  it('should skip if refresh is already in progress', async () => {
    const channels = [makeChannel()]
    prisma.channel.findMany.mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve(channels), 100)),
    )
    rss.fetchChannelVideos.mockResolvedValue([])

    const first = service.refreshAll()
    const second = await service.refreshAll()

    expect(second.newVideos).toBe(0)
    await first
  })

  it('should continue processing when a channel fails', async () => {
    const channels = [
      makeChannel({ id: 1, name: 'Failing', rssUrl: 'https://example.com/rss/fail' }),
      makeChannel({ id: 2, name: 'Working', rssUrl: 'https://example.com/rss/ok' }),
    ]
    prisma.channel.findMany.mockResolvedValue(channels)
    rss.fetchChannelVideos
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce([makeEntry({ youtubeId: 'new123' })])
    prisma.video.findMany.mockResolvedValue([])
    prisma.video.createMany.mockResolvedValue({ count: 1 })

    const result = await service.refreshAll()

    expect(result.newVideos).toBe(1)
    expect(events.emitRefreshProgress).toHaveBeenCalledTimes(2)
    expect(prisma.channel.update).toHaveBeenCalledOnce()
    expect(prisma.channel.update).toHaveBeenCalledWith({
      where: { id: 2 },
      data: { lastFetchedAt: expect.any(Date) },
    })
  })

  it('should skip channels fetched less than 30 minutes ago', async () => {
    const recentDate = new Date(Date.now() - 5 * 60 * 1000) // 5 min ago
    const channels = [makeChannel({ lastFetchedAt: recentDate })]
    prisma.channel.findMany.mockResolvedValue(channels)

    const result = await service.refreshAll()

    expect(result.newVideos).toBe(0)
    expect(rss.fetchChannelVideos).not.toHaveBeenCalled()
  })

  it('should fetch channels with lastFetchedAt older than 30 minutes', async () => {
    const oldDate = new Date(Date.now() - 40 * 60 * 1000) // 40 min ago
    const channels = [makeChannel({ lastFetchedAt: oldDate })]
    prisma.channel.findMany.mockResolvedValue(channels)
    rss.fetchChannelVideos.mockResolvedValue([makeEntry()])
    prisma.video.findMany.mockResolvedValue([])
    prisma.video.createMany.mockResolvedValue({ count: 1 })

    const result = await service.refreshAll()

    expect(result.newVideos).toBe(1)
    expect(prisma.channel.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { lastFetchedAt: expect.any(Date) },
    })
  })

  it('should update lastFetchedAt after successful fetch', async () => {
    const channels = [makeChannel()]
    prisma.channel.findMany.mockResolvedValue(channels)
    rss.fetchChannelVideos.mockResolvedValue([])

    await service.refreshAll()

    expect(prisma.channel.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { lastFetchedAt: expect.any(Date) },
    })
  })

  it('should process multiple channels concurrently', async () => {
    const channels = Array.from({ length: 10 }, (_, i) =>
      makeChannel({ id: i + 1, name: `Channel ${i + 1}`, rssUrl: `https://example.com/rss/${i}` }),
    )
    prisma.channel.findMany.mockResolvedValue(channels)
    rss.fetchChannelVideos.mockResolvedValue([])

    const result = await service.refreshAll()

    expect(result.newVideos).toBe(0)
    expect(rss.fetchChannelVideos).toHaveBeenCalledTimes(10)
    expect(events.emitRefreshProgress).toHaveBeenCalledTimes(10)
  })

  describe('refreshSingleChannel', () => {
    it('should only query the requested channel', async () => {
      prisma.channel.findMany.mockResolvedValue([makeChannel()])
      rss.fetchChannelVideos.mockResolvedValue([])

      await service.refreshSingleChannel('UC_test')

      expect(prisma.channel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { muted: false, youtubeId: 'UC_test' },
        }),
      )
    })

    it('should refresh the channel and emit completion', async () => {
      prisma.channel.findMany.mockResolvedValue([makeChannel()])
      rss.fetchChannelVideos.mockResolvedValue([makeEntry()])
      prisma.video.findMany.mockResolvedValue([])
      prisma.video.createMany.mockResolvedValue({ count: 1 })

      const result = await service.refreshSingleChannel('UC_test')

      expect(result.newVideos).toBe(1)
      expect(events.emitRefreshProgress).toHaveBeenCalledWith(1, 1)
      expect(events.emitRefreshComplete).toHaveBeenCalledWith(1)
    })

    it('should emit completion without fetching when the channel is not found or muted', async () => {
      prisma.channel.findMany.mockResolvedValue([])

      const result = await service.refreshSingleChannel('UC_missing')

      expect(result.newVideos).toBe(0)
      expect(rss.fetchChannelVideos).not.toHaveBeenCalled()
      expect(events.emitRefreshComplete).toHaveBeenCalledWith(0)
    })

    it('should force-refresh a recently fetched channel', async () => {
      const recentDate = new Date(Date.now() - 5 * 60 * 1000)
      prisma.channel.findMany.mockResolvedValue([makeChannel({ lastFetchedAt: recentDate })])
      rss.fetchChannelVideos.mockResolvedValue([makeEntry()])
      prisma.video.findMany.mockResolvedValue([])
      prisma.video.createMany.mockResolvedValue({ count: 1 })

      const result = await service.refreshSingleChannel('UC_test', true)

      expect(result.newVideos).toBe(1)
      expect(rss.fetchChannelVideos).toHaveBeenCalledOnce()
    })
  })

  describe('refreshCategory', () => {
    it('should only query channels belonging to the category', async () => {
      prisma.channel.findMany.mockResolvedValue([makeChannel()])
      rss.fetchChannelVideos.mockResolvedValue([])

      await service.refreshCategory(7)

      expect(prisma.channel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { muted: false, categories: { some: { categoryId: 7 } } },
        }),
      )
    })

    it('should force-refresh recently fetched channels of the category', async () => {
      const recentDate = new Date(Date.now() - 5 * 60 * 1000)
      prisma.channel.findMany.mockResolvedValue([makeChannel({ lastFetchedAt: recentDate })])
      rss.fetchChannelVideos.mockResolvedValue([makeEntry()])
      prisma.video.findMany.mockResolvedValue([])
      prisma.video.createMany.mockResolvedValue({ count: 1 })

      const result = await service.refreshCategory(7, true)

      expect(result.newVideos).toBe(1)
      expect(events.emitRefreshComplete).toHaveBeenCalledWith(1)
    })
  })

  describe('disabled filters', () => {
    it.each([
      ['a full refresh', () => service.refreshAll()],
      ['a single channel refresh', () => service.refreshSingleChannel('UC_test', true)],
      ['a category refresh', () => service.refreshCategory(3, true)],
    ])('loads only enabled filters during %s', async (_label, refresh) => {
      prisma.channel.findMany.mockResolvedValue([])

      await refresh()

      expect(prisma.channel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ include: { filters: { where: { isEnabled: true } } } }),
      )
      expect(prisma.globalFilter.findMany).toHaveBeenCalledWith({ where: { isEnabled: true } })
    })
  })

  describe('channel filters', () => {
    it('should not create videos excluded by a BLACKLIST filter', async () => {
      const channels = [
        makeChannel({
          filters: [{ field: 'TITLE', mode: 'BLACKLIST', expressions: ['spam'] }],
        }),
      ]
      prisma.channel.findMany.mockResolvedValue(channels)
      rss.fetchChannelVideos.mockResolvedValue([
        makeEntry({ youtubeId: 'spam1', title: 'Spam video' }),
        makeEntry({ youtubeId: 'good1', title: 'Good video' }),
      ])
      prisma.video.findMany.mockResolvedValue([])
      prisma.video.createMany.mockResolvedValue({ count: 1 })

      const result = await service.refreshAll()

      expect(result.newVideos).toBe(1)
      const createManyCall = prisma.video.createMany.mock.calls[0][0]
      expect(createManyCall.data).toHaveLength(1)
      expect(createManyCall.data[0].youtubeId).toBe('good1')
    })

    it('should not insert videos excluded by a BLACKLIST filter', async () => {
      const channels = [
        makeChannel({
          filters: [{ field: 'TITLE', mode: 'BLACKLIST', expressions: ['spam'] }],
        }),
      ]
      prisma.channel.findMany.mockResolvedValue(channels)
      rss.fetchChannelVideos.mockResolvedValue([
        makeEntry({ youtubeId: 'spam1', title: 'Spam video' }),
      ])
      prisma.video.findMany.mockResolvedValue([])
      prisma.video.createMany.mockResolvedValue({ count: 0 })

      const result = await service.refreshAll()

      expect(result.newVideos).toBe(0)
      expect(prisma.video.createMany).not.toHaveBeenCalled()
    })

    it('should not create videos excluded by a WHITELIST filter', async () => {
      const channels = [
        makeChannel({
          filters: [{ field: 'TITLE', mode: 'WHITELIST', expressions: ['tutorial'] }],
        }),
      ]
      prisma.channel.findMany.mockResolvedValue(channels)
      rss.fetchChannelVideos.mockResolvedValue([
        makeEntry({ youtubeId: 'tut1', title: 'Tutorial video' }),
        makeEntry({ youtubeId: 'vlog1', title: 'Vlog today' }),
      ])
      prisma.video.findMany.mockResolvedValue([])
      prisma.video.createMany.mockResolvedValue({ count: 1 })

      const result = await service.refreshAll()

      expect(result.newVideos).toBe(1)
      const createManyCall = prisma.video.createMany.mock.calls[0][0]
      expect(createManyCall.data[0].youtubeId).toBe('tut1')
    })
  })
})
