import { beforeEach, describe, expect, it } from 'vitest'
import { act } from '@testing-library/react'
import { usePlayerStore } from '@/stores/player-store'
import type { Video } from '@shared/schemas/video.schema'

const makeVideo = (id: number): Video => ({
  id,
  youtubeId: `yt${id}`,
  channelId: 1,
  channelName: 'Channel',
  channelYoutubeUrl: null,
  channelYoutubeId: null,
  channelAvatarUrl: null,
  title: `Video ${id}`,
  description: null,
  thumbnailUrl: null,
  publishedAt: new Date().toISOString(),
  duration: null,
  isHidden: false,
  isShort: false,
  isLive: false,
  savedPosition: null,
  viewCount: null,
  watchedAt: null,
  createdAt: new Date().toISOString(),
  isLiked: false,
})

const v1 = makeVideo(1)
const v2 = makeVideo(2)
const v3 = makeVideo(3)

function resetStore(queue: Video[], currentPosition: number, currentVideo: Video | null = null) {
  usePlayerStore.setState({
    queue,
    currentPosition,
    currentVideo: currentVideo ?? queue[currentPosition] ?? null,
    playerState: (currentVideo ?? queue[currentPosition]) ? 'mini' : 'hidden',
  })
}

describe('usePlayerStore — removeFromQueue', () => {
  beforeEach(() => {
    usePlayerStore.setState({
      currentVideo: null,
      playerState: 'hidden',
      queue: [],
      currentPosition: 0,
    })
  })

  it('removes a video after the current position without changing currentPosition', () => {
    resetStore([v1, v2, v3], 0)
    act(() => {
      usePlayerStore.getState().removeFromQueue(v3.id)
    })
    const { queue, currentPosition, currentVideo } = usePlayerStore.getState()
    expect(queue).toHaveLength(2)
    expect(queue.map((v) => v.id)).toEqual([1, 2])
    expect(currentPosition).toBe(0)
    expect(currentVideo?.id).toBe(1)
  })

  it('removes a video before the current position and decrements currentPosition', () => {
    resetStore([v1, v2, v3], 2)
    act(() => {
      usePlayerStore.getState().removeFromQueue(v1.id)
    })
    const { queue, currentPosition, currentVideo } = usePlayerStore.getState()
    expect(queue).toHaveLength(2)
    expect(queue.map((v) => v.id)).toEqual([2, 3])
    expect(currentPosition).toBe(1)
    expect(currentVideo?.id).toBe(3)
    expect(currentVideo).toEqual(queue[currentPosition])
  })

  it('removes current video and advances to the next one when next exists', () => {
    resetStore([v1, v2, v3], 1)
    act(() => {
      usePlayerStore.getState().removeFromQueue(v2.id)
    })
    const { queue, currentPosition, currentVideo } = usePlayerStore.getState()
    expect(queue).toHaveLength(2)
    expect(queue.map((v) => v.id)).toEqual([1, 3])
    expect(currentPosition).toBe(1)
    expect(currentVideo?.id).toBe(3)
  })

  it('removes the only video (current) and calls close', () => {
    resetStore([v1], 0)
    act(() => {
      usePlayerStore.getState().removeFromQueue(v1.id)
    })
    const { queue, currentVideo, playerState } = usePlayerStore.getState()
    expect(queue).toHaveLength(0)
    expect(currentVideo).toBeNull()
    expect(playerState).toBe('hidden')
  })

  it('removes current video at last position and goes to new last item', () => {
    resetStore([v1, v2, v3], 2)
    act(() => {
      usePlayerStore.getState().removeFromQueue(v3.id)
    })
    const { queue, currentPosition, currentVideo } = usePlayerStore.getState()
    expect(queue).toHaveLength(2)
    expect(queue.map((v) => v.id)).toEqual([1, 2])
    expect(currentPosition).toBe(1)
    expect(currentVideo?.id).toBe(2)
  })

  it('does nothing when videoId is not in queue', () => {
    resetStore([v1, v2], 0)
    act(() => {
      usePlayerStore.getState().removeFromQueue(999)
    })
    const { queue, currentPosition } = usePlayerStore.getState()
    expect(queue).toHaveLength(2)
    expect(currentPosition).toBe(0)
  })
})

