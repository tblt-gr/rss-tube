import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Video } from '@shared/schemas/video.schema'

type PlayerState = 'hidden' | 'mini' | 'fullscreen'

// Module-level ref — not persisted, wired by YouTubeEmbed on mount
let _togglePlayback: (() => void) | null = null
let _seekTo: ((seconds: number) => void) | null = null
let _getCurrentTime: (() => number) | null = null

interface PlayerStore {
  currentVideo: Video | null
  playerState: PlayerState
  queue: Video[]
  currentPosition: number
  isPlaying: boolean
  play: (video: Video) => void
  setPlayerState: (state: PlayerState) => void
  addToQueue: (video: Video) => void
  setQueue: (videos: Video[]) => void
  playNext: () => void
  playPrev: () => void
  removeFromQueue: (videoId: number) => void
  clearQueue: () => void
  close: () => void
  savePosition: (seconds: number) => void
  setIsPlaying: (playing: boolean) => void
  togglePlayback: () => void
  setTogglePlayback: (fn: (() => void) | null) => void
  seekTo: (seconds: number) => void
  setSeekTo: (fn: (seconds: number) => void) => void
  getCurrentTime: () => number
  setGetCurrentTime: (fn: () => number) => void
}

export const usePlayerStore = create<PlayerStore>()(
  persist(
    (set, get) => ({
      currentVideo: null,
      playerState: 'hidden',
      queue: [],
      currentPosition: 0,
      isPlaying: false,

      play: (video) => {
        const { queue, playerState } = get()
        const idx = queue.findIndex((v) => v.id === video.id)
        const newState = playerState === 'hidden' ? 'mini' : playerState
        if (idx >= 0) {
          set({ currentVideo: video, playerState: newState, currentPosition: idx })
        } else {
          set({ currentVideo: video, playerState: newState, queue: [video], currentPosition: 0 })
        }
      },

      setPlayerState: (state) => set({ playerState: state }),

      addToQueue: (video) => {
        const { queue, playerState } = get()
        if (queue.some((v) => v.id === video.id)) return
        const newQueue = [...queue, video]
        if (playerState === 'hidden') {
          // No active playback — auto-start playing the added video
          set({ queue: newQueue, currentVideo: video, playerState: 'mini', currentPosition: newQueue.length - 1 })
        } else {
          set({ queue: newQueue })
        }
      },

      setQueue: (videos) => set({ queue: videos }),

      playNext: () => {
        const { queue, currentPosition } = get()
        const nextIdx = currentPosition + 1
        if (nextIdx < queue.length) {
          set({ currentVideo: queue[nextIdx], currentPosition: nextIdx })
        }
      },

      playPrev: () => {
        const { queue, currentPosition } = get()
        const prevIdx = currentPosition - 1
        if (prevIdx >= 0) {
          set({ currentVideo: queue[prevIdx], currentPosition: prevIdx })
        }
      },

      removeFromQueue: (videoId) => {
        const { queue, currentPosition } = get()
        const removedIdx = queue.findIndex((v) => v.id === videoId)
        if (removedIdx < 0) return
        const newQueue = queue.filter((v) => v.id !== videoId)
        if (removedIdx === currentPosition) {
          if (newQueue.length === 0) {
            get().close()
          } else {
            // The item that shifted into removedIdx becomes the new current
            const newPos = Math.min(removedIdx, newQueue.length - 1)
            set({ queue: newQueue, currentPosition: newPos, currentVideo: newQueue[newPos] })
          }
        } else if (removedIdx < currentPosition) {
          const newPos = currentPosition - 1
          set({ queue: newQueue, currentPosition: newPos, currentVideo: newQueue[newPos] })
        } else {
          set({ queue: newQueue })
        }
      },

      clearQueue: () => {
        set({ queue: [], currentPosition: 0 })
      },

      close: () => {
        _seekTo = null
        _togglePlayback = null
        _getCurrentTime = null
        set({ currentVideo: null, playerState: 'hidden', queue: [], currentPosition: 0 })
      },

      savePosition: (seconds) => {
        const { currentVideo } = get()
        if (currentVideo) {
          set({ currentVideo: { ...currentVideo, savedPosition: seconds } })
        }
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
    }),
    {
      name: 'player-store',
      partialize: (state) => ({
        currentVideo: state.currentVideo,
        playerState: state.playerState === 'fullscreen' ? 'mini' : state.playerState,
        queue: state.queue,
        currentPosition: state.currentPosition,
      }),
    },
  ),
)
