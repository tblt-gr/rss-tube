let togglePlayback: (() => void) | null = null
let seekTo: ((seconds: number) => void) | null = null
let getCurrentTime: (() => number) | null = null
let getDuration: (() => number) | null = null
let loadMoreQueue: (() => void) | null = null

export const playerPlaybackBridge = {
  clear() {
    togglePlayback = null
    seekTo = null
    getCurrentTime = null
    getDuration = null
  },
  getCurrentTime: () => getCurrentTime?.() ?? 0,
  getDuration: () => getDuration?.() ?? 0,
  loadMoreQueue: () => loadMoreQueue?.(),
  seekTo: (seconds: number) => seekTo?.(seconds),
  setGetCurrentTime: (fn: (() => number) | null) => {
    getCurrentTime = fn
  },
  setGetDuration: (fn: (() => number) | null) => {
    getDuration = fn
  },
  setLoadMoreQueue: (fn: (() => void) | null) => {
    loadMoreQueue = fn
  },
  setSeekTo: (fn: ((seconds: number) => void) | null) => {
    seekTo = fn
  },
  setTogglePlayback: (fn: (() => void) | null) => {
    togglePlayback = fn
  },
  togglePlayback: () => togglePlayback?.(),
}
