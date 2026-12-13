import type { Video } from '@shared/schemas/video.schema'

export type Corner = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left'

export const PLAYER_STATE = {
  HIDDEN: 'hidden',
  MINI: 'mini',
  FULLSCREEN: 'fullscreen',
} as const

export type PlayerState = (typeof PLAYER_STATE)[keyof typeof PLAYER_STATE]

export type RepeatMode = 'none' | 'all' | 'one'

export type QueuePagination = {
  sort: string | null
  page: number
  hasMore: boolean
  total: number
}

export interface PlayerSlice {
  currentVideo: Video | null
  playerState: PlayerState
  isMinimizing: boolean
  miniCorner: Corner
  isPlaying: boolean
  pendingStart: number | null
  playbackRate: number | null
  playbackRateNotice: { rate: number } | null
  setPlaybackRate: (rate: number) => void
  setSetPlaybackRate: (fn: ((rate: number) => void) | null) => void
  syncPlaybackRate: (rate: number) => void
  announcePlaybackRate: (rate: number) => void
  clearPlaybackRateNotice: () => void
  play: (video: Video, startPosition?: number) => void
  playExternal: (video: Video) => void
  setPlayerState: (state: PlayerState) => void
  setMiniCorner: (corner: Corner) => void
  minimize: () => void
  completeMinimize: () => void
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

export interface PlayerQueueSlice {
  queue: Video[]
  queueSourceName: string | null
  queueSourceSlug: string | null
  queueSourceSort: string | null
  queuePage: number
  queueHasMore: boolean
  queueTotal: number
  currentPosition: number
  repeatMode: RepeatMode
  shuffleEnabled: boolean
  shuffleRemainingIds: number[]
  shuffleHistory: number[]
  queueNext: (video: Video, startPosition?: number) => void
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
}

export type PlayerStore = PlayerSlice & PlayerQueueSlice
