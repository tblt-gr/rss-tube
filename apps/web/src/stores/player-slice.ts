import type { StateCreator } from 'zustand'
import { playerPlaybackBridge } from '@/stores/player-playback-bridge'
import { PLAYER_STATE, type PlayerSlice, type PlayerStore } from '@/stores/player-store.types'

export const createPlayerSlice: StateCreator<PlayerStore, [], [], PlayerSlice> = (set, get) => ({
  currentVideo: null,
  playerState: PLAYER_STATE.HIDDEN,
  isMinimizing: false,
  miniCorner: 'bottom-right',
  isPlaying: false,
  pendingStart: null,
  playbackRate: null,
  playbackRateNotice: null,

  setPlaybackRate: (rate) => {
    set({ playbackRate: rate })
    playerPlaybackBridge.setPlaybackRate(rate)
  },
  setSetPlaybackRate: playerPlaybackBridge.setSetPlaybackRate,
  syncPlaybackRate: (rate) => set({ playbackRate: rate }),
  announcePlaybackRate: (rate) => set({ playbackRateNotice: { rate } }),
  clearPlaybackRateNotice: () => set({ playbackRateNotice: null }),

  play: (video, startPosition) => {
    const { queue, playerState } = get()
    const idx = queue.findIndex((queuedVideo) => queuedVideo.id === video.id)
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

  setPlayerState: (state) => set({ playerState: state }),
  setMiniCorner: (corner) => set({ miniCorner: corner }),
  minimize: () => set({ isMinimizing: true }),
  completeMinimize: () => set({ playerState: PLAYER_STATE.MINI, isMinimizing: false }),

  close: () => {
    playerPlaybackBridge.clear()
    set({
      playbackRateNotice: null,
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
    if (currentVideo) set({ currentVideo: { ...currentVideo, savedPosition: seconds } })
  },

  patchCurrentVideo: (patch) => {
    const { currentVideo, queue, currentPosition } = get()
    if (!currentVideo) return
    const patched = { ...currentVideo, ...patch }
    const newQueue = queue.map((video, index) => (index === currentPosition ? patched : video))
    set({ currentVideo: patched, queue: newQueue })
  },

  setIsPlaying: (playing) => set({ isPlaying: playing }),
  setTogglePlayback: playerPlaybackBridge.setTogglePlayback,
  togglePlayback: playerPlaybackBridge.togglePlayback,
  setSeekTo: playerPlaybackBridge.setSeekTo,
  seekTo: playerPlaybackBridge.seekTo,
  setGetCurrentTime: playerPlaybackBridge.setGetCurrentTime,
  getCurrentTime: playerPlaybackBridge.getCurrentTime,
  setGetDuration: playerPlaybackBridge.setGetDuration,
  getDuration: playerPlaybackBridge.getDuration,
  consumePendingStart: () => {
    const { pendingStart } = get()
    if (pendingStart !== null) set({ pendingStart: null })
    return pendingStart
  },
})
