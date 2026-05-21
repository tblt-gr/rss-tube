import { describe, expect, it } from 'vitest'
import { videoToDto, type VideoWithChannel } from './video.mapper.js'

function makeVideo(overrides: Partial<VideoWithChannel> = {}): VideoWithChannel {
  return {
    id: 1,
    youtubeId: 'abc12345678',
    channelId: 1,
    channelName: 'Test Channel',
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
  it('maps blank channel youtube ids to null', () => {
    const dto = videoToDto(
      makeVideo({ channel: { name: 'Test Channel', youtubeId: '', avatarUrl: null } }),
    )

    expect(dto.channelYoutubeId).toBeNull()
    expect(dto.channelYoutubeUrl).toBeNull()
  })

  it('derives thumbnailUrl from youtubeId', () => {
    const dto = videoToDto(makeVideo({ youtubeId: 'derived1234', thumbnailUrl: null }))

    expect(dto.thumbnailUrl).toBe('https://i3.ytimg.com/vi/derived1234/mqdefault.jpg')
  })
})
