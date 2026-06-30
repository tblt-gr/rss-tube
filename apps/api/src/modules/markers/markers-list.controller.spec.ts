import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@nestjs/common', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@nestjs/common')>()
  return {
    ...actual,
    Controller: () => () => undefined,
    Get: () => () => undefined,
    Query: () => () => undefined,
    UseGuards: () => () => undefined,
  }
})

vi.mock('../../common/guards/jwt-auth.guard', () => ({
  JwtAuthGuard: class JwtAuthGuard {},
}))

import { MarkersListController } from '@modules/markers/markers-list.controller'
import { MarkersService } from '@modules/markers/markers.service'

const MOCK_VIDEO = {
  id: 1,
  youtubeId: 'abc123',
  channelId: 1,
  channelName: 'Test Channel',
  channelYoutubeUrl: null,
  channelYoutubeId: null,
  channelAvatarUrl: null,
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
  createdAt: '2024-01-01T00:00:00.000Z',
  isLiked: false,
}

const MOCK_MARKERS = [
  {
    id: 2,
    videoId: 1,
    position: 120,
    note: null,
    createdAt: '2024-02-01T00:00:00.000Z',
    video: MOCK_VIDEO,
  },
  {
    id: 1,
    videoId: 1,
    position: 60,
    note: 'Important',
    createdAt: '2024-01-01T00:00:00.000Z',
    video: MOCK_VIDEO,
  },
]

function createMockMarkersService() {
  return {
    findAllMarkersWithVideos: vi.fn(),
  }
}

describe('MarkersListController', () => {
  let controller: MarkersListController
  let markersService: ReturnType<typeof createMockMarkersService>

  beforeEach(() => {
    markersService = createMockMarkersService()
    controller = new MarkersListController(markersService as unknown as MarkersService)
  })

  it('returns the result from markersService.findAllMarkersWithVideos', async () => {
    const response = { markers: MOCK_MARKERS, page: 1, totalPages: 1, total: 2 }
    markersService.findAllMarkersWithVideos.mockResolvedValue(response)

    const result = await controller.getMarkers({ page: 1, limit: 30 })

    expect(markersService.findAllMarkersWithVideos).toHaveBeenCalledWith({ page: 1, limit: 30 })
    expect(result).toEqual(response)
  })

  it('delegates to markersService.findAllMarkersWithVideos', async () => {
    markersService.findAllMarkersWithVideos.mockResolvedValue({
      markers: [],
      page: 1,
      totalPages: 0,
      total: 0,
    })

    await controller.getMarkers({ page: 1, limit: 30 })

    expect(markersService.findAllMarkersWithVideos).toHaveBeenCalledWith({ page: 1, limit: 30 })
  })
})