describe('usePlayerStore — addToQueue', () => {
  beforeEach(() => {
    usePlayerStore.setState({
      currentVideo: null,
      playerState: 'hidden',
      queue: [],
      currentPosition: 0,
    })
  })

  it('auto-starts playback when player is hidden', () => {
    act(() => {
      usePlayerStore.getState().addToQueue(v1)
    })
    const { queue, currentVideo, playerState, currentPosition } = usePlayerStore.getState()
    expect(queue).toHaveLength(1)
    expect(queue[0].id).toBe(v1.id)
    expect(currentVideo?.id).toBe(v1.id)
    expect(playerState).toBe('mini')
    expect(currentPosition).toBe(0)
  })

  it('adds to queue without changing playback when player is active', () => {
    usePlayerStore.setState({
      currentVideo: v1,
      playerState: 'mini',
      queue: [v1],
      currentPosition: 0,
    })
    act(() => {
      usePlayerStore.getState().addToQueue(v2)
    })
    const { queue, currentVideo, playerState, currentPosition } = usePlayerStore.getState()
    expect(queue).toHaveLength(2)
    expect(queue[1].id).toBe(v2.id)
    expect(currentVideo?.id).toBe(v1.id)
    expect(playerState).toBe('mini')
    expect(currentPosition).toBe(0)
  })

  it('does not add the same video twice', () => {
    act(() => {
      usePlayerStore.getState().addToQueue(v1)
      usePlayerStore.getState().addToQueue(v1)
    })
    const { queue } = usePlayerStore.getState()
    expect(queue).toHaveLength(1)
  })
})

describe('usePlayerStore — queueNext', () => {
  beforeEach(() => {
    usePlayerStore.setState({
      currentVideo: null,
      playerState: 'hidden',
      queue: [],
      currentPosition: 0,
      queueSourceName: null,
    })
  })

  it('inserts a new video right after the current one and starts playing it', () => {
    resetStore([v1, v2, v3], 0)
    act(() => {
      usePlayerStore.getState().queueNext(makeVideo(4))
    })
    const { queue, currentPosition, currentVideo } = usePlayerStore.getState()
    expect(queue.map((video) => video.id)).toEqual([1, 4, 2, 3])
    expect(currentPosition).toBe(1)
    expect(currentVideo?.id).toBe(4)
  })

  it('moves an existing queued video to the next slot after the current one and starts playing it', () => {
    resetStore([v1, v2, v3], 0)
    act(() => {
      usePlayerStore.getState().queueNext(v3)
    })
    const { queue, currentPosition, currentVideo } = usePlayerStore.getState()
    expect(queue.map((video) => video.id)).toEqual([1, 3, 2])
    expect(currentPosition).toBe(1)
    expect(currentVideo?.id).toBe(3)
  })

  it('replaces the current video instead of building a queue when no queue is active', () => {
    resetStore([v1], 0)
    act(() => {
      usePlayerStore.getState().queueNext(v2)
    })
    const { queue, currentPosition, currentVideo } = usePlayerStore.getState()
    expect(queue.map((video) => video.id)).toEqual([2])
    expect(currentPosition).toBe(0)
    expect(currentVideo?.id).toBe(2)
  })
})

describe('usePlayerStore — clearQueue', () => {
  beforeEach(() => {
    usePlayerStore.setState({
      currentVideo: null,
      playerState: 'hidden',
      queue: [],
      currentPosition: 0,
    })
  })

  it('clears queue items without stopping playback', () => {
    resetStore([v1, v2, v3], 1)
    act(() => {
      usePlayerStore.getState().clearQueue()
    })
    const { queue, currentVideo, playerState, currentPosition } = usePlayerStore.getState()
    expect(queue).toHaveLength(0)
    expect(currentVideo?.id).toBe(v2.id)
    expect(playerState).toBe('mini')
    expect(currentPosition).toBe(0)
  })
})

