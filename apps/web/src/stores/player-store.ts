import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { z } from 'zod'
import type { Video } from '@shared/schemas/video.schema'
import { shuffleArray } from '@/lib/shuffle-array'

const PersistedPlayerSchema = z
  .object({
    currentPosition: z.number().int().nonnegative().default(0),
    queue: z.array(z.unknown()).default([]),
  })
  .passthrough()

export type Corner = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left'

export const PLAYER_STATE = {
  HIDDEN: 'hidden',
  MINI: 'mini',
  FULLSCREEN: 'fullscreen',
} as const

export type PlayerState = (typeof PLAYER_STATE)[keyof typeof PLAYER_STATE]

export type RepeatMode = 'none' | 'all' | 'one'

function shuffleIds(queue: Video[], excludeId?: number): number[] {
  return shuffleArray(queue.map((v) => v.id).filter((id) => id !== excludeId))
}

// Module-level ref — not persisted, wired by YouTubeEmbed on mount
let _togglePlayback: (() => void) | null = null
let _seekTo: ((seconds: number) => void) | null = null
let _getCurrentTime: (() => number) | null = null
let _getDuration: (() => number) | null = null
// Wired by useQueuePagination — fetches and appends the next playlist page
let _loadMoreQueue: (() => void) | null = null

export type QueuePagination = {
  sort: string | null
  page: number
  hasMore: boolean
  total: number
}

interface PlayerStore {
  currentVideo: Video | null
  playerState: PlayerState
  isMinimizing: boolean
  miniCorner: Corner
  queue: Video[]
  queueSourceName: string | null
  queueSourceSlug: string | null
  queueSourceSort: string | null
  queuePage: number
  queueHasMore: boolean
  queueTotal: number
  currentPosition: number
  isPlaying: boolean
  pendingStart: number | null
  repeatMode: RepeatMode
  shuffleEnabled: boolean
  shuffleRemainingIds: number[]
  shuffleHistory: number[]
  play: (video: Video, startPosition?: number) => void
  playExternal: (video: Video) => void
  queueNext: (video: Video) => void
  setPlayerState: (state: PlayerState) => void
  setMiniCorner: (corner: Corner) => void
  minimize: () => void
  completeMinimize: () => void
  addToQueue: (video: Video) => boolean
  insertIntoQueue: (video: Video, index: number) => void
  setQueue: (
    videos: Video[],
    sourceName?: string | null,
    sourceSlug?: string | null,
    pagination?: QueuePagination,
  ) => void
  appendToQueue: (videos: Video[], page: number, hasMore: boolean) => void
  loadMoreQueue: () => void
  setLoadMoreQueue: (fn: (() => void) | null) => void
  reorderQueueItem: (fromIndex: number, toIndex: number) => void
  cycleRepeatMode: () => void
  toggleShuffle: () => void
  playNext: () => void
  playPrev: () => void
  removeFromQueue: (videoId: number) => void
  clearQueue: () => void
  close: () => void
  savePosition: (seconds: number) => void
  patchCurrentVideo: (patch: Partial<Video>) => void
  setIsPlaying: (playing: boolean) => void
  togglePlayback: () => void
  setTogglePlayback: (fn: (() => void) | null) => void
  seekTo: (seconds: number) => void
  setSeekTo: (fn: ((seconds: number) => void) | null) => void
  getCurrentTime: () => number
  setGetCurrentTime: (fn: (() => number) | null) => void
  getDuration: () => number
  setGetDuration: (fn: (() => number) | null) => void
  consumePendingStart: () => number | null
}

