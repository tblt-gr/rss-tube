import { describe, it, expect, beforeEach } from 'vitest'
import { act } from '@testing-library/react'
import { usePlayerStore } from './player-store'
import type { Video } from '@shared/schemas/video.schema'

const makeVideo = (id: number): Video => ({
  id,
  youtubeId: `yt${id}`,
  channelId: 1,
  channelName: 'Channel',
  channelYoutubeUrl: null,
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
})

const v1 = makeVideo(1)
const v2 = makeVideo(2)
const v3 = makeVideo(3)

function resetStore(queue: Video[], currentPosition: number, currentVideo: Video | null = null) {
  usePlayerStore.setState({
    queue,
    currentPosition,
    currentVideo: currentVideo ?? queue[currentPosition] ?? null,
    playerState: currentVideo ?? queue[currentPosition] ? 'mini' : 'hidden',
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
    // currentVideo must remain the same video (v3) even though its index shifted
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
    // v3 shifted into position 1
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
    usePlayerStore.setState({ currentVideo: v1, playerState: 'mini', queue: [v1], currentPosition: 0 })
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
