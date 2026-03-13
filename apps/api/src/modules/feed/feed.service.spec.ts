import { describe, it, expect, vi, beforeEach } from 'vitest'
import { FeedService } from './feed.service.js'
import { RssService, RssVideoEntry } from './rss.service.js'
import { EventsGateway } from '../../websocket/events.gateway.js'

function createMockPrisma() {
  return {
    channel: {
      findMany: vi.fn(),
      update: vi.fn(),
    },
    video: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  }
}

function createMockConfig() {
  const values: Record<string, unknown> = {
    REFRESH_INTERVAL_MINUTES: 15,
    FEED_PERIOD_DAYS: 7,
  }
  return {
    get: vi.fn((key: string, defaultValue?: unknown) => values[key] ?? defaultValue),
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
    emitNewVideosAvailable: vi.fn(),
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
    ...overrides,
  }
}

function makeChannel(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 1,
    name: 'Channel A',
    rssUrl: 'https://example.com/rss/a',
    muted: false,
    lastFetchedAt: null,
    ...overrides,
  }
}

describe('FeedService', () => {
  let service: FeedService
  let prisma: ReturnType<typeof createMockPrisma>
  let rss: ReturnType<typeof createMockRss>
  let events: ReturnType<typeof createMockEvents>

  beforeEach(() => {
    prisma = createMockPrisma()
    rss = createMockRss()
    events = createMockEvents()
    prisma.channel.update.mockResolvedValue({})

    service = new FeedService(
      prisma as never,
      rss as unknown as RssService,
      createMockConfig() as never,
      createMockScheduler() as never,
      events as unknown as EventsGateway,
    )
  })

  it('should return status when not refreshing', () => {
    expect(service.getStatus()).toEqual({
      inProgress: false,
      currentChannel: 0,
      totalChannels: 0,
    })
  })

  it('should fetch RSS for all non-muted channels and insert new videos', async () => {
    const channels = [makeChannel()]
    prisma.channel.findMany.mockResolvedValue(channels)
    rss.fetchChannelVideos.mockResolvedValue([makeEntry()])
    prisma.video.findUnique.mockResolvedValue(null)
    prisma.video.create.mockResolvedValue({})

    const result = await service.refreshAll()

    expect(result.newVideos).toBe(1)
    expect(prisma.video.create).toHaveBeenCalledOnce()
    expect(events.emitRefreshProgress).toHaveBeenCalledWith(1, 1)
    expect(events.emitRefreshComplete).toHaveBeenCalledWith(1)
    expect(events.emitNewVideosAvailable).toHaveBeenCalledWith(1)
  })

  it('should update existing videos instead of creating duplicates', async () => {
    const channels = [makeChannel()]
    prisma.channel.findMany.mockResolvedValue(channels)
    rss.fetchChannelVideos.mockResolvedValue([makeEntry()])
    prisma.video.findUnique.mockResolvedValue({ id: 42 })
    prisma.video.update.mockResolvedValue({})

    const result = await service.refreshAll()

    expect(result.newVideos).toBe(0)
    expect(prisma.video.update).toHaveBeenCalled()
    expect(prisma.video.create).not.toHaveBeenCalled()
  })

  it('should skip videos older than the configured period', async () => {
    const channels = [makeChannel()]
    prisma.channel.findMany.mockResolvedValue(channels)

    const oldDate = new Date()
    oldDate.setDate(oldDate.getDate() - 60)
    rss.fetchChannelVideos.mockResolvedValue([makeEntry({ publishedAt: oldDate })])

    const result = await service.refreshAll()

    expect(result.newVideos).toBe(0)
    expect(prisma.video.findUnique).not.toHaveBeenCalled()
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
    prisma.video.findUnique.mockResolvedValue(null)
    prisma.video.create.mockResolvedValue({})

    const result = await service.refreshAll()

    expect(result.newVideos).toBe(1)
    expect(events.emitRefreshProgress).toHaveBeenCalledTimes(2)
  })

  it('should skip channels fetched less than 15 minutes ago', async () => {
    const recentDate = new Date(Date.now() - 5 * 60 * 1000) // 5 min ago
    const channels = [makeChannel({ lastFetchedAt: recentDate })]
    prisma.channel.findMany.mockResolvedValue(channels)

    const result = await service.refreshAll()

    expect(result.newVideos).toBe(0)
    expect(rss.fetchChannelVideos).not.toHaveBeenCalled()
  })

  it('should fetch channels with lastFetchedAt older than 15 minutes', async () => {
    const oldDate = new Date(Date.now() - 20 * 60 * 1000) // 20 min ago
    const channels = [makeChannel({ lastFetchedAt: oldDate })]
    prisma.channel.findMany.mockResolvedValue(channels)
    rss.fetchChannelVideos.mockResolvedValue([makeEntry()])
    prisma.video.findUnique.mockResolvedValue(null)
    prisma.video.create.mockResolvedValue({})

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
})
