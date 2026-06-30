import { describe, expect, it, vi } from 'vitest'
import type { TFunction } from 'i18next'
import type { Video } from '@shared/schemas/video.schema'
import { createVideoContextMenuItems } from '@/components/ui/context-menu/video-context-menu'

const video: Video = {
  id: 1,
  youtubeId: 'video-1',
  channelId: 1,
  channelName: 'Channel',
  channelYoutubeUrl: null,
  channelYoutubeId: null,
  channelAvatarUrl: null,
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
  createdAt: '2024-01-01T00:00:00.000Z',
  isLiked: false,
}

describe('createVideoContextMenuItems', () => {
  it('builds reusable video actions in the requested order', () => {
    const onAddToQueue = vi.fn()
    const onWatchLater = vi.fn()
    const onSaveToPlaylist = vi.fn()
    const t = ((key: string) => key) as TFunction

    const items = createVideoContextMenuItems(video, t, [
      { type: 'addToQueue', onSelect: onAddToQueue },
      { type: 'watchLater', onSelect: onWatchLater },
      { type: 'saveToPlaylist', onSelect: onSaveToPlaylist },
    ])

    expect(items).toHaveLength(3)
    expect(items.map((item) => ('separator' in item ? 'separator' : item.label))).toEqual([
      'feed.contextMenu.addToQueue',
      'feed.contextMenu.watchLater',
      'feed.contextMenu.saveToPlaylist',
    ])

    if ('separator' in items[0]) throw new Error('Expected action')
    items[0].onClick()

    expect(onAddToQueue).toHaveBeenCalledWith(video)
  })
})