describe('usePlayerStore — reorderQueueItem', () => {
  beforeEach(() => {
    usePlayerStore.setState({
      currentVideo: null,
      playerState: 'hidden',
      queue: [],
      currentPosition: 0,
    })
  })

  it('moves a video to a new queue position', () => {
    resetStore([v1, v2, v3], 0)
    act(() => {
      usePlayerStore.getState().reorderQueueItem(2, 0)
    })
    const { queue } = usePlayerStore.getState()
    expect(queue.map((v) => v.id)).toEqual([3, 1, 2])
  })

  it('keeps the current video selected when moving another item before it', () => {
    resetStore([v1, v2, v3], 1)
    act(() => {
      usePlayerStore.getState().reorderQueueItem(2, 0)
    })
    const { queue, currentPosition, currentVideo } = usePlayerStore.getState()
    expect(queue.map((v) => v.id)).toEqual([3, 1, 2])
    expect(currentVideo?.id).toBe(2)
    expect(currentPosition).toBe(2)
  })

  it('keeps the current video selected when moving it to a new position', () => {
    resetStore([v1, v2, v3], 1)
    act(() => {
      usePlayerStore.getState().reorderQueueItem(1, 0)
    })
    const { queue, currentPosition, currentVideo } = usePlayerStore.getState()
    expect(queue.map((v) => v.id)).toEqual([2, 1, 3])
    expect(currentVideo?.id).toBe(2)
    expect(currentPosition).toBe(0)
  })

  it('preserves current video state that is not synced to the queue', () => {
    resetStore([v1, v2, v3], 1)
    act(() => {
      usePlayerStore.getState().savePosition(42)
      usePlayerStore.getState().reorderQueueItem(2, 0)
    })
    const { queue, currentPosition, currentVideo } = usePlayerStore.getState()
    expect(queue.map((v) => v.id)).toEqual([3, 1, 2])
    expect(currentPosition).toBe(2)
    expect(currentVideo?.id).toBe(2)
    expect(currentVideo?.savedPosition).toBe(42)
  })

  it('uses the updated order for playback sequence', () => {
    resetStore([v1, v2, v3], 0)
    act(() => {
      usePlayerStore.getState().reorderQueueItem(2, 1)
      usePlayerStore.getState().playNext()
    })
    const { queue, currentPosition, currentVideo } = usePlayerStore.getState()
    expect(queue.map((v) => v.id)).toEqual([1, 3, 2])
    expect(currentPosition).toBe(1)
    expect(currentVideo?.id).toBe(3)
  })
})

