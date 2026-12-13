import { useEffect, useRef, useCallback } from 'react'
import styles from './YouTubeEmbed.module.css'

declare global {
  interface Window {
    YT: typeof YT
    onYouTubeIframeAPIReady: (() => void) | undefined
  }
}

const MAX_RETRIES = 3
const RETRY_DELAYS = [2000, 4000, 8000]

interface YouTubeEmbedProps {
  videoId: string
  playbackRate?: number
  onReady?: () => void
  onEnd?: () => void
  onStateChange?: (state: number) => void
  onPlaybackRateChange?: (rate: number) => void
  onPlayerReady?: (controls: {
    togglePlayPause: () => void
    seekTo: (seconds: number) => void
    getCurrentTime: () => number
    getDuration: () => number
    setPlaybackRate: (rate: number) => void
  }) => void
  onMaxRetriesReached?: () => void
}

let apiLoadPromise: Promise<void> | null = null

function loadApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve()
  if (apiLoadPromise) return apiLoadPromise

  apiLoadPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.onerror = () => {
      apiLoadPromise = null
      reject(new Error('Failed to load YouTube IFrame API'))
    }
    window.onYouTubeIframeAPIReady = () => resolve()
    document.head.appendChild(script)
  })
  return apiLoadPromise
}

export function YouTubeEmbed({
  videoId,
  playbackRate = 1,
  onReady,
  onEnd,
  onStateChange,
  onPlaybackRateChange,
  onPlayerReady,
  onMaxRetriesReached,
}: YouTubeEmbedProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const playerRef = useRef<YT.Player | null>(null)
  const callbacks = {
    onReady,
    onEnd,
    onStateChange,
    onPlaybackRateChange,
    onPlayerReady,
    onMaxRetriesReached,
  }
  const callbacksRef = useRef(callbacks)
  callbacksRef.current = callbacks
  const videoIdRef = useRef(videoId)
  videoIdRef.current = videoId
  const playbackRateRef = useRef(playbackRate)
  playbackRateRef.current = playbackRate

  const retryCountRef = useRef(0)
  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const maxRetriesFiredRef = useRef(false)
  const knownRateRef = useRef<number | null>(null)

  const applyRate = useCallback((rate: number) => {
    const player = playerRef.current
    if (!player || typeof player.setPlaybackRate !== 'function') return
    knownRateRef.current = rate
    player.setPlaybackRate(rate)
  }, [])

  const initPlayer = useCallback(() => {
    if (!containerRef.current) return
    playerRef.current = new window.YT.Player(containerRef.current, {
      videoId: videoIdRef.current,
      playerVars: {
        autoplay: 1,
        modestbranding: 1,
        rel: 0,
      },
      events: {
        onReady: () => {
          applyRate(playbackRateRef.current)
          callbacksRef.current.onReady?.()
          callbacksRef.current.onPlayerReady?.({
            togglePlayPause: () => {
              const player = playerRef.current
              if (!player) return
              if (player.getPlayerState() === window.YT.PlayerState.PLAYING) {
                player.pauseVideo()
              } else {
                player.playVideo()
              }
            },
            seekTo: (seconds: number) => {
              playerRef.current?.seekTo(seconds, true)
            },
            getCurrentTime: () => playerRef.current?.getCurrentTime() ?? 0,
            getDuration: () => playerRef.current?.getDuration() ?? 0,
            setPlaybackRate: applyRate,
          })
        },
        onPlaybackRateChange: (e: YT.OnPlaybackRateChangeEvent) => {
          knownRateRef.current = e.data
          callbacksRef.current.onPlaybackRateChange?.(e.data)
        },
        onStateChange: (e: YT.OnStateChangeEvent) => {
          callbacksRef.current.onStateChange?.(e.data)
          if (e.data === window.YT.PlayerState.ENDED) {
            callbacksRef.current.onEnd?.()
          }
        },
        onError: (e: YT.OnErrorEvent) => {
          const fatalCodes = [2, 100, 101, 150]
          if (fatalCodes.includes(e.data) || retryCountRef.current >= MAX_RETRIES) {
            if (maxRetriesFiredRef.current) return
            maxRetriesFiredRef.current = true
            callbacksRef.current.onMaxRetriesReached?.()
            return
          }
          const attemptForVideoId = videoIdRef.current
          const delay = RETRY_DELAYS[retryCountRef.current] ?? 8000
          retryCountRef.current++
          retryTimeoutRef.current = setTimeout(() => {
            if (videoIdRef.current === attemptForVideoId) {
              playerRef.current?.loadVideoById(videoIdRef.current)
            }
            retryTimeoutRef.current = null
          }, delay)
        },
      },
    })
  }, [])

  useEffect(() => {
    let cancelled = false
    loadApi()
      .then(() => {
        if (!cancelled) initPlayer()
      })
      .catch(() => {
        // API failed to load — apiLoadPromise was reset, next call will retry
      })
    return () => {
      cancelled = true
      if (retryTimeoutRef.current !== null) clearTimeout(retryTimeoutRef.current)
      playerRef.current?.destroy()
      playerRef.current = null
    }
  }, [])

  useEffect(() => {
    retryCountRef.current = 0
    maxRetriesFiredRef.current = false
    if (retryTimeoutRef.current !== null) {
      clearTimeout(retryTimeoutRef.current)
      retryTimeoutRef.current = null
    }
    const player = playerRef.current
    if (player && typeof player.loadVideoById === 'function') {
      player.loadVideoById(videoId)
      applyRate(playbackRateRef.current)
    }
  }, [videoId])

  // A rate the player already has must not be sent back: a late echo would otherwise bounce
  // between the app and the player.
  useEffect(() => {
    if (knownRateRef.current !== playbackRate) applyRate(playbackRate)
  }, [playbackRate])

  return <div ref={containerRef} className={styles.container} />
}
