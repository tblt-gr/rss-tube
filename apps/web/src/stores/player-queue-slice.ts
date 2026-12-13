import type { StateCreator } from 'zustand'
import type { Video } from '@shared/schemas/video.schema'
import { shuffleArray } from '@/lib/shuffle-array'
import { playerPlaybackBridge } from '@/stores/player-playback-bridge'
import {
  PLAYER_STATE,
  type PlayerQueueSlice,
  type PlayerStore,
  type RepeatMode,
} from '@/stores/player-store.types'

function shuffleIds(queue: Video[], excludeId?: number): number[] {
  return shuffleArray(queue.map((video) => video.id).filter((id) => id !== excludeId))
}

export const createPlayerQueueSlice: StateCreator<PlayerStore, [], [], PlayerQueueSlice> = (
  set,
  get,
) => ({
  queue: [],
  queueSourceName: null,
  queueSourceSlug: null,
  queueSourceSort: null,
  queuePage: 0,
  queueHasMore: false,
  queueTotal: 0,
  currentPosition: 0,
  repeatMode: 'none',
  shuffleEnabled: false,
  shuffleRemainingIds: [],
  shuffleHistory: [],

  queueNext: (video, startPosition) => {
    const { currentVideo, queue, currentPosition, playerState } = get()
    if (playerState === PLAYER_STATE.HIDDEN || !currentVideo || queue.length <= 1) {
      get().play(video, startPosition)
      return
    }
    const existingIndex = queue.findIndex((queuedVideo) => queuedVideo.id === video.id)
    if (existingIndex === currentPosition) return
    const queuedVideo = existingIndex >= 0 ? queue[existingIndex] : video
    const baseQueue =
      existingIndex >= 0
        ? queue.filter((queuedItem) => queuedItem.id !== queuedVideo.id)
        : [...queue]
    const currentVideoIndex = baseQueue.findIndex((queuedItem) => queuedItem.id === currentVideo.id)
    const insertIndex =
      currentVideoIndex >= 0
        ? currentVideoIndex + 1
        : Math.min(currentPosition + 1, baseQueue.length)
    const nextQueue = [...baseQueue]
    nextQueue.splice(insertIndex, 0, queuedVideo)
    const nextCurrentPosition = nextQueue.findIndex(
      (queuedItem) => queuedItem.id === currentVideo.id,
    )
    const nextVideoPosition = nextQueue.findIndex((queuedItem) => queuedItem.id === queuedVideo.id)
    set({
      queue: nextQueue,
      currentVideo: nextVideoPosition >= 0 ? nextQueue[nextVideoPosition] : currentVideo,
      currentPosition:
        nextVideoPosition >= 0
          ? nextVideoPosition
          : nextCurrentPosition >= 0
            ? nextCurrentPosition
            : 0,
      queueSourceName: null,
      queueSourceSlug: null,
      queueSourceSort: null,
      queuePage: 0,
      queueHasMore: false,
      queueTotal: nextQueue.length,
      pendingStart: startPosition ?? null,
    })
  },

  addToQueue: (video) => {
    const { queue, playerState, shuffleEnabled, shuffleRemainingIds } = get()
    if (queue.some((queuedVideo) => queuedVideo.id === video.id)) return false
    const newQueue = [...queue, video]
    const newShuffleRemainingIds = shuffleEnabled
      ? [...shuffleRemainingIds, video.id]
      : shuffleRemainingIds
    const queueState = {
      queue: newQueue,
      queueSourceName: null,
      queueSourceSlug: null,
      queueSourceSort: null,
      queuePage: 0,
      queueHasMore: false,
      queueTotal: newQueue.length,
      shuffleRemainingIds: newShuffleRemainingIds,
    }
    if (playerState === PLAYER_STATE.HIDDEN) {
      set({
        ...queueState,
        currentVideo: video,
        playerState: PLAYER_STATE.MINI,
        currentPosition: newQueue.length - 1,
      })
    } else {
      set(queueState)
    }
    return true
  },

  insertIntoQueue: (video, index) => {
    const { queue, shuffleEnabled, shuffleRemainingIds, currentVideo } = get()
    if (queue.some((queuedVideo) => queuedVideo.id === video.id)) return
    const nextQueue = [...queue]
    const clampedIndex = Math.max(0, Math.min(index, nextQueue.length))
    nextQueue.splice(clampedIndex, 0, video)
    const nextPosition = currentVideo
      ? nextQueue.findIndex((queuedVideo) => queuedVideo.id === currentVideo.id)
      : get().currentPosition
    set({
      queue: nextQueue,
      currentPosition: nextPosition >= 0 ? nextPosition : get().currentPosition,
      shuffleRemainingIds: shuffleEnabled
        ? [...shuffleRemainingIds, video.id]
        : shuffleRemainingIds,
    })
  },

  setQueue: (videos, sourceName, sourceSlug, pagination) => {
    const { shuffleEnabled, currentVideo } = get()
    set({
      queue: videos,
      queueSourceName: sourceName ?? null,
      queueSourceSlug: sourceSlug ?? null,
      queueSourceSort: pagination?.sort ?? null,
      queuePage: pagination?.page ?? 0,
      queueHasMore: pagination?.hasMore ?? false,
      queueTotal: pagination?.total ?? videos.length,
      shuffleRemainingIds: shuffleEnabled ? shuffleIds(videos, currentVideo?.id) : [],
      shuffleHistory: [],
    })
  },

  appendToQueue: (videos, page, hasMore) => {
    const { queue, queuePage, shuffleEnabled, shuffleRemainingIds } = get()
    if (page <= queuePage) return
    const existing = new Set(queue.map((video) => video.id))
    const fresh = videos.filter((video) => !existing.has(video.id))
    set({
      queue: fresh.length > 0 ? [...queue, ...fresh] : queue,
      queuePage: page,
      queueHasMore: hasMore,
      shuffleRemainingIds: shuffleEnabled
        ? [...shuffleRemainingIds, ...fresh.map((video) => video.id)]
        : shuffleRemainingIds,
    })
  },

  loadMoreQueue: playerPlaybackBridge.loadMoreQueue,
  setLoadMoreQueue: playerPlaybackBridge.setLoadMoreQueue,

  reorderQueueItem: (fromIndex, toIndex) => {
    const { queue, currentVideo, currentPosition } = get()
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= queue.length ||
      toIndex >= queue.length
    ) {
      return
    }
    const nextQueue = [...queue]
    const [moved] = nextQueue.splice(fromIndex, 1)
    nextQueue.splice(toIndex, 0, moved)
    const currentVideoId = currentVideo?.id ?? queue[currentPosition]?.id
    const nextPosition = nextQueue.findIndex((video) => video.id === currentVideoId)
    set({
      queue: nextQueue,
      currentPosition: nextPosition >= 0 ? nextPosition : 0,
      currentVideo: currentVideo ?? (nextPosition >= 0 ? nextQueue[nextPosition] : null),
    })
  },

  playNext: () => {
    const {
      queue,
      currentPosition,
      currentVideo,
      repeatMode,
      shuffleEnabled,
      shuffleRemainingIds,
      shuffleHistory,
    } = get()
    if (queue.length === 0) return
    if (shuffleEnabled) {
      let pool = shuffleRemainingIds
      if (pool.length === 0) {
        if (repeatMode !== 'all') return
        pool = shuffleIds(queue, currentVideo?.id)
        if (pool.length === 0) return
      }
      const [nextId, ...rest] = pool
      const nextIndex = queue.findIndex((video) => video.id === nextId)
      if (nextIndex < 0) {
        set({ shuffleRemainingIds: rest })
        return
      }
      set({
        currentVideo: queue[nextIndex],
        currentPosition: nextIndex,
        shuffleRemainingIds: rest,
        shuffleHistory: currentVideo ? [...shuffleHistory, currentVideo.id] : shuffleHistory,
      })
      return
    }
    const nextIndex = currentPosition + 1
    if (nextIndex < queue.length) {
      set({ currentVideo: queue[nextIndex], currentPosition: nextIndex })
    } else if (repeatMode === 'all') {
      set({ currentVideo: queue[0], currentPosition: 0 })
    }
  },

  playPrev: () => {
    const { queue, currentPosition, currentVideo, shuffleEnabled, shuffleHistory } = get()
    if (shuffleEnabled) {
      const history = [...shuffleHistory]
      while (history.length > 0) {
        const previousId = history.pop() as number
        const previousIndex = queue.findIndex((video) => video.id === previousId)
        if (previousIndex < 0) continue
        const nextRemaining = currentVideo
          ? [currentVideo.id, ...get().shuffleRemainingIds]
          : get().shuffleRemainingIds
        set({
          currentVideo: queue[previousIndex],
          currentPosition: previousIndex,
          shuffleHistory: history,
          shuffleRemainingIds: nextRemaining,
        })
        return
      }
      return
    }
    const previousIndex = currentPosition - 1
    if (previousIndex >= 0) {
      set({ currentVideo: queue[previousIndex], currentPosition: previousIndex })
    }
  },

  removeFromQueue: (videoId) => {
    const { queue, currentPosition, shuffleRemainingIds, shuffleHistory } = get()
    const removedIndex = queue.findIndex((video) => video.id === videoId)
    if (removedIndex < 0) return
    const newQueue = queue.filter((video) => video.id !== videoId)
    const newShuffleRemainingIds = shuffleRemainingIds.filter((id) => id !== videoId)
    const newShuffleHistory = shuffleHistory.filter((id) => id !== videoId)
    if (removedIndex === currentPosition) {
      if (newQueue.length === 0) {
        get().close()
      } else {
        const newPosition = Math.min(removedIndex, newQueue.length - 1)
        const newCurrentId = newQueue[newPosition].id
        set({
          queue: newQueue,
          currentPosition: newPosition,
          currentVideo: newQueue[newPosition],
          shuffleRemainingIds: newShuffleRemainingIds.filter((id) => id !== newCurrentId),
          shuffleHistory: newShuffleHistory.filter((id) => id !== newCurrentId),
        })
      }
    } else if (removedIndex < currentPosition) {
      const newPosition = currentPosition - 1
      set({
        queue: newQueue,
        currentPosition: newPosition,
        currentVideo: newQueue[newPosition],
        shuffleRemainingIds: newShuffleRemainingIds,
        shuffleHistory: newShuffleHistory,
      })
    } else {
      set({
        queue: newQueue,
        shuffleRemainingIds: newShuffleRemainingIds,
        shuffleHistory: newShuffleHistory,
      })
    }
  },

  cycleRepeatMode: () => {
    const { repeatMode } = get()
    const next: RepeatMode = repeatMode === 'none' ? 'all' : repeatMode === 'all' ? 'one' : 'none'
    set({ repeatMode: next })
  },

  toggleShuffle: () => {
    const { shuffleEnabled, queue, currentVideo } = get()
    const nextEnabled = !shuffleEnabled
    set({
      shuffleEnabled: nextEnabled,
      shuffleRemainingIds: nextEnabled ? shuffleIds(queue, currentVideo?.id) : [],
      shuffleHistory: [],
    })
  },

  clearQueue: () => {
    set({
      queue: [],
      currentPosition: 0,
      queueSourceName: null,
      queueSourceSlug: null,
      queueSourceSort: null,
      queuePage: 0,
      queueHasMore: false,
      queueTotal: 0,
      shuffleRemainingIds: [],
      shuffleHistory: [],
    })
  },
})