describe('usePlayerStore — queueSourceName', () => {
  beforeEach(() => {
    usePlayerStore.setState({
      currentVideo: null,
      playerState: 'hidden',
      queue: [],
      currentPosition: 0,
      queueSourceName: null,
      queueSourceSlug: null,
    })
  })

  it('setQueue with source name sets queueSourceName', () => {
    act(() => {
      usePlayerStore.getState().setQueue([v1, v2], 'My Playlist')
    })
    expect(usePlayerStore.getState().queueSourceName).toBe('My Playlist')
  })

  it('setQueue without source name clears queueSourceName', () => {
    usePlayerStore.setState({ queueSourceName: 'My Playlist' })
    act(() => {
      usePlayerStore.getState().setQueue([v1, v2])
    })
    expect(usePlayerStore.getState().queueSourceName).toBeNull()
  })

  it('addToQueue clears queueSourceName', () => {
    usePlayerStore.setState({
      queue: [v1],
      currentVideo: v1,
      playerState: 'mini',
      queueSourceName: 'My Playlist',
    })
    act(() => {
      usePlayerStore.getState().addToQueue(v2)
    })
    expect(usePlayerStore.getState().queueSourceName).toBeNull()
  })

  it('removeFromQueue keeps queueSourceName', () => {
    usePlayerStore.setState({
      queue: [v1, v2],
      currentVideo: v1,
      currentPosition: 0,
      playerState: 'mini',
      queueSourceName: 'My Playlist',
    })
    act(() => {
      usePlayerStore.getState().removeFromQueue(v2.id)
    })
    expect(usePlayerStore.getState().queueSourceName).toBe('My Playlist')
  })

  it('clearQueue clears queueSourceName', () => {
    usePlayerStore.setState({ queue: [v1, v2], queueSourceName: 'My Playlist' })
    act(() => {
      usePlayerStore.getState().clearQueue()
    })
    expect(usePlayerStore.getState().queueSourceName).toBeNull()
  })

  it('play with video not in queue clears queueSourceName', () => {
    usePlayerStore.setState({
      queue: [v1],
      currentVideo: v1,
      playerState: 'mini',
      queueSourceName: 'My Playlist',
    })
    act(() => {
      usePlayerStore.getState().play(v2)
    })
    expect(usePlayerStore.getState().queueSourceName).toBeNull()
  })

  it('play with video already in queue preserves queueSourceName', () => {
    usePlayerStore.setState({
      queue: [v1, v2],
      currentVideo: v1,
      currentPosition: 0,
      playerState: 'mini',
      queueSourceName: 'My Playlist',
    })
    act(() => {
      usePlayerStore.getState().play(v2)
    })
    expect(usePlayerStore.getState().queueSourceName).toBe('My Playlist')
  })

  it('reorderQueueItem preserves queueSourceName', () => {
    usePlayerStore.setState({
      queue: [v1, v2, v3],
      currentVideo: v1,
      currentPosition: 0,
      playerState: 'mini',
      queueSourceName: 'My Playlist',
    })
    act(() => {
      usePlayerStore.getState().reorderQueueItem(0, 2)
    })
    expect(usePlayerStore.getState().queueSourceName).toBe('My Playlist')
  })

  it('setQueue with source slug sets queueSourceSlug', () => {
    act(() => {
      usePlayerStore.getState().setQueue([v1, v2], 'My Playlist', 'my-playlist')
    })
    expect(usePlayerStore.getState().queueSourceSlug).toBe('my-playlist')
  })

  it('setQueue without source slug sets queueSourceSlug to null', () => {
    act(() => {
      usePlayerStore.getState().setQueue([v1, v2], 'My Playlist')
    })
    expect(usePlayerStore.getState().queueSourceSlug).toBeNull()
  })

  it('play with a new video clears queueSourceSlug', () => {
    act(() => {
      usePlayerStore.getState().setQueue([v1, v2], 'My Playlist', 'my-playlist')
      usePlayerStore.getState().play(v3)
    })
    expect(usePlayerStore.getState().queueSourceSlug).toBeNull()
  })

  it('persists queueSourceName and queueSourceSlug across reloads', () => {
    usePlayerStore.setState({
      queue: [v1, v2],
      queueSourceName: 'My Playlist',
      queueSourceSlug: 'my-playlist',
    })
    const partialize = usePlayerStore.persist.getOptions().partialize
    const persisted = partialize?.(usePlayerStore.getState())
    expect(persisted).toMatchObject({
      queueSourceName: 'My Playlist',
      queueSourceSlug: 'my-playlist',
    })
  })
})

