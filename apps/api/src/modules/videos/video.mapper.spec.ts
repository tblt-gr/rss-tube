import { describe, expect, it } from 'vitest'
import { videoToDto, type VideoWithChannel } from './video.mapper.js'

function makeVideo(overrides: Partial<VideoWithChannel> = {}): VideoWithChannel {
  return {
    id: 1,
    youtubeId: 'abc12345678',
    channelId: 1,
    channelName: 'Test Channel',
    channelYoutubeId: null,
    channelAvatarUrl: null,
    title: 'Test Video',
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
    channel: { name: 'Test Channel', youtubeId: 'UCtest', avatarUrl: null },
    ...overrides,
  }
}

describe('videoToDto', () => {
  it('returns null channel fields when channel IDs are blank', () => {
    const dto = videoToDto(
      makeVideo({
        channelYoutubeId: '',
        channel: { name: 'Test Channel', youtubeId: '', avatarUrl: null },
      }),
    )

    expect(dto.channelYoutubeId).toBeNull()
    expect(dto.channelYoutubeUrl).toBeNull()
  })

  it('uses video channel identity when no channel relation is linked', () => {
    const dto = videoToDto(
      makeVideo({
        channelId: null,
        channelYoutubeId: 'UCexternal',
        channel: null,
      }),
    )

    expect(dto.channelYoutubeId).toBe('UCexternal')
    expect(dto.channelYoutubeUrl).toBe('https://www.youtube.com/channel/UCexternal')
  })
})
