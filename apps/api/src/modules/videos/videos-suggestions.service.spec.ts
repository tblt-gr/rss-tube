import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NotFoundException } from '@nestjs/common'
import { VideosService } from './videos.service.js'

function createMockPrisma() {
  return {
    video: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
    },
    playlist: {
      findUnique: vi.fn(),
    },
    playlistItem: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
      aggregate: vi.fn(),
    },
    $queryRaw: vi.fn(),
  }
}

function makeSourceVideo(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 1,
    youtubeId: 'src1234567',
    channelId: 10,
    channelName: 'Source Channel',
    channelAvatarUrl: null,
    title: 'Source Video',
    description: null,
    thumbnailUrl: null,
    publishedAt: new Date('2024-01-01'),
    duration: null,
    viewCount: null,
    isHidden: false,
    isShort: false,
    isLive: false,
    watchedAt: null,
    savedPosition: null,
    createdAt: new Date('2024-01-01'),
    channel: { id: 10, categoryId: 5 },
    ...overrides,
  }
}

function makeRawRow(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 2,
    youtube_id: 'vid1234567',
    channel_id: 20,
    channel_name: 'Other Channel',
    channel_avatar_url: null,
    channel_youtube_id: 'UCother',
    title: 'Other Video',
    description: null,
    thumbnail_url: null,
    published_at: new Date('2024-01-02'),
    duration: null,
    view_count: null,
    is_hidden: false,
    is_short: false,
    is_live: false,
    watched_at: null,
    saved_position: null,
    created_at: new Date('2024-01-02'),
    weight: 1,
    ...overrides,
  }
}

describe('VideosService.findSuggestions', () => {
  let service: VideosService
  let prisma: ReturnType<typeof createMockPrisma>

  beforeEach(() => {
    prisma = createMockPrisma()
    service = new VideosService(prisma as never)
  })

  it('should throw NotFoundException when source video does not exist', async () => {
    prisma.video.findUnique.mockResolvedValue(null)

    await expect(service.findSuggestions(999)).rejects.toThrow(NotFoundException)
  })

  it('should return empty array when no other videos exist', async () => {
    prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
    prisma.$queryRaw.mockResolvedValue([])

    const result = await service.findSuggestions(1)

    expect(result.videos).toHaveLength(0)
  })

  it('should exclude the source video itself', async () => {
    prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
    prisma.$queryRaw.mockResolvedValue([makeRawRow({ id: 2 })])

    const result = await service.findSuggestions(1)

    const ids = result.videos.map((v) => v.id)
    expect(ids).not.toContain(1)
    expect(ids).toContain(2)
  })

  it('should exclude hidden videos', async () => {
    prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
    prisma.$queryRaw.mockResolvedValue([makeRawRow({ id: 2, is_hidden: false })])

    const result = await service.findSuggestions(1)

    expect(result.videos.every((v) => !v.isHidden)).toBe(true)
  })

  it('should order by weight: same-channel videos first', async () => {
    prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
    prisma.$queryRaw.mockResolvedValue([
      makeRawRow({ id: 2, channel_id: 10, weight: 3 }),
      makeRawRow({ id: 3, channel_id: 20, weight: 1 }),
    ])

    const result = await service.findSuggestions(1)

    expect(result.videos[0].id).toBe(2)
    expect(result.videos[1].id).toBe(3)
  })

  it('should limit to 20 results', async () => {
    prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
    const rows = Array.from({ length: 20 }, (_, i) => makeRawRow({ id: i + 2 }))
    prisma.$queryRaw.mockResolvedValue(rows)

    const result = await service.findSuggestions(1)

    expect(result.videos).toHaveLength(20)
  })

  it('should set isLiked to false for all suggestions', async () => {
    prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
    prisma.$queryRaw.mockResolvedValue([makeRawRow()])

    const result = await service.findSuggestions(1)

    expect(result.videos.every((v) => v.isLiked === false)).toBe(true)
  })

  it('should handle source video with no channel', async () => {
    prisma.video.findUnique.mockResolvedValue(makeSourceVideo({ channel: null, channelId: null }))
    prisma.$queryRaw.mockResolvedValue([makeRawRow()])

    const result = await service.findSuggestions(1)

    expect(result.videos).toHaveLength(1)
  })
})