describe('usePlayerStore — repeat and shuffle', () => {
  beforeEach(() => {
    usePlayerStore.setState({
      queue: [],
      currentPosition: 0,
      currentVideo: null,
      playerState: 'hidden',
      repeatMode: 'none',
      shuffleEnabled: false,
      shuffleRemainingIds: [],
    })
  })

  it('cycles repeat mode none -> all -> one -> none', () => {
    expect(usePlayerStore.getState().repeatMode).toBe('none')
    act(() => usePlayerStore.getState().cycleRepeatMode())
    expect(usePlayerStore.getState().repeatMode).toBe('all')
    act(() => usePlayerStore.getState().cycleRepeatMode())
    expect(usePlayerStore.getState().repeatMode).toBe('one')
    act(() => usePlayerStore.getState().cycleRepeatMode())
    expect(usePlayerStore.getState().repeatMode).toBe('none')
  })

  it('playNext does nothing past the last video when repeatMode is none', () => {
    resetStore([v1, v2], 1)
    act(() => usePlayerStore.getState().playNext())
    expect(usePlayerStore.getState().currentPosition).toBe(1)
    expect(usePlayerStore.getState().currentVideo?.id).toBe(2)
  })

  it('playNext wraps to the first video when repeatMode is all and queue is exhausted', () => {
    resetStore([v1, v2], 1)
    usePlayerStore.setState({ repeatMode: 'all' })
    act(() => usePlayerStore.getState().playNext())
    expect(usePlayerStore.getState().currentPosition).toBe(0)
    expect(usePlayerStore.getState().currentVideo?.id).toBe(1)
  })

  it('toggleShuffle enables shuffle and fills the remaining pool excluding the current video', () => {
    resetStore([v1, v2, v3], 0)
    act(() => usePlayerStore.getState().toggleShuffle())
    const { shuffleEnabled, shuffleRemainingIds } = usePlayerStore.getState()
    expect(shuffleEnabled).toBe(true)
    expect(shuffleRemainingIds.slice().sort()).toEqual([2, 3])
  })

  it('toggleShuffle again disables shuffle and clears the pool', () => {
    resetStore([v1, v2, v3], 0)
    act(() => usePlayerStore.getState().toggleShuffle())
    act(() => usePlayerStore.getState().toggleShuffle())
    const { shuffleEnabled, shuffleRemainingIds } = usePlayerStore.getState()
    expect(shuffleEnabled).toBe(false)
    expect(shuffleRemainingIds).toEqual([])
  })

  it('playNext with shuffle enabled picks a video from the remaining pool and shrinks it', () => {
    resetStore([v1, v2, v3], 0)
    usePlayerStore.setState({ shuffleEnabled: true, shuffleRemainingIds: [3, 2] })
    act(() => usePlayerStore.getState().playNext())
    expect(usePlayerStore.getState().currentVideo?.id).toBe(3)
    expect(usePlayerStore.getState().shuffleRemainingIds).toEqual([2])
  })

  it('playNext with shuffle enabled and empty pool does nothing when repeatMode is none', () => {
    resetStore([v1, v2, v3], 0)
    usePlayerStore.setState({ shuffleEnabled: true, shuffleRemainingIds: [] })
    act(() => usePlayerStore.getState().playNext())
    expect(usePlayerStore.getState().currentVideo?.id).toBe(1)
  })

  it('playNext with shuffle enabled and empty pool reshuffles when repeatMode is all', () => {
    resetStore([v1, v2, v3], 0)
    usePlayerStore.setState({ shuffleEnabled: true, shuffleRemainingIds: [], repeatMode: 'all' })
    act(() => usePlayerStore.getState().playNext())
    const { currentVideo, shuffleRemainingIds } = usePlayerStore.getState()
    expect(currentVideo?.id).not.toBe(1)
    expect(shuffleRemainingIds).toHaveLength(1)
  })
})

describe('usePlayerStore — queueNext with a start position', () => {
  beforeEach(() => {
    usePlayerStore.setState({
      currentVideo: null,
      playerState: 'hidden',
      queue: [],
      currentPosition: 0,
      pendingStart: null,
    })
  })

  it('sets the pending start when the video replaces the queue', () => {
    resetStore([v1], 0)
    act(() => {
      usePlayerStore.getState().queueNext(v2, 90)
    })
    const { queue, currentVideo, pendingStart, playerState } = usePlayerStore.getState()
    expect(queue.map((v) => v.id)).toEqual([2])
    expect(currentVideo?.id).toBe(2)
    expect(pendingStart).toBe(90)
    expect(playerState).toBe('mini')
  })

  it('sets the pending start when the video is inserted after the current one', () => {
    resetStore([v1, v2], 0)
    act(() => {
      usePlayerStore.getState().queueNext(v3, 90)
    })
    const { queue, currentVideo, pendingStart } = usePlayerStore.getState()
    expect(queue.map((v) => v.id)).toEqual([1, 3, 2])
    expect(currentVideo?.id).toBe(3)
    expect(pendingStart).toBe(90)
  })

  it('clears a stale pending start when inserting without an offset', () => {
    resetStore([v1, v2], 0)
    usePlayerStore.setState({ pendingStart: 42 })
    act(() => {
      usePlayerStore.getState().queueNext(v3)
    })
    expect(usePlayerStore.getState().pendingStart).toBeNull()
  })

  it('leaves the pending start alone when the video is already current', () => {
    resetStore([v1, v2], 0)
    act(() => {
      usePlayerStore.getState().queueNext(v1, 90)
    })
    const { queue, pendingStart } = usePlayerStore.getState()
    expect(queue.map((v) => v.id)).toEqual([1, 2])
    expect(pendingStart).toBeNull()
  })
})