export const usePlayerStore = create<PlayerStore>()(
  persist(
    (set, get) => ({
      currentVideo: null,
      playerState: 'hidden',
      isMinimizing: false,
      miniCorner: 'bottom-right' as Corner,
      queue: [],
      queueSourceName: null,
      queueSourceSlug: null,
      queueSourceSort: null,
      queuePage: 0,
      queueHasMore: false,
      queueTotal: 0,
      currentPosition: 0,
      isPlaying: false,
      pendingStart: null,
      repeatMode: 'none' as RepeatMode,
      shuffleEnabled: false,
      shuffleRemainingIds: [],
      shuffleHistory: [],

      play: (video, startPosition) => {
        const { queue, playerState } = get()
        const idx = queue.findIndex((v) => v.id === video.id)
        const newState = playerState === PLAYER_STATE.HIDDEN ? PLAYER_STATE.MINI : playerState
        if (idx >= 0) {
          set({
            currentVideo: video,
            playerState: newState,
            currentPosition: idx,
            pendingStart: startPosition ?? null,
          })
        } else {
          set({
            currentVideo: video,
            playerState: newState,
            queue: [video],
            currentPosition: 0,
            queueSourceName: null,
            queueSourceSlug: null,
            queueSourceSort: null,
            queuePage: 0,
            queueHasMore: false,
            queueTotal: 1,
            pendingStart: startPosition ?? null,
          })
        }
      },

      playExternal: (video) => {
        set({
          currentVideo: video,
          playerState: PLAYER_STATE.FULLSCREEN,
          queue: [video],
          currentPosition: 0,
          queueSourceName: null,
          queueSourceSlug: null,
          queueSourceSort: null,
          queuePage: 0,
          queueHasMore: false,
          queueTotal: 1,
          pendingStart: null,
          shuffleRemainingIds: [],
          shuffleHistory: [],
        })
      },

      queueNext: (video) => {
        const { currentVideo, queue, currentPosition, playerState } = get()
        if (playerState === PLAYER_STATE.HIDDEN || !currentVideo || queue.length <= 1) {
          get().play(video)
          return
        }

        const existingIndex = queue.findIndex((queuedVideo) => queuedVideo.id === video.id)
        if (existingIndex === currentPosition) return

        const queuedVideo = existingIndex >= 0 ? queue[existingIndex] : video
        const baseQueue =
          existingIndex >= 0
            ? queue.filter((queuedItem) => queuedItem.id !== queuedVideo.id)
            : [...queue]
        const currentVideoIndex = baseQueue.findIndex(
          (queuedItem) => queuedItem.id === currentVideo.id,
        )
        const insertIndex =
          currentVideoIndex >= 0
            ? currentVideoIndex + 1
            : Math.min(currentPosition + 1, baseQueue.length)
        const nextQueue = [...baseQueue]
        nextQueue.splice(insertIndex, 0, queuedVideo)
        const nextCurrentPosition = nextQueue.findIndex(
          (queuedItem) => queuedItem.id === currentVideo.id,
        )
        const nextVideoPosition = nextQueue.findIndex(
          (queuedItem) => queuedItem.id === queuedVideo.id,
        )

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
        })
      },

      setPlayerState: (state) => set({ playerState: state }),

      setMiniCorner: (corner) => set({ miniCorner: corner }),

      minimize: () => set({ isMinimizing: true }),

      completeMinimize: () => set({ playerState: PLAYER_STATE.MINI, isMinimizing: false }),

      addToQueue: (video) => {
        const { queue, playerState, shuffleEnabled, shuffleRemainingIds } = get()
        if (queue.some((v) => v.id === video.id)) return false
        const newQueue = [...queue, video]
        const newShuffleRemainingIds = shuffleEnabled
          ? [...shuffleRemainingIds, video.id]
          : shuffleRemainingIds
        if (playerState === PLAYER_STATE.HIDDEN) {
          set({
            queue: newQueue,
            currentVideo: video,
            playerState: PLAYER_STATE.MINI,
            currentPosition: newQueue.length - 1,
            queueSourceName: null,
            queueSourceSlug: null,
            queueSourceSort: null,
            queuePage: 0,
            queueHasMore: false,
            queueTotal: newQueue.length,
            shuffleRemainingIds: newShuffleRemainingIds,
          })
        } else {
          set({
            queue: newQueue,
            queueSourceName: null,
            queueSourceSlug: null,
            queueSourceSort: null,
            queuePage: 0,
            queueHasMore: false,
            queueTotal: newQueue.length,
            shuffleRemainingIds: newShuffleRemainingIds,
          })
        }
        return true
      },

      insertIntoQueue: (video, index) => {
        const { queue, shuffleEnabled, shuffleRemainingIds, currentVideo } = get()
        if (queue.some((v) => v.id === video.id)) return
        const nextQueue = [...queue]
        const clampedIndex = Math.max(0, Math.min(index, nextQueue.length))
        nextQueue.splice(clampedIndex, 0, video)
        const nextPosition = currentVideo
          ? nextQueue.findIndex((v) => v.id === currentVideo.id)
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
        const existing = new Set(queue.map((v) => v.id))
        const fresh = videos.filter((v) => !existing.has(v.id))
        set({
          queue: fresh.length > 0 ? [...queue, ...fresh] : queue,
          queuePage: page,
          queueHasMore: hasMore,
          shuffleRemainingIds: shuffleEnabled
            ? [...shuffleRemainingIds, ...fresh.map((v) => v.id)]
            : shuffleRemainingIds,
        })
      },

      loadMoreQueue: () => _loadMoreQueue?.(),
      setLoadMoreQueue: (fn) => {
        _loadMoreQueue = fn
      },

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
          const nextIdx = queue.findIndex((v) => v.id === nextId)
          if (nextIdx < 0) {
            set({ shuffleRemainingIds: rest })
            return
          }
          const nextHistory =
            currentVideo != null ? [...shuffleHistory, currentVideo.id] : shuffleHistory
          set({
            currentVideo: queue[nextIdx],
            currentPosition: nextIdx,
            shuffleRemainingIds: rest,
            shuffleHistory: nextHistory,
          })
          return
        }

        const nextIdx = currentPosition + 1
        if (nextIdx < queue.length) {
          set({ currentVideo: queue[nextIdx], currentPosition: nextIdx })
        } else if (repeatMode === 'all') {
          set({ currentVideo: queue[0], currentPosition: 0 })
        }
      },

      playPrev: () => {
        const { queue, currentPosition, currentVideo, shuffleEnabled, shuffleHistory } = get()

        if (shuffleEnabled) {
          const history = [...shuffleHistory]
          while (history.length > 0) {
            const prevId = history.pop() as number
            const prevIdx = queue.findIndex((v) => v.id === prevId)
            if (prevIdx < 0) continue
            const nextRemaining =
              currentVideo != null
                ? [currentVideo.id, ...get().shuffleRemainingIds]
                : get().shuffleRemainingIds
            set({
              currentVideo: queue[prevIdx],
              currentPosition: prevIdx,
              shuffleHistory: history,
              shuffleRemainingIds: nextRemaining,
            })
            return
          }
          return
        }

        const prevIdx = currentPosition - 1
        if (prevIdx >= 0) {
          set({ currentVideo: queue[prevIdx], currentPosition: prevIdx })
        }
      },

      removeFromQueue: (videoId) => {
        const { queue, currentPosition, shuffleRemainingIds, shuffleHistory } = get()
        const removedIdx = queue.findIndex((v) => v.id === videoId)
        if (removedIdx < 0) return
        const newQueue = queue.filter((v) => v.id !== videoId)
        const newShuffleRemainingIds = shuffleRemainingIds.filter((id) => id !== videoId)
        const newShuffleHistory = shuffleHistory.filter((id) => id !== videoId)
        if (removedIdx === currentPosition) {
          if (newQueue.length === 0) {
            get().close()
          } else {
            // The item that shifted into removedIdx becomes the new current
            const newPos = Math.min(removedIdx, newQueue.length - 1)
            const newCurrentId = newQueue[newPos].id
            set({
              queue: newQueue,
              currentPosition: newPos,
              currentVideo: newQueue[newPos],
              shuffleRemainingIds: newShuffleRemainingIds.filter((id) => id !== newCurrentId),
              shuffleHistory: newShuffleHistory.filter((id) => id !== newCurrentId),
            })
          }
        } else if (removedIdx < currentPosition) {
          const newPos = currentPosition - 1
          set({
            queue: newQueue,
            currentPosition: newPos,
            currentVideo: newQueue[newPos],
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
        const next: RepeatMode =
          repeatMode === 'none' ? 'all' : repeatMode === 'all' ? 'one' : 'none'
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

      close: () => {
        _seekTo = null
        _togglePlayback = null
        _getCurrentTime = null
        _getDuration = null
        set({
          currentVideo: null,
          playerState: PLAYER_STATE.HIDDEN,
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

      savePosition: (seconds) => {
        const { currentVideo } = get()
        if (currentVideo) {
          set({ currentVideo: { ...currentVideo, savedPosition: seconds } })
        }
      },

      patchCurrentVideo: (patch) => {
        const { currentVideo, queue, currentPosition } = get()
        if (!currentVideo) return
        const patched = { ...currentVideo, ...patch }
        const newQueue = queue.map((v, i) => (i === currentPosition ? patched : v))
        set({ currentVideo: patched, queue: newQueue })
      },

      setIsPlaying: (playing) => set({ isPlaying: playing }),
      setTogglePlayback: (fn) => {
        _togglePlayback = fn
      },
      togglePlayback: () => _togglePlayback?.(),
      setSeekTo: (fn) => {
        _seekTo = fn
      },
      seekTo: (seconds) => _seekTo?.(seconds),
      setGetCurrentTime: (fn) => {
        _getCurrentTime = fn
      },
      getCurrentTime: () => _getCurrentTime?.() ?? 0,
      setGetDuration: (fn) => {
        _getDuration = fn
      },
      getDuration: () => _getDuration?.() ?? 0,
      consumePendingStart: () => {
        const { pendingStart } = get()
        if (pendingStart !== null) set({ pendingStart: null })
        return pendingStart
      },
    }),
    {
      name: 'player-store',
      version: 1,
      migrate: (state: unknown) => {
        const parsed = PersistedPlayerSchema.safeParse(state)
        if (!parsed.success) return state
        const { currentPosition, queue } = parsed.data
        parsed.data.currentPosition = Math.max(
          0,
          Math.min(currentPosition, Math.max(0, queue.length - 1)),
        )
        return parsed.data
      },
      partialize: (state) => {
        if (state.currentVideo?.isEphemeral === true) {
          return {
            currentVideo: null,
            playerState: PLAYER_STATE.HIDDEN,
            miniCorner: state.miniCorner,
            queue: [],
            currentPosition: 0,
            queueSourceName: null,
            queueSourceSlug: null,
            queueSourceSort: null,
            queuePage: 0,
            queueHasMore: false,
            queueTotal: 0,
          }
        }
        const safePosition = Math.max(
          0,
          Math.min(state.currentPosition, Math.max(0, state.queue.length - 1)),
        )
        return {
          currentVideo: state.currentVideo,
          playerState:
            state.playerState === PLAYER_STATE.FULLSCREEN ? PLAYER_STATE.MINI : state.playerState,
          miniCorner: state.miniCorner,
          queue: state.queue,
          currentPosition: safePosition,
          queueSourceName: state.queueSourceName,
          queueSourceSlug: state.queueSourceSlug,
          queueSourceSort: state.queueSourceSort,
          queuePage: state.queuePage,
          queueHasMore: state.queueHasMore,
          queueTotal: state.queueTotal,
        }
      },
    },
  ),
)
